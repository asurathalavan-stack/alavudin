// Final video render: concat scene clips + voiceover + music + SFX + burned-in
// subtitles → MP4, then master the soundtrack (lemo mux-inspired):
//   two-pass EBU loudnorm to −14 LUFS / −1.2 dBTP (LRA 11), a 4× oversampled
//   limiter at −1.6 dBFS, and a true-peak re-check (re-encodes audio alone with
//   a lower limiter if the AAC stream still peaks above −1 dBTP).
// Also supports optional film grain (0 = none) and 1080p output scaling.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { FFMPEG, dimsFor } from '../config.js';
import { requireProject, ensureProjectDirs, projectDir, saveProject } from './projects.js';
import { buildSrt } from './subtitles.js';
import { generateMusic, generateSfxTrack } from './music.js';
import { ffprobeDuration, run } from './ffmpeg.js';
import { get as storeGet } from '../store.js';
import { getStyle } from './styles.js';

const TARGET_I = -14;
const TARGET_TP = -1.2;
const TARGET_LRA = 11;

function runWithProgress(args, { cwd, totalSec, onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args, { cwd, windowsHide: true });
    let err = '';
    let out = '';
    let settled = false;
    const done = (fn, v) => {
      if (settled) return;
      settled = true;
      if (signal) signal.removeEventListener('abort', onAbort);
      fn(v);
    };
    const onAbort = () => {
      try {
        p.kill('SIGKILL');
      } catch {}
      done(reject, new Error('cancelled'));
    };
    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }
    p.stdout.on('data', (d) => {
      out += d;
      const lines = out.split(/\r?\n/);
      out = lines.pop() || '';
      for (const line of lines) {
        const m = /^out_time_us=(\d+)/.exec(line);
        if (m && totalSec > 0 && onProgress) {
          const sec = Number(m[1]) / 1e6;
          onProgress(Math.max(0, Math.min(1, sec / totalSec)));
        }
      }
    });
    p.stderr.on('data', (d) => {
      err += d;
      if (err.length > 30000) err = err.slice(-15000);
    });
    p.on('error', (e) => done(reject, e));
    p.on('close', (code) => {
      if (code === 0) done(resolve, { out, err });
      else done(reject, new Error(`ffmpeg exited ${code}: ${err.trim().split(/\r?\n/).slice(-5).join(' | ')}`));
    });
  });
}

// Measure integrated loudness + true peak with loudnorm's analysis pass.
async function measureLoudness(file, cwd) {
  try {
    const { err } = await run(FFMPEG, [
      '-hide_banner', '-nostats', '-i', file,
      '-af', `loudnorm=I=${TARGET_I}:TP=${TARGET_TP}:LRA=${TARGET_LRA}:print_format=json`,
      '-f', 'null', '-',
    ], { cwd });
    const a = err.lastIndexOf('{');
    const b = err.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    const j = JSON.parse(err.slice(a, b + 1));
    const num = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };
    return {
      input_i: num(j.input_i),
      input_tp: num(j.input_tp),
      input_lra: num(j.input_lra),
      input_thresh: num(j.input_thresh),
      target_offset: num(j.target_offset),
    };
  } catch {
    return null;
  }
}

// Auto film grain: subtle on photographic/cinematic styles, none on pixel/vector/UI styles.
export function autoGrain(style) {
  if (!style) return 2;
  if (style.engine === 'webgl') return 2;
  const mode = style.mode || '';
  const variant = style.variant || '';
  const grainyModes = new Set(['cinematic', 'doc', 'ink', 'print', 'sketch', 'comic', 'anime', 'paper']);
  if (grainyModes.has(mode)) return 2;
  if (style.lemo && !['whiteboard', 'flat'].includes(mode) && !['pixel', 'hud', 'ascii', 'keynote', 'screencast', 'riso', 'pop', 'poster'].includes(variant)) {
    return 2;
  }
  return 0;
}

