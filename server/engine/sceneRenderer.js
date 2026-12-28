// Frame-by-frame scene renderer.
//
// Pipeline: local static server → headless Chrome (WebGL/Canvas page) → per-frame
// screenshot (JPEG) piped into ffmpeg → H.264 MP4 clip + poster JPEG.
// Same proven approach as the installed lemo-opuscar core/render/video.mjs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { ROOT, FFMPEG } from '../config.js';
import { findChrome } from '../tools.js';
import { getStyle } from './styles.js';
import { subjectForStyle } from './styleThemes.js';

const PAGE_DIR = path.join(ROOT, 'renderer', 'page');
const THREE_FILE = path.join(ROOT, 'node_modules', 'three', 'build', 'three.module.js');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const configs = new Map();
let serverPromise = null;
let serverPort = 0;

function ensureServer() {
  if (serverPromise) return serverPromise;
  serverPromise = new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        if (url.pathname === '/config.json') {
          const cfg = configs.get(url.searchParams.get('token'));
          if (!cfg) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            return res.end('no config');
          }
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          return res.end(JSON.stringify(cfg));
        }
        if (url.pathname === '/health') {
          res.writeHead(200, { 'Content-Type': 'text/plain' });
          return res.end('ok');
        }
        if (url.pathname === '/vendor/three.module.js') {
          res.writeHead(200, { 'Content-Type': MIME['.js'] });
          return fs.createReadStream(THREE_FILE).pipe(res);
        }
        const name = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
        if (!/^[a-zA-Z0-9_.-]+$/.test(name)) {
          res.writeHead(400);
          return res.end('bad path');
        }
        const file = path.join(PAGE_DIR, name);
        if (!file.startsWith(PAGE_DIR) || !fs.existsSync(file)) {
          res.writeHead(404);
          return res.end('not found');
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        fs.createReadStream(file).pipe(res);
      } catch (e) {
        res.writeHead(500);
        res.end(String(e.message));
      }
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      serverPort = srv.address().port;
      srv.unref(); // do not keep short-lived CLI processes alive
      resolve(serverPort);
    });
  });
  return serverPromise;
}

export function buildSceneConfig({ project, scene, sceneIndex = 0, sceneCount = 1, width, height, fps = 24, duration, seed }) {
  const style = getStyle(project.style);
  const cast = (scene.characters || [])
    .map((name) => (project.characters || []).find((c) => c.name.toLowerCase() === String(name).toLowerCase()))
    .filter(Boolean)
    .map((c) => ({
      name: c.name,
      outfitColor: c.outfitColor,
      skinTone: c.skinTone,
      hairColor: c.hairColor,
      heightFactor: c.heightFactor,
      role: c.role,
    }));
  // If a scene mentions "character" but names none, bring the protagonist on screen.
  if (!cast.length && /character/i.test(String(scene.subject || ''))) {
    const lead = (project.characters || [])[0];
    if (lead) cast.push({ name: lead.name, outfitColor: lead.outfitColor, skinTone: lead.skinTone, hairColor: lead.hairColor, heightFactor: lead.heightFactor, role: lead.role });
  }
  const cfgSeed = seed ?? ((sceneIndex + 1) * 2654435761 + (project.id || '').length * 97) >>> 0;
  return {
    engine: style.engine === 'webgl' ? 'webgl' : style.engine === 'hyperframes' ? 'hyperframes' : 'canvas',
    width,
    height,
    fps,
    duration,
    seed: cfgSeed,
    project: { title: project.title || 'Untitled' },
    sceneIndex,
    sceneCount,
    scene: {
      title: scene.title || `Scene ${sceneIndex + 1}`,
      narration: scene.narration || '',
      visualPrompt: scene.visualPrompt || '',
      subject: scene.subject || subjectForStyle(style),
      mood: scene.mood || '',
      camera: scene.camera || '',
      characters: scene.characters || [],
    },
    cast,
    style: {
      id: style.id,
      name: style.name,
      engine: style.engine,
      mode: style.mode || null,
      variant: style.variant || null,
      palette: style.palette,
      subject: subjectForStyle(style),
    },
  };
}

