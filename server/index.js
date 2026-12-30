// ALAVUDIN LAMP ERA — backend server (Express).
// Binds to 127.0.0.1 only. Never returns saved API keys to any client.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, PORT, HOST, DIRS, ASPECTS, DURATIONS } from './config.js';
import { get, save, replace } from './store.js';
import { randomId } from './crypto.js';
import { probeTools } from './tools.js';
import * as providers from './providers/index.js';
import { extractJSON } from './providers/util.js';
import { publicStyles, getStyle, STYLES, LEMO_STYLES, allStyles, createCustomStyle, deleteCustomStyle, styleExists } from './engine/styles.js';
import { previewForStyle, publicVideoTypes, subjectForStyle } from './engine/styleThemes.js';
import { CHAT_BASE, chatSystem, enhancePromptSystem } from './engine/prompts.js';
import * as P from './engine/projects.js';
import * as Q from './engine/queue.js';
import { generateScript } from './engine/scriptGen.js';
import { listVoices, synthesize } from './engine/tts.js';
import { renderProject } from './engine/finalRender.js';
import { renderStill, buildSceneConfig, renderStoryboardStill, makeContactSheet } from './engine/sceneRenderer.js';
import { checkReadability, buildSrt } from './engine/subtitles.js';
import { MUSIC_PRESETS } from './engine/music.js';
import { securityHeaders, originGuard, sanitizeBody, rateLimit, resolveInside, securityStatus } from './security.js';
import { lintText, lintScenes, humanizeSystemPrompt, humanizeScenesSystemPrompt, ruleCatalog, HUMANIZER_GUIDE } from './engine/humanizer.js';
import { designPayload } from './engine/designSystem.js';
import { buildPreflight } from './engine/preflight.js';
import { integrationPayload } from './integrations.js';

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(originGuard);
app.use(express.json({ limit: '2mb' }));
app.use(sanitizeBody);
const apiLimiter = rateLimit({ windowMs: 60_000, max: 600, label: 'API requests' });
const aiLimiter = rateLimit({ windowMs: 60_000, max: 60, label: 'AI requests' });
const uploadLimiter = rateLimit({ windowMs: 60_000, max: 30, label: 'uploads' });
app.use('/api', apiLimiter);

const wrap = (fn) => (req, res) => {
  Promise.resolve(fn(req, res)).catch((e) => {
    if (res.headersSent) {
      try {
        res.end();
      } catch {}
      return;
    }
    const status = e.status || (e.statusCode && e.statusCode >= 400 ? e.statusCode : 500);
    res.status(status).json({ error: String(e.message || e) });
  });
};

// ------------------------------------------------------------------ system
app.get('/api/system', wrap(async (req, res) => {
  const tools = probeTools();
  res.json({
    name: 'ALAVUDIN LAMP ERA',
    version: '1.0.0',
    tools,
    providers: providers.PROVIDER_IDS,
    styles: allStyles().length,
    lemoStyles: LEMO_STYLES.length,
    durations: DURATIONS,
    aspects: ASPECTS,
    musicPresets: MUSIC_PRESETS,
    dataDir: DIRS.data,
    integrations: integrationPayload().count,
  });
}));

app.get('/api/styles', wrap(async (req, res) => {
  const styles = publicStyles();
  const categories = [...new Set(styles.map((s) => s.category))];
  res.json({ styles, total: styles.length, categories, videoTypes: publicVideoTypes(allStyles()) });
}));

app.get('/api/video-types', wrap(async (req, res) => {
  res.json({ videoTypes: publicVideoTypes(allStyles()) });
}));

// "Make a style your own" — clone palette/base into the local custom library.
app.post('/api/styles/custom', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) return res.status(400).json({ error: 'Style name is required.' });
  const base = b.baseStyle && styleExists(b.baseStyle) ? b.baseStyle : null;
  if (b.baseStyle && !base) return res.status(400).json({ error: 'Base style not found.' });
  const style = createCustomStyle({ ...b, baseStyle: base || 'arabian-night' });
  res.status(201).json({ style, total: allStyles().length });
}));

app.delete('/api/styles/custom/:id', wrap(async (req, res) => {
  const list = allStyles().find((s) => s.id === req.params.id && s.custom);
  if (!list) return res.status(404).json({ error: 'custom style not found' });
  deleteCustomStyle(req.params.id);
  res.json({ ok: true, total: allStyles().length });
}));

// Real rendered preview still for a style (cached)
app.get('/api/styles/:id/preview', wrap(async (req, res) => {
  const style = getStyle(req.params.id);
  const aspect = ['16:9', '9:16', '1:1'].includes(req.query.aspect) ? req.query.aspect : '16:9';
  const aspectSlug = aspect.replace(':', 'x');
  const w = aspect === '16:9' ? 640 : aspect === '9:16' ? 360 : 480;
  const h = aspect === '16:9' ? 360 : aspect === '9:16' ? 640 : 480;
  const cacheFile = path.join(DIRS.cache, `style-${style.id}-${aspectSlug}.jpg`);
  if (!fs.existsSync(cacheFile) || Date.now() - fs.statSync(cacheFile).mtimeMs > 7 * 864e5) {
    const themed = previewForStyle(style);
    const cfg = buildSceneConfig({ project: themed.project, scene: themed.scene, sceneIndex: 0, sceneCount: 3, width: w, height: h, fps: 24, duration: 3 });
    const r = await renderStill({ cfg, outPath: cacheFile, t: 1.6 });
    if (!r.ok) throw new Error(r.error || 'preview render failed');
  }
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(cacheFile);
}));

