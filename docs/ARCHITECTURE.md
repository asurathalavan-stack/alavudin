# Architecture

ALAVUDIN LAMP ERA is a single-process, local-first application: one Node/Express server
serves the JSON API, the built React SPA, and an internal frame-renderer. All state is
plain JSON files under `data/`, so a project can be backed up or moved by copying the
`alavudin` folder.

```
alavudin/
├─ server/                 Express API + engine (Node ESM)
│  ├─ index.js             all HTTP routes, SSE chat, static client serving
│  ├─ config.js            ports, dirs, limits, aspect sizes incl. dimsFor(aspect, quality)
│  ├─ crypto.js            AES-256-GCM vault + id helpers
│  ├─ store.js             atomic JSON collections under data/ (incl. customStyles)
│  ├─ tools.js             live probe of ffmpeg/ffprobe/chrome/python/edge-tts
│  ├─ providers/           gemini, openrouter, cohere, nvidia, custom (OpenAI-compatible)
│  └─ engine/
│     ├─ projects.js       project CRUD, dirs, timeline, invalidation, default voice.pitch/sfx/renderOptions
│     ├─ scriptGen.js      AI script: one-pass (≤20 scenes) or outline + 10-scene batches
│     ├─ queue.js          sequential scene queue: pause / resume / stop / retry (uses dimsFor + pitch)
│     ├─ tts.js            edge-tts synthesis (voice, rate, pitch) + SRT word timings + SAPI fallback
│     ├─ subtitles.js      scene words → global SRT cues + checkReadability() report
│     ├─ sceneRenderer.js  per-frame screenshot renderer + renderStoryboardStill() + makeContactSheet()
│     ├─ music.js          8 procedural music presets + procedural SFX chime track (FFmpeg)
│     ├─ finalRender.js    concat + mix + 2-pass loudnorm master + limiter + grain + subtitles → MP4
│     ├─ styles.js         116-style registry: 17 built-in + 99 lemo-imported + custom CRUD
│     ├─ styleThemes.js    style → motif subject + one of 9 video types + themed preview scene
│     ├─ lemoStyles.json   99 lemo styles: id, name, category, mode/variant, uses, film, palette
│     └─ prompts.js        system/user prompts; style context includes uses / sample film / family
├─ renderer/page/           deterministic renderer page contract (served internally)
│  ├─ index.html           full-screen canvas host + HUD overlay
│  ├─ scene.js             bootstrap: reads /config.json, picks webgl / canvas / hyperframes, exposes window.render(t)
│  ├─ engine-webgl.js      Three.js world: themed 3D motif per subject + 8 lemo 3D flavour presets
│  ├─ engine-canvas.js     Canvas2D modes: flat, whiteboard, comic, cinematic, motion, doc, …,
│  │                       plus lemo modes type, print, blueprint, ink, board, crt (variant-driven)
│  ├─ engine-hyperframes.js kinetic/2D renderer for the built-in opentoonz / pencil2d / hyperframes styles
│  ├─ motifs.js            theme motifs: drawMotif2D(subject…) + themed drawBackdrop2D(…)
│  └─ canvas-helpers.js    shared drawing primitives (characters, lettering, legacy shape helpers)
├─ client/                 React 18 + Vite SPA (no CSS framework)
│  ├─ public/images/hero-reference.jpg   the user-supplied artwork (global fixed background + hero/reference showcase)
│  ├─ public/whiteboard/                 vendored Inkplainer-OS whiteboard studio (/whiteboard/index.html)
│  └─ src/
│     ├─ components/CreateFlow.jsx   video-type carousel → sub-style picker → prompt/URL composer
│     ├─ pages/            Home, Themes, StylesPage, WhiteboardPage, ChatPage, StudioPage, AdminPage
│     └─ studio/           ScriptTab, ScenesTab (Storyboard modal), CharactersTab, VoiceTab, RenderTab
├─ scripts/                dev, check and E2E test utilities (smoke-api, e2e-engine,
│                          e2e-controls, e2e-ui, e2e-lemo, import-lemo-styles, test-render)
├─ docs/                   this documentation set
└─ data/                   runtime state (created automatically)
   ├─ settings.json        provider config + encrypted keys + preferences
   ├─ projects.json / characters.json / chats.json / media.json / customStyles.json
   ├─ .vault-key           random 32-byte master key for the key vault
   ├─ projects/<id>/       audio/, clips/, posters/, render/ per project
   ├─ media/               uploaded music files
   └─ cache/               voices.json, style previews (data/cache/style-<id>-<aspect>.jpg, 7-day),
                           TTS previews, storyboard stills (data/cache/storyboard/<projectId>/<hash>/),
                           test outputs
```

