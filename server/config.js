// Central configuration. Everything overridable by env var, defaults are safe for a local install.
import dns from 'node:dns';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Some upstream API hosts advertise IPv6 addresses that time out on this laptop
// while IPv4 responds immediately (e.g. inference.freepi.ai). Prefer IPv4 for
// outgoing undici/fetch calls so provider tests and AI requests do not hang.
dns.setDefaultResultOrder('ipv4first');

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = process.env.ALE_DATA_DIR
  ? path.resolve(process.env.ALE_DATA_DIR)
  : path.join(ROOT, 'data');

export const DIRS = {
  data: DATA_DIR,
  projects: path.join(DATA_DIR, 'projects'),
  media: path.join(DATA_DIR, 'media'),
  renders: path.join(DATA_DIR, 'renders'),
  cache: path.join(DATA_DIR, 'cache'),
  logs: path.join(DATA_DIR, 'logs'),
};

for (const d of Object.values(DIRS)) fs.mkdirSync(d, { recursive: true });

export const PORT = Number(process.env.ALE_PORT || 7788);
export const HOST = process.env.ALE_HOST || '127.0.0.1';

// External binaries ---------------------------------------------------------
export const FFMPEG = process.env.ALE_FFMPEG || 'ffmpeg';
export const FFPROBE = process.env.ALE_FFPROBE || 'ffprobe';
// Python used for edge-tts (neural voices). Discovered at boot by tools.js.
export const PYTHON = process.env.ALE_PYTHON || 'py';

// Chrome used by the frame renderer (deterministic WebGL screenshots).
export const CHROME_CANDIDATES = [
  process.env.ALE_CHROME,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe')
    : null,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

export const DURATIONS = [30, 60, 120, 240, 300, 480, 600, 780, 900, 1080, 1200];

export const ASPECTS = {
  '16:9': { width: 1280, height: 720, label: 'Landscape 16:9' },
  '9:16': { width: 720, height: 1280, label: 'Portrait 9:16' },
  '1:1': { width: 960, height: 960, label: 'Square 1:1' },
};

// Scene render dimensions. Default keeps the fast 720p/portrait sizes; the
// "1080p" quality option renders at full 1920×1080 / 1080×1920 / 1440×1440.
export function dimsFor(aspect, quality) {
  if (quality === '1080p') {
    if (aspect === '9:16') return { width: 1080, height: 1920, label: 'Portrait 9:16 (1080p)' };
    if (aspect === '1:1') return { width: 1440, height: 1440, label: 'Square 1:1 (1080p)' };
    return { width: 1920, height: 1080, label: 'Landscape 16:9 (1080p)' };
  }
  return ASPECTS[aspect] || ASPECTS['16:9'];
}

export const LIMITS = {
  maxChatBytes: 256 * 1024,
  maxUploadBytes: 64 * 1024 * 1024,
  sceneDurationMin: 3,
  sceneDurationMax: 20,
  maxScenes: 400,
};