// ------------------------------------------------------------------ settings / API keys
app.get('/api/settings', wrap(async (req, res) => res.json(providers.publicSettings())));

app.post('/api/settings/key/:provider', wrap(async (req, res) => {
  res.json(providers.saveKey(req.params.provider, req.body?.apiKey));
}));

app.delete('/api/settings/key/:provider', wrap(async (req, res) => {
  res.json(providers.removeKey(req.params.provider));
}));

app.put('/api/settings/active', wrap(async (req, res) => {
  res.json(providers.setActiveProvider(req.body?.provider));
}));

app.patch('/api/settings/provider/:provider', wrap(async (req, res) => {
  res.json(providers.updateProvider(req.params.provider, req.body || {}));
}));

app.post('/api/settings/provider/:provider/models', wrap(async (req, res) => {
  const models = await providers.fetchModels(req.params.provider, { baseUrl: req.body?.baseUrl, apiKey: req.body?.apiKey });
  res.json({ models });
}));

app.post('/api/settings/provider/:provider/test', wrap(async (req, res) => {
  const result = await providers.testConnection(req.params.provider, {
    apiKey: req.body?.apiKey,
    baseUrl: req.body?.baseUrl,
    model: req.body?.model,
  });
  res.json(result);
}));

app.patch('/api/settings/preferences', wrap(async (req, res) => {
  res.json({ preferences: providers.savePreferences(req.body || {}) });
}));

// ------------------------------------------------------------------ TTS
app.get('/api/tts/voices', wrap(async (req, res) => {
  const voices = await listVoices();
  res.json({ voices });
}));

const previewDir = path.join(DIRS.cache, 'previews');
app.post('/api/tts/preview', wrap(async (req, res) => {
  const text = String(req.body?.text || '').slice(0, 600).trim();
  if (!text) return res.status(400).json({ error: 'Preview text is empty' });
  const voice = String(req.body?.voice || 'en-US-AriaNeural');
  const rate = Math.max(-50, Math.min(80, Number(req.body?.rate) || 0));
  const pitch = Math.max(-40, Math.min(40, Number(req.body?.pitch) || 0));
  const hash = crypto.createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 16);
  const base = path.join(previewDir, hash);
  const ext = fs.existsSync(`${base}.mp3`) ? '.mp3' : fs.existsSync(`${base}.wav`) ? '.wav' : null;
  let duration = 0;
  let engine = 'cache';
  if (!ext) {
    fs.mkdirSync(previewDir, { recursive: true });
    const out = await synthesize({ text, voice, rate, pitch, outBase: base });
    engine = out.engine;
    duration = out.duration;
  }
  const file = ext || (fs.existsSync(`${base}.mp3`) ? '.mp3' : '.wav');
  res.json({ url: `/api/tts/preview/${hash}${file}`, engine, duration });
}));
app.get('/api/tts/preview/:name', (req, res) => {
  if (!/^[a-f0-9]{16}\.(mp3|wav)$/.test(req.params.name)) return res.status(400).end();
  const f = path.join(previewDir, req.params.name);
  if (!fs.existsSync(f)) return res.status(404).end();
  res.sendFile(f);
});

// ------------------------------------------------------------------ characters library
app.get('/api/characters', wrap(async (req, res) => res.json({ characters: get('characters') })));
app.post('/api/characters', wrap(async (req, res) => {
  const chars = get('characters');
  const c = sanitizeCharacter(req.body || {});
  c.id = randomId('lib');
  chars.unshift(c);
  save('characters');
  res.status(201).json(c);
}));
app.patch('/api/characters/:cid', wrap(async (req, res) => {
  const chars = get('characters');
  const i = chars.findIndex((c) => c.id === req.params.cid);
  if (i < 0) return res.status(404).json({ error: 'character not found' });
  chars[i] = { ...chars[i], ...sanitizeCharacter({ ...chars[i], ...req.body }, chars[i]), id: chars[i].id };
  save('characters');
  res.json(chars[i]);
}));
app.delete('/api/characters/:cid', wrap(async (req, res) => {
  const chars = get('characters');
  const before = chars.length;
  const out = chars.filter((c) => c.id !== req.params.cid);
  if (out.length === before) return res.status(404).json({ error: 'character not found' });
  replace('characters', out);
  res.json({ ok: true });
}));

function sanitizeCharacter(input, prev = {}) {
  const hexOk = (v, f) => (/^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : f);
  const pick = (k, max = 400) => (input[k] !== undefined ? String(input[k]).slice(0, max) : prev[k] || '');
  return {
    name: String(input.name ?? prev.name ?? 'Character').slice(0, 60),
    role: ['protagonist', 'antagonist', 'supporting'].includes(String(input.role ?? prev.role)) ? String(input.role ?? prev.role) : 'supporting',
    appearance: pick('appearance', 600),
    face: pick('face', 300),
    outfit: pick('outfit', 400),
    outfitColor: hexOk(input.outfitColor ?? prev.outfitColor, '#7c3aed'),
    skinTone: hexOk(input.skinTone ?? prev.skinTone, '#d9a066'),
    hairColor: hexOk(input.hairColor ?? prev.hairColor, '#1f1300'),
    voice: pick('voice', 120),
    personality: pick('personality', 300),
    heightFactor: Math.min(1.25, Math.max(0.8, Number(input.heightFactor ?? prev.heightFactor) || 1)),
  };
}

