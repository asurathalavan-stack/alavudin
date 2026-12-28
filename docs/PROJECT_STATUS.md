# Project Status — ALAVUDIN LAMP ERA

Last verified: 2026-12-25 (Windows laptop, user `shan`)

## Summary

The studio is functionally complete and verified end-to-end for the **non-AI pipeline**
(project → scenes → sequential WebGL/Canvas/HyperFrames render + edge-tts voiceover → final
MP4 with music, SFX, subtitles and loudness master → download) both via API and through a
real browser (Playwright + system Chrome). The **lemo integration** is complete: 116 styles
(17 built-in + 99 from the lemo library), custom styles, storyboard + contact sheet,
subtitle readability check + SRT export, TTS pitch, 8 music presets, procedural SFX,
two-pass −14 LUFS mastering, style-aware grain and 1080p output.

**2026-12-25 — RenderForest `gen-ai-flow` reference study + themed templates** (pricing,
subscriptions, credits and paid endpoints excluded; see `docs/REA_REFERENCE_STUDY.md`):
- The supplied genie artwork `/images/hero-reference.jpg` is now the fixed full-viewport
  background behind **every** page (dark/light mode-aware scrims), and remains the hero
  background and the single `.reference-art` showcase image.
- Added the guided creation flow on Home: 9 video types → sub-style picker with live
  previews → Prompt/URL composer with Use example and Add image/audio → Start creates a
  project (Whiteboard with no prompt routes to `/whiteboard`).
- Every one of the 116 style previews now renders its own theme subject (16 motif subjects:
  spark, rocket, robot, planet, product, clapper, book, palette, leaf, city, chart, gamepad,
  chip, atom, mic, trophy) through Canvas2D (`motifs.js`) and a rewritten themed Three.js
  WebGL engine; no template preview falls back to a lamp/palace/genie story. Scene defaults
  and UI placeholders were cleaned of lamp/genie template copy (brand hero title and artwork
  showcase preserved for the existing UI contract).
- Added the standalone `/whiteboard` page embedding `whiteboard-animator.html` (SVG stroke
  reveal, marker cursor, 6 layouts, English/Tamil voiceover, 16:9 record view), plus 3
  built-in HyperFrames-style entries (OpenToonz Cel Animation, Pencil2D Hand-Drawn Sketch,
  HyperFrames Kinetic Engine), bringing the registry to 116 styles (17 built-in + 99 lemo).
- New / updated endpoints: `GET /api/video-types`; `GET /api/styles` now returns
  `videoType`, `videoTypeLabel`, `subject`, `preview` and `videoTypes`; previews build their
  scene via `previewForStyle(style)` and cache as `data/cache/style-<id>-<aspectSlug>.jpg`.

The AI layer (script generation, chat SSE, idea enhancement) is implemented for all five
providers. It was live-verified on 2026-12-22 through the **FCC local proxy**
(`fcc-server` on `127.0.0.1:8082`): alavudin's **Custom API** provider points at
`http://127.0.0.1:8082/v1` (active). Verified live then: connection test OK (68 models
listed), a 3-scene script generated for the `lemo-blueprint` style, streaming chat reply,
and idea enhancement. Two latent bugs found by that live test were fixed: `scriptUser()`
missing its `style` lookup and the chat SSE handler aborting the upstream stream on
`req.on('close')` (now `res.on('close')` + `writableEnded` guard). `streamChat` now passes
`cfg.model` to adapters. FCC launch required fixing an invalid custom provider id for
"Arena" in `~/.fcc/.env` (`custom_arena001` → a valid `custom_<32hex>`); a backup was kept
at `~/.fcc/.env.bak-before-alavudin`.

**2026-12-23 — OpenRouter + Vercel AI Gateway keys added in FCC** (backup
`~/.fcc/.env.bak-before-keys-20261223`): `OPENROUTER_API_KEY` and `AI_GATEWAY_API_KEY`
configured via the FCC Admin API, model catalog refreshed (OpenRouter 397 tool-capable
models, Vercel AI Gateway 571 models). Every fetched model was probed with a small
`chat/completions` call:

| Provider | Fetched | Working | Notes |
|---|---|---|---|
| OpenRouter | 397 | **317** | 80 fail: 70 `:batch` (Batch API only), 3 image-output (need $1 balance), 2 audio (400), 4 `:free` (upstream 429), 1 retired preview (404). Probe cost ≈ $0.12. Verified working list saved at `~/.fcc/working-models.json`. |
| Vercel AI Gateway | 571 | **0** | Key and `/v1/models` valid, but every inference call returns HTTP 403: Vercel requires a credit card on the dashboard before AI Gateway credit is usable. |

FCC `MODEL` is now `open_router/anthropic/claude-haiku-4.5`, and alavudin's Custom API
model was updated to the same id; `POST /api/settings/provider/custom/test` returned
`ok: true` (reply "OK") through FCC. The FreeModel route (quota exhausted, HTTP 402 until
2026-01-15) remains configured in FCC but is no longer used by alavudin. Bansos/Arena
custom providers are still present in FCC.

## Lemo integration (2026-12-22)

- **Survey**: `C:\Users\shan\lemo` (99-style toolkit, films, render helpers) was inspected
  read-only and **not modified**. The earlier alavudin build had only borrowed its page
  contract pattern (`window.READY` / `window.DUR` / `window.render(t)`).
- **Added from lemo**: 99 style definitions with categories, uses and sample-film metadata
  (metadata only, `server/engine/lemoStyles.json`, regenerated by
  `scripts/import-lemo-styles.mjs`); poster-extracted palettes (pixel analysis only);
  6 new Canvas2D draw modes (`type`, `print`, `blueprint`, `ink`, `board`, `crt`) and
  8 WebGL flavour presets; style-aware prompt context; TTS pitch; procedural transition
  SFX; 8 music presets; two-pass loudness master with 4× oversampled limiter; auto film
  grain; 1080p quality option; storyboard stills + contact-sheet grid; subtitle
  readability checker; custom style cloning ("Make it yours").
- **Deliberately excluded**: lemo's AI image generation (`core/image/gen_image.py`) —
  all visuals remain code-rendered; lemo's film/CLI runner; no lemo images, code or
  third-party assets were copied. No Ollama.
- **Untouched**: `C:\Users\shan\lemo`, `.config`, Ghost Type extension and all other
  projects. Only files inside `C:\Users\shan\OpenBot\alavudin` were changed.

## Skill-repo integrations (2026-12-23)

