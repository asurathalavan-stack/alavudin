// Lemo-integration end-to-end test: 116-style registry (17 built-in + 99 lemo), custom style CRUD,
// live previews across every new canvas mode + WebGL flavour, storyboard stills,
// contact sheet, subtitle readability check and SRT export.
const BASE = process.env.ALE_URL || 'http://127.0.0.1:7788';
import fs from 'node:fs';
import path from 'node:path';

let fails = 0;
const check = (c, label, extra = '') => {
  console.log(`${c ? 'PASS' : 'FAIL'} ${label}${extra ? ' — ' + extra : ''}`);
  if (!c) fails++;
};
async function j(p, opts = {}) {
  const res = await fetch(BASE + p, {
    ...opts,
    headers: { ...(opts.body && !(opts.body instanceof Buffer) ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
    body: opts.body ? (typeof opts.body === 'string' || opts.body instanceof Buffer ? opts.body : JSON.stringify(opts.body)) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, data, ct };
}

const sys = await j('/api/system');
check(sys.data.styles === 116, 'system reports 116 styles', String(sys.data.styles));
check(sys.data.lemoStyles === 99, 'system reports 99 lemo styles', String(sys.data.lemoStyles));
check((sys.data.musicPresets || []).length >= 8, 'music presets expanded', String((sys.data.musicPresets || []).length));

const st = await j('/api/styles');
check(st.data.total === 116, 'styles API total is 116', String(st.data.total));
check((st.data.categories || []).length >= 15, 'styles API exposes categories', String((st.data.categories || []).length));
check(st.data.styles.filter((s) => s.lemo).length === 99, '99 styles flagged lemo');
check(st.data.styles.some((s) => s.uses?.length && s.sampleFilm), 'lemo styles carry uses + sample film metadata');
check(st.data.styles.every((s) => s.palette?.accent && (s.palette?.sky?.length === 3 || s.palette?.paper)), 'every style has a valid palette');

// custom style CRUD
const created = await j('/api/styles/custom', {
  method: 'POST',
  body: { baseStyle: 'lemo-blueprint', name: 'E2E Lemo Remix', description: 'Aurora blueprint', palette: { accent: '#ff7a00', glow: '#00e5ff', sky: ['#04122b', '#0a2a5e', '#3d6fb5'] } },
});
check(created.status === 201 && created.data.style?.custom, 'create custom style from lemo blueprint', created.data.style?.id || '');
const cid = created.data.style?.id;
check(created.data.style?.mode === 'blueprint', 'custom style inherits base renderer mode', created.data.style?.mode || '');
const st2 = await j('/api/styles');
check(st2.data.total === 117, 'total becomes 117 with custom style', String(st2.data.total));
const del = await j(`/api/styles/custom/${cid}`, { method: 'DELETE' });
check(del.status === 200 && del.data.total === 116, 'delete custom style restores 116', String(del.data.total));

// previews: render all 99 lemo styles live (one full pass warms the cache),
// exercising every new canvas mode + WebGL flavour and palette extraction.
const lemo = st.data.styles.filter((s) => s.lemo);
console.log(`INFO rendering all ${lemo.length} lemo previews live (cached afterwards)…`);
const t0 = Date.now();
let done = 0;
for (let i = 0; i < lemo.length; i += 3) {
  const batch = lemo.slice(i, i + 3);
  const results = await Promise.all(batch.map((s) => j(`/api/styles/${s.id}/preview?aspect=16:9`)));
  results.forEach((r, k) => {
    const s = batch[k];
    const ok = r.status === 200 && r.ct.includes('image') && r.data.byteLength > 4000;
    if (!ok) check(false, `preview ${s.id} (${s.engine}/${s.mode || '-'}/${s.variant || '-'})`, `status ${r.status}`);
    done++;
  });
}
check(done === 99, 'all 99 lemo style previews render live', `${done} rendered in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

// storyboard + readability + SRT on a temporary project (no AI, no scene render)
const pj = await j('/api/projects', { method: 'POST', body: { title: 'Lemo Storyboard Test', style: 'lemo-blueprint', aspect: '16:9', durationTarget: 16, fps: 12, voice: 'en-US-AriaNeural', voicePitch: 10 } });
const pid = pj.data.id;
check(pj.data.voice?.pitch === 10, 'project stores voice pitch', String(pj.data.voice?.pitch));
await j(`/api/projects/${pid}`, {
  method: 'PATCH',
  body: { sfx: true, renderOptions: { quality: '1080p', grain: 4 }, idea: 'A short technical story about a magic lamp.' },
});
let r = await j(`/api/projects/${pid}`);
check(r.data.project.sfx === true && r.data.project.renderOptions?.quality === '1080p' && r.data.project.renderOptions?.grain === 4, 'project stores SFX + render options', JSON.stringify(r.data.project.renderOptions));
await j(`/api/projects/${pid}/scenes`, { method: 'POST', body: { title: 'The Blueprint', narration: 'Engineers unroll the blueprint of a lamp that grants wishes to those who build it.', visualPrompt: 'blueprint lamp diagram', subject: 'lamp' } });
await j(`/api/projects/${pid}/scenes`, { method: 'POST', body: { title: 'The Glow', narration: 'The lamp hums awake, and golden light spills across the workshop floor.', visualPrompt: 'lamp glowing in workshop', subject: 'lamp' } });
await j(`/api/projects/${pid}/scenes`, { method: 'POST', body: { title: 'Long Cue', narration: 'A single extra scene with a very long narration that keeps going without any pause so that the subtitle readability checker should warn about a long cue on screen', visualPrompt: 'palace at night', subject: 'palace' } });
const sb = await j(`/api/projects/${pid}/storyboard`);
check(sb.status === 200 && sb.data.storyboard?.scenes?.length === 3, 'storyboard renders 3 stills', `${sb.data.storyboard?.scenes?.length} scenes`);
for (const sc of sb.data.storyboard?.scenes || []) {
  const img = await j(sc.url);
  check(img.status === 200 && img.ct.includes('image') && img.data.byteLength > 4000, `storyboard still ${sc.index + 1}`, `${(img.data.byteLength / 1024).toFixed(0)} KB`);
}
const sheet = await j(sb.data.storyboard.sheet);
check(sheet.status === 200 && sheet.ct.includes('image') && sheet.data.byteLength > 8000, 'storyboard contact sheet built', `${(sheet.data.byteLength / 1024).toFixed(0)} KB`);
const sheetPath = path.resolve('data/cache/e2e', 'e2e-lemo-storyboard-sheet.jpg');
fs.mkdirSync(path.dirname(sheetPath), { recursive: true });
fs.writeFileSync(sheetPath, Buffer.from(sheet.data));
const rd = await j(`/api/projects/${pid}/readability`);
check(rd.status === 200 && rd.data.readability?.scenes?.length === 3, 'readability check covers every scene', `avg ${rd.data.readability?.summary?.avgCharsPerSec} chars/s`);
check(rd.data.readability.scenes[2].issues.some((x) => x.code === 'long-cue'), 'readability flags the overly long subtitle cue');
const srt = await j(`/api/projects/${pid}/subtitles.srt`);
check(srt.status === 200 && String.fromCharCode(...new Uint8Array(srt.data).slice(0, 40)).includes('-->'), 'SRT download returns valid subtitle text');
await j(`/api/projects/${pid}`, { method: 'DELETE' });

console.log(`\n${fails ? 'FAILURES: ' + fails : 'ALL LEMO INTEGRATION CHECKS PASSED'}`);
process.exit(fails ? 1 : 0);
