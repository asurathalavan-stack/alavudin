// Verification-before-completion (superpowers practice): collect evidence that
// the integrations are really present — files, docs, built client, live API.
// Usage: node scripts/verify.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.ALE_URL || 'http://127.0.0.1:7788';
let fails = 0;
let skipped = 0;
const ok = (cond, label, extra = '') => {
  console.log(`${cond ? 'PASS' : cond === null ? 'SKIP' : 'FAIL'} ${label}${extra ? ' — ' + extra : ''}`);
  if (cond === false) fails++;
  if (cond === null) skipped++;
};
const read = (rel) => {
  try {
    return fs.readFileSync(path.join(ROOT, rel), 'utf8');
  } catch {
    return '';
  }
};

// 1. Source files
for (const f of [
  'DESIGN.md',
  'server/security.js',
  'server/integrations.js',
  'server/engine/humanizer.js',
  'server/engine/designSystem.js',
  'server/engine/preflight.js',
  'scripts/e2e-integrations.mjs',
  'scripts/verify.mjs',
]) {
  ok(fs.existsSync(path.join(ROOT, f)), `file present: ${f}`);
}

// 2. Client code wired
const app = read('client/src/App.jsx');
ok(/skip-link/.test(app) && /id="main-content"/.test(app), 'App.jsx: skip link + main landmark');
const css = read('client/src/styles.css');
ok(/:focus-visible/.test(css), 'styles.css: focus-visible ring');
ok(/prefers-reduced-motion/.test(css), 'styles.css: reduced-motion block');
ok(/@keyframes heroDrift/.test(css), 'styles.css: hero drift micro-motion');
const scriptTab = read('client/src/studio/ScriptTab.jsx');
ok(/humanize\/check/.test(scriptTab) && /\/humanize`/.test(scriptTab), 'ScriptTab.jsx: humanizer check + rewrite wired');
const renderTab = read('client/src/studio/RenderTab.jsx');
ok(/preflight/.test(renderTab), 'RenderTab.jsx: pre-flight wired');
const admin = read('client/src/pages/AdminPage.jsx');
ok(/\/api\/design/.test(admin) && /\/api\/security\/status/.test(admin) && /\/api\/integrations/.test(admin), 'AdminPage.jsx: Design & Skills fetches wired');

// 3. Server wiring
const server = read('server/index.js');
ok(/\/api\/design/.test(server) && /\/api\/security\/status/.test(server) && /\/api\/projects\/:id\/preflight/.test(server), 'server/index.js: new routes wired');
ok(/securityHeaders/.test(server) && /originGuard/.test(server) && /rateLimit/.test(server), 'server/index.js: security middleware wired');

// 4. Docs updated
const docs = {
  'docs/AVAILABLE_TOOLS.md': ['humanize/check', 'preflight', '/api/design'],
  'docs/PROJECT_STATUS.md': ['humanizer', 'preflight'],
  'docs/ARCHITECTURE.md': ['security.js', 'humanizer.js', 'preflight.js'],
  'docs/FEATURES.md': ['Humanizer', 'Pre-flight'],
};
for (const [f, needles] of Object.entries(docs)) {
  const text = read(f);
  ok(needles.every((n) => text.toLowerCase().includes(n.toLowerCase())), `${f} mentions integration details`, needles.filter((n) => !text.toLowerCase().includes(n.toLowerCase())).join(', '));
}

// 5. Built client
ok(fs.existsSync(path.join(ROOT, 'client/dist/index.html')), 'client built (client/dist/index.html)');

// 6. Live API (if server is up)
let live = false;
try {
  const h = await fetch(BASE + '/api/system', { signal: AbortSignal.timeout(2500) });
  live = h.ok;
} catch {
  live = false;
}
ok(live, 'server reachable at ' + BASE);
if (live) {
  for (const p of ['/api/design', '/api/security/status', '/api/integrations', '/api/humanizer/rules']) {
    const r = await fetch(BASE + p, { signal: AbortSignal.timeout(3000) });
    ok(r.status === 200, `GET ${p} → 200`, String(r.status));
  }
} else {
  ok(null, 'live endpoint checks skipped (server not running)');
}

console.log(fails ? `\n${fails} VERIFY FAILURE(S)` : `\nVERIFY PASSED${skipped ? ` (${skipped} skipped)` : ''}`);
process.exit(fails ? 1 : 0);
