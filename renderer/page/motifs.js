// Procedural 2D hero motifs for the Canvas engine.
// Every style preview / scene draws a motif that matches its own theme or the
// scene's subject instead of a one-size-fits-all lamp.

export const MOTIF_SUBJECTS = [
  'spark', 'rocket', 'robot', 'planet', 'product', 'clapper', 'book', 'palette',
  'leaf', 'city', 'chart', 'gamepad', 'chip', 'atom', 'mic', 'trophy',
];

function normSubject(subject) {
  const s = String(subject || '').toLowerCase();
  if (/rocket|space|launch|astronaut/.test(s)) return 'rocket';
  if (/robot|bot|ai\b|tech|android/.test(s)) return 'robot';
  if (/planet|moon|orbit|cosmos|galaxy/.test(s)) return 'planet';
  if (/product|shop|store|gift|brand|box|package/.test(s)) return 'product';
  if (/clap|film|movie|cinema|video|scene/.test(s)) return 'clapper';
  if (/book|story|read|library|paper|note|lesson|explain/.test(s)) return 'book';
  if (/paint|art|palette|brush|sketch|draw/.test(s)) return 'palette';
  if (/leaf|nature|plant|forest|eco|flower|tree/.test(s)) return 'leaf';
  if (/city|urban|street|building|map|transit/.test(s)) return 'city';
  if (/chart|data|info|graph|stat|finance|growth/.test(s)) return 'chart';
  if (/game|play|pixel|level|arcade/.test(s)) return 'gamepad';
  if (/chip|circuit|blueprint|diagram|mechanism|engineer|wire/.test(s)) return 'chip';
  if (/atom|science|micro|lab|molecule|physics/.test(s)) return 'atom';
  if (/mic|news|podcast|voice|audio|music|song|report/.test(s)) return 'mic';
  if (/trophy|award|win|show|star|keynote|stage|deco/.test(s)) return 'trophy';
  return 'spark';
}