Five installed skill repos (`C:\Users\shan\Pictures\Screenshots\`: `awesome-design-md`,
`stitch-skills`, `humanizer`, `Claude-BugHunter`, `superpowers`) were read only and applied
inside the alavudin project. Source repos untouched.

- **Design system** (`DESIGN.md` at root, `server/engine/designSystem.js`): tokens, atmosphere,
  typography, components, motion, do/don't, 8 guardrails; `GET /api/design`; Admin →
  Design & Skills.
- **UI taste** (`stitch-skills` taste-design): gold `:focus-visible` ring on controls,
  `prefers-reduced-motion` disables hero drift/pulses/transitions, 30 s hero drift
  micro-motion, "Skip to content" link + `<main id="main-content">`.
- **Humanizer** (`server/engine/humanizer.js`, 26 rules): deterministic prose lint
  (`lintText`, `lintScenes`), guardrails appended to chat/script/enhance prompts, Script tab
  "Check naturalness" + "Rewrite with AI", routes `/api/humanizer/rules`,
  `/api/tools/humanize/check`, `/api/tools/humanize/rewrite`, `/api/projects/:id/humanize`.
  Rewriting keeps facts/names/beats, invalidates affected scenes for regeneration.
- **Security hardening** (`server/security.js`, Claude-BugHunter classes): CSP
  (`script-src 'self'`), nosniff, frame-deny, no-referrer, permissions policy; cross-origin
  write guard (403); rate limits 600/min API, 60/min AI, 30/min uploads (disable with
  `ALE_DISABLE_RATE_LIMIT=1`); 2 MB JSON body limit; `__proto__`/`constructor`/`prototype`
  body scrub; upload extension allow-list (415 otherwise); media/upload path containment;
  audit matrix at `GET /api/security/status`.
- **Verification** (`server/engine/preflight.js`, superpowers verification-before-completion):
  9-check pre-flight in the Render tab (`GET /api/projects/:id/preflight`), plus
  `scripts/verify.mjs` (`npm run verify`) and `scripts/e2e-integrations.mjs`
  (`npm run test:integrations`).
- **Integration metadata**: `server/integrations.js`, `GET /api/integrations`,
  `/api/system.integrations = 5`.
- **Frontend additions**: ScriptTab Humanizer card, RenderTab pre-flight checklist card,
  AdminPage "Design & Skills" panel (5 repos, design tokens, guardrails, security audit).

## Verified test results (latest: 2026-12-25, 116 styles)

| Test | Command | Result |
|---|---|---|
| Environment + layout self-check | `npm run check` | All checks passed (Node 26.13.1, FFmpeg 9.1, Chrome 159, edge-tts 7.4.2, **116 styles**, dist built) |
| REA / flow + themed previews | `GET /api/styles/:id/preview?aspect=16:9` for all 116 styles | All 116 returned HTTP 200 `image/jpeg`; 0 missing cache files; live-warmed cache inspected for arabian-night, three-d, lemo-glass-product, lemo-hd-2d, whiteboard, comic-book, lemo-blueprint, lemo-pixel-rpg, opentoonz, pencil2d, hyperframes and others. `GET /api/video-types` returns 9 types with live counts (28/10/5/22/4/16/7/15/9). |
| API smoke | `node scripts/smoke-api.mjs` | All endpoints 200/expected 4xx; active provider `custom` (FCC proxy) — historical 2026-12-23 run with FCC live |
| Live AI via FCC (`127.0.0.1:8082/v1`) | connection test + script/chat/enhance calls | PASS: test connection OK (5.9 s, reply "OK", 68 models), script generated 3 scenes for `lemo-blueprint`, chat SSE streamed a live reply, enhance returned an expanded prompt |
| Lemo integration E2E | `node scripts/e2e-lemo.mjs` | 23/23 PASS (2026-12-25): **116 styles** (99 lemo), valid palettes, custom style create/delete (116→117→116), **all 99 lemo previews rendered live** (cached pass 0.4 s), pitch + SFX + render options stored, 3 storyboard stills + 82 KB contact sheet built, readability check flags an over-long cue, SRT download valid |
| Engine E2E — Canvas style (`comic-book`), 16:9 | `node scripts/e2e-engine.mjs comic-book` | Passed: 2 scenes sequential, TTS + frames + MP4 clips, final render completed, MP4 with H.264 + AAC downloaded |
| Engine E2E — lemo style (`lemo-risograph`), 16:9 | `node scripts/e2e-engine.mjs lemo-risograph` | Passed: 2 lemo print-mode scenes, final render 5.5 s, MP4 850 KB with H.264 + AAC |
| Queue controls — stop mid-render, pause between scenes, resume; 9:16 with no music/subtitles | `node scripts/e2e-controls.mjs` | Passed 16/16: stop leaves both pending with no committed clip, pause holds before scene 2, resume finishes; output 720×1280 H.264 with audio |
| Render options — 1080p, grain 5, SFX on, pitch +12 Hz, lullaby preset | temporary API test | Passed: scene clips 1920×1080, final video 1920×1080, mastered audio **−14.28 LUFS / −1.62 dBTP**, limiter −1.62 dB, entry records quality/grain/sfx |
| Flow & whiteboard Playwright smoke | inline Playwright check (Chrome headless) | PASS: Home shows **9 video-type cards**, 2 composer tabs; Product promo opens **6 sub-style cards** (upload tile + 5 styles) under "Choose a style (optional)"; Use example fills "Launch teaser for a sleek wireless speaker…"; URL tab shows the URL placeholder; Whiteboard with empty prompt routes to `/whiteboard`, page heading "Whiteboard Animator", embedded iframe loads at ~1380×758; **0 console/page/network errors**. Screenshots: `data/cache/ui-shots/check-flow-product.png`, `check-whiteboard.png` |
| Renderer self-test stills | `node scripts/test-render.mjs still` | Passed: arabian-night (webgl), whiteboard / comic-book / cinematic / motion-graphics (canvas) |
| Browser UI E2E (latest) | `node scripts/e2e-ui.mjs` | **UI E2E TEST PASSED — 45 PASS / 0 FAIL** (2026-12-25, with FCC briefly started for the chat check then stopped): hero supplied image/heading/chips/features, duration chip + create flow, Studio 5 tabs, scene poster/play/edit, characters, 309 voices + preview, final render + player + download, **116-style gallery**, 16 matches for "blueprint", Lemo Library = 99, "Make it yours" custom style saved/persisted/deleted, live preview loads, Use this style creates project, themes/light-dark/language, **chat live reply** from the FCC-backed Custom API, Admin 5 providers + existing key untouched, project list, **zero console/page errors, zero failed network requests** |
| Renderer self-test stills | `node scripts/test-render.mjs still` | Styles render (arabian-night = webgl; whiteboard/comic-book/cinematic/motion-graphics = canvas) |
| Skill integrations API E2E | `npm run test:integrations` (`node scripts/e2e-integrations.mjs`) | **INTEGRATION E2E PASSED (2026-12-25): 31 PASS / 0 FAIL, 1 SKIP**: design tokens + 8 guardrails + 5 sources, CSP + nosniff/frame-deny headers, 12-control security audit + limits, 403 cross-origin POST, 415 bad upload ext, prototype-pollution scrub, 26 humanizer rules + guide, lint score 0 on AI-style text with expected pattern ids, score 100 on plain prose, scene lint (1/2 flagged), empty text 400, pre-flight 9 checks, humanize route answers with JSON error when AI unavailable, humanize-without-scenes 400, 5 integrations listed, `/api/system.integrations = 5`. SKIP: live humanize rewrite — FCC was off at the time (`fcc-server` not running on 8082). |
| Verification-before-completion | `npm run verify` (`node scripts/verify.mjs`) | **VERIFY PASSED (2026-12-25): 27 PASS / 0 FAIL**: all new files present, App skip link + `<main id="main-content">`, focus-visible/reduced-motion/heroDrift in CSS, ScriptTab/RenderTab/AdminPage wiring, server routes + security middleware, 4 docs mention integration details, client built, `/api/design` `/api/security/status` `/api/integrations` `/api/humanizer/rules` all 200 |

Output artifacts from tests are kept in `data/cache/e2e/` and `data/cache/ui-shots/`
(screenshots of every page and the rendered posters). Test projects and custom styles are
cleaned up after each run (`data/projects.json` = 0, `data/customStyles.json` = 0).

## Implemented

- Express backend with full REST API (`server/index.js`), SSE chat stream, static SPA hosting.
- Provider registry: Gemini, OpenRouter, Cohere, NVIDIA, Custom (OpenAI-compatible); encrypted
  key vault (AES-256-GCM, `data/.vault-key`); masked hints only; model fetch; connection test.
- Script generation with long-form outline + 10-scene batches for >20 scenes; JSON repair retry.
- Sequential scene queue with pause / resume / stop / retry, auto-save, cache invalidation on edit.
- Deterministic renderer page: 2 built-in WebGL + 10 lemo WebGL flavours + 12 built-in
  Canvas2D + 91 lemo Canvas2D modes + 3 built-in HyperFrames styles = **116 total**;
  Canvas modes include type/print/blueprint/ink/board/crt; theme motifs (`motifs.js` +
  themed 3D WebGL motifs) preview each style with its own subject; live style preview stills
  with concurrency limiting and 7-day cache.
- Style registry with lemo library, 15 lemo categories, custom style CRUD, "Make it yours" palette cloning, theme-subject + video-type metadata (`styleThemes.js`), `/api/video-types`.
- Guided creation flow on Home (9 video types → sub-style picker → Prompt/URL composer with Use example + Add image/audio) and `/whiteboard` interactive SVG whiteboard studio.
- Storyboard pre-visualisation (per-scene stills, contact sheet) with on-disk caching.
- TTS via edge-tts with pitch, rate, word-level SRT timings + Windows SAPI fallback; 309 voices;
  preview endpoint; subtitle readability report + SRT download.
- 8 procedural music presets + uploaded media + procedural SFX chime track.
- Final render: concat, mix, two-pass loudnorm −14 LUFS / −1.2 dBTP, 4× oversampled limiter,
  auto film grain, 1080p quality option, subtitle burn, H.264/AAC MP4, progress, in-app
  player and download.
- React frontend: Home (hero + guided creation flow), Themes, Video Styles (116+ with
  filters/search/custom), Whiteboard, AI Chat, Studio (5 tabs + storyboard modal +
  pitch/SFX/readability), Admin; header with theme/mode/language/profile; EN/TA/AR UI;
  light/dark; 5 themes; responsive.
- The supplied `hero-reference.jpg` is the fixed global background artwork on every page
  (same image as hero background and the single `.reference-art` showcase). No AI image
  generation is present in the pipeline or UI.
- RenderForest `gen-ai-flow` + Whiteboard reference study (`docs/REA_REFERENCE_STUDY.md`):
  pricing/subscription/paid surfaces excluded; UX flow, themed templates, global artwork
  backdrop and whiteboard grammar adopted locally.
- Five skill-repo integrations: DESIGN.md + `/api/design`; humanizer lint/rewrite (prompt
  guardrails + Script tab); security hardening (`security.js` middleware + `/api/security/status`);
  render pre-flight checklist (`/api/projects/:id/preflight`); `/api/integrations` + Admin
  Design & Skills panel; skip link, focus-visible rings, reduced-motion support.

## Pending / requires user input

| Item | Status |
|---|---|
| Provider health | **2026-12-23:** alavudin's Custom API now uses FCC `open_router/anthropic/claude-haiku-4.5` (OpenRouter key with 317 verified working models) — site AI connection test passed (`ok: true`, reply "OK"). Vercel AI Gateway key is also set in FCC but its 571 models all return HTTP 403 until a credit card is added in the Vercel dashboard (0 working). FreeModel's free quota remains exhausted (HTTP 402 `insufficient_quota`; next free claim 2026-01-15) and is no longer used. Bansos/Arena remain configured in FCC. Deterministic features (humanizer lint, pre-flight, design, security) work offline. |
| 20-minute full render | Pipeline supports it (≈70–100 scenes) but not run to completion due to time; long-form batch script path is implemented but not live-tested. |
| Live AI long-form test (>20 scenes, outline + batches) | Not run live yet (only the one-pass ≤20 scene path was verified via FCC). |
| Docs | `docs/AVAILABLE_TOOLS.md`, `ARCHITECTURE.md`, `FEATURES.md`, `PROJECT_STATUS.md`, `REA_REFERENCE_STUDY.md`, root `DESIGN.md` — updated 2026-12-25 for the REA flow, themed previews, global artwork background, 116-style registry and the 5 skill-repo integrations. |
| REA evidence artifacts | Located outside the project at `C:\Users\shan\AppData\Local\Temp\opencode\rea-rf\` (`capture-evidence.json`, `rf2.png`, `rf2.json`, `rf9-api.json`, `rf-live.txt/html`); not bundled into the site. |
| Non-critical cleanup | Fix `package.json` description encoding if desired; optional removal of test scripts. |
| FCC uptime | alavudin's AI calls need `fcc-server` running on port 8082 (kept off normally to avoid background consumers). Start it before using Generate Script / Chat / Enhance. |

## How to run

```powershell
cd C:\Users\shan\OpenBot\alavudin
npm run build      # only after frontend edits
npm start          # → http://127.0.0.1:7788
# or development with hot reload:
npm run dev        # API :7788 + Vite :5173
```

First use: AI is linked directly to **Freepi** (since 2026-12-26) — Admin → API Settings →
**Custom API** (active) points at `https://inference.freepi.ai/v1` with model
`deepseek-v4.1-flash`; the key is stored AES-256-GCM encrypted in `data/settings.json`
(`keyEnc`, only last-4 `hint` exposed). FCC (`http://127.0.0.1:8082/v1`) is no longer
required for AI script/chat/enhance; the same Freepi key is also configured inside FCC for
Claude Desktop / DeepSeek Harness. `server/config.js` sets
`dns.setDefaultResultOrder('ipv4first')` so Node `fetch` avoids IPv6 timeouts on this
host. Verified with `providers.testConnection('custom')` → `reply: OK`.

Local toolchain connected and probed live in `GET /api/system` (`tools`): Three.js `0.170`
(`node_modules/three` + `Downloads/three.js-master`), HyperFrames `v44.10.0`, Godot `4.8.stable`
(WinGet, `godot` command), FFmpeg 9.1, Chrome 159, edge-tts. Featured key art added to
`client/public/images/` and Home gallery: `whiteboard-thumbnail-ai.jpg`,
`doomsday-2-poster.jpg`, `king-of-earth-poster-ai.jpg` (photoreal, generated via free Pollinations Classic API).

Limits: 20 minutes / project; 16:9, 9:16, 1:1; up to 60 fps; renders are sequential (one
scene at a time). Ollama is not used anywhere.
