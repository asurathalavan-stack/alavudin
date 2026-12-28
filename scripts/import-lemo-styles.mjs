// Import the 99-style library metadata from the locally installed lemo-opuscar
// (C:\Users\shan\lemo) into server/engine/lemoStyles.json.
//
// - Metadata (name, category, film, description, use cases) comes from
//   styleboard/catalog.json + styles/<slug>/style.json.
// - Palettes are extracted from each style's poster.jpg (only colours, no images
//   are copied). Previews in ALAVUDIN are rendered by our own WebGL/Canvas engine.
// - Each style is mapped to one of our real procedural render modes.
//
// Run: node scripts/import-lemo-styles.mjs [lemoDir]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEMO = path.resolve(process.argv[2] || process.env.LEMO_DIR || 'C:\\Users\\shan\\lemo');
const STYLE_DIR = path.join(LEMO, 'styles');
const CATALOG = path.join(LEMO, 'styleboard', 'catalog.json');
if (!fs.existsSync(CATALOG)) {
  console.error('lemo catalogue not found at', CATALOG);
  process.exit(1);
}

// slug -> [engine, mode, variant]
const MAP = {
  // 01 Edit & Documentary
  'caption-news': ['canvas', 'type', 'caption'],
  newsreel: ['canvas', 'print', 'newsreel'],
  countdown: ['canvas', 'type', 'countdown'],
  'city-symphony': ['canvas', 'motion', 'city'],
  'visual-investigation': ['canvas', 'doc', 'investigation'],
  'kino-montage': ['canvas', 'print', 'montage'],
  telestrator: ['canvas', 'blueprint', 'telestrator'],
  'news-package': ['canvas', 'type', 'news'],
  // 02 Painting & Illustration
  'crayon-book': ['canvas', 'ink', 'crayon'],
  watercolor: ['canvas', 'ink', 'watercolor'],
  impasto: ['canvas', 'ink', 'impasto'],
  'urban-sketch': ['canvas', 'sketch', 'wash'],
  'colored-pencil': ['canvas', 'sketch', 'colored'],
  // 03 Sketch & Board
  'one-line': ['canvas', 'board', 'oneline'],
  whiteboard: ['canvas', 'whiteboard', ''],
  chalkboard: ['canvas', 'board', 'chalk'],
  sketchnote: ['canvas', 'board', 'sketchnote'],
  'stick-explainer': ['canvas', 'board', 'stick'],
  'ipad-sketch': ['canvas', 'board', 'tablet'],
  'marker-paper': ['canvas', 'board', 'marker'],
  // 04 Traditional Crafts
  'ink-wash': ['canvas', 'ink', 'sumi'],
  'shadow-puppet': ['canvas', 'ink', 'puppet'],
  ukiyoe: ['canvas', 'print', 'ukiyoe'],
  'papercut-red': ['canvas', 'paper', 'papercut'],
  'paper-lantern': ['canvas', 'paper', 'lantern'],
  'stained-glass': ['canvas', 'ink', 'glass'],
  'gilded-illumination': ['canvas', 'ink', 'gilded'],
  // 05 Print & Printmaking
  risograph: ['canvas', 'print', 'riso'],
  'halftone-dossier': ['canvas', 'print', 'halftone'],
  woodcut: ['canvas', 'print', 'woodcut'],
  engraving: ['canvas', 'print', 'engraving'],
  'silkscreen-poster': ['canvas', 'print', 'poster'],
  'printed-long-take': ['canvas', 'print', 'scratch'],
  'pop-art': ['canvas', 'print', 'pop'],
  'vintage-collage': ['canvas', 'print', 'collage'],
  // 06 Graphic & Type
  'swiss-motion': ['canvas', 'motion', 'swiss'],
  'spy-titles': ['canvas', 'motion', 'spy'],
  'art-deco': ['canvas', 'type', 'deco'],
  'pictogram-motion': ['canvas', 'motion', 'pictogram'],
  'bauhaus-shapes': ['canvas', 'motion', 'bauhaus'],
  'flat-space-explainer': ['canvas', 'motion', 'zoom'],
  'text-flash-cuts': ['canvas', 'type', 'flash'],
  'silhouette-rhythm': ['canvas', 'type', 'silhouette'],
  // 07 Line Diagrams
  blueprint: ['canvas', 'blueprint', ''],
  'iso-infographic': ['canvas', 'blueprint', 'iso'],
  teardown: ['canvas', 'blueprint', 'teardown'],
  'hardcore-info': ['canvas', 'blueprint', 'cutaway'],
  'precise-mechanism': ['canvas', 'blueprint', 'mechanism'],
  'instruction-manual': ['canvas', 'blueprint', 'manual'],
  'pen-plotter': ['canvas', 'blueprint', 'plotter'],
  'assembly-line-diagram': ['canvas', 'blueprint', 'assembly'],
  // 08 Cartoons
  'rubber-hose': ['canvas', 'comic', 'hose'],
  'cel-anime-80s': ['canvas', 'anime', 'cel80'],
  'scifi-toon': ['canvas', 'flat', 'scifi'],
  'midcentury-toon': ['canvas', 'flat', 'midcentury'],
  'comic-history': ['canvas', 'comic', 'history'],
  'manga-panels': ['canvas', 'comic', 'manga'],
  // 09 Games
  'pixel-rpg': ['canvas', 'crt', 'pixel'],
  'hd-2d': ['webgl', '', ''],
  microgame: ['canvas', 'crt', 'hud'],
  'game-show': ['canvas', 'type', 'gameshow'],
  // 10 Film & Tape
  'ascii-crt': ['canvas', 'crt', 'ascii'],
  'silent-film': ['canvas', 'crt', 'silent'],
  backrooms: ['canvas', 'cinematic', 'backrooms'],
  'scratch-film': ['canvas', 'crt', 'scratch'],
  'double-exposure': ['canvas', 'cinematic', 'double'],
  // 11 Screens & Interfaces
  'dark-keynote': ['canvas', 'type', 'keynote'],
  'living-screencast': ['canvas', 'type', 'screencast'],
  'hologram-hud': ['canvas', 'crt', 'hud'],
  'desktop-flythrough': ['canvas', 'crt', 'desktop'],
  spreadsheet: ['canvas', 'crt', 'spreadsheet'],
  'one-bit-dither': ['canvas', 'crt', 'dither'],
  // 12 Light & Lines
  'circuit-board': ['canvas', 'blueprint', 'circuit'],
  'firefly-pointillism': ['canvas', 'ink', 'firefly'],
  'flow-field': ['canvas', 'motion', 'flow'],
  'oscilloscope-math': ['canvas', 'crt', 'scope'],
  'neon-tubes': ['canvas', 'motion', 'neon'],
  // 13 3D & Miniature
  'brick-toy': ['webgl', '', ''],
  'paper-popup': ['webgl', '', ''],
  'tilt-shift': ['webgl', '', ''],
  'lowpoly-island': ['webgl', '', ''],
  'glass-product': ['webgl', '', ''],
  'memphis-diorama': ['webgl', '', ''],
  'isometric-picture-book': ['webgl', '', ''],
  'crayon-world': ['canvas', 'ink', 'crayonworld'],
  // 14 Instruments & Evidence
  'satellite-briefing': ['canvas', 'blueprint', 'satellite'],
  'briefing-board': ['canvas', 'blueprint', 'briefing'],
  'lidar-survey': ['canvas', 'crt', 'scan'],
  microscope: ['canvas', 'blueprint', 'lens'],
  'archive-lighttable': ['canvas', 'crt', 'lighttable'],
  'security-xray': ['canvas', 'crt', 'xray'],
  'dark-documentary': ['canvas', 'doc', 'dark'],
  'thermal-camera': ['canvas', 'crt', 'thermal'],
  // 15 Data & Maps
  dataviz: ['canvas', 'motion', 'dataviz'],
  'white-model': ['canvas', 'blueprint', 'model'],
  'data-physical': ['canvas', 'motion', 'data'],
  'transit-map': ['canvas', 'blueprint', 'transit'],
  'map-explainer': ['canvas', 'blueprint', 'map'],
  'pip-simulation': ['canvas', 'crt', 'pip'],
};