export function drawMotif2D(ctx, subject, x, y, s, opts = {}) {
  const kind = normSubject(subject);
  const t = Number(opts.t) || 0;
  const fill = opts.fill || '#f6c453';
  const glow = opts.glowColor || '#4cc9f0';
  const outline = opts.outline || null;
  const outlineW = opts.outlineW || 4;
  const progress = opts.drawProgress === undefined ? 1 : Math.max(0, Math.min(1, opts.drawProgress));
  const lw = outlineW / Math.max(0.2, s);
  const bob = Math.sin(t * 1.35) * 5;

  ctx.save();
  if (progress < 1) {
    ctx.beginPath();
    ctx.rect(x - 130 * s, y - 250 * s, 260 * s * progress, 280 * s);
    ctx.clip();
  }
  ctx.translate(x, y + bob * s);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const shape = (drawPath, color = fill, stroke = outline) => {
    ctx.beginPath();
    drawPath();
    const solid = color && !/^rgba?\([^)]*,\s*0\s*\)$/.test(color) && color !== 'transparent';
    if (solid) {
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  };
  const line = (drawPath, color, width = 5) => {
    ctx.beginPath();
    drawPath();
    ctx.strokeStyle = color || outline || fill;
    ctx.lineWidth = width / Math.max(0.4, s) * 1.1;
    ctx.stroke();
  };
  const glowBlob = (cx, cy, r, color) => {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const dot = (cx, cy, r, color, stroke = outline) => shape(() => ctx.arc(cx, cy, r, 0, Math.PI * 2), color, stroke);

  glowBlob(0, -105, 120, glow);

  if (kind === 'rocket') {
    // fins
    shape(() => { ctx.moveTo(-34, -55); ctx.lineTo(-80, -10); ctx.lineTo(-38, -28); ctx.closePath(); }, fill);
    shape(() => { ctx.moveTo(34, -55); ctx.lineTo(80, -10); ctx.lineTo(38, -28); ctx.closePath(); }, fill);
    // flame
    const fl = 26 + Math.sin(t * 9) * 8;
    shape(() => { ctx.moveTo(-22, -6); ctx.quadraticCurveTo(-18, 30 + fl, 0, 46 + fl); ctx.quadraticCurveTo(18, 30 + fl, 22, -6); ctx.closePath(); }, glow);
    // body
    shape(() => {
      ctx.moveTo(-36, -30);
      ctx.lineTo(-38, -128);
      ctx.quadraticCurveTo(-30, -186, 0, -232);
      ctx.quadraticCurveTo(30, -186, 38, -128);
      ctx.lineTo(36, -30);
      ctx.closePath();
    }, fill);
    dot(0, -132, 24, '#ffffff');
    dot(0, -132, 13, glow, null);
    shape(() => { ctx.moveTo(-36, -52); ctx.lineTo(36, -52); ctx.lineTo(36, -38); ctx.lineTo(-36, -38); ctx.closePath(); }, glow, null);
    line(() => { ctx.moveTo(-22, -20); ctx.lineTo(-22, 2); ctx.moveTo(22, -20); ctx.lineTo(22, 2); }, outline, 5);
  } else if (kind === 'robot') {
    line(() => { ctx.moveTo(0, -196); ctx.lineTo(0, -222); }, outline, 5);
    dot(0, -228, 9, glow);
    shape(() => ctx.roundRect(-62, -200, 124, 88, 22), fill);
    dot(-24, -162, 11, glow);
    dot(24, -162, 11, glow);
    line(() => { ctx.moveTo(-22, -132); ctx.lineTo(22, -132); }, outline, 5);
    shape(() => ctx.roundRect(-48, -108, 96, 78, 16), fill);
    dot(0, -70, 14, glow);
    shape(() => ctx.roundRect(-86, -104, 24, 58, 12), fill);
    shape(() => ctx.roundRect(62, -104, 24, 58, 12), fill);
    shape(() => ctx.roundRect(-36, -30, 24, 28, 8), fill);
    shape(() => ctx.roundRect(12, -30, 24, 28, 8), fill);
  } else if (kind === 'planet') {
    shape(() => ctx.arc(0, -118, 68, 0, Math.PI * 2), fill);
    ctx.save();
    ctx.translate(0, -118);
    ctx.rotate(-0.32 + Math.sin(t * 0.4) * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, 112, 30, 0, 0, Math.PI * 2);
    ctx.strokeStyle = outline || glow;
    ctx.lineWidth = lw * 1.2;
    ctx.stroke();
    ctx.restore();
    shape(() => ctx.ellipse(-22, -140, 26, 13, -0.3, 0, Math.PI * 2), glow, null);
    shape(() => ctx.ellipse(26, -94, 18, 9, 0.2, 0, Math.PI * 2), glow, null);
    dot(86, -196, 10, glow);
    dot(-82, -60, 7, glow, null);
    dot(-72, -206, 6, '#ffffff', null);
  } else if (kind === 'product') {
    // gift / product box with ribbon
    shape(() => ctx.roundRect(-66, -150, 132, 146, 12), fill);
    shape(() => ctx.rect(-14, -150, 28, 146), glow, null);
    shape(() => ctx.roundRect(-78, -168, 156, 34, 10), fill);
    shape(() => ctx.rect(-8, -168, 16, 34), glow, null);
    shape(() => ctx.ellipse(-26, -182, 26, 16, -0.35, 0, Math.PI * 2), fill);
    shape(() => ctx.ellipse(26, -182, 26, 16, 0.35, 0, Math.PI * 2), fill);
    dot(0, -174, 11, glow);
    line(() => { ctx.moveTo(-44, -78); ctx.lineTo(-44, -34); ctx.moveTo(44, -78); ctx.lineTo(44, -34); }, outline, 4);
  } else if (kind === 'clapper') {
    // clapperboard
    ctx.save();
    ctx.rotate(Math.sin(t * 0.7) * 0.02);
    shape(() => ctx.roundRect(-86, -158, 172, 156, 10), fill);
    ctx.save();
    ctx.translate(-86, -158);
    ctx.rotate(-0.22 - Math.sin(t * 1.4) * 0.03);
    shape(() => ctx.roundRect(0, -34, 184, 36, 8), fill);
    for (let i = 0; i < 5; i++) {
      shape(() => { ctx.moveTo(14 + i * 34, -34); ctx.lineTo(30 + i * 34, -34); ctx.lineTo(18 + i * 34, 2); ctx.lineTo(2 + i * 34, 2); ctx.closePath(); }, outline || glow, null);
    }
    ctx.restore();
    for (let i = 0; i < 4; i++) {
      shape(() => { ctx.moveTo(-76 + i * 40, -140); ctx.lineTo(-58 + i * 40, -140); ctx.lineTo(-70 + i * 40, -116); ctx.lineTo(-88 + i * 40, -116); ctx.closePath(); }, outline || glow, null);
    }
    line(() => { ctx.moveTo(-64, -86); ctx.lineTo(64, -86); ctx.moveTo(-64, -62); ctx.lineTo(40, -62); ctx.moveTo(-64, -38); ctx.lineTo(22, -38); }, outline || '#1a1a1a', 5);
    ctx.restore();
  } else if (kind === 'book') {
    shape(() => { ctx.moveTo(0, -18); ctx.quadraticCurveTo(-54, -42, -98, -26); ctx.lineTo(-98, -166); ctx.quadraticCurveTo(-54, -182, 0, -152); ctx.closePath(); }, fill);
    shape(() => { ctx.moveTo(0, -18); ctx.quadraticCurveTo(54, -42, 98, -26); ctx.lineTo(98, -166); ctx.quadraticCurveTo(54, -182, 0, -152); ctx.closePath(); }, fill);
    line(() => { ctx.moveTo(0, -152); ctx.lineTo(0, -18); }, outline || glow, 5);
    line(() => { ctx.moveTo(-76, -126); ctx.lineTo(-20, -112); ctx.moveTo(-76, -96); ctx.lineTo(-20, -82); ctx.moveTo(20, -112); ctx.lineTo(76, -126); ctx.moveTo(20, -82); ctx.lineTo(76, -96); }, outline || glow, 4);
    shape(() => { ctx.moveTo(26, -170); ctx.lineTo(44, -170); ctx.lineTo(44, -122); ctx.lineTo(35, -134); ctx.lineTo(26, -122); ctx.closePath(); }, glow, null);
  } else if (kind === 'palette') {
    shape(() => ctx.ellipse(0, -104, 94, 74, -0.08, 0, Math.PI * 2), fill);
    dot(-30, -124, 13, glow);
    dot(8, -146, 13, '#ff8a5b');
    dot(42, -124, 13, '#8be9fd');
    dot(42, -84, 13, '#ffffff');
    dot(-24, -82, 12, '#ffd166');
    shape(() => ctx.arc(-54, -94, 18, 0, Math.PI * 2), 'rgba(0,0,0,0)', outline);
    ctx.save();
    ctx.translate(56, -68);
    ctx.rotate(-0.68);
    shape(() => ctx.roundRect(-6, -96, 12, 116, 6), outline || '#1a1a1a');
    shape(() => { ctx.moveTo(-8, 16); ctx.lineTo(8, 16); ctx.lineTo(0, 44); ctx.closePath(); }, glow);
    ctx.restore();
  } else if (kind === 'leaf') {
    line(() => { ctx.moveTo(0, 0); ctx.quadraticCurveTo(-18, -96, 6, -198); }, outline || '#1f5130', 8);
    const leaves = [[-4, -62, -1, 1], [4, -108, 1, 1], [-2, -152, -1, 1], [8, -186, 1, 0.8]];
    for (const [lx, ly, dir, sc] of leaves) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(dir * (0.62 + Math.sin(t * 1.2 + ly) * 0.05));
      ctx.scale(dir * sc, sc);
      shape(() => { ctx.moveTo(0, 0); ctx.quadraticCurveTo(58, -34, 92, 0); ctx.quadraticCurveTo(50, 28, 0, 0); ctx.closePath(); }, fill);
      line(() => { ctx.moveTo(6, 0); ctx.lineTo(76, 0); }, outline || '#1f5130', 4);
      ctx.restore();
    }
    dot(8, -206, 15, glow);
    for (let i = 0; i < 5; i++) dot(8 + Math.cos((i / 5) * Math.PI * 2) * 26, -206 + Math.sin((i / 5) * Math.PI * 2) * 26, 10, fill);
  } else if (kind === 'city') {
    const b = [[-84, -110, 42], [-38, -178, 44], [12, -138, 40], [58, -210, 46]];
    b.forEach(([bx, bh, bw], i) => {
      shape(() => ctx.roundRect(bx, bh, bw, -bh, 6), i % 2 ? fill : glow);
      for (let r = 0; r < Math.floor(-bh / 34); r++) for (let c = 0; c < 2; c++) {
        ctx.fillStyle = outline || '#0a1f4a';
        ctx.globalAlpha = 0.55;
        ctx.fillRect(bx + 8 + c * (bw / 2 - 4), bh + 14 + r * 32, 10, 14);
        ctx.globalAlpha = 1;
      }
    });
    line(() => { ctx.moveTo(-96, 4); ctx.lineTo(104, 4); }, outline || fill, 7);
    line(() => { ctx.moveTo(70, -210); ctx.lineTo(70, -236); }, outline || fill, 4);
    dot(70, -240, 6, glow);
  } else if (kind === 'chart') {
    line(() => { ctx.moveTo(-92, 0); ctx.lineTo(-92, -196); ctx.moveTo(-92, 0); ctx.lineTo(96, 0); }, outline || fill, 7);
    const bars = [[-70, -58, 36], [-22, -104, 36], [26, -156, 36]];
    bars.forEach(([bx, bh, bw], i) => {
      const grow = Math.min(1, 0.55 + 0.45 * Math.sin(t * 1.1 + i));
      shape(() => ctx.roundRect(bx, bh * grow, bw, -bh * grow, 8), i === 1 ? glow : fill);
    });
    line(() => { ctx.moveTo(-78, -44); ctx.lineTo(-20, -138); ctx.lineTo(18, -116); ctx.lineTo(82, -206); }, glow, 8);
    shape(() => { ctx.moveTo(92, -220); ctx.lineTo(66, -210); ctx.lineTo(88, -194); ctx.closePath(); }, glow, null);
  } else if (kind === 'gamepad') {
    shape(() => {
      ctx.moveTo(-88, -92);
      ctx.quadraticCurveTo(-104, -22, -72, 0);
      ctx.quadraticCurveTo(-44, 12, -26, -40);
      ctx.lineTo(26, -40);
      ctx.quadraticCurveTo(44, 12, 72, 0);
      ctx.quadraticCurveTo(104, -22, 88, -92);
      ctx.quadraticCurveTo(74, -138, 36, -128);
      ctx.lineTo(-36, -128);
      ctx.quadraticCurveTo(-74, -138, -88, -92);
      ctx.closePath();
    }, fill);
    line(() => { ctx.moveTo(-58, -84); ctx.lineTo(-22, -84); ctx.moveTo(-40, -102); ctx.lineTo(-40, -66); }, outline || '#1a1a1a', 8);
    dot(42, -96, 10, glow);
    dot(64, -78, 10, '#ff8a5b');
    dot(24, -76, 8, '#8be9fd');
  } else if (kind === 'chip') {
    shape(() => ctx.roundRect(-56, -164, 112, 112, 14), fill);
    shape(() => ctx.roundRect(-30, -138, 60, 60, 8), glow, null);
    for (let i = 0; i < 5; i++) {
      const o = -40 + i * 20;
      line(() => { ctx.moveTo(o, -164); ctx.lineTo(o, -196); ctx.moveTo(o, -52); ctx.lineTo(o, -24); ctx.moveTo(-56, -140 + o + 40); ctx.lineTo(-88, -140 + o + 40); ctx.moveTo(56, -140 + o + 40); ctx.lineTo(88, -140 + o + 40); }, outline || fill, 5);
    }
    dot(0, -108, 14, '#ffffff', null);
  } else if (kind === 'atom') {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(0, -112);
      ctx.rotate((i * Math.PI) / 3 + t * 0.25);
      ctx.beginPath();
      ctx.ellipse(0, 0, 98, 36, 0, 0, Math.PI * 2);
      ctx.strokeStyle = i === 1 ? glow : (outline || fill);
      ctx.lineWidth = lw * 0.9;
      ctx.globalAlpha = 0.85;
      ctx.stroke();
      ctx.restore();
    }
    dot(0, -112, 24, fill);
    dot(0, -112, 12, glow, null);
    const ang = t * 1.1;
    dot(Math.cos(ang) * 98, -112 + Math.sin(ang) * 36, 9, glow);
    dot(Math.cos(ang + 2.2) * 70, -112 + Math.sin(ang + 0.9) * 68, 8, '#ffffff');
  } else if (kind === 'mic') {
    shape(() => ctx.roundRect(-30, -214, 60, 108, 30), fill);
    shape(() => ctx.roundRect(-18, -198, 8, 74, 4), glow, null);
    ctx.save();
    ctx.strokeStyle = outline || fill;
    ctx.lineWidth = lw * 1.1;
    ctx.beginPath();
    ctx.arc(0, -108, 56, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
    ctx.restore();
    line(() => { ctx.moveTo(0, -64); ctx.lineTo(0, -18); ctx.moveTo(-40, -14); ctx.lineTo(40, -14); }, outline || fill, 8);
    for (let i = 0; i < 3; i++) {
      const p = 0.5 + 0.5 * Math.sin(t * 2 + i);
      line(() => { ctx.moveTo(-78 - i * 16, -152 - i * 14); ctx.lineTo(-62 - i * 16, -152 - i * 14); ctx.moveTo(62 + i * 16, -152 - i * 14); ctx.lineTo(78 + i * 16, -152 - i * 14); }, glow, 4 + i * 1.5 + p * 2);
    }
  } else if (kind === 'trophy') {
    shape(() => { ctx.moveTo(-56, -210); ctx.lineTo(56, -210); ctx.quadraticCurveTo(52, -130, 0, -112); ctx.quadraticCurveTo(-52, -130, -56, -210); ctx.closePath(); }, fill);
    ctx.save();
    ctx.strokeStyle = outline || fill;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(-64, -178, 28, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(64, -178, 28, Math.PI * 1.5, Math.PI * 0.5); ctx.stroke();
    ctx.restore();
    shape(() => ctx.rect(-10, -116, 20, 48), fill);
    shape(() => ctx.roundRect(-46, -70, 92, 26, 8), fill);
    shape(() => ctx.roundRect(-62, -44, 124, 28, 8), fill);
    dot(0, -172, 16, glow, null);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      dot(Math.cos(a) * 84, -168 + Math.sin(a) * 84, 5 + Math.sin(t * 3 + i) * 1.5, glow, null);
    }
  } else {
    // spark / generic creative comet
    const R = 74 + Math.sin(t * 2.2) * 5;
    const star = () => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
        const rr = k % 2 ? R * 0.34 : R;
        const px = Math.cos(a) * rr, py = -124 + Math.sin(a) * rr;
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath();
    };
    shape(star, fill);
    dot(0, -124, R * 0.2, glow, null);
    dot(-74, -190, 9 + Math.sin(t * 3) * 2, glow);
    dot(78, -72, 7 + Math.cos(t * 2.6) * 2, glow);
    dot(66, -204, 5, '#ffffff', null);
    dot(-62, -52, 5, '#ffffff', null);
  }

  ctx.restore();
}

