// Provider registry + settings logic. The ONLY module that touches decrypted keys.
//
// NOTE: Ollama is intentionally NOT supported anywhere in this project.
import gemini from './gemini.js';
import openrouter from './openrouter.js';
import cohere from './cohere.js';
import nvidia from './nvidia.js';
import custom from './custom.js';
import { get, save } from '../store.js';
import { encrypt, decrypt, hintOf } from '../crypto.js';
import { HttpError } from './util.js';

export const ADAPTERS = { gemini, openrouter, cohere, nvidia, custom };
export const PROVIDER_IDS = Object.keys(ADAPTERS);

export function getAdapter(id) {
  const a = ADAPTERS[id];
  if (!a) throw new HttpError(404, `Unknown provider: ${id}`);
  return a;
}

// ---- public views (never include keyEnc / key) --------------------------------
export function publicSettings() {
  const s = get('settings');
  const providers = {};
  for (const id of PROVIDER_IDS) {
    const a = ADAPTERS[id];
    const row = s.providers[id] || {};
    providers[id] = {
      id,
      label: a.label,
      requiresKey: a.requiresKey,
      keyOptional: Boolean(a.keyOptional),
      hasKey: Boolean(row.keyEnc),
      hint: row.hint || null,
      model: row.model || null,
      baseUrl: row.baseUrl || '',
      customBaseUrl: id === 'custom',
      defaultBaseUrl: a.defaultBaseUrl,
      keyUrl: a.keyUrl || '',
      docsUrl: a.docsUrl || '',
      capabilities: a.capabilities,
      models: Array.isArray(row.models) ? row.models : [],
      modelsFetchedAt: row.modelsFetchedAt || null,
    };
  }
  return {
    activeProvider: s.activeProvider,
    providers,
    preferences: s.preferences,
    order: PROVIDER_IDS,
  };
}

// ---- internal config (with decrypted key) -------------------------------------
export function providerConfig(id) {
  getAdapter(id);
  const s = get('settings');
  const row = s.providers[id] || {};
  return {
    key: row.keyEnc ? decrypt(row.keyEnc) : null,
    hint: row.hint || null,
    model: row.model || null,
    baseUrl: row.baseUrl || '',
    models: row.models || [],
  };
}

export function saveKey(id, apiKey) {
  getAdapter(id);
  const key = String(apiKey || '').trim();
  if (!key) throw new HttpError(400, 'API key is empty');
  if (key.length < 8) throw new HttpError(400, 'API key looks too short');
  const s = get('settings');
  s.providers[id] = { ...(s.providers[id] || {}), keyEnc: encrypt(key), hint: hintOf(key) };
  save('settings');
  return { hasKey: true, hint: s.providers[id].hint };
}

export function removeKey(id) {
  getAdapter(id);
  const s = get('settings');
  if (s.providers[id]) {
    delete s.providers[id].keyEnc;
    delete s.providers[id].hint;
    save('settings');
  }
  return { hasKey: false, hint: null };
}

export function setActiveProvider(id) {
  getAdapter(id);
  const s = get('settings');
  s.activeProvider = id;
  save('settings');
  return { activeProvider: id };
}