// ------------------------------------------------------------------ projects
app.get('/api/projects', wrap(async (req, res) => {
  const list = P.listProjects().map((p) => ({
    id: p.id,
    title: p.title,
    style: p.style,
    aspect: p.aspect,
    durationTarget: p.durationTarget,
    totalDuration: p.totalDuration || 0,
    sceneCount: p.scenes.length,
    completed: p.scenes.filter((s) => s.status === 'completed').length,
    poster: (p.scenes.find((s) => s.clip?.poster) || {}).clip?.poster || null,
    posterSceneId: (p.scenes.find((s) => s.clip?.poster) || {}).id || null,
    render: p.render?.status || 'idle',
    updatedAt: p.updatedAt,
    createdAt: p.createdAt,
    queue: p.queue || null,
  }));
  res.json({ projects: list, activeGeneration: Q.activeRunnerInfo() });
}));

app.post('/api/projects', wrap(async (req, res) => {
  const p = P.createProject(req.body || {});
  res.status(201).json(p);
}));

app.get('/api/projects/:id', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  res.json({ project: p, queue: Q.queueState(p.id), limits: { durations: DURATIONS, aspects: ASPECTS, fps: [12, 15, 24] } });
}));

app.patch('/api/projects/:id', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const b = req.body || {};
  if (typeof b.title === 'string') p.title = b.title.slice(0, 120) || p.title;
  if (typeof b.idea === 'string') p.idea = b.idea.slice(0, 8000);
  if (typeof b.language === 'string') p.language = b.language.slice(0, 40);
  if (typeof b.extraInstructions === 'string') p.extraInstructions = b.extraInstructions.slice(0, 1000);
  if (b.style) p.style = getStyle(b.style).id;
  if (['16:9', '9:16', '1:1'].includes(b.aspect)) p.aspect = b.aspect;
  if (b.durationTarget !== undefined) p.durationTarget = Math.min(1200, Math.max(10, Number(b.durationTarget) || 60));
  if ([12, 15, 24].includes(Number(b.fps))) p.fps = Number(b.fps);
  if (typeof b.subtitles === 'boolean') p.subtitles = b.subtitles;
  if (b.voice && typeof b.voice === 'object') {
    if (typeof b.voice.voice === 'string') p.voice.voice = b.voice.voice.slice(0, 80);
    if (b.voice.rate !== undefined) p.voice.rate = Math.max(-50, Math.min(80, Number(b.voice.rate) || 0));
    if (b.voice.pitch !== undefined) p.voice.pitch = Math.max(-40, Math.min(40, Number(b.voice.pitch) || 0));
  }
  if (typeof b.sfx === 'boolean') p.sfx = b.sfx;
  if (b.renderOptions && typeof b.renderOptions === 'object') {
    const ro = { ...(p.renderOptions || {}) };
    if (['source', '1080p'].includes(b.renderOptions.quality)) ro.quality = b.renderOptions.quality;
    if (b.renderOptions.grain !== undefined) {
      if (b.renderOptions.grain === 'auto') ro.grain = 'auto';
      else if (Number.isFinite(Number(b.renderOptions.grain))) ro.grain = Math.max(0, Math.min(12, Math.round(Number(b.renderOptions.grain))));
    }
    p.renderOptions = ro;
  }
  if (b.music && typeof b.music === 'object') {
    p.music = { ...p.music, ...b.music };
    if (typeof b.music.volume === 'number') p.music.volume = Math.max(0, Math.min(1, b.music.volume));
  }
  if (Array.isArray(b.characters)) p.characters = b.characters.filter(Boolean).map((c) => ({ ...sanitizeCharacter(c), id: c.id || randomId('pchar') }));
  P.saveProject(p);
  res.json(p);
}));

app.delete('/api/projects/:id', wrap(async (req, res) => {
  if (Q.queueState(req.params.id).active) Q.stopQueue(req.params.id);
  cancelRender(req.params.id);
  res.json({ ok: P.deleteProject(req.params.id) });
}));

app.patch('/api/projects/:id/characters', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const chars = Array.isArray(req.body?.characters) ? req.body.characters : [];
  p.characters = chars.filter(Boolean).map((c) => ({ ...sanitizeCharacter(c), id: c.id || randomId('pchar') }));
  P.saveProject(p);
  res.json({ characters: p.characters });
}));

