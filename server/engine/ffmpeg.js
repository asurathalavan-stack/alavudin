// FFmpeg / FFprobe helpers.
import { spawn, execFile } from 'node:child_process';
import { FFMPEG, FFPROBE } from '../config.js';

export function run(bin, args, { cwd, timeoutMs = 0, input } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { cwd, windowsHide: true });
    let out = '';
    let err = '';
    let timer = null;
    if (timeoutMs) {
      timer = setTimeout(() => {
        try {
          p.kill('SIGKILL');
        } catch {}
        reject(new Error(`${bin} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    }
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => {
      err += d;
      if (err.length > 20000) err = err.slice(-10000);
    });
    p.on('error', (e) => {
      if (timer) clearTimeout(timer);
      reject(e);
    });
    p.on('close', (code) => {
      if (timer) clearTimeout(timer);
      if (code === 0) resolve({ out, err });
      else reject(new Error(`${bin} exited ${code}: ${err.trim().split(/\r?\n/).slice(-4).join(' | ')}`));
    });
    if (input != null) p.stdin.end(input);
  });
}

export const ffmpeg = (args, opts) => run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', ...args], opts);

export function ffprobeDuration(file) {
  return new Promise((resolve) => {
    execFile(
      FFPROBE,
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file],
      { windowsHide: true, timeout: 20000 },
      (err, stdout) => {
        if (err) return resolve(0);
        const n = parseFloat(String(stdout).trim());
        resolve(Number.isFinite(n) ? n : 0);
      },
    );
  });
}

export function ffprobeInfo(file) {
  return new Promise((resolve) => {
    execFile(
      FFPROBE,
      ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file],
      { windowsHide: true, timeout: 20000, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => {
        if (err) return resolve(null);
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve(null);
        }
      },
    );
  });
}
