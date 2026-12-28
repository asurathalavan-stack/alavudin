// Shared helpers for provider adapters: SSE parsing and tolerant JSON extraction.

export async function* readSSE(response, { signal } = {}) {
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new HttpError(response.status, summarizeProviderError(body, response.status));
  }
  if (!response.body) throw new Error('provider returned an empty stream');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let raw = '';
  try {
    while (true) {
      if (signal?.aborted) throw new Error('aborted');
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      raw += chunk;
      if (raw.length > 2_000_000) raw = raw.slice(-500_000);
      buf += chunk;
      // Events are separated by a blank line; accept CRLF too.
      let idx;
      while ((idx = buf.search(/\r?\n\r?\n/)) >= 0) {
        const evt = buf.slice(0, idx);
        buf = buf.slice(idx).replace(/^(\r?\n){2}/, '');
        yield evt;
      }
    }
    if (buf.trim()) yield buf;
  } finally {
    try {
      reader.releaseLock();
    } catch {}
  }
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function summarizeProviderError(body, status) {
  const text = String(body || '').slice(0, 1500);
  try {
    const j = JSON.parse(text);
    const msg = j?.error?.message || j?.message || j?.detail || j?.error || (Array.isArray(j?.errors) ? j.errors[0]?.message : null);
    if (msg) return `HTTP ${status}: ${String(typeof msg === 'string' ? msg : JSON.stringify(msg)).slice(0, 500)}`;
  } catch {}
  return `HTTP ${status}: ${text.slice(0, 400) || 'empty response'}`;
}

// Pull the first JSON object/array out of a model reply (handles ```json fences and prose around it).
export function extractJSON(text) {
  const s = String(text || '').trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
  const candidates = [];
  if (fenced) candidates.push(fenced[1]);
  candidates.push(s);
  for (const c of candidates) {
    const cleaned = c.trim();
    try {
      return JSON.parse(cleaned);
    } catch {}
    const start = cleaned.search(/[[{]/);
    if (start < 0) continue;
    const open = cleaned[start];
    const close = open === '{' ? '}' : ']';
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === open) depth++;
      else if (ch === close) {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(cleaned.slice(start, i + 1));
          } catch {}
          break;
        }
      }
    }
  }
  throw new Error('model did not return valid JSON');
}

export function assertKey(key, label) {
  if (!key) throw new HttpError(400, `${label} API key is not saved. Add it in Admin → API Settings.`);
}
