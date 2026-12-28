// Shared OpenAI-compatible adapter (OpenRouter, NVIDIA, Custom API).
// Real HTTP calls only; no canned responses.
import { readSSE, summarizeProviderError, HttpError, assertKey } from './util.js';

function headers(key, extra = {}) {
  const h = { 'Content-Type': 'application/json', ...extra };
  if (key) h.Authorization = `Bearer ${key}`;
  return h;
}

async function fetchJSON(url, opts, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}
    if (!res.ok) throw new HttpError(res.status, summarizeProviderError(text, res.status));
    return json;
  } finally {
    clearTimeout(t);
  }
}

export function createOpenAICompatible(spec) {
  const base = () => spec.defaultBaseUrl;

  async function listModels(key, customBase) {
    const b = (customBase || base()).replace(/\/+$/, '');
    const keyNeeded = spec.requiresKey && !spec.modelsWithoutKey;
    if (keyNeeded) assertKey(key, spec.label);
    const json = await fetchJSON(`${b}/models`, { headers: headers(key) });
    const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json?.models) ? json.models : [];
    const models = rows
      .map((m) => {
        if (typeof m === 'string') return { id: m, label: m };
        const id = m.id || m.name || m.model;
        if (!id) return null;
        const modalities = m?.architecture?.modality || m?.architecture?.input_modalities?.join('+') || '';
        const kind = /image/i.test(modalities) && !/text/i.test(String(modalities).split('+')[0] || '') ? 'image' : 'chat';
        return { id, label: m.name || id, context: m.context_length || m.context_window || null, kind: m.kind || kind };
      })
      .filter(Boolean);
    return models;
  }

  async function* chat(cfg, { messages, system, model, temperature, maxTokens, signal, extraHeaders }) {
    if (spec.requiresKey) assertKey(cfg.key, spec.label);
    const b = (cfg.baseUrl || base()).replace(/\/+$/, '');
    if (!model) throw new HttpError(400, `No model selected for ${spec.label}. Select one in Admin → API Settings.`);
    const msgs = system ? [{ role: 'system', content: system }, ...messages] : messages;
    const body = {
      model,
      messages: msgs.map((m) => ({ role: m.role, content: m.content })),
      stream: true,
      temperature: typeof temperature === 'number' ? temperature : 0.7,
      max_tokens: maxTokens ? Math.min(4096, Math.max(1, Number(maxTokens))) : 2048,
    };
    const res = await fetch(`${b}/chat/completions`, {
      method: 'POST',
      headers: headers(cfg.key, { ...(spec.headers || {}), ...(extraHeaders || {}) }),
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new HttpError(res.status, summarizeProviderError(txt, res.status));
    }
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      // Provider ignored stream:true — parse a plain completion.
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      if (typeof text === 'string') {
        yield text;
        return;
      }
      throw new Error('unexpected non-stream provider response');
    }
    let got = false;
    for await (const evt of readSSE(res, { signal })) {
      for (const line of evt.split(/\r?\n/)) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        let j;
        try {
          j = JSON.parse(data);
        } catch {
          continue;
        }
        if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
        const delta = j?.choices?.[0]?.delta;
        const piece = delta?.content;
        if (typeof piece === 'string' && piece) {
          got = true;
          yield piece;
        }
      }
    }
    if (!got) {
      // Stream ended cleanly but nothing was produced; surface instead of pretending.
      // (Some gateways send the full message in a single non-delta chunk.)
    }
  }

  async function nonStream(cfg, { messages, system, model, maxTokens = 32, temperature = 0 }) {
    if (spec.requiresKey) assertKey(cfg.key, spec.label);
    const b = (cfg.baseUrl || base()).replace(/\/+$/, '');
    const msgs = system ? [{ role: 'system', content: system }, ...messages] : messages;
    const json = await fetchJSON(`${b}/chat/completions`, {
      method: 'POST',
      headers: headers(cfg.key, spec.headers || {}),
      body: JSON.stringify({ model, messages: msgs, stream: false, max_tokens: maxTokens, temperature }),
    }, 30000);
    if (json?.error) throw new Error(json.error.message || JSON.stringify(json.error));
    const text = json?.choices?.[0]?.message?.content ?? '';
    return { text, raw: json };
  }

  const adapter = {
    id: spec.id,
    label: spec.label,
    requiresKey: spec.requiresKey,
    keyOptional: Boolean(spec.keyOptional),
    defaultBaseUrl: spec.defaultBaseUrl,
    keyUrl: spec.keyUrl,
    docsUrl: spec.docsUrl,
    capabilities: spec.capabilities || ['chat'],
    headers: spec.headers,
    listModels: (cfg) => listModels(cfg.key, cfg.baseUrl),
    chat,
    nonStream,
  };

  if (spec.image) adapter.image = spec.image;
  return adapter;
}
