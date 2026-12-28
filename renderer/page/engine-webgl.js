// WebGL (three.js) scene engine: a style-themed 3D hero motif, cast, particles.
// Deterministic: build(config) once, render(t) is a pure function of t.
// The motif is picked from the scene subject (see server/engine/styleThemes.js),
// so every WebGL template previews its own theme instead of one fixed lamp.

function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);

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

function radialTexture(THREE, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.45, outer);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function envTexture(THREE, renderer, pal) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, pal.sky?.[0] || '#0b132b');
  grd.addColorStop(0.42, pal.sky?.[1] || '#1c2541');
  grd.addColorStop(0.55, pal.accent || '#f6c453');
  grd.addColorStop(0.72, pal.sky?.[2] || '#3a506b');
  grd.addColorStop(1, '#02040a');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 256);
  // bright soft blobs from the style palette → coloured specular streaks
  g.fillStyle = pal.accent || '#f6c453';
  g.beginPath();
  g.ellipse(120, 118, 60, 18, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(380, 130, 80, 16, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = pal.glow || '#3ba7ff';
  g.beginPath();
  g.ellipse(250, 90, 40, 12, 0, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

function makeCastMember(THREE, ch, i) {
  const g = new THREE.Group();
  const outfit = new THREE.MeshStandardMaterial({ color: ch.outfitColor || '#7c3aed', roughness: 0.65, metalness: 0.1 });
  const skin = new THREE.MeshStandardMaterial({ color: ch.skinTone || '#e0ac69', roughness: 0.75 });
  const hair = new THREE.MeshStandardMaterial({ color: ch.hairColor || '#1f1300', roughness: 0.85 });
  const h = Math.max(1.7, Math.min(2.9, (Number(ch.heightFactor) || 1) * (i === 0 ? 2.55 : 2.35)));
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, h * 0.42, 6, 14), outfit);
  body.position.y = h * 0.36;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), skin);
  head.position.y = h * 0.8;
  g.add(head);
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hair);
  hairMesh.position.y = h * 0.83;
  g.add(hairMesh);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, h * 0.32, 4, 10), outfit);
    arm.position.set(sx * 0.38, h * 0.42, 0);
    arm.rotation.z = sx * 0.22;
    g.add(arm);
  }
  g.userData.h = h;
  return g;
}

