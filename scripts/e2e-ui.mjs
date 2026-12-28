// Real-browser UI test (Playwright + system Chrome).
// Navigates every page, exercises core flows on the built client + live backend,
// and fails on any uncaught page error / console error / failed network request.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright-core';
import { findChrome } from '../server/tools.js';

const BASE = process.env.ALE_URL || 'http://127.0.0.1:7788';
const SHOTS = path.resolve('data/cache/ui-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (cond, label, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${label}${extra ? ' — ' + extra : ''}`);
  if (!cond) fails++;
};
async function api(p, opts = {}) {
  const res = await fetch(BASE + p, {
    ...opts,
    headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

// ---------- fixtures: a project with one completed scene ----------
const pj = await api('/api/projects', { method: 'POST', body: { title: 'UI Test Lamp', style: 'comic-book', aspect: '16:9', durationTarget: 10, fps: 12 } });
const pid = pj.data.id;
await api(`/api/projects/${pid}`, {
  method: 'PATCH',
  body: {
    idea: 'A quick UI test story about a lamp.',
    subtitles: true,
    characters: [{ name: 'Amina', role: 'protagonist', appearance: 'young woman', face: 'bright eyes', outfit: 'violet shawl', outfitColor: '#7c3aed', skinTone: '#c68642', hairColor: '#1a0f08', heightFactor: 1 }],
  },
});
await api(`/api/projects/${pid}/scenes`, { method: 'POST', body: { title: 'Lamp Glow', narration: 'The lamp glows.', visualPrompt: 'golden lamp in a palace', subject: 'lamp', characters: ['Amina'] } });
await api(`/api/projects/${pid}/generate`, { method: 'POST', body: {} });
{
  const t0 = Date.now();
  for (;;) {
    await sleep(1200);
    const s = await api(`/api/projects/${pid}/status`);
    if (!s.data.queue?.active) {
      check(s.data.scenes?.[0]?.status === 'completed', 'fixture scene generated', s.data.scenes?.[0]?.status || '?');
      break;
    }
    if (Date.now() - t0 > 90000) {
      check(false, 'fixture scene timeout');
      break;
    }
  }
}

// ---------- browser ----------
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--force-color-profile=srgb'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
const errors = [];
const netFailures = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') {
    const t = m.text();
    if (!/Failed to load resource|net::ERR|status of 4\d\d/.test(t)) errors.push('console: ' + t.slice(0, 240));
  }
});
page.on('response', (r) => {
  const u = r.url();
  if (r.status() >= 400) netFailures.push(`${r.status()} ${u.replace(BASE, '')}`);
});

const step = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    check(false, name, String(e.message || e).split('\n')[0].slice(0, 220));
  }
};

// 1. Home
await step('home', async () => {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const bg = await page.locator('.hero-bg').evaluate((el) => getComputedStyle(el).backgroundImage);
  check(/hero-reference\.jpg/.test(bg), 'hero background uses supplied image', bg.slice(0, 90));
  const bgOk = await page.evaluate(async () => {
    const img = new Image();
    img.src = '/images/hero-reference.jpg';
    await img.decode().catch(() => {});
    return img.naturalWidth + 'x' + img.naturalHeight;
  });
  check(/^\d+x\d+$/.test(bgOk) && !bgOk.startsWith('0x'), 'hero image decodes', bgOk);
  const h1 = (await page.locator('.hero-title').innerText()).trim();
  check(h1 === 'ALAVUDIN LAMP ERA', 'hero heading', h1);
  const chips = await page.locator('.hero .chip').allInnerTexts();
  check(chips.length === 11 && chips.some((c) => c.includes('20m')), 'hero duration chips (30s…20m)', chips.map((c) => c.trim().replace('⏱', '').trim()).join(', '));
  const feats = (await page.locator('.hero-feature').allInnerTexts()).join(' | ');
  check(/100\+ Video Styles/.test(feats) && /AI Powered Studio/.test(feats) && /Fast Rendering/.test(feats) && /MP4 Download/.test(feats), 'hero feature indicators');
  const refImg = page.locator('.reference-art');
  check((await refImg.count()) === 1, 'Lamp section shows only the supplied artwork');
  const refOk = await refImg.evaluate((el) => el.complete && el.naturalWidth > 0);
  check(refOk, 'artwork image loaded in page');
  await page.screenshot({ path: path.join(SHOTS, '01-home-top.png') });
  await page.locator('.chip', { hasText: '2m' }).click();
  check(await page.locator('.chip.active', { hasText: '2m' }).count() === 1, 'duration chip selects 2m');
  await page.screenshot({ path: path.join(SHOTS, '02-home-artwork.png'), fullPage: true });
});

