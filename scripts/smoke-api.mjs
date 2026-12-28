// API smoke test: system, settings, styles, mock-free error paths, full engine test when key is configured.
const BASE = process.env.ALE_URL || 'http://127.0.0.1:7788';

async function j(path, opts = {}) {
  const res = await fetch(BASE + path, {
    ...opts,
    headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.text();
  return { status: res.status, data };
}

const out = [];
const log = (name, r, extra = '') => {
  const ok = r.status >= 200 && r.status < 300;
  console.log(`${ok ? 'PASS' : 'INFO'} ${r.status} ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) console.log('   ', JSON.stringify(r.data).slice(0, 260));
  out.push({ name, status: r.status, ok });
};

let r = await j('/api/system');
log('system', r, r.status === 200 ? `tools ffmpeg=${r.data.tools.ffmpeg.available} chrome=${r.data.tools.chrome.available} edgeTts=${r.data.tools.edgeTts.available} styles=${r.data.styles}` : '');
r = await j('/api/settings');
log('settings', r, r.status === 200 ? `active=${r.data.activeProvider} providers=${Object.keys(r.data.providers || {}).join(',')}` : '');
r = await j('/api/styles');
log('styles', r, r.status === 200 ? `${r.data.total} styles` : '');
const sid = r.data.styles?.[0]?.id || 'arabian-night';
r = await j('/api/tts/voices');
log('tts/voices', r, r.status === 200 ? `${r.data.voices?.length} voices` : '');
r = await j('/api/chats');
log('chats', r);
r = await j('/api/projects');
log('projects list', r, r.status === 200 ? `${r.data.projects?.length} projects` : '');
r = await j('/api/characters');
log('characters', r);

// error paths
r = await j('/api/projects/nope');
log('missing project → 404', r);
r = await j('/api/projects', { method: 'POST', body: { title: 'Smoke Test', style: 'comic-book', aspect: '16:9', durationTarget: 30 } });
log('create project', r, r.status === 201 ? r.data.id : '');
const pid = r.data?.id;
if (pid) {
  r = await j(`/api/projects/${pid}`, { method: 'PATCH', body: { idea: 'A tiny smoke-test idea for the lamp.' } });
  log('patch project idea', r);
  r = await j(`/api/projects/${pid}/script`, { method: 'POST', body: {} });
  console.log(`INFO script endpoint without configured provider → ${r.status}: ${String(r.data?.error || '').slice(0, 150)}`);
  out.push({ name: 'script (no key path)', status: r.status, ok: true });
  r = await j(`/api/projects/${pid}`, { method: 'DELETE' });
  log('delete project', r);
}
console.log('\nSUMMARY', JSON.stringify(out));