## Style system (116 styles)

- **Registry** (`server/engine/styles.js`): `BUILTIN_STYLES` (17 hand-written engines: 2 WebGL,
  12 Canvas2D, 3 HyperFrames-style) + `LEMO_STYLES` imported from `lemoStyles.json`
  (99 entries, override path with `ALE_LEMO_STYLES_FILE`). `allStyles()` merges both with
  user-created entries from the `customStyles` store collection; `getStyle()` resolves any id.
  `publicStyles()` enriches every entry with `subject`, `videoType`, `videoTypeLabel` and
  `preview` (themed demo scene metadata). `GET /api/styles` also returns
  `videoTypes: publicVideoTypes(allStyles())`; `GET /api/video-types` returns the 9 video
  types with live style counts and up to 24 style previews each.
- **Lemo library**: `scripts/import-lemo-styles.mjs` reads metadata from
  `C:\Users\shan\lemo` (name, category, uses, film reference) and extracts a palette from
  each style's poster image **by analysing pixels only — no lemo image or code is copied**.
  Each entry maps to an existing engine: `engine` (`canvas` / `webgl`), `mode` and
  `variant` (`canvas:type 9, print 11, motion 10, doc 2, blueprint 16, ink 9, sketch 2,
  board 6, whiteboard 1, paper 2, comic 3, anime 1, flat 2, crt 15; webgl 8;
  cinematic 2`). The importer is re-runnable and deterministic.
- **New canvas draw modes**: `type` (countdown, caption, news, silhouette, deco, keynote,
  screencast, gameshow, flash…), `print` (riso, pop, poster, halftone, newsreel, ukiyoe,
  montage, collage, scratch, woodcut, engraving…), `blueprint` (circuit, transit, map,
  satellite, briefing, lens, model, teardown…), `ink` (glass, gilded, puppet, firefly,
  sumi, watercolor, crayon, impasto…), `board` (chalk, tablet, sketchnote, stick,
  oneline, marker…), `crt` (pixel, ascii, silent, hud, scan, xray, pip, thermal, scope,
  desktop, spreadsheet, dither, lighttable…). All are deterministic functions of `t`
  driven by the resolved palette `P` and a contrast helper `vis()`.
- **WebGL flavours**: the 8 lemo 3D styles adjust exposure, fog density, metalness,
  roughness, flat shading, bidirectional camera and palette accent on the Three.js world.
- **Custom styles** ("Make it yours"): `POST /api/styles/custom` clones a base style's
  engine/mode/variant and overrides name, description, prompt fragment and 7 palette
  colours; stored in `customStyles.json`; `DELETE /api/styles/custom/:id` removes it.
- **Theme subjects** (`server/engine/styleThemes.js`): every style maps to a normalized motif
  subject (`spark, rocket, robot, planet, product, clapper, book, palette, leaf, city, chart,
  gamepad, chip, atom, mic, trophy`; scene subjects may also use `character, landscape,
  nature, abstract`) and one of 9 video types (`whiteboard, ugc, product-promo, music-clip,
  cinematic, cartoon, app-promo, comic-book, micro-drama`). `THEME_SCENES` provides each
  subject's title, narration, visual prompt, camera and mood; `previewForStyle(style)` builds
  the preview project/scene. `subjectForStyle()` / `videoTypeForStyle()` are also used when
  new scenes are created, so scenes inherit a sensible themed subject by default.
- **Previews**: `GET /api/styles/:id/preview?aspect=…` renders a live still of the style's own
  themed demo scene through the real engine (canvas, webgl or hyperframes) and caches it at
  `data/cache/style-<id>-<aspectSlug>.jpg` (aspect `:` → `x`, e.g. `style-arabian-night-16x9.jpg`,
  7-day TTL). The renderer draws the subject with `renderer/page/motifs.js`
  (`drawMotif2D` + `drawBackdrop2D`) on Canvas2D and with a themed 3D motif/palette world on
  WebGL — no template falls back to a single lamp/palace/genie scene.

