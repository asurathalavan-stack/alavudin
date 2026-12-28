// Integration E2E (API level): verifies the five skill-repo integrations are live
// — design system (awesome-design-md + stitch-skills), humanizer lint/rewrite,
// Claude-BugHunter security hardening, superpowers pre-flight.
// Usage: node scripts/e2e-integrations.mjs   (server must be running on ALE_URL or 127.0.0.1:7788)
import { DESIGN_TOKENS, DESIGN_GUARDRAILS } from '../server/engine/designSystem.js';
import { ruleCatalog } from '../server/engine/humanizer.js';

const BASE = process.env.ALE_URL || 'http://127.0.0.1:7788';
let fails = 0;
const check = (cond, label, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${label}${extra ? ' — ' + extra : ''}`);
  if (!cond) fails++;
};

async function api(p, opts = {}) {
  const res = await fetch(BASE + p, {
    ...opts,
    headers: { ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, headers: res.headers, data: await res.json().catch(() => ({})) };
}

async function fccHealthy() {
  try {
    const r = await fetch('http://127.0.0.1:8082/health', { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch {
    return false;
  }
}

// ---- 1. design system -------------------------------------------------------
{
  const r = await api('/api/design');
  check(r.status === 200 && r.data.tokens?.name === 'ALAVUDIN LAMP ERA', 'GET /api/design returns design tokens', `${r.data.tokens?.name}`);
  check(Array.isArray(r.data.guardrails) && r.data.guardrails.length >= 6, 'design guardrails exported', `${r.data.guardrails?.length} guardrails`);
  const srcs = (r.data.sources || []).map((s) => s.repo).join(',');
  check(/awesome-design-md/.test(srcs) && /stitch-skills/.test(srcs), 'design sources credit awesome-design-md + stitch-skills', srcs);
  check(r.data.integrations?.length === 5, 'design payload lists 5 integrations', String(r.data.integrations?.length));
  check(DESIGN_TOKENS.colors.gold === '#f6c453' && DESIGN_GUARDRAILS.length >= 6, 'design module matches DESIGN.md tokens');
}

// ---- 2. security hardening (Claude-BugHunter) -------------------------------
{
  const h = await fetch(BASE + '/api/system');
  const csp = h.headers.get('content-security-policy') || '';
  check(/script-src 'self'/.test(csp) && /frame-ancestors 'none'/.test(csp), 'CSP header present on responses', csp.split(';').slice(0, 3).join(';'));
  check(h.headers.get('x-content-type-options') === 'nosniff' && h.headers.get('x-frame-options') === 'DENY', 'nosniff + frame-deny headers');

  const r = await api('/api/security/status');
  check(r.status === 200 && Array.isArray(r.data.audit) && r.data.audit.length >= 10, 'GET /api/security/status returns audit matrix', `${r.data.audit?.length} controls`);
  check(r.data.limits?.apiPerMinute === 600 && r.data.limits?.aiPerMinute === 60, 'rate limits reported', JSON.stringify(r.data.limits || {}));

  // Origin guard: cross-origin writes rejected
  const evil = await api('/api/projects', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: { title: 'Evil' } });
  check(evil.status === 403, 'cross-origin POST rejected with 403', `status ${evil.status}`);

  // Upload allow-list: .exe refused
  const up = await fetch(BASE + '/api/media/upload?name=payload.exe&kind=music', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: Buffer.from('MZ') });
  check(up.status === 415, 'unsupported upload extension refused (415)', `status ${up.status}`);

  // Prototype pollution scrub: __proto__ key never lands on project
  const pp = await api('/api/projects', { method: 'POST', body: JSON.parse('{"title":"PP Test","idea":"prototype check story","__proto__":{"polluted":"yes"}}') });
  const ppOk = pp.status === 201 || pp.status === 200;
  check(ppOk && pp.data?.polluted === undefined, 'prototype-pollution body scrubbed', `status ${pp.status}`);
  if (ppOk && pp.data?.id) await api(`/api/projects/${pp.data.id}`, { method: 'DELETE' });
}

// ---- 3. humanizer -----------------------------------------------------------
{
  const rules = await api('/api/humanizer/rules');
  check(rules.status === 200 && rules.data.rules?.length === 26 && /Write like a person/.test(rules.data.guide || ''), '26 humanizer rules + guide served', `${rules.data.rules?.length} rules`);

  const bad = "Great question! It's not just a lamp, but a gateway. At its core, the tale delves into a tapestry of pivotal, seamless moments. Try it — it's a game-changer.";
  const rc = await api('/api/tools/humanize/check', { method: 'POST', body: { text: bad } });
  const a = rc.data.analysis || {};
  const ids = (a.issues || []).map((i) => i.id);
  check(rc.status === 200 && a.score < 80 && a.totalIssues >= 3, 'AI-style text flagged by lint', `score=${a.score} issues=${a.totalIssues}`);
  check(ids.includes('chatbot-residue') && ids.includes('ai-words') && ids.includes('deep-sayings'), 'expected pattern ids detected', ids.slice(0, 6).join(','));

  const good = 'The merchant opened the door and counted his coins. He locked the chest and walked home.';
  const gc = await api('/api/tools/humanize/check', { method: 'POST', body: { text: good } });
  const ga = gc.data.analysis || {};
  check(gc.status === 200 && ga.score >= 85 && ga.totalIssues === 0, 'plain prose scores natural', `score=${ga.score}`);

  const sc = await api('/api/tools/humanize/check', { method: 'POST', body: { scenes: [{ title: 'A', narration: good }, { title: 'B', narration: bad }] } });
  check(sc.status === 200 && sc.data.report?.sceneCount === 2 && sc.data.report?.flaggedScenes === 1, 'scene-level lint reports flagged scenes', `flagged=${sc.data.report?.flaggedScenes}/${sc.data.report?.sceneCount}`);

  const empty = await api('/api/tools/humanize/check', { method: 'POST', body: { text: '   ' } });
  check(empty.status === 400, 'empty text rejected (400)');

  const catalog = ruleCatalog();
  check(catalog.length === 26 && catalog.every((r) => r.id && r.advice), 'rule catalog complete');
}

// ---- 4. pre-flight (superpowers) -------------------------------------------
{
  const pj = await api('/api/projects', { method: 'POST', body: { title: 'Preflight Test', style: 'comic-book', aspect: '16:9', durationTarget: 20, fps: 12 } });
  const pid = pj.data.id;
  check(pj.status < 300 && pid, 'test project created');
  await api(`/api/projects/${pid}`, { method: 'PATCH', body: { idea: 'A short lantern test for pre-flight checks.' } });

  const p1 = await api(`/api/projects/${pid}/preflight`);
  const c1 = p1.data.preflight || {};
  check(p1.status === 200 && c1.ready === false && c1.total >= 8, 'preflight not ready before scenes exist', `${c1.passed}/${c1.total}`);
  const idea = (c1.checks || []).find((c) => c.id === 'idea');
  const script = (c1.checks || []).find((c) => c.id === 'script');
  check(idea?.ok === true && script?.ok === false, 'idea passes, script check fails');

  await api(`/api/projects/${pid}/scenes`, { method: 'POST', body: { title: 'Lantern', narration: 'The lantern burns steady.', visualPrompt: 'golden lantern on a stone table', subject: 'lantern' } });
  const p2 = await api(`/api/projects/${pid}/preflight`);
  const c2 = p2.data.preflight || {};
  const sc = (c2.checks || []).find((c) => c.id === 'scenes-complete');
  const nar = (c2.checks || []).find((c) => c.id === 'narration');
  const vis = (c2.checks || []).find((c) => c.id === 'visuals');
  check(sc?.ok === false && nar?.ok === true && vis?.ok === true, 'preflight tracks scene status / narration / visuals', JSON.stringify({ scenes: sc?.ok, narration: nar?.ok, visuals: vis?.ok }));
  check(c2.ready === false && c2.requiredFailed >= 1, 'required failure keeps ready=false');

  const hz = await api(`/api/projects/${pid}/humanize`, { method: 'POST', body: {} });
  const hzData = hz.data || {};
  if (hz.status === 200) {
    check(typeof hzData.changed === 'number' && hzData.project?.id === pid && hzData.after?.sceneCount === 1, 'project humanize route returns changed count + fresh lint', `changed=${hzData.changed}`);
  } else {
    // provider unavailable (quota / network) is acceptable here — the route must answer with a JSON error object
    check(
      hz.status >= 400 && hz.status < 600 && typeof hzData.error === 'string' && hzData.error.length > 0,
      'project humanize route answers with an error object when AI is unavailable',
      `status ${hz.status} ${String(hzData.error || '').slice(0, 60)}`
    );
  }

  await api(`/api/projects/${pid}`, { method: 'DELETE' });

  const noScenes = await api('/api/projects', { method: 'POST', body: { title: 'No Scenes', idea: 'nothing here yet' } });
  const hz2 = await api(`/api/projects/${noScenes.data.id}/humanize`, { method: 'POST', body: {} });
  check(hz2.status === 400, 'humanize without scenes rejected (400)', `status ${hz2.status}`);
  await api(`/api/projects/${noScenes.data.id}`, { method: 'DELETE' });
}

// ---- 5. integrations + live rewrite (FCC proxy or direct active provider) ----
{
  const r = await api('/api/integrations');
  const ids = (r.data.integrations || []).map((i) => i.id).sort().join(',');
  check(r.status === 200 && r.data.count === 5 && ids === 'Claude-BugHunter,awesome-design-md,humanizer,stitch-skills,superpowers', 'GET /api/integrations lists all 5 repos', ids);
  check((r.data.integrations || []).every((i) => i.active && Array.isArray(i.used) && i.used.length >= 2), 'each integration documents usage');
  const sys = await api('/api/system');
  check(sys.data.integrations === 5, '/api/system reports integrations count', String(sys.data.integrations));

  const st = await api('/api/settings');
  const active = st.data?.providers?.[st.data?.activeProvider];
  const aiReady = (await fccHealthy()) || Boolean(active?.hasKey && active?.model);
  if (aiReady) {
    const rw = await api('/api/tools/humanize/rewrite', { method: 'POST', body: { text: 'Great question! At its core, it is a game-changer that delves into a tapestry of light.' } });
    if (rw.status === 200) {
      check(typeof rw.data.text === 'string' && rw.data.text.trim().length > 10, 'live humanize rewrite via active provider', `before=${rw.data.before?.score} after=${rw.data.after?.score}`);
      check((rw.data.after?.score ?? 0) >= (rw.data.before?.score ?? 0), 'rewrite does not worsen lint score', `${rw.data.before?.score} → ${rw.data.after?.score}`);
    } else {
      console.log(`SKIP live humanize rewrite — active provider returned ${rw.status} (${String(rw.data?.error || '').replace(/\s+/g, ' ').slice(0, 120)})`);
    }
  } else {
    console.log('SKIP live humanize rewrite (FCC proxy not running on 127.0.0.1:8082)');
  }
}

console.log(fails ? `\n${fails} INTEGRATION FAILURE(S)` : '\nINTEGRATION E2E PASSED');
process.exit(fails ? 1 : 0);
