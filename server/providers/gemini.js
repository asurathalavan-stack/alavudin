// Google Gemini adapter (Generative Language API v1beta).
import { readSSE, summarizeProviderError, HttpError, assertKey } from './util.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const CHAT_EXCLUDE = /(embedding|aqa|imagen|veo|learnlm|tts|native-audio|audio|live|robotics|computer-use)/i;

async function listModels(key) {
  assertKey(key, 'Gemini');
  const res = await fetch(`${BASE}/models?pageSize=200&key=${encodeURIComponent(key)}`);
  const text = await res.text();
  if (!res.ok) throw new HttpError(res.status, summarizeProviderError(text, res.status));
  const json = JSON.parse(text);
  const models = [];
  for (const m of json.models || []) {
    const id = String(m.name || '').replace(/^models\//, '');
    if (!id) continue;
    const methods = m.supportedGenerationMethods || [];
    const isImage = /image/i.test(id) && !/embed/i.test(id);
    if (!methods.includes('generateContent') && !methods.includes('predict')) continue;
    if (isImage) {
      models.push({ id, label: m.displayName || id, kind: 'image' });
    } else if (methods.includes('generateContent') && !CHAT_EXCLUDE.test(id)) {
      models.push({ id, label: m.displayName || id, kind: 'chat', context: m.inputTokenLimit || null });
    }
  }
  // preferred order: newest flash / pro first
  const score = (id) => (/2\.5.*pro/i.test(id) ? 0 : /2\.5.*flash(?!.*image|.*tts)/i.test(id) ? 1 : /2\.0.*flash/i.test(id) ? 2 : 3);
  models.sort((a, b) => score(a.id) - score(b.id) || a.id.localeCompare(b.id));
  return models;
}

async function* chat(cfg, { messages, system, model, temperature, maxTokens, signal }) {
  assertKey(cfg.key, 'Gemini');
  if (!model) throw new HttpError(400, 'No Gemini model selected. Pick one in Admin → API Settings.');
  const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const body = {
    contents,
    generationConfig: {
      temperature: typeof temperature === 'number' ? temperature : 0.7,
      ...(maxTokens ? { maxOutputTokens: maxTokens } : {}),
    },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const url = `${BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(cfg.key)}`;
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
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
      if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
      const parts = j?.candidates?.[0]?.content?.parts || [];
      for (const p of parts) if (typeof p.text === 'string' && p.text) yield p.text;
    }
  }
}

async function nonStream(cfg, { messages, system, model, maxTokens = 32, temperature = 0 }) {
  let out = '';
  for await (const p of chat(cfg, { messages, system, model, temperature, maxTokens })) out += p;
  return { text: out };
}

// Real image generation through Gemini image-capable models (gemini-*-image or imagen-*).
async function image(cfg, { prompt, model, aspect = '16:9' }) {
  assertKey(cfg.key, 'Gemini');
  if (!model || !/image|imagen/i.test(model)) {
    throw new HttpError(400, 'Select a Gemini image model (e.g. gemini-2.5-flash-image) to generate scene art.');
  }
  if (/imagen/i.test(model)) {
    const res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:predict?key=${encodeURIComponent(cfg.key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: aspect === '9:16' ? '9:16' : aspect === '1:1' ? '1:1' : '16:9' } }),
    });
    const txt = await res.text();
    if (!res.ok) throw new HttpError(res.status, summarizeProviderError(txt, res.status));
    const j = JSON.parse(txt);
    const pred = j?.predictions?.[0];
    const b64 = pred?.bytesBase64Encoded || pred?.image?.bytesBase64Encoded;
    if (!b64) throw new Error('Imagen returned no image data');
    return { buffer: Buffer.from(b64, 'base64'), mime: pred?.mimeType || 'image/png' };
  }
  const res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${prompt}\n\nOutput a single image in ${aspect} aspect ratio.` }] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
    }),
  });
  const txt = await res.text();
  if (!res.ok) throw new HttpError(res.status, summarizeProviderError(txt, res.status));
  const j = JSON.parse(txt);
  const parts = j?.candidates?.[0]?.content?.parts || [];
  const img = parts.find((p) => p.inlineData || p.inline_data);
  const data = img?.inlineData || img?.inline_data;
  if (!data?.data) throw new Error('Gemini returned no image data (prompt may have been blocked)');
  return { buffer: Buffer.from(data.data, 'base64'), mime: data.mimeType || data.mime_type || 'image/png' };
}

export default {
  id: 'gemini',
  label: 'Google Gemini',
  requiresKey: true,
  defaultBaseUrl: BASE,
  keyUrl: 'https://aistudio.google.com/apikey',
  docsUrl: 'https://ai.google.dev/gemini-api/docs',
  capabilities: ['chat', 'image'],
  listModels,
  chat,
  nonStream,
  image,
};
