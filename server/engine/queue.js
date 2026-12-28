// Sequential scene generation queue.
//
// One project generates at a time, one scene at a time. A scene becomes
// "completed" only after its frames are encoded and ffmpeg exits 0.
// Pause takes effect between scenes; stop aborts the current render cleanly.
import fs from 'node:fs';
import path from 'node:path';
import { dimsFor } from '../config.js';
import { requireProject, saveProject, ensureProjectDirs, projectDir, estimateDuration } from './projects.js';
import { buildSceneConfig, renderScene } from './sceneRenderer.js';
import { synthesize } from './tts.js';
import { get } from '../store.js';

const runners = new Map();
let activeProjectId = null;

function rel(projectId, abs) {
  return path.relative(projectDir(projectId), abs).split(path.sep).join('/');
}

function blankState() {
  return { active: false, paused: false, message: '', currentSceneId: null, progress: null, startedAt: null };
}

export function queueState(projectId) {
  const r = runners.get(projectId);
  if (!r) {
    const p = requireProject(projectId);
    return { ...blankState(), ...(p.queue || {}), active: false };
  }
  return {
    active: true,
    paused: r.paused,
    message: r.message,
    currentSceneId: r.current,
    progress: r.progress,
    startedAt: r.startedAt,
    globalBlockedBy: activeProjectId && activeProjectId !== projectId ? activeProjectId : null,
  };
}

export function activeRunnerInfo() {
  if (!activeProjectId) return null;
  return { projectId: activeProjectId, ...queueState(activeProjectId) };
}

function waitResume(r) {
  return new Promise((resolve) => r.resumeWaiters.push(resolve));
}

export function startQueue(projectId) {
  if (runners.has(projectId)) {
    const r = runners.get(projectId);
    if (r.paused) return resumeQueue(projectId);
    return queueState(projectId);
  }
  if (activeProjectId) {
    const e = new Error('Another project is currently generating. Pause/stop it first — only one scene renders at a time on this machine.');
    e.status = 409;
    throw e;
  }
  const p = requireProject(projectId);
  const pending = p.scenes.filter((s) => s.status === 'pending' || s.status === 'failed');
  if (!pending.length) {
    const e = new Error(p.scenes.length ? 'All scenes are already completed. Use Regenerate on a scene to redo it.' : 'No scenes yet. Generate a script first.');
    e.status = 400;
    throw e;
  }
  // failed scenes are retried when the user starts the queue again
  for (const s of p.scenes) if (s.status === 'failed') { s.status = 'pending'; s.error = null; }
  saveProject(p);

  const runner = {
    projectId,
    paused: false,
    stop: false,
    running: true,
    current: null,
    progress: null,
    message: 'Starting queue…',
    startedAt: new Date().toISOString(),
    resumeWaiters: [],
    abort: null,
  };
  runners.set(projectId, runner);
  activeProjectId = projectId;
  run(runner).catch((e) => console.error('[queue] fatal', e));
  return queueState(projectId);
}

export function pauseQueue(projectId) {
  const r = runners.get(projectId);
  if (!r) {
    const e = new Error('Queue is not running');
    e.status = 400;
    throw e;
  }
  r.paused = true;
  r.message = r.current ? 'Pausing after current scene finishes…' : 'Paused';
  return queueState(projectId);
}

export function resumeQueue(projectId) {
  const r = runners.get(projectId);
  if (!r) {
    const p = requireProject(projectId);
    if (p.queue?.paused) return startQueue(projectId);
    const e = new Error('Queue is not paused');
    e.status = 400;
    throw e;
  }
  r.paused = false;
  r.message = 'Resuming…';
  const w = r.resumeWaiters.splice(0);
  w.forEach((fn) => fn());
  return queueState(projectId);
}

export function stopQueue(projectId) {
  const r = runners.get(projectId);
  if (!r) return queueState(projectId);
  r.stop = true;
  r.paused = false;
  const w = r.resumeWaiters.splice(0);
  w.forEach((fn) => fn());
  try {
    r.abort?.abort();
  } catch {}
  return queueState(projectId);
}