// 2. Create flow via hero CTA → modal prefilled 120s
await step('create flow', async () => {
  await page.locator('.hero-cta .btn-primary').click();
  await page.waitForSelector('.modal');
  const url = new URL(page.url());
  check(url.pathname === '/studio', 'CREATE YOUR VIDEO goes to studio', url.pathname + url.search);
  const dur = await page.locator('.modal input[type=number]').inputValue();
  check(Number(dur) === 120, 'New Project modal prefilled with chosen duration (2m = 120s)', dur);
  await page.locator('.modal input.input').first().fill('Lamp Test From UI');
  await page.locator('.modal textarea').fill('lamp'); // short idea: avoids auto AI call in this test
  await page.screenshot({ path: path.join(SHOTS, '03-new-project-modal.png') });
  await page.locator('.modal button[type=submit]').click();
  await page.waitForURL(/\/studio\/prj_[A-Za-z0-9_-]+\?tab=script/);
  await page.waitForSelector('.tabs .tab');
  const newId = /\/studio\/(prj_[A-Za-z0-9_-]+)/.exec(page.url())[1];
  check(true, 'project created and opened', newId);
  await page.screenshot({ path: path.join(SHOTS, '04-studio-script-new.png') });
  await page.evaluate(async (id) => { await fetch('/api/projects/' + id, { method: 'DELETE' }); }, newId);
});