// Two-pass loudness normalisation + oversampled limiter + true-peak re-check.
async function masterAudio(input, output, { cwd, signal } = {}) {
  const m1 = await measureLoudness(input, cwd);
  if (!m1 || m1.input_i == null || !Number.isFinite(m1.input_i) || m1.input_i <= -69) {
    // silence / unmeasurable: copy as is
    fs.copyFileSync(input, output);
    return { lufs: null, truePeak: null, target: TARGET_I, limiter: null };
  }
  const measured = `measured_I=${m1.input_i.toFixed(2)}:measured_TP=${(m1.input_tp ?? TARGET_TP).toFixed(2)}:measured_LRA=${(m1.input_lra ?? 0).toFixed(2)}:measured_thresh=${(m1.input_thresh ?? -50).toFixed(2)}:offset=${(m1.target_offset ?? 0).toFixed(2)}:linear=true`;
  const limits = [0.83, 0.78, 0.72, 0.66];
  let last = null;
  for (let attempt = 0; attempt < limits.length; attempt++) {
    const limit = limits[attempt];
    const af = `loudnorm=I=${TARGET_I}:TP=${TARGET_TP}:LRA=${TARGET_LRA}:${measured},aresample=176400,alimiter=limit=${limit}:level=disabled:asc=1,aresample=44100`;
    await runWithProgress(['-y', '-hide_banner', '-loglevel', 'error', '-i', input, '-af', af, '-c:a', 'pcm_s16le', '-ar', '44100', output], { cwd, signal });
    const m2 = await measureLoudness(output, cwd);
    last = { lufs: m2?.input_i ?? null, truePeak: m2?.input_tp ?? null, target: TARGET_I, limiter: Number((20 * Math.log10(limit)).toFixed(2)) };
    if (last.truePeak == null || last.truePeak <= -1.0) break;
  }
  return last;
}