## Request flow

1. **Frontend** (Vite build in `client/dist`, served by Express) calls same-origin `/api/*`.
   In development `npm run dev` runs Express on `:7788` and Vite on `:5173` with `/api` proxied.
2. **API settings**: keys go `POST /api/settings/key/:provider` → validated → encrypted
   (AES-256-GCM, random IV, auth tag, master key in `data/.vault-key`) → stored in
   `settings.json` as `keyEnc`. `GET /api/settings` returns only `hasKey` + masked `hint`
   (last 4 characters). Decryption happens only inside `server/providers/index.js`.
3. **AI providers**: adapters expose `listModels`, `chat` (async generator of text deltas),
   `nonStream`, and optionally `image`. `resolveActive()` chooses the provider/model and
   fails with a clear message when no key is configured. Chat is streamed to the browser
   as Server-Sent Events (`/api/ai/chat`), and saved to `chats.json`. The **Custom API**
   adapter is OpenAI-compatible and currently targets the local FCC gateway
   (`http://127.0.0.1:8082/v1`), which routes to upstream providers configured in FCC;
   `fcc-server` must be running for AI calls.
4. **Script generation** (`POST /api/projects/:id/script`): the active provider returns
   strict JSON. Videos up to ~4 minutes (≤20 scenes) are generated in one pass; longer
   videos (up to 20 min ≈ 100 scenes) first get an outline of beats + character sheet, then
   scenes are written in batches of 10 with previous/next scene context, preserving
   character continuity. Invalid JSON gets one repair attempt. The style prompt context
   includes the style's lemo metadata (`uses`, sample film, family) so narration and visual
   prompts match the chosen look.
5. **Sequential scene queue** (`engine/queue.js`): only one runner and one scene at a time
   across the whole server. For each scene, in order:
   1. synthesize narration with edge-tts (`voice`, `rate`, `pitch` −40…+40 Hz) → audio
      file + word timings (reused if unchanged),
   2. estimate duration from audio length,
   3. launch one headless Chrome on the internal renderer page, call `window.render(t)`
      for every frame at the project FPS (dimensions from `dimsFor(aspect, quality)`:
      720p-class source or 1080p-class master), screenshot JPEG frames into FFmpeg's stdin,
      encode H.264 MP4 + poster JPEG,
   4. commit `status: "completed"` with file metadata, then persist the project JSON.
   Pause takes effect between scenes; Stop aborts the current render cleanly and returns
   the scene to `pending`; failed scenes stop the run and can be retried. Completed scenes
   are never lost. Editing a scene's narration/visuals invalidates its clip (and audio for
   narration edits) so output always matches text.
6. **Final render** (`engine/finalRender.js`): concatenates scene MP4s, places each scene's
   voiceover at its timeline offset, synthesizes or loads background music, optionally
   mixes a procedural SFX chime track at scene boundaries (`project.sfx`), masters audio
   in two passes (measure → `loudnorm` −14 LUFS / −1.2 dBTP / LRA 11 → 4× oversampled
   `alimiter` with true-peak recheck and gate retries), builds a global SRT from all word
   timings, burns subtitles with FFmpeg `subtitles`, optionally applies style-aware film
   grain, and encodes H.264/AAC MP4. `project.renderOptions` holds `{ quality, grain }`
   (`grain: 'auto'` maps to a style-dependent amount). Render history entries record
   quality, grain, SFX and measured loudness. Progress is reported via FFmpeg's
   `-progress pipe:1` and polled from `/api/projects/:id/render/status`.
7. **Pre-visualisation & captions**:
   - `GET /api/projects/:id/storyboard` renders one still per scene in the project's
     current style through `renderStoryboardStill()` (cached under
     `data/cache/storyboard/<projectId>/<hash>/` keyed by style/aspect/scene content;
     `?refresh=1` forces a re-render), `GET …/storyboard/sheet` composes a contact sheet
     (`sheet.jpg`, FFmpeg `xstack` grid, `makeContactSheet`), and
     `GET …/storyboard/:sid` serves an individual frame.
   - `GET /api/projects/:id/readability` runs `checkReadability()` over the scene cues
     (chars/sec, words/sec, cue length, flash/short cues) and returns a per-scene report.
   - `GET /api/projects/:id/subtitles.srt` downloads the generated SRT.
