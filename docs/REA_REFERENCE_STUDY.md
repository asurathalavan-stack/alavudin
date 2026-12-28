# REA Reference Study — Video Creation Flow (Pricing Excluded)

**Date:** 2026-12-25
**Source studied:**
- User-supplied reference screenshots (6 images: 4 Renderforest `gen-ai-flow` UI screenshots + 2 Whiteboard Explainer composition references)
- Reference URL: `https://www.renderforest.com/home/gen-ai-flow?referrer=homepage_ai_tools`

> **Strict exclusion rule:** No pricing, subscriptions, credits, discount banners, upgrade gates,
> payment flows, account-bound assets, or paid backend endpoints were reverse-engineered,
> captured, copied, or implemented.

## Method & Evidence

- REA MCP was not connected; the study used the installed **REA CLI** (`rea.cmd` v6.10.1) for
  project-relevant static inspection and **Playwright + system Chrome** for a live capture of
  the public `gen-ai-flow` page (the RenderForest page is slow/flaky, so the capture was
  combined with the user-supplied screenshots).
- Evidence artifacts are kept outside the project in
  `C:\Users\shan\AppData\Local\Temp\opencode\rea-rf\`:
  `capture-evidence.json`, `rf2.png`, `rf2.json`, `rf9-api.json`, `rf-live.txt`, `rf-live.html`.
- Only product / UI / render-flow behaviour was extracted. Tariff, credit, subscription and
  account/paid endpoints were ignored by scope rule.

---

## 1. Observed Product Flow

### A. Video Type → Sub-Style → Prompt Flow (`gen-ai-flow`)
1. **Top-level Video Type Carousel (9 categories):**
   - `Whiteboard animation`
   - `UGC`
   - `Product promo`
   - `Music Video`
   - `Cinema`
   - `Animation`
   - `App promo`
   - `Comic book`
   - `Micro Drama`
2. **Drill-down Sub-Style Picker:**
   - Selecting a video type switches the carousel to **Back / Change type** + matching sub-styles.
   - Each card shows a **live rendered preview**.
3. **Composer Card:**
   - Mode toggle: **Prompt to video** / **URL to video** (URL mode lets the user paste a topic/article URL or brief).
   - **Use example** quick-fill link.
   - Optional reference chips: **Add image** / **Add audio**.
   - Single primary **Start / Generate** action button.
4. **Render capabilities observed in the image-style API/UI:**
   - Aspect ratios `16:9`, `1:1`, `9:16`; `720` / `1080` quality.
   - First / last frame, up to 9 reference images, up to 3 audio inputs, voiceover.
   - Prompt length up to 20,000 characters; custom styles.

### B. Whiteboard Explainer Visual Grammar (from Whiteboard reference images)
- Pure off-white `#FAFAFA` board with subtle dot grid and marker-tray feel.
- Hierarchy: **hand-drawn icon / character on left** → **bold headline + red sketchy underline** →
  **concise subtitle** → **3–4 boxed visual callouts / checklists / charts**.
- Hand-drawn black marker outlines with selective pastel/accent highlighter fills (red, blue, green, yellow).
- Progressive SVG `stroke-dashoffset` reveal with a hand holding a black dry-erase marker
  tracking the active path and text baseline.

---

## 2. What Was Adopted Inside ALAVUDIN LAMP ERA