// 3. Studio: complete flow on fixture project
await step('studio tabs', async () => {
  await page.goto(`${BASE}/studio/${pid}?tab=script`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.tabs');
  const tabs = await page.locator('.tabs .tab').allInnerTexts();
  check(tabs.length === 5, 'studio shows 5 tabs', tabs.map((t) => t.replace(/\s+/g, ' ').trim()).join(' | '));
  await page.screenshot({ path: path.join(SHOTS, '05-studio-script.png') });

  // scenes
  await page.locator('.tabs .tab', { hasText: 'Scenes' }).click();
  await page.waitForSelector('.scene-card');
  const cardText = await page.locator('.scene-card').first().innerText();
  check(/COMPLETED/i.test(cardText) && /Lamp Glow/.test(cardText), 'scene card shows Completed + title', cardText.replace(/\s+/g, ' ').slice(0, 120));
  const posterOk = await page.locator('.scene-card .scene-media img').first().evaluate((el) => el.complete && el.naturalWidth > 0);
  check(posterOk, 'scene poster loaded');
  await page.screenshot({ path: path.join(SHOTS, '06-studio-scenes.png') });
  await page.locator('.scene-card button', { hasText: 'Play' }).first().click();
  await page.waitForSelector('.modal video');
  const vsrc = await page.locator('.modal video').getAttribute('src');
  check(/\/clip/.test(vsrc), 'Play opens clip modal', vsrc);
  const vReady = await page.locator('.modal video').evaluate((v) => new Promise((res) => { if (v.readyState >= 1) return res(v.duration); v.onloadedmetadata = () => res(v.duration); v.onerror = () => res(-1); setTimeout(() => res(-2), 8000); }));
  check(vReady > 1, 'clip video metadata loads', `duration=${typeof vReady === 'number' ? vReady.toFixed(2) : vReady}s`);
  await page.locator('.modal .icon-btn').click();
  // inline edit
  await page.locator('.scene-card button', { hasText: 'Edit' }).first().click();
  await page.waitForSelector('.scene-edit');
  const nval = await page.locator('.scene-edit textarea').first().inputValue();
  check(nval.includes('The lamp glows.'), 'scene editor shows narration', nval);
  await page.locator('.scene-edit button', { hasText: 'Cancel' }).click();

  // characters
  await page.locator('.tabs .tab', { hasText: 'Characters' }).click();
  const nameInputs = page.locator('input[placeholder="e.g. Amina"]');
  await page.waitForSelector('input[placeholder="e.g. Amina"]');
  const firstChar = (await page.locator('.card').filter({ has: page.locator('input[placeholder="e.g. Amina"]') }).first().innerText()).replace(/\s+/g, ' ');
  check((await nameInputs.first().inputValue()) === 'Amina' && /violet shawl/.test(await page.locator('input[placeholder*="violet shawl"]').first().inputValue()), 'character sheet displayed', firstChar.slice(0, 80));
  const addBtn = page.locator('button', { hasText: 'Add character' }).first();
  await addBtn.click();
  await page.waitForFunction(() => document.querySelectorAll('input[placeholder="e.g. Amina"]').length === 2);
  check(true, 'Add character adds an editable sheet');
  await page.locator('button', { hasText: 'Remove' }).last().click();
  await page.waitForFunction(() => document.querySelectorAll('input[placeholder="e.g. Amina"]').length === 1);
  await page.screenshot({ path: path.join(SHOTS, '07-studio-characters.png') });

  // voice
  await page.locator('.tabs .tab', { hasText: 'Voice' }).click();
  await page.waitForSelector('select');
  const vopts = await page.locator('.card select').first().locator('option').count();
  check(vopts > 100, 'voice list loaded from edge-tts', `${vopts} voices`);
  await page.screenshot({ path: path.join(SHOTS, '08-studio-voice.png') });
  await page.locator('button', { hasText: 'Preview voice' }).click();
  const audioReady = await page.waitForSelector('audio', { timeout: 30000 }).then(() => true).catch(() => false);
  check(audioReady, 'voice preview synthesized and player shown');
  const asrc = audioReady ? await page.locator('audio').first().getAttribute('src') : '';
  check(/\/api\/tts\/preview\//.test(asrc || ''), 'preview audio URL', asrc || '');

  // render
  await page.locator('.tabs .tab', { hasText: 'Final Render' }).click();
  await page.waitForSelector('button:has-text("Render Final Video")');
  await page.screenshot({ path: path.join(SHOTS, '09-studio-render-before.png') });
  await page.locator('button', { hasText: 'Render Final Video' }).click();
  const done = await page.waitForSelector('a:has-text("Download MP4")', { timeout: 120000 }).then(() => true).catch(() => false);
  check(done, 'final render completes from UI');
  if (done) {
    const vs = await page.waitForSelector('.player', { timeout: 5000 }).then(() => true).catch(() => false);
    check(vs, 'final video player shown');
    const dur = vs ? await page.locator('.player').evaluate((v) => new Promise((res) => { if (v.readyState >= 1) return res(v.duration); v.onloadedmetadata = () => res(v.duration); v.onerror = () => res(-1); setTimeout(() => res(-2), 9000); })) : -1;
    check(dur > 1, 'final video metadata loads in browser', `duration=${typeof dur === 'number' ? dur.toFixed(2) : dur}s`);
    const href = await page.locator('a:has-text("Download MP4")').first().getAttribute('href');
    check(/\/api\/projects\/prj_.+\/download/.test(href || ''), 'download link present', href || '');
    await page.screenshot({ path: path.join(SHOTS, '10-studio-render-done.png'), fullPage: false });
  }
});

// 4. Styles page
await step('styles', async () => {
  await page.goto(BASE + '/styles', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.style-card');
  const n = await page.locator('.style-card').count();
  check(n >= 116, 'style gallery lists the full 116-style library (17 built-in + 99 lemo)', String(n));
  // category chips + search filter the gallery
  await page.locator('.filters input').fill('blueprint');
  const filtered = await page.locator('.style-card').count();
  check(filtered >= 1 && filtered < n, 'style search filters the gallery', `${filtered} matches for "blueprint"`);
  await page.locator('.filters input').fill('');
  const lemoChip = page.locator('.filters .chip', { hasText: 'Lemo Library' });
  if (await lemoChip.count()) {
    await lemoChip.first().click();
    const lemoCount = await page.locator('.style-card').count();
    check(lemoCount === 99, 'Lemo Library category shows 99 imported styles', String(lemoCount));
    await page.locator('.filters .chip', { hasText: 'All' }).first().click();
  }
  // "Make it yours": clone a style into My Styles, verify it is saved, then delete it
  await page.locator('.style-card button', { hasText: 'Make it yours' }).first().click();
  await page.waitForSelector('.modal input[type="color"]');
  await page.locator('.modal input.input').first().fill('UI Custom Aurora');
  await page.locator('.modal button', { hasText: 'Save custom style' }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.style-card h3')].some((h) => /UI Custom Aurora/.test(h.textContent || '')), null, { timeout: 15000 }).catch(() => {});
  const customShown = await page.locator('.style-card h3', { hasText: 'UI Custom Aurora' }).count();
  check(customShown >= 1, 'custom style saved and shown in My Styles');
  const stylesApi = await api('/api/styles');
  const custom = (stylesApi.data.styles || []).find((s) => s.name === 'UI Custom Aurora');
  check(Boolean(custom?.custom), 'custom style persisted via API', custom?.id || '');
  if (custom) await api(`/api/styles/custom/${custom.id}`, { method: 'DELETE' });
  // wait for the first visible thumbnails to finish (they are rendered live)
  const loaded = await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('.style-thumb')];
    return imgs.length > 0 && imgs.slice(0, 3).every((i) => i.complete && i.naturalWidth > 100);
  }, null, { timeout: 90000 }).then(() => true).catch(() => false);
  check(loaded, 'style preview rendered by engine loads in gallery');
  await page.screenshot({ path: path.join(SHOTS, '11-styles.png') });
  await page.locator('.style-card button', { hasText: 'Use this style' }).first().click();
  await page.waitForURL(/\/studio\/prj_.+\?tab=script/, { timeout: 15000 });
  const nid = /\/studio\/(prj_[A-Za-z0-9]+)/.exec(page.url())[1];
  check(true, 'Use this style creates project and opens Studio', nid);
  const fullId = await page
    .evaluate(async (prefix) => {
      const r = await fetch('/api/projects');
      const list = await r.json();
      const items = Array.isArray(list) ? list : list.projects || [];
      const mine = items.find((p) => String(p.id).startsWith(prefix));
      if (!mine) return '';
      await fetch('/api/projects/' + mine.id, { method: 'DELETE' });
      return mine.id;
    }, nid)
    .catch(() => '');
  check(fullId.startsWith('prj_'), 'Use this style project cleaned up', String(fullId));
});

// 5. Themes + light/dark + language
await step('themes & header', async () => {
  await page.goto(BASE + '/themes', { waitUntil: 'networkidle' });
  await page.locator('.theme-card', { hasText: 'Sapphire Magic' }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'sapphire');
  check(true, 'theme switches to sapphire', await page.evaluate(() => document.documentElement.dataset.theme));
  await page.screenshot({ path: path.join(SHOTS, '12-theme-sapphire.png') });
  await page.locator('.theme-card', { hasText: 'Arabian Gold' }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'arabian');
  await page.locator('.header-tools .icon-btn').first().click();
  check((await page.evaluate(() => document.documentElement.dataset.mode)) === 'light', 'light mode toggles on');
  await page.screenshot({ path: path.join(SHOTS, '13-light-mode.png') });
  await page.locator('.header-tools .icon-btn').first().click();
  check((await page.evaluate(() => document.documentElement.dataset.mode)) === 'dark', 'dark mode restored');
  await page.locator('.lang-select').selectOption('ta');
  await page.waitForFunction(() => document.documentElement.lang === 'ta');
  const homeLink = await page.locator('.nav a').first().innerText();
  check(/முகப்பு/.test(homeLink), 'language switcher translates nav to Tamil', homeLink.trim());
  await page.locator('.lang-select').selectOption('en');
  await page.waitForFunction(() => document.documentElement.lang === 'en');
});

// 6. Chat (error path without API key, plus streaming if a key exists)
await step('chat', async () => {
  const s = await api('/api/settings');
  const active = s.data.activeProvider;
  const prov = s.data.providers[active];
  await page.goto(BASE + '/chat', { waitUntil: 'networkidle' });
  await page.locator('.chat-input textarea').fill('Hello creative director');
  await page.locator('.chat-input button[type=submit]').click();
  if (!prov.hasKey && !prov.keyOptional) {
    await page.waitForSelector('.msg.system', { timeout: 15000 });
    const err = await page.locator('.msg.system').innerText();
    check(/No API key saved/.test(err), 'chat shows honest error when provider key is missing', err.slice(0, 80));
  } else {
    const outcome = await page.waitForFunction(() => {
      const m = [...document.querySelectorAll('.msg.assistant')];
      const last = m[m.length - 1];
      if (last && last.textContent.trim().length > 3 && !document.querySelector('.chat-input .btn-danger')) return { ok: true, text: last.textContent };
      const sys = [...document.querySelectorAll('.msg.system')];
      const s = sys[sys.length - 1];
      if (s && s.textContent.trim().length > 3) return { ok: false, text: s.textContent };
      return null;
    }, null, { timeout: 60000 }).then((h) => h.jsonValue()).catch(() => null);
    if (outcome?.ok) check(true, 'chat streams a live reply from active provider', String(outcome.text).slice(0, 70).replace(/\n/g, ' '));
    else if (outcome && /402|429|quota|credit|payment|permission|rate limit|insufficient/i.test(outcome.text))
      console.log(`SKIP chat live reply — upstream provider quota/limit: ${String(outcome.text).replace(/\s+/g, ' ').slice(0, 110)}`);
    else check(false, 'chat streams a live reply from active provider', outcome ? String(outcome.text).slice(0, 100) : 'no reply or error shown');
  }
  await page.screenshot({ path: path.join(SHOTS, '14-chat.png') });
});

// 7. Admin: save key (custom provider, then remove), fetch/test buttons existence
await step('admin', async () => {
  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  await page.waitForSelector('.provider-tab');
  const tabs = await page.locator('.provider-tab').allInnerTexts();
  check(tabs.length === 5, 'admin lists 5 providers', tabs.map((t) => t.replace(/\s+/g, ' ').trim().slice(0, 22)).join(' | '));
  await page.locator('.provider-tab', { hasText: 'Custom' }).click();
  await page.waitForSelector('input[type=password]');
  const before = await page.locator('.key-status').innerText();
  let savedFake = false;
  if (/🔐/.test(before)) {
    check(true, 'custom provider already had a key (left untouched)');
  } else {
    await page.locator('input[type=password]').fill('sk-ui-test-' + crypto.randomBytes(6).toString('hex'));
    await page.locator('button', { hasText: 'Save Key' }).click();
    await page.waitForFunction(() => /🔐/.test(document.querySelector('.key-status')?.textContent || ''), null, { timeout: 10000 });
    const after = await page.locator('.key-status').innerText();
    check(/🔐/.test(after) && /•/.test(after) && !/sk-ui-test/.test(after), 'key saved with masked hint only', after.replace(/\s+/g, ' ').trim());
    await page.screenshot({ path: path.join(SHOTS, '15-admin.png') });
    savedFake = true;
    // Also verify the Remove Key action completes (custom provider only, fake key).
    page.once('dialog', (d) => d.accept());
    await page.locator('button', { hasText: 'Remove Key' }).click();
    await page.waitForFunction(() => !/🔐/.test(document.querySelector('.key-status')?.textContent || ''), null, { timeout: 10000 });
    check(true, 'Remove Key removes the stored key');
  }
  // Ensure the fake key is gone if save happened (cleanup via API, safe for custom only)
  if (savedFake) await api('/api/settings/key/custom', { method: 'DELETE' });
  await page.screenshot({ path: path.join(SHOTS, '15b-admin-clean.png') });
});

// dialog handler should auto-accept confirms
// (registered late only for safety; earlier flows didn't use native confirm before this point)

// 8. Project list shows fixture project; clean up
await step('projects list', async () => {
  await page.goto(BASE + '/studio', { waitUntil: 'networkidle' });
  await page.waitForSelector('.proj-item');
  const txt = await page.locator('.proj-list').innerText();
  check(/UI Test Lamp/.test(txt), 'project appears in Studio sidebar');
  await page.screenshot({ path: path.join(SHOTS, '16-studio-list.png') });
});

await api(`/api/projects/${pid}`, { method: 'DELETE' });

check(errors.length === 0, 'no uncaught page/console errors', errors.slice(0, 5).join(' || '));
const unexpected = netFailures.filter((f) => !/\/api\/ai\/chat|404 \/api\/projects\/nope/.test(f));
check(unexpected.length === 0, 'no failed network requests', unexpected.slice(0, 6).join(' || '));

await browser.close();
console.log(fails ? `\n${fails} UI FAILURE(S)` : '\nUI E2E TEST PASSED');
fs.writeFileSync(path.join(SHOTS, 'result.json'), JSON.stringify({ fails, errors, netFailures }, null, 2));
process.exit(fails ? 1 : 0);