8. **Download**: `/api/projects/:id/download` streams the final MP4 with a safe filename.
   `/api/projects/:id/render/video` streams it for in-app playback.

## Deterministic renderer contract

`renderer/page/scene.js` receives a per-render config via `?token=` → `/config.json`:

```json
{
  "engine": "webgl | canvas | hyperframes",
  "width": 1280, "height": 720, "fps": 15, "duration": 6.5, "seed": 123456,
  "project": { "title": "…" },
  "scene": { "title": "…", "narration": "…", "visualPrompt": "…", "subject": "spark|rocket|robot|planet|product|clapper|book|palette|leaf|city|chart|gamepad|chip|atom|mic|trophy|character|landscape|abstract|nature", "camera": "…", "mood": "…", "characters": ["Amina"] },
  "cast": [ { "outfitColor": "#7c3aed", "skinTone": "#c68642", "hairColor": "#1a0f08", "heightFactor": 1 } ],
  "style": { "id": "lemo-blueprint", "engine": "canvas", "mode": "blueprint", "variant": "circuit", "subject": "chip", "palette": { "sky": ["…"], "accent": "…", "glow": "…", "ink": "…", "paper": "…" }, "lemo": true }
}
```

`window.render(t)` is a pure function of time `t` (seeded RNG, no external assets), so any
frame can be rendered independently and reproducibly. WebGL styles use Three.js served from
`node_modules/three/build/three.module.js`; Canvas styles draw everything with 2D paths and
text; the `hyperframes` engine handles the opentoonz / pencil2d / hyperframes styles. If WebGL
fails to initialise, the page falls back to the Canvas engine. Unknown or legacy subject
values are normalized to a safe theme motif (`spark`).

## Guided creation flow & global artwork (2026-12-25)

- **Flow** (from the RenderForest `gen-ai-flow` UX study, pricing/subscriptions excluded —
  see `docs/REA_REFERENCE_STUDY.md`): `client/src/components/CreateFlow.jsx` on Home shows a
  9-card **video type carousel**; choosing a type drills into its local styles (**sub-style
  picker**) with live previews; a **composer card** offers `Prompt to video` / `URL to video`
  tabs, **Use example**, optional **Add image / Add audio** uploads (`/api/media/upload`), and
  a single **Start Video** action that creates the project and opens the Studio. Whiteboard
  with no prompt routes to `/whiteboard`.
- **Whiteboard studio**: `client/src/pages/WhiteboardPage.jsx` embeds
  `client/public/whiteboard/index.html` (vendored Inkplainer-OS, Apache 2.0) in an isolated
  iframe; style `whtb` / `WHTB` is registered with a `/whiteboard` tool link. Fonts and
  `mp4-muxer` are vendored locally; CSP/offline notes are in `docs/INKPLAINER_WHITEBOARD.md`.
- **Global artwork**: `client/src/styles.css` sets `hero-reference.jpg` as a fixed
  full-viewport background on `body` with mode-aware scrims (navy overlay in dark mode, warm
  paper overlay in `[data-mode='light']`), so the supplied genie artwork sits behind every
  page while remaining the hero background and the single `.reference-art` showcase image.

## Lemo integration scope

`C:\Users\shan\lemo` was only **read** (style metadata JSON and poster pixels for palette
extraction) and left untouched. The integration copies no lemo files, images, code or
third-party assets. Deliberately **not** integrated: lemo's AI image generation step
(`core/image/gen_image.py`) — all visuals stay procedural and deterministic; and lemo's
film/CLI runner, which is not needed for the per-scene server pipeline. The renderer page
contract (`window.READY`, `window.DUR`, `window.render(t)`) already followed lemo's pattern.

## Frontend design system

- Pure CSS custom properties (`client/src/styles.css`): midnight Arabian blue/navy,
  metallic gold gradients, electric-blue glow, glass cards, gold borders, responsive layout.
- `DESIGN.md` (root) is the written design system following the `awesome-design-md`
  convention; `server/engine/designSystem.js` exports the same tokens, guardrails and
  sources at `GET /api/design` (shown in Admin → Design & Skills).
