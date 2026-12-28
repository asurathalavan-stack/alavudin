// Subtitle utilities: word-timed cues per scene → global SRT.
import { groupWords } from './tts.js';

function fmt(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
}

// Cues for one scene in scene-local time.
export function sceneCues(scene) {
  const words = scene.audio?.words || [];
  if (words.length) return groupWords(words, { maxWords: 7, maxChars: 46 });
  const text = String(scene.narration || '').trim();
  if (!text) return [];
  const dur = Math.max(1, Number(scene.duration) || 4);
  const parts = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) || [text];
  const totalChars = parts.reduce((a, s) => a + s.length, 0) || 1;
  let t = 0;
  return parts.map((s) => {
    const len = Math.max(0.8, (s.length / totalChars) * Math.max(1, dur - 0.5));
    const cue = { t0: t, t1: Math.min(dur, t + len), text: s };
    t += len;
    return cue;
  });
}

export function buildGlobalCues(project) {
  const out = [];
  for (const scene of project.scenes) {
    if (!scene.narration || !scene.duration) continue;
    const base = Number(scene.start) || 0;
    for (const c of sceneCues(scene)) {
      out.push({ t0: base + c.t0, t1: base + c.t1, text: c.text });
    }
  }
  return out;
}

export function toSrt(cues) {
  return cues
    .map((c, i) => `${i + 1}\n${fmt(c.t0)} --> ${fmt(Math.max(c.t0 + 0.2, c.t1))}\n${c.text}\n`)
    .join('\n');
}

export function buildSrt(project) {
  return toSrt(buildGlobalCues(project));
}

// Subtitle readability check (inspired by lemo's readcheck): flags cues that
// are too fast to read (>20 chars/sec or >3.5 words/sec), too long (>2 lines /
// >46 chars) or scenes with narration but no estimated duration.
export function checkReadability(project) {
  const scenes = project.scenes || [];
  const rows = [];
  let warnings = 0;
  let errors = 0;
  scenes.forEach((s, i) => {
    const text = String(s.narration || '').replace(/\s+/g, ' ').trim();
    const words = text ? text.split(/\s+/).length : 0;
    const chars = text.length;
    const duration = Number(s.audio?.duration || s.duration || 0) || (words ? Math.max(1, words / 2.3) : 0);
    const cues = text ? sceneCues(s) : [];
    const issues = [];
    if (!text) {
      issues.push({ level: 'warn', code: 'empty', text: 'Scene has no narration text.' });
    } else {
      const cps = duration > 0 ? chars / duration : 0;
      const wps = duration > 0 ? words / duration : 0;
      if (cps > 25 || wps > 4.5) issues.push({ level: 'error', code: 'too-fast', text: `Too fast to read: ${cps.toFixed(1)} chars/sec (${wps.toFixed(1)} words/sec). Shorten the narration or lengthen the scene.` });
      else if (cps > 20 || wps > 3.5) issues.push({ level: 'warn', code: 'fast', text: `Fast subtitles: ${cps.toFixed(1)} chars/sec (${wps.toFixed(1)} words/sec). Aim for ≤ 20 chars/sec.` });
      const longest = cues.reduce((a, c) => Math.max(a, String(c.text || '').length), 0);
      if (longest > 84) issues.push({ level: 'warn', code: 'long-cue', text: `A subtitle line is ${longest} characters — split it into shorter sentences.` });
      if (duration < 0.6 && words > 0) issues.push({ level: 'warn', code: 'short', text: 'Scene duration is very short for its narration.' });
      if (cues.some((c) => c.t1 - c.t0 < 0.5 && String(c.text || '').length > 8)) issues.push({ level: 'warn', code: 'flash', text: 'A cue is on screen for less than 0.5 s.' });
    }
    const cps = duration > 0 ? chars / duration : 0;
    const wps = duration > 0 ? words / duration : 0;
    issues.forEach((x) => { if (x.level === 'error') errors++; else warnings++; });
    rows.push({
      id: s.id,
      index: i,
      title: s.title || `Scene ${i + 1}`,
      duration: Math.round(duration * 10) / 10,
      words,
      chars,
      charsPerSec: Math.round(cps * 10) / 10,
      wordsPerSec: Math.round(wps * 10) / 10,
      cues: cues.length,
      status: issues.some((x) => x.level === 'error') ? 'error' : issues.length ? 'warn' : 'ok',
      issues,
    });
  });
  const totalChars = rows.reduce((a, r) => a + r.chars, 0);
  const totalDur = rows.reduce((a, r) => a + r.duration, 0);
  const ok = rows.length > 0 && errors === 0;
  return {
    ok,
    summary: {
      scenes: rows.length,
      errors,
      warnings,
      avgCharsPerSec: totalDur > 0 ? Math.round((totalChars / totalDur) * 10) / 10 : 0,
      target: '≤ 20 chars/sec, ≤ 2 lines per cue (46 chars)',
    },
    scenes: rows,
  };
}
