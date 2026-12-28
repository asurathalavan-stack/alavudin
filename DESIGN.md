# ALAVUDIN LAMP ERA — Design System (DESIGN.md)

> Single source of truth for how the studio looks and feels. Written in the
> `DESIGN.md` convention popularised by **awesome-design-md** and shaped by the
> **stitch-skills** `taste-design` anti-generic guardrails. Tokens here are also
> exported live at `GET /api/design` and rendered in Admin → Design & Skills.

## 1. Overview & Atmosphere

ALAVUDIN LAMP ERA is a local AI video studio dressed like a midnight Arabian
storyteller's workshop. It borrows the cinematic restraint of creative-tool
references (Runway, ElevenLabs, Suno, Framer): **one supplied artwork carries
the hero and sits behind every page**, the interface stays quiet, and a single
warm gold accent tells the user where to look next.

- **Mood:** midnight navy ink, warm brass gold, cool starlight blue as the
  secondary data colour. Dark by default; a warm paper light mode is available.
- **Density:** comfortable editorial spacing, generous card padding, serif
  titles over a humanist UI sans. No dashboard clutter.
- **Artwork:** only `/images/hero-reference.jpg` is used as site artwork — it is
  the fixed full-viewport background on every page (dark navy scrim / warm paper
  scrim in light mode) and the hero / reference showcase image. Every style
  thumbnail and scene preview is rendered live by the studio engine with its own
  theme subject.
- **Creation flow:** Home leads from the hero into a guided flow — 9 video type
  cards → matching sub-style cards with live previews → a prompt/URL composer
  with example, image/audio chips and one primary start action.

## 2. Color Tokens

| Token | Hex / value | Role |
|---|---|---|
| `--navy-950` | `#030816` | Deepest page base, hero scrim |
| `--navy-900` | `#06122c` | Mid-page gradient stop |
| `--navy-800` | `#0a1f4a` | Selection ink, dark stage |
| `--navy-700` | `#12306b` | Ambient radial glow |
| `--gold` | `#f6c453` | Single accent: CTAs, eyebrows, active nav, focus ring |
| `--gold-deep` | `#c98a12` | Accent gradient end |
| `--gold-soft` | `rgba(246,196,83,.16)` | Tinted pills, active states |
| `--blue` | `#4cc9f0` | Secondary data / WebGL badge |
| `--ink` | `#f4f7ff` | Primary text on dark |
| `--muted` | `#9fb3d9` | Secondary metadata only (not body copy) |
| `--surface` | `rgba(9,24,58,.72)` | Glass cards |
| `--border` | `rgba(246,196,83,.26)` | Accent hairline |
| `--border-soft` | `rgba(159,179,217,.18)` | Neutral divider |
| light canvas | `#fbf7ee` | Paper light-mode background |
| light ink / gold | `#17233f` / `#b97f14` | Light-mode text and accent |

Themes (`.data-theme`): **Arabian Gold** (default), Sapphire Magic, Emerald
Oasis, Rose Dusk, Amber Dusk. Themes swap the accent family; structure never
changes. No pure black `#000` surfaces.

## 3. Typography

| Role | Stack | Size / tracking |
|---|---|---|
| Hero title | `'Palatino Linotype', 'Book Antiqua', Georgia, serif` | `clamp(42px, 8vw, 92px)`, gold gradient clip |
| Page title | display serif | `clamp(26px, 3.4vw, 40px)` |
| Section heading | display serif | `18px–36px`, line-height 1.15 |
| Eyebrow | body sans, 700 | `11px`, uppercase, `0.22em` tracking, gold |
| Body | `'Segoe UI', Tahoma, Arial, sans-serif` | `15px / 1.5` |
| Code / keys | `Consolas, 'Cascadia Mono', monospace` | masked key hints, commands |

No web fonts are downloaded; the stack uses fonts already on the system so the
studio works fully offline.

## 4. Shape, Elevation & Layout

- Radius: cards `16px`, controls `10px`, pills `999px`.
- Shadow: one soft ambient `0 20px 60px rgba(0,0,0,.45)` for glass cards; no
  hard drop shadows.
- Container `min(1240px, 94vw)`, page rhythm `32px 0 64px`, card padding `20px`.
- Global canvas: the supplied artwork is fixed full-viewport behind every page
  with a mode-aware scrim (navy overlay in dark mode, warm paper overlay in
  light mode) so content always sits on a quiet, readable backdrop.
- Hero: full-bleed supplied artwork drifting slowly behind a direction-aware
  scrim; asymmetric split — text column left, artwork visible right.
- Guided creation flow below the hero: video-type carousel cards → sub-style
  cards with live previews → composer card with tabs, example, media chips and
  a single primary action.
