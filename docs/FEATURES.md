# Features

## Home (`/`)
- **Supplied artwork as global backdrop:** `/images/hero-reference.jpg` is the fixed
  full-viewport background behind every page (dark navy scrim by default, warm paper scrim in
  light mode) and the full-screen hero background, drifting slowly behind a dark gradient.
- Heading **ALAVUDIN LAMP ERA**, tagline *Your Imagination. Our Magic. Infinite Possibilities.*,
  "Create Videos Up to 20 Minutes." and duration chips 30s / 1m / 2m / 4m / 5m / 8m / 10m /
  13m / 15m / 18m / 20m.
- Feature indicators: 100+ Video Styles · AI Powered Studio · Fast Rendering · MP4 Download.
- **CREATE YOUR VIDEO** opens the Studio with a New Project dialog already prefilled with the
  selected duration (and the chosen style if coming from the Styles page).
- **Guided Creation Flow** after the hero (from the RenderForest `gen-ai-flow` UX study; see
  `docs/REA_REFERENCE_STUDY.md`):
  - 9-card **video-type carousel** with live style counts — Whiteboard animation, UGC,
    Product promo, Music Video, Cinema, Animation, App promo, Comic book, Micro Drama.
  - Selecting a type opens the **sub-style picker** (styles mapped to that type, each with a
    live preview rendered in its own theme); a back control returns to the type carousel.
  - **Composer card**: `Prompt to video` / `URL to video` tabs, **Use example** quick-fill,
    optional **Add image** / **Add audio** uploads (attached audio becomes project music),
    and a single **Start Video** button that creates the project and opens the Studio.
  - Choosing Whiteboard with an empty prompt routes to the `/whiteboard` studio.
- "Alavudin's Magic Lamp" showcase uses the same supplied artwork only — no other image is
  displayed or generated for the site.
- Feature cards, workflow steps and call-to-action sections.

## Themes (`/themes`)
- Five complete CSS-variable themes: **Arabian Gold** (default, midnight navy + gold),
  Sapphire Magic, Emerald Oasis, Rose Dusk, Amber Dusk.
- Dark / light mode toggle in the header; choice saved to server preferences and restored
  on every visit.

## Video Styles (`/styles`)
- **116 styles**: 17 built-in engines + the **99-style lemo library** imported from
  `C:\Users\shan\lemo` (metadata + poster-derived palettes only) + unlimited user
  **My Styles**. Every thumbnail is rendered **live by the real scene engine**
  (`/api/styles/:id/preview?aspect=…`), not a static mockup:

| Engine | Built-in (17) | Lemo library (99) |
|---|---|---|
| WebGL (Three.js) | Arabian Nights (Signature), 3D Animation | 8 flavours: HD-2D, Brick Toy, Paper Pop-up, Tilt-shift, Low-poly Island, Glass Product, Memphis Diorama, Isometric Picture Book |
| Canvas 2D | 2D Animation, Anime, Cartoon, Cinematic, Comic Book, Documentary, Explainer, Infographic, Motion Graphics, Paper Cut, Pencil Sketch, Whiteboard | 91 styles across modes: `type` (9), `print` (11), `motion` (10), `doc` (2), `blueprint` (16), `ink` (9), `sketch` (2), `board` (6), `whiteboard` (1), `paper` (2), `comic` (3), `anime` (1), `flat` (2), `crt` (15), `cinematic` (2) |
| HyperFrames | OpenToonz Cel Animation, Pencil2D Hand-Drawn Sketch, HyperFrames Kinetic Engine | — |

- **Themed previews (no one-template-fits-all):** every style is mapped to its own theme
  subject (spark, rocket, robot, planet, product, clapper, book, palette, leaf, city, chart,
  gamepad, chip, atom, mic, trophy) and a matching demo scene, so previews show each style's
  own motif/backdrop instead of a generic lamp/palace/genie story. Each style also carries a
  `videoType` and `videoTypeLabel` (one of the 9 video types in the guided flow), exposed by
  `GET /api/styles`; `GET /api/video-types` returns the 9 groups with counts and style
  summaries.

- Lemo categories (15): Edit & Documentary, Painting & Illustration, Sketch & Board,
  Traditional Crafts, Print & Printmaking, Graphic & Type, Line Diagrams, Cartoons, Games,
  Film & Tape, Screens & Interfaces, Light & Lines, 3D & Miniature, Instruments & Evidence,
  Data & Maps.
- Each lemo style card shows its lemo number, uses, sample film reference and palette.
- Gallery controls: category chips (All / My Styles / Lemo Library / Built-in / each lemo
  category), search across name, description, uses and sample film, and live counts.