// ---- AI script generation -----------------------------------------------------
app.post('/api/projects/:id/script', aiLimiter, wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  if (!p.idea || p.idea.trim().length < 8) return res.status(400).json({ error: 'Write your video idea first (at least a sentence).' });
  if (Q.queueState(p.id).active) return res.status(409).json({ error: 'Stop scene generation before rewriting the script.' });
  const out = await generateScript(p, { provider: req.body?.provider, model: req.body?.model });
  const fresh = P.requireProject(p.id);
  if ((!fresh.title || fresh.title === 'Untitled Video') && out.title) fresh.title = out.title.slice(0, 120);
  fresh.script = { title: out.title, logline: out.logline, generatedAt: new Date().toISOString() };
  // merge characters by name (preserve ids when re-generating)
  const merged = [];
  for (const c of out.characters) {
    const existing = (fresh.characters || []).find((x) => x.name.toLowerCase() === c.name.toLowerCase());
    merged.push(existing ? { ...existing, ...c, id: existing.id } : { ...c, id: randomId('pchar') });
  }
  fresh.characters = merged;
  // also add to library (avoid duplicates)
  const lib = get('characters');
  for (const c of merged) {
    const ex = lib.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
    if (ex) Object.assign(ex, c, { id: ex.id });
    else lib.unshift({ ...c, id: randomId('lib') });
  }
  save('characters');
  fresh.scenes = out.scenes.map((s, i) => ({
    id: randomId('scn'),
    ...s,
    narration: s.narration,
    status: 'pending',
    error: null,
    progress: 0,
    audio: null,
    clip: null,
    createdAt: new Date().toISOString(),
  }));
  fresh.queue = { state: 'idle', message: `${fresh.scenes.length} scenes ready`, updatedAt: new Date().toISOString() };
  P.saveProject(fresh);
  res.json({ project: fresh });
}));

// ---- scenes CRUD ---------------------------------------------------------------
app.post('/api/projects/:id/scenes', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const b = req.body || {};
  const s = {
    id: randomId('scn'),
    title: String(b.title || `Scene ${p.scenes.length + 1}`).slice(0, 120),
    narration: String(b.narration || '').slice(0, 1200),
    visualPrompt: String(b.visualPrompt || '').slice(0, 800),
    camera: String(b.camera || 'slow push-in').slice(0, 60),
    mood: String(b.mood || '').slice(0, 40),
    subject: String(b.subject || subjectForStyle(getStyle(p.style))).toLowerCase().slice(0, 30),
    characters: Array.isArray(b.characters) ? b.characters.slice(0, 4).map(String) : [],
    status: 'pending',
    error: null,
    progress: 0,
    audio: null,
    clip: null,
    createdAt: new Date().toISOString(),
  };
  p.scenes.push(s);
  P.saveProject(p);
  res.status(201).json({ scene: s, project: p });
}));

app.patch('/api/projects/:id/scenes/:sid', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const s = p.scenes.find((x) => x.id === req.params.sid);
  if (!s) return res.status(404).json({ error: 'scene not found' });
  if (s.status === 'generating') return res.status(409).json({ error: 'Scene is generating — wait or stop the queue first.' });
  const b = req.body || {};
  let narrationChanged = false;
  let visualChanged = false;
  for (const [key, max] of [['title', 120], ['narration', 1200], ['visualPrompt', 800], ['camera', 60], ['mood', 40], ['subject', 30]]) {
    if (typeof b[key] === 'string' && b[key] !== s[key]) {
      if (key === 'narration') narrationChanged = true;
      if (key === 'visualPrompt' || key === 'title' || key === 'subject' || key === 'camera' || key === 'mood') visualChanged = true;
      s[key] = key === 'subject' ? b[key].toLowerCase().slice(0, max) : b[key].slice(0, max);
    }
  }
  if (Array.isArray(b.characters) && JSON.stringify(b.characters) !== JSON.stringify(s.characters)) {
    s.characters = b.characters.slice(0, 4).map(String);
    visualChanged = true;
  }
  if (b.duration !== undefined && Number(b.duration) > 0) {
    // manual duration override is stored as an estimated floor when no audio
    s.manualDuration = Math.min(30, Math.max(3, Number(b.duration)));
  }
  P.invalidateScene(p, s, { narration: narrationChanged, visual: visualChanged && !narrationChanged });
  if (b.duration !== undefined && Number(b.duration) > 0 && !narrationChanged && !visualChanged) {
    s.duration = s.manualDuration;
  }
  P.saveProject(p);
  res.json({ scene: s, project: p });
}));

app.delete('/api/projects/:id/scenes/:sid', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const i = p.scenes.findIndex((x) => x.id === req.params.sid);
  if (i < 0) return res.status(404).json({ error: 'scene not found' });
  if (p.scenes[i].status === 'generating') return res.status(409).json({ error: 'Scene is generating — stop the queue first.' });
  const files = P.sceneFiles(p, p.scenes[i]);
  for (const f of [files.clip, files.poster, files.audioBase + '.mp3', files.audioBase + '.wav', files.audioBase + '.txt', files.srt]) {
    try {
      fs.unlinkSync(f);
    } catch {}
  }
  p.scenes.splice(i, 1);
  P.saveProject(p);
  res.json({ project: p });
}));

app.post('/api/projects/:id/scenes/reorder', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const order = Array.isArray(req.body?.order) ? req.body.order : [];
  if (order.length !== p.scenes.length) return res.status(400).json({ error: 'order must list every scene id' });
  const map = new Map(p.scenes.map((s) => [s.id, s]));
  const next = order.map((id) => map.get(id));
  if (next.some((s) => !s)) return res.status(400).json({ error: 'unknown scene id in order' });
  p.scenes = next;
  P.saveProject(p);
  res.json({ project: p });
}));

// regenerate one scene: drop clip (keep voiceover) + queue it
app.post('/api/projects/:id/scenes/:sid/regenerate', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const s = p.scenes.find((x) => x.id === req.params.sid);
  if (!s) return res.status(404).json({ error: 'scene not found' });
  if (s.status === 'generating') return res.status(409).json({ error: 'Already generating' });
  P.invalidateScene(p, s, { visual: true });
  P.saveProject(p);
  const st = Q.startQueue(p.id);
  res.json({ queue: st, scene: s });
}));