async function run(runner) {
  const projectId = runner.projectId;
  try {
    for (;;) {
      if (runner.stop) break;
      if (runner.paused) {
        // Nothing left to generate: finish instead of waiting forever for a resume.
        const remaining = requireProject(projectId).scenes.some((s) => s.status === 'pending');
        if (!remaining) break;
        runner.message = runner.current ? 'Pausing after current scene finishes…' : 'Paused';
        await waitResume(runner);
        if (runner.stop) break;
      }
      if (runner.paused) continue;
      const project = requireProject(projectId);
      const scene = project.scenes.find((s) => s.status === 'pending');
      if (!scene) break;
      runner.current = scene.id;
      runner.progress = { sceneId: scene.id, pct: 0, frame: 0, total: 0, phase: 'voice' };
      runner.message = `Scene ${scene.index + 1} / ${project.scenes.length} — starting`;
      scene.status = 'generating';
      scene.error = null;
      scene.progress = 0;
      saveProject(project);
      try {
        await generateScene(projectId, scene.id, runner);
      } catch (e) {
        if (e?.cancelled) {
          const fresh = requireProject(projectId);
          const s = fresh.scenes.find((x) => x.id === scene.id);
          if (s) {
            s.status = 'pending';
            s.progress = 0;
            saveProject(fresh);
          }
          runner.message = 'Stopped';
          break;
        }
        const fresh = requireProject(projectId);
        const s = fresh.scenes.find((x) => x.id === scene.id);
        if (s) {
          s.status = 'failed';
          s.error = String(e.message || e).slice(0, 500);
          s.progress = 0;
          saveProject(fresh);
        }
        runner.message = `Scene ${scene.index + 1} failed: ${String(e.message || e).slice(0, 200)}`;
        break; // stop on failure; completed scenes are preserved
      } finally {
        runner.current = null;
        runner.progress = null;
      }
      if (runner.stop) break;
    }
  } finally {
    let msg = runner.stop ? 'Stopped' : runner.message;
    const p = requireProject(projectId);
    const remaining = p.scenes.filter((s) => s.status === 'pending').length;
    const failed = p.scenes.filter((s) => s.status === 'failed').length;
    if (!runner.stop && !remaining && !failed) msg = `All ${p.scenes.length} scenes completed`;
    if (!runner.stop && remaining && !failed && !runner.message.startsWith('Scene')) msg = `Queue finished — ${remaining} scene(s) still pending`;
    p.queue = { state: runner.stop ? 'stopped' : failed ? 'error' : remaining ? 'paused' : 'completed', paused: false, message: msg, updatedAt: new Date().toISOString() };
    saveProject(p);
    runners.delete(projectId);
    if (activeProjectId === projectId) activeProjectId = null;
  }
}

export async function generateScene(projectId, sceneId, runner) {
  let project = requireProject(projectId);
  let scene = project.scenes.find((s) => s.id === sceneId);
  if (!scene) throw new Error('scene not found');
  ensureProjectDirs(projectId);

  // 1. Voiceover (kept if narration unchanged and audio exists)
  const hasAudio = scene.audio?.file && fs.existsSync(path.resolve(projectDir(projectId), scene.audio.file));
  if (scene.narration && scene.narration.trim() && !hasAudio) {
    if (runner) {
      runner.progress = { sceneId, pct: 0.02, frame: 0, total: 0, phase: 'voice' };
      runner.message = `Scene ${scene.index + 1} / ${project.scenes.length} — generating voiceover`;
    }
    const audioBase = path.join(projectDir(projectId), 'audio', scene.id);
    const tts = await synthesize({
      text: scene.narration,
      voice: project.voice?.voice || 'en-US-AriaNeural',
      rate: Number(project.voice?.rate) || 0,
      pitch: Number(project.voice?.pitch) || 0,
      outBase: audioBase,
    });
    project = requireProject(projectId);
    scene = project.scenes.find((s) => s.id === sceneId);
    scene.audio = {
      file: rel(projectId, tts.file),
      engine: tts.engine,
      voice: project.voice?.voice || 'en-US-AriaNeural',
      duration: Math.round(tts.duration * 1000) / 1000,
      words: tts.words,
    };
    saveProject(project);
  }

  // 2. Scene clip via deterministic frame renderer
  if (runner?.stop) {
    const err = new Error('cancelled');
    err.cancelled = true;
    throw err;
  }
  project = requireProject(projectId);
  scene = project.scenes.find((s) => s.id === sceneId);
  const dims = dimsFor(project.aspect, project.renderOptions?.quality);
  const fps = [12, 15, 24].includes(Number(project.fps)) ? Number(project.fps) : 15;
  const duration = Math.max(2, Math.round(estimateDuration(scene) * 10) / 10);
  scene.duration = duration;
  const cfg = buildSceneConfig({
    project,
    scene,
    sceneIndex: scene.index,
    sceneCount: project.scenes.length,
    width: dims.width,
    height: dims.height,
    fps,
    duration,
  });
  const clipName = `${scene.id}.mp4`;
  const posterName = `${scene.id}.jpg`;
  const dirs = ensureProjectDirs(projectId);
  if (runner) runner.abort = new AbortController();
  const res = await renderScene({
    cfg,
    outDir: path.join(dirs, 'clips'),
    clipName,
    posterName: `../posters/${posterName}`, // written next to clips dir via relative path
    fps,
    signal: runner?.abort?.signal,
    onProgress: (pr) => {
      if (!runner) return;
      runner.progress = { sceneId, pct: 0.05 + (pr.frame / pr.total) * 0.95, frame: pr.frame, total: pr.total, phase: 'render' };
      runner.message = `Scene ${scene.index + 1} / ${project.scenes.length} — rendering frame ${pr.frame}/${pr.total}`;
      const live = runners.get(projectId);
      if (live?.current === sceneId) live.progress = runner.progress;
    },
  });
  if (!res.ok) {
    if (runner?.stop || /cancelled/i.test(res.error || '')) {
      const err = new Error('cancelled');
      err.cancelled = true;
      throw err;
    }
    throw new Error(res.error || 'render failed');
  }

  // 3. Commit completed scene
  project = requireProject(projectId);
  scene = project.scenes.find((s) => s.id === sceneId);
  scene.clip = {
    file: rel(projectId, path.join(dirs, 'clips', clipName)),
    poster: `posters/${posterName}`,
    duration,
    frames: res.frames,
    fps,
    width: dims.width,
    height: dims.height,
    engine: res.engineUsed,
    renderMs: res.ms,
    renderedAt: new Date().toISOString(),
  };
  scene.status = 'completed';
  scene.error = null;
  scene.progress = 1;
  saveProject(project);
  return scene;
}
