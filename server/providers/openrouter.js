// OpenRouter adapter — OpenAI-compatible chat + image generation endpoint.
import { createOpenAICompatible } from './openaiCompatible.js';
import { HttpError, assertKey, summarizeProviderError } from './util.js';

const BASE = 'https://openrouter.ai/api/v1';

async function image(cfg, { prompt, model, aspect = '16:9' }) {
  assertKey(cfg.key, 'OpenRouter');
  if (!model) throw new HttpError(400, 'Select an OpenRouter image model (e.g. google/gemini-2.5-flash-image).');
  const res = await fetch(`${BASE}/images/generations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}`, 'X-Title': 'Alavudin Lamp Era' },
    body: JSON.stringify({ model, prompt: `${prompt}\n\nImage aspect ratio: ${aspect}.` }),
  });
  const text = await res.text();
  if (!res.ok) throw new HttpError(res.status, summarizeProviderError(text, res.status));
  const json = JSON.parse(text);
  const row = json?.data?.[0];
  if (!row) throw new Error('OpenRouter returned no image');
  if (row.b64_json) return { buffer: Buffer.from(row.b64_json, 'base64'), mime: 'image/png' };
  if (row.url) {
    const ir = await fetch(row.url);
    if (!ir.ok) throw new Error(`could not download generated image (HTTP ${ir.status})`);
    const ct = ir.headers.get('content-type') || 'image/png';
    return { buffer: Buffer.from(await ir.arrayBuffer()), mime: ct.split(';')[0] };
  }
  throw new Error('OpenRouter image response had no data');
}

const adapter = createOpenAICompatible({
  id: 'openrouter',
  label: 'OpenRouter',
  requiresKey: true,
  modelsWithoutKey: true, // /models is public; a tiny chat call still validates the key during test
  defaultBaseUrl: BASE,
  keyUrl: 'https://openrouter.ai/keys',
  docsUrl: 'https://openrouter.ai/docs/api-reference/overview',
  capabilities: ['chat', 'image'],
  headers: {
    'HTTP-Referer': 'http://127.0.0.1:7788',
    'X-Title': 'Alavudin Lamp Era',
  },
  image,
});

export default adapter;
