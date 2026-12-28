// Cohere adapter (Chat API v2).
import { readSSE, summarizeProviderError, HttpError, assertKey } from './util.js';

const BASE = 'https://api.cohere.com/v2';

async function listModels(key) {
  assertKey(key, 'Cohere');
  const res = await fetch(`${BASE}/models?page_size=100`, { headers: { Authorization: `Bearer ${key}` } });
  const text = await res.text();
  if (!res.ok) throw new HttpError(res.status, summarizeProviderError(text, res.status));
  const json = JSON.parse(text);
  const models = [];
  for (const m of json.models || []) {
    const endpoints = m.endpoints || [];
    if (!endpoints.includes('chat')) continue;
    models.push({ id: m.name, label: m.name, kind: 'chat', context: m.context_length || null });
  }
  const score = (id) => (/command-a/i.test(id) ? 0 : /command-r-plus/i.test(id) ? 1 : /command-r\b/i.test(id) ? 2 : 3);
  models.sort((a, b) => score(a.id) - score(b.id) || a.id.localeCompare(b.id));
  return models;
}

async function* chat(cfg, { messages, system, model, temperature, maxTokens, signal }) {
  assertKey(cfg.key, 'Cohere');
  if (!model) throw new HttpError(400, 'No Cohere model selected. Pick one in Admin → API Settings.');
  const msgs = [];
  if (system) msgs.push({ role: 'system', content: system });
  for (const m of messages) msgs.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  const body = {
    model,
    messages: msgs,
    stream: true,
    temperature: typeof temperature === 'number' ? temperature : 0.7,
    ...(maxTokens ? { max_tokens: maxTokens } : {}),
  };
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new HttpError(res.status, summarizeProviderError(txt, res.status));
  }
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
      if (j.type === 'content-delta') {
        const t = j?.delta?.message?.content?.text;
        if (typeof t === 'string' && t) yield t;
      } else if (j.type === 'error' || j.error) {
        throw new Error(j?.message || j?.error?.message || 'Cohere stream error');
      }
    }
  }
}

async function nonStream(cfg, { messages, system, model, maxTokens = 32, temperature = 0 }) {
  let out = '';
  for await (const p of chat(cfg, { messages, system, model, temperature, maxTokens })) out += p;
  return { text: out };
}

export default {
  id: 'cohere',
  label: 'Cohere',
  requiresKey: true,
  defaultBaseUrl: BASE,
  keyUrl: 'https://dashboard.cohere.com/api-keys',
  docsUrl: 'https://docs.cohere.com/docs/chat-api',
  capabilities: ['chat'],
  listModels,
  chat,
  nonStream,
};
