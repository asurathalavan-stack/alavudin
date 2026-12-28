// Tiny atomic JSON store. One file per collection under data/.
// Writes go to a temp file then rename, so a crash mid-write cannot corrupt a project.
import fs from 'node:fs';
import path from 'node:path';
import { DIRS } from './config.js';

const cache = new Map();

function fileOf(name) {
  return path.join(DIRS.data, `${name}.json`);
}

function readDisk(name, fallback) {
  const f = fileOf(name);
  if (!fs.existsSync(f)) return structuredClone(fallback);
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    // Keep the broken file for forensics around; start from the fallback.
    try {
      fs.copyFileSync(f, `${f}.corrupt-${Date.now()}`);
    } catch {}
    return structuredClone(fallback);
  }
}

const DEFAULTS = {
  settings: () => ({
    activeProvider: 'gemini',
    providers: {},
    preferences: {
      theme: 'arabian',
      lang: 'en',
      voice: 'en-US-AriaNeural',
      voiceRate: 0,
      subtitleLang: 'en',
      aspect: '16:9',
      style: 'three-d',
    },
  }),
  projects: () => [],
  characters: () => [],
  chats: () => [],
  media: () => [],
  customStyles: () => [],
};

export function get(name) {
  if (!cache.has(name)) {
    if (!(name in DEFAULTS)) throw new Error(`unknown collection: ${name}`);
    cache.set(name, readDisk(name, DEFAULTS[name]()));
  }
  return cache.get(name);
}

export function save(name) {
  const value = get(name);
  const f = fileOf(name);
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, f);
}

export function replace(name, value) {
  if (!(name in DEFAULTS)) throw new Error(`unknown collection: ${name}`);
  cache.set(name, value);
  save(name);
}
