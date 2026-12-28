// Dev launcher: backend API/Express server + Vite dev server (HMR) together.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');

const procs = [];
function launch(label, args) {
  const p = spawn(process.execPath, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, FORCE_COLOR: '1' } });
  p.on('exit', (code) => {
    if (code && code !== 0 && !shuttingDown) {
      console.error(`[${label}] exited with code ${code}`);
      shutdown(code);
    }
  });
  procs.push(p);
  return p;
}

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const p of procs) {
    try {
      if (p.exitCode === null) p.kill();
    } catch {}
  }
  setTimeout(() => process.exit(code), 300);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('Starting ALAVUDIN LAMP ERA dev servers…');
launch('api', [path.join(ROOT, 'server', 'index.js')]);
launch('web', [viteBin, '--config', path.join(ROOT, 'client', 'vite.config.mjs')]);
console.log('API  → http://127.0.0.1:7788');
console.log('Web  → http://127.0.0.1:5173  (open this one in dev)');
