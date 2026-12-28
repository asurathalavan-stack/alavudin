// Environment + project self-check. Run: npm run check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { probeTools } from '../server/tools.js';
import { STYLES } from '../server/engine/styles.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (cond, label, extra = '') => {
  console.log(`${cond ? '✅' : '❌'} ${label}${extra ? ' — ' + extra : ''}`);
  if (!cond) fail++;
};

const [maj, min] = process.versions.node.split('.').map(Number);
ok(maj > 20 || (maj === 20 && min >= 10), `Node ${process.versions.node}`, 'need >= 20.10');
ok(fs.existsSync(path.join(ROOT, 'node_modules')), 'node_modules installed');
for (const f of ['server/index.js', 'server/engine/sceneRenderer.js', 'renderer/page/index.html', 'renderer/page/engine-webgl.js', 'renderer/page/engine-canvas.js', 'client/src/App.jsx']) {
  ok(fs.existsSync(path.join(ROOT, f)), f);
}

const tools = probeTools();
ok(tools.ffmpeg.available, 'FFmpeg', tools.ffmpeg.version || 'missing');
ok(tools.ffprobe.available, 'FFprobe', tools.ffprobe.version || 'missing');
ok(fs.existsSync(path.join(ROOT, 'node_modules', 'three', 'build', 'three.module.js')), 'three.js build present');
ok(tools.chrome.available, 'Chrome/Chromium for WebGL frames', tools.chrome.path || 'missing');
ok(tools.edgeTts.available, 'edge-tts Python package', tools.edgeTts.version || 'missing (Windows SAPI fallback will be used)');
ok(tools.python.available, 'Python', 'py launcher');

const usable = STYLES.filter((s) => s.engine === 'webgl' || s.engine === 'canvas' || s.engine === 'hyperframes');
ok(usable.length === STYLES.length && STYLES.length > 0, `Styles: ${STYLES.length} implemented (all backed by a real engine)`);

const dist = path.join(ROOT, 'client', 'dist', 'index.html');
ok(fs.existsSync(dist), 'client built (client/dist/index.html)', fs.existsSync(dist) ? '' : 'run: npm run build');

if (fail) {
  console.error(`\n${fail} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll checks passed. Start with: npm start   → http://127.0.0.1:7788');
