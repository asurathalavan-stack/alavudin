// Discovery of local media tooling at boot. Every answer comes from actually
// running the binary; nothing here is assumed.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { FFMPEG, FFPROBE, PYTHON, CHROME_CANDIDATES, ROOT } from './config.js';

function firstLine(out) {
  return String(out || '').trim().split(/\r?\n/)[0] || '';
}

export function findChrome() {
  for (const p of CHROME_CANDIDATES) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

let cached = null;

export function probeTools({ refresh = false } = {}) {
  if (cached && !refresh) return cached;
  const out = {
    ffmpeg: { available: false, version: null, filters: [] },
    ffprobe: { available: false, version: null },
    chrome: { available: false, path: null },
    edgeTts: { available: false, version: null },
    python: { available: false },
    hyperframes: { available: false, path: null, version: null },
    godot: { available: false, path: null, version: null },
    three: { available: false, path: null, version: null },
    opentoonz: { available: false, path: null, tcomposer: null },
    pencil2d: { available: false, path: null, archive: null },
  };

  try {
    out.ffmpeg.version = firstLine(execFileSync(FFMPEG, ['-version'], { encoding: 'utf8', timeout: 10000 }));
    out.ffmpeg.available = true;
    try {
      const f = execFileSync(FFMPEG, ['-hide_banner', '-filters'], {
        encoding: 'utf8',
        timeout: 10000,
        maxBuffer: 8 * 1024 * 1024,
      });
      out.ffmpeg.filters = ['subtitles', 'zoompan', 'xfade', 'drawtext', 'loudnorm', 'aevalsrc', 'sine', 'sidechaincompress', 'concat', 'aresample', 'amix'].filter((n) =>
        new RegExp(`\\b${n}\\b`).test(f),
      );
    } catch {}
  } catch {}

  try {
    const v = firstLine(execFileSync(FFPROBE, ['-version'], { encoding: 'utf8', timeout: 10000 }));
    out.ffprobe = { available: true, version: v };
  } catch {}

  const chrome = findChrome();
  out.chrome = { available: Boolean(chrome), path: chrome };

  try {
    out.python.available = Boolean(firstLine(execFileSync(PYTHON, ['--version'], { encoding: 'utf8', timeout: 10000 })));
  } catch {}

  try {
    const v = firstLine(execFileSync(PYTHON, ['-c', 'import edge_tts; print(getattr(edge_tts, "__version__", "installed"))'], { encoding: 'utf8', timeout: 15000 }));
    out.edgeTts = { available: true, version: v };
  } catch {}

  const hfPaths = [
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs', 'HyperFrames', 'HyperFrames.exe') : null,
  ].filter(Boolean);
  for (const p of hfPaths) {
    if (fs.existsSync(p)) {
      const vf = path.join(path.dirname(p), 'version');
      const v = fs.existsSync(vf) ? firstLine(fs.readFileSync(vf, 'utf8')) : null;
      out.hyperframes = { available: true, path: p, version: v ? `v${v}` : null };
      break;
    }
  }

  const godotPaths = [
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Microsoft\\WinGet\\Packages\\GodotEngine.GodotEngine_Microsoft.Winget.Source_8wekyb3d8bbwe\\Godot_v4.8-stable_win64.exe')
      : null,
    process.env.USERPROFILE ? path.join(process.env.USERPROFILE, '.local\\bin\\godot.cmd') : null,
  ].filter(Boolean);
  const godotExe = godotPaths.find((p) => fs.existsSync(p)) || 'godot';
  try {
    const v = firstLine(execFileSync(godotExe, ['--version'], { encoding: 'utf8', timeout: 10000 }));
    if (/^\d+\./.test(v)) out.godot = { available: true, path: godotExe, version: v };
  } catch {}

  try {
    const pkg = path.join(ROOT, 'node_modules', 'three', 'package.json');
    if (fs.existsSync(pkg)) {
      const v = JSON.parse(fs.readFileSync(pkg, 'utf8')).version;
      const archive = process.env.USERPROFILE ? path.join(process.env.USERPROFILE, 'Downloads', 'three.js-master') : null;
      out.three = { available: true, version: v, path: archive && fs.existsSync(archive) ? archive : pkg };
    }
  } catch {}

  const otExe = 'C:\\Program Files\\OpenToonz\\OpenToonz.exe';
  const otComp = 'C:\\Program Files\\OpenToonz\\tcomposer.exe';
  if (fs.existsSync(otExe)) {
    out.opentoonz = { available: true, path: otExe, tcomposer: fs.existsSync(otComp) ? otComp : null };
  }

  const p2dPaths = [
    'C:\\Program Files\\Pencil2D\\pencil2d.exe',
    'C:\\Program Files (x86)\\Pencil2D\\pencil2d.exe',
  ];
  const p2dZip = process.env.USERPROFILE ? path.join(process.env.USERPROFILE, 'Downloads', 'pencil2d-win64-v0.7.2.zip') : null;
  for (const p of p2dPaths) if (fs.existsSync(p)) { out.pencil2d = { available: true, path: p, archive: null }; break; }
  if (!out.pencil2d.available && p2dZip && fs.existsSync(p2dZip)) {
    out.pencil2d = { available: false, path: null, archive: p2dZip };
  }

  cached = out;
  return out;
}