- **Make it yours**: clone any style into a custom style — edit name, description and 7
  palette colours; saved server-side in `data/customStyles.json` (category "My Styles");
  custom styles can be used for projects and deleted.
- "Use this style" creates a project with that style and opens the Studio; the New Project
  dialog has the same category filter + search for all 116+ styles.
- Style selection also informs AI script generation via each style's family, uses and
  sample-film metadata.

## Whiteboard (`/whiteboard`, style `whtb` / `WHTB`)
- Open-source **Inkplainer-OS** whiteboard animation maker (Apache 2.0) vendored under
  `client/public/whiteboard/` and embedded in an isolated iframe (also opens fullscreen at
  `/whiteboard/index.html`): multiple drawing/animation styles, layers, text layers, slicer,
  Animation/Drawing tabs, Smooth hand movement toggle, auto-saved projects via IndexedDB,
  and 720p–1440p MP4/WebM export + PNG final frame.
- Registered as style **Whiteboard (Inkplainer)** with code `WHTB` alongside the untouched
  99-style Lemo library (116 styles total: 17 built-in + 99 Lemo). Legacy projects using
  style id `whiteboard` are aliased to `whtb`.
- Google Fonts and `mp4-muxer` are vendored locally (`fonts.css`, `fonts/`, `mp4-muxer.mjs`);
  CSP overrides live in `server/index.js` and details are in `docs/INKPLAINER_WHITEBOARD.md`.
  Video export needs a secure context (`localhost` / `127.0.0.1` or HTTPS) because of WebCodecs.

## AI Chat (`/chat`)
- Streaming chat (SSE) with the active provider; multiple conversations saved on the server,
  create / rename / delete, model picker, plain-text rendering.
- Honest error message when the active provider has no API key.

## Admin (`/admin`)
- **API Settings** for Google Gemini, OpenRouter, Cohere, NVIDIA and Custom OpenAI-compatible
  endpoints: add / replace key, masked hint only (`••••1234`), remove key, choose active
  provider, pick default model, edit Custom base URL. Currently the active provider is
  **Custom API** pointing at the FCC local proxy (`http://127.0.0.1:8082/v1`, models
  listed by FCC), so AI works without adding a separate provider key.
- Test Connection, model list fetch, and per-provider key links.
- System tools panel live-probes FFmpeg, FFprobe, Chrome, edge-tts and Python; reports
  116 styles / 99 lemo styles.
- Runtime Preferences: default voice, rate, subtitle language, aspect, style.
- Media Library: uploaded music files (list / delete). No AI image generation anywhere.
- **Design & Skills** panel (bottom): the 5 integrated skill repos with what is used /
  excluded, live design tokens + guardrails from `/api/design`, and the security audit
  matrix + limits from `/api/security/status`.

## Studio (`/studio`, `/studio/:id`)
- Project sidebar: create project (title, language, style, aspect, duration, fps, idea),
  open, delete. Project cards show the poster of the first completed scene.
- Duration supports 30 s → 20 min (up to 60 fps; defaults 15 fps for speed).
- Aspect ratios 16:9, 9:16, 1:1; **Quality** option renders source (1280×720 / 720×1280 /
  960×960) or Full HD master frames (1920×1080 / 1080×1920 / 1440×1440).

### 1. Script tab
- Write an idea (or leave it and just generate), choose "Generate Script" →
  AI produces title, characters, scenes with narration, visual prompt, subject, camera
  move and mood.
- Up to 20 scenes one pass; longer videos use outline + batches of 10 scenes with
  continuation context, keeping character sheets consistent.
- Review/edit the script JSON, regenerate, or "Apply Script" to build scenes.
- "Enhance my idea" helper to expand short ideas.
- **🪶 Humanizer card** (when scenes exist): "Check naturalness" lints every scene narration
  against 26 AI-tell patterns (`POST /api/tools/humanize/check`), showing a 0–100 score,
  verdict, flagged scenes and per-pattern advice with examples; "Rewrite with AI" sends all
  narrations through the active provider under the Humanizer rules
  (`POST /api/projects/:id/humanize`), keeps facts/names/beats and reports before/after
  scores; rewritten scenes are invalidated for regeneration. Script, chat and enhance
  prompts also carry the Humanizer guardrails.

### 2. Scenes tab
- Scene cards with status (Pending / Generating / Completed / Failed), poster, duration,
  engine used (WebGL/Canvas), TTS engine, start time, narration and visual prompt.
