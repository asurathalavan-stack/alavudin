// Smoke test: render a short WebGL scene and a short Canvas scene.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderScene, renderStill, buildSceneConfig } from '../server/engine/sceneRenderer.js';
import { getStyle } from '../server/engine/styles.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(ROOT, 'data', 'cache', 'render-selftest');
fs.mkdirSync(out, { recursive: true });

const project = {
  id: 'test',
  title: 'The Lamp of Dawn',
  style: 'arabian-night',
  characters: [
    { name: 'Amina', role: 'protagonist', outfitColor: '#7c3aed', skinTone: '#c68642', hairColor: '#1a0f08', heightFactor: 1 },
    { name: 'Karim', role: 'supporting', outfitColor: '#0e7490', skinTone: '#e0ac69', hairColor: '#2b1a0e', heightFactor: 1.05 },
  ],
};
const scene = {
  title: 'The Golden Lamp Awakens',
  narration: 'In the heart of the midnight city, a golden lamp begins to glow.',
  visualPrompt: 'golden lamp floating above palace plaza',
  subject: 'lamp',
  camera: 'slow push-in',
  characters: ['Amina', 'Karim'],
};

const which = process.argv[2] || 'both';
async function run(styleId, name, seconds = 2, fps = 12, w = 640, h = 360) {
  const p = { ...project, style: styleId };
  const cfg = buildSceneConfig({ project: p, scene, sceneIndex: 0, sceneCount: 3, width: w, height: h, fps, duration: seconds });
  const t0 = Date.now();
  const res = await renderScene({
    cfg,
    outDir: out,
    clipName: `${name}.mp4`,
    posterName: `${name}.jpg`,
    fps,
    onProgress: () => {},
  });
  console.log(name, res.ok ? `OK engine=${res.engineUsed} frames=${res.frames} ${(res.ms / 1000).toFixed(1)}s` : `FAIL ${res.error} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

if (which === 'still') {
  for (const styleId of ['arabian-night', 'whiteboard', 'comic-book', 'cinematic', 'motion-graphics']) {
    const st = getStyle(styleId);
    const cfg = buildSceneConfig({ project: { ...project, style: styleId }, scene, sceneIndex: 0, sceneCount: 3, width: 640, height: 360, fps: 24, duration: 3 });
    const r = await renderStill({ cfg, outPath: path.join(out, `still-${styleId}.jpg`), t: 1.4 });
    console.log(styleId, r.ok ? `OK engine=${r.engineUsed}` : `FAIL ${r.error}`);
  }
} else {
  if (which === 'both' || which === 'webgl') await run('arabian-night', 'webgl-test', 2, 12);
  if (which === 'both' || which === 'canvas') await run('motion-graphics', 'canvas-test', 2, 12);
}
