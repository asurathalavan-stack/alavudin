// Style themes + video types.
// Inspired by the RenderForest gen-ai-flow reference study (see
// docs/REA_REFERENCE_STUDY.md): every style belongs to one of nine practical
// video types and carries its own motif subject + demo scene, so no template
// ever falls back to a single "magic lamp" preview.

export const VIDEO_TYPES = [
  { id: 'whiteboard', label: 'Whiteboard animation', icon: '✏️', description: 'Doodle, line art, sketch and blueprint explainers.' },
  { id: 'ugc', label: 'UGC', icon: '📱', description: 'Handheld, documentary and found-footage energy.' },
  { id: 'product-promo', label: 'Product promo', icon: '📦', description: 'Clean 3D, glass, toy-brick and miniature product reveals.' },
  { id: 'music-clip', label: 'Music Video', icon: '🎵', description: 'Kinetic type, motion graphics and rhythm-driven visuals.', supportsCustomStyles: true },
  { id: 'cinematic', label: 'Cinema', icon: '🎥', description: 'Letterboxed drama, film grain and documentary storytelling.' },
  { id: 'cartoon', label: 'Animation', icon: '🧸', description: '2D toon, anime, paper-cut and painted illustration.', supportsCustomStyles: true },
  { id: 'app-promo', label: 'App promo', icon: '📲', description: 'Screens, HUDs, retro interfaces and data stories.' },
  { id: 'comic-book', label: 'Comic book', icon: '💥', description: 'Halftone, pop-art, printmaking and graphic-novel panels.' },
  { id: 'micro-drama', label: 'Micro Drama', icon: '🎭', description: 'Watercolor, ink wash, gilded and shadow-puppet tales.' },
];

export const VIDEO_SUBJECTS = [
  'spark', 'rocket', 'robot', 'planet', 'product', 'clapper', 'book', 'palette', 'leaf',
  'city', 'chart', 'gamepad', 'chip', 'atom', 'mic', 'trophy', 'character', 'landscape', 'nature', 'abstract',
];

export const VIDEO_TYPE_MAP = new Map(VIDEO_TYPES.map((v) => [v.id, v]));

const TYPE_ORDER = VIDEO_TYPES.map((v) => v.id);

// Each theme subject has its own demo scene for live previews.
export const THEME_SCENES = {
  spark: {
    title: 'A Spark of an Idea',
    narration: 'One bright spark turns into a full story.',
    visualPrompt: 'glowing spark orbiting in a dark creative studio',
    camera: 'slow push-in', mood: 'bright',
  },
  rocket: {
    title: 'Launch Day',
    narration: 'A tiny rocket climbs toward the morning sky.',
    visualPrompt: 'rocket launching from a launchpad with soft clouds',
    camera: 'slow push-in', mood: 'hopeful',
  },
  robot: {
    title: 'The Helpful Robot',
    narration: 'A small robot learns a brand-new skill.',
    visualPrompt: 'friendly robot in a bright workshop',
    camera: 'slow push-in', mood: 'curious',
  },
  planet: {
    title: 'Across the Rings',
    narration: 'A ringed planet drifts past distant stars.',
    visualPrompt: 'ringed planet and moons in deep space',
    camera: 'slow drift', mood: 'wonder',
  },
  product: {
    title: 'The New Arrival',
    narration: 'A carefully wrapped product takes centre stage.',
    visualPrompt: 'product box with ribbon on a studio pedestal',
    camera: 'slow push-in', mood: 'premium',
  },
  clapper: {
    title: 'Scene One, Take One',
    narration: 'The clapperboard snaps and the film begins.',
    visualPrompt: 'film clapperboard on a cinema set',
    camera: 'slow push-in', mood: 'cinematic',
  },
  book: {
    title: 'Once Upon a Page',
    narration: 'An open book turns a lesson into a story.',
    visualPrompt: 'open book with pages catching warm light',
    camera: 'slow push-in', mood: 'warm',
  },
  palette: {
    title: 'A Splash of Colour',
    narration: 'Brushes mix a fresh palette of ideas.',
    visualPrompt: 'artist palette and brush with bright paint',
    camera: 'slow push-in', mood: 'playful',
  },
  leaf: {
    title: 'Roots and Sunlight',
    narration: 'A young leaf unfurls toward the morning sun.',
    visualPrompt: 'green leaves swaying in soft sunlight',
    camera: 'slow push-in', mood: 'calm',
  },
  city: {
    title: 'The City Wakes',
    narration: 'Windows glow across the midnight skyline.',
    visualPrompt: 'city skyline at night with lit windows',
    camera: 'slow push-in', mood: 'electric',
  },
  chart: {
    title: 'Numbers That Speak',
    narration: 'A rising chart makes the trend clear at a glance.',
    visualPrompt: 'clean data chart with rising bars and an arrow',
    camera: 'slow push-in', mood: 'clear',
  },
  gamepad: {
    title: 'Press Start',
    narration: 'A pixel hero jumps into the next level.',
    visualPrompt: 'retro game controller floating in neon light',
    camera: 'slow push-in', mood: 'fun',
  },
  chip: {
    title: 'How It Works',
    narration: 'Lines and labels reveal the hidden mechanism.',
    visualPrompt: 'technical blueprint of a microchip and circuit traces',
    camera: 'slow push-in', mood: 'precise',
  },
  atom: {
    title: 'Inside the Atom',
    narration: 'Electrons trace bright orbits around the core.',
    visualPrompt: 'glowing atom with orbiting electrons',
    camera: 'slow push-in', mood: 'scientific',
  },
  mic: {
    title: 'Live From the Studio',
    narration: 'A clear voice carries the story to every listener.',
    visualPrompt: 'studio microphone with sound waves',
    camera: 'slow push-in', mood: 'confident',
  },
  trophy: {
    title: 'And the Winner Is',
    narration: 'Spotlights lift the trophy above the stage.',
    visualPrompt: 'golden trophy under stage spotlights',
    camera: 'slow push-in', mood: 'celebratory',
  },
};