/**
 * Render one scene clip and poster.
 * @returns {{ok:true, clipPath, posterPath, frames, engineUsed, ms} | {ok:false, error}}
 */
export async function renderScene({ cfg, outDir, clipName, posterName, fps = 24, onProgress, signal }) {
  const port = await ensureServer();
  const token = crypto.randomBytes(8).toString('hex');
  configs.set(token, { ...cfg, fps });
  fs.mkdirSync(outDir, { recursive: true });
  const clipPath = path.join(outDir, clipName);
  const posterPath = path.join(outDir, posterName);
  const tmpClip = clipPath + '.part.mp4';
  const totalFrames = Math.max(1, Math.round(cfg.duration * fps));
  const t0 = Date.now();
  let browser = null;
  let ff = null;

  const cleanup = () => {
    configs.delete(token);
    try {
      if (ff && ff.exitCode === null) ff.kill('SIGKILL');
    } catch {}
    try {
      if (browser) browser.close().catch(() => {});
    } catch {}
    try {
      if (fs.existsSync(tmpClip)) fs.unlinkSync(tmpClip);
    } catch {}
  };

  try {
    const exe = findChrome();
    if (!exe) throw new Error('Chrome not found. Set ALE_CHROME to chrome.exe path.');
    browser = await chromium.launch({
      executablePath: exe,
      headless: true,
      args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required'],
    });
    const page = await browser.newPage({ viewport: { width: cfg.width, height: cfg.height }, deviceScaleFactor: 1 });
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
    page.on('console', (m) => {
      if (m.type() === 'error') pageErrors.push(m.text().slice(0, 300));
    });
    await page.goto(`http://127.0.0.1:${serverPort}/?token=${token}`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window.READY === true, null, { timeout: 45000 }).catch(() => {
      throw new Error(`renderer page never became ready: ${pageErrors.slice(-3).join(' | ') || 'timeout'}`);
    });
    const engineUsed = await page.evaluate(() => document.body.dataset.engine || 'unknown');

    // ffmpeg reading JPEG frames from stdin
    ff = spawn(
      FFMPEG,
      [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', tmpClip,
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] },
    );
    let ffErr = '';
    ff.stderr.on('data', (d) => (ffErr += d));
    ff.stdin.setMaxListeners(0);
    const ffClosed = new Promise((resolve) => ff.on('close', (code) => resolve(code)));
    ff.on('error', (e) => (ffErr += e.message));

    const posterFrame = Math.round(totalFrames * 0.5);
    const writeFrame = async (buf) =>
      new Promise((resolve, reject) => {
        if (ff.exitCode !== null) return reject(new Error('ffmpeg exited early: ' + ffErr.slice(-300)));
        if (ff.stdin.write(buf)) return resolve();
        ff.stdin.once('drain', resolve);
        ff.stdin.once('error', reject);
      });

    for (let f = 0; f < totalFrames; f++) {
      if (signal?.aborted) throw new Error('cancelled');
      if (pageErrors.length > 8) throw new Error('page errors: ' + pageErrors.slice(-3).join(' | '));
      const t = f / fps;
      await page.evaluate((tt) => window.render(tt), t);
      const buf = await page.screenshot({ type: 'jpeg', quality: 88 });
      if (f === posterFrame) fs.writeFileSync(posterPath, buf);
      await writeFrame(buf);
      if (onProgress && (f % 3 === 0 || f === totalFrames - 1)) onProgress({ frame: f + 1, total: totalFrames, pct: (f + 1) / totalFrames });
    }
    ff.stdin.end();
    const code = await ffClosed;
    if (code !== 0) throw new Error(`ffmpeg failed (${code}): ${ffErr.slice(-300)}`);
    fs.renameSync(tmpClip, clipPath);
    if (!fs.existsSync(posterPath)) {
      // fallback poster before closing the browser
      await page.screenshot({ path: posterPath, type: 'jpeg', quality: 85 }).catch(() => {});
    }
    await browser.close().catch(() => {});
    browser = null;
    configs.delete(token);
    return { ok: true, clipPath, posterPath, frames: totalFrames, engineUsed, ms: Date.now() - t0 };
  } catch (e) {
    cleanup();
    return { ok: false, error: String(e.message || e).slice(0, 500), ms: Date.now() - t0 };
  }
}