// Builds a small 3D emblem for the subject, centred near the origin.
function buildMotif(THREE, subject, mats) {
  const g = new THREE.Group();
  const spinners = [];
  const add = (mesh, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    g.add(mesh);
    return mesh;
  };
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const sph = (r, mat, seg = 20) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(10, seg - 6)), mat);
  const cyl = (rt, rb, h, mat, seg = 20) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  const cone = (r, h, mat, seg = 20) => new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  const tor = (r, tube, mat, seg = 32) => new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, seg), mat);
  const oct = (r, mat) => new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), mat);

  switch (subject) {
    case 'rocket': {
      add(cyl(0.42, 0.46, 1.7, mats.paper), 0, 0.1, 0);
      add(cone(0.42, 0.95, mats.accent), 0, 1.42, 0);
      add(tor(0.26, 0.07, mats.accent), 0, 0.45, 0.44);
      add(sph(0.21, mats.glow), 0, 0.45, 0.42);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const fin = cone(0.3, 0.8, mats.accent, 4);
        fin.scale.set(1, 1, 0.35);
        add(fin, Math.sin(a) * 0.55, -0.55, Math.cos(a) * 0.55, 0, a, Math.PI);
      }
      const flame = cone(0.3, 1.0, mats.glowMat, 16);
      flame.position.set(0, -1.25, 0);
      flame.rotation.x = Math.PI;
      g.add(flame);
      spinners.push({ obj: flame, axis: 'y', speed: 2.2 });
      add(tor(0.62, 0.04, mats.accent), 0, 0.1, 0, Math.PI / 2);
      break;
    }
    case 'robot': {
      add(box(1.0, 1.15, 0.72, mats.accent), 0, -0.05, 0);
      add(box(0.9, 0.62, 0.64, mats.paper), 0, 0.9, 0);
      add(sph(0.11, mats.glow), -0.22, 0.95, 0.34);
      add(sph(0.11, mats.glow), 0.22, 0.95, 0.34);
      add(box(0.42, 0.07, 0.05, mats.dark), 0, 0.74, 0.34);
      add(cyl(0.03, 0.03, 0.36, mats.accent), 0, 1.38, 0);
      add(sph(0.09, mats.glow), 0, 1.58, 0);
      for (const sx of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.62, 4, 10), mats.accent);
        add(arm, sx * 0.68, 0.05, 0, 0, 0, sx * 0.18);
        add(box(0.3, 0.42, 0.38, mats.dark), sx * 0.27, -0.82, 0);
      }
      add(tor(0.2, 0.06, mats.glow), 0, 0.05, 0.38);
      break;
    }
    case 'planet': {
      add(sph(0.92, mats.accent, 32), 0, 0, 0);
      const ring = add(tor(1.48, 0.065, mats.glow, 64), 0, 0, 0, 1.18, 0.15, 0);
      spinners.push({ obj: ring, axis: 'z', speed: 0.25 });
      add(sph(0.2, mats.glow), 1.72, 0.5, 0.25);
      add(sph(0.1, mats.paper), -1.45, 0.85, -0.4);
      spinners.push({ obj: g.children[2], axis: 'y', speed: 0.6 });
      break;
    }
    case 'product': {
      add(cyl(1.25, 1.35, 0.22, mats.dark, 40), 0, -1.02, 0);
      add(box(1.0, 0.88, 1.0, mats.paper), 0, -0.15, 0);
      add(box(0.18, 0.9, 1.03, mats.accent), 0, -0.15, 0);
      add(box(1.03, 0.9, 0.18, mats.accent), 0, -0.15, 0);
      add(box(1.06, 0.18, 1.06, mats.accent), 0, 0.34, 0);
      for (const sx of [-1, 1]) {
        const bow = sph(0.2, mats.accent);
        bow.scale.set(1.4, 0.7, 0.9);
        add(bow, sx * 0.24, 0.56, 0, 0, 0, sx * 0.5);
      }
      add(oct(0.14, mats.glow), 0, 0.52, 0.54);
      break;
    }
    case 'clapper': {
      const c = new THREE.Group();
      const base = box(2.0, 1.15, 0.2, mats.paper);
      base.position.y = -0.1;
      c.add(base);
      for (let i = 0; i < 4; i++) {
        const stripe = box(0.34, 0.6, 0.22, i % 2 ? mats.paper : mats.accent);
        stripe.position.set(-0.75 + i * 0.5, -0.25, 0.01);
        stripe.rotation.z = -0.35;
        c.add(stripe);
      }
      const bar = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const s = box(0.3, 0.3, 0.24, i % 2 ? mats.paper : mats.accent);
        s.position.set(-0.82 + i * 0.41, 0, 0);
        s.rotation.z = -0.35;
        bar.add(s);
      }
      bar.position.set(0, 0.78, 0.01);
      bar.rotation.z = -0.18;
      c.add(bar);
      add(tor(0.32, 0.05, mats.glow), 0.35, -0.35, 0.14);
      add(c, 0, 0.15, 0);
      spinners.push({ obj: bar, axis: 'clap', base: -0.18 });
      break;
    }
    case 'book': {
      add(box(1.85, 0.14, 1.3, mats.accent), 0, -0.42, 0);
      for (const sx of [-1, 1]) {
        const page = box(0.84, 0.12, 1.16, mats.paper);
        add(page, sx * 0.44, -0.3, 0, 0, 0, sx * 0.1);
        const cover = box(0.9, 0.08, 1.24, mats.accent);
        add(cover, sx * 0.47, -0.4, 0, 0, 0, sx * 0.08);
      }
      add(box(0.12, 0.2, 1.28, mats.accent), 0, -0.4, 0);
      const bm = box(0.1, 0.04, 0.5, mats.glow);
      add(bm, 0.3, -0.16, -0.2, 0, 0, -0.1);
      add(oct(0.22, mats.glow), 0.25, 0.55, 0.1);
      spinners.push({ obj: g.children[g.children.length - 1], axis: 'spin', speed: 0.6 });
      break;
    }
    case 'palette': {
      add(cyl(1.3, 1.3, 0.16, mats.paper, 36), 0, -0.35, 0);
      const cols = [mats.accent, mats.glow, mats.ink, mats.accent];
      const pos = [[-0.65, 0.1], [0.05, 0.38], [0.72, 0.12], [0.45, -0.42], [-0.4, -0.45]];
      pos.forEach(([px, pz], i) => {
        const blob = sph(0.2, cols[i % cols.length]);
        blob.scale.y = 0.45;
        add(blob, px, -0.18, pz);
      });
      const brush = cyl(0.055, 0.07, 1.45, mats.dark);
      add(brush, 0.9, 0.55, -0.35, 0.35, 0, -0.55);
      const tip = cone(0.12, 0.32, mats.glow);
      add(tip, 1.28, -0.05, -0.52, 0.35, 0, -0.55 + Math.PI);
      break;
    }
    case 'leaf': {
      add(cyl(0.07, 0.11, 2.4, mats.accent), 0, 0.25, 0);
      const leafGeo = new THREE.SphereGeometry(0.5, 16, 12);
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(leafGeo, i % 2 ? mats.accent : mats.glowMat);
        leaf.scale.set(1.25, 0.5, 0.12);
        const side = i % 2 ? 1 : -1;
        const y = -0.5 + i * 0.4;
        add(leaf, side * 0.44, y, (i % 3 - 1) * 0.14, 0, side * 0.25, side * -0.5);
      }
      add(sph(0.22, mats.glow), 0, 1.5, 0);
      break;
    }
    case 'city': {
      const heights = [1.2, 2.4, 1.6, 3.1, 1.9, 2.6, 1.3];
      heights.forEach((h, i) => {
        const x = -2.1 + i * 0.7;
        const b = box(0.56, h, 0.7, i % 2 ? mats.accent : mats.dark);
        add(b, x, -1.05 + h / 2, 0);
        const wins = Math.floor(h / 0.42);
        for (let r = 0; r < wins; r++) {
          if ((i + r) % 2 === 0) continue;
          const win = box(0.18, 0.16, 0.02, mats.glow);
          add(win, x + (r % 2 ? 0.12 : -0.12), -0.82 + r * 0.42, 0.36);
        }
      });
      add(cyl(2.9, 3.0, 0.16, mats.dark, 40), 0, -1.06, 0);
      break;
    }
    case 'chart': {
      add(box(2.5, 0.12, 0.16, mats.accent), 0, -0.98, 0);
      add(box(0.12, 2.2, 0.16, mats.accent), -1.2, 0.1, 0);
      const bars = [[-0.75, 0.9, mats.accent], [-0.1, 1.6, mats.glowMat], [0.55, 2.25, mats.accent], [1.15, 1.25, mats.glowMat]];
      bars.forEach(([x, h, mat]) => add(box(0.42, h, 0.5, mat), x, -0.92 + h / 2, 0));
      const arrow = new THREE.Group();
      const shaft = box(1.9, 0.1, 0.1, mats.paper);
      const head = cone(0.26, 0.5, mats.paper, 4);
      head.rotation.z = Math.PI / 2;
      head.position.x = 1.05;
      arrow.add(shaft, head);
      arrow.position.set(0.15, 1.25, 0.35);
      arrow.rotation.z = 0.42;
      g.add(arrow);
      spinners.push({ obj: arrow, axis: 'bob', base: 1.25 });
      break;
    }
    case 'gamepad': {
      const body = box(1.9, 0.5, 0.8, mats.accent);
      add(body, 0, 0, 0);
      add(cyl(0.3, 0.34, 0.26, mats.accent), -0.95, -0.1, 0, Math.PI / 2);
      add(cyl(0.3, 0.34, 0.26, mats.accent), 0.95, -0.1, 0, Math.PI / 2);
      add(cyl(0.07, 0.07, 0.5, mats.dark), -0.55, 0, 0.42, Math.PI / 2);
      add(box(0.42, 0.14, 0.14, mats.dark), -0.55, 0.2, 0.42);
      add(box(0.14, 0.42, 0.14, mats.dark), -0.55, 0.2, 0.42);
      const btns = [[0.45, 0.3, mats.glowMat], [0.72, 0.05, mats.glowMat], [0.45, -0.18, mats.glowMat], [0.18, 0.05, mats.paper]];
      btns.forEach(([x, y, m]) => add(sph(0.11, m), x, y, 0.42));
      add(tor(0.28, 0.06, mats.glow), 0, 0.76, 0, Math.PI / 2);
      spinners.push({ obj: g.children[g.children.length - 1], axis: 'rope', speed: 0.8 });
      break;
    }
    case 'chip': {
      add(box(1.5, 0.28, 1.5, mats.dark), 0, 0, 0);
      add(box(0.95, 0.34, 0.95, mats.accent), 0, 0.04, 0);
      add(box(0.5, 0.4, 0.5, mats.glowMat), 0, 0.08, 0);
      const pinGeo = new THREE.BoxGeometry(0.12, 0.1, 0.3);
      for (let i = 0; i < 5; i++) {
        const o = -0.55 + i * 0.275;
        for (const [px, pz, rz] of [[o, 0.88, 0], [o, -0.88, Math.PI], [0.88, o, Math.PI / 2], [-0.88, o, -Math.PI / 2]]) {
          const pin = new THREE.Mesh(pinGeo, mats.glowMat);
          add(pin, px, 0, pz, 0, rz, 0);
        }
      }
      const ring = add(tor(1.18, 0.045, mats.glow, 48), 0, 0.05, 0, Math.PI / 2);
      spinners.push({ obj: ring, axis: 'z', speed: 0.5 });
      break;
    }
    case 'atom': {
      add(sph(0.36, mats.accent, 28), 0, 0, 0);
      add(sph(0.2, mats.glowMat, 20), 0, 0, 0);
      const ringGeo = new THREE.TorusGeometry(1.25, 0.045, 10, 64);
      const orbits = [];
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(ringGeo, mats.glowMat);
        ring.rotation.set(i === 0 ? Math.PI / 2 : 0.9, i === 1 ? Math.PI / 3 : 0.4, i * 0.8);
        g.add(ring);
        const e = sph(0.13, mats.paper);
        g.add(e);
        orbits.push({ ring, e });
      }
      spinners.push({ obj: { orbits }, axis: 'orbits', speed: 1.1 });
      break;
    }
    case 'mic': {
      add(cyl(0.36, 0.36, 1.25, mats.dark), 0, 0.35, 0);
      add(sph(0.46, mats.glowMat, 28), 0, 0.95, 0);
      add(tor(0.52, 0.06, mats.accent), 0, 0.48, 0, Math.PI / 2);
      add(box(0.5, 0.5, 0.5, mats.accent), 0, 0.42, 0.36, 0.4, 0.4, 0);
      add(cyl(0.08, 0.1, 0.9, mats.accent), 0, -0.55, 0);
      add(cyl(0.55, 0.65, 0.14, mats.accent, 32), 0, -1.02, 0);
      for (let i = 0; i < 3; i++) {
        const ring = add(tor(0.62 + i * 0.2, 0.035, mats.glow, 48), 0, 0.95 + i * 0.18, 0, Math.PI / 2);
        spinners.push({ obj: ring, axis: 'pulse', base: 1, phase: i * 0.8 });
      }
      break;
    }
    case 'trophy': {
      add(cyl(0.55, 0.68, 0.22, mats.dark, 32), 0, -0.92, 0);
      add(cyl(0.14, 0.2, 0.45, mats.accent), 0, -0.58, 0);
      add(cyl(0.6, 0.28, 0.95, mats.accent, 28), 0, 0.25, 0, 0, 0, 0);
      add(tor(0.46, 0.055, mats.glow), 0, 0.78, 0, Math.PI / 2);
      for (const sx of [-1, 1]) {
        const h = tor(0.34, 0.055, mats.accent);
        add(h, sx * 0.62, 0.38, 0, 0, Math.PI / 2);
      }
      add(oct(0.2, mats.glow), 0, 0.78, 0);
      spinners.push({ obj: g.children[g.children.length - 1], axis: 'spin', speed: 0.9 });
      break;
    }
    default: {
      // spark / creative star
      add(oct(0.95, mats.accent), 0, 0, 0);
      add(oct(0.5, mats.glowMat), 0, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const s = oct(0.14 + (i % 3) * 0.05, i % 2 ? mats.glowMat : mats.paper);
        add(s, Math.cos(a) * 1.55, Math.sin(a * 2) * 0.5, Math.sin(a) * 1.55);
        spinners.push({ obj: s, axis: 'spin', speed: 0.6 + i * 0.1 });
      }
      spinners.push({ obj: g.children[0], axis: 'turn', speed: 0.35 });
      spinners.push({ obj: g.children[1], axis: 'turn', speed: -0.5 });
      const halo = add(tor(1.75, 0.035, mats.glow, 64), 0, 0, 0, 1.2);
      spinners.push({ obj: halo, axis: 'z', speed: 0.3 });
      break;
    }
  }
  return { group: g, spinners };
}