const PY = path.join(LEMO, '.venv', 'Scripts', 'python.exe');
const pyExe = fs.existsSync(PY) ? PY : 'py';
const pyCode = `
import json, sys, os
from PIL import Image
root = sys.argv[1]
out = {}
for slug in sorted(os.listdir(root)):
    p = os.path.join(root, slug, 'poster.jpg')
    if not os.path.isfile(p):
        continue
    try:
        im = Image.open(p).convert('RGB').resize((64, 36))
        q = im.quantize(colors=8, method=Image.Quantize.MEDIANCUT)
        pal = q.getpalette()[:24]
        counts = sorted(q.getcolors(), reverse=True)
        cols = []
        for cnt, idx in counts:
            r, g, b = pal[idx*3:idx*3+3]
            cols.append(((r, g, b), cnt))
        def lum(c): return 0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2]
        def sat(c): return max(c) - min(c)
        def dist(a, b): return sum((x-y)**2 for x,y in zip(a,b)) ** 0.5
        def mix(a, b, k): return tuple(int(round(a[i]*(1-k) + b[i]*k)) for i in range(3))
        def hx(c): return '#%02x%02x%02x' % tuple(max(0, min(255, int(v))) for v in c)
        by_l = sorted(cols, key=lambda x: lum(x[0]))
        dark = by_l[0][0]; mid = by_l[len(by_l)//2][0]; light = by_l[-1][0]
        avg = sum(lum(c)*n for c,n in cols) / max(1, sum(n for _,n in cols))
        acc = max(cols, key=lambda x: (sat(x[0])/255.0) * ((lum(x[0])/255.0)**1.2 + 0.08))[0]
        if sat(acc) < 45 or lum(acc) < 80:
            cands = [c for c,_ in cols if sat(c) >= 45 and lum(c) >= 80]
            acc = max(cands, key=lambda c: sat(c)) if cands else ((246,196,83) if avg <= 135 else (180,83,9))
        cands2 = [c for c,_ in cols if dist(c, acc) > 75 and lum(c) > 55]
        glow = max(cands2, key=lambda c: sat(c)*0.6 + lum(c)*0.4) if cands2 else mix(acc, (255,255,255), 0.45)
        if avg <= 135:
            if lum(acc) < 115: acc = mix(acc, (255,255,255), 0.45)
            if lum(glow) < 125: glow = mix(glow, (255,255,255), 0.5)
            if dist(acc, glow) < 45: glow = mix(acc, (59,167,255), 0.55)
        else:
            if lum(acc) > 180: acc = mix(acc, (0,0,0), 0.35)
            if lum(glow) > 210: glow = mix(glow, acc, 0.4)
        ink = '#12151f' if avg > 135 else '#ffffff'
        paper = hx(light) if avg > 135 else '#f3ede1'
        out[slug] = {'sky': [hx(dark), hx(mid), hx(light)], 'accent': hx(acc), 'glow': hx(glow), 'ink': ink, 'paper': paper}
    except Exception as e:
        pass
print(json.dumps(out))
`;
const r = spawnSync(pyExe, ['-c', pyCode, STYLE_DIR], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
if (r.status !== 0) {
  console.error('palette extraction failed:', r.stderr || r.error);
  process.exit(1);
}
const palettes = JSON.parse(r.stdout);

const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const styles = [];
const missing = [];
for (const row of catalog) {
  const metaFile = path.join(STYLE_DIR, row.slug, 'style.json');
  const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : row;
  const m = MAP[row.slug];
  if (!m) {
    missing.push(row.slug);
    continue;
  }
  const [engine, mode, variant] = m;
  const palette = palettes[row.slug] || { sky: ['#0b132b', '#1c2541', '#3a506b'], accent: '#f6c453', glow: '#3ba7ff', ink: '#ffffff', paper: '#fbfaf6' };
  const uses = meta.uses || row.uses || [];
  const name = meta.en || row.en;
  const category = meta.category_en || meta.cat_en || row.cat_en || 'Styles';
  const film = meta.film || row.film || '';
  const filmLine = meta.line || row.line || '';
  const description = `${name} — a ${category} look rendered in real time${uses.length ? ', built for ' + uses.join(', ').toLowerCase() : ''}.`;
  styles.push({
    id: 'lemo-' + row.slug,
    lemoSlug: row.slug,
    num: row.num,
    name,
    nameCn: row.cn || meta.cn || '',
    category,
    engine,
    mode: mode || null,
    variant: variant || null,
    description,
    uses,
    film,
    filmLine,
    lemo: true,
    aspects: ['16:9', '9:16', '1:1'],
    palette,
    promptFragment: `${name} visual style (${category}) — ${description}${filmLine ? ' Visual direction inspired by the short film “' + film + '”: ' + filmLine : ''} Render entirely in code, no stock footage, no text watermarks.`,
  });
}
if (missing.length) {
  console.error('Unmapped lemo styles:', missing.join(', '));
  process.exit(1);
}
const outFile = path.join(ROOT, 'server', 'engine', 'lemoStyles.json');
fs.writeFileSync(outFile, JSON.stringify(styles, null, 1));
console.log(`Imported ${styles.length} lemo styles → ${outFile}`);
const byMode = {};
for (const s of styles) byMode[`${s.engine}${s.mode ? ':' + s.mode : ''}`] = (byMode[`${s.engine}${s.mode ? ':' + s.mode : ''}`] || 0) + 1;
console.log(JSON.stringify(byMode));