- Sticky glass header (`68px`) with brand lamp mark, six nav destinations,
  language select, theme/mode toggle, provider chip.
- Mobile: single column below 768px, nav collapses behind the menu button.

## 5. Components

- **Buttons:** primary = gold gradient with dark ink; default = glass surface +
  accent border; ghost = transparent; danger = coral border/text. Hover lifts
  1px, active settles back. Disabled halves opacity.
- **Cards:** glass surface + gold hairline, serif `h3`, panel-title row with
  badges or actions.
- **Badges:** uppercase 11px pills: gold (default), blue (engine), green
  (ready/complete), amber (running), red (failed), gray (idle).
- **Inputs:** label above, hint below, gold border + soft ring on focus.
- **Chips:** duration presets, style category filters and composer media chips;
  active chip uses gold fill, dark text.
- **Flow cards:** video-type and sub-style cards reuse the glass surface + gold
  hairline; the active type/style shows `--gold` border and soft tint. Preview
  images are live engine stills (16:9), not stock illustrations.
- **Progress:** slim gold bar; live status uses a pulsing dot only while busy.
- **Empty / loading:** composed text with a spinner only for active loads.

## 6. Motion & Interaction

- Fast transitions `150ms`, standard `220ms`, transforms/opacity only.
- Hero artwork drifts with a slow `26s` alternate loop; cards lift 2px on
  hover; buttons lift 1px.
- **Every interactive control** gets a 2px gold `:focus-visible` ring with 2px
  offset; keyboard users get a "Skip to content" link.
- `@media (prefers-reduced-motion: reduce)` turns off drift, pulses and
  transitions.
- No neon glow spam, no infinite decorative spinners, no layout-shifting
  entrance animations.

## 7. Do's and Don'ts

**Do**
- Keep gold as the only accent (themes may swap its hue family).
- Use the supplied artwork as the global background / hero showcase and live
  engine previews for imagery.
- Let each style preview carry its own theme motif/backdrop; never reuse a
  single default subject across unrelated templates.
- Write UI copy plainly: what the button does, what state the project is in.
- Show real states from the API (queues, pre-flight checks, readiness).

**Don't**
- Don't add stock photos, AI-generated marketing images or icon packs.
- Don't introduce a second display font or download webfonts.
- Don't ship AI-cliché copy ("unleash", "seamless", "game-changer",
  "elevate", "delve", "tapestry", "at its core").
- Don't use pure black, default blue links, or equal 3-column marketing grids
  as the primary story layout.
- Don't copy pricing, credit, subscription or upgrade surfaces from reference
  products.

## 8. Guardrails (machine-readable)

Exported from `server/engine/designSystem.js` (`DESIGN_GUARDRAILS`) and shown in
Admin:

1. Visible gold focus ring on every interactive control.
2. Decorative motion off under `prefers-reduced-motion`.
3. Serif display + humanist sans UI + monospace keys; no downloaded fonts.
4. One accent family per theme.
5. No AI-slop copy, no pure black surfaces, no stock art.
6. Only `hero-reference.jpg` as site artwork: fixed background on every page plus the hero/reference showcase. Style previews render live with each style's own theme motif.
7. Body contrast ≥ 4.5:1 on navy; muted text for metadata only.
8. Micro-motion only: hero drift, 1–2px lifts, busy pulses.

## 9. Iteration Guide

When adding a screen or component:

1. Reuse existing tokens/classes in `client/src/styles.css`; add new tokens only
   if a theme must change them.
2. Check dark **and** light mode, plus one alternate theme.
3. Tab through it with a keyboard — focus ring must be visible.
4. Enable OS reduced motion — nothing decorative should still move.
5. Run `npm run build`, then `node scripts/e2e-integrations.mjs` and
   `node scripts/e2e-ui.mjs` before calling it done.

## 10. Sources & Attribution

- **awesome-design-md** (VoltAgent) — DESIGN.md format, token precision,
  cinematic creative-tool references analysed for inspiration (no brand assets
  or layouts copied).
- **stitch-skills** (Google Stitch skills, Apache-2.0) — `taste-design`
  guardrails: anti-generic rules, calibrated tokens, focus rings, micro-motion,
  reduced-motion discipline.
- **humanizer** (blader, MIT) — copywriting rules (`server/engine/humanizer.js`).
- **Claude-BugHunter** (elementalsouls) — web bug-class security review.
- **RenderForest `gen-ai-flow` + Whiteboard references** — UX flow studied with REA CLI
  and Playwright; only product/UI structure adopted (pricing, credits, subscriptions and
  paid surfaces excluded). See `docs/REA_REFERENCE_STUDY.md`.
- **superpowers** — verification-before-completion practice (`preflight.js`).
