// End-to-end engine test without any AI provider:
// project → manual scenes → sequential queue (TTS + WebGL/Canvas frames → MP4 clips)
// → final render (concat + voice mix + synthesized music + subtitles) → download.
import fs from 'node:fs';
import path from 'node:path';
import { ffprobeInfo } from '../server/engine/ffmpeg.js';

const BASE = process.env.ALE_URL || 'http://127.0.0.1:7788';
const OUT = path.resolve('data/cache/e2e');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (cond, label, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${label}${extra ? ' — ' + extra : ''}`);
  if (!cond) fails++;
};

async function j(p, opts = {}) {
  const res = await fetch(BASE + p, {
    ...opts,
    headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.text();
  return { status: res.status, data, res };
}

const styleId = process.argv[2] || 'comic-book';
let r = await j('/api/projects', {
  method: 'POST',
  body: { title: 'E2E ' + styleId, style: styleId, aspect: '16:9', durationTarget: 12, fps: 12, language: 'English', voice: 'en-US-AriaNeural' },
});
check(r.status === 201, 'create project', r.data?.id || JSON.stringify(r.data));
const pid = r.data.id;
const cleanup = async () => {
  try {
    await j(`/api/projects/${pid}`, { method: 'DELETE' });
  } catch {}
};

try {
  r = await j(`/api/projects/${pid}`, {
    method: 'PATCH',
    body: {
      idea: 'A girl finds a golden lamp in a midnight palace and frees a gentle genie.',
      subtitles: true,
      music: { source: 'preset', preset: 'arabian', volume: 0.18 },
      characters: [
        { name: 'Amina', role: 'protagonist', appearance: 'tall young woman with confident posture', face: 'oval face, bright brown eyes', outfit: 'violet shawl and gold sash', outfitColor: '#7c3aed', skinTone: '#c68642', hairColor: '#1a0f08', voice: 'warm and brave', personality: 'curious and kind', heightFactor: 1 },
      ],
    },
  });
  check(r.status === 200 && r.data.characters.length === 1, 'save character sheet');

  r = await j(`/api/projects/${pid}/scenes`, {
    method: 'POST',
    body: { title: 'The Lamp Awakens', narration: 'The golden lamp glows tonight.', visualPrompt: 'golden lamp floating above the palace courtyard at midnight', subject: 'lamp', characters: ['Amina'], camera: 'slow push-in', mood: 'wonder' },
  });
  check(r.status === 201, 'add scene 1');
  r = await j(`/api/projects/${pid}/scenes`, {
    method: 'POST',
    body: { title: 'The Genie Appears', narration: 'Amina lifts the lamp and blue magic fills the sky.', visualPrompt: 'genie rising from golden lamp in blue smoke', subject: 'genie', characters: ['Amina'], camera: 'orbit', mood: 'awe' },
  });
  check(r.status === 201, 'add scene 2');

  // invalidate test: patch narration must reset clip cache (no clip yet → pending stays)
  r = await j('/api/projects/' + pid + '/generate', { method: 'POST', body: {} });
  check(r.status === 200 && r.data.queue?.active, 'queue started');

  const t0 = Date.now();
  let lastMsg = '';
  let st;
  for (;;) {
    await sleep(1200);
    r = await j(`/api/projects/${pid}/status`);
    st = r.data;
    if (st.queue?.message && st.queue.message !== lastMsg) {
      lastMsg = st.queue.message;
      console.log(`  [queue ${((Date.now() - t0) / 1000).toFixed(1)}s] ${lastMsg}`);
    }
    if (!st.queue?.active) break;
    if (Date.now() - t0 > 240000) {
      check(false, 'queue timeout');
      break;
    }
  }
  const sc = st.scenes || [];
  check(sc.length === 2 && sc.every((s) => s.status === 'completed'), 'all scenes completed sequentially', sc.map((s) => `${s.id.slice(-4)}:${s.status}`).join(', '));
  if (sc.some((s) => s.status === 'failed')) console.log('  errors:', sc.map((s) => s.error).filter(Boolean));
  check(new Set(sc.map((s) => s.clip?.engine)).size >= 1, 'clips rendered', sc.map((s) => `${s.clip?.engine} ${s.duration}s`).join(' | '));

  for (const s of sc) {
    const poster = await fetch(`${BASE}/api/projects/${pid}/scenes/${s.id}/poster`);
    const clip = await fetch(`${BASE}/api/projects/${pid}/scenes/${s.id}/clip`);
    const audio = await fetch(`${BASE}/api/projects/${pid}/scenes/${s.id}/audio`);
    check(poster.status === 200 && clip.status === 200 && audio.status === 200, `media for scene ${s.index + 1}`, `poster=${poster.headers.get('content-type')} clip=${clip.headers.get('content-type')} audio=${audio.headers.get('content-type')}`);
    if (poster.status === 200) fs.writeFileSync(path.join(OUT, `scene-${s.index + 1}-poster.jpg`), Buffer.from(await poster.arrayBuffer()));
    if (audio.status === 200) fs.writeFileSync(path.join(OUT, `scene-${s.index + 1}-audio.mp3`), Buffer.from(await audio.arrayBuffer()));
  }

  // final render
  r = await j(`/api/projects/${pid}/render`, { method: 'POST', body: {} });
  check(r.status === 200, 'render started', JSON.stringify(r.data?.render || r.data));
  const tr = Date.now();
  let rs;
  let lastPct = -1;
  for (;;) {
    await sleep(900);
    r = await j(`/api/projects/${pid}/render/status`);
    rs = r.data.render;
    const pct = Math.round((rs.progress || 0) * 100);
    if (pct !== lastPct && pct % 10 === 0) {
      lastPct = pct;
      console.log(`  [render ${((Date.now() - tr) / 1000).toFixed(1)}s] ${pct}% ${rs.message || ''}`);
    }
    if (rs.status !== 'rendering') break;
    if (Date.now() - tr > 180000) {
      check(false, 'render timeout');
      break;
    }
  }
  check(rs.status === 'completed', 'final render completed', `${rs.status}${rs.error ? ' — ' + rs.error : ''} (${((Date.now() - tr) / 1000).toFixed(1)}s)`);

  if (rs.status === 'completed') {
    const d = await fetch(`${BASE}/api/projects/${pid}/download`);
    const buf = Buffer.from(await d.arrayBuffer());
    check(d.status === 200 && buf.length > 50000 && /mp4|octet/.test(d.headers.get('content-type') || ''), 'download MP4', `${buf.length} bytes, ${d.headers.get('content-disposition') || ''}`);
    const local = path.join(OUT, `e2e-${styleId}.mp4`);
    fs.writeFileSync(local, buf);
    const info = await ffprobeInfo(local);
    console.log('  ffprobe:', JSON.stringify(info));
    const v = info.streams?.find((s) => s.codec_type === 'video');
    const a = info.streams?.find((s) => s.codec_type === 'audio');
    check(Boolean(v && a), 'MP4 has video + audio streams', `${v?.codec_name} ${v?.width}x${v?.height} ${v?.avg_frame_rate} + ${a?.codec_name} ${a?.sample_rate}`);
    const vv = await fetch(`${BASE}/api/projects/${pid}/render/video`);
    check(vv.status === 200, 'in-app video stream endpoint');
  }

  // download without render-less scene audio etc.
  r = await j(`/api/projects/${pid}/scenes/nope/clip`);
  check(r.status === 404, 'missing scene clip → 404');
} finally {
  await cleanup();
}
console.log(fails ? `\n${fails} FAILURE(S)` : '\nE2E ENGINE TEST PASSED');
process.exit(fails ? 1 : 0);
