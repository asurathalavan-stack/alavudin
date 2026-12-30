// Video style registry.
//
// Every style listed here is backed by a real renderer configuration used by
// renderer/sceneEngine.js (WebGL or Canvas2D) or by the AI-art pipeline.
// Adding a style = adding one entry. Nothing is listed unless it renders.
//
// inspiredBy: names a locally installed tool this style takes cues from.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { get, save } from '../store.js';
import { subjectForStyle, videoTypeForStyle, VIDEO_TYPE_MAP } from './styleThemes.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const BUILTIN_STYLES = [
  {
    id: 'arabian-night',
    name: 'Arabian Nights (Signature)',
    category: '3D / Signature',
    engine: 'webgl',
    description: 'Midnight-blue city skyline with glowing gold windows, starfields and drifting particles in real-time WebGL.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#050b1f', '#0d2148', '#1b3a6b'], accent: '#f6c453', glow: '#3ba7ff', ink: '#ffffff' },
    promptFragment: 'Arabian Nights-inspired midnight navy city, metallic gold accents, glowing windows, cool blue light, floating golden dust, ultra detailed, volumetric light',
  },
  {
    id: 'three-d',
    name: '3D Animation',
    category: '3D Animation',
    engine: 'webgl',
    description: 'Cinematic WebGL world: floating ringed planet, particles, drifting camera and stylised cast.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#04070f', '#14264a', '#3a6ea5'], accent: '#ffd166', glow: '#4cc9f0', ink: '#f8f9fa' },
    promptFragment: '3D animation render, cinematic lighting, soft global illumination, shallow depth of field, high polish',
  },
  {
    id: 'whtb',
    code: 'WHTB',
    name: 'Whiteboard (Inkplainer)',
    category: '2D Animation',
    engine: 'canvas',
    mode: 'whiteboard',
    tool: '/whiteboard',
    inspiredBy: 'Inkplainer-OS (Apache 2.0)',
    description: 'Inkplainer open-source whiteboard studio: layers, text, slicer, smooth hand movement, and 720p-1440p MP4/WebM export.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { paper: '#fbfaf6', ink: '#1d2433', accent: '#dc2626', glow: '#16a34a' },
    promptFragment: 'whiteboard explainer style, hand drawn black marker lines on white board, simple doodle icons, marker hand animation',
  },
  {
    id: '2d-animation',
    name: '2D Animation',
    category: '2D Animation',
    engine: 'canvas',
    mode: 'flat',
    description: 'Flat vector characters and scenes with springy motion.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#ffe8c9', '#ffd6a5', '#ffb4a2'], accent: '#ef476f', glow: '#118ab2', ink: '#073b4c' },
    promptFragment: '2D flat vector animation, clean shapes, bold colors, playful composition',
  },
  {
    id: 'cartoon',
    name: 'Cartoon',
    category: '2D Animation',
    engine: 'canvas',
    mode: 'cartoon',
    description: 'Thick outlines, saturated colours, bouncy squash-and-stretch action.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#7bdff2', '#b2f7ef', '#eff7f6'], accent: '#ff006e', glow: '#ffbe0b', ink: '#1b1b3a' },
    promptFragment: 'cartoon illustration, thick outlines, bright saturated colours, expressive characters',
  },
  {
    id: 'anime',
    name: 'Anime',
    category: '2D Animation',
    engine: 'canvas',
    mode: 'anime',
    description: 'Cel-shaded gradients, sunset tones, speed lines and dramatic skies.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#2b1055', '#7597de', '#ffb86b'], accent: '#ff6b9d', glow: '#ffd166', ink: '#fff5f7' },
    promptFragment: 'anime key visual, cel shading, dramatic sunset sky, detailed background, vibrant colours',
  },
  {
    id: 'paper-cut',
    name: 'Paper Cut Animation',
    category: 'Craft & Art',
    engine: 'canvas',
    mode: 'paper',
    description: 'Layered paper shapes with soft drop shadows and parallax.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#f4ede4', '#e9d8c4', '#dcc3a6'], accent: '#c1440e', glow: '#e9c46a', ink: '#3a2e25' },
    promptFragment: 'paper cut-out art, layered craft paper, soft shadows, textured paper, handmade diorama',
  },
  {
    id: 'pencil-sketch',
    name: 'Pencil Sketch',
    category: 'Craft & Art',
    engine: 'canvas',
    mode: 'sketch',
    description: 'Graphite hatching, paper grain and sketchy line boiling.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#f2f0ea', '#e6e3db', '#d6d2c8'], accent: '#3d3d3d', glow: '#6b6b6b', ink: '#222222' },
    promptFragment: 'pencil sketch, graphite hatches, rough shading, sketchbook paper texture',
  },
  {
    id: 'comic-book',
    name: 'Comic Book',
    category: 'Graphic',
    engine: 'canvas',
    mode: 'comic',
    description: 'Halftone dots, ink panels, punchy captions and action bursts.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#ffd60a', '#ff9f1c', '#e63946'], accent: '#e63946', glow: '#3a86ff', ink: '#0a0a0a' },
    promptFragment: 'comic book panel, halftone dots, bold ink lines, dynamic action, vivid colours',
  },
  {
    id: 'motion-graphics',
    name: 'Motion Graphics',
    category: 'Graphic',
    engine: 'canvas',
    mode: 'motion',
    description: 'Kinetic shapes, bold typography and smooth easing transitions.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#0d0d1a', '#151531', '#232350'], accent: '#7c5cff', glow: '#00d4ff', ink: '#ffffff' },
    promptFragment: 'motion graphics, kinetic typography, geometric shapes, gradient background, premium design',
  },
  {
    id: 'cinematic',
    name: 'Cinematic',
    category: 'Film',
    engine: 'canvas',
    mode: 'cinematic',
    description: 'Anamorphic letterbox, teal-orange grade, film grain and slow push-ins.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#0b132b', '#1c2541', '#3a506b'], accent: '#ff9f1c', glow: '#5bc0be', ink: '#f4f1de' },
    promptFragment: 'cinematic film still, anamorphic lens, teal and orange grade, dramatic rim light, film grain',
  },
  {
    id: 'documentary',
    name: 'Documentary',
    category: 'Film',
    engine: 'canvas',
    mode: 'doc',
    description: 'Natural palette, lower thirds and archive-style framing.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#dfe7ef', '#b9c8d8', '#8fa6bd'], accent: '#c0392b', glow: '#2c3e50', ink: '#1b2631' },
    promptFragment: 'documentary photograph, natural light, authentic scene, editorial composition',
  },
  {
    id: 'explainer',
    name: 'Explainer',
    category: 'Education',
    engine: 'canvas',
    mode: 'flat',
    variant: 'explainer',
    description: 'Friendly icons, numbered steps and clear callout cards.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#f0f9ff', '#dff3ff', '#c7ebff'], accent: '#2563eb', glow: '#f59e0b', ink: '#0f172a' },
    promptFragment: 'explainer video illustration, clean icons, soft pastel background, flat design',
  },
  {
    id: 'infographic',
    name: 'Infographic',
    category: 'Education',
    engine: 'canvas',
    mode: 'motion',
    variant: 'infographic',
    description: 'Animated bars, counters and data panels built from the narration.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#f8fafc', '#eef2ff', '#e0e7ff'], accent: '#4f46e5', glow: '#10b981', ink: '#111827' },
    promptFragment: 'infographic design, data visualisation, clean charts, modern minimal layout',
  },
  {
    id: 'opentoonz',
    name: 'OpenToonz Cel Animation',
    category: '2D Animation',
    engine: 'hyperframes',
    mode: 'flat',
    variant: 'opentoonz',
    description: 'Classic cel-animation colour holds, multi-plane parallax, 12fps on-twos motion and X-sheet frame timing.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#fff3e0', '#ffe0b2', '#ffcc80'], accent: '#bf360c', glow: '#ffb300', ink: '#3e2723' },
    promptFragment: 'traditional cel animation frame, painted background, ink and paint, hand-drawn charm',
    inspiredBy: 'OpenToonz',
  },
  {
    id: 'pencil2d',
    name: 'Pencil2D Hand-Drawn Sketch',
    category: 'Craft & Art',
    engine: 'hyperframes',
    mode: 'sketch',
    variant: 'pencil2d',
    description: 'Frame-by-frame hand-drawn sketch animation with warm paper grain, boiling lines and onion-skin ghost frames.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { paper: '#faf6ec', ink: '#1e293b', accent: '#2563eb', glow: '#dc2626' },
    promptFragment: 'hand-drawn 2D sketch animation, onion skin frame boil, clean marker lines on warm sketchbook paper',
    inspiredBy: 'Pencil2D',
  },
  {
    id: 'hyperframes',
    name: 'HyperFrames Kinetic Engine',
    category: 'Graphic',
    engine: 'hyperframes',
    mode: 'motion',
    variant: 'hyperframes',
    description: 'Code-driven HTML/CSS/SVG kinetic title cards, perspective neon grids and frame-accurate motion timelines.',
    aspects: ['16:9', '9:16', '1:1'],
    palette: { sky: ['#07070a', '#111118', '#1c1c2b'], accent: '#00e5ff', glow: '#ff2e93', ink: '#ffffff' },
    promptFragment: 'kinetic typography composition, neon accents on dark grid, editorial layout, motion frame',
    inspiredBy: 'HyperFrames',
  },
];