- Sequential generation queue: **Generate All / Resume / Pause / Stop / Retry failed**.
- Only one scene renders at a time; progress shows phase (voiceover → frames) and frame count.
- Completed scenes are saved immediately and reused on re-run; editing narration/visuals
  invalidates only what changed.
- Per-scene **Edit** (title, narration, visual prompt, subject, camera, mood, characters),
  **Play** clip modal, **Regenerate**, **Delete**, **+ Add scene**.
- **🎞 Storyboard**: renders a live pre-visualisation grid of every scene in the current
  style (cached until scenes/style change), with re-render, per-frame preview and an
  **Open contact sheet** image (FFmpeg-composed grid).
- Live polling updates the current scene's progress without blocking the UI.

### 3. Characters tab
- Character continuity library per project: name, role, appearance, face, outfit, colors
  (outfit / skin / hair pickers), voice, personality, height factor.
- "Add character" and remove; saved to project and reused in every scene where the
  character is listed. Characters appear in rendered scenes with their outfit/skin/hair
  colors (WebGL cast members and Canvas figures).

### 4. Voice & Audio tab
- 309 edge-tts neural voices (English, Tamil, Hindi, Arabic, etc.) with language filter and
  preview playback. Rate (-50% … +50%) **and Pitch (−40 … +40 Hz, passed to edge-tts)**;
  pitch is part of the preview cache key and is applied when (re)generating voiceovers.
- Subtitles on/off (burned into final MP4 with word-level timings from TTS) with
  **⬇ Download SRT** and a **subtitle readability checker**: per-scene chars/sec, words/sec,
  cue count and warnings for dense narration, over-long cues, too-short/flash cues.
- Background music: **8 synthesized presets** — Arabian Nights Pad, Midnight Ambient,
  Golden Dawn, Pulse, Cinematic, Lullaby, Synthwave, Suspense — or uploaded media, or none;
  volume slider.
- **✨ Procedural transition SFX**: optional synthesized shimmer chime placed at every scene
  boundary (skipping scene 1), mixed under narration; no sampled audio files needed.
- Project summary: total duration, scene count, completed clips, readiness checks.

### 5. Final Render tab
- Render Final Video: concatenates clips, places per-scene voiceover, mixes music (+ SFX),
  **two-pass loudness mastering to −14 LUFS / −1.2 dBTP / LRA 11** with a **4× oversampled
  limiter** (−1.6 dBFS, automatic retry with lower ceilings if true peak exceeds −1 dBTP),
  builds and burns subtitles, optionally applies **style-aware film grain** and **Full HD
  1080p** output, encodes H.264 + AAC MP4.
- Render options: Quality (Source / Full HD 1080p), Film grain (Auto per style / Off /
  Subtle / Medium / Heavy), plus links to the storyboard contact sheet and SRT.
- Live progress bar and message from FFmpeg; cancel not required (short wait).
- In-app video player, **Download MP4**, render history (quality, grain, SFX, measured
  LUFS) and re-render after edits.
- **Pre-flight check** (verification-before-completion): 9 live checks from
  `GET /api/projects/:id/preflight` — story idea, script, all scenes rendered, narration,
  visual prompts, voiceover audio, subtitle readability, character continuity, duration vs
  target — each shown with pass / required-fail / recommendation state and a Re-run button.

## Platform
- Global fixed supplied artwork (`hero-reference.jpg`) behind every page with theme-aware
  dark/light scrims; the hero and `.reference-art` showcase keep the same supplied artwork.
- Header: logo, Home, Themes, Video Styles, Whiteboard, AI Chat, Admin, Studio, light/dark
  toggle, language selector (English / தமிழ் / العربية with RTL), and Profile popover (theme,
  language, mode shortcuts, storage info).
- Toast notifications, responsive layout, reduced-motion support, keyboard-friendly forms.
- Accessibility: "Skip to content" link, `<main id="main-content">` landmark, gold
  `:focus-visible` ring on controls; `prefers-reduced-motion` disables hero drift, pulses
  and transitions. Design tokens/guardrails live in `DESIGN.md` and `GET /api/design`.
- Local-first: all data in `data/`, API keys encrypted at rest (AES-256-GCM), never returned
  to the browser. Server listens on 127.0.0.1 only, with CSP/security headers, origin guard,
  rate limits, prototype-pollution scrub and upload allow-list (`server/security.js`).
- No AI image generation anywhere: scene frames, style previews and storyboard frames are
  all code-rendered by the deterministic WebGL/Canvas/HyperFrames engines.
- Reference study: `docs/REA_REFERENCE_STUDY.md` records the RenderForest `gen-ai-flow` and
  Whiteboard findings (pricing/subscriptions/credits explicitly excluded).