// Limit concurrent preview-still renders so a gallery page never spawns dozens of browsers at once.
let stillActive = 0;
const stillWaiters = [];
function acquireStill() {
  if (stillActive < 2) {
    stillActive++;
    return Promise.resolve();
  }
  return new Promise((resolve) => stillWaiters.push(resolve));
}
function releaseStill() {
  const next = stillWaiters.shift();
  if (next) next();
  else stillActive = Math.max(0, stillActive - 1);
}

// Render still images (used for style previews / quick look)
export async function renderStill({ cfg, outPath, t = 1, signal }) {
  const port = await ensureServer();
  const token = crypto.randomBytes(8).toString('hex');
  configs.set(token, cfg);
  let browser = null;
  await acquireStill();
  try {
    const exe = findChrome();
    if (!exe) throw new Error('Chrome not found');
    browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] });
    const page = await browser.newPage({ viewport: { width: cfg.width, height: cfg.height }, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${serverPort}/?token=${token}`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window.READY === true, null, { timeout: 45000 });
    await page.evaluate((tt) => window.render(tt), t);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 88 });
    const engineUsed = await page.evaluate(() => document.body.dataset.engine || 'unknown');
    await browser.close().catch(() => {});
    browser = null;
    return { ok: true, outPath, engineUsed };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  } finally {
    configs.delete(token);
    if (browser) await browser.close().catch(() => {});
    releaseStill();
  }
}

// ------------------------------------------------------------------ storyboard
// Renders one still per scene for the visual storyboard grid (cached on disk).
export async function renderStoryboardStill({ project, scene, sceneIndex, sceneCount, outPath, aspect = '16:9', t = 1.5 }) {
  const base = aspect === '9:16' ? { w: 360, h: 640 } : aspect === '1:1' ? { w: 480, h: 480 } : { w: 640, h: 360 };
  const cfg = buildSceneConfig({
    project,
    scene,
    sceneIndex,
    sceneCount,
    width: base.w,
    height: base.h,
    fps: 12,
    duration: 4,
  });
  const r = await renderStill({ cfg, outPath, t });
  return { ...r, width: base.w, height: base.h };
}

// Contact sheet: one thumbnail grid image built from the storyboard stills.
export async function makeContactSheet(files, outPath, { cols, pad = 10, bg = '0x0b0f1a', aspect = '16:9' } = {}) {
  if (!files.length) throw new Error('no storyboard frames');
  const n = files.length;
  const c = cols || Math.min(4, Math.ceil(Math.sqrt(n)));
  const rows = Math.ceil(n / c);
  const cells = c * rows;
  const cellW = aspect === '9:16' ? 270 : aspect === '1:1' ? 420 : 640;
  const cellH = aspect === '9:16' ? 480 : aspect === '1:1' ? 420 : 360;
  const args = ['-y', '-hide_banner', '-loglevel', 'error'];
  for (const f of files) args.push('-i', f);
  for (let i = n; i < cells; i++) args.push('-f', 'lavfi', '-i', `color=c=${bg}:s=${cellW}x${cellH}:d=1`);
  const filters = [];
  for (let i = 0; i < cells; i++) {
    filters.push(`[${i}:v]scale=${cellW}:${cellH}:force_original_aspect_ratio=decrease,pad=${cellW}:${cellH}:(ow-iw)/2:(oh-ih)/2:color=0x0b0f1a,setsar=1[c${i}]`);
  }
  const layout = [];
  for (let i = 0; i < cells; i++) {
    const x = (i % c) * (cellW + pad);
    const y = Math.floor(i / c) * (cellH + pad);
    layout.push(`${x}_${y}`);
  }
  const inLabels = Array.from({ length: cells }, (_, i) => `[c${i}]`).join('');
  filters.push(`${inLabels}xstack=inputs=${cells}:layout=${layout.join('|')}:fill=${bg}[out]`);
  args.push(
    '-filter_complex', filters.join(';'),
    '-map', '[out]', '-frames:v', '1', '-q:v', '3', outPath,
  );
  await new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args, { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`contact sheet failed (${code}): ${err.slice(-300)}`))));
  });
  return outPath;
}
