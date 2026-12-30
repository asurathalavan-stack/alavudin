# Available Tools (detected on this machine)

ALAVUDIN LAMP ERA was built on top of tools that were already installed on this laptop.
Nothing else was installed globally, and no other project (`lemo`, OpenToonz, HyperFrames,
`.config`, Ghost Type, etc.) was modified. **Ollama is intentionally not used.**

| Tool | Detected | Version / Details | Used for |
|---|---|---|---|
| Node.js | ✅ | v26.13.1 (npm 11.20.0) | Backend server, build tooling, Playwright driver |
| FFmpeg | ✅ | 9.1 full build (`libx264`, `libass/subtitles`, `zoompan`, `drawtext`, `loudnorm`, `alimiter`, `xstack`, `noise`, `lavfi`, `amix`, `aecho`, `sine`, `aac`) | Frame → MP4 encoding, two-pass loudness mastering + limiter, film grain, contact-sheet grid, SFX chime synthesis, music synthesis, final mux |
| FFprobe | ✅ | bundled with FFmpeg | Audio/video duration & stream inspection |
| Google Chrome | ✅ | Chrome 159 — `C:\Program Files\Google\Chrome\Application\chrome.exe` | Headless deterministic frame renderer (WebGL + Canvas) and UI testing via `playwright-core` |
| Python | ✅ | 3.13.7 (`py` launcher) | Host for the `edge-tts` package |
| edge-tts | ✅ | Python package 7.4.2 (309 neural voices incl. Tamil, Hindi, Arabic, English…) | Voiceover synthesis with rate + pitch (−40…+40 Hz) + word-level SRT timings |
| Windows SAPI | ✅ | Built into Windows (`System.Speech`) | Offline fallback when edge-tts cannot reach the network |
| three.js | ✅ | `three@0.170` in project `node_modules` + local source `Downloads\three.js-master` | Themed WebGL scene renderer (`renderer/page/engine-webgl.js`), per-subject 3D motifs + 8 lemo 3D flavour presets; probed in `/api/system` (`tools.three`) |
| playwright-core | ✅ | project dependency; drives the installed Chrome | Screenshot-per-frame rendering + E2E tests |
| Express / Vite / React / react-router-dom | ✅ | project dependencies | API server and frontend SPA |
| OpenToonz | installed on PC | `C:\Program Files\OpenToonz` | Not driven automatically; the built-in `opentoonz` style is rendered locally by `renderer/page/engine-hyperframes.js` (inspired by its hand-drawn 2D look) |
| HyperFrames | installed on PC | v44.10.0, `%LOCALAPPDATA%\Programs\HyperFrames\HyperFrames.exe` | Probed live in `/api/system` (`tools.hyperframes`); the built-in `hyperframes` style is rendered locally by `renderer/page/engine-hyperframes.js` (inspired by its kinetic typography look) |
| Godot Engine | installed on PC | 4.8.stable (MIT, WinGet, `godot` command) | Full open-source 3D editor/scene tool; probed live in `/api/system` (`tools.godot`) |
| Pencil2D | archive only | `C:\Users\shan\Downloads\pencil2d-win64-v0.7.2.zip` (`pencil2d` probe reports available=false) | Not installed/driven; the built-in `pencil2d` style is rendered locally by `renderer/page/engine-hyperframes.js` |
| lemo render toolkit | installed on PC | `C:\Users\shan\lemo` — 99 styles + `core\render\*` + `core\image\gen_image.py` | **Read-only survey** (2026-12-22): style metadata + poster pixel palettes imported into `server/engine/lemoStyles.json` (99 entries) and renderer page contract pattern (`window.READY` / `window.DUR` / `window.render(t)`). No lemo code or images copied; lemo untouched. Its AI image generator (`gen_image.py`) is deliberately **not** integrated. |
| REA (reverse-engineer-anything) | CLI only | `C:\Users\shan\AppData\Roaming\npm\rea.cmd` v6.10.1 (REA MCP not connected) | Product/UI study of the RenderForest `gen-ai-flow` reference (2026-12-24/25) + Playwright/Chrome live capture; evidence in `%TEMP%\opencode\rea-rf\`. Pricing/paid endpoints excluded — see `docs/REA_REFERENCE_STUDY.md`. |
| **Ollama** | installed on PC | — | **Not used, not touched, not integrated anywhere** |
| FCC (free-claude-code) | installed on PC | v6.19.81, `fcc-server.exe` on `127.0.0.1:8082` (data in `~\.fcc`) | Local OpenAI-compatible gateway still available for other clients. Since 2026-12-26 alavudin's active **Custom API** provider points **directly** to Freepi (`https://inference.freepi.ai/v1`, `deepseek-v4.1-flash`, key encrypted in `data/settings.json`), so AI script/chat/enhance work without starting FCC. FCC also has the same Freepi key configured for Claude Desktop / DeepSeek Harness. |

