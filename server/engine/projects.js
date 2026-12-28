// Project storage helpers.
import fs from 'node:fs';
import path from 'node:path';
import { DIRS } from '../config.js';
import { get, save } from '../store.js';
import { randomId } from '../crypto.js';
import { getStyle } from './styles.js';

export function projectDir(id) {
  return path.join(DIRS.projects, id);
}

export function ensureProjectDirs(id) {
  const dir = projectDir(id);
  for (const sub of ['audio', 'clips', 'posters', 'render']) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  return dir;
}

export function listProjects() {
  return get('projects');
}

export function findProject(id) {
  return get('projects').find((p) => p.id === id) || null;
}

export function requireProject(id) {
  const p = findProject(id);
  if (!p) {
    const e = new Error('project not found');
    e.status = 404;
    throw e;
  }
  return p;
}

export function estimateDuration(scene) {
  if (scene.manualDuration && Number(scene.manualDuration) > 0) return Math.min(30, Math.max(3, Number(scene.manualDuration)));
  if (scene.audio?.duration) return Math.max(3.5, Math.ceil((scene.audio.duration + 0.8) * 2) / 2);
  const words = String(scene.narration || '').split(/\s+/).filter(Boolean).length;
  if (!words) return Number(scene.duration) || 4;
  return Math.min(30, Math.max(4, Math.round((words / 2.3 + 0.8) * 2) / 2));
}

export function recalcTimeline(p) {
  let t = 0;
  p.scenes.forEach((s, i) => {
    s.index = i;
    s.start = Math.round(t * 1000) / 1000;
    s.duration = s.status === 'completed' && s.clip?.duration ? s.clip.duration : estimateDuration(s);
    t += s.duration;
  });
  p.totalDuration = Math.round(t * 1000) / 1000;
  return p;
}

export function createProject(input = {}) {
  const projects = get('projects');
  const styleId = getStyle(input.style).id;
  const aspect = ['16:9', '9:16', '1:1'].includes(input.aspect) ? input.aspect : '16:9';
  const p = {
    id: randomId('prj'),
    title: String(input.title || 'Untitled Video').slice(0, 120),
    idea: String(input.idea || '').slice(0, 8000),
    language: String(input.language || 'English').slice(0, 40),
    style: styleId,
    aspect,
    durationTarget: Math.min(1200, Math.max(10, Number(input.durationTarget) || 60)),
    fps: [12, 15, 24].includes(Number(input.fps)) ? Number(input.fps) : 15,
    extraInstructions: String(input.extraInstructions || '').slice(0, 1000),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    script: null,
    characters: [],
    scenes: [],
    voice: { voice: input.voice || 'en-US-AriaNeural', rate: Number(input.voiceRate) || 0, pitch: Number(input.voicePitch) || 0 },
    subtitles: true,
    music: { source: 'preset', preset: 'arabian', mediaId: null, volume: 0.16 },
    sfx: false,
    renderOptions: { quality: 'source', grain: 'auto' },
    render: { status: 'idle', progress: 0, output: null, error: null },
    renderHistory: [],
  };
  ensureProjectDirs(p.id);
  projects.unshift(p);
  recalcTimeline(p);
  save('projects');
  return p;
}

export function saveProject(p) {
  p.updatedAt = new Date().toISOString();
  recalcTimeline(p);
  save('projects');
  return p;
}

export function deleteProject(id) {
  const projects = get('projects');
  const i = projects.findIndex((p) => p.id === id);
  if (i < 0) return false;
  projects.splice(i, 1);
  save('projects');
  try {
    fs.rmSync(projectDir(id), { recursive: true, force: true });
  } catch {}
  return true;
}

export function sceneFiles(p, scene) {
  const dir = ensureProjectDirs(p.id);
  const base = path.join(dir, 'clips', scene.id);
  const poster = path.join(dir, 'posters', `${scene.id}.jpg`);
  return {
    audioBase: path.join(dir, 'audio', scene.id),
    clip: base + '.mp4',
    poster,
    srt: path.join(dir, 'audio', `${scene.id}.srt`),
  };
}

// Drop cached audio/clip when the narration changes (keeps things honest).
export function invalidateScene(p, scene, { narration = false, visual = false } = {}) {
  const f = sceneFiles(p, scene);
  if (narration) {
    scene.audio = null;
    for (const fp of [f.audioBase + '.mp3', f.audioBase + '.wav', f.audioBase + '.txt', f.srt]) {
      try {
        fs.unlinkSync(fp);
      } catch {}
    }
  }
  if (narration || visual) {
    scene.clip = null;
    scene.status = 'pending';
    scene.error = null;
    for (const fp of [f.clip, f.poster]) {
      try {
        fs.unlinkSync(fp);
      } catch {}
    }
  }
}
