// Text-to-speech via edge-tts (installed Python package 7.4.2) with a
// Windows SAPI fallback so voiceover still works offline.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { PYTHON, DIRS } from '../config.js';
import { run, ffprobeDuration } from './ffmpeg.js';

const VOICE_CACHE = path.join(DIRS.cache, 'voices.json');
let voicesMem = null;

function py(args, timeoutMs = 120000) {
  return run(PYTHON, args, { timeoutMs });
}

export async function listVoices({ refresh = false } = {}) {
  if (voicesMem && !refresh) return voicesMem;
  if (!refresh && fs.existsSync(VOICE_CACHE)) {
    try {
      voicesMem = JSON.parse(fs.readFileSync(VOICE_CACHE, 'utf8'));
      if (Array.isArray(voicesMem) && voicesMem.length) return voicesMem;
    } catch {}
  }
  try {
    const { out } = await py(['-m', 'edge_tts', '--list-voices'], 60000);
    const rows = String(out)
      .split(/\r?\n/)
      .slice(1)
      .map((l) => l.trim().split(/\s+/))
      .filter((p) => p[0] && /Neural$/.test(p[0]))
      .map((p) => ({ id: p[0], gender: (p[1] || '').toLowerCase() }));
    if (rows.length) {
      voicesMem = rows;
      fs.writeFileSync(VOICE_CACHE, JSON.stringify(rows));
      return rows;
    }
  } catch {}
  // Minimal fallback list (these voices worked on install)
  voicesMem = [
    { id: 'en-US-AriaNeural', gender: 'female' },
    { id: 'en-US-GuyNeural', gender: 'male' },
    { id: 'en-US-JennyNeural', gender: 'female' },
    { id: 'en-GB-SoniaNeural', gender: 'female' },
    { id: 'en-IN-NeerjaNeural', gender: 'female' },
    { id: 'ta-IN-PallaviNeural', gender: 'female' },
    { id: 'ta-IN-ValluvarNeural', gender: 'male' },
    { id: 'hi-IN-SwaraNeural', gender: 'female' },
    { id: 'ar-SA-ZariyahNeural', gender: 'female' },
  ];
  return voicesMem;
}