function flavorOf(style) {
  const s = style || {};
  const v = String(s.variant || '').toLowerCase();
  if (v) return v;
  const id = String(s.id || '').toLowerCase();
  return id.startsWith('lemo-') ? id.slice(5) : '';
}

export function subjectForStyle(style) {
  const s = style || {};
  const id = String(s.id || '').toLowerCase();
  const v = flavorOf(style);
  const mode = String(s.mode || '').toLowerCase();
  const engine = String(s.engine || 'canvas').toLowerCase();

  if (engine === 'webgl') {
    if (v === 'glass-product' || v === 'brick-toy' || v === 'memphis-diorama' || v === 'tilt-shift') return 'product';
    if (v === 'lowpoly-island' || v === 'paper-popup' || v === 'isometric-picture-book') return 'leaf';
    if (id === 'arabian-night') return 'city';
    if (id === 'three-d') return 'planet';
    if (v === 'hd-2d') return 'rocket';
    return 'city';
  }
  if (mode === 'whiteboard') return 'book';
  if (mode === 'board') {
    if (v === 'chalk') return 'spark';
    if (v === 'stick' || v === 'sketchnote') return 'chart';
    if (v === 'tablet') return 'palette';
    return 'book';
  }
  if (mode === 'sketch') {
    if (v === 'colored') return 'leaf';
    if (v === 'wash') return 'city';
    return 'palette';
  }
  if (mode === 'blueprint') {
    if (['circuit', 'mechanism', 'model', 'teardown', 'assembly', 'iso', 'manual'].includes(v)) return 'chip';
    if (['satellite', 'transit', 'map', 'briefing'].includes(v)) return 'planet';
    if (v === 'lens') return 'atom';
    if (['plotter', 'telestrator'].includes(v)) return 'chart';
    return 'chip';
  }
  if (mode === 'comic') {
    if (v === 'history' || v === 'hose') return 'book';
    return 'spark';
  }
  if (mode === 'print') {
    if (['newsreel', 'montage', 'collage'].includes(v)) return 'mic';
    if (v === 'scratch') return 'clapper';
    if (['riso', 'halftone', 'pop', 'poster'].includes(v)) return 'product';
    if (['ukiyoe', 'woodcut', 'engraving'].includes(v)) return 'leaf';
    return 'palette';
  }
  if (mode === 'cartoon') return 'robot';
  if (mode === 'anime') return 'spark';
  if (mode === 'paper') return v === 'lantern' ? 'planet' : 'leaf';
  if (mode === 'flat') {
    if (v === 'explainer' || v === 'infographic') return 'chart';
    if (v === 'scifi' || v === 'opentoonz') return 'rocket';
    if (v === 'midcentury') return 'product';
    return 'rocket';
  }
  if (mode === 'ink') {
    if (['watercolor', 'sumi'].includes(v)) return 'leaf';
    if (v === 'impasto') return 'palette';
    if (v === 'crayon' || v === 'gilded' || v === 'puppet') return 'book';
    if (v === 'crayonworld') return 'planet';
    if (v === 'glass') return 'trophy';
    if (v === 'firefly') return 'spark';
    return 'palette';
  }
  if (mode === 'motion') {
    if (['neon', 'swiss', 'data'].includes(v)) return 'chart';
    if (['flow', 'zoom'].includes(v)) return 'planet';
    if (v === 'city') return 'city';
    if (v === 'bauhaus' || v === 'pictogram') return 'product';
    if (['spy', 'hyperframes'].includes(v)) return 'clapper';
    if (v === 'infographic' || v === 'dataviz') return 'chart';
    return 'spark';
  }
  if (mode === 'type') {
    if (v === 'screencast') return 'robot';
    if (v === 'silhouette') return 'palette';
    if (v === 'keynote' || v === 'countdown') return 'trophy';
    if (v === 'caption' || v === 'news') return 'mic';
    if (v === 'deco' || v === 'gameshow') return 'trophy';
    return 'mic';
  }
  if (mode === 'crt') {
    if (v === 'pixel' || v === 'pip') return 'gamepad';
    if (v === 'silent' || v === 'scratch' || v === 'desktop') return 'clapper';
    if (v === 'scope' || v === 'spreadsheet' || v === 'dataviz') return 'chart';
    if (v === 'hud' || v === 'scan' || v === 'xray' || v === 'thermal' || v === 'lidar') return 'atom';
    if (v === 'ascii') return 'robot';
    if (v === 'lighttable') return 'palette';
    if (v === 'dither') return 'planet';
    return 'robot';
  }
  if (mode === 'doc') return 'mic';
  if (mode === 'cinematic') return v === 'double' ? 'spark' : 'clapper';
  return 'spark';
}

