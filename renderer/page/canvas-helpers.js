// Shared 2D drawing helpers for the Canvas engine.

export function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeBack = (t) => {
  const c = 1.70158;
  const x = clamp(t) - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
};
export const frac = (x) => x - Math.floor(x);

export function hexToRgb(hex) {
  let h = String(hex || '#888888').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return { r: 136, g: 136, b: 136 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export function rgba(hex, a) {
  const c = hexToRgb(hex);
  return `rgba(${c.r},${c.g},${c.b},${a})`;
}
export function mixHex(h1, h2, k) {
  const a = hexToRgb(h1), b = hexToRgb(h2);
  return `rgb(${Math.round(lerp(a.r, b.r, k))},${Math.round(lerp(a.g, b.g, k))},${Math.round(lerp(a.b, b.b, k))})`;
}
// deterministic 1D noise
export function noise1(x, seed = 1) {
  const s = Math.sin(x * 12.9898 + seed * 78.233) * 43758.5453;
  return s - Math.floor(s);
}
export function smoothNoise(x, seed = 1) {
  const i = Math.floor(x), f = x - i;
  const a = noise1(i, seed), b = noise1(i + 1, seed);
  return lerp(a, b, f * f * (3 - 2 * f));
}

export function linGrad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
export function radial(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

// ---- scenery -----------------------------------------------------------------
export function drawHills(ctx, W, H, baseY, amp, color, seed, t = 0, outline = null, lineW = 4, freq = 0.004, speed = 0) {
  ctx.beginPath();
  ctx.moveTo(-20, H + 20);
  const step = Math.max(6, W / 160);
  for (let x = -20; x <= W + 20; x += step) {
    const y = baseY - amp * (0.5 + 0.5 * Math.sin(x * freq + seed * 1.7 + t * speed)) * (0.55 + 0.45 * Math.sin(x * freq * 2.3 + seed));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 20, H + 20);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = lineW;
    ctx.stroke();
  }
}

export function drawDomes(ctx, x, baseY, s, fill, outline, glow, t, rng, outlineW = 4) {
  // A simple palace skyline: box walls, onion domes, minarets, glowing windows.
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  ctx.fillStyle = fill;
  ctx.strokeStyle = outline || 'transparent';
  ctx.lineWidth = outlineW / s;
  const parts = rng ? Array.from({ length: 5 }, () => 0.75 + rng() * 0.6) : [1, 1, 1, 1, 1];
  const blocks = [
    [-150, 0, 84, 96 * parts[0], 1],
    [-66, 0, 70, 150 * parts[1], 1],
    [4, 0, 86, 190 * parts[2], 1],
    [90, 0, 74, 132 * parts[3], 1],
    [164, 0, 60, 84 * parts[4], 1],
  ];
  for (const [bx, by, bw, bh, d] of blocks) {
    ctx.beginPath();
    ctx.rect(bx, by - bh, bw, bh);
    ctx.fill();
    if (outline) ctx.stroke();
    // dome
    const cx = bx + bw / 2, dr = bw * 0.44;
    ctx.beginPath();
    ctx.moveTo(cx - dr, by - bh);
    ctx.bezierCurveTo(cx - dr, by - bh - dr * 1.5, cx - dr * 0.35, by - bh - dr * 1.55, cx, by - bh - dr * 1.75);
    ctx.bezierCurveTo(cx + dr * 0.35, by - bh - dr * 1.55, cx + dr, by - bh - dr * 1.5, cx + dr, by - bh);
    ctx.closePath();
    ctx.fill();
    if (outline) ctx.stroke();
    // crescent finial
    ctx.beginPath();
    ctx.arc(cx, by - bh - dr * 1.92, dr * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  // minarets
  for (const mx of [-176, 238]) {
    const mh = 205;
    ctx.beginPath();
    ctx.rect(mx - 9, -mh, 18, mh);
    ctx.fill();
    if (outline) ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 17, -mh);
    ctx.lineTo(mx, -mh - 34);
    ctx.lineTo(mx + 17, -mh);
    ctx.closePath();
    ctx.fill();
    if (outline) ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, -mh - 40, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // glowing windows
  if (glow) {
    ctx.fillStyle = glow;
    for (const [bx, by, bw, bh] of blocks) {
      const cols = Math.max(2, Math.floor(bw / 24));
      const rows = Math.max(1, Math.floor(bh / 46));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const flick = 0.55 + 0.45 * Math.sin(t * 2.2 + r * 1.3 + c * 2.1 + bx);
          ctx.globalAlpha = Math.max(0.15, flick);
          const wx = bx + (c + 0.5) * (bw / cols) - 4;
          const wy = by - bh + 18 + r * 44;
          ctx.beginPath();
          ctx.moveTo(wx, wy + 22);
          ctx.lineTo(wx, wy + 8);
          ctx.quadraticCurveTo(wx + 4, wy - 2, wx + 8, wy + 8);
          ctx.lineTo(wx + 8, wy + 22);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// A decorative genie lamp in local coords: base at (0,0), ~200px wide, ~150px tall (negative y up).
export function lampShapes(ctx, draw = 'both') {
  const shapes = [];
  shapes.push(() => {
    ctx.beginPath();
    ctx.ellipse(0, -6, 44, 10, 0, 0, Math.PI * 2);
  });
  shapes.push(() => {
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.bezierCurveTo(-56, -28, -64, -68, -40, -90);
    ctx.bezierCurveTo(-22, -106, -16, -108, -16, -116);
    ctx.lineTo(16, -116);
    ctx.bezierCurveTo(16, -108, 22, -106, 40, -90);
    ctx.bezierCurveTo(64, -68, 56, -28, 14, -14);
    ctx.closePath();
  });
  shapes.push(() => {
    ctx.beginPath();
    ctx.rect(-17, -126, 34, 12);
  });
  shapes.push(() => {
    ctx.beginPath();
    ctx.moveTo(-14, -126);
    ctx.bezierCurveTo(-14, -142, -4, -144, 0, -150);
    ctx.bezierCurveTo(4, -144, 14, -142, 14, -126);
    ctx.closePath();
  });
  shapes.push(() => {
    ctx.beginPath();
    ctx.arc(0, -156, 5, 0, Math.PI * 2);
  });
  // spout
  shapes.push(() => {
    ctx.beginPath();
    ctx.moveTo(34, -82);
    ctx.bezierCurveTo(58, -80, 86, -96, 104, -112);
    ctx.bezierCurveTo(112, -118, 116, -108, 108, -100);
    ctx.bezierCurveTo(86, -82, 66, -62, 46, -46);
    ctx.closePath();
  });
  // handle
  shapes.push(() => {
    ctx.beginPath();
    ctx.arc(-44, -62, 26, Math.PI * 0.55, Math.PI * 1.55);
    ctx.lineWidth = 9;
  });
  for (const fn of shapes) fn();
}
export function drawLamp2D(ctx, x, y, s, opts = {}) {
  const { fill = '#f0b23c', outline = null, glow = null, t = 0, glowColor = '#4cc9f0', drawProgress = 1, outlineW = 5 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (glow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, 0, -70, 150 * (0.9 + 0.1 * Math.sin(t * 3)), [
      [0, rgba(glowColor, 0.55)],
      [0.45, rgba(glowColor, 0.18)],
      [1, rgba(glowColor, 0)],
    ]);
    ctx.beginPath();
    ctx.arc(0, -70, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // handle stroke (drawn first)
  ctx.strokeStyle = fill;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(-42, -62, 26, Math.PI * 0.55, Math.PI * 1.55);
  ctx.stroke();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = outlineW * 2 + 6;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.beginPath();
    ctx.arc(-42, -62, 26, Math.PI * 0.55, Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = fill;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(-42, -62, 26, Math.PI * 0.55, Math.PI * 1.55);
    ctx.stroke();
  }
  // main bodies
  const bodyPaths = [];
  const makeBody = () => {
    ctx.beginPath();
    ctx.ellipse(0, -6, 44, 10, 0, 0, Math.PI * 2);
    ctx.moveTo(14, -14);
    ctx.bezierCurveTo(56, -28, 64, -68, 40, -90);
    ctx.bezierCurveTo(22, -106, 16, -108, 16, -116);
    ctx.lineTo(-16, -116);
    ctx.bezierCurveTo(-16, -108, -22, -106, -40, -90);
    ctx.bezierCurveTo(-64, -68, -56, -28, -14, -14);
    ctx.closePath();
    ctx.moveTo(17, -126);
    ctx.lineTo(-17, -126);
    ctx.lineTo(-17, -116);
    ctx.lineTo(17, -116);
    ctx.closePath();
    // lid
    ctx.moveTo(-14, -126);
    ctx.bezierCurveTo(-14, -142, -4, -144, 0, -150);
    ctx.bezierCurveTo(4, -144, 14, -142, 14, -126);
    ctx.closePath();
    ctx.moveTo(5, -156);
    ctx.arc(0, -156, 5, 0, Math.PI * 2);
    // spout
    ctx.moveTo(34, -82);
    ctx.bezierCurveTo(58, -80, 86, -96, 104, -112);
    ctx.bezierCurveTo(112, -118, 116, -108, 108, -100);
    ctx.bezierCurveTo(86, -82, 66, -62, 46, -46);
    ctx.closePath();
  };
  ctx.save();
  if (drawProgress < 1) {
    ctx.beginPath();
    ctx.rect(-130, -175, 260 * clamp(drawProgress), 200);
    ctx.clip();
  }
  makeBody();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = outlineW;
    ctx.stroke();
  }
  // gems
  for (const [gx, gy, gr] of [[0, -58, 8], [24, -74, 5.5], [-24, -74, 5.5], [0, -134, 5], [104, -110, 5]]) {
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fillStyle = glowColor;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = outlineW * 0.6;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(gx - gr * 0.3, gy - gr * 0.3, gr * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  }
  // highlight
  ctx.beginPath();
  ctx.ellipse(-16, -74, 7, 16, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// Stylised character built from the character card colours (continuity across scenes).
export function drawFigure2D(ctx, x, groundY, h, ch, { t = 0, phase = 0, outline = null, outlineW = 4, dark = false } = {}) {
  const outfit = ch.outfitColor || '#7c3aed';
  const skin = ch.skinTone || '#e0ac69';
  const hair = ch.hairColor || '#1f1300';
  const hf = 1 + (Number(ch.heightFactor || 1) - 1) * 0.25;
  const H = h * hf;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const bob = Math.sin(t * 1.6 + phase) * H * 0.012;
  ctx.translate(0, bob);
  const stroke = () => {
    if (!outline) return;
    ctx.strokeStyle = outline;
    ctx.lineWidth = outlineW;
    ctx.stroke();
  };
  // legs
  ctx.fillStyle = dark ? mixHex(outfit, '#000000', 0.45) : mixHex(outfit, '#000000', 0.25);
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(sx * H * 0.06 - H * 0.035, -H * 0.3, H * 0.07, H * 0.3, H * 0.02);
    ctx.fill();
    stroke();
  }
  // robe / torso
  ctx.fillStyle = outfit;
  ctx.beginPath();
  ctx.moveTo(-H * 0.12, -H * 0.26);
  ctx.quadraticCurveTo(-H * 0.15, -H * 0.58, -H * 0.1, -H * 0.68);
  ctx.quadraticCurveTo(0, -H * 0.73, H * 0.1, -H * 0.68);
  ctx.quadraticCurveTo(H * 0.15, -H * 0.58, H * 0.12, -H * 0.26);
  ctx.closePath();
  ctx.fill();
  stroke();
  // arms
  ctx.fillStyle = outfit;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(sx * H * 0.135 - H * 0.028, -H * 0.64, H * 0.056, H * 0.3, H * 0.028);
    ctx.fill();
    stroke();
  }
  // hands
  ctx.fillStyle = skin;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sx * H * 0.135, -H * 0.32, H * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }
  // head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -H * 0.8, H * 0.095, 0, Math.PI * 2);
  ctx.fill();
  stroke();
  // hair
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -H * 0.82, H * 0.1, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(H * 0.02, -H * 0.84, -H * 0.1, -H * 0.78);
  ctx.closePath();
  ctx.fill();
  // eyes
  ctx.fillStyle = '#1b1b1b';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sx * H * 0.035, -H * 0.8, Math.max(1.4, H * 0.012), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4, align = 'left') {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else line = test;
  }
  if (line && lines.length < maxLines) lines.push(line);
  ctx.textAlign = align;
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return lines.length;
}

export function starField(ctx, W, H, count, seed, t, color = '#fff7d6') {
  const rng = mulberry(seed * 13 + 5);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const x = rng() * W, y = rng() * H * 0.72, r = 0.6 + rng() * 1.8, ph = rng() * 6.28;
    const tw = 0.45 + 0.55 * Math.sin(t * (1 + rng() * 2) + ph);
    ctx.globalAlpha = 0.25 + tw * 0.75;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function grain(ctx, W, H, frameSeed, strength = 0.06, count = 900) {
  const rng = mulberry(frameSeed);
  ctx.save();
  ctx.globalAlpha = strength;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(rng() * W, rng() * H, 1.5, 1.5);
  }
  ctx.restore();
}

export function vignette(ctx, W, H, strength = 0.45) {
  ctx.save();
  ctx.fillStyle = radial(ctx, W / 2, H / 2, Math.hypot(W, H) * 0.62, [
    [0.55, 'rgba(0,0,0,0)'],
    [1, `rgba(0,0,0,${strength})`],
  ]);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
