// Renderer bootstrap: loads config, picks WebGL or Canvas engine, exposes render(t).
import { buildCanvas } from './engine-canvas.js';
import { buildWebGL, setHud } from './engine-webgl.js';
import { buildHyperFrames } from './engine-hyperframes.js';

const token = new URLSearchParams(location.search).get('token') || '';
const cfg = await (await fetch('/config.json?token=' + encodeURIComponent(token))).json();
const W = cfg.width;
const H = cfg.height;
let impl = null;

if (cfg.engine === 'hyperframes') {
  impl = buildHyperFrames({ stage: document.getElementById('stage'), W, H, cfg });
  document.body.dataset.engine = 'hyperframes';
  setHud(cfg, false);
} else if (cfg.engine === 'webgl') {
  try {
    const THREE = await import('/vendor/three.module.js');
    impl = await buildWebGL({ THREE, canvas: document.getElementById('gl'), W, H, cfg });
    document.body.dataset.engine = 'webgl';
    setHud(cfg, cfg.hud !== false);
  } catch (e) {
    console.error('webgl init failed', e && e.message);
    impl = null;
  }
}
if (!impl) {
  const fallback = { ...cfg, style: { ...(cfg.style || {}), mode: cfg.style?.mode || 'cinematic' } };
  impl = buildCanvas({ canvas: document.getElementById('cv'), W, H, cfg: fallback });
  document.body.dataset.engine = 'canvas';
  setHud(cfg, false);
}

window.DUR = cfg.duration;
window.render = (t) => impl.render(Math.max(0, Math.min(cfg.duration, t)));
window.render(0);

if (cfg.preview) {
  // continuous playback for human preview
  const t0 = performance.now();
  const loop = () => {
    const t = ((performance.now() - t0) / 1000) % cfg.duration;
    window.render(t);
    requestAnimationFrame(loop);
  };
  loop();
}
window.READY = true;