// ---- 99-style library imported from the locally installed lemo-opuscar toolkit --
// Metadata + extracted palettes only (see scripts/import-lemo-styles.mjs); every
// style renders through our own WebGL/Canvas engines, no images are copied.
function loadLemoStyles() {
  try {
    const file = process.env.ALE_LEMO_STYLES_FILE || path.join(HERE, 'lemoStyles.json');
    const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}
export const LEMO_STYLES = loadLemoStyles();

// Built-in 16 + imported lemo library. Custom "make it yours" styles live in the
// store (data/customStyles.json) and are merged in by allStyles().
export const STYLES = [...BUILTIN_STYLES, ...LEMO_STYLES];
const STYLE_MAP = new Map(STYLES.map((s) => [s.id, s]));

export function customStyles() {
  try {
    const list = get('customStyles');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function allStyles() {
  return [...STYLES, ...customStyles()];
}

// Older projects saved the previous built-in whiteboard style as "whiteboard".
const LEGACY_STYLE_ALIASES = { whiteboard: 'whtb' };
const resolveStyleId = (id) => LEGACY_STYLE_ALIASES[String(id || '')] || String(id || '');

export function getStyle(id) {
  const key = resolveStyleId(id);
  return allStyles().find((s) => s.id === key) || STYLE_MAP.get('arabian-night');
}

export function styleExists(id) {
  const key = resolveStyleId(id);
  return allStyles().some((s) => s.id === key);
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const hexOr = (v, f) => (HEX_RE.test(String(v || '')) ? String(v).toLowerCase() : f);

// "Make a style your own": clone any base style's renderer config and override
// its palette, name and prompt guidance. Stored locally in the user's library.
export function createCustomStyle(input = {}) {
  const list = get('customStyles');
  const base = allStyles().find((s) => s.id === input.baseStyle) || STYLE_MAP.get('arabian-night');
  const bp = base.palette || {};
  const p = input.palette || {};
  const sky = Array.isArray(p.sky) ? p.sky : [];
  const palette = {
    sky: [
      hexOr(sky[0], hexOr(bp.sky?.[0], '#0b132b')),
      hexOr(sky[1], hexOr(bp.sky?.[1], '#1c2541')),
      hexOr(sky[2], hexOr(bp.sky?.[2], '#3a506b')),
    ],
    accent: hexOr(p.accent, hexOr(bp.accent, '#f6c453')),
    glow: hexOr(p.glow, hexOr(bp.glow, '#3ba7ff')),
    ink: hexOr(p.ink, hexOr(bp.ink, '#ffffff')),
    paper: hexOr(p.paper, hexOr(bp.paper, '#fbfaf6')),
  };
  const name = String(input.name || `${base.name} — My Remix`).trim().slice(0, 60) || 'My Custom Style';
  const description = String(input.description || `A custom remix of ${base.name} with your own palette.`).trim().slice(0, 260);
  const id = 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const style = {
    id,
    name,
    category: 'My Styles',
    engine: base.engine,
    mode: base.mode || null,
    variant: base.variant || null,
    description,
    aspects: ['16:9', '9:16', '1:1'],
    palette,
    promptFragment:
      String(input.promptFragment || '').trim().slice(0, 600) ||
      `${name}: a customised ${base.name} look. ${description} Palette: accent ${palette.accent}, glow ${palette.glow}. Render entirely in code.`,
    inspiredBy: `Based on ${base.name}`,
    custom: true,
    baseStyle: base.id,
    createdAt: new Date().toISOString(),
  };
  list.unshift(style);
  save('customStyles');
  return style;
}

export function deleteCustomStyle(id) {
  const list = get('customStyles');
  const i = list.findIndex((s) => s.id === id);
  if (i < 0) return false;
  list.splice(i, 1);
  save('customStyles');
  return true;
}

export function publicStyles() {
  return allStyles().map((s) => {
    const videoType = videoTypeForStyle(s);
    const vt = VIDEO_TYPE_MAP.get(videoType);
    return {
      id: s.id,
      code: s.code || null,
      name: s.name,
      category: s.category,
      description: s.description,
      aspects: s.aspects,
      engine: s.engine || 'ai-art',
      mode: s.mode || null,
      variant: s.variant || null,
      tool: s.tool || null,
      inspiredBy: s.inspiredBy || null,
      palette: s.palette,
      lemo: Boolean(s.lemo),
      num: s.num || null,
      uses: s.uses || [],
      sampleFilm: s.film || null,
      cn: s.nameCn || null,
      custom: Boolean(s.custom),
      baseStyle: s.baseStyle || null,
      videoType,
      videoTypeLabel: vt ? vt.label : 'Cinema',
      subject: subjectForStyle(s),
    };
  });
}
