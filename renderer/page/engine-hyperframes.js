// HyperFrames-style deterministic HTML/CSS/SVG composition renderer.
// Renders frame-accurately via window.render(t) inside headless Chromium,
// supporting three studio pipelines:
//   - hyperframes : code-driven kinetic HTML/CSS/SVG motion cards & grids
//   - opentoonz   : 2D cel animation with 12fps "on twos" holds & multi-plane layers
//   - pencil2d    : hand-drawn frame-by-frame SVG sketch with onion-skinning

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeOutBack = (t) => {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const escHtml = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function pickSvgGlyph(subject) {
  const s = String(subject || '').toLowerCase();
  if (/rocket|space|launch/.test(s)) {
    return [
      'M60 12 C78 28 84 54 80 82 L40 82 C36 54 42 28 60 12 Z',
      'M40 62 L22 80 L36 88 L42 78',
      'M80 62 L98 80 L84 88 L78 78',
      'M50 48 A10 10 0 1 0 70 48 A10 10 0 1 0 50 48',
      'M48 84 C48 96 54 106 60 114 C66 106 72 96 72 84',
    ];
  }
  if (/chart|data|info|growth/.test(s)) {
    return [
      'M16 18 L16 102 L106 102',
      'M30 100 L30 70 L46 70 L46 100',
      'M54 100 L54 50 L70 50 L70 100',
      'M78 100 L78 28 L94 28 L94 100',
      'M24 58 L52 40 L76 44 L102 18',
      'M90 16 L104 17 L101 31',
    ];
  }
  if (/book|story|lesson|explain/.test(s)) {
    return [
      'M16 26 C32 20 48 24 60 36 L60 98 C48 88 32 84 16 90 Z',
      'M104 26 C88 20 72 24 60 36 L60 98 C72 88 88 84 104 90 Z',
      'M28 48 L48 50',
      'M28 64 L48 66',
      'M72 50 L92 48',
      'M72 66 L92 64',
    ];
  }
  if (/chip|circuit|tech|robot|ai/.test(s)) {
    return [
      'M32 32 L88 32 L88 88 L32 88 Z',
      'M46 46 L74 46 L74 74 L46 74 Z',
      'M44 16 L44 32 M60 16 L60 32 M76 16 L76 32',
      'M44 88 L44 104 M60 88 L60 104 M76 88 L76 104',
      'M16 44 L32 44 M16 60 L32 60 M16 76 L32 76',
      'M88 44 L104 44 M88 60 L104 60 M88 76 L104 76',
    ];
  }
  if (/leaf|nature|eco|plant/.test(s)) {
    return [
      'M22 98 C22 52 54 20 100 20 C100 66 68 98 22 98 Z',
      'M22 98 L82 38',
      'M50 70 L50 48',
      'M62 58 L84 58',
    ];
  }
  if (/clapper|film|cinema|movie/.test(s)) {
    return [
      'M16 44 L104 44 L104 98 L16 98 Z',
      'M16 44 L98 22 L104 38 L22 58 Z',
      'M34 40 L44 26 M58 34 L68 20 M82 28 L92 14',
      'M30 66 L90 66 M30 82 L68 82',
    ];
  }
  // default: spark / star
  return [
    'M60 12 L72 44 L106 48 L80 70 L88 104 L60 86 L32 104 L40 70 L14 48 L48 44 Z',
    'M60 36 L60 84 M36 60 L84 60',
  ];
}

export function buildHyperFrames({ stage, W, H, cfg }) {
  const style = cfg.style || {};
  const pal = style.palette || {};
  const variant = style.variant || (style.id === 'opentoonz' ? 'opentoonz' : style.id === 'pencil2d' ? 'pencil2d' : 'hyperframes');
  const dur = Math.max(0.5, Number(cfg.duration) || 4);
  const fps = Math.max(12, Number(cfg.fps) || 24);
  const sci = cfg.scene || {};
  const title = String(sci.title || cfg.project?.title || 'Scene');
  const narration = String(sci.narration || '').trim();
  const subject = String(sci.subject || style.subject || 'spark').toLowerCase();
  const sceneLabel = `SCENE ${String((cfg.sceneIndex ?? 0) + 1).padStart(2, '0')} / ${String(cfg.sceneCount ?? 1).padStart(2, '0')}`;
  const accent = pal.accent || (variant === 'pencil2d' ? '#2563eb' : variant === 'opentoonz' ? '#f59e0b' : '#00e5ff');
  const glow = pal.glow || (variant === 'pencil2d' ? '#dc2626' : variant === 'opentoonz' ? '#ff6f00' : '#ff2e93');
  const ink = pal.ink || (variant === 'hyperframes' ? '#f8fafc' : '#1e293b');
  const paper = pal.paper || (variant === 'pencil2d' ? '#faf6ec' : '#fff8ec');
  const sky = Array.isArray(pal.sky) && pal.sky.length >= 2 ? pal.sky : ['#07070d', '#11162a', '#1d2645'];
  const unit = Math.min(W, H) / 720;
  const isPortrait = H > W;
  const paths = pickSvgGlyph(subject);

  // Clean previous HyperFrames root if any
  const old = stage.querySelector('#hf-root');
  if (old) old.remove();

  const root = document.createElement('div');
  root.id = 'hf-root';
  root.style.cssText = `
    position:absolute; inset:0; width:${W}px; height:${H}px; overflow:hidden;
    font-family:${variant === 'pencil2d' ? "'Segoe Print','Bradley Hand','Comic Sans MS','Segoe UI',cursive" : variant === 'opentoonz' ? "'Trebuchet MS','Segoe UI',sans-serif" : "'Segoe UI',system-ui,sans-serif"};
    color:${ink};
  `;

  const words = title.split(/\s+/).filter(Boolean).slice(0, 8);
  const wordSpans = words
    .map((w, i) => `<span class="hf-word" data-idx="${i}" style="display:inline-block;margin-right:0.26em;will-change:transform,opacity;">${escHtml(w)}</span>`)
    .join('');

  const shortCap = narration.length > 120 ? narration.slice(0, 117).trim() + '…' : narration;

  const glyphSvg = (cls, stroke, opacity = 1, sw = 4.2) => `
    <svg class="${cls}" viewBox="0 0 120 120" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="opacity:${opacity};overflow:visible;">
      ${paths.map((d) => `<path class="${cls}-p" d="${d}" />`).join('')}
    </svg>`;

  if (variant === 'hyperframes') {
    root.innerHTML = `
      <style>
        #hf-root { background: radial-gradient(circle at 75% 20%, ${sky[2] || sky[1]} 0%, ${sky[1]} 45%, ${sky[0]} 100%); }
        #hf-grid {
          position:absolute; inset:-40%;
          background-image:
            linear-gradient(to right, ${accent}22 1px, transparent 1px),
            linear-gradient(to bottom, ${accent}22 1px, transparent 1px);
          background-size:${Math.round(52 * unit)}px ${Math.round(52 * unit)}px;
          transform:perspective(${Math.round(620 * unit)}px) rotateX(62deg);
          transform-origin:center 68%;
          opacity:0.65;
        }
        #hf-orb-a {
          position:absolute; width:${Math.round(380 * unit)}px; height:${Math.round(380 * unit)}px; border-radius:50%;
          background:radial-gradient(circle, ${accent}55 0%, transparent 70%); filter:blur(${Math.round(18 * unit)}px);
        }
        #hf-orb-b {
          position:absolute; width:${Math.round(320 * unit)}px; height:${Math.round(320 * unit)}px; border-radius:50%;
          background:radial-gradient(circle, ${glow}55 0%, transparent 70%); filter:blur(${Math.round(22 * unit)}px);
        }
        #hf-card {
          position:absolute; left:${isPortrait ? '6%' : '6%'}; right:${isPortrait ? '6%' : '6%'}; top:${isPortrait ? '14%' : '13%'}; bottom:${isPortrait ? '16%' : '15%'};
          border-radius:${Math.round(22 * unit)}px;
          border:1.5px solid ${accent}55;
          background:linear-gradient(135deg, rgba(15,23,42,0.72), rgba(7,11,22,0.82));
          box-shadow:0 ${Math.round(24 * unit)}px ${Math.round(60 * unit)}px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.16);
          display:flex; flex-direction:${isPortrait ? 'column' : 'row'}; align-items:center; justify-content:space-between;
          gap:${Math.round(28 * unit)}px; padding:${Math.round(36 * unit)}px ${Math.round(44 * unit)}px;
        }
        #hf-badge {
          display:inline-flex; align-items:center; gap:${Math.round(8 * unit)}px;
          font-size:${Math.round(13 * unit)}px; font-weight:800; letter-spacing:0.18em; text-transform:uppercase;
          color:${accent}; background:${accent}18; border:1px solid ${accent}66;
          padding:${Math.round(6 * unit)}px ${Math.round(14 * unit)}px; border-radius:999px; margin-bottom:${Math.round(18 * unit)}px;
        }
        #hf-title { font-size:${Math.round((isPortrait ? 44 : 54) * unit)}px; font-weight:900; line-height:1.08; letter-spacing:-0.02em; margin:0 0 ${Math.round(16 * unit)}px; }
        #hf-bar { height:${Math.round(5 * unit)}px; width:${Math.round(160 * unit)}px; border-radius:999px; background:linear-gradient(90deg, ${accent}, ${glow}); margin-bottom:${Math.round(18 * unit)}px; transform-origin:left center; }
        #hf-cap { font-size:${Math.round(20 * unit)}px; line-height:1.45; color:rgba(226,232,240,0.92); max-width:${Math.round(620 * unit)}px; margin:0; }
        #hf-icon-box {
          flex:0 0 auto; width:${Math.round((isPortrait ? 210 : 250) * unit)}px; height:${Math.round((isPortrait ? 210 : 250) * unit)}px;
          border-radius:${Math.round(26 * unit)}px;
          border:1.5px solid ${accent}44;
          background:radial-gradient(circle at center, ${accent}1a 0%, transparent 72%);
          display:flex; align-items:center; justify-content:center; padding:${Math.round(28 * unit)}px;
        }
        #hf-icon-box svg { width:100%; height:100%; filter:drop-shadow(0 0 ${Math.round(14 * unit)}px ${accent}88); }
        #hf-timeline { position:absolute; left:6%; right:6%; bottom:5.5%; height:${Math.round(5 * unit)}px; border-radius:999px; background:rgba(255,255,255,0.14); overflow:hidden; }
        #hf-timeline-fill { height:100%; width:0%; background:linear-gradient(90deg, ${accent}, ${glow}); }
        #hf-stamp { position:absolute; right:6%; bottom:7.4%; font-size:${Math.round(12 * unit)}px; font-family:Consolas,monospace; color:rgba(255,255,255,0.68); letter-spacing:0.12em; }
      </style>
      <div id="hf-grid"></div>
      <div id="hf-orb-a"></div>
      <div id="hf-orb-b"></div>
      <div id="hf-card">
        <div style="flex:1;min-width:0;">
          <div id="hf-badge"><span>●</span> HYPERFRAMES · ${escHtml(sceneLabel)}</div>
          <h1 id="hf-title">${wordSpans}</h1>
          <div id="hf-bar"></div>
          <p id="hf-cap">${escHtml(shortCap || `Motion-coded visual frame for ${subject}.`)}</p>
        </div>
        <div id="hf-icon-box">${glyphSvg('hf-glyph', accent, 1, 4.4)}</div>
      </div>
      <div id="hf-stamp"></div>
      <div id="hf-timeline"><div id="hf-timeline-fill"></div></div>
    `;
  } else if (variant === 'opentoonz') {
    // Classic 2D cel animation: multi-plane parallax + 12fps "on twos" holds
    root.innerHTML = `
      <style>
        #hf-root { background: linear-gradient(180deg, ${sky[0]} 0%, ${sky[1]} 55%, ${sky[2] || sky[1]} 100%); }
        .ot-sun { position:absolute; right:14%; top:14%; width:${Math.round(128 * unit)}px; height:${Math.round(128 * unit)}px; border-radius:50%; background:${pal.glow || '#ffd54f'}; box-shadow:0 0 ${Math.round(48 * unit)}px ${pal.glow || '#ffd54f'}aa; }
        .ot-cloud { position:absolute; border-radius:999px; background:rgba(255,255,255,0.75); border:${Math.round(3 * unit)}px solid ${ink}; }
        .ot-hill-back { position:absolute; left:-10%; right:-10%; bottom:12%; height:36%; border-radius:50% 50% 0 0; background:${accent}55; border-top:${Math.round(4 * unit)}px solid ${ink}; }
        .ot-hill-front { position:absolute; left:-10%; right:-10%; bottom:-6%; height:28%; border-radius:46% 54% 0 0; background:${accent}; border-top:${Math.round(5 * unit)}px solid ${ink}; }
        #ot-cel {
          position:absolute; left:${isPortrait ? '8%' : '7%'}; right:${isPortrait ? '8%' : '7%'}; top:${isPortrait ? '12%' : '14%'};
          display:flex; flex-direction:${isPortrait ? 'column' : 'row'}; align-items:center; justify-content:space-between; gap:${Math.round(28 * unit)}px;
        }
        .ot-card {
          flex:1; background:#fffdf7; border:${Math.round(4.5 * unit)}px solid ${ink}; border-radius:${Math.round(20 * unit)}px;
          padding:${Math.round(28 * unit)}px ${Math.round(34 * unit)}px;
          box-shadow:${Math.round(8 * unit)}px ${Math.round(8 * unit)}px 0 ${ink};
        }
        .ot-tag {
          display:inline-block; font-size:${Math.round(13 * unit)}px; font-weight:900; letter-spacing:0.14em; text-transform:uppercase;
          background:${ink}; color:#fffdf7; padding:${Math.round(5 * unit)}px ${Math.round(12 * unit)}px; border-radius:8px; margin-bottom:${Math.round(12 * unit)}px;
        }
        #hf-title { font-size:${Math.round((isPortrait ? 40 : 48) * unit)}px; font-weight:900; line-height:1.1; color:${ink}; margin:0 0 ${Math.round(10 * unit)}px; }
        #hf-cap { font-size:${Math.round(19 * unit)}px; line-height:1.4; color:#334155; margin:0; font-weight:600; }
        .ot-hero {
          position:relative; flex:0 0 auto; width:${Math.round((isPortrait ? 210 : 250) * unit)}px; height:${Math.round((isPortrait ? 210 : 250) * unit)}px;
          background:#fffdf7; border:${Math.round(4.5 * unit)}px solid ${ink}; border-radius:50%;
          display:flex; align-items:center; justify-content:center; padding:${Math.round(34 * unit)}px;
          box-shadow:${Math.round(8 * unit)}px ${Math.round(8 * unit)}px 0 ${ink};
        }
        .ot-hero svg { position:relative; width:100%; height:100%; }
        .ot-ghost { position:absolute; inset:${Math.round(34 * unit)}px; pointer-events:none; }
        #hf-stamp {
          position:absolute; right:3%; bottom:3.5%; font-family:Consolas,monospace; font-size:${Math.round(13 * unit)}px; font-weight:700;
          color:#fff; background:${ink}cc; padding:${Math.round(4 * unit)}px ${Math.round(10 * unit)}px; border-radius:6px;
        }
      </style>
      <div class="ot-sun" id="ot-sun"></div>
      <div class="ot-cloud" id="ot-c1" style="top:18%;width:${Math.round(160 * unit)}px;height:${Math.round(46 * unit)}px;"></div>
      <div class="ot-cloud" id="ot-c2" style="top:29%;width:${Math.round(120 * unit)}px;height:${Math.round(36 * unit)}px;"></div>
      <div class="ot-hill-back" id="ot-hb"></div>
      <div class="ot-hill-front" id="ot-hf"></div>
      <div id="ot-cel">
        <div class="ot-card">
          <div class="ot-tag">OPENTOONZ CEL · 12 FPS TWOS · ${escHtml(sceneLabel)}</div>
          <h1 id="hf-title">${wordSpans}</h1>
          <p id="hf-cap">${escHtml(shortCap || `Layered cel animation frame for ${subject}.`)}</p>
        </div>
        <div class="ot-hero" id="ot-hero">
          <div class="ot-ghost" id="ot-ghost">${glyphSvg('hf-ghost', glow, 0.28, 4.5)}</div>
          ${glyphSvg('hf-glyph', ink, 1, 5.2)}
        </div>
      </div>
      <div id="hf-stamp"></div>
    `;
  } else {
    // pencil2d: textured sketchbook paper, hand-drawn line boil + onion-skin ghost frame
    root.innerHTML = `
      <style>
        #hf-root {
          background-color:${paper};
          background-image:
            radial-gradient(rgba(15,23,42,0.09) 1.2px, transparent 1.2px),
            linear-gradient(to right, rgba(59,130,246,0.04) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(59,130,246,0.04) 1px, transparent 1px);
          background-size:${Math.round(28 * unit)}px ${Math.round(28 * unit)}px, ${Math.round(56 * unit)}px ${Math.round(56 * unit)}px, ${Math.round(56 * unit)}px ${Math.round(56 * unit)}px;
        }
        #p2d-frame {
          position:absolute; inset:3.6%; border:${Math.round(3 * unit)}px dashed rgba(30,41,59,0.28); border-radius:${Math.round(14 * unit)}px;
          display:flex; flex-direction:${isPortrait ? 'column' : 'row'}; align-items:center; justify-content:space-between;
          gap:${Math.round(26 * unit)}px; padding:${Math.round(32 * unit)}px ${Math.round(40 * unit)}px;
        }
        .p2d-left {
          position:relative; flex:0 0 auto; width:${Math.round((isPortrait ? 200 : 255) * unit)}px; height:${Math.round((isPortrait ? 200 : 255) * unit)}px;
          border:${Math.round(3.5 * unit)}px solid ${ink}; border-radius:50%; background:rgba(255,255,255,0.68);
          display:flex; align-items:center; justify-content:center; padding:${Math.round(30 * unit)}px;
        }
        .p2d-onion { position:absolute; inset:${Math.round(30 * unit)}px; pointer-events:none; }
        .p2d-right { flex:1; min-width:0; }
        .p2d-tag {
          display:inline-flex; align-items:center; gap:${Math.round(6 * unit)}px;
          font-family:Consolas,monospace; font-size:${Math.round(13 * unit)}px; font-weight:700;
          color:${accent}; border:${Math.round(2 * unit)}px solid ${accent}; background:${accent}14;
          padding:${Math.round(4 * unit)}px ${Math.round(12 * unit)}px; border-radius:999px; margin-bottom:${Math.round(12 * unit)}px;
        }
        #hf-title { font-size:${Math.round((isPortrait ? 40 : 50) * unit)}px; font-weight:800; line-height:1.15; color:${ink}; margin:0 0 ${Math.round(8 * unit)}px; }
        #p2d-underline { height:${Math.round(6 * unit)}px; width:82%; background:${glow}; border-radius:999px; margin-bottom:${Math.round(16 * unit)}px; transform-origin:left center; }
        #hf-cap {
          font-size:${Math.round(20 * unit)}px; line-height:1.45; color:#334155; margin:0;
          background:rgba(254,240,138,0.48); padding:${Math.round(10 * unit)}px ${Math.round(16 * unit)}px;
          border-left:${Math.round(5 * unit)}px solid ${accent}; border-radius:6px;
        }
        #hf-stamp { position:absolute; left:4.2%; bottom:4.8%; font-family:Consolas,monospace; font-size:${Math.round(12.5 * unit)}px; font-weight:700; color:#475569; }
        #p2d-onion-label { position:absolute; right:4.2%; bottom:4.8%; font-family:Consolas,monospace; font-size:${Math.round(12 * unit)}px; color:${glow}; font-weight:700; }
      </style>
      <div id="p2d-frame">
        <div class="p2d-left" id="p2d-circle">
          <div class="p2d-onion" id="p2d-onion">${glyphSvg('hf-ghost', '#ef4444', 0.24, 3.6)}</div>
          ${glyphSvg('hf-glyph', ink, 1, 4.4)}
        </div>
        <div class="p2d-right">
          <div class="p2d-tag">✎ PENCIL2D · ONION SKIN · ${escHtml(sceneLabel)}</div>
          <h1 id="hf-title">${wordSpans}</h1>
          <div id="p2d-underline"></div>
          <p id="hf-cap">${escHtml(shortCap || `Frame-by-frame hand-drawn sketch of ${subject}.`)}</p>
        </div>
      </div>
      <div id="hf-stamp"></div>
      <div id="p2d-onion-label">ONION: PREV FRAME 24%</div>
    `;
  }

  stage.appendChild(root);

  // Measure SVG stroke lengths for deterministic reveal
  const mainPaths = Array.from(root.querySelectorAll('.hf-glyph-p')).map((p) => {
    const len = Math.max(1, p.getTotalLength ? p.getTotalLength() : 200);
    p.style.strokeDasharray = `${len} ${len}`;
    p.style.strokeDashoffset = `${len}`;
    return { p, len };
  });
  const wordEls = Array.from(root.querySelectorAll('.hf-word'));
  const stampEl = root.querySelector('#hf-stamp');
  const capEl = root.querySelector('#hf-cap');
  const totalFrames = Math.max(1, Math.round(dur * fps));

  function render(rawT) {
    const t = Math.max(0, Math.min(dur, Number(rawT) || 0));
    const norm = t / dur;
    const frameNo = Math.min(totalFrames, Math.floor(t * fps) + 1);

    // Classic 12fps "on twos" quantized time for OpenToonz & Pencil2D boil
    const stepT = variant === 'hyperframes' ? t : Math.floor(t * 12) / 12;
    const boilTick = Math.floor(t * 8);
    const boilX = variant === 'hyperframes' ? 0 : Math.sin(boilTick * 2.1) * 1.8 * unit;
    const boilY = variant === 'hyperframes' ? 0 : Math.cos(boilTick * 1.7) * 1.5 * unit;

    // Word-by-word kinetic entrance
    wordEls.forEach((el, i) => {
      const p = easeOutBack((t - i * 0.08) / 0.42);
      el.style.opacity = String(clamp01((t - i * 0.08) / 0.28));
      el.style.transform = `translateY(${((1 - p) * 24 * unit).toFixed(1)}px) scale(${(0.92 + 0.08 * p).toFixed(3)})`;
    });

    // Progressive SVG stroke draw
    const drawP = easeOutCubic(norm / 0.62);
    const nPaths = Math.max(1, mainPaths.length);
    mainPaths.forEach(({ p, len }, idx) => {
      const local = clamp01((drawP * nPaths - idx) / 0.95);
      p.style.strokeDashoffset = `${(len * (1 - local)).toFixed(1)}`;
    });

    // Caption fade in
    if (capEl) {
      const cp = easeOutCubic((t - 0.35) / 0.55);
      capEl.style.opacity = String(cp);
      capEl.style.transform = `translateY(${((1 - cp) * 12 * unit).toFixed(1)}px)`;
    }

    if (variant === 'hyperframes') {
      const grid = root.querySelector('#hf-grid');
      const orbA = root.querySelector('#hf-orb-a');
      const orbB = root.querySelector('#hf-orb-b');
      const bar = root.querySelector('#hf-bar');
      const fill = root.querySelector('#hf-timeline-fill');
      const iconBox = root.querySelector('#hf-icon-box');
      if (grid) grid.style.backgroundPosition = `0px ${Math.round(t * 68 * unit)}px`;
      if (orbA) { orbA.style.left = `${(12 + Math.sin(t * 0.7) * 8).toFixed(1)}%`; orbA.style.top = `${(10 + Math.cos(t * 0.6) * 6).toFixed(1)}%`; }
      if (orbB) { orbB.style.right = `${(10 + Math.cos(t * 0.55) * 7).toFixed(1)}%`; orbB.style.bottom = `${(8 + Math.sin(t * 0.65) * 6).toFixed(1)}%`; }
      if (bar) bar.style.transform = `scaleX(${easeOutCubic((t - 0.22) / 0.55).toFixed(3)})`;
      if (fill) fill.style.width = `${(norm * 100).toFixed(1)}%`;
      if (iconBox) iconBox.style.transform = `translateY(${(Math.sin(t * 1.8) * 6 * unit).toFixed(1)}px) rotate(${(Math.sin(t * 0.9) * 2.5).toFixed(2)}deg)`;
      if (stampEl) stampEl.textContent = `TC ${t.toFixed(2)}s / ${dur.toFixed(2)}s · F${String(frameNo).padStart(3, '0')}`;
    } else if (variant === 'opentoonz') {
      const c1 = root.querySelector('#ot-c1');
      const c2 = root.querySelector('#ot-c2');
      const hb = root.querySelector('#ot-hb');
      const hf = root.querySelector('#ot-hf');
      const hero = root.querySelector('#ot-hero');
      const ghost = root.querySelector('#ot-ghost');
      if (c1) c1.style.left = `${(((stepT * 6) % 120) - 18).toFixed(1)}%`;
      if (c2) c2.style.left = `${(((stepT * 3.5 + 48) % 120) - 16).toFixed(1)}%`;
      if (hb) hb.style.transform = `translateX(${(-stepT * 10 * unit).toFixed(1)}px)`;
      if (hf) hf.style.transform = `translateX(${(-stepT * 20 * unit).toFixed(1)}px)`;
      const hop = Math.abs(Math.sin(stepT * 2.2)) * -10 * unit;
      if (hero) hero.style.transform = `translate(${boilX.toFixed(1)}px, ${(hop + boilY).toFixed(1)}px) rotate(${(Math.sin(stepT * 2.2) * 3).toFixed(2)}deg)`;
      if (ghost) ghost.style.transform = `translate(${(-8 * unit).toFixed(1)}px, ${(6 * unit).toFixed(1)}px)`;
      if (stampEl) stampEl.textContent = `XSHEET F ${String(frameNo).padStart(3, '0')} / ${totalFrames} · 12fps TWOS`;
    } else {
      const circle = root.querySelector('#p2d-circle');
      const onion = root.querySelector('#p2d-onion');
      const underline = root.querySelector('#p2d-underline');
      if (circle) circle.style.transform = `translate(${boilX.toFixed(1)}px, ${(Math.sin(stepT * 2) * 6 * unit + boilY).toFixed(1)}px) rotate(${(Math.sin(boilTick * 1.4) * 1.6).toFixed(2)}deg)`;
      if (onion) onion.style.transform = `translate(${(-10 * unit).toFixed(1)}px, ${(6 * unit).toFixed(1)}px) rotate(-5deg)`;
      if (underline) underline.style.transform = `scaleX(${easeOutCubic((t - 0.25) / 0.5).toFixed(3)})`;
      if (stampEl) stampEl.textContent = `PENCIL2D · F ${String(frameNo).padStart(3, '0')} / ${totalFrames} · ${stepT.toFixed(2)}s`;
    }
  }

  return { render };
}
