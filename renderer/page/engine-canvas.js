// Canvas2D scene engine: one real procedural renderer with per-style draw modes.
import {
  mulberry, clamp, lerp, easeOut, easeInOut, easeBack, frac, rgba, mixHex, hexToRgb, linGrad, radial,
  drawHills, drawFigure2D, wrapText, starField, grain, vignette, smoothNoise,
} from './canvas-helpers.js';
import { drawMotif2D, drawBackdrop2D } from './motifs.js';

export function buildCanvas({ canvas, W, H, cfg }) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  const style = cfg.style || {};
  const pal = style.palette || {};
  const mode = style.mode || 'flat';
  const variant = style.variant || '';
  const scale = Math.min(W, H) / 1080;
  const U = Math.max(0.55, scale) * (W / H > 2 ? 0.8 : 1);
  const DUR = cfg.duration;
  const paletteDefault = {
    sky: ['#0b132b', '#1c2541', '#3a506b'], accent: '#f6c453', glow: '#3ba7ff', ink: '#ffffff', paper: '#fbfaf6',
  };
  const P = { ...paletteDefault, ...pal };
  const sky = P.sky || paletteDefault.sky;
  const cast = cfg.cast || [];
  const sci = cfg.scene || {};
  const title = sci.title || cfg.project?.title || 'Scene';
  const narration = String(sci.narration || '').trim();
  const subject = String(sci.subject || style.subject || 'spark').toLowerCase();
  // Theme-matched hero motif + backdrop (never a hard-coded lamp/palace).
  const motif = (c, x, y, s, opts = {}) => drawMotif2D(c, subject, x, y, s, opts);
  const backdrop = (c, x, y, s, fill, outline, glow, t, rng, ow) => drawBackdrop2D(c, subject, x, y, s, fill, outline, glow, t, rng, ow);
  const sceneIndex = cfg.sceneIndex ?? 0;
  const sceneCount = cfg.sceneCount ?? 1;
  const rngBase = mulberry((cfg.seed || 7) >>> 0);
  const seed = (cfg.seed || 7) >>> 0;
  const fontSerif = "Georgia, 'Times New Roman', serif";
  const fontSans = "'Segoe UI', Tahoma, Arial, sans-serif";
  const fontComic = "'Segoe Print', 'Comic Sans MS', 'Segoe UI', cursive";
  const fontImpact = "Impact, 'Arial Black', sans-serif";

  function font(px, family = fontSans, weight = '', style = '') {
    ctx.font = `${style} ${weight} ${Math.round(px)}px ${family}`.trim();
  }
  function groundY() { return H * 0.84; }
  function drawCast(gy, opts = {}) {
    if (!cast.length) return;
    const h = H * (W < H ? 0.3 : 0.27);
    const n = Math.min(cast.length, 3);
    for (let i = 0; i < n; i++) {
      const x = W * ((i + 1) / (n + 1)) * 0.72 + W * 0.14 * (i - (n - 1) / 2);
      drawFigure2D(ctx, x, gy, h * (W < H ? 0.9 : 1), cast[i], { t: opts.t || 0, phase: i * 1.6, outline: opts.outline || null, outlineW: (opts.outlineW || 4) * U });
    }
  }
  function headline(text, x, y, size, { fill = P.ink, stroke = null, align = 'left', family = fontSerif, weight = '700', spacing = 0, alpha = 1, style = '' } = {}) {
    ctx.save();
    font(size, family, weight, style);
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = alpha;
    if (stroke) {
      ctx.lineWidth = size * 0.16;
      ctx.strokeStyle = stroke;
      ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = fill;
    if (spacing) {
      let cx = x;
      const total = [...text].reduce((a, c) => a + ctx.measureText(c).width + spacing, 0) - spacing;
      if (align === 'center') cx = x - total / 2;
      if (align === 'right') cx = x - total;
      for (const ch of [...text]) {
        ctx.fillText(ch, cx, y);
        cx += ctx.measureText(ch).width + spacing;
      }
    } else ctx.fillText(text, x, y);
    ctx.restore();
  }
  function pill(x, y, w, h, r, fill, stroke = null, lw = 3) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  function glowBlob(x, y, r, color, a = 0.8) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, x, y, r, [[0, rgba(color, a)], [0.5, rgba(color, a * 0.35)], [1, rgba(color, 0)]]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function sunAt(x, y, r, color, glow) {
    if (glow) glowBlob(x, y, r * 3.2, color, 0.55);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const titleFade = (t) => easeOut(clamp((t - 0.15) / 0.7));
  const sceneLabel = `SCENE ${String(sceneIndex + 1).padStart(2, '0')} / ${String(sceneCount).padStart(2, '0')}`;
  const lumOf = (h) => { const c = hexToRgb(h); return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255; };
  function mixH(h1, h2, k) {
    const a = hexToRgb(h1), b = hexToRgb(h2);
    const ch = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return '#' + ch(lerp(a.r, b.r, k)) + ch(lerp(a.g, b.g, k)) + ch(lerp(a.b, b.b, k));
  }
  // Make a colour readable on a given background (lighten on dark, darken on light). Always returns hex.
  function vis(c, bg, minL = 0.55) {
    const l = lumOf(c), b = lumOf(bg);
    if (Math.abs(l - b) < 0.22) return b > 0.5 ? mixH(c, '#000000', 0.5) : mixH(c, '#ffffff', 0.42);
    if (b < 0.45 && l < minL) return mixH(c, '#ffffff', Math.min(0.62, (minL - l) * 1.5));
    if (b > 0.6 && l > 0.82) return mixH(c, '#000000', 0.35);
    return c;
  }
  function scanlines(alpha = 0.16, gap = 4) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    for (let y = 0; y < H; y += gap) ctx.fillRect(0, y, W, Math.max(1, gap * 0.35));
    ctx.restore();
  }
  function labelPill(text, x, y, { fill = P.accent, ink = '#101010', size = 20 } = {}) {
    font(size * U, fontSans, '800');
    const tw = ctx.measureText(String(text)).width;
    pill(x, y, tw + 28 * U, size * 1.75 * U, size * 0.5 * U, fill);
    headline(String(text), x + 14 * U, y + size * 1.24 * U, size * U, { fill: ink, family: fontSans, weight: '800' });
    return tw + 28 * U;
  }

  // ------------------------------------------------------------------ draw modes
  const draws = {};

  draws.flat = (t) => {
    const cartoon = mode === 'cartoon';
    const explainer = variant === 'explainer';
    const opentoonz = variant === 'opentoonz';
    const boil = opentoonz ? Math.floor(t * 6) * 1.7 : 0;
    ctx.save();
    ctx.translate(Math.sin(boil) * 1.5 * U, Math.cos(boil * 1.3) * 1.2 * U);
    ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [[0, sky[0]], [0.55, sky[1]], [1, sky[2]]]);
    ctx.fillRect(-10, -10, W + 20, H + 20);
    // sun / moon
    const sx = W * 0.78, sy = H * 0.24 + Math.sin(t * 0.3) * H * 0.01;
    sunAt(sx, sy, H * 0.085, cartoon ? P.accent : P.glow, true);
    // drifting clouds (deterministic per-seed positions)
    const cloudRng = mulberry(seed + 101);
    for (let i = 0; i < 4; i++) {
      const cx = frac((i * 0.29 + cloudRng() * 0.1) + t * 0.012) * (W + 400) - 200;
      const cy = H * (0.14 + i * 0.06);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, H * 0.11, H * 0.035, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + H * 0.08, cy - H * 0.02, H * 0.07, H * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const gy = groundY();
    const lineC = cartoon ? P.ink : null;
    drawHills(ctx, W, H, gy - H * 0.05, H * 0.08, mixHex(sky[2], P.accent, 0.18), 3, t, lineC, 5 * U, 0.005, 0.05);
    // palace
    backdrop(ctx, W * 0.7, gy - H * 0.04, Math.min(W, H) / 1500, mixHex(sky[2], '#06101f', 0.45), lineC, P.accent, t, mulberry(seed), 5 * U);
    drawHills(ctx, W, H, gy + H * 0.01, H * 0.045, mixHex(sky[2], '#000000', cartoon ? 0.25 : 0.4), 8, t, lineC, 5 * U, 0.007, 0.03);
    // lamp
    const lx = cast.length ? W * 0.22 : W * 0.42, ly = gy + H * 0.01 + Math.sin(t * 1.4) * H * 0.02;
    const ls = (Math.min(W, H) / 1080) * (cartoon ? 1.35 + Math.sin(t * 3) * 0.05 : 1.25);
    glowBlob(lx + 20 * ls, ly - 110 * ls, 210 * ls, P.glow, 0.42);
    motif(ctx, lx, ly, ls, { fill: P.accent, outline: cartoon ? P.ink : opentoonz ? '#3e2723' : null, t, glowColor: P.glow, outlineW: 6 * U });
    drawCast(gy + H * 0.015, { t, outline: cartoon ? P.ink : null, outlineW: 5 * U });
    // style extras
    if (cartoon) {
      for (let i = 0; i < 6; i++) {
        const sx2 = (frac(i * 0.173 + 0.1) * W), sy2 = H * (0.12 + 0.09 * (i % 3)), r = (14 + 6 * Math.sin(t * 4 + i)) * U;
        ctx.save();
        ctx.translate(sx2, sy2);
        ctx.rotate(t * 0.6 + i);
        ctx.fillStyle = P.glow;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2, rr = k % 2 ? r * 0.45 : r;
          ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 3 * U;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (explainer) {
      const words = title.split(/\s+/).slice(0, 3);
      words.forEach((w, i) => {
        const p = easeBack(clamp((t - 0.35 - i * 0.55) / 0.5));
        if (p <= 0) return;
        const cx = W * (0.16 + i * 0.2), cy = H * 0.2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(p, p);
        ctx.beginPath();
        ctx.arc(0, 0, 34 * U, 0, Math.PI * 2);
        ctx.fillStyle = P.accent;
        ctx.fill();
        headline(String(i + 1), 0, 12 * U, 38 * U, { fill: '#ffffff', align: 'center', family: fontSans, weight: '800' });
        font(22 * U, fontSans, '700');
        ctx.fillStyle = P.ink;
        ctx.textAlign = 'center';
        ctx.fillText(w, 0, 62 * U);
        ctx.restore();
      });
    }
    // title card
    const tp = titleFade(t);
    ctx.save();
    ctx.globalAlpha = tp;
    const cardX = W * 0.05, cardY = H * (W < H ? 0.13 : 0.1 + 0.06 * (1 - tp));
    const cardW = Math.min(W * 0.86, 760 * U);
    pill(cardX, cardY, cardW, 108 * U, 22 * U, explainer ? '#ffffff' : rgba('#000000', 0.42), cartoon ? P.ink : null, 5 * U);
    headline(title.slice(0, 46), cardX + 26 * U, cardY + 52 * U, 38 * U, { fill: explainer ? P.ink : '#ffffff', family: fontSans, weight: '800' });
    headline(sceneLabel + (narration ? '  ·  ' + narration.split(/\s+/).slice(0, 5).join(' ') + '…' : ''), cardX + 26 * U, cardY + 86 * U, 22 * U, {
      fill: explainer ? P.accent : rgba(P.accent, 0.95), family: fontSans, weight: '600',
    });
    ctx.restore();
    ctx.restore();
    if (opentoonz) grain(ctx, W, H, Math.floor(t * 8) + seed, 0.03, 500);
  };

  draws.whiteboard = (t) => {
    ctx.fillStyle = P.paper;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let x = 40 * U; x < W; x += 46 * U) for (let y = 40 * U; y < H; y += 46 * U) { ctx.beginPath(); ctx.arc(x, y, 1.6 * U, 0, Math.PI * 2); ctx.fill(); }
    const p = easeInOut(clamp(t / (DUR * 0.55)));
    const gy = H * 0.8;
    const wob = Math.sin(t * 9) * 0.8 * U;
    // hills drawn as ink line with progress
    ctx.save();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 5 * U;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const maxX = W * (0.06 + 0.88 * Math.min(1, p * 1.4));
    for (let x = W * 0.06; x <= maxX; x += 8) {
      const y = gy + Math.sin(x * 0.006 + 2) * H * 0.045 + Math.sin(x * 0.013) * H * 0.02 + wob;
      x === W * 0.06 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    // sun
    ctx.beginPath();
    ctx.arc(W * 0.8, H * 0.2, H * 0.07, 0, Math.PI * 2 * clamp(p * 2));
    ctx.stroke();
    ctx.restore();
    // themed motif drawn in sync
    motif(ctx, W * (cast.length ? 0.3 : 0.5), gy - H * 0.02, (Math.min(W, H) / 1080) * 1.5, {
      fill: P.paper, outline: P.ink, t, drawProgress: clamp(p * 1.15), glowColor: P.glow, outlineW: 6 * U,
    });
    drawCast(gy + H * 0.02, { t, outline: P.ink, outlineW: 5 * U });
    // title handwritten
    ctx.save();
    ctx.strokeStyle = P.accent;
    ctx.lineWidth = 5 * U;
    const tw = Math.min(W * 0.7, 620 * U);
    ctx.beginPath();
    for (let x = 0; x <= tw * easeOut(clamp(t / 1.2)); x += 6) {
      const y = H * 0.2 + Math.sin(x * 0.045) * 6 * U;
      x === 0 ? ctx.moveTo(W * 0.07, y) : ctx.lineTo(W * 0.07 + x, y);
    }
    ctx.stroke();
    ctx.restore();
    headline(title.slice(0, 38), W * 0.07, H * 0.17, 54 * U, { fill: P.ink, family: fontComic, weight: '700' });
    // written narration progressive
    const shown = narration.slice(0, Math.floor(narration.length * clamp(t / (DUR * 0.85))));
    if (shown) {
      font(30 * U, fontComic, '600');
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'left';
      wrapText(ctx, shown + (t * 2.5 % 1 > 0.5 && shown.length < narration.length ? '▍' : ''), W * 0.07, H * 0.27, W * 0.72, 40 * U, 3);
    }
    headline(sceneLabel, W * 0.93, H * 0.94, 20 * U, { fill: rgba(P.ink, 0.55), align: 'right', family: fontSans, weight: '600' });
  };

  draws.anime = (t) => {
    ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [[0, sky[0]], [0.45, sky[1]], [0.78, sky[2]], [1, P.accent]]);
    ctx.fillRect(0, 0, W, H);
    starField(ctx, W, H * 0.55, 90, seed, t, '#ffffff');
    const sx = W * 0.62, sy = H * 0.6, sr = H * 0.13;
    sunAt(sx, sy, sr, '#ffd166', '#ffb347');
    // speed lines
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = 0.22 + 0.08 * Math.sin(t * 2);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + t * 0.05;
      ctx.fillStyle = i % 2 ? '#ffffff' : '#ffe3a3';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * sr * 1.4, Math.sin(a) * sr * 1.4);
      ctx.lineTo(Math.cos(a + 0.02) * W, Math.sin(a + 0.02) * W);
      ctx.lineTo(Math.cos(a - 0.02) * W, Math.sin(a - 0.02) * W);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // clouds
    for (let i = 0; i < 4; i++) {
      const cx = frac(i * 0.31 + t * 0.008) * (W + 500) - 250;
      const cy = H * (0.5 + i * 0.06);
      ctx.fillStyle = 'rgba(255,220,190,0.5)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 260 * U, 22 * U, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const gy = H * 0.82;
    drawHills(ctx, W, H, gy, H * 0.11, mixHex(sky[0], '#ff8a5b', 0.25), 4, t, null, 0, 0.004, 0);
    drawHills(ctx, W, H, gy + H * 0.05, H * 0.08, '#1a1035', 9, t, null, 0, 0.006, 0);
    // silhouette hero
    ctx.save();
    ctx.fillStyle = '#140b28';
    const fx = W * 0.3, fh = H * 0.34;
    ctx.beginPath();
    ctx.arc(fx, gy - fh * 0.82, fh * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - fh * 0.13, gy - fh * 0.2);
    ctx.quadraticCurveTo(fx - fh * 0.1, gy - fh * 0.65, fx, gy - fh * 0.72);
    ctx.quadraticCurveTo(fx + fh * 0.12, gy - fh * 0.6, fx + fh * 0.16 + Math.sin(t * 1.2) * fh * 0.02, gy - fh * 0.18);
    ctx.lineTo(fx + fh * 0.2, gy);
    ctx.lineTo(fx - fh * 0.16, gy);
    ctx.closePath();
    ctx.fill();
    // flowing hair
    ctx.beginPath();
    ctx.moveTo(fx, gy - fh * 0.9);
    ctx.quadraticCurveTo(fx - fh * 0.22 - Math.sin(t * 1.6) * fh * 0.04, gy - fh * 0.72, fx - fh * 0.16, gy - fh * 0.5);
    ctx.quadraticCurveTo(fx - fh * 0.04, gy - fh * 0.68, fx + fh * 0.04, gy - fh * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    drawCast(gy + H * 0.01, { t, outline: '#140b28', outlineW: 4 * U });
    // lamp glow foreground right
    motif(ctx, W * 0.82, gy + H * 0.02, Math.min(W, H) / 1500 * 1.1, { fill: '#ffd166', outline: '#140b28', outlineW: 5 * U, t, glowColor: '#ff8a5b' });
    // petals
    for (let i = 0; i < 14; i++) {
      const x = frac(i * 0.137 + t * 0.05 * (0.5 + (i % 3) * 0.2)) * W;
      const y = frac(i * 0.231 + t * 0.035) * H;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t + i);
      ctx.fillStyle = 'rgba(255,180,200,0.75)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5 * U, 2.5 * U, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const a = titleFade(t);
    ctx.save();
    ctx.globalAlpha = a;
    headline(title.slice(0, 34), W * 0.06, H * 0.16, 56 * U, { fill: '#fff5f7', stroke: '#2b1055', family: fontSerif, weight: '700' });
    headline(sceneLabel, W * 0.06, H * 0.2, 22 * U, { fill: '#ffd166', family: fontSans, weight: '600', spacing: 2 * U });
    ctx.restore();
    vignette(ctx, W, H, 0.35);
  };

  draws.paper = (t) => {
    ctx.fillStyle = sky[0];
    ctx.fillRect(0, 0, W, H);
    const paperRng = mulberry(seed + 202);
    for (let i = 0; i < 350; i++) {
      const x = paperRng() * W, y = paperRng() * H;
      ctx.fillStyle = `rgba(120,90,60,${0.03 + paperRng() * 0.05})`;
      ctx.fillRect(x, y, 2, 2);
    }
    const shadow = (blur, dy) => { ctx.shadowColor = 'rgba(40,25,10,0.4)'; ctx.shadowBlur = blur; ctx.shadowOffsetY = dy; };
    const noShadow = () => { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; };
    ctx.save(); shadow(18 * U, 8 * U);
    sunAt(W * 0.78, H * 0.24, H * 0.09, mixHex(P.accent, '#ffffff', 0.35), null);
    ctx.restore(); noShadow();
    const gy = H * 0.85;
    const layers = [
      [gy - H * 0.12, H * 0.1, mixHex(sky[1], P.accent, 0.2), 2, 0.015],
      [gy - H * 0.04, H * 0.1, mixHex(sky[2], P.accent, 0.12), 6, 0.025],
      [gy + H * 0.04, H * 0.08, mixHex(P.ink, P.accent, 0.3), 11, 0.04],
    ];
    for (const [by, amp, col, sd, sway] of layers) {
      ctx.save();
      shadow(14 * U, 7 * U);
      ctx.translate(Math.sin(t * sway + sd) * 8 * U, 0);
      // paper edge light
      drawHills(ctx, W, H, by, amp, col, sd, 0, null, 0, 0.004);
      ctx.restore();
    }
    ctx.save(); shadow(16 * U, 8 * U);
    backdrop(ctx, W * 0.72, gy - H * 0.1, Math.min(W, H) / 1700, mixHex(P.ink, P.accent, 0.25), null, P.glow, t, mulberry(seed));
    ctx.restore();
    const ly = H * 0.68 + Math.sin(t * 1.1) * H * 0.015;
    ctx.save(); shadow(20 * U, 10 * U);
    motif(ctx, W * 0.34, ly, Math.min(W, H) / 1500 * 1.45, { fill: P.accent, t, glowColor: P.glow, outline: mixHex(P.ink, '#000000', 0.3), outlineW: 4 * U });
    ctx.restore();
    drawCast(gy + H * 0.03, { t, outline: mixHex(P.ink, '#000000', 0.2), outlineW: 4 * U });
    // ribbon title
    const tp = titleFade(t);
    ctx.save();
    ctx.globalAlpha = tp;
    ctx.translate(0, (1 - tp) * -20 * U);
    shadow(14 * U, 6 * U);
    const bw = Math.min(W * 0.8, 700 * U);
    pill(W * 0.06, H * 0.07, bw, 92 * U, 6 * U, P.accent);
    noShadow();
    headline(title.slice(0, 40), W * 0.06 + bw / 2, H * 0.07 + 60 * U, 40 * U, { fill: '#fff8ee', align: 'center', family: fontSerif, weight: '700' });
    ctx.restore();
    vignette(ctx, W, H, 0.25);
  };

  draws.sketch = (t) => {
    ctx.fillStyle = sky[0];
    ctx.fillRect(0, 0, W, H);
    const r = mulberry(seed + 99);
    for (let i = 0; i < 500; i++) { ctx.fillStyle = `rgba(80,70,50,${0.03 + r() * 0.06})`; ctx.fillRect(r() * W, r() * H, 1.8, 1.8); }
    const wob = Math.floor(t * 8) * 0.6;
    const gy = H * 0.82;
    ctx.save();
    ctx.strokeStyle = rgba(P.ink, 0.75);
    ctx.lineWidth = 3 * U;
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 6) {
        const y = gy - H * 0.09 * (0.5 + 0.5 * Math.sin(x * 0.004 + pass)) + Math.sin(x * 0.017 + pass * 3) * 3 * U + (pass - 1) * 4 * U + wob * (pass - 1);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    // shading hatch on ground
    ctx.save();
    ctx.strokeStyle = rgba(P.ink, 0.25);
    ctx.lineWidth = 2 * U;
    for (let x = 0; x < W; x += 14 * U) {
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x + 40 * U, gy + 20 * U);
      ctx.stroke();
    }
    ctx.restore();
    backdrop(ctx, W * 0.74, gy - H * 0.05, Math.min(W, H) / 1700, sky[0], rgba(P.ink, 0.85), null, t, mulberry(seed), 3 * U);
    motif(ctx, W * (cast.length ? 0.3 : 0.45), gy + H * 0.01, Math.min(W, H) / 1080 * 1.35, { fill: sky[1], outline: P.ink, t, outlineW: 5 * U, glowColor: P.glow });
    drawCast(gy + H * 0.02, { t, outline: P.ink, outlineW: 4 * U });
    const tp = titleFade(t);
    headline(title.slice(0, 36), W * 0.06, H * 0.15, 52 * U, { fill: P.ink, family: fontSerif, weight: '700', style: 'italic', alpha: tp });
    ctx.save();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 3 * U;
    ctx.beginPath();
    const uw = Math.min(W * 0.55, 520 * U) * easeOut(clamp(t / 1.4));
    for (let x = 0; x <= uw; x += 5) x ? ctx.lineTo(W * 0.06 + x, H * 0.175 + Math.sin(x * 0.07) * 2.5 * U) : ctx.moveTo(W * 0.06, H * 0.175 + Math.sin(x * 0.07) * 2.5 * U);
    ctx.stroke();
    ctx.restore();
    headline(sceneLabel, W * 0.06, H * 0.215, 20 * U, { fill: rgba(P.ink, 0.7), family: fontSans, weight: '600', spacing: 2 * U });
    grain(ctx, W, H, Math.floor(t * 8) + seed, 0.04, 700);
    vignette(ctx, W, H, 0.2);
  };

  draws.comic = (t) => {
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(0, 0, W, H);
    // rotating burst
    const cx = W * 0.55, cy = H * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.08);
    const n = 22;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? '#ff9f1c' : '#ffd60a';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const a1 = (i / n) * Math.PI * 2, a2 = ((i + 0.5) / n) * Math.PI * 2;
      ctx.lineTo(Math.cos(a1) * W, Math.sin(a1) * W);
      ctx.lineTo(Math.cos(a2) * W, Math.sin(a2) * W);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // halftone corner
    ctx.save();
    ctx.fillStyle = 'rgba(230,57,70,0.55)';
    const hs = 12 * U;
    for (let y = 0; y < H * 0.5; y += hs) {
      for (let x = 0; x < W * 0.42; x += hs) {
        const d = Math.hypot(x, y) / (W * 0.42);
        if (d < 0.95) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, (1 - d) * hs * 0.42), 0, Math.PI * 2); ctx.fill(); }
      }
    }
    ctx.restore();
    // action star behind lamp
    const lx = W * 0.56, ly = H * 0.7 + Math.sin(t * 1.5) * 8 * U;
    ctx.save();
    ctx.translate(lx, ly - H * 0.15);
    ctx.rotate(Math.sin(t * 0.8) * 0.08);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 8 * U;
    ctx.beginPath();
    const R = H * 0.28;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, rr = k % 2 ? R * 0.62 + Math.sin(t * 3 + k) * 6 * U : R;
      ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr * 0.85);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    backdrop(ctx, W * 0.78, H * 0.82, Math.min(W, H) / 1900, '#3a86ff', '#0a0a0a', '#ffd60a', t, mulberry(seed), 6 * U);
    motif(ctx, lx, ly, Math.min(W, H) / 1080 * 1.55, { fill: '#ffbe0b', outline: '#0a0a0a', t, outlineW: 8 * U, glowColor: '#3a86ff' });
    drawCast(H * 0.86, { t, outline: '#0a0a0a', outlineW: 6 * U });
    // caption boxes
    const tp = titleFade(t);
    ctx.save();
    ctx.globalAlpha = tp;
    ctx.translate((1 - tp) * -60 * U, 0);
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(W * 0.05, H * 0.07, Math.min(W * 0.62, 640 * U), 108 * U);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(W * 0.05 + 6 * U, H * 0.07 + 6 * U, Math.min(W * 0.62, 640 * U) - 12 * U, 108 * U - 12 * U);
    headline(title.slice(0, 30).toUpperCase(), W * 0.05 + 24 * U, H * 0.07 + 68 * U, 42 * U, { fill: '#0a0a0a', family: fontImpact, weight: '400' });
    ctx.restore();
    if (narration) {
      const boxW = Math.min(W * 0.5, 560 * U);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 6 * U;
      ctx.beginPath();
      ctx.roundRect(W * 0.05, H * 0.19, boxW, 96 * U, 8 * U);
      ctx.fill();
      ctx.stroke();
      font(26 * U, fontComic, '700');
      ctx.fillStyle = '#0a0a0a';
      ctx.textAlign = 'left';
      wrapText(ctx, narration.split(/\s+/).slice(0, 16).join(' ') + '…', W * 0.05 + 18 * U, H * 0.19 + 38 * U, boxW - 36 * U, 32 * U, 2);
    }
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 16 * U;
    ctx.strokeRect(8 * U + 4, 8 * U + 4, W - 16 * U - 8, H - 16 * U - 8);
  };

  draws.motion = (t) => {
    if (variant === 'infographic') return drawInfographic(t);
    if (variant === 'hyperframes') return drawHyperframes(t);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, sky[0]);
    g.addColorStop(0.5, sky[1]);
    g.addColorStop(1, sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // moving blobs
    for (let i = 0; i < 3; i++) {
      const bx = W * (0.2 + 0.3 * i) + Math.sin(t * 0.5 + i * 2) * W * 0.12;
      const by = H * (0.3 + 0.25 * i) + Math.cos(t * 0.4 + i) * H * 0.14;
      glowBlob(bx, by, Math.max(W, H) * 0.32, i === 1 ? P.accent : P.glow, 0.28);
    }
    // grid lines
    ctx.strokeStyle = rgba(P.ink, 0.06);
    ctx.lineWidth = 1.5;
    const gs = 90 * U;
    const off = (t * 22 * U) % gs;
    for (let x = -gs + off; x < W + gs; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H + gs; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // diagonal stripes sliding
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = P.accent;
    for (let i = 0; i < 8; i++) {
      const x = ((i * 320 * U + t * 90 * U) % (W + 600 * U)) - 300 * U;
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + 80 * U, 0); ctx.lineTo(x - 220 * U, H); ctx.lineTo(x - 300 * U, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // geometric shapes
    const shapes = [['ring', W * 0.82, H * 0.26, 150 * U], ['tri', W * 0.14, H * 0.72, 110 * U], ['sq', W * 0.88, H * 0.74, 100 * U]];
    for (const [kind, x, y, s] of shapes) {
      ctx.save();
      ctx.translate(x + Math.sin(t * 0.7 + x) * 14 * U, y + Math.cos(t * 0.6 + y) * 14 * U);
      ctx.rotate(t * 0.35 + x);
      if (kind === 'ring') {
        ctx.strokeStyle = rgba(P.accent, 0.8); ctx.lineWidth = 10 * U;
        ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = rgba(P.glow, 0.5); ctx.lineWidth = 4 * U;
        ctx.beginPath(); ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2); ctx.stroke();
      } else if (kind === 'tri') {
        ctx.fillStyle = rgba(P.glow, 0.75);
        ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.86, s * 0.6); ctx.lineTo(-s * 0.86, s * 0.6); ctx.closePath(); ctx.fill();
      } else {
        ctx.strokeStyle = rgba(P.accent, 0.7); ctx.lineWidth = 8 * U;
        ctx.strokeRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2);
      }
      ctx.restore();
    }
    // kinetic title, per word slide
    const words = title.split(/\s+/).slice(0, 8);
    let tx = W * 0.08;
    const baseY = H * (W < H ? 0.42 : 0.48);
    ctx.textAlign = 'left';
    words.forEach((w, i) => {
      const p = easeOut(clamp((t - 0.1 - i * 0.09) / 0.55));
      font(Math.min(W * 0.095, 96 * U), fontSans, '800');
      const ww = ctx.measureText(w).width;
      ctx.save();
      ctx.globalAlpha = p;
      ctx.fillStyle = i % 3 === 1 ? P.accent : P.ink;
      ctx.fillText(w, tx - (1 - p) * 80 * U, baseY);
      ctx.restore();
      tx += ww + 24 * U;
    });
    // phrase
    const phrase = (narration || sci.visualPrompt || '').split(/\s+/).slice(0, 10).join(' ');
    if (phrase) {
      const pp = easeOut(clamp((t - 0.45) / 0.6));
      ctx.save();
      ctx.globalAlpha = pp * 0.85;
      font(30 * U, fontSans, '500');
      ctx.fillStyle = P.ink;
      ctx.fillText(phrase + (phrase.split(' ').length >= 10 ? '…' : ''), W * 0.08 + (1 - pp) * 50 * U, baseY + 72 * U);
      ctx.restore();
    }
    // accent line + progress
    const lp = easeOut(clamp((t - 0.3) / 0.7));
    ctx.fillStyle = P.accent;
    ctx.fillRect(W * 0.08, baseY + 104 * U, Math.min(W * 0.4, 420 * U) * lp, 7 * U);
    ctx.fillStyle = rgba(P.glow, 0.9);
    ctx.fillRect(W * 0.08, H - 46 * U, (W * 0.84) * clamp(t / DUR), 6 * U);
    headline(sceneLabel, W * 0.92, H - 62 * U, 22 * U, { fill: rgba(P.ink, 0.75), align: 'right', family: fontSans, weight: '700', spacing: 2 * U });
  };

  function drawInfographic(t) {
    ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [[0, sky[0]], [1, sky[2]]]);
    ctx.fillRect(0, 0, W, H);
    const tp = titleFade(t);
    pill(W * 0.05, H * 0.06, 8 * U, 74 * U, 4 * U, P.accent);
    headline(title.slice(0, 44), W * 0.05 + 26 * U, H * 0.06 + 44 * U, 44 * U, { fill: P.ink, family: fontSans, weight: '800', alpha: tp });
    headline(sceneLabel + ' · INFOGRAPHIC', W * 0.05 + 26 * U, H * 0.06 + 76 * U, 20 * U, { fill: P.accent, family: fontSans, weight: '700', spacing: 2 * U, alpha: tp });
    // real data from narration: words per sentence
    const sentences = (narration.match(/[^.!?]+[.!?]*/g) || [title]).map((s) => s.trim()).filter(Boolean).slice(0, 6);
    const counts = sentences.map((s) => s.split(/\s+/).filter(Boolean).length);
    const maxC = Math.max(3, ...counts);
    const chartX = W * 0.08, chartY = H * 0.78, chartW = W * 0.54, chartH = H * 0.44;
    ctx.strokeStyle = rgba(P.ink, 0.15);
    ctx.lineWidth = 2 * U;
    ctx.beginPath(); ctx.moveTo(chartX, chartY - chartH); ctx.lineTo(chartX, chartY); ctx.lineTo(chartX + chartW, chartY); ctx.stroke();
    const n = counts.length || 1;
    const bw = (chartW / n) * 0.6;
    counts.forEach((c, i) => {
      const p = easeOut(clamp((t - 0.2 - i * 0.14) / 0.7));
      const bh = (c / maxC) * chartH * p;
      const x = chartX + (i + 0.2) * (chartW / n);
      ctx.fillStyle = i % 2 ? P.glow : P.accent;
      ctx.beginPath();
      ctx.roundRect(x, chartY - bh, bw, bh, 8 * U);
      ctx.fill();
      if (p > 0.5) headline(String(c), x + bw / 2, chartY - bh - 10 * U, 24 * U, { fill: P.ink, align: 'center', family: fontSans, weight: '800', alpha: (p - 0.5) * 2 });
    });
    // donut progress
    const cx = W * 0.8, cy = H * 0.56, rr = Math.min(W, H) * 0.13;
    ctx.save();
    ctx.lineWidth = 26 * U;
    ctx.strokeStyle = rgba(P.ink, 0.1);
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = P.accent;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(t / DUR)); ctx.stroke();
    ctx.restore();
    headline(`${Math.round(clamp(t / DUR) * 100)}%`, cx, cy + 14 * U, 46 * U, { fill: P.ink, align: 'center', family: fontSans, weight: '800' });
    headline('scene progress', cx, cy + rr + 46 * U, 20 * U, { fill: rgba(P.ink, 0.65), align: 'center', family: fontSans, weight: '600' });
    // stat cards
    const totalWords = narration.split(/\s+/).filter(Boolean).length;
    const stats = [[String(totalWords), 'words spoken'], [String(sentences.length), 'sentences'], [`${Math.round(DUR)}s`, 'scene length']];
    stats.forEach(([v, l], i) => {
      const p = easeOut(clamp((t - 0.3 - i * 0.12) / 0.5));
      const x = W * 0.08 + i * (W * 0.2), y = H * 0.86;
      ctx.save();
      ctx.globalAlpha = p;
      pill(x, y, W * 0.17, 86 * U, 16 * U, '#ffffff', rgba(P.ink, 0.08), 2 * U);
      headline(v, x + 18 * U, y + 40 * U, 32 * U, { fill: P.accent, family: fontSans, weight: '800' });
      headline(l, x + 18 * U, y + 68 * U, 18 * U, { fill: rgba(P.ink, 0.65), family: fontSans, weight: '600' });
      ctx.restore();
    });
  }

  function drawHyperframes(t) {
    ctx.fillStyle = sky[0];
    ctx.fillRect(0, 0, W, H);
    glowBlob(W * 0.7, H * 0.35, Math.max(W, H) * 0.4, P.glow, 0.18);
    glowBlob(W * 0.25, H * 0.75, Math.max(W, H) * 0.35, P.accent, 0.16);
    // perspective floor grid
    const horizon = H * 0.62;
    ctx.save();
    ctx.strokeStyle = rgba(P.accent, 0.45);
    ctx.lineWidth = 2 * U;
    for (let i = 0; i <= 12; i++) {
      const fx = W * (i / 12);
      ctx.beginPath(); ctx.moveTo(W / 2, horizon); ctx.lineTo(fx, H); ctx.stroke();
    }
    for (let j = 0; j < 9; j++) {
      const k = frac(j / 9 + t * 0.08);
      const y = horizon + (H - horizon) * k * k;
      ctx.globalAlpha = 0.25 + k * 0.65;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();
    // frame guides
    ctx.strokeStyle = rgba(P.ink, 0.22);
    ctx.lineWidth = 2 * U;
    const m = 46 * U;
    for (const [x, y, dx, dy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x + dx * 34 * U, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * 34 * U); ctx.stroke();
    }
    // kinetic word stack
    const words = title.split(/\s+/).filter(Boolean).slice(0, 6);
    let y = H * (W < H ? 0.24 : 0.2);
    ctx.textAlign = 'left';
    words.forEach((w, i) => {
      const p = easeOut(clamp((t - 0.12 - i * 0.1) / 0.5));
      const hot = (Math.floor(t * 0.9 + i) % 3) === 0;
      ctx.save();
      ctx.globalAlpha = p;
      font(Math.min(W * 0.085, 88 * U), fontSans, '900');
      ctx.fillStyle = hot ? P.accent : P.ink;
      ctx.fillText(w.toUpperCase(), W * 0.09 + (1 - p) * -70 * U, y);
      if (hot) {
        ctx.fillStyle = rgba(P.glow, 0.6);
        ctx.fillRect(W * 0.09 + ctx.measureText(w.toUpperCase()).width + 18 * U, y - 54 * U, 12 * U, 12 * U);
      }
      ctx.restore();
      y += Math.min(W * 0.095, 98 * U);
    });
    const phrase = narration.split(/\s+/).slice(0, 12).join(' ');
    if (phrase) {
      const pp = easeOut(clamp((t - 0.5) / 0.6));
      ctx.save();
      ctx.globalAlpha = pp;
      font(26 * U, fontSans, '600');
      ctx.fillStyle = rgba(P.ink, 0.86);
      ctx.textAlign = 'left';
      wrapText(ctx, phrase + (narration.split(/\s+/).length > 12 ? '…' : ''), W * 0.09, y + 14 * U, W * 0.65, 36 * U, 2);
      ctx.restore();
    }
    // timecode
    const ss = Math.floor(t), ff = Math.floor((t % 1) * 24);
    headline(`TC 00:00:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`, W * 0.91, m + 26 * U, 22 * U, { fill: P.accent, align: 'right', family: "'Consolas', monospace", weight: '700', spacing: 1.5 * U });
    headline(sceneLabel, W * 0.09, m + 26 * U, 22 * U, { fill: rgba(P.ink, 0.8), family: "'Consolas', monospace", weight: '700', spacing: 2 * U });
    // scanline
    const scanY = frac(t * 0.12) * H;
    ctx.fillStyle = rgba(P.glow, 0.12);
    ctx.fillRect(0, scanY, W, 3 * U);
    ctx.fillStyle = `rgba(255,255,255,${0.03 + 0.02 * Math.sin(t * 40)})`;
    ctx.fillRect(0, 0, W, H);
    headline('00', W * 0.91, H - m - 10 * U, 120 * U, { fill: rgba(P.accent, 0.14), align: 'right', family: fontSans, weight: '900' });
  }

  draws.cinematic = (t) => {
    const push = 1 + 0.06 * (t / DUR);
    const bar = H * 0.115;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(push, push);
    ctx.translate(-W / 2, -H / 2);
    ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [[0, sky[0]], [0.5, sky[1]], [0.82, mixHex(sky[2], P.accent, 0.45)], [1, mixHex(sky[2], '#000000', 0.5)]]);
    ctx.fillRect(-50, -50, W + 100, H + 100);
    starField(ctx, W, H * 0.45, 70, seed, t, '#ffffff');
    const sx = W * 0.72, sy = H * 0.56;
    sunAt(sx, sy, H * 0.09, '#ffe0a3', P.accent);
    // haze bands
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = rgba(P.accent, 0.06 + i * 0.015);
      ctx.fillRect(0, H * (0.5 + i * 0.06) + Math.sin(t * 0.3 + i) * 6, W, H * 0.018);
    }
    const gy = H * 0.83;
    backdrop(ctx, W * 0.68, gy, Math.min(W, H) / 1500, '#050b18', null, '#ffb347', t, mulberry(seed));
    drawHills(ctx, W, H, gy + 10, H * 0.04, '#03060f', 5, 0, null, 0, 0.005);
    const lx = W * (cast.length ? 0.28 : 0.42), ly = gy + Math.sin(t * 1.1) * 8 * U;
    glowBlob(lx + 30 * U, ly - 120 * U, 240 * U, P.accent, 0.35);
    motif(ctx, lx, ly, Math.min(W, H) / 1080 * 1.3, { fill: '#e9a93a', t, glowColor: P.accent, outline: '#1a0f00', outlineW: 3 * U });
    drawCast(gy + H * 0.01, { t, outline: null, dark: true });
    ctx.restore();
    // letterbox
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, bar);
    ctx.fillRect(0, H - bar, W, bar);
    // title
    const a = titleFade(t);
    ctx.save();
    ctx.globalAlpha = a;
    headline(title.slice(0, 38).toUpperCase(), W * 0.07, bar + 78 * U, 44 * U, { fill: '#fff7e8', family: fontSerif, weight: '700', spacing: 5 * U });
    ctx.fillStyle = rgba(P.accent, 0.95);
    ctx.fillRect(W * 0.07, bar + 96 * U, 220 * U * a, 4 * U);
    headline(sceneLabel, W * 0.07, bar + 128 * U, 20 * U, { fill: rgba('#fff7e8', 0.7), family: fontSans, weight: '600', spacing: 3 * U });
    ctx.restore();
    grain(ctx, W, H, Math.floor(t * 12) + seed, 0.07, 1100);
    vignette(ctx, W, H, 0.5);
  };

  draws.doc = (t) => {
    const drift = smoothNoise(t * 0.6, seed) - 0.5;
    ctx.save();
    ctx.translate(drift * 14 * U, Math.sin(t * 0.5) * 6 * U);
    ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [[0, sky[0]], [0.55, sky[1]], [1, sky[2]]]);
    ctx.fillRect(-30, -30, W + 60, H + 60);
    sunAt(W * 0.24, H * 0.28, H * 0.06, 'rgba(255,255,255,0.85)', P.accent);
    drawHills(ctx, W, H, H * 0.72, H * 0.1, mixHex(sky[2], '#2c3e50', 0.35), 2, t, null, 0, 0.003, 0.02);
    backdrop(ctx, W * 0.7, H * 0.8, Math.min(W, H) / 1700, mixHex(sky[2], '#1b2631', 0.55), null, P.accent, t, mulberry(seed));
    drawHills(ctx, W, H, H * 0.86, H * 0.05, mixHex(sky[2], '#101820', 0.6), 7, t, null, 0, 0.005);
    drawCast(H * 0.88, { t, outline: null });
    const ly = H * 0.8 + Math.sin(t * 1.2) * 6 * U;
    motif(ctx, W * (cast.length ? 0.3 : 0.82), ly, Math.min(W, H) / 1600 * 1.2, { fill: P.accent, t, glowColor: P.accent, outline: '#1b2631', outlineW: 4 * U });
    ctx.restore();
    // lower third
    const tp = easeOut(clamp((t - 0.2) / 0.6));
    ctx.save();
    ctx.translate((1 - tp) * -W * 0.5, 0);
    const x = W * 0.06, y = H * 0.74, bw = Math.min(W * 0.78, 820 * U);
    ctx.fillStyle = 'rgba(12,22,32,0.78)';
    ctx.fillRect(x, y, bw, 118 * U);
    ctx.fillStyle = P.accent;
    ctx.fillRect(x, y, 10 * U, 118 * U);
    headline(title.slice(0, 44), x + 30 * U, y + 52 * U, 36 * U, { fill: '#ffffff', family: fontSerif, weight: '700' });
    headline((narration || sci.visualPrompt || '').split(/\s+/).slice(0, 12).join(' ') + (narration ? '…' : ''), x + 30 * U, y + 90 * U, 24 * U, { fill: '#e6f0f7', family: fontSans, weight: '400' });
    ctx.restore();
    headline(sceneLabel, W * 0.94, H * 0.08, 21 * U, { fill: 'rgba(255,255,255,0.85)', align: 'right', family: fontSans, weight: '700', spacing: 2 * U });
    ctx.fillStyle = 'rgba(40,55,70,0.12)';
    ctx.fillRect(0, 0, W, H);
    grain(ctx, W, H, Math.floor(t * 10) + seed, 0.045, 700);
    vignette(ctx, W, H, 0.32);
  };

  // ---- lemo-inspired extra modes (data-driven from the 99-style library) -------
  draws.type = (t) => {
    const BG = sky[0];
    const A = vis(P.accent, BG);
    const G = vis(P.glow, BG);
    const INK = vis(P.ink, BG, 0.8);
    const words = (title || 'TITLE').split(/\s+/).filter(Boolean);
    const phrase = (narration || sci.visualPrompt || title || '').trim();
    ctx.fillStyle = linGrad(ctx, 0, 0, W, H, [[0, sky[0]], [0.6, sky[1]], [1, mixHex(sky[2], sky[0], 0.4)]]);
    ctx.fillRect(0, 0, W, H);
    glowBlob(W * 0.76, H * 0.24, Math.max(W, H) * 0.42, A, 0.14);
    glowBlob(W * 0.2, H * 0.8, Math.max(W, H) * 0.36, G, 0.12);
    const tp = titleFade(t);

    if (variant === 'countdown') {
      const rr = Math.min(W, H) * 0.25, cx = W / 2, cy = H * 0.43;
      const span = Math.min(DUR, 10);
      const p = clamp(t / span);
      ctx.save();
      ctx.lineWidth = rr * 0.09;
      ctx.strokeStyle = rgba(INK, 0.12);
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = A; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); ctx.stroke();
      ctx.restore();
      const n = Math.max(1, Math.ceil((1 - p) * 10));
      const pulse = 1 + 0.05 * Math.abs(Math.sin(t * Math.PI));
      ctx.save(); ctx.translate(cx, cy); ctx.scale(pulse, pulse);
      headline(String(n).padStart(2, '0'), 0, rr * 0.34, rr * 1.05, { fill: INK, align: 'center', family: fontImpact, weight: '400' });
      ctx.restore();
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i < n ? rgba(A, 0.9) : rgba(INK, 0.16);
        ctx.beginPath(); ctx.arc(cx + (i - 4.5) * rr * 0.18, cy + rr * 1.5, rr * 0.04, 0, Math.PI * 2); ctx.fill();
      }
      headline(title.slice(0, 44), W * 0.5, H * 0.14, 42 * U, { fill: INK, align: 'center', family: fontSans, weight: '800', alpha: tp });
      headline(sceneLabel, W * 0.5, H * 0.88, 22 * U, { fill: A, align: 'center', family: fontSans, weight: '700', spacing: 4 * U, alpha: tp });
      return;
    }

    if (variant === 'caption') {
      // sound-off news caption card: word-by-word highlighted karaoke caption
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(0, 0, W, H);
      const barW = Math.min(W * 0.88, 760 * U);
      const bx = (W - barW) / 2;
      labelPill('● LIVE', W * 0.06, H * 0.06, { fill: A, ink: '#140d00', size: 20 });
      headline(sceneLabel, W * 0.94, H * 0.1, 20 * U, { fill: rgba(INK, 0.8), align: 'right', family: fontSans, weight: '700', spacing: 2 * U });
      headline(words.slice(0, 4).join(' ').toUpperCase(), W * 0.06, H * 0.28, Math.min(W * 0.075, 64 * U), { fill: INK, family: fontImpact, weight: '400' });
      const cw = phrase.split(/\s+/).filter(Boolean);
      const shown = cw.slice(0, Math.max(1, Math.ceil(cw.length * clamp(t / (DUR * 0.8)))));
      const last = shown[shown.length - 1];
      ctx.save();
      pill(bx, H * 0.68, barW, H * 0.16, 18 * U, rgba('#000000', 0.72), rgba(A, 0.8), 3 * U);
      font(34 * U, fontSans, '800');
      ctx.textAlign = 'center';
      const lead = shown.slice(0, -1).join(' ');
      const lw = lead ? ctx.measureText(lead + ' ').width : 0;
      const lastW = ctx.measureText(last || '').width;
      const startX = W / 2 - (lw + lastW) / 2;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(lead ? lead + ' ' : '', startX, H * 0.78);
      ctx.fillStyle = A;
      ctx.fillText(last || '', startX + lw, H * 0.78);
      ctx.restore();
      const prog = clamp(t / DUR);
      ctx.fillStyle = rgba(INK, 0.18); ctx.fillRect(bx, H * 0.88, barW, 8 * U);
      ctx.fillStyle = A; ctx.fillRect(bx, H * 0.88, barW * prog, 8 * U);
      return;
    }

    if (variant === 'news') {
      // broadcast package: header bar, subject panel, scrolling ticker
      ctx.fillStyle = rgba(A, 0.92);
      ctx.fillRect(0, 0, W, H * 0.115);
      headline('BREAKING', W * 0.04, H * 0.082, 34 * U, { fill: '#140d00', family: fontImpact, weight: '400' });
      headline(sceneLabel, W * 0.96, H * 0.08, 22 * U, { fill: '#140d00', align: 'right', family: fontSans, weight: '800' });
      ctx.save();
      pill(W * 0.04, H * 0.2, Math.min(W * 0.62, 720 * U), H * 0.16, 12 * U, rgba('#000000', 0.55), rgba(INK, 0.25), 2 * U);
      headline(title.slice(0, 30).toUpperCase(), W * 0.06, H * 0.2 + H * 0.11, 42 * U, { fill: INK, family: fontSans, weight: '800', alpha: tp });
      ctx.restore();
      backdrop(ctx, W * 0.74, H * 0.68, Math.min(W, H) / 1900, mixHex(sky[2], A, 0.2), null, A, t, mulberry(seed));
      motif(ctx, W * 0.28, H * 0.66, Math.min(W, H) / 1400, { fill: A, outline: '#101010', t, glowColor: G, outlineW: 4 * U });
      ctx.fillStyle = rgba('#000000', 0.78); ctx.fillRect(0, H * 0.86, W, H * 0.08);
      const tick = phrase + '  •  ' + title + '  •  ';
      font(26 * U, fontSans, '700');
      const tw = ctx.measureText(tick).width || 1;
      const off = (t * 140 * U) % tw;
      ctx.save(); ctx.beginPath(); ctx.rect(0, H * 0.86, W, H * 0.08); ctx.clip();
      ctx.fillStyle = A; ctx.textAlign = 'left';
      for (let x = -off; x < W; x += tw) ctx.fillText(tick, x, H * 0.915);
      ctx.restore();
      ctx.fillStyle = A; ctx.fillRect(0, H * 0.855, W, 5 * U);
      return;
    }

    if (variant === 'silhouette') {
      ctx.fillStyle = mixHex(sky[0], A, 0.1); ctx.fillRect(0, 0, W, H);
      glowBlob(W * 0.5, H * 0.5, Math.max(W, H) * 0.5, A, 0.32);
      const gy = H * 0.82;
      backdrop(ctx, W * 0.68, gy, Math.min(W, H) / 1300, mixHex('#000000', sky[0], 0.35), null, A, t, mulberry(seed));
      drawHills(ctx, W, H, gy + 6, H * 0.03, mixHex('#000000', sky[0], 0.2), 4, 0, null, 0, 0.005);
      motif(ctx, W * 0.34, gy, Math.min(W, H) / 1150, { fill: mixHex('#000000', sky[1], 0.3), outline: A, t, glowColor: G, outlineW: 4 * U });
      drawCast(gy + H * 0.01, { t, outline: A, outlineW: 3 * U });
      headline(words.slice(0, 5).join(' ').toUpperCase(), W * 0.5, H * 0.2, Math.min(W * 0.085, 72 * U), { fill: INK, align: 'center', family: fontImpact, weight: '400', spacing: 3 * U, alpha: tp });
      headline(sceneLabel, W * 0.5, H * 0.25, 20 * U, { fill: A, align: 'center', family: fontSans, weight: '700', spacing: 4 * U, alpha: tp });
      return;
    }

    if (variant === 'deco') {
      // art-deco fan + gold frame
      const g = mixHex(A, '#f5d47a', 0.45);
      ctx.fillStyle = mixHex(sky[0], '#000000', 0.2); ctx.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.72;
      ctx.save();
      ctx.strokeStyle = rgba(g, 0.65); ctx.lineWidth = 3 * U;
      for (let i = 0; i < 11; i++) {
        const r = Math.min(W, H) * (0.16 + i * 0.075);
        ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      }
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI * (1.06 + (i / 16) * 0.88);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * Math.max(W, H), cy + Math.sin(a) * Math.max(W, H)); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = g; ctx.lineWidth = 6 * U; ctx.strokeRect(W * 0.035, H * 0.045, W * 0.93, H * 0.91);
      ctx.lineWidth = 2 * U; ctx.strokeRect(W * 0.055, H * 0.07, W * 0.89, H * 0.86);
      headline(title.slice(0, 34).toUpperCase(), W / 2, H * 0.42, Math.min(W * 0.08, 78 * U), { fill: g, align: 'center', family: fontSerif, weight: '700', spacing: 8 * U, alpha: tp });
      ctx.fillStyle = g; ctx.fillRect(W / 2 - 120 * U, H * 0.46, 240 * U * tp, 3 * U);
      headline((phrase || '').split(/\s+/).slice(0, 8).join(' '), W / 2, H * 0.52, 24 * U, { fill: rgba(INK, 0.86), align: 'center', family: fontSerif, weight: '400', style: 'italic', alpha: tp });
      return;
    }

    if (variant === 'keynote') {
      glowBlob(W * 0.5, H * 0.42, Math.max(W, H) * 0.45, G, 0.22);
      ctx.save();
      pill(W * 0.08, H * 0.3, Math.min(W * 0.42, 520 * U), H * 0.44, 22 * U, rgba(INK, 0.06), rgba(INK, 0.14), 2 * U);
      motif(ctx, W * 0.29, H * 0.67, Math.min(W, H) / 1500, { fill: A, outline: vis(G, BG), t, glowColor: G, outlineW: 3 * U });
      ctx.restore();
      headline(words[0] || title, W * 0.54, H * 0.42, Math.min(W * 0.085, 84 * U), { fill: INK, family: fontSans, weight: '900', alpha: tp });
      headline(words.slice(1, 6).join(' '), W * 0.54, H * 0.42 + 70 * U, Math.min(W * 0.045, 38 * U), { fill: A, family: fontSans, weight: '700', alpha: tp });
      ctx.save(); ctx.globalAlpha = tp * 0.85;
      font(22 * U, fontSans, '500'); ctx.fillStyle = rgba(INK, 0.82); ctx.textAlign = 'left';
      wrapText(ctx, phrase.split(/\s+/).slice(0, 16).join(' '), W * 0.54, H * 0.42 + 128 * U, W * 0.38, 32 * U, 3);
      ctx.restore();
      labelPill(sceneLabel, W * 0.08, H * 0.09, { fill: rgba(INK, 0.14), ink: INK, size: 18 });
      return;
    }

    if (variant === 'screencast') {
      const wx = W * 0.09, wy = H * 0.14, ww = W * 0.82, wh = H * 0.66;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30 * U; ctx.shadowOffsetY = 12 * U;
      pill(wx, wy, ww, wh, 16 * U, mixHex(sky[1], '#ffffff', 0.08), rgba(INK, 0.22), 2 * U);
      ctx.restore();
      pill(wx, wy, ww, 40 * U, 16 * U, mixHex(sky[2], '#000000', 0.25));
      for (let i = 0; i < 3; i++) { ctx.fillStyle = [A, G, rgba(INK, 0.5)][i]; ctx.beginPath(); ctx.arc(wx + 24 * U + i * 22 * U, wy + 20 * U, 6 * U, 0, Math.PI * 2); ctx.fill(); }
      headline(title.slice(0, 40), wx + 110 * U, wy + 27 * U, 18 * U, { fill: rgba(INK, 0.85), family: "'Consolas', monospace", weight: '700' });
      const lines = (phrase || title).split(/\s+/).slice(0, 18);
      let line = '', ly = wy + 86 * U;
      font(24 * U, "'Consolas', monospace", '500');
      const typed = Math.floor(clamp(t / (DUR * 0.85)) * lines.length * 5);
      let count = 0;
      ctx.textAlign = 'left';
      for (const w of lines) {
        if (count > typed) break;
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > ww - 80 * U && line) { ctx.fillStyle = INK; ctx.fillText(line, wx + 36 * U, ly); ly += 38 * U; line = w; }
        else line = test;
        count += 5;
        if (ly > wy + wh - 40 * U) break;
      }
      if (line) { ctx.fillStyle = INK; ctx.fillText(line + ((t * 2) % 1 > 0.5 ? '▍' : ''), wx + 36 * U, ly); }
      ctx.fillStyle = rgba(A, 0.25); ctx.fillRect(wx + 36 * U, wy + 56 * U, ww * 0.4 * tp, 6 * U);
      return;
    }

    if (variant === 'gameshow') {
      ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [[0, sky[1]], [1, sky[0]]]); ctx.fillRect(0, 0, W, H);
      // marquee bulbs
      const n = 26;
      for (let i = 0; i < n; i++) {
        const x = W * (0.04 + (i / (n - 1)) * 0.92);
        for (const y of [H * 0.1, H * 0.86]) {
          const on = (i + Math.floor(t * 6)) % 3 === 0;
          glowBlob(x, y, 26 * U, A, on ? 0.9 : 0.25);
          ctx.fillStyle = on ? '#fff7d6' : rgba(A, 0.55);
          ctx.beginPath(); ctx.arc(x, y, 6 * U, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 24 * U; ctx.shadowOffsetY = 10 * U;
      pill(W * 0.08, H * 0.24, W * 0.84, H * 0.42, 26 * U, A, '#140d00', 6 * U);
      ctx.restore();
      headline(title.slice(0, 26).toUpperCase(), W / 2, H * 0.25 + H * 0.26, Math.min(W * 0.08, 72 * U), { fill: '#140d00', align: 'center', family: fontImpact, weight: '400', alpha: tp });
      headline((phrase || '').split(/\s+/).slice(0, 9).join(' ') + '…', W / 2, H * 0.66, 28 * U, { fill: INK, align: 'center', family: fontSans, weight: '700', alpha: tp });
      return;
    }

    if (variant === 'flash') {
      const beat = Math.floor(t * 2.2);
      const paletteCycle = [sky[0], A, mixHex(G, sky[0], 0.25), sky[2]];
      ctx.fillStyle = paletteCycle[beat % paletteCycle.length]; ctx.fillRect(0, 0, W, H);
      const BG2 = paletteCycle[beat % paletteCycle.length];
      const word = words[beat % Math.max(1, words.length)] || title;
      const col = vis(INK, BG2, 0.8);
      const sc = 1 + 0.06 * frac(t * 2.2);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(sc, sc);
      headline(String(word).toUpperCase(), 0, Math.min(W, H) * 0.13, Math.min(W * 0.2, 190 * U), { fill: col, align: 'center', family: fontImpact, weight: '400' });
      ctx.restore();
      headline((phrase || '').split(/\s+/).slice(0, 7).join(' '), W / 2, H * 0.84, 26 * U, { fill: col, align: 'center', family: fontSans, weight: '700' });
      return;
    }

    // default kinetic title type
    let tx = W * 0.08, ty = H * (W < H ? 0.42 : 0.46);
    ctx.textAlign = 'left';
    const size = Math.min(W * 0.1, 104 * U);
    words.slice(0, 8).forEach((w, i) => {
      const p = easeOut(clamp((t - 0.1 - i * 0.1) / 0.5));
      font(size, fontSans, '900');
      const ww = ctx.measureText(w).width;
      ctx.save(); ctx.globalAlpha = p;
      ctx.fillStyle = i % 3 === 1 ? A : INK;
      ctx.fillText(w, tx, ty + (1 - p) * 40 * U);
      ctx.restore();
      if (tx + ww > W * 0.9) { tx = W * 0.08; ty += size * 1.05; } else tx += ww + 22 * U;
    });
    if (phrase) {
      const pp = easeOut(clamp((t - 0.45) / 0.6));
      ctx.save(); ctx.globalAlpha = pp * 0.88; font(28 * U, fontSans, '500'); ctx.fillStyle = INK; ctx.textAlign = 'left';
      wrapText(ctx, phrase.split(/\s+/).slice(0, 15).join(' '), W * 0.08, ty + size * 1.15, W * 0.7, 36 * U, 2);
      ctx.restore();
    }
    ctx.fillStyle = A; ctx.fillRect(W * 0.08, H * 0.86, Math.min(W * 0.3, 260 * U) * tp, 6 * U);
    headline(sceneLabel, W * 0.92, H * 0.9, 20 * U, { fill: rgba(INK, 0.75), align: 'right', family: fontSans, weight: '700', spacing: 2 * U });
  };

  draws.print = (t) => {
    // Print / printmaking family: paper, ink, halftone, riso, woodcut, engraving, pop, collage
    const lightPaper = lumOf(P.paper) > 0.62 || ['riso', 'halftone', 'ukiyoe', 'pop', 'collage', 'poster'].includes(variant);
    const PAPER = lightPaper ? (lumOf(P.paper) > 0.62 ? P.paper : '#f3ebd8') : mixHex(sky[0], '#101010', 0.25);
    const INK = lightPaper ? '#16130f' : '#f8f2e4';
    const A = vis(P.accent, PAPER, 0.5);
    const G = vis(P.glow, PAPER, 0.5);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    // paper fibres
    const r = mulberry(seed + 17);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = lightPaper ? `rgba(60,45,25,${0.02 + r() * 0.05})` : `rgba(255,255,255,${0.015 + r() * 0.035})`;
      ctx.fillRect(r() * W, r() * H, 1.6 + r() * 2, 1.6);
    }
    const gy = H * 0.8;
    const variantSet = new Set(['riso', 'pop', 'poster', 'newsreel', 'ukiyoe', 'woodcut', 'engraving', 'halftone', 'montage', 'scratch', 'collage']);
    // variant-specific backdrop
    if (variant === 'riso' || variant === 'pop' || variant === 'poster') {
      const off = 14 * U;
      ctx.save(); ctx.globalAlpha = 0.9;
      ctx.fillStyle = rgba(A, 0.82); ctx.beginPath(); ctx.arc(W * 0.3 + off, H * 0.42 + off, H * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(G, 0.8); ctx.beginPath(); ctx.arc(W * 0.3 - off * 0.6, H * 0.42 - off * 0.5, H * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (variant === 'poster') {
        ctx.fillStyle = rgba(A, 0.9); ctx.fillRect(0, H * 0.74, W, H * 0.26);
        ctx.fillStyle = rgba(G, 0.85); ctx.beginPath(); ctx.moveTo(W * 0.62, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H * 0.38); ctx.closePath(); ctx.fill();
      }
    } else if (variant === 'halftone') {
      const hs = 14 * U;
      for (let y = 0; y < H * 0.55; y += hs) for (let x = 0; x < W; x += hs) {
        const d = Math.hypot((x - W * 0.3) / (W * 0.34), (y - H * 0.36) / (H * 0.4));
        if (d < 1) { ctx.fillStyle = rgba(INK, 0.32 * (1 - d)); ctx.beginPath(); ctx.arc(x, y, hs * 0.36 * (1 - d), 0, Math.PI * 2); ctx.fill(); }
      }
    } else if (variant === 'newsreel') {
      ctx.fillStyle = 'rgba(190,160,110,0.3)'; ctx.fillRect(0, 0, W, H);
      const rr = mulberry(Math.floor(t * 10) + seed);
      for (let i = 0; i < 5; i++) { ctx.strokeStyle = `rgba(255,248,230,${0.12 + rr() * 0.12})`; ctx.lineWidth = 1.5; ctx.beginPath(); const x = rr() * W; ctx.moveTo(x, 0); ctx.lineTo(x + (rr() - 0.5) * 30, H); ctx.stroke(); }
    } else if (variant === 'ukiyoe') {
      ctx.save(); ctx.strokeStyle = rgba(A, 0.55); ctx.lineWidth = 3 * U;
      for (let row = 0; row < 4; row++) {
        const y0 = H * (0.56 + row * 0.07);
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8) { const y = y0 + Math.sin(x * 0.03 + row * 1.3 + t * 0.5) * 12 * U; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.restore();
    } else if (variant === 'montage' || variant === 'collage' || variant === 'scratch') {
      for (let i = 0; i < 7; i++) {
        ctx.save(); ctx.translate(frac(i * 0.37 + r() * 0.1) * W, frac(i * 0.23 + r() * 0.1) * H); ctx.rotate((r() - 0.5) * 0.4);
        ctx.fillStyle = rgba(i % 2 ? A : G, 0.22); ctx.fillRect(-W * 0.12, -H * 0.05, W * 0.24, H * 0.1);
        ctx.restore();
      }
    }
    // big dotted disc / sun
    ctx.fillStyle = rgba(lightPaper ? A : mixHex(A, PAPER, 0.2), 0.85);
    ctx.beginPath(); ctx.arc(W * 0.76, H * 0.24, H * 0.1, 0, Math.PI * 2); ctx.fill();
    // hatched ground line
    ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = 2.5 * U;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 8) { const y = gy + pass * 14 * U + Math.sin(x * 0.005 + pass * 2) * H * 0.03; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // themed backdrop + motif in ink / accents
    backdrop(ctx, W * 0.7, gy - 4 * U, Math.min(W, H) / 1550, variant === 'silhouette' ? INK : mixHex(PAPER, INK, lightPaper ? 0.82 : 0.7), INK, lightPaper ? A : G, t, mulberry(seed), 3 * U);
    if (variant === 'woodcut' || variant === 'engraving') {
      ctx.save(); ctx.strokeStyle = rgba(INK, 0.55); ctx.lineWidth = 2 * U;
      for (let i = 0; i < 14; i++) {
        const y = H * 0.18 + i * H * 0.032;
        ctx.beginPath(); ctx.moveTo(W * 0.04, y); ctx.lineTo(W * 0.04 + W * (0.2 + 0.5 * r()) * easeOut(clamp(t / 1.5)), y); ctx.stroke();
      }
      ctx.restore();
    }
    const lx = W * (cast.length ? 0.26 : 0.36), ly = gy + Math.sin(t * 1.3) * 6 * U;
    motif(ctx, lx, ly, Math.min(W, H) / 1080 * 1.3, { fill: A, outline: INK, t, glowColor: G, outlineW: 5 * U });
    drawCast(gy + H * 0.01, { t, outline: INK, outlineW: 4 * U });
    // title block with rules
    const tp = titleFade(t);
    ctx.save(); ctx.globalAlpha = tp;
    ctx.fillStyle = INK; ctx.fillRect(W * 0.06, H * 0.1, 8 * U, 86 * U);
    headline(title.slice(0, 36), W * 0.06 + 26 * U, H * 0.1 + 44 * U, Math.min(W * 0.06, 56 * U), { fill: INK, family: fontSerif, weight: '700' });
    headline(`${sceneLabel}${lightPaper ? ' · PRINT EDITION' : ' · NIGHT EDITION'}`, W * 0.06 + 26 * U, H * 0.1 + 80 * U, 20 * U, { fill: A, family: fontSans, weight: '700', spacing: 2 * U });
    ctx.fillStyle = rgba(INK, 0.5); ctx.fillRect(W * 0.06, H * 0.1 + 96 * U, W * 0.5 * tp, 2.5 * U);
    ctx.restore();
    if (variant === 'newsreel') {
      ctx.fillStyle = INK; ctx.fillRect(W * 0.06, H * 0.86, Math.min(W * 0.46, 540 * U), 54 * U);
      headline('PATHE NEWS  ·  REEL ' + String((sceneIndex + 1) * 2).padStart(2, '0'), W * 0.06 + 18 * U, H * 0.86 + 37 * U, 22 * U, { fill: PAPER, family: fontSans, weight: '800', spacing: 2 * U });
    }
    grain(ctx, W, H, Math.floor(t * 9) + seed, lightPaper ? 0.045 : 0.06, 900);
    vignette(ctx, W, H, 0.28);
  };

  draws.ink = (t) => {
    // Ink / watercolour / gilding / stained glass / shadow puppet
    const light = ['watercolor', 'crayon', 'impasto', 'crayonworld'].includes(variant) || lumOf(sky[0]) > 0.55;
    const BG = light ? (lumOf(P.paper) > 0.6 ? P.paper : '#f2ecdf') : mixHex(sky[0], '#000000', 0.25);
    const INK = light ? '#1c1712' : '#fbf7ec';
    const A = vis(P.accent, BG, 0.52);
    const G = vis(P.glow, BG, 0.55);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    const r = mulberry(seed + 31);
    // watercolour / impasto washes
    if (light) {
      const washCols = [A, G, sky[1], sky[2], mixHex(A, G, 0.5)];
      for (let i = 0; i < 9; i++) {
        const x = r() * W, y = r() * H, rad = (0.16 + r() * 0.24) * Math.max(W, H);
        glowBlob(x, y, rad, washCols[i % washCols.length], variant === 'impasto' ? 0.3 : 0.22);
      }
      // paper grain
      for (let i = 0; i < 300; i++) { ctx.fillStyle = `rgba(90,70,40,${0.02 + r() * 0.04})`; ctx.fillRect(r() * W, r() * H, 2, 2); }
    } else {
      glowBlob(W * 0.32, H * 0.5, Math.max(W, H) * 0.55, A, 0.28);
      glowBlob(W * 0.72, H * 0.36, Math.max(W, H) * 0.4, G, 0.22);
    }
    if (variant === 'glass') {
      // stained-glass mosaic + leading
      const cols = [A, G, P.accent, P.glow, mixHex(A, '#ffffff', 0.4), mixHex(G, sky[2], 0.4), sky[2], mixHex(A, G, 0.5)];
      ctx.save(); ctx.globalAlpha = 0.82;
      for (let i = 0; i < 26; i++) {
        const cx = r() * W, cy = r() * H, rad = (0.07 + r() * 0.12) * Math.max(W, H);
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        const sides = 4 + (i % 3);
        for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2 + r() * 0.5; const rr = rad * (0.65 + r() * 0.5); ctx[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 1.2); }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#07070a'; ctx.lineWidth = 7 * U; ctx.stroke();
      }
      ctx.restore();
    }
    if (variant === 'gilded') {
      // gold ornamental border + corner flourishes
      ctx.strokeStyle = A; ctx.lineWidth = 8 * U; ctx.strokeRect(W * 0.04, H * 0.05, W * 0.92, H * 0.9);
      ctx.lineWidth = 2.5 * U; ctx.strokeRect(W * 0.06, H * 0.075, W * 0.88, H * 0.85);
      for (const [cx, cy] of [[0.06, 0.075], [0.94, 0.075], [0.06, 0.925], [0.94, 0.925]]) {
        ctx.save(); ctx.translate(W * cx, H * cy); ctx.strokeStyle = A; ctx.lineWidth = 3 * U;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, (26 + k * 18) * U, 0, Math.PI * 2); ctx.stroke(); }
        ctx.restore();
      }
    }
    if (variant === 'puppet') {
      ctx.fillStyle = rgba(light ? '#f6d98a' : G, 0.18); ctx.fillRect(W * 0.12, H * 0.1, W * 0.76, H * 0.68);
      ctx.strokeStyle = A; ctx.lineWidth = 4 * U; ctx.strokeRect(W * 0.12, H * 0.1, W * 0.76, H * 0.68);
    }
    if (variant === 'firefly') {
      for (let i = 0; i < 60; i++) {
        const x = frac(r() + 0.012 * t) * W, y = frac(r() - 0.02 * t) * H;
        glowBlob(x, y, (10 + r() * 26) * U, i % 3 ? G : A, 0.55);
      }
    }
    const gy = H * 0.82;
    const wob = Math.floor(t * 7) * 0.8;
    // hills as brushed lines
    ctx.save();
    ctx.lineCap = 'round';
    const bands = [[gy - H * 0.07, A, 10 * U], [gy, mixHex(A, INK, 0.45), 14 * U], [gy + H * 0.04, mixHex(G, BG, 0.35), 18 * U]];
    bands.forEach(([by, col, lw], bi) => {
      ctx.globalAlpha = light ? 0.62 : 0.55;
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 10) {
        const y = by + Math.sin(x * 0.004 + bi * 1.7) * H * 0.05 + Math.sin(x * 0.011 + bi) * H * 0.02 + wob * (bi === 1 ? 0.6 : 0);
        x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    ctx.restore();
    const darkSil = !light;
    backdrop(ctx, W * 0.72, gy - H * 0.03, Math.min(W, H) / 1500, darkSil ? mixHex(BG, A, 0.35) : sky[2], light ? rgba(INK, 0.7) : rgba(G, 0.6), A, t, mulberry(seed), 3 * U);
    const lx = W * (cast.length ? 0.28 : 0.42), ly = gy + Math.sin(t * 1.2) * 8 * U;
    glowBlob(lx + 20 * U, ly - 130 * U, 220 * U, G, light ? 0.25 : 0.5);
    motif(ctx, lx, ly, Math.min(W, H) / 1080 * 1.35, { fill: variant === 'puppet' ? mixHex(BG, '#000000', 0.45) : A, outline: light ? rgba(INK, 0.8) : A, t, glowColor: G, outlineW: 5 * U });
    drawCast(gy + H * 0.02, { t, outline: light ? rgba(INK, 0.55) : rgba(A, 0.8), outlineW: 4 * U });
    if (variant === 'crayon' || variant === 'crayonworld') {
      ctx.save(); ctx.strokeStyle = rgba(A, 0.55); ctx.lineWidth = 6 * U; ctx.lineCap = 'round';
      const rr = mulberry(Math.floor(t * 5) + seed);
      for (let i = 0; i < 22; i++) { const x = rr() * W, y = rr() * H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rr() - 0.5) * 120 * U, y + (rr() - 0.5) * 60 * U); ctx.stroke(); }
      ctx.restore();
    }
    const tp = titleFade(t);
    ctx.save(); ctx.globalAlpha = tp;
    headline(title.slice(0, 34), W * 0.06, H * 0.16, Math.min(W * 0.062, 58 * U), { fill: INK, family: variant === 'sumi' ? fontSerif : fontSerif, weight: '700', style: variant === 'sumi' ? '' : 'italic' });
    headline(sceneLabel + (variant ? ' · ' + variant.toUpperCase() : ''), W * 0.06, H * 0.2, 21 * U, { fill: A, family: fontSans, weight: '700', spacing: 2.5 * U });
    ctx.fillStyle = rgba(A, 0.7); ctx.fillRect(W * 0.06, H * 0.215, 160 * U * tp, 3 * U);
    ctx.restore();
    if (variant === 'sumi') {
      // ink seal stamp
      ctx.save(); ctx.translate(W * 0.9, H * 0.86); ctx.rotate(0.08);
      pill(-30 * U, -30 * U, 60 * U, 60 * U, 8 * U, '#b3261e');
      headline('墨', 0, 12 * U, 34 * U, { fill: '#fff5ea', align: 'center', family: fontSerif, weight: '700' });
      ctx.restore();
    }
    grain(ctx, W, H, Math.floor(t * 8) + seed, 0.035, 650);
    vignette(ctx, W, H, light ? 0.18 : 0.4);
  };

  draws.board = (t) => {
    // Sketch & board family: chalkboard, whiteboard variants, sketchnote, tablet, marker
    const chalk = variant === 'chalk';
    const BG = chalk ? mixHex(sky[0], '#0c1f18', 0.55) : (lumOf(P.paper) > 0.62 ? P.paper : '#fbf8f1');
    const INK = chalk ? vis(P.ink, BG, 0.85) : '#1a2330';
    const A = vis(P.accent, BG, 0.55);
    const G = vis(P.glow, BG, 0.55);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    const r = mulberry(seed + 41);
    if (chalk) {
      for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.03})`; ctx.fillRect(r() * W, r() * H, 2 + r() * 3, 1.5); }
    } else if (variant === 'tablet' || variant === 'sketchnote') {
      ctx.strokeStyle = rgba(INK, 0.06); ctx.lineWidth = 1.5;
      const gs = 44 * U;
      for (let x = gs; x < W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = gs; y < H; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.045)';
      for (let x = 36 * U; x < W; x += 42 * U) for (let y = 36 * U; y < H; y += 42 * U) { ctx.beginPath(); ctx.arc(x, y, 1.7 * U, 0, Math.PI * 2); ctx.fill(); }
    }
    const p = easeInOut(clamp(t / (DUR * 0.55)));
    const gy = H * 0.8;
    const wob = chalk || variant === 'oneline' ? Math.sin(t * 9) * 0.8 * U : 0;
    ctx.save();
    ctx.strokeStyle = rgba(INK, chalk ? 0.9 : 0.85);
    ctx.lineWidth = (variant === 'marker' ? 7 : 4.5) * U;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const maxX = W * (0.06 + 0.88 * Math.min(1, p * 1.35));
    ctx.beginPath();
    for (let x = W * 0.06; x <= maxX; x += 8) {
      const y = gy + Math.sin(x * 0.006 + 2) * H * 0.045 + Math.sin(x * 0.013) * H * 0.02 + wob;
      x === W * 0.06 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(W * 0.82, H * 0.21, H * 0.065, 0, Math.PI * 2 * clamp(p * 2)); ctx.stroke();
    ctx.restore();
    // accent highlight / marker swipe
    if (variant === 'marker') {
      ctx.save(); ctx.globalAlpha = 0.4; ctx.fillStyle = A;
      ctx.translate(W * 0.06, H * 0.26); ctx.transform(1, 0, -0.12, 1, 0, 0);
      ctx.fillRect(0, 0, Math.min(W * 0.52, 560 * U) * easeOut(clamp(t / 1.2)), 40 * U);
      ctx.restore();
    }
    // backdrop sketch + progressive motif
    backdrop(ctx, W * 0.73, gy - H * 0.02, Math.min(W, H) / 1650, 'rgba(0,0,0,0)', rgba(INK, 0.75), null, t, mulberry(seed), 3 * U);
    // lamp progressive
    motif(ctx, W * (cast.length ? 0.3 : 0.46), gy + H * 0.01, Math.min(W, H) / 1080 * 1.45, {
      fill: variant === 'marker' ? A : chalk ? 'rgba(0,0,0,0)' : P.paper, outline: INK, t, drawProgress: clamp(p * 1.1), glowColor: G, outlineW: 5 * U,
    });
    drawCast(gy + H * 0.02, { t, outline: INK, outlineW: 4 * U });
    // sketchnote cards
    if (variant === 'sketchnote') {
      const words = (title || '').split(/\s+/).slice(0, 4);
      words.forEach((w, i) => {
        const pp = easeBack(clamp((t - 0.3 - i * 0.25) / 0.45));
        if (pp <= 0) return;
        const bx = W * (0.1 + (i % 2) * 0.44), by = H * (0.38 + Math.floor(i / 2) * 0.16);
        ctx.save(); ctx.translate(bx + 60 * U, by + 26 * U); ctx.scale(pp, pp); ctx.rotate((i % 2 ? 1 : -1) * 0.02);
        pill(-60 * U, -26 * U, 120 * U, 52 * U, 10 * U, i % 2 ? A : G, rgba(INK, 0.3), 2 * U);
        headline(w.slice(0, 12), 0, 8 * U, 22 * U, { fill: '#ffffff', align: 'center', family: fontSans, weight: '800' });
        ctx.restore();
      });
    }
    if (variant === 'stick' || variant === 'sketchnote') {
      // speech bubble with narration
      const bubbleW = Math.min(W * 0.42, 480 * U);
      ctx.save(); ctx.globalAlpha = easeOut(clamp((t - 0.4) / 0.5));
      pill(W - bubbleW - W * 0.06, H * 0.3, bubbleW, 110 * U, 22 * U, '#ffffff', rgba(INK, 0.5), 3 * U);
      font(22 * U, fontSans, '600'); ctx.fillStyle = INK; ctx.textAlign = 'left';
      wrapText(ctx, (narration || title).split(/\s+/).slice(0, 12).join(' ') + '…', W - bubbleW - W * 0.06 + 18 * U, H * 0.3 + 36 * U, bubbleW - 36 * U, 28 * U, 2);
      ctx.restore();
    }
    // title
    const tp = titleFade(t);
    headline(title.slice(0, 36), W * 0.07, H * 0.17, Math.min(W * 0.06, 56 * U), { fill: INK, family: variant === 'oneline' ? fontSerif : fontComic, weight: '700', alpha: tp });
    ctx.save(); ctx.strokeStyle = A; ctx.lineWidth = 5 * U;
    const tw = Math.min(W * 0.42, 420 * U) * easeOut(clamp(t / 1.3));
    ctx.beginPath();
    for (let x = 0; x <= tw; x += 6) { const y = H * 0.2 + Math.sin(x * 0.05) * 4 * U; x === 0 ? ctx.moveTo(W * 0.07, y) : ctx.lineTo(W * 0.07 + x, y); }
    ctx.stroke(); ctx.restore();
    headline(sceneLabel, W * 0.93, H * 0.94, 20 * U, { fill: rgba(INK, 0.6), align: 'right', family: fontSans, weight: '700', spacing: 2 * U });
    if (chalk) grain(ctx, W, H, Math.floor(t * 8) + seed, 0.03, 500);
  };

  draws.blueprint = (t) => {
    // Technical line-diagram family: blueprint, circuits, maps, satellite, teardown, transit...
    const v = variant || 'blueprint';
    const BG = mixHex(sky[0], '#0a2a5e', v === 'transit' || v === 'map' || v === 'satellite' || v === 'briefing' ? 0.32 : 0.55);
    const LINE = vis(P.accent, BG, 0.6);
    const HI = vis(P.glow, BG, 0.62);
    const INK = '#f2f7ff';
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    // blueprint grid
    const gs = 48 * U;
    ctx.save();
    ctx.strokeStyle = rgba(INK, 0.07); ctx.lineWidth = 1;
    for (let x = 0; x < W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = rgba(INK, 0.14); ctx.lineWidth = 1.5;
    for (let x = 0; x < W; x += gs * 4) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += gs * 4) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();
    // blueprint sheet frame
    ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = 2 * U; ctx.strokeRect(W * 0.035, H * 0.05, W * 0.93, H * 0.9);
    ctx.strokeStyle = rgba(INK, 0.2); ctx.lineWidth = 1.5 * U; ctx.strokeRect(W * 0.05, H * 0.075, W * 0.9, H * 0.85);
    const cx = W * 0.5, cy = H * 0.52;
    const drawP = easeInOut(clamp(t / (DUR * 0.45)));
    const r = mulberry(seed + 53);

    if (v === 'circuit') {
      // PCB-style traces and components
      ctx.save(); ctx.strokeStyle = LINE; ctx.lineWidth = 3.5 * U; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const pads = [];
      for (let i = 0; i < 9; i++) {
        let x = W * (0.12 + r() * 0.76), y = H * (0.16 + r() * 0.66);
        for (let k = 0; k < 4; k++) {
          const dx = (r() - 0.5) * W * 0.2, dy = (r() - 0.5) * H * 0.24;
          const nx = clamp(x + dx, W * 0.1, W * 0.9), ny = clamp(y + dy, H * 0.14, H * 0.84);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(k % 2 ? nx : x, k % 2 ? y : ny); ctx.lineTo(nx, ny); ctx.stroke();
          x = nx; y = ny;
        }
        pads.push([x, y]);
      }
      ctx.fillStyle = HI;
      pads.forEach(([x, y], i) => { ctx.beginPath(); ctx.arc(x, y, (8 + (i % 2) * 4) * U, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();
      // chip in centre
      ctx.fillStyle = rgba(BG, 0.9); ctx.strokeStyle = INK; ctx.lineWidth = 3 * U;
      ctx.fillRect(cx - 90 * U, cy - 60 * U, 180 * U, 120 * U); ctx.strokeRect(cx - 90 * U, cy - 60 * U, 180 * U, 120 * U);
      for (let i = 0; i < 8; i++) { ctx.fillStyle = LINE; ctx.fillRect(cx - 84 * U + i * 22 * U, cy - 78 * U, 10 * U, 18 * U); ctx.fillRect(cx - 84 * U + i * 22 * U, cy + 60 * U, 10 * U, 18 * U); }
      headline(title.slice(0, 22), cx, cy + 10 * U, 24 * U, { fill: INK, align: 'center', family: "'Consolas', monospace", weight: '700' });
    } else if (v === 'transit' || v === 'map') {
      // transit map lines + stations, or contour map
      if (v === 'transit') {
        const lines = [[LINE, [0.1, 0.72, 0.34, 0.6, 0.58, 0.34, 0.88, 0.28]], [HI, [0.12, 0.3, 0.36, 0.42, 0.62, 0.66, 0.9, 0.78]], [vis(P.glow, BG, 0.8), [0.2, 0.86, 0.46, 0.72, 0.7, 0.5, 0.82, 0.16]]];
        lines.forEach(([col, pts], li) => {
          ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 8 * U; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          const n = pts.length / 2;
          ctx.beginPath();
          for (let i = 0; i < n; i++) { const x = W * pts[i * 2], y = H * pts[i * 2 + 1]; i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
          ctx.setLineDash([W * 1.4 * drawP, 9999]); ctx.stroke(); ctx.setLineDash([]);
          for (let i = 0; i < n; i++) { ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(W * pts[i * 2], H * pts[i * 2 + 1], 11 * U, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4 * U; ctx.stroke(); }
          ctx.restore();
        });
      } else {
        ctx.save(); ctx.strokeStyle = rgba(HI, 0.7); ctx.lineWidth = 2.5 * U;
        for (let k = 0; k < 6; k++) {
          ctx.beginPath();
          for (let x = W * 0.08; x <= W * 0.92; x += 12) {
            const y = H * (0.22 + k * 0.11) + Math.sin(x * 0.007 + k * 1.6) * H * 0.05 + Math.cos(x * 0.003 + k) * H * 0.03;
            x === W * 0.08 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();
        for (let i = 0; i < 7; i++) {
          const x = W * (0.16 + r() * 0.68), y = H * (0.2 + r() * 0.55);
          ctx.fillStyle = rgba(LINE, 0.8); ctx.beginPath(); ctx.moveTo(x, y - 16 * U); ctx.lineTo(x + 12 * U, y); ctx.lineTo(x, y + 16 * U); ctx.lineTo(x - 12 * U, y); ctx.closePath(); ctx.fill();
          headline('PT ' + (i + 1), x + 18 * U, y + 6 * U, 16 * U, { fill: INK, family: "'Consolas', monospace", weight: '700' });
        }
      }
    } else if (v === 'satellite' || v === 'briefing') {
      // aerial grid with targets and callout boxes
      ctx.save(); ctx.strokeStyle = rgba(HI, 0.35); ctx.lineWidth = 2 * U;
      for (let i = 0; i < 6; i++) {
        const y = H * (0.2 + i * 0.11);
        ctx.beginPath(); ctx.moveTo(W * 0.1, y); ctx.lineTo(W * 0.9, y + Math.sin(i) * 20 * U); ctx.stroke();
      }
      for (let i = 0; i < 8; i++) { const x = W * (0.14 + i * 0.1); ctx.beginPath(); ctx.moveTo(x, H * 0.15); ctx.lineTo(x + Math.cos(i) * 30 * U, H * 0.85); ctx.stroke(); }
      ctx.restore();
      const tx = W * (0.36 + 0.1 * Math.sin(t * 0.5)), ty = H * 0.46;
      ctx.strokeStyle = LINE; ctx.lineWidth = 3.5 * U;
      for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(tx, ty, k * 26 * U, 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(tx - 70 * U, ty); ctx.lineTo(tx + 70 * U, ty); ctx.moveTo(tx, ty - 70 * U); ctx.lineTo(tx, ty + 70 * U); ctx.stroke();
      ctx.strokeStyle = rgba(INK, 0.6); ctx.beginPath(); ctx.moveTo(tx + 60 * U, ty - 40 * U); ctx.lineTo(W * 0.66, H * 0.24); ctx.lineTo(W * 0.86, H * 0.24); ctx.stroke();
      headline('TARGET ' + String(sceneIndex + 1).padStart(2, '0'), W * 0.67, H * 0.22, 18 * U, { fill: INK, family: "'Consolas', monospace", weight: '700' });
      headline((title || '').slice(0, 24), W * 0.67, H * 0.264, 15 * U, { fill: LINE, family: "'Consolas', monospace", weight: '600' });
    } else if (v === 'lens') {
      const rr = Math.min(W, H) * 0.27;
      ctx.save(); ctx.strokeStyle = LINE; ctx.lineWidth = 5 * U;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 2 * U; ctx.strokeStyle = rgba(INK, 0.5);
      for (let i = 8; i <= 20; i++) { ctx.beginPath(); ctx.arc(cx, cy, rr * (i / 20), 0, Math.PI * 2 * clamp(drawP + 0.25)); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(W * 0.1, cy); ctx.lineTo(W * 0.9, cy); ctx.moveTo(cx, H * 0.12); ctx.lineTo(cx, H * 0.9); ctx.stroke();
      ctx.restore();
      glowBlob(cx, cy, rr * 0.7, HI, 0.25);
      motif(ctx, cx, cy + rr * 0.5, rr / 190, { fill: 'rgba(0,0,0,0)', outline: LINE, t, glowColor: HI, outlineW: 5 * U });
    } else if (v === 'model') {
      // isometric stacked boxes
      for (let i = 0; i < 4; i++) {
        const bx = W * (0.22 + i * 0.16), by = H * 0.62 - i * H * 0.06, s = 54 * U;
        ctx.fillStyle = rgba(LINE, 0.25 + 0.1 * i); ctx.strokeStyle = LINE; ctx.lineWidth = 2.5 * U;
        ctx.beginPath(); ctx.moveTo(bx, by - s); ctx.lineTo(bx + s, by - s * 0.5); ctx.lineTo(bx, by); ctx.lineTo(bx - s, by - s * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx - s, by - s * 0.5); ctx.lineTo(bx - s, by); ctx.lineTo(bx, by + s * 0.5); ctx.lineTo(bx + s, by); ctx.lineTo(bx + s, by - s * 0.5); ctx.stroke();
      }
      motif(ctx, W * 0.5, H * 0.76, Math.min(W, H) / 1300, { fill: 'rgba(0,0,0,0)', outline: INK, t, glowColor: HI, outlineW: 4 * U });
    } else {
      // default technical drawing: wireframe motif + dimensions + exploded parts
      ctx.save(); ctx.setLineDash([12 * U, 10 * U]); ctx.strokeStyle = rgba(INK, 0.35); ctx.lineWidth = 2 * U;
      ctx.beginPath(); ctx.moveTo(W * 0.08, H * 0.7); ctx.lineTo(W * 0.92, H * 0.7); ctx.moveTo(W * 0.2, H * 0.12); ctx.lineTo(W * 0.2, H * 0.9); ctx.stroke(); ctx.restore();
      glowBlob(cx, H * 0.56, Math.min(W, H) * 0.3, HI, 0.14);
      motif(ctx, cx, H * 0.7, Math.min(W, H) / 1050, { fill: 'rgba(0,0,0,0)', outline: LINE, t, glowColor: HI, outlineW: 4.5 * U });
      // dimension lines
      ctx.save(); ctx.strokeStyle = HI; ctx.lineWidth = 2.5 * U;
      const dimY = H * 0.75, x1 = cx - 180 * U, x2 = cx + 180 * U;
      ctx.beginPath(); ctx.moveTo(x1, dimY); ctx.lineTo(x2, dimY); ctx.moveTo(x1, dimY - 10 * U); ctx.lineTo(x1, dimY + 10 * U); ctx.moveTo(x2, dimY - 10 * U); ctx.lineTo(x2, dimY + 10 * U); ctx.stroke();
      ctx.restore();
      headline('Ø 220 · FIG. ' + String((sceneIndex % 9) + 1).padStart(2, '0'), cx, dimY + 30 * U, 19 * U, { fill: INK, align: 'center', family: "'Consolas', monospace", weight: '700' });
      for (let i = 0; i < 4; i++) {
        const ax = W * (0.16 + i * 0.22), ay = H * (0.88 - (i % 2) * 0.05);
        ctx.strokeStyle = rgba(LINE, 0.8); ctx.lineWidth = 2 * U; ctx.beginPath(); ctx.arc(ax, ay, 26 * U, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + (ax - cx) * 0.25, H * 0.56 + (ay - H * 0.56) * 0.25); ctx.lineTo(ax, ay); ctx.stroke();
      }
      if (v === 'teardown' || v === 'cutaway' || v === 'iso' || v === 'assembly') {
        ctx.strokeStyle = rgba(HI, 0.85); ctx.lineWidth = 3 * U;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          const px = cx + Math.cos(a) * W * 0.24, py = H * 0.46 + Math.sin(a) * H * 0.27;
          ctx.strokeRect(px - 22 * U, py - 22 * U, 44 * U, 44 * U);
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * W * 0.1, H * 0.52 + Math.sin(a) * H * 0.08); ctx.lineTo(px - Math.sign(Math.cos(a)) * 22 * U, py); ctx.stroke();
        }
      }
    }
    // sheet header
    const tp = titleFade(t);
    ctx.save(); ctx.globalAlpha = tp;
    headline(title.slice(0, 34).toUpperCase(), W * 0.07, H * 0.14, Math.min(W * 0.045, 40 * U), { fill: INK, family: "'Consolas', monospace", weight: '700', spacing: 2 * U });
    headline(sceneLabel + ' · ' + v.toUpperCase() + ' SHEET', W * 0.07, H * 0.18, 18 * U, { fill: LINE, family: "'Consolas', monospace", weight: '700', spacing: 2 * U });
    ctx.restore();
    ctx.fillStyle = rgba(INK, 0.5); ctx.fillRect(W * 0.7, H * 0.875, W * 0.23, 2 * U);
    headline('TECHNICAL BLUEPRINT', W * 0.93, H * 0.9, 15 * U, { fill: rgba(INK, 0.75), align: 'right', family: "'Consolas', monospace", weight: '700', spacing: 1.5 * U });
    scanlines(0.06, 4);
    vignette(ctx, W, H, 0.3);
  };

  draws.crt = (t) => {
    // Screens, film & instrument family: pixel, hud, ascii, silent, thermal, scope, desktop...
    const v = variant || 'hud';
    const BG = v === 'silent' || v === 'lighttable' ? '#e8e0cf' : mixHex(sky[0], '#05070a', 0.5);
    const INK = v === 'silent' ? '#17130e' : '#f4f7f2';
    const A = vis(P.accent, BG, 0.58);
    const G = vis(P.glow, BG, 0.6);
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    const r = mulberry(seed + 67);
    const tp = titleFade(t);
    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h)); };

    if (v === 'pixel') {
      const g = Math.max(6, Math.round(W / 64));
      const snap = (n) => Math.round(n / g) * g;
      // sky bands
      for (let y = 0; y < H; y += g) {
        const k = y / H;
        px(0, y, W, g, k < 0.45 ? mixHex(sky[0], A, 0.25 + (k / 0.45) * 0.3) : k < 0.72 ? mixHex(sky[1], G, 0.25) : mixHex(sky[2], A, 0.5));
      }
      // pixel sun
      const sx = snap(W * 0.72), sy = snap(H * 0.22);
      for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 49) px(sx + x * g, sy + y * g, g, g, (x + y) % 4 === 0 ? A : G);
      // pixel hills
      for (let ix = 0; ix < Math.ceil(W / g); ix++) {
        const hgt = Math.round((Math.sin(ix * 0.18 + 1) * 0.5 + 0.5) * 7) + 2;
        px(ix * g, H - hgt * g, g, hgt * g, mixHex(sky[0], '#000000', 0.25));
        const hgt2 = Math.round((Math.sin(ix * 0.11 + 3) * 0.5 + 0.5) * 5) + 1;
        px(ix * g, H * 0.86 - hgt2 * g, g, hgt2 * g, mixHex(sky[0], A, 0.3));
      }
      // pixel palace
      const bx = Math.round(W * 0.16 / g) * g, by = Math.round(H * 0.8 / g) * g;
      for (let i = 0; i < 9; i++) { const bh = (i % 3 === 1 ? 7 : 4) * g; px(bx + i * 2 * g, by - bh, 2 * g, bh, mixHex(sky[2], '#000000', 0.35)); px(bx + i * 2 * g + g, by - bh - g, g, g, mixHex(sky[2], A, 0.4)); }
      // pixel motif
      const lx = snap(W * 0.56), ly = snap(H * 0.74);
      const bitmap = ['..###..', '.#...#.', '.#...#.', '#######', '..#.#..', '...#...', '..###..'];
      bitmap.forEach((row, ry) => [...row].forEach((ch, rx) => { if (ch === '#') px(lx + rx * g, ly + ry * g, g - 1, g - 1, ry === 3 ? G : A); }));
      // pixel title
      headline(title.slice(0, 18).toUpperCase(), W * 0.06, H * 0.18, Math.round(48 * U / 4) * 4, { fill: INK, family: fontImpact, weight: '400', stroke: '#000000' });
    } else if (v === 'ascii') {
      ctx.fillStyle = '#050805'; ctx.fillRect(0, 0, W, H);
      const cw = 12 * U, chh = 19 * U;
      font(chh * 0.95, "'Consolas', monospace", '700'); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const cols = Math.ceil(W / cw), rows = Math.ceil(H / chh);
      const chars = ' .:-=+*#%@';
      for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
        const x = cx * cw, y = ry * chh;
        const d = Math.hypot((x - W * 0.5) / (W * 0.28), (y - H * 0.55) / (H * 0.34));
        let val = Math.max(0, 0.6 - d) + 0.22 * Math.sin(x * 0.021 + t * 2) * Math.cos(y * 0.028 - t * 1.3) + 0.18 * Math.sin((x + y) * 0.006 - t);
        if (y > H * 0.74) val += 0.25 * Math.sin(x * 0.03 + t) ;
        const idx = Math.max(0, Math.min(chars.length - 1, Math.round(val * (chars.length - 1))));
        if (idx === 0 && r() > 0.4) continue;
        ctx.fillStyle = idx > 6 ? A : rgba(G, 0.86);
        ctx.fillText(chars[idx], x, y);
      }
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, H * 0.05, W, H * 0.09);
      headline('> ' + title.slice(0, 30).toUpperCase(), W * 0.07, H * 0.12, 26 * U, { fill: A, family: "'Consolas', monospace", weight: '700' });
    } else if (v === 'silent') {
      const sep = lumOf(sky[0]) > 0.5 ? sky[0] : '#e8e0cf';
      ctx.fillStyle = sep; ctx.fillRect(0, 0, W, H);
      const gy = H * 0.8;
      glowBlob(W * 0.5, H * 0.45, Math.max(W, H) * 0.5, '#fff8e6', 0.4);
      backdrop(ctx, W * 0.7, gy, Math.min(W, H) / 1400, '#1a140d', null, null, t, mulberry(seed));
      drawHills(ctx, W, H, gy + 6, H * 0.03, '#120e08', 3, 0, null, 0, 0.004);
      motif(ctx, W * 0.36, gy, Math.min(W, H) / 1150, { fill: '#20180f', outline: null, t });
      drawCast(gy + 2, { t, outline: null });
      // film frame border
      ctx.fillStyle = '#0d0b08'; ctx.fillRect(0, 0, W, H * 0.07); ctx.fillRect(0, H * 0.93, W, H * 0.07);
      for (let i = 0; i < 20; i++) { ctx.fillStyle = '#e8e0cf'; ctx.beginPath(); ctx.roundRect(W * (0.03 + i * 0.048), H * 0.025, W * 0.024, H * 0.025, 4 * U); ctx.fill(); ctx.beginPath(); ctx.roundRect(W * (0.03 + i * 0.048), H * 0.955, W * 0.024, H * 0.025, 4 * U); ctx.fill(); }
      // title card
      ctx.fillStyle = '#15110b'; ctx.fillRect(W * 0.2, H * 0.2, W * 0.6, H * 0.22);
      ctx.strokeStyle = '#e8e0cf'; ctx.lineWidth = 3 * U; ctx.strokeRect(W * 0.215, H * 0.215, W * 0.57, H * 0.19);
      headline(title.slice(0, 28).toUpperCase(), W / 2, H * 0.32, Math.min(W * 0.042, 42 * U), { fill: '#f4ead6', align: 'center', family: fontSerif, weight: '700', spacing: 3 * U, alpha: tp });
      headline('· ' + sceneLabel + ' ·', W / 2, H * 0.365, 18 * U, { fill: A, align: 'center', family: fontSerif, weight: '400', alpha: tp });
      grain(ctx, W, H, Math.floor(t * 12) + seed, 0.14, 1500);
    } else if (v === 'hud' || v === 'scan' || v === 'xray' || v === 'pip') {
      // dark instrument HUD: grid, reticles, wireframe motif, data readouts
      ctx.strokeStyle = rgba(A, 0.25); ctx.lineWidth = 1.5 * U;
      for (let x = 0; x < W; x += 80 * U) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 80 * U) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      const cx = W * 0.5, cy = H * 0.5;
      glowBlob(cx, cy, Math.min(W, H) * 0.36, G, 0.2);
      const rr = Math.min(W, H) * 0.24;
      ctx.save(); ctx.strokeStyle = A; ctx.lineWidth = 3.5 * U;
      for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(cx, cy, rr * (i / 3), 0, Math.PI * 2); ctx.setLineDash([rr * 0.14, rr * 0.08]); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(cx - rr * 1.5, cy); ctx.lineTo(cx - rr * 0.4, cy); ctx.moveTo(cx + rr * 0.4, cy); ctx.lineTo(cx + rr * 1.5, cy); ctx.moveTo(cx, cy - rr * 1.4); ctx.lineTo(cx, cy - rr * 0.4); ctx.moveTo(cx, cy + rr * 0.4); ctx.lineTo(cx, cy + rr * 1.4); ctx.stroke();
      ctx.restore();
      const scanY = frac(t * 0.25) * H;
      ctx.fillStyle = rgba(G, 0.35); ctx.fillRect(0, scanY, W, 4 * U);
      motif(ctx, cx, cy + rr * 0.55, rr / 210, { fill: 'rgba(0,0,0,0)', outline: v === 'xray' ? '#d8f3ff' : A, t, glowColor: G, outlineW: 4 * U });
      if (v === 'pip') {
        const pw = W * 0.24, ph = H * 0.22, pxx = W - pw - W * 0.04, pyy = H * 0.1;
        ctx.fillStyle = rgba('#000000', 0.7); ctx.fillRect(pxx, pyy, pw, ph); ctx.strokeStyle = A; ctx.lineWidth = 3 * U; ctx.strokeRect(pxx, pyy, pw, ph);
        motif(ctx, pxx + pw / 2, pyy + ph * 0.9, Math.min(pw, ph) / 520, { fill: 'rgba(0,0,0,0)', outline: G, t, glowColor: G, outlineW: 4 * U });
      }
      // readouts
      ['SYS OK', 'SIGNAL ' + Math.round(70 + 25 * Math.sin(t * 2)) + '%', 'LAT 41.2', 'REC ●'].forEach((txt, i) => {
        headline(txt, W * 0.06, H * (0.14 + i * 0.055), 20 * U, { fill: i === 3 ? '#ff6b6b' : rgba(INK, 0.85), family: "'Consolas', monospace", weight: '700', spacing: 1.5 * U });
      });
      for (let i = 0; i < 6; i++) { const bw = 40 * U + 26 * U * (0.5 + 0.5 * Math.sin(t * 2.2 + i)); ctx.fillStyle = rgba(i % 2 ? A : G, 0.8); ctx.fillRect(W * 0.06, H * 0.42 + i * 22 * U, bw, 10 * U); }
    } else if (v === 'thermal') {
      // heat blobs
      for (let i = 0; i < 10; i++) {
        const x = frac(r() * 0.9 + 0.02 * Math.sin(t * 0.4 + i)) * W, y = frac(r() * 0.9) * H;
        glowBlob(x, y, (0.1 + r() * 0.2) * Math.max(W, H), i % 3 === 0 ? '#ff5a1f' : i % 3 === 1 ? '#c026d3' : '#2563eb', 0.5);
      }
      glowBlob(W * 0.5, H * 0.56, Math.min(W, H) * 0.34, '#fde047', 0.65);
      motif(ctx, W * 0.5, H * 0.72, Math.min(W, H) / 1200, { fill: '#fb923c', outline: '#fff7d6', t, glowColor: '#fef08a', outlineW: 3 * U });
      // temperature scale
      for (let i = 0; i < 12; i++) { ctx.fillStyle = `hsl(${240 - i * 20}, 90%, 55%)`; ctx.fillRect(W * 0.06, H * 0.3 + i * 22 * U, 22 * U, 22 * U); }
      headline('54.2°C', W * 0.06 + 40 * U, H * 0.34, 22 * U, { fill: '#ffffff', family: "'Consolas', monospace", weight: '700' });
    } else if (v === 'scope') {
      ctx.save(); ctx.strokeStyle = rgba(G, 0.2); ctx.lineWidth = 1.5 * U;
      for (let x = 0; x < W; x += 60 * U) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 60 * U) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.restore();
      for (let wv = 0; wv < 3; wv++) {
        ctx.save(); ctx.strokeStyle = [A, G, INK][wv]; ctx.lineWidth = (4 - wv) * U; ctx.globalAlpha = 0.9 - wv * 0.2;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 6) {
          const y = H * (0.34 + wv * 0.17) + Math.sin(x * (0.017 + wv * 0.007) + t * (2.4 + wv * 0.8)) * H * (0.085 - wv * 0.018) + Math.sin(x * 0.05 + t * 5) * H * 0.012;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke(); ctx.restore();
      }
      headline('CH1  ' + (2.4 + Math.sin(t)).toFixed(2) + ' Vpp', W * 0.06, H * 0.14, 22 * U, { fill: A, family: "'Consolas', monospace", weight: '700' });
    } else if (v === 'desktop' || v === 'spreadsheet') {
      // retro desktop / spreadsheet grid
      if (v === 'spreadsheet') {
        ctx.strokeStyle = rgba(INK, 0.2); ctx.lineWidth = 1.5;
        const cw = W / 10, chh = H / 9;
        for (let i = 0; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, H); ctx.stroke(); }
        for (let j = 0; j <= 9; j++) { ctx.beginPath(); ctx.moveTo(0, j * chh); ctx.lineTo(W, j * chh); ctx.stroke(); }
        const activeC = Math.min(9, Math.floor(t * 1.6) % 10), activeR = Math.min(8, Math.floor(t * 0.8) % 9);
        ctx.fillStyle = rgba(A, 0.28); ctx.fillRect(activeC * cw, activeR * chh, cw, chh);
        font(15 * U, "'Consolas', monospace", '600');
        const rr = mulberry(seed + 3);
        for (let j = 0; j < 9; j++) for (let i = 0; i < 10; i++) {
          if (j === 0) { ctx.fillStyle = A; ctx.textAlign = 'center'; ctx.fillText(String.fromCharCode(65 + i), i * cw + cw / 2, j * chh + chh * 0.62); }
          else if (i === 0) { ctx.fillStyle = A; ctx.textAlign = 'center'; ctx.fillText(String(j), 16 * U, j * chh + chh * 0.62); }
          else { ctx.fillStyle = rgba(INK, 0.7); ctx.textAlign = 'right'; ctx.fillText(String(Math.floor(rr() * 900 + 10)), (i + 1) * cw - 8 * U, j * chh + chh * 0.62); }
        }
      } else {
        const wx = W * 0.1, wy = H * 0.14, ww = W * 0.8, wh = H * 0.68;
        pill(wx, wy, ww, wh, 10 * U, mixHex(sky[1], '#000000', 0.2), rgba(A, 0.7), 3 * U);
        pill(wx, wy, ww, 40 * U, 10 * U, A);
        headline('CREATIVE OS - ' + title.slice(0, 22), wx + 16 * U, wy + 27 * U, 18 * U, { fill: '#0a0a0a', family: "'Consolas', monospace", weight: '700' });
        const lines = ['> boot sequence ok', '> loading ' + (title || 'scene').toLowerCase() + '...', '> ' + (narration || '').slice(0, 44), '> render ready █'];
        lines.forEach((ln, i) => {
          const p = clamp((t - 0.3 - i * 0.35) / 0.4);
          if (p > 0) headline(ln.slice(0, Math.ceil(ln.length * p)), wx + 24 * U, wy + 92 * U + i * 38 * U, 22 * U, { fill: i === 3 ? A : INK, family: "'Consolas', monospace", weight: '600' });
        });
        // cursor
        const cxr = wx + ww * 0.5 + Math.sin(t * 2) * ww * 0.26, cyr = wy + wh * 0.62 + Math.cos(t * 1.4) * wh * 0.2;
        ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(cxr, cyr); ctx.lineTo(cxr + 16 * U, cyr + 26 * U); ctx.lineTo(cxr + 6 * U, cyr + 26 * U); ctx.lineTo(cxr + 2 * U, cyr + 36 * U); ctx.closePath(); ctx.fill();
      }
    } else if (v === 'dither') {
      for (let y = 0; y < H; y += 8 * U) for (let x = 0; x < W; x += 8 * U) {
        const d = Math.hypot((x - W * 0.5) / (W * 0.3), (y - H * 0.5) / (H * 0.34));
        const b = clamp(0.55 - d) + 0.2 * Math.sin(x * 0.02 + t) * Math.sin(y * 0.02 - t);
        if (Math.round(b * 10) % 2 === (Math.floor(x / (8 * U)) + Math.floor(y / (8 * U))) % 2) { ctx.fillStyle = b > 0.4 ? A : rgba(G, 0.75); ctx.fillRect(x, y, 5 * U, 5 * U); }
      }
      motif(ctx, W * 0.5, H * 0.72, Math.min(W, H) / 1200, { fill: G, outline: INK, t, glowColor: A, outlineW: 4 * U });
    } else {
      // lighttable / scratch-sharing: photo cards + film scratches
      for (let i = 0; i < 3; i++) {
        const cw = W * 0.26, chh = H * 0.42, x = W * (0.07 + i * 0.3), y = H * (0.22 + (i % 2) * 0.12) + (1 - easeOut(clamp((t - i * 0.15) / 0.6))) * 60 * U;
        ctx.save(); ctx.translate(x + cw / 2, y + chh / 2); ctx.rotate((i - 1) * 0.045);
        ctx.fillStyle = '#fbf7ee'; ctx.fillRect(-cw / 2, -chh / 2, cw, chh);
        ctx.fillStyle = mixHex(sky[i % 3], A, 0.25); ctx.fillRect(-cw / 2 + 10 * U, -chh / 2 + 10 * U, cw - 20 * U, chh * 0.6);
        motif(ctx, 0, chh * 0.16, Math.min(cw, chh) / 330, { fill: A, outline: '#0b0b0b', t, glowColor: G, outlineW: 4 * U });
        ctx.restore();
      }
      ctx.strokeStyle = rgba('#ffd9a0', 0.25); ctx.lineWidth = 2 * U;
      for (let i = 0; i < 6; i++) { const x = frac(r() + t * 0.01) * W; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (r() - 0.5) * 20, H); ctx.stroke(); }
    }
    // shared HUD overlays
    if (!['silent', 'ascii', 'lighttable'].includes(v)) {
      ctx.fillStyle = rgba(INK, 0.06); ctx.fillRect(0, 0, W, H);
      scanlines(v === 'thermal' ? 0.12 : 0.2, 4);
    }
    const tt = titleTone(t);
    // title overlays for non-special variants
    if (!['pixel', 'ascii', 'silent', 'desktop', 'spreadsheet', 'lighttable'].includes(v)) {
      headline(title.slice(0, 34), W * 0.06, H * 0.89, Math.min(W * 0.05, 44 * U), { fill: INK, family: v === 'scope' || v === 'hud' || v === 'xray' || v === 'scan' || v === 'pip' ? "'Consolas', monospace" : fontSans, weight: '700', alpha: tt });
    }
    headline(sceneLabel + ' · ' + v.toUpperCase(), W * 0.94, H * 0.08, 18 * U, { fill: v === 'silent' || v === 'lighttable' ? '#4a3f30' : A, align: 'right', family: "'Consolas', monospace", weight: '700', spacing: 2 * U, alpha: tt });
    vignette(ctx, W, H, v === 'silent' || v === 'lighttable' ? 0.35 : 0.5);
  };
  function titleTone(t) { return easeOut(clamp((t - 0.15) / 0.7)); }

  const fn = draws[mode] || draws.flat;

  function render(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowColor = 'transparent';
    ctx.clearRect(0, 0, W, H);
    fn(t);
  }

  return { render };
}