| Observed feature | Implemented locally | Files |
|---|---|---|
| 9 video types carousel | Nine local video types grouped from all 116 styles with live style counts: Whiteboard animation (28), UGC (10), Product promo (5), Music Video (22), Cinema (4), Animation (16), App promo (7), Comic book (15), Micro Drama (9). Exposed at `GET /api/video-types` and inside `GET /api/styles`. | `server/engine/styleThemes.js`, `server/index.js`, `client/src/components/CreateFlow.jsx`, `client/src/pages/Home.jsx` |
| Drill-down sub-style picker | Selecting a type filters local styles mapped to that type; cards show engine, theme subject and live rendered preview; back/change-type returns to the type carousel. | `client/src/components/CreateFlow.jsx` |
| Prompt / URL composer | Prompt-to-video and URL-to-video tabs; URL mode wraps the pasted URL/brief into the project idea. `Use example` fills a type-specific example prompt. Optional `Add image` / `Add audio` upload via `POST /api/media/upload` (attached audio becomes project music when applicable). | `client/src/components/CreateFlow.jsx` |
| Single start action | `Start Video` creates a project with the chosen sub-style and selected duration, then opens `/studio/:id?tab=script&fresh=1`. When Whiteboard is chosen with an empty prompt it routes to the local `/whiteboard` studio. | `client/src/components/CreateFlow.jsx`, `client/src/pages/WhiteboardPage.jsx` |
| Per-style themed previews | Every style gets a normalized theme **subject** (spark, rocket, robot, planet, product, clapper, book, palette, leaf, city, chart, gamepad, chip, atom, mic, trophy) and a matching demo scene. Preview route renders that scene through the real engine, so no template falls back to one lamp/genie story. | `server/engine/styleThemes.js`, `server/index.js`, `renderer/page/motifs.js`, `renderer/page/engine-canvas.js`, `renderer/page/engine-webgl.js` |
| Standalone Whiteboard Explainer studio | `/whiteboard` embeds `client/public/whiteboard-animator.html`: SVG stroke reveal, marker cursor, 6 layouts, Tamil & English voiceover, 16:9 record view. | `client/src/pages/WhiteboardPage.jsx`, `client/public/whiteboard-animator.html` |
| Custom styles in relevant types | `music-clip` and `cartoon` video types are flagged `supportsCustomStyles`, matching the observed custom-style affordance. | `server/engine/styleThemes.js` |
| Supplied artwork as studio backdrop | `hero-reference.jpg` is the fixed full-viewport background on every page (dark and light overlays), while the hero and the single `.reference-art` showcase keep the supplied image. | `client/src/styles.css`, `client/src/pages/Home.jsx` |

### Local-engine mapping (not copied)
- Local previews are rendered deterministically by the built-in engines: Canvas2D
  (`engine-canvas.js` + `motifs.js` motif/backdrop drawing), Three.js WebGL
  (`engine-webgl.js` themed 3D motif per subject), and the HyperFrames-style engine
  (`engine-hyperframes.js`). Preview stills are cached under
  `data/cache/style-<id>-<aspect>.jpg` (for example `style-arabian-night-16x9.jpg`, 7-day TTL).
- Prompt length, reference-image/audio counts and first/last frame options from RenderForest's
  generative image/video API were **not** copied: this studio has no generative image/video
  model, so its existing local script/narration/visual-prompt limits and deterministic renderer
  remain in force.

---

## 3. What Was Explicitly Excluded
- Pricing tables, plan comparisons, checkout/payment screens
- `50% OFF` countdown / promotional banners
- Credit counters, coin balances, subscription gates, upgrade modals
- Account-bound, auth-gated or paid API endpoints (including the observed image-style/model APIs
  used only to understand UI capability labels)
- Proprietary third-party branding, logos, fonts, sample videos, or copied code/assets

---

## 4. Verification (2026-12-25)

- All **116 style previews** (17 built-in + 99 lemo) rendered successfully through
  `/api/styles/:id/preview?aspect=16:9`; live-warmed cache has 0 missing files.
  Sampled outputs (arabian-night, three-d, lemo-glass-product, lemo-hd-2d, whiteboard,
  lemo-paper-popup, lemo-isometric-picture-book, etc.) show their own themed motifs/backdrops
  with no lamp/palace/genie template.
- `node scripts/check.mjs` — all checks passed (`Styles: 116 implemented`).
- `node scripts/e2e-lemo.mjs` — all lemo integration checks passed (116 styles, 99 lemo,
  custom style create/delete 116→117→116, 99 lemo previews served from cache, storyboard,
  readability, SRT).
- `node scripts/e2e-ui.mjs` — UI E2E TEST PASSED (45 PASS / 0 FAIL): guided flow present,
  116-style gallery, 99 Lemo Library, themed preview, chat live reply (FCC proxy started
  temporarily for this check and closed afterwards), themes/light-dark/language, zero console
  or page errors, zero failed network requests.
- `node scripts/verify.mjs` — VERIFY PASSED; `node scripts/e2e-integrations.mjs` —
  INTEGRATION E2E PASSED (live humanize rewrite skipped because FCC was off).
- Flow & whiteboard Playwright smoke — PASS: 9 type cards, Product promo drill-down opened
  6 sub-style cards, Use example filled the product example, URL tab switched its placeholder,
  and Whiteboard with an empty prompt routed to `/whiteboard` with the embedded iframe
  loaded; zero console/page/network errors (screenshots in `data/cache/ui-shots/`).

This study documents **UX structure and visual flow observed from supplied screenshots, the
live page capture, and REA CLI analysis**. All styles, previews, and renders in ALAVUDIN LAMP
ERA run locally through the built-in engines and FFmpeg.