// regenerate voiceover only
app.post('/api/projects/:id/scenes/:sid/voice', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const s = p.scenes.find((x) => x.id === req.params.sid);
  if (!s) return res.status(404).json({ error: 'scene not found' });
  if (s.status === 'generating') return res.status(409).json({ error: 'Already generating' });
  if (!s.narration?.trim()) return res.status(400).json({ error: 'Scene has no narration text' });
  const audioBase = path.join(P.projectDir(p.id), 'audio', s.id);
  const tts = await synthesize({ text: s.narration, voice: p.voice.voice, rate: p.voice.rate || 0, pitch: p.voice.pitch || 0, outBase: audioBase });
  s.audio = {
    file: path.relative(P.projectDir(p.id), tts.file).split(path.sep).join('/'),
    engine: tts.engine,
    voice: p.voice.voice,
    duration: Math.round(tts.duration * 1000) / 1000,
    words: tts.words,
  };
  P.invalidateScene(p, s, { visual: true });
  P.saveProject(p);
  res.json({ scene: s, project: p });
}));

// ---- sequential generation queue ---------------------------------------------------
app.post('/api/projects/:id/generate', wrap(async (req, res) => {
  const st = Q.startQueue(req.params.id);
  res.json({ queue: st });
}));
app.post('/api/projects/:id/pause', wrap(async (req, res) => res.json({ queue: Q.pauseQueue(req.params.id) })));
app.post('/api/projects/:id/resume', wrap(async (req, res) => res.json({ queue: Q.resumeQueue(req.params.id) })));
app.post('/api/projects/:id/stop', wrap(async (req, res) => res.json({ queue: Q.stopQueue(req.params.id) })));
app.get('/api/projects/:id/status', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  res.json({
    queue: Q.queueState(p.id),
    scenes: p.scenes.map((s) => ({ id: s.id, index: s.index, status: s.status, progress: s.progress, error: s.error, duration: s.duration, start: s.start, clip: s.clip, audio: s.audio ? { duration: s.audio.duration, engine: s.audio.engine } : null })),
    totalDuration: p.totalDuration,
    render: renderStatus(p.id),
  });
}));

// ---- scene media & downloads ---------------------------------------------------------
app.get('/api/projects/:id/scenes/:sid/clip', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const s = p.scenes.find((x) => x.id === req.params.sid);
  if (!s?.clip?.file) return res.status(404).json({ error: 'clip not generated' });
  const f = resolveInside(P.projectDir(p.id), s.clip.file);
  if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'clip file missing' });
  res.sendFile(f);
}));
app.get('/api/projects/:id/scenes/:sid/poster', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const s = p.scenes.find((x) => x.id === req.params.sid);
  if (!s?.clip?.poster) return res.status(404).json({ error: 'poster not generated' });
  const f = resolveInside(P.projectDir(p.id), s.clip.poster);
  if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'poster missing' });
  res.sendFile(f);
}));
app.get('/api/projects/:id/scenes/:sid/audio', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const s = p.scenes.find((x) => x.id === req.params.sid);
  if (!s?.audio?.file) return res.status(404).json({ error: 'audio not generated' });
  const f = resolveInside(P.projectDir(p.id), s.audio.file);
  if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'audio missing' });
  res.sendFile(f);
}));

// ---- final render -----------------------------------------------------------------------
const renderJobs = new Map();
function renderStatus(projectId) {
  const p = P.requireProject(projectId);
  const j = renderJobs.get(projectId);
  if (j) return { status: 'rendering', progress: j.pct, message: j.message, output: null, error: null };
  return p.render || { status: 'idle', progress: 0, output: null, error: null };
}
function cancelRender(projectId) {
  const j = renderJobs.get(projectId);
  if (j) {
    try {
      j.abort.abort();
    } catch {}
  }
}
app.post('/api/projects/:id/render', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  if (renderJobs.has(p.id)) return res.status(409).json({ error: 'A render is already running for this project.' });
  if (p.render?.status === 'rendering') p.render = { status: 'idle', progress: 0, output: null, error: null };
  const missing = p.scenes.filter((s) => s.status !== 'completed');
  if (!p.scenes.length) throw Object.assign(new Error('No scenes to render.'), { status: 400 });
  if (missing.length) throw Object.assign(new Error(`${missing.length} scene(s) are not completed yet.`), { status: 400 });
  const job = { abort: new AbortController(), pct: 0, message: 'Starting render…' };
  renderJobs.set(p.id, job);
  p.render = { status: 'rendering', progress: 0, output: null, error: null };
  save('projects');
  (async () => {
    try {
      await renderProject(p.id, {
        signal: job.abort.signal,
        onProgress: (pct, message) => {
          job.pct = Math.max(0, Math.min(1, pct));
          job.message = message || '';
        },
      });
      const fresh = P.requireProject(p.id);
      fresh.render = { ...fresh.render, status: 'completed', progress: 1 };
      P.saveProject(fresh);
    } catch (e) {
      const fresh = P.requireProject(p.id);
      const cancelled = /cancelled/i.test(String(e.message || ''));
      fresh.render = { status: cancelled ? 'cancelled' : 'failed', progress: 0, output: cancelled ? fresh.render?.output || null : null, error: cancelled ? 'Render cancelled' : String(e.message || e).slice(0, 500) };
      P.saveProject(fresh);
    } finally {
      renderJobs.delete(p.id);
    }
  })();
  res.json({ render: { status: 'rendering', progress: 0 } });
}));
app.get('/api/projects/:id/render/status', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  res.json({ render: renderStatus(p.id), history: p.renderHistory || [] });
}));
app.post('/api/projects/:id/render/cancel', wrap(async (req, res) => {
  const had = renderJobs.has(req.params.id);
  cancelRender(req.params.id);
  res.json({ cancelled: had });
}));
app.get('/api/projects/:id/download', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const relFile = p.render?.output || req.query.file;
  if (!relFile) return res.status(404).json({ error: 'No rendered video yet.' });
  const f = resolveInside(P.projectDir(p.id), String(relFile));
  if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'Rendered file not found.' });
  res.download(f, `alavudin-${p.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 40) || 'video'}.mp4`);
}));
app.get('/api/projects/:id/render/video', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const relFile = req.query.file || p.render?.output;
  if (!relFile) return res.status(404).json({ error: 'No rendered video yet.' });
  const f = resolveInside(P.projectDir(p.id), String(relFile));
  if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'Rendered file not found.' });
  res.sendFile(f);
}));

