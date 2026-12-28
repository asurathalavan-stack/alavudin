// Security hardening derived from the `Claude-BugHunter` skill bundle's
// web-application hunting categories (XSS, access control, path traversal,
// prototype pollution, rate limiting, secrets exposure, CSRF, misconfiguration).
// Local-first app: no account system, binds to 127.0.0.1 only.

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-DNS-Prefetch-Control': 'off',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; '),
};

export function securityHeaders(req, res, next) {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  next();
}

// Reject state-changing requests whose Origin is not this local server.
// Requests without an Origin header (curl, node fetch, tests) are allowed.
export function originGuard(req, res, next) {
  const method = req.method || 'GET';
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const host = new URL(origin).host;
    const reqHost = String(req.headers.host || '');
    const hostname = new URL(origin).hostname;
    if (host === reqHost || (hostname === reqHost.split(':')[0] && ['127.0.0.1', 'localhost', '[::1]'].includes(hostname) && !new URL(origin).port === !reqHost.split(':')[1])) return next();
  } catch {}
  return res.status(403).json({ error: 'Cross-origin request blocked.' });
}

// Prototype-pollution guard: strip dangerous keys from parsed JSON bodies.
const BANNED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export function scrub(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 12) return value;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = scrub(value[i], depth + 1);
    return value;
  }
  for (const k of Object.keys(value)) {
    if (BANNED_KEYS.has(k)) {
      delete value[k];
      continue;
    }
    value[k] = scrub(value[k], depth + 1);
  }
  return value;
}

export function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') scrub(req.body);
  next();
}

// Small in-memory fixed-window rate limiter (single local user, resets on restart).
export function rateLimit({ windowMs = 60_000, max = 600, label = 'requests' } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    if (process.env.ALE_DISABLE_RATE_LIMIT === '1') return next();
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'local';
    let rec = hits.get(key);
    if (!rec || now > rec.reset) {
      rec = { count: 0, reset: now + windowMs, notified: false };
      hits.set(key, rec);
    }
    rec.count++;
    if (rec.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((rec.reset - now) / 1000)));
      return res.status(429).json({ error: `Too many ${label}. Wait a moment and try again.` });
    }
    if (hits.size > 2000) {
      for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
    }
    next();
  };
}

// Path containment helper (defence in depth against traversal).
import path from 'node:path';
export function resolveInside(baseDir, candidate) {
  const base = path.resolve(baseDir);
  const full = path.resolve(base, String(candidate || ''));
  return full === base || full.startsWith(base + path.sep) ? full : null;
}

// Human-readable audit matrix — each row maps to a web bug-hunting class.
export const SECURITY_AUDIT = [
  { id: 'sec-headers', class: 'Security misconfiguration', control: 'CSP (self-only scripts), nosniff, frame-deny, no-referrer, permissions policy on every response' },
  { id: 'bind-local', class: 'Exposure of service', control: 'Server binds to 127.0.0.1 only; no CORS wildcard; cross-origin writes rejected when Origin is present' },
  { id: 'secrets', class: 'Sensitive data exposure', control: 'API keys encrypted AES-256-GCM in data vault; API only returns masked hints; error responses never echo keys' },
  { id: 'rate-limit', class: 'Resource exhaustion / brute force', control: 'In-memory rate limits on the whole API (600/min) and AI/upload routes (stricter)' },
  { id: 'body-cap', class: 'Resource exhaustion', control: 'JSON body capped at 2 MB; chat messages trimmed to last 30 × 8000 chars; uploads capped at 64 MB' },
  { id: 'proto-pollution', class: 'Prototype pollution', control: 'JSON bodies scrubbed of __proto__ / constructor / prototype keys' },
  { id: 'path-traversal', class: 'Path traversal / IDOR', control: 'Media, clip, audio, render and preview downloads resolved inside their project/cache directory' },
  { id: 'upload', class: 'Unrestricted file upload', control: 'Upload filenames sanitised, stored under random ids in data/media with allow-listed extensions' },
  { id: 'xss', class: 'Cross-site scripting', control: 'React escapes all user content; CSP blocks inline/remote scripts; no dangerouslySetInnerHTML on user text' },
  { id: 'ssrf', class: 'SSRF (provider base URL)', control: 'Custom provider base URL is user-configured by design on localhost; server never proxies arbitrary URLs from request bodies' },
  { id: 'preview-name', class: 'Path traversal', control: 'TTS preview route only accepts /^[a-f0-9]{16}\.(mp3|wav)$/' },
  { id: 'error-leak', class: 'Error leakage', control: 'Errors return short messages; stack traces are not sent to clients' },
];

export function securityStatus() {
  return {
    headers: SECURITY_HEADERS,
    audit: SECURITY_AUDIT,
    limits: { jsonBytes: 2 * 1024 * 1024, uploadBytes: 64 * 1024 * 1024, apiPerMinute: 600, aiPerMinute: 60 },
  };
}
