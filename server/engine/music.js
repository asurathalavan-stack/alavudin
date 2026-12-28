// Procedural background music + transition SFX (no sampled assets) via ffmpeg synthesis.
// Presets are chord pads rendered to MP3 at the requested duration; the SFX
// track is a procedural shimmer chime placed on scene changes (lemo-inspired).
import { ffmpeg } from './ffmpeg.js';

export const MUSIC_PRESETS = [
  { id: 'arabian', name: 'Arabian Nights Pad', description: 'Warm D-minor drone with shimmer - matches the signature midnight-gold palette.' },
  { id: 'ambient', name: 'Midnight Ambient', description: 'Slow, spacious A-pad for calm narration.' },
  { id: 'uplifting', name: 'Golden Dawn (Uplifting)', description: 'Bright C-major pad for inspiring stories.' },
  { id: 'pulse', name: 'Neon Pulse (Upbeat)', description: 'E-minor pulse with a driving shimmer for tech and promo edits.' },
  { id: 'cinematic', name: 'Cinematic Swell', description: 'Low orchestral drone that swells slowly — epic trailers and reveals.' },
  { id: 'lullaby', name: 'Music Box Lullaby', description: 'Bright bell-like C-major upper voices for gentle stories.' },
  { id: 'synthwave', name: 'Retro Synthwave', description: 'Analog-style A-minor pad with vibrato for 80s and game vibes.' },
  { id: 'suspense', name: 'Dark Suspense', description: 'Low minor drone with slow beating — mysteries and investigations.' },
];

// chords: frequencies (Hz); style options tweak synthesis for each mood.
const CONFIG = {
  arabian: { chords: [146.83, 220.0, 293.66, 349.23, 587.33], top: 0.035, base: 0.1, lowpass: 1400, topLowpass: 5000, echo: '0.8:0.65:320|640:0.28|0.16', boost: 1.6 },
  ambient: { chords: [110.0, 164.81, 220.0, 329.63, 440.0], top: 0.03, base: 0.1, lowpass: 1200, topLowpass: 4200, echo: '0.8:0.72:480|960:0.34|0.2', boost: 1.5 },
  uplifting: { chords: [130.81, 196.0, 261.63, 329.63, 392.0, 523.25], top: 0.03, base: 0.085, lowpass: 1800, topLowpass: 5600, echo: '0.8:0.6:260|520:0.22|0.12', boost: 1.55 },
  pulse: { chords: [82.41, 123.47, 164.81, 196.0, 246.94, 329.63], top: 0.04, base: 0.085, lowpass: 1600, topLowpass: 6000, echo: '0.8:0.45:140|280:0.18|0.1', boost: 1.65, tremRate: 0.5, tremDepth: 0.45 },
  cinematic: { chords: [65.41, 98.0, 130.81, 164.81, 196.0, 261.63], top: 0.038, base: 0.105, lowpass: 1100, topLowpass: 3800, echo: '0.85:0.78:520|1040:0.4|0.24', boost: 1.75, tremRate: 0.07, tremDepth: 0.35 },
  lullaby: { chords: [261.63, 329.63, 392.0, 523.25, 659.25, 783.99], top: 0.045, base: 0.06, lowpass: 2200, topLowpass: 7000, echo: '0.8:0.7:220|440:0.36|0.22', boost: 1.45, tremRate: 0.55, tremDepth: 0.5 },
  synthwave: { chords: [110.0, 164.81, 220.0, 261.63, 329.63, 440.0], top: 0.04, base: 0.08, lowpass: 1500, topLowpass: 5200, echo: '0.8:0.5:190|380:0.24|0.14', boost: 1.65, tremRate: 0.32, tremDepth: 0.4 },
  suspense: { chords: [73.42, 110.0, 138.59, 146.83, 207.65], top: 0.03, base: 0.11, lowpass: 900, topLowpass: 2800, echo: '0.85:0.8:600|1200:0.38|0.22', boost: 1.7, tremRate: 0.08, tremDepth: 0.3 },
};

export async function generateMusic(preset = 'arabian', duration = 30, outPath) {
  const cfg = CONFIG[preset] || CONFIG.arabian;
  const freqs = cfg.chords;
  const durNum = Math.max(2, Math.min(1300, Number(duration) || 30));
  const dur = durNum.toFixed(2);
  const args = [];
  for (const f of freqs) args.push('-f', 'lavfi', '-i', `sine=frequency=${f}:duration=${dur}`);
  const filters = [];
  freqs.forEach((f, i) => {
    const isTop = i === freqs.length - 1;
    const rate = cfg.tremRate ?? 0.13 + i * 0.02;
    const depth = cfg.tremDepth ?? 0.25;
    const tRate = isTop ? Math.max(0.3, rate * 1.3) : Math.max(0.1, rate);
    filters.push(
      `[${i}:a]volume=${isTop ? cfg.top : cfg.base},tremolo=f=${tRate.toFixed(2)}:d=${depth.toFixed(2)},lowpass=f=${isTop ? cfg.topLowpass : cfg.lowpass},aformat=channel_layouts=stereo[s${i}]`,
    );
  });
  const mixIn = freqs.map((_, i) => `[s${i}]`).join('');
  filters.push(`${mixIn}amix=inputs=${freqs.length}:normalize=0,aecho=${cfg.echo},volume=${cfg.boost},afade=t=in:d=2,afade=t=out:st=${Math.max(0, durNum - 2.5).toFixed(2)}:d=2.5,aresample=44100[out]`);
  args.push('-filter_complex', filters.join(';'), '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '128k', outPath);
  await ffmpeg(args);
  return outPath;
}

// Procedural shimmer chime (WAV) used for scene-change SFX.
export async function generateChime(outPath) {
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'sine=frequency=880:duration=1.1',
    '-f', 'lavfi', '-i', 'sine=frequency=1318.5:duration=1.1',
    '-f', 'lavfi', '-i', 'sine=frequency=1760:duration=0.8',
    '-filter_complex',
    '[0:a]afade=t=out:st=0.04:d=1.0,volume=0.5[a];[1:a]afade=t=out:st=0.04:d=1.0,volume=0.3[b];[2:a]afade=t=out:st=0.04:d=0.72,volume=0.22[c];[a][b][c]amix=inputs=3:normalize=0,aecho=0.8:0.6:180|360:0.32|0.18,aresample=44100[out]',
    '-map', '[out]', '-c:a', 'pcm_s16le', '-ar', '44100', outPath,
  ];
  await ffmpeg(args);
  return outPath;
}

// Build an SFX track placing a chime at each scene start (skipping the first).
export async function generateSfxTrack(starts = [], total = 30, outPath, workDir) {
  const times = (starts || []).filter((s) => Number(s) > 0.2).slice(0, 30);
  if (!times.length) return null;
  const chime = `${outPath}.chime.wav`;
  await generateChime(chime);
  const args = [];
  for (let i = 0; i < times.length; i++) args.push('-i', chime);
  const filters = [];
  times.forEach((start, i) => {
    const ms = Math.max(0, Math.round(Number(start) * 1000));
    filters.push(`[${i}:a]aresample=44100,aformat=channel_layouts=stereo,volume=0.9,adelay=${ms}|${ms}[s${i}]`);
  });
  const mixIn = times.map((_, i) => `[s${i}]`).join('');
  filters.push(`${mixIn}amix=inputs=${times.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(3)},atrim=0:${total.toFixed(3)}[out]`);
  args.push('-filter_complex', filters.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', '-ar', '44100', outPath);
  await ffmpeg(args, { cwd: workDir });
  return outPath;
}