// ---- storyboard, subtitle readability & SRT export ---------------------------------------
const storyboardRoot = path.join(DIRS.cache, 'storyboard');
function storyboardKey(p) {
  return crypto
    .createHash('sha1')
    .update(JSON.stringify({
      style: p.style,
      aspect: p.aspect,
      scenes: (p.scenes || []).map((s) => [s.id, s.title, s.visualPrompt, s.subject, s.camera, s.mood, s.narration, s.characters]),
    }))
    .digest('hex')
    .slice(0, 12);
}
async function ensureStoryboard(p, { force = false } = {}) {
  if (!p.scenes?.length) throw Object.assign(new Error('No scenes yet — generate the script and scenes first.'), { status: 400 });
  const key = storyboardKey(p);
  const dir = path.join(storyboardRoot, p.id, key);
  const metaFile = path.join(dir, 'meta.json');
  let meta = null;
  if (!force && fs.existsSync(metaFile)) {
    try {
      meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    } catch {}
  }
  if (!meta || meta.key !== key) {
    fs.rmSync(path.join(storyboardRoot, p.id), { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const scenes = [];
    for (let i = 0; i < p.scenes.length; i++) {
      const s = p.scenes[i];
      const name = `scene-${String(i + 1).padStart(2, '0')}.jpg`;
      const out = path.join(dir, name);
      const r = await renderStoryboardStill({ project: p, scene: s, sceneIndex: i, sceneCount: p.scenes.length, outPath: out, aspect: p.aspect, t: 1.6 });
      if (!r.ok) throw new Error(`storyboard scene ${i + 1}: ${r.error || 'render failed'}`);
      scenes.push({ id: s.id, index: i, title: s.title || `Scene ${i + 1}`, file: name, width: r.width, height: r.height });
    }
    meta = { key, projectId: p.id, aspect: p.aspect, generatedAt: new Date().toISOString(), scenes };
    fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));
    return { dir, meta };
  }
  return { dir, meta };
}
app.get('/api/projects/:id/storyboard', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const { meta } = await ensureStoryboard(p, { force: req.query.refresh === '1' });
  res.json({
    storyboard: {
      key: meta.key,
      aspect: meta.aspect,
      generatedAt: meta.generatedAt,
      scenes: meta.scenes.map((s) => ({ ...s, url: `/api/projects/${p.id}/storyboard/${s.id}?k=${meta.key}` })),
      sheet: `/api/projects/${p.id}/storyboard/sheet?k=${meta.key}`,
    },
  });
}));
app.get('/api/projects/:id/storyboard/sheet', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const { dir, meta } = await ensureStoryboard(p, { force: req.query.refresh === '1' });
  const sheetFile = path.join(dir, 'sheet.jpg');
  if (!fs.existsSync(sheetFile) || Date.now() - fs.statSync(sheetFile).mtimeMs > 6 * 3600e3) {
    const files = meta.scenes.map((s) => path.join(dir, s.file)).filter((f) => fs.existsSync(f));
    await makeContactSheet(files, sheetFile, { aspect: p.aspect });
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(sheetFile);
}));
app.get('/api/projects/:id/storyboard/:sid', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const { dir, meta } = await ensureStoryboard(p);
  const s = meta.scenes.find((x) => x.id === req.params.sid);
  if (!s) return res.status(404).json({ error: 'storyboard scene not found' });
  const f = path.join(dir, s.file);
  if (!fs.existsSync(f)) return res.status(404).json({ error: 'storyboard still missing' });
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(f);
}));
app.get('/api/projects/:id/readability', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  res.json({ readability: checkReadability(p) });
}));
app.get('/api/projects/:id/subtitles.srt', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  const srt = buildSrt(p);
  if (!srt.trim()) return res.status(404).json({ error: 'No narration text yet — subtitles are empty.' });
  const base = (p.title || 'alavudin').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 40) || 'alavudin';
  res.setHeader('Content-Type', 'application/x-subrip; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${base}.srt"`);
  res.send(srt);
}));