## Not present / not used
- Blender, ComfyUI, Remotion, Motion Canvas, OpusClip (Godot 4.8 is now installed; see table) — not installed; no attempt was made to install them.
- No AI image generation service is called. All scene visuals, storyboard frames and style
  preview thumbnails are rendered by the built-in deterministic WebGL / Canvas2D /
  HyperFrames engines (**116 styles**: 17 built-in + 99 lemo), each preview with its own
  theme subject. The only UI image asset used is the user-supplied `hero-reference.jpg`
  (fixed global background plus hero/reference showcase).

## Skill repositories integrated (2026-12-23)

Five installed skill repos under `C:\Users\shan\Pictures\Screenshots\` were read (read-only,
never modified) and applied inside the alavudin project. The source repos stay outside the
project; only re-implemented rules/tokens live here.

| Repo | What was used in the site | Not used |
|---|---|---|
| `awesome-design-md` | `DESIGN.md` at repo root (tokens, atmosphere, typography, components, do/don't), cinematic creative-tool references adapted to the midnight-gold studio theme, live export at `GET /api/design`, Admin → Design & Skills panel | Third-party brand assets, fonts, layouts copied verbatim |
| `stitch-skills` | `taste-design` guardrails: anti-generic rules, focus-visible gold ring, `prefers-reduced-motion`, hero drift micro-motion, skip link, guardrail list in `/api/design` + `DESIGN.md` | Stitch MCP / API calls, shadcn / React Native scaffolds |
| `humanizer` | 26-pattern deterministic prose lint (`server/engine/humanizer.js`), style guardrails injected into script/chat/enhance prompts, Script tab "Check naturalness" + "Rewrite with AI", `POST /api/tools/humanize/check`, `POST /api/tools/humanize/rewrite`, `POST /api/projects/:id/humanize`, `GET /api/humanizer/rules` | Nothing installed globally; rules re-implemented in-project (MIT) |
| `Claude-BugHunter` | Web bug-class review applied to Express: CSP + security headers, cross-origin write guard, rate limits (600/min API, 60/min AI, 30/min uploads), 2 MB JSON cap, prototype-pollution scrub, upload extension allow-list, path containment, audit matrix at `GET /api/security/status` + Admin panel | Offensive recon/scanning tooling, Burp MCP, HackerOne workflows |
| `superpowers` | verification-before-completion as a real feature: render pre-flight checklist (`GET /api/projects/:id/preflight`, 9 checks) in Render tab; `scripts/verify.mjs` + `scripts/e2e-integrations.mjs` evidence checks | Subagent/worktree/planning process skills (coding-agent only) |

New endpoints: `/api/design`, `/api/security/status`, `/api/integrations`, `/api/humanizer/rules`,
`/api/tools/humanize/check`, `/api/tools/humanize/rewrite`, `/api/projects/:id/humanize`,
`/api/projects/:id/preflight`.
Reference-study additions (2026-12-25): `/api/video-types`; `/api/styles` now enriches each
style with `videoType`, `videoTypeLabel`, `subject`, `preview` and includes `videoTypes`.
`/whiteboard` is an in-app page embedding the vendored Inkplainer-OS studio at `client/public/whiteboard/index.html`; style `whtb` (`WHTB`) links to it via `/api/styles` (`tool: '/whiteboard'`). See `docs/INKPLAINER_WHITEBOARD.md` for CSP/offline notes.

## Checks
Run `npm run check` to re-probe every tool and validate the project layout (reports
`Styles: 116 implemented`).
Run `npm run verify` for verification-before-completion evidence (files, docs, client
build, live endpoints) and `npm run test:integrations` for the API-level integration test
(design tokens, security hardening, humanizer lint, pre-flight, integrations list).
`GET /api/system` returns the same live probe as JSON for the Admin page, including
`styles: 116`, `lemoStyles: 99`, the 8 `musicPresets` and `integrations: 5`.
