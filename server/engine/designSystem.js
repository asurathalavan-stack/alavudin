// Design system tokens + guardrails.
// Source of truth for humans/agents: DESIGN.md (root). This module exposes the
// same tokens to the UI at /api/design so the Admin page can show them.
// Format follows awesome-design-md DESIGN.md convention; guardrails follow
// stitch-skills "taste-design" (no generic gradients/neon, strict type scale,
// focus rings, reduced-motion support, hardware-accelerated micro-motion).

export const DESIGN_TOKENS = {
  name: 'ALAVUDIN LAMP ERA',
  atmosphere:
    'Midnight cinema: deep navy ink, one warm gold accent, cool starlight blue for secondary data. Reads like a film title card, not a SaaS dashboard.',
  colors: {
    'navy-950': '#030816',
    'navy-900': '#06122c',
    'navy-800': '#0a1f4a',
    'navy-700': '#12306b',
    gold: '#f6c453',
    'gold-deep': '#c98a12',
    'gold-grad': 'linear-gradient(180deg, #ffe9a8 0%, #f6c453 38%, #d4951c 100%)',
    blue: '#4cc9f0',
    'blue-deep': '#1a6fd4',
    ink: '#f4f7ff',
    muted: '#9fb3d9',
    surface: 'rgba(9, 24, 58, 0.72)',
    'surface-2': 'rgba(14, 34, 78, 0.70)',
    border: 'rgba(246, 196, 83, 0.26)',
    'border-soft': 'rgba(159, 179, 217, 0.18)',
    'light-canvas': '#fbf7ee',
    'light-ink': '#17233f',
    'light-gold': '#b97f14',
  },
  typography: {
    display: "'Palatino Linotype', 'Book Antiqua', Georgia, 'Times New Roman', serif",
    body: "'Segoe UI', Tahoma, Arial, sans-serif",
    mono: "Consolas, 'Cascadia Mono', monospace",
    scale: {
      eyebrow: '11px / 700 / 0.22em tracking / uppercase',
      body: '15px / 1.5 line-height',
      h3: '18px / 1.15 line-height / 0.03em tracking',
      pageTitle: 'clamp(26px, 3.4vw, 40px)',
      heroTitle: 'clamp(42px, 8vw, 92px)',
    },
  },
  shape: { radius: '16px', radiusSm: '10px', pill: '999px' },
  spacing: { container: 'min(1240px, 94vw)', pagePadding: '32px 0 64px', cardPadding: '20px' },
  motion: {
    fast: '150ms',
    standard: '220ms',
    micro: 'hero drift 26s ease-in-out infinite alternate; card lift 2px on hover; pulse on live status only',
    rules: ['transform/opacity only', 'honour prefers-reduced-motion', 'no glow spam, no infinite spinners outside loading states'],
  },
};

export const DESIGN_GUARDRAILS = [
  { id: 'focus', rule: 'Every interactive control shows a visible gold focus-visible ring (2px, 2px offset).' },
  { id: 'reduced-motion', rule: 'All decorative motion is disabled under prefers-reduced-motion: reduce.' },
  { id: 'type', rule: 'Serif display for titles, humanist sans for UI, monospace for keys/commands. No new fonts downloaded.' },
  { id: 'one-accent', rule: 'Gold is the single accent; theme variants swap the accent family, nothing else.' },
  { id: 'no-slop', rule: 'No emoji-in-headings additions, no equal 3-column marketing grids without hierarchy, no pure black (#000) surfaces, no stock AI clichés in UI copy.' },
  { id: 'artwork', rule: 'Only hero-reference.jpg is used as site artwork: fixed background on every page plus the hero/reference showcase. Style previews render live with each style’s own theme motif.' },
  { id: 'contrast', rule: 'Body text on navy must stay ≥ 4.5:1; muted text is for secondary metadata only.' },
  { id: 'micro-motion', rule: 'Hero artwork drifts slowly; buttons/cards lift 1–2px; everything respects reduced motion.' },
];

export const DESIGN_SOURCES = [
  { repo: 'awesome-design-md', role: 'DESIGN.md structure, token precision, cinematic creative-tool references (runwayml, elevenlabs, suno, framer)' },
  { repo: 'stitch-skills', role: 'taste-design anti-generic guardrails, focus/loading/empty-state rules, reduced-motion & micro-motion discipline' },
];

export function designPayload() {
  return { tokens: DESIGN_TOKENS, guardrails: DESIGN_GUARDRAILS, sources: DESIGN_SOURCES, designDoc: '/DESIGN.md' };
}