// ------------------------------------------------------------------ AI chat (SSE)
app.get('/api/chats', wrap(async (req, res) => {
  res.json({
    chats: get('chats')
      .map((c) => ({ id: c.id, title: c.title, projectId: c.projectId || null, updatedAt: c.updatedAt, count: c.messages.length }))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))),
  });
}));
app.get('/api/chats/:id', wrap(async (req, res) => {
  const c = get('chats').find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: 'chat not found' });
  res.json(c);
}));
app.delete('/api/chats/:id', wrap(async (req, res) => {
  const chats = get('chats');
  const i = chats.findIndex((x) => x.id === req.params.id);
  if (i >= 0) {
    chats.splice(i, 1);
    save('chats');
  }
  res.json({ ok: true });
}));

app.post('/api/ai/chat', aiLimiter, async (req, res) => {
  const { messages, projectId, provider, model, chatId } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: 'messages array required' });
  const clean = messages
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .slice(-30)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));
  if (!clean.length) return res.status(400).json({ error: 'no valid messages' });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  const ac = new AbortController();
  // Abort the upstream stream only if the client disconnects before we finish.
  res.on('close', () => {
    if (!res.writableEnded) ac.abort();
  });
  let full = '';
  try {
    const proj = projectId ? P.findProject(projectId) : null;
    let system = chatSystem(proj);
    for await (const piece of providers.streamChat({ provider, model, messages: clean, system, temperature: 0.7, signal: ac.signal })) {
      full += piece;
      send({ type: 'delta', text: piece });
    }
    if (!full.trim()) throw new Error('The provider returned an empty reply.');
    // persist conversation
    const chats = get('chats');
    let chat = chatId ? chats.find((c) => c.id === chatId) : null;
    if (!chat) {
      chat = { id: randomId('chat'), title: clean[clean.length - 1].content.slice(0, 60), projectId: projectId || null, messages: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      chats.unshift(chat);
    }
    chat.messages.push(...clean.slice(-1), { role: 'assistant', content: full });
    chat.updatedAt = new Date().toISOString();
    save('chats');
    send({ type: 'done', text: full, chatId: chat.id });
  } catch (e) {
    send({ type: 'error', message: String(e.message || e) });
  }
  res.end();
});

app.post('/api/ai/enhance', aiLimiter, wrap(async (req, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) return res.status(400).json({ error: 'Prompt is empty' });
  const style = req.body?.style ? getStyle(req.body.style) : null;
  const user = `Prompt: ${prompt}${style ? `\nTarget style: ${style.name} — ${style.promptFragment}` : ''}`;
  const out = await providers.chatOnce({
    provider: req.body?.provider,
    model: req.body?.model,
    system: enhancePromptSystem(),
    messages: [{ role: 'user', content: user }],
    temperature: 0.7,
    maxTokens: 500,
  });
  res.json({ prompt: out.trim().replace(/^"|"$/g, '') });
}));

// ------------------------------------------------------------------ media library (music uploads)
app.get('/api/media', wrap(async (req, res) => res.json({
  media: get('media').map(({ path: _p, ...rest }) => rest),
})));

app.post('/api/media/upload', uploadLimiter, express.raw({ type: '*/*', limit: '64mb' }), wrap(async (req, res) => {
  const name = String(req.query.name || 'upload.bin').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
  const kind = ['music', 'sfx', 'image'].includes(String(req.query.kind)) ? String(req.query.kind) : 'music';
  const mime = String(req.headers['content-type'] || 'application/octet-stream').split(';')[0];
  const buf = req.body;
  if (!Buffer.isBuffer(buf) || !buf.length) return res.status(400).json({ error: 'Empty upload (POST raw bytes)' });
  const ALLOWED_EXT = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.jpg', '.jpeg', '.png', '.webp', '.mp4', '.webm']);
  const rawExt = path.extname(name).toLowerCase();
  const guessed = mime.includes('mpeg')
    ? '.mp3'
    : mime.includes('wav')
      ? '.wav'
      : mime.includes('ogg')
        ? '.ogg'
        : mime.includes('png')
          ? '.png'
          : mime.includes('jpeg') || mime.includes('jpg')
            ? '.jpg'
            : mime.includes('webp')
              ? '.webp'
              : mime.includes('mp4')
                ? '.mp4'
                : null;
  const ext = ALLOWED_EXT.has(rawExt) ? rawExt : guessed;
  if (!ext) return res.status(415).json({ error: 'Unsupported upload type. Use audio (mp3, wav, ogg, m4a, aac, flac), image (jpg, png, webp) or video (mp4, webm).' });
  const id = randomId('med');
  const file = path.join(DIRS.media, id + ext);
  fs.writeFileSync(file, buf);
  const rec = { id, name, kind, mime, ext, size: buf.length, path: file, createdAt: new Date().toISOString() };
  const media = get('media');
  media.unshift(rec);
  save('media');
  res.status(201).json({ id: rec.id, name: rec.name, kind: rec.kind, size: rec.size, ext: rec.ext });
}));
app.get('/api/media/:id/file', wrap(async (req, res) => {
  const m = get('media').find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'media not found' });
  const safe = resolveInside(DIRS.media, path.relative(DIRS.media, m.path));
  if (!safe || !fs.existsSync(safe)) return res.status(404).json({ error: 'media not found' });
  res.sendFile(safe);
}));
app.delete('/api/media/:id', wrap(async (req, res) => {
  const media = get('media');
  const i = media.findIndex((m) => m.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'media not found' });
  try {
    fs.unlinkSync(media[i].path);
  } catch {}
  media.splice(i, 1);
  save('media');
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ design system, humanizer, security & pre-flight
// (awesome-design-md + stitch-skills design system, humanizer, Claude-BugHunter hardening, superpowers verification)
app.get('/api/design', wrap(async (req, res) => {
  res.json({ ...designPayload(), integrations: integrationPayload().integrations });
}));
app.get('/api/integrations', wrap(async (req, res) => res.json(integrationPayload())));
app.get('/api/security/status', wrap(async (req, res) => res.json(securityStatus())));
app.get('/api/humanizer/rules', wrap(async (req, res) => res.json({ rules: ruleCatalog(), guide: HUMANIZER_GUIDE })));

app.post('/api/tools/humanize/check', wrap(async (req, res) => {
  const b = req.body || {};
  if (Array.isArray(b.scenes)) {
    const scenes = b.scenes.slice(0, 200).map((s) => ({ title: String(s?.title || '').slice(0, 120), narration: String(s?.narration || '').slice(0, 4000) }));
    return res.json({ report: lintScenes(scenes) });
  }
  const text = String(b.text || '').slice(0, 20000);
  if (!text.trim()) return res.status(400).json({ error: 'Text is empty.' });
  const analysis = lintText(text);
  res.json({ analysis, report: { overall: analysis, scenes: [], flaggedScenes: analysis.totalIssues ? 1 : 0, sceneCount: 1 } });
}));

app.post('/api/tools/humanize/rewrite', aiLimiter, wrap(async (req, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 6000);
  if (!text) return res.status(400).json({ error: 'Text is empty.' });
  const out = await providers.chatOnce({
    provider: req.body?.provider,
    model: req.body?.model,
    system: humanizeSystemPrompt({ voiceSample: String(req.body?.voiceSample || '').slice(0, 1200), language: String(req.body?.language || '').slice(0, 40) }),
    messages: [{ role: 'user', content: text }],
    temperature: 0.5,
    maxTokens: Math.min(2000, Math.max(300, text.length)),
  });
  const rewritten = out.trim().replace(/^```[a-z]*\s*/i, '').replace(/```$/i, '').trim();
  res.json({ text: rewritten || text, before: lintText(text), after: lintText(rewritten || text) });
}));

app.get('/api/projects/:id/humanizer', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  res.json({ report: lintScenes(p.scenes || []) });
}));