export function videoTypeForStyle(style) {
  const s = style || {};
  const id = String(s.id || '').toLowerCase();
  const v = flavorOf(style);
  const mode = String(s.mode || '').toLowerCase();
  const engine = String(s.engine || 'canvas').toLowerCase();

  if (engine === 'webgl') {
    if (['glass-product', 'brick-toy', 'memphis-diorama', 'tilt-shift', 'hd-2d'].includes(v)) return 'product-promo';
    if (id === 'three-d' || id === 'arabian-night') return 'cinematic';
    return 'cartoon';
  }
  if (['whiteboard', 'board', 'sketch', 'blueprint'].includes(mode) || v === 'pencil2d') return 'whiteboard';
  if (['comic', 'print'].includes(mode)) return 'comic-book';
  if (['ink'].includes(mode)) return 'micro-drama';
  if (['motion', 'type'].includes(mode) || v === 'hyperframes') return 'music-clip';
  if (mode === 'cartoon' || mode === 'anime' || mode === 'paper' || mode === 'flat' || v === 'opentoonz') return 'cartoon';
  if (mode === 'crt') {
    if (['silent', 'scratch', 'lighttable', 'thermal', 'xray', 'scan'].includes(v)) return 'ugc';
    if (['pixel', 'dither'].includes(v)) return 'cartoon';
    return 'app-promo';
  }
  if (mode === 'doc') return ['dark', 'investigation'].includes(v) ? 'ugc' : 'cinematic';
  if (mode === 'cinematic') return ['backrooms', 'double'].includes(v) ? 'ugc' : 'cinematic';
  return 'cinematic';
}

export function themeForStyle(style) {
  const subject = subjectForStyle(style);
  const videoType = videoTypeForStyle(style);
  const demo = THEME_SCENES[subject] || THEME_SCENES.spark;
  const vt = VIDEO_TYPE_MAP.get(videoType) || VIDEO_TYPES[0];
  return {
    subject,
    videoType,
    videoTypeLabel: vt.label,
    preview: { ...demo, subject },
  };
}

export function previewForStyle(style) {
  const theme = themeForStyle(style);
  return {
    project: {
      id: 'preview',
      title: theme.preview.title,
      style: style.id,
      characters: [],
    },
    scene: {
      title: theme.preview.title,
      narration: theme.preview.narration,
      visualPrompt: theme.preview.visualPrompt,
      subject: theme.subject,
      camera: theme.preview.camera,
      mood: theme.preview.mood,
      characters: [],
    },
    theme,
  };
}

export function publicVideoTypes(styles = []) {
  const byType = new Map(TYPE_ORDER.map((id) => [id, []]));
  for (const s of styles) {
    const t = videoTypeForStyle(s);
    if (!byType.has(t)) byType.set(t, []);
    byType.get(t).push({ id: s.id, name: s.name, subject: subjectForStyle(s) });
  }
  return VIDEO_TYPES.map((v) => ({
    ...v,
    count: (byType.get(v.id) || []).length,
    styles: byType.get(v.id) || [],
  }));
}