function sapi(text, outFile, voiceName, sayFile) {
  return new Promise((resolve, reject) => {
    const script = `
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.Rate = 0
$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Name -like '*${(voiceName || '').replace(/[^A-Za-z ]/g, '')}*' } | Select-Object -First 1
if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }
$s.SetOutputToWaveFile('${outFile.replace(/'/g, "''")}')
$s.Speak([System.IO.File]::ReadAllText('${sayFile.replace(/'/g, "''")}', [System.Text.Encoding]::UTF8))
$s.Dispose()
`;
    const enc = Buffer.from(script, 'utf16le').toString('base64');
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc], { timeout: 120000, windowsHide: true }, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

// Parse word-level SRT produced by edge-tts into [{t0,t1,text}]
export function parseSrt(srt) {
  const cues = [];
  const blocks = String(srt || '')
    .replace(/\r/g, '')
    .split(/\n\n+/)
    .filter((b) => b.trim());
  const t = (s) => {
    const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(s);
    if (!m) return 0;
    return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
  };
  for (const b of blocks) {
    const lines = b.split('\n');
    const timeLine = lines.find((l) => l.includes('-->'));
    if (!timeLine) continue;
    const [a, c] = timeLine.split('-->');
    const text = lines
      .filter((l) => l !== timeLine && !/^\d+$/.test(l.trim()))
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (text) cues.push({ t0: t(a), t1: t(c), text });
  }
  return cues;
}

/**
 * Synthesize speech for one scene narration.
 * Returns { engine, file, duration, words: [{t0,t1,text}] }
 */
export async function synthesize({ text, voice = 'en-US-AriaNeural', rate = 0, pitch = 0, outBase }) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) throw new Error('empty narration text');
  const dir = path.dirname(outBase);
  fs.mkdirSync(dir, { recursive: true });
  const txtFile = `${outBase}.txt`;
  const mp3 = `${outBase}.mp3`;
  const srtFile = `${outBase}.srt`;
  fs.writeFileSync(txtFile, clean, 'utf8');
  const rateStr = `${rate >= 0 ? '+' : ''}${Math.round(rate)}%`;
  const pitchStr = `${pitch >= 0 ? '+' : ''}${Math.round(Number(pitch) || 0)}Hz`;

  let engine = 'edge-tts';
  let words = [];
  let file = mp3;
  let lastErr = null;
  // The Microsoft edge-tts endpoint is occasionally unreachable for a moment;
  // retry a few times with a short backoff before falling back to offline SAPI.
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      try { fs.rmSync(mp3, { force: true }); } catch {}
      try { fs.rmSync(srtFile, { force: true }); } catch {}
      await py(['-m', 'edge_tts', '-f', txtFile, '-v', voice, '--rate', rateStr, '--pitch', pitchStr, '--write-media', mp3, '--write-subtitles', srtFile, '--no-progress'], 180000);
      if (!fs.existsSync(mp3) || fs.statSync(mp3).size < 500) throw new Error('edge-tts produced no audio');
      if (fs.existsSync(srtFile)) words = parseSrt(fs.readFileSync(srtFile, 'utf8'));
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
      words = [];
      if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  if (lastErr) {
    // Windows SAPI cannot pronounce non-Latin scripts reliably (e.g. Tamil) — fail clearly
    // instead of shipping broken audio; allow common English curly typography punctuation.
    if (/[^\u0000-\u024F\s\d\u2013-\u2015\u2018-\u201D\u2026\u00B7]/.test(clean)) {
      throw new Error(`TTS unavailable — edge-tts failed for non-Latin narration (${String(lastErr.message || lastErr).slice(0, 120)}). Retry the scene.`);
    }
    // Offline fallback: Windows SAPI (only when edge-tts failed all attempts)
    engine = 'windows-sapi';
    const wav = `${outBase}.wav`;
    const sayFile = `${outBase}.say.txt`;
    fs.writeFileSync(sayFile, clean, 'utf8');
    try {
      await sapi(clean, wav, '', sayFile);
      if (!fs.existsSync(wav) || fs.statSync(wav).size < 2000) throw new Error('sapi produced no audio');
    } catch (e2) {
      throw new Error(`TTS unavailable — edge-tts: ${String(lastErr.message || lastErr).slice(0, 140)} · SAPI fallback: ${String(e2.message || e2).slice(0, 80)}`);
    } finally {
      try { fs.unlinkSync(sayFile); } catch {}
    }
    file = wav;
    words = [];
  }

  const duration = await ffprobeDuration(file);
  if (!(duration > 0.2)) throw new Error('synthesized audio has no duration');
  // If word timings are missing, estimate them proportionally.
  if (!words.length) {
    const parts = clean.split(/\s+/);
    const totalChars = parts.reduce((a, w) => a + w.length + 1, 0);
    let acc = 0;
    words = parts.map((w) => {
      const t0 = (acc / totalChars) * duration;
      acc += w.length + 1;
      return { t0, t1: (acc / totalChars) * duration, text: w };
    });
  }
  return { engine, file, duration, words };
}

// Group word timings into subtitle phrases of about `maxWords` words / 42 chars.
export function groupWords(words, { maxWords = 7, maxChars = 46 } = {}) {
  const out = [];
  let cur = null;
  for (const w of words) {
    const t = String(w.text || '').trim();
    if (!t) continue;
    if (!cur) cur = { t0: w.t0, t1: w.t1, words: [t] };
    else if (cur.words.length >= maxWords || [...cur.words, t].join(' ').length > maxChars) {
      out.push(cur);
      cur = { t0: w.t0, t1: w.t1, words: [t] };
    } else {
      cur.words.push(t);
      cur.t1 = w.t1;
    }
  }
  if (cur) out.push(cur);
  return out.map((c) => ({ t0: c.t0, t1: c.t1, text: c.words.join(' ') }));
}