// Themed backdrop silhouette (replaces the old palace skyline). Drawn behind the
// hero motif at (x, baseY) with scale s.
export function drawBackdrop2D(ctx, subject, x, baseY, s, fill, outline, glow, t, rng, outlineW = 4) {
  const kind = normSubject(subject);
  let _s = 1234567;
  const r = typeof rng === 'function' ? rng : () => { _s = (_s * 16807) % 2147483647; return (_s - 1) / 2147483646; };
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  ctx.fillStyle = fill || 'rgba(0,0,0,0)';
  ctx.strokeStyle = outline || 'transparent';
  ctx.lineWidth = (outlineW || 4) / Math.max(0.2, s);
  ctx.globalAlpha = 0.88;
  const block = (bx, bw, bh) => {
    ctx.beginPath();
    ctx.rect(bx, -bh, bw, bh);
    ctx.fill();
    if (outline) ctx.stroke();
  };
  if (kind === 'city') {
    for (let i = 0; i < 9; i++) {
      const bw = 46 + r() * 46;
      const bh = 110 + r() * 210;
      const bx = -280 + i * 64;
      block(bx, bw, bh);
      if (glow) {
        ctx.save();
        ctx.fillStyle = glow;
        for (let wy = 22; wy < bh - 18; wy += 34) {
          for (let wx = 9; wx < bw - 12; wx += 22) {
            ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.3 + i + wy + wx));
            ctx.fillRect(bx + wx, -bh + wy, 9, 13);
          }
        }
        ctx.restore();
      }
    }
  } else if (['chip', 'atom', 'robot', 'planet', 'rocket'].includes(kind)) {
    // futuristic lab / space horizon: ringed arcs + low nodes
    if (glow) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = glow;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(0, -150 - i * 8, 260 - i * 38, 70 - i * 9, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (let i = 0; i < 6; i++) {
      const bx = -260 + i * 96;
      const bh = 46 + ((i * 37) % 5) * 16;
      block(bx, 58, bh);
      if (glow) {
        ctx.fillStyle = glow;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(bx + 24, -bh - 14, 8, 14);
      }
    }
  } else if (['book', 'leaf', 'palette'].includes(kind)) {
    // rolling hills + tufts
    ctx.beginPath();
    ctx.moveTo(-320, 0);
    for (let i = 0; i <= 8; i++) {
      const px = -320 + i * 80;
      const py = -48 - 34 * Math.sin(i * 0.9 + 0.6) - r() * 18;
      ctx.quadraticCurveTo(px - 40, py - 12, px, py);
    }
    ctx.lineTo(320, 0);
    ctx.closePath();
    ctx.fill();
    if (outline) ctx.stroke();
  } else if (kind === 'trophy' || kind === 'gamepad' || kind === 'chart' || kind === 'clapper') {
    // stage / studio back wall with light beams
    if (glow) {
      ctx.save();
      ctx.globalAlpha = 0.28 + 0.08 * Math.sin(t * 2);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(-250, 0); ctx.lineTo(-100, -330); ctx.lineTo(30, -330); ctx.lineTo(-120, 0);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(250, 0); ctx.lineTo(100, -330); ctx.lineTo(-30, -330); ctx.lineTo(120, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 5; i++) block(-280 + i * 118, 74, 36 + (i % 2) * 42);
  } else {
    // generic horizon with soft hills + stars/notes
    ctx.beginPath();
    ctx.moveTo(-320, 0);
    ctx.quadraticCurveTo(-160, -120, 0, -30);
    ctx.quadraticCurveTo(180, 50, 320, -70);
    ctx.lineTo(320, 0);
    ctx.closePath();
    ctx.fill();
    if (outline) ctx.stroke();
    if (glow) {
      ctx.fillStyle = glow;
      for (let i = 0; i < 9; i++) {
        const px = -280 + i * 68;
        const py = -120 - (i % 3) * 44 - 10 * Math.sin(t * 1.4 + i);
        ctx.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(t * 1.8 + i));
        ctx.beginPath();
        ctx.arc(px, py, 4 + (i % 2) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