export function updateProvider(id, patch = {}) {
  getAdapter(id);
  const s = get('settings');
  const row = (s.providers[id] ||= {});
  if (typeof patch.model === 'string') row.model = patch.model.trim() || null;
  if (typeof patch.baseUrl === 'string') {
    const u = patch.baseUrl.trim();
    if (u && !/^https?:\/\//i.test(u)) throw new HttpError(400, 'Base URL must start with http:// or https://');
    row.baseUrl = u.replace(/\/+$/, '');
  }
  save('settings');
  return { model: row.model || null, baseUrl: row.baseUrl || '' };
}

export function savePreferences(patch = {}) {
  const s = get('settings');
  const allowed = ['theme', 'lang', 'voice', 'voiceRate', 'subtitleLang', 'aspect', 'style'];
  for (const k of allowed) if (k in patch) s.preferences[k] = patch[k];
  save('settings');
  return s.preferences;
}

// ---- models -------------------------------------------------------------------
export async function fetchModels(id, { baseUrl, apiKey } = {}) {
  const adapter = getAdapter(id);
  const cfg = providerConfig(id);
  if (typeof baseUrl === 'string' && baseUrl) {
    const u = baseUrl.trim();
    if (!/^https?:\/\//i.test(u)) throw new HttpError(400, 'Base URL must start with http:// or https://');
    cfg.baseUrl = u.replace(/\/+$/, '');
  }
  if (typeof apiKey === 'string' && apiKey) cfg.key = apiKey;
  const models = await adapter.listModels(cfg);
  // cache on disk only when using the saved credentials (not an unsaved test key)
  if (!apiKey) {
    const s = get('settings');
    const row = (s.providers[id] ||= {});
    row.models = models;
    row.modelsFetchedAt = new Date().toISOString();
    save('settings');
  }
  return models;
}

// ---- test connection ----------------------------------------------------------
export async function testConnection(id, { apiKey, baseUrl, model } = {}) {
  const adapter = getAdapter(id);
  const cfg = providerConfig(id);
  if (apiKey) cfg.key = String(apiKey).trim();
  if (baseUrl) cfg.baseUrl = String(baseUrl).trim().replace(/\/+$/, '');
  if (model) cfg.model = model;
  const t0 = Date.now();
  if (adapter.requiresKey && !cfg.key) throw new HttpError(400, 'No API key saved — add a key first.');
  if (id === 'custom' && !cfg.baseUrl) throw new HttpError(400, 'Set the Custom API base URL first.');
  let models = [];
  let modelsError = null;
  try {
    models = await adapter.listModels(cfg);
  } catch (e) {
    modelsError = e.message;
    models = cfg.models || [];
  }
  const chatModel = cfg.model || (models.find((m) => m.kind !== 'image') || {}).id;
  if (!chatModel) {
    throw new HttpError(400, modelsError || 'No chat model available — check the key/base URL and choose a model.');
  }
  // A real minimal completion proves the key + model + endpoint all work.
  const reply = await adapter.nonStream(cfg, {
    messages: [{ role: 'user', content: 'Reply with exactly: OK' }],
    model: chatModel,
    maxTokens: 8,
    temperature: 0,
  });
  return {
    ok: true,
    provider: id,
    model: chatModel,
    latencyMs: Date.now() - t0,
    reply: String(reply.text || '').trim().slice(0, 80) || '(empty reply)',
    models,
    modelsError,
  };
}

// ---- active provider resolution for chat --------------------------------------
export function resolveActive(overrides = {}) {
  const s = get('settings');
  const id = overrides.provider || s.activeProvider || 'gemini';
  const adapter = getAdapter(id);
  const cfg = providerConfig(id);
  if (overrides.model) cfg.model = overrides.model;
  if (!cfg.model) {
    const first = (cfg.models || []).find((m) => m.kind !== 'image');
    cfg.model = first?.id || adapter.defaultModel || null;
  }
  if (adapter.requiresKey && !cfg.key) {
    throw new HttpError(400, `No API key saved for ${adapter.label}. Open Admin → API Settings to add one.`);
  }
  if (id === 'custom' && !cfg.baseUrl) {
    throw new HttpError(400, 'Custom API base URL is not set. Open Admin → API Settings.');
  }
  return { id, adapter, cfg };
}

export async function* streamChat({ provider, model, messages, system, temperature, maxTokens, signal }) {
  const { id, adapter, cfg } = resolveActive({ provider, model });
  if (!cfg.model) throw new HttpError(400, 'No model selected. Open Admin → API Settings and select a model.');
  if (typeof adapter.chat !== 'function') throw new HttpError(400, `${adapter.label} does not support chat.`);
  yield* wrapErrors(adapter.chat(cfg, { messages, system, model: cfg.model, temperature, maxTokens, signal }), id);
}

async function* wrapErrors(gen, id) {
  try {
    yield* gen;
  } catch (e) {
    if (e.name === 'AbortError' || /aborted/i.test(e.message || '')) throw new HttpError(499, 'Generation cancelled');
    throw new HttpError(e.status || 502, `${ADAPTERS[id]?.label || id}: ${e.message}`);
  }
}

export async function chatOnce({ provider, model, messages, system, temperature = 0.4, maxTokens, signal }) {
  let out = '';
  for await (const piece of streamChat({ provider, model, messages, system, temperature, maxTokens, signal })) out += piece;
  return out;
}

export async function generateImage({ prompt, aspect = '16:9', model } = {}) {
  const { id, adapter, cfg } = resolveActive({ model });
  if (typeof adapter.image !== 'function') {
    throw new HttpError(400, `${adapter.label} does not support image generation in this app. Scene art will use the built-in 3D renderer.`);
  }
  try {
    return await adapter.image(cfg, { prompt, aspect, model: cfg.model });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(502, `${adapter.label} image: ${e.message}`);
  }
}