export async function renderProject(projectId, { onProgress = () => {}, signal } = {}) {
  const p = requireProject(projectId);
  const scenes = p.scenes || [];
  if (!scenes.length) throw new Error('No scenes to render. Generate the script and scenes first.');
  const missing = scenes.filter((s) => s.status !== 'completed' || !s.clip?.file || !fs.existsSync(path.resolve(projectDir(p.id), s.clip.file)));
  if (missing.length) {
    throw new Error(`${missing.length} scene(s) are not generated yet (first: scene ${missing[0].index + 1}). Complete all scenes first.`);
  }
  const total = scenes.reduce((a, s) => a + Number(s.clip?.duration || s.duration || 0), 0);
  if (!(total > 0)) throw new Error('Total duration is zero');

  ensureProjectDirs(p.id);
  const work = path.join(projectDir(p.id), 'render');
  fs.mkdirSync(work, { recursive: true });
  for (const f of fs.readdirSync(work)) {
    if (/^(concat\.txt|mix\.wav|mix_raw\.wav|voice\.wav|music\.mp3|sfx\.wav|subs\.srt|ff_.*\.log|out_|sfx\.wav\.chime)/.test(f)) fs.rmSync(path.join(work, f), { force: true });
  }
  const opts = p.renderOptions || {};
  const style = getStyle(p.style);
  const grain = opts.grain === 'auto' || opts.grain === undefined || opts.grain === null
    ? autoGrain(style)
    : Math.max(0, Math.min(12, Math.round(Number(opts.grain) || 0)));
  const quality = opts.quality === '1080p' ? '1080p' : 'source';

  onProgress(0.02, 'Preparing clips');

  // 1. concat list (paths relative to work dir)
  const list = scenes.map((s) => `file '../clips/${path.basename(s.clip.file)}'`).join('\n');
  fs.writeFileSync(path.join(work, 'concat.txt'), list, 'utf8');

  // 2. voice track via adelay + amix
  const withAudio = scenes.filter((s) => s.audio?.file && fs.existsSync(path.resolve(projectDir(p.id), s.audio.file)));
  let voicePath = null;
  if (withAudio.length) {
    onProgress(0.06, 'Assembling voiceover');
    const args = [];
    for (const s of withAudio) args.push('-i', path.resolve(projectDir(p.id), s.audio.file));
    const filters = [];
    withAudio.forEach((s, i) => {
      const startMs = Math.round((Number(s.start) || 0) * 1000);
      filters.push(`[${i}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${startMs}|${startMs}[a${i}]`);
    });
    const mixIn = withAudio.map((_, i) => `[a${i}]`).join('');
    filters.push(`${mixIn}amix=inputs=${withAudio.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(3)},atrim=0:${total.toFixed(3)}[out]`);
    voicePath = path.join(work, 'voice.wav');
    args.push('-filter_complex', filters.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', '-ar', '44100', voicePath);
    await runWithProgress(args, { cwd: work, signal });
  }

  // 3. music
  let musicPath = null;
  const m = p.music || { source: 'none' };
  if (m.source === 'preset') {
    onProgress(0.12, 'Synthesizing music bed');
    musicPath = path.join(work, 'music.mp3');
    await generateMusic(m.preset || 'arabian', total + 1, musicPath);
  } else if (m.source === 'media' && m.mediaId) {
    const media = storeGet('media').find((x) => x.id === m.mediaId);
    if (media && fs.existsSync(media.path)) musicPath = media.path;
  }
  const rawMusicVol = m.volume === undefined || m.volume === null || m.volume === '' ? 0.16 : Number(m.volume);
  const musicVol = Number.isFinite(rawMusicVol) ? Math.max(0, Math.min(1, rawMusicVol)) : 0.16;

  // 3b. optional procedural transition SFX (chime at each scene boundary)
  let sfxPath = null;
  if (p.sfx && scenes.length > 1) {
    onProgress(0.16, 'Placing scene transition SFX');
    const starts = scenes.slice(1).map((s) => Number(s.start) || 0);
    const out = path.join(work, 'sfx.wav');
    try {
      sfxPath = await generateSfxTrack(starts, total, out, work);
    } catch {
      sfxPath = null;
    }
  }

  // 4. mix voice + music + sfx → mix_raw.wav, then master → mix.wav
  onProgress(0.2, 'Mixing audio');
  const rawPath = path.join(work, 'mix_raw.wav');
  const mixPath = path.join(work, 'mix.wav');
  {
    const inputs = [];
    if (voicePath) inputs.push({ path: 'voice.wav', pre: 'aresample=44100,aformat=channel_layouts=stereo' });
    if (musicPath) inputs.push({
      path: musicPath,
      pre: `aresample=44100,aformat=channel_layouts=stereo,volume=${voicePath ? musicVol : Math.min(1, musicVol * 2.2)},atrim=0:${total.toFixed(3)},afade=t=in:d=1.5,afade=t=out:st=${Math.max(0, total - 2).toFixed(2)}:d=2`,
    });
    if (sfxPath) inputs.push({ path: 'sfx.wav', pre: `aresample=44100,aformat=channel_layouts=stereo,volume=0.85,atrim=0:${total.toFixed(3)}` });

    const args = [];
    const filters = [];
    if (!inputs.length) {
      args.push('-f', 'lavfi', '-i', `anullsrc=r=44100:cl=stereo:d=${total.toFixed(3)}`);
      filters.push('[0:a]anull[out]');
    } else {
      for (const inp of inputs) args.push('-i', inp.path);
      if (inputs.length === 1) {
        filters.push(`[0:a]${inputs[0].pre},apad=whole_dur=${total.toFixed(3)},atrim=0:${total.toFixed(3)}[out]`);
      } else {
        inputs.forEach((inp, i) => filters.push(`[${i}:a]${inp.pre}[m${i}]`));
        const mixIn = inputs.map((_, i) => `[m${i}]`).join('');
        filters.push(`${mixIn}amix=inputs=${inputs.length}:normalize=0:dropout_transition=0:duration=longest,apad=whole_dur=${total.toFixed(3)},atrim=0:${total.toFixed(3)}[out]`);
      }
    }
    args.push('-filter_complex', filters.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', '-ar', '44100', rawPath);
    await runWithProgress(args, { cwd: work, signal });
  }
  let loudness = null;
  try {
    onProgress(0.24, 'Mastering audio (−14 LUFS, two-pass + limiter)');
    loudness = await masterAudio(rawPath, mixPath, { cwd: work, signal });
  } catch (e) {
    if (signal?.aborted || /cancelled/i.test(String(e?.message || ''))) throw new Error('cancelled');
    fs.copyFileSync(rawPath, mixPath);
  }

  // 5. subtitles
  let subsFile = null;
  if (p.subtitles) {
    const srt = buildSrt(p);
    if (srt.trim()) {
      fs.writeFileSync(path.join(work, 'subs.srt'), srt, 'utf8');
      subsFile = 'subs.srt';
    }
  }

  // 6. final encode
  onProgress(0.3, 'Encoding final video');
  const outName = `final_${p.aspect.replace(':', 'x')}.mp4`;
  const outPath = path.join(work, outName);
  const clipW = scenes[0].clip.width || 1280;
  const clipH = scenes[0].clip.height || 720;
  const target = quality === '1080p' ? dimsFor(p.aspect, '1080p') : { width: clipW, height: clipH };
  const needScale = target.width !== clipW || target.height !== clipH;
  const fontSize = p.aspect === '9:16' ? 15 : 18;
  const marginV = p.aspect === '9:16' ? 70 : 28;
  const subStyle = `FontName=Segoe UI,Fontsize=${fontSize},PrimaryColour=&H00FFFFFF,OutlineColour=&H99000000,BackColour=&H99000000,BorderStyle=1,Outline=1.6,Shadow=0.6,MarginV=${marginV},Alignment=2`;
  const vchain = [];
  if (needScale) vchain.push(`scale=${target.width}:${target.height}:flags=lanczos`);
  if (subsFile) vchain.push(`subtitles=${subsFile}:force_style='${subStyle}'`);
  if (grain > 0) vchain.push(`noise=alls=${grain}:allf=t+u`);
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'concat', '-safe', '0', '-i', 'concat.txt',
    '-i', 'mix.wav',
    '-filter_complex', vchain.length ? `[0:v]${vchain.join(',')}[v]` : `[0:v]null[v]`,
    '-map', '[v]', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '44100',
    '-movflags', '+faststart', '-shortest',
    '-progress', 'pipe:1', '-nostats',
    outPath,
  ];
  await runWithProgress(args, {
    cwd: work,
    totalSec: total,
    signal,
    onProgress: (pct) => onProgress(0.3 + pct * 0.68, 'Encoding final video'),
  });

  const dur = await ffprobeDuration(outPath);
  if (!(dur > 0)) throw new Error('final render produced no playable video');

  const entry = {
    id: `rnd_${Date.now()}`,
    file: `render/${outName}`,
    aspect: p.aspect,
    duration: Math.round(dur * 10) / 10,
    size: fs.statSync(outPath).size,
    createdAt: new Date().toISOString(),
    scenes: scenes.length,
    width: target.width,
    height: target.height,
    quality,
    grain,
    loudness,
    sfx: Boolean(sfxPath),
    style: p.style,
  };
  const fresh = requireProject(projectId);
  fresh.render = { status: 'completed', progress: 1, output: entry.file, error: null, renderedAt: entry.createdAt, entry };
  fresh.renderHistory = [entry, ...(fresh.renderHistory || [])].slice(0, 12);
  saveProject(fresh);
  onProgress(1, 'Completed');
  return entry;
}