export async function buildWebGL({ THREE, canvas, W, H, cfg }) {
  const pal = cfg.style.palette || {};
  const scene = cfg.scene || {};
  const styleId = String(cfg.style.id || '').toLowerCase();
  const variant = cfg.style.variant || (styleId.startsWith('lemo-') ? styleId.slice(5) : '');
  const rng = mulberry(cfg.seed || 7);
  // lemo 3D flavours: each imported WebGL style tweaks lighting, fog, material and camera.
  const VAR = {
    'hd-2d': { exp: 1.22, fog: 0.021, metal: 0.9, rough: 0.26, camY: 2.4, dist: 10.6 },
    'brick-toy': { exp: 1.4, fog: 0.018, metal: 0.15, rough: 0.42, camY: 2.9, dist: 10.2 },
    'paper-popup': { exp: 1.5, fog: 0.016, metal: 0.05, rough: 0.85, camY: 2.1, dist: 11.4 },
    'tilt-shift': { exp: 1.28, fog: 0.014, metal: 0.85, rough: 0.3, camY: 7.6, dist: 12.4 },
    'lowpoly-island': { exp: 1.2, fog: 0.02, metal: 0.3, rough: 0.55, camY: 4.2, dist: 11.6 },
    'glass-product': { exp: 1.3, fog: 0.012, metal: 0.98, rough: 0.06, camY: 2.2, dist: 9.6 },
    'memphis-diorama': { exp: 1.44, fog: 0.017, metal: 0.2, rough: 0.4, camY: 3.6, dist: 10.4 },
    'isometric-picture-book': { exp: 1.36, fog: 0.015, metal: 0.3, rough: 0.6, camY: 8.8, dist: 12.8 },
  };
  const V = VAR[variant] || { exp: 1.18, fog: 0.024, metal: 0.85, rough: 0.28, camY: 2.5, dist: 10.8 };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = V.exp;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const world = new THREE.Scene();
  world.fog = new THREE.FogExp2(new THREE.Color(pal.sky?.[0] || '#0b132b'), V.fog);
  world.environment = envTexture(THREE, renderer, pal);

  const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 240);

  // ---- backdrop sphere gradient -------------------------------------------------
  const skyGeo = new THREE.SphereGeometry(90, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      cTop: { value: new THREE.Color(pal.sky?.[0] || '#0b132b') },
      cMid: { value: new THREE.Color(pal.sky?.[1] || '#1c2541') },
      cBot: { value: new THREE.Color(pal.sky?.[2] || '#3a506b') },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader:
      'varying vec3 vP; uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cBot;' +
      'void main(){ float h = normalize(vP).y; vec3 c = h > 0.0 ? mix(cMid, cTop, pow(h,0.55)) : mix(cMid, cBot, pow(-h,0.6)); gl_FragColor = vec4(c,1.0); }',
  });
  world.add(new THREE.Mesh(skyGeo, skyMat));

  // ---- lights -------------------------------------------------------------------
  const accentCol = new THREE.Color(pal.accent || '#f6c453');
  const glowCol = new THREE.Color(pal.glow || '#3ba7ff');
  world.add(new THREE.HemisphereLight(new THREE.Color(pal.sky?.[2] || '#3a506b'), new THREE.Color(pal.sky?.[0] || '#0b132b'), 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 8, 6);
  world.add(key);
  const rim = new THREE.DirectionalLight(glowCol, 1.6);
  rim.position.set(-6, 4, -5);
  world.add(rim);
  const glowLight = new THREE.PointLight(accentCol, 22, 18, 2);
  glowLight.position.set(0, 1.9, 1.5);
  world.add(glowLight);

  // ---- stars --------------------------------------------------------------------
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = rng() * Math.PI * 2;
    const el = 0.12 + rng() * 1.35;
    const r = 55 + rng() * 12;
    starPos[i * 3] = Math.cos(a) * Math.cos(el) * r;
    starPos[i * 3 + 1] = Math.sin(el) * r * 0.9 + 4;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: accentCol, size: 0.45, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false,
    blending: THREE.AdditiveBlending, map: radialTexture(THREE, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0.25)'),
  });
  world.add(new THREE.Points(starGeo, starMat));

  // ---- ground platform -------------------------------------------------------------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 120),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.sky?.[1] || '#1c2541'), metalness: 0.8, roughness: 0.25, envMapIntensity: 1.3 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.2;
  world.add(ground);
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.6, 0.2, 48),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.sky?.[0] || '#0b132b'), metalness: 0.85, roughness: 0.2, envMapIntensity: 1.2 }),
  );
  dais.position.y = -1.1;
  world.add(dais);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(3.1, 0.045, 10, 72),
    new THREE.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.3 }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.98;
  world.add(halo);

  // ---- floating dust particles -------------------------------------------------------
  const dustCount = 260;
  const dustPos = new Float32Array(dustCount * 3);
  const dustBase = [];
  for (let i = 0; i < dustCount; i++) {
    dustBase.push({
      x: (rng() - 0.5) * 18,
      z: (rng() - 0.5) * 12 - 2,
      y0: rng() * 7,
      speed: 0.12 + rng() * 0.35,
      sway: 0.3 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
    });
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: glowCol, size: 0.085, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false,
    map: radialTexture(THREE, 'rgba(255,255,255,0.95)', 'rgba(120,180,255,0.35)'),
  });
  world.add(new THREE.Points(dustGeo, dustMat));

  // ---- themed hero motif ----------------------------------------------------------
  const subject = normSubject(scene.subject || cfg.style.subject || 'spark');
  const paperCol = new THREE.Color(pal.paper || '#fbfaf6');
  const inkCol = new THREE.Color(pal.ink || '#ffffff');
  const darkCol = new THREE.Color(pal.sky?.[0] || '#0b132b');
  const mats = {
    accent: new THREE.MeshStandardMaterial({ color: accentCol, metalness: Math.min(0.9, V.metal), roughness: V.rough }),
    glowMat: new THREE.MeshStandardMaterial({ color: glowCol, emissive: glowCol, emissiveIntensity: 1.15, metalness: 0.25, roughness: 0.3 }),
    glow: new THREE.MeshBasicMaterial({ color: glowCol }),
    paper: new THREE.MeshStandardMaterial({ color: paperCol, metalness: 0.15, roughness: Math.max(0.35, V.rough) }),
    dark: new THREE.MeshStandardMaterial({ color: darkCol, metalness: 0.55, roughness: 0.4 }),
    ink: new THREE.MeshStandardMaterial({ color: inkCol, metalness: 0.2, roughness: 0.5 }),
  };
  const { group: mot, spinners } = buildMotif(THREE, subject, mats);
  const motifRoot = new THREE.Group();
  motifRoot.add(mot);
  const groundLevel = {
    rocket: 0.9, robot: 0.03, product: 0.05, clapper: 0.0, palette: 0.0, leaf: -0.15,
    city: -0.02, chart: -0.02, book: -0.55, gamepad: 0.4, chip: 0.45, atom: 0.6,
    planet: 0.45, spark: 0.45, mic: 0.05, trophy: 0.05,
  };
  const lift = groundLevel[subject] ?? 0.35;
  motifRoot.position.set(0, lift, 0);
  world.add(motifRoot);

  // ---- cast (character continuity) ---------------------------------------------------
  const cast = [];
  const CAST_SLOTS = [[2.5, 1.2], [-2.5, 1.2], [1.7, -1.3], [-1.9, -1.1]];
  const castN = Math.min(3, (cfg.cast || []).length);
  (cfg.cast || []).slice(0, 3).forEach((ch, i) => {
    const m = makeCastMember(THREE, ch, i);
    world.add(m);
    const [sx, sz] = CAST_SLOTS[castN === 3 ? 3 - i === 3 ? 2 : i + 1 : i] || CAST_SLOTS[i] || [2.5, 1];
    cast.push({ m, x: sx, z: sz, phase: i * 1.7, height: ch.heightFactor || 1 });
  });

  const baseCamAng = ((cfg.seed % 100) / 100) * 0.8 - 0.4;
  const camText = String(scene.camera || '').toLowerCase();
  const hasCast = cast.length > 0;
  const aspect = W / H;
  const fit = aspect < 1 ? 1.9 : aspect < 1.2 ? 1.45 : 1;
  const spinSign = subject === 'city' || subject === 'chart' ? 0.35 : subject === 'book' ? 0.5 : 1;

  function render(t) {
    const u = t / Math.max(0.001, cfg.duration);

    // motif float + gentle rotation
    const bob = Math.sin(t * 0.9) * 0.12;
    motifRoot.position.y = (groundLevel[subject] ?? 0.35) + bob;
    mot.rotation.y = Math.sin(t * 0.3) * 0.35 + t * 0.12 * spinSign;
    if (subject === 'book') mot.rotation.x = -0.12 + Math.sin(t * 0.5) * 0.03;
    mot.rotation.z = Math.sin(t * 0.7) * 0.025;

    // per-motif moving parts
    for (const sp of spinners) {
      const o = sp.obj;
      if (sp.axis === 'turn') o.rotation.y = t * sp.speed;
      else if (sp.axis === 'spin') o.rotation.y = t * sp.speed;
      else if (sp.axis === 'z') o.rotation.z = t * sp.speed;
      else if (sp.axis === 'y') o.rotation.y = t * sp.speed;
      else if (sp.axis === 'clap') o.rotation.z = sp.base + Math.sin(t * 1.6) * 0.08;
      else if (sp.axis === 'bob') o.position.y = sp.base + Math.sin(t * 1.4) * 0.12;
      else if (sp.axis === 'rope') o.position.y = 0.76 + Math.sin(t * 1.2) * 0.16;
      else if (sp.axis === 'pulse') {
        const k = 1 + 0.14 * Math.sin(t * 2.2 + (sp.phase || 0));
        o.scale.set(k, k, k);
        o.position.y = 0.95 + ((sp.phase || 0) / 0.8) * 0.18;
      } else if (sp.axis === 'orbits') {
        for (let i = 0; i < o.orbits.length; i++) {
          const { ring, e } = o.orbits[i];
          ring.rotation.y = t * sp.speed * (i % 2 ? -1 : 1) + i * 1.1;
          const a = t * sp.speed * 1.6 + i * 2.1;
          const px = Math.cos(a) * 1.25, py = Math.sin(a) * 1.25;
          const v = new THREE.Vector3(px, py, 0).applyEuler(ring.rotation);
          e.position.copy(v);
        }
      }
    }

    // accent + glow light pulse
    glowLight.intensity = 20 + Math.sin(t * 2.4) * 6;
    glowLight.color.copy(accentCol);

    // dust
    for (let i = 0; i < dustCount; i++) {
      const d = dustBase[i];
      const y = (d.y0 + t * d.speed) % 7;
      dustPos[i * 3] = d.x + Math.sin(t * 0.5 + d.phase) * d.sway;
      dustPos[i * 3 + 1] = y - 1.0;
      dustPos[i * 3 + 2] = d.z + Math.cos(t * 0.4 + d.phase) * d.sway * 0.5;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.size = 0.075 + Math.sin(t * 2.4) * 0.012;

    // cast idle animation
    for (const c of cast) {
      c.m.position.set(c.x, -1.15 + Math.sin(t * 1.3 + c.phase) * 0.035, c.z);
      c.m.rotation.y = Math.sin(t * 0.5 + c.phase) * 0.2 - c.x * 0.06;
    }

    // camera
    let ang = baseCamAng + 0.1 * Math.sin(t * 0.18);
    let dist = V.dist * fit;
    let camY = V.camY + Math.sin(t * 0.24) * 0.35;
    if (/push|zoom|dolly/.test(camText)) dist = (V.dist + 1.0 - 1.8 * easeOut(clamp(u * 1.15))) * fit;
    if (/pan|orbit|arc/.test(camText)) ang = baseCamAng + (u - 0.5) * 0.75;
    if (variant === 'isometric-picture-book') ang = 0.72 + 0.06 * Math.sin(t * 0.2);
    if (variant === 'glass-product') ang = 0.28 + 0.16 * Math.sin(t * 0.25);
    if (subject === 'character' || hasCast) {
      ang *= 0.55;
      dist = Math.min(dist, 10.2 * fit);
      camY = Math.min(camY, 2.6);
    }
    camera.position.set(Math.sin(ang) * dist, camY, Math.cos(ang) * dist);
    camera.lookAt(0, 1.0, 0);

    starMat.opacity = 0.7 + 0.2 * Math.sin(t * 1.7);
    halo.rotation.z = t * 0.25;
    skyMat.uniforms.cTop.value.set(pal.sky?.[0] || '#0b132b');
    renderer.render(world, camera);
  }
  return { render };
}

// ---- DOM HUD helper shared by engines -----------------------------------------
export function setHud(cfg, visible) {
  const hud = document.getElementById('hud');
  if (!hud) return;
  if (!visible) {
    hud.style.display = 'none';
    return;
  }
  document.documentElement.style.setProperty('--u', Math.min(cfg.width, cfg.height) / 1080);
  hud.querySelector('.title').textContent = cfg.scene?.title || cfg.project?.title || '';
  hud.style.display = 'block';
  const kicker = hud.querySelector('.kicker');
  if (kicker) kicker.textContent = `${cfg.style?.name || 'STYLE'} · SCENE ${String((cfg.sceneIndex ?? 0) + 1).padStart(2, '0')}`;
}