// Rewrite every scene narration with the active AI provider using Humanizer rules.
app.post('/api/projects/:id/humanize', aiLimiter, wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  if (Q.queueState(p.id).active) return res.status(409).json({ error: 'Stop scene generation before rewriting narration.' });
  if (!p.scenes?.length) return res.status(400).json({ error: 'No scenes yet — generate the script first.' });
  const before = lintScenes(p.scenes);
  let changed = 0;
  const CHUNK = 12;
  for (let start = 0; start < p.scenes.length; start += CHUNK) {
    const chunk = p.scenes.slice(start, start + CHUNK);
    const input = chunk.map((s, i) => ({ index: start + i, text: s.narration || '' })).filter((x) => x.text.trim());
    if (!input.length) continue;
    const raw = await providers.chatOnce({
      provider: req.body?.provider,
      model: req.body?.model,
      system: humanizeScenesSystemPrompt(),
      messages: [{ role: 'user', content: JSON.stringify(input) }],
      temperature: 0.45,
      maxTokens: Math.min(6000, 400 + input.length * 220),
    });
    let parsed;
    try {
      parsed = extractJSON(raw);
    } catch {
      continue;
    }
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.narrations) ? parsed.narrations : [];
    for (const item of arr) {
      const idx = Number(item?.index);
      const next = String(item?.text || '').trim();
      if (!Number.isInteger(idx) || idx < start || idx >= start + chunk.length || !next) continue;
      const scene = p.scenes[idx];
      if (next.slice(0, 1200) === scene.narration) continue;
      scene.narration = next.slice(0, 1200);
      P.invalidateScene(p, scene, { narration: true });
      changed++;
    }
  }
  if (changed) {
    p.script = { ...(p.script || {}), humanizedAt: new Date().toISOString() };
    P.saveProject(p);
  }
  const fresh = P.requireProject(p.id);
  res.json({ project: fresh, changed, before, after: lintScenes(fresh.scenes) });
}));

app.get('/api/projects/:id/preflight', wrap(async (req, res) => {
  const p = P.requireProject(req.params.id);
  res.json({ preflight: buildPreflight(p) });
}));

// ------------------------------------------------------------------ static client
const DIST = path.join(ROOT, 'client', 'dist');
if (fs.existsSync(DIST)) {
  // Inkplainer whiteboard studio (vendor files under client/public/whiteboard)
  // uses inline scripts and is embedded same-origin from the /whiteboard page.
  app.get('/whiteboard/index.html', (req, res) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; worker-src 'self' blob:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'",
    );
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.sendFile(path.join(DIST, 'whiteboard', 'index.html'));
  });
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST, 'index.html'));
  });
} else {
  app.get('/', (req, res) => res.type('text/plain').send('ALAVUDIN LAMP ERA API is running. Build the client with: npm run build'));
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  res.status(status).json({ error: String(err.message || err) });
});

app.listen(PORT, HOST, () => {
  const tools = probeTools();
  console.log(`ALAVUDIN LAMP ERA server → http://${HOST}:${PORT}`);
  console.log(`ffmpeg=${tools.ffmpeg.available} chrome=${tools.chrome.available} edge-tts=${tools.edgeTts.available}`);
});
