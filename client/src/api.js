// Tiny API client. All calls are same-origin; API keys never touch the browser
// (the UI only receives masked hints like "••••1234").

export async function api(path, opts = {}) {
  const { body, ...rest } = opts;
  const res = await fetch(path, {
    ...rest,
    headers: { ...(body !== undefined && !(body instanceof Blob) && !(body instanceof ArrayBuffer) ? { 'Content-Type': 'application/json' } : {}), ...(rest.headers || {}) },
    body: body === undefined ? undefined : typeof body === 'string' || body instanceof Blob || body instanceof ArrayBuffer ? body : JSON.stringify(body),
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json().catch(() => ({})) : await res.text();
  if (!res.ok) {
    const msg = (data && data.error) || (typeof data === 'string' && data) || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function streamChat({ messages, projectId, chatId, provider, model, onDelta, onDone, onError, signal }) {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, projectId, chatId, provider, model }),
    signal,
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error || `HTTP ${res.status}`);
  }
  if (!res.body) throw new Error('Streaming is not supported by this browser');
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let finished = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const raw = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        for (const line of raw.split('\n')) {
          if (!line.startsWith('data:')) continue;
          let j;
          try {
            j = JSON.parse(line.slice(5).trim());
          } catch {
            continue;
          }
          if (j.type === 'delta') onDelta?.(j.text);
          else if (j.type === 'done') {
            finished = true;
            onDone?.(j);
          } else if (j.type === 'error') {
            finished = true;
            onError?.(j.message || 'AI error');
          }
        }
      }
    }
    if (!finished) onError?.('Stream ended unexpectedly');
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
    onError?.('Cancelled');
  }
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? `${m}m ${r ? r + 's' : ''}`.trim() : `${r}s`;
}

export function fmtBytes(n) {
  if (!n) return '0 B';
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function fmtDuration(sec) {
  const s = Math.round(Number(sec) || 0);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60 ? (s % 60) + 's' : ''}`.trim();
}