- `stitch-skills` taste-design guardrails applied: gold 2 px `:focus-visible` ring on every
  control, "Skip to content" link targeting `<main id="main-content">`,
  `@media (prefers-reduced-motion: reduce)` disables hero drift, pulses, spinners and
  transitions, hero artwork drifts 30 s alternate, buttons/cards lift 1 px on hover.
- Themes: Arabian Gold (default), Sapphire Magic, Emerald Oasis, Rose Dusk, Amber Dusk,
  each with dark/light mode; stored in `settings.preferences`.
- Languages: English, தமிழ், العربية UI labels; document direction switches to RTL for Arabic.
  The narration language of a video is chosen per project.
- The supplied `images/hero-reference.jpg` is the fixed background artwork on every page
  (mode-aware scrim in dark/light) and is the only image in the hero and "Alavudin's Magic
  Lamp" showcase. No AI-generated images are used anywhere in the UI. Style previews and
  scene frames are rendered live by the deterministic engines.
- Guided creation flow (video type carousel → sub-style picker → prompt/URL composer) appears
  on Home after the hero; flow cards reuse the glass-card, gold-hairline and chip tokens.

## Skill integrations (2026-12-23)

Modules added inside `server/` (no code copied from the external skill repos; rules and
tokens re-implemented in-project):

| Module | Role | Routes / consumers |
|---|---|---|
| `server/engine/humanizer.js` | 26 AI-tell patterns, `lintText`, `lintScenes`, `HUMANIZER_GUIDE`, `humanizeSystemPrompt`, `humanizeScenesSystemPrompt` | `GET /api/humanizer/rules`, `POST /api/tools/humanize/check`, `POST /api/tools/humanize/rewrite`, `POST /api/projects/:id/humanize`, `GET /api/projects/:id/humanizer`; prompt guardrails in `prompts.js`; ScriptTab card |
| `server/engine/designSystem.js` | `DESIGN_TOKENS`, `DESIGN_GUARDRAILS`, `DESIGN_SOURCES`, `designPayload()` | `GET /api/design`; AdminPage Design & Skills; matches `DESIGN.md` |
| `server/engine/preflight.js` | `buildPreflight(project)` — 9 checks (idea, script, scenes complete, narration, visuals, voiceover, subtitle readability, character continuity, duration) using `checkReadability` | `GET /api/projects/:id/preflight`; RenderTab pre-flight card |
| `server/security.js` | `SECURITY_HEADERS`, `securityHeaders`, `originGuard`, `scrub`/`sanitizeBody`, `rateLimit({windowMs,max,label})`, `resolveInside`, `SECURITY_AUDIT`, `securityStatus()` | global middleware in `server/index.js`; `GET /api/security/status`; AdminPage audit |
| `server/integrations.js` | Metadata for the 5 integrated skill repos (used / excluded) | `GET /api/integrations`; `/api/system` (`integrations: 5`); AdminPage |

Middleware order in `server/index.js`: `securityHeaders` → `originGuard` → `express.json({limit:'2mb'})`
→ `sanitizeBody` → `rateLimit` (`/api` 600/min; `aiLimiter` 60/min on script, chat, enhance and
humanize routes; `uploadLimiter` 30/min on `/api/media/upload`) → routes → static client.
`ALE_DISABLE_RATE_LIMIT=1` disables the limiters for stress tests.

## Security notes

- Server binds to `127.0.0.1` only.
- API keys are never sent back to the browser; only `hasKey` and a masked `hint` are public.
- Every response carries CSP (`script-src 'self'`, `style-src 'self' 'unsafe-inline'`),
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  COOP/CORP and a restrictive Permissions-Policy.
- State-changing requests with a non-local `Origin` header are rejected (403).
- JSON bodies are capped at 2 MB and scrubbed of `__proto__` / `constructor` / `prototype` keys.
- Rate limits: 600 API requests/min, 60 AI requests/min, 30 uploads/min per client.
- File-serving routes resolve paths inside the project / media / cache directory
  (`resolveInside`) and reject traversal.
- Uploads accept raw bytes up to 64 MB, are stored with generated ids and only allow
  audio (mp3, wav, ogg, m4a, aac, flac), image (jpg, jpeg, png, webp) or video (mp4, webm)
  extensions — anything else returns 415.
- `GET /api/security/status` exposes the audit matrix (Claude-BugHunter web bug classes) and
  limits; Admin → Design & Skills renders it.
