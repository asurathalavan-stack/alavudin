// Controls test: stop mid-render leaves scene pending & runnable, pause/resume
// continues the same queue, and a 9:16 silent-music/no-subtitle render works.
import fs from 'node:fs';
import { ffprobeInfo } from '../server/engine/ffmpeg.js';
import path from 'node:path';

const BASE = process.env.ALE_URL || 'http://127.0.0.1:7788';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (c, label, extra = '') => {
  console.log(`${c ? 'PASS' : 'FAIL'} ${label}${extra ? ' — ' + extra : ''}`);
  if (!c) fails++;
};
async function j(p, opts = {}) {
  const res = await fetch(BASE + p, { ...opts, headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const ct = res.headers.get('content-type') || '';
  return { status: res.status, data: ct.includes('json') ? await res.json() : await res.text() };
}

const pj = await j('/api/projects', { method: 'POST', body: { title: 'Controls 9x16', style: 'whiteboard', aspect: '9:16', durationTarget: 12, fps: 12, voice: 'en-US-AriaNeural' } });
const pid = pj.data.id;
try {
  await j(`/api/projects/${pid}`, {
    method: 'PATCH',
    body: {
      idea: 'A vertical short about a lamp.',
      subtitles: false,
      music: { source: 'none', volume: 0 },
      characters: [{ name: 'Amina', role: 'protagonist', appearance: 'young woman', face: 'bright eyes', outfit: 'blue robe', outfitColor: '#4cc9f0', skinTone: '#c68642', hairColor: '#1a0f08', heightFactor: 1 }],
    },
  });
  await j(`/api/projects/${pid}/scenes`, { method: 'POST', body: { title: 'One', narration: 'The golden lamp glows in the quiet palace hall tonight.', visualPrompt: 'lamp in palace', subject: 'lamp', characters: ['Amina'] } });
  await j(`/api/projects/${pid}/scenes`, { method: 'POST', body: { title: 'Two', narration: 'Amina lifts it high and blue magic fills the sky.', visualPrompt: 'genie in blue smoke', subject: 'genie', characters: ['Amina'] } });

  // 1. start, then STOP while scene 1 is mid-render (wait until frames are really flowing)
  let r = await j(`/api/projects/${pid}/generate`, { method: 'POST', body: {} });
  check(r.status === 200, 'queue started');
  let rendering = false;
  for (let i = 0; i < 40; i++) {
    await sleep(400);
    const s = (await j(`/api/projects/${pid}/status`)).data;
    if (s.queue?.currentSceneId && s.queue?.progress?.phase === 'render' && (s.queue.progress.frame || 0) >= 2) {
      rendering = true;
      break;
    }
  }
  check(rendering, 'scene 1 reached frame rendering');
  r = await j(`/api/projects/${pid}/stop`, { method: 'POST', body: {} });
  check(r.status === 200, 'stop accepted');
  let st;
  for (let i = 0; i < 40; i++) {
    await sleep(400);
    st = (await j(`/api/projects/${pid}/status`)).data;
    if (!st.queue.active) break;
  }
  check(!st.queue.active, 'queue becomes inactive after stop', st.queue.message);
  const s1 = st.scenes[0];
  const s2 = st.scenes[1];
  check(s1.status === 'pending' && s2.status === 'pending', 'stopped scene returns to pending and nothing lost', `${s1.status}, ${s2.status}`);
  // no half-written clip file
  check(!s1.clip, 'no clip committed for cancelled scene');

  // 2. start again (both scenes pending); PAUSE as soon as scene 1 starts → must hold before scene 2
  r = await j(`/api/projects/${pid}/generate`, { method: 'POST', body: {} });
  check(r.status === 200 && r.data.queue.active, 'restart queue');
  for (let i = 0; i < 20; i++) {
    await sleep(250);
    st = (await j(`/api/projects/${pid}/status`)).data;
    if (st.queue?.currentSceneId) break;
  }
  r = await j(`/api/projects/${pid}/pause`, { method: 'POST', body: {} });
  check(r.status === 200, 'pause accepted', r.data.queue?.message || '');
  // wait until paused state is reached (scene 1 completes, then runner waits before scene 2)
  let pausedOk = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 45000) {
    await sleep(700);
    st = (await j(`/api/projects/${pid}/status`)).data;
    if (st.queue.paused && st.queue.active && !st.queue.currentSceneId) {
      pausedOk = true;
      break;
    }
  }
  check(pausedOk, 'queue holds paused between scenes', `scene1=${st.scenes[0].status} scene2=${st.scenes[1].status} msg=${st.queue.message}`);
  check(st.scenes[0].status === 'completed' && st.scenes[1].status === 'pending', 'pause keeps completed scene and leaves next pending');
  r = await j(`/api/projects/${pid}/resume`, { method: 'POST', body: {} });
  check(r.status === 200 && r.data.queue.paused === false, 'resume accepted');
  const t1 = Date.now();
  while (Date.now() - t1 < 60000) {
    await sleep(800);
    st = (await j(`/api/projects/${pid}/status`)).data;
    if (!st.queue.active) break;
  }
  check(st.scenes.every((s) => s.status === 'completed'), 'resume finishes remaining scenes', st.queue.message);

  // 3. render 9:16, music none, subtitles off
  r = await j(`/api/projects/${pid}/render`, { method: 'POST', body: {} });
  check(r.status === 200, 'render started (9:16, no music, no subs)');
  let rs;
  const t2 = Date.now();
  while (Date.now() - t2 < 90000) {
    await sleep(700);
    rs = (await j(`/api/projects/${pid}/render/status`)).data.render;
    if (rs.status !== 'rendering') break;
  }
  check(rs.status === 'completed', '9:16 render completed', rs.error || '');
  if (rs.status === 'completed') {
    const out = path.resolve('data/projects', pid, rs.output);
    const info = await ffprobeInfo(out);
    const v = info?.streams?.find((s) => s.codec_type === 'video');
    check(v?.width === 720 && v?.height === 1280, 'vertical video is 720x1280', `${v?.width}x${v?.height} ${v?.codec_name}`);
    // single-scene audio-only mix check: audio stream exists
    check(Boolean(info?.streams?.find((s) => s.codec_type === 'audio')), 'vertical video has audio');
    fs.copyFileSync(out, path.resolve('data/cache/e2e', 'e2e-controls-9x16.mp4'));
  }
} finally {
  await j(`/api/projects/${pid}`, { method: 'DELETE' });
}
console.log(fails ? `\n${fails} FAILURE(S)` : '\nCONTROLS TEST PASSED');
process.exit(fails ? 1 : 0);
