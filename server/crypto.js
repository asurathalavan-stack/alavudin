// Credential vault.
//
// API keys are encrypted with AES-256-GCM before they touch the disk. The master
// key lives in data/.vault-key (created on first run, 32 random bytes) and is
// never served over HTTP. The HTTP layer can only ever see `hint` (last 4 chars)
// because that is the only thing the API routes return.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DIRS } from './config.js';

const KEY_FILE = path.join(DIRS.data, '.vault-key');

function loadMasterKey() {
  if (fs.existsSync(KEY_FILE)) {
    const raw = fs.readFileSync(KEY_FILE);
    if (raw.length === 32) return raw;
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_FILE, key, { mode: 0o600 });
  return key;
}

const MASTER = loadMasterKey();

export function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64'), tag.toString('base64'), enc.toString('base64')].join('.');
}

export function decrypt(payload) {
  if (typeof payload !== 'string') return null;
  const [v, ivB, tagB, dataB] = payload.split('.');
  if (v !== 'v1' || !ivB || !tagB || !dataB) return null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER, Buffer.from(ivB, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(dataB, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

// What the UI is allowed to know about a stored key.
export function hintOf(key) {
  const s = String(key || '');
  if (s.length <= 4) return '••••';
  return '••••' + s.slice(-4);
}

export function randomId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(9).toString('base64url')}`;
}
