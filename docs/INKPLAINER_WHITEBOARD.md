# Inkplainer-OS Whiteboard Integration (Style `whtb` / `WHTB`)

The old built-in whiteboard studio (`WhiteboardPage` + `client/public/whiteboard-animator.html`, showcase SVG and hero SVG) has been removed and replaced with the open-source **Inkplainer-OS** whiteboard animation engine (Apache License 2.0, `https://github.com/NadirWeb-App/Inkplainer-OS`).

## What was added

- Vendored static app under `client/public/whiteboard/`:
  - `index.html`, `animations.js`, `images/` (36 WebP hand graphics), `favicon.svg`, `site.webmanifest`
  - `LICENSE`, `README.md` (upstream license and attribution)
  - `mp4-muxer.mjs` (vendored from `mp4-muxer@5.2.2`, previously loaded from jsDelivr)
  - `fonts.css` + `fonts/` (37 WOFF2 files, self-hosted copies of the Google Fonts used by Inkplainer)
- `/whiteboard` page (`client/src/pages/WhiteboardPage.jsx`) embeds `/whiteboard/index.html` inside the isolated `.wb-embed-wrap` iframe. It also offers an "Open Fullscreen" link to the same file.
- Style registry entry `id: 'whtb'`, `code: 'WHTB'`, name **Whiteboard (Inkplainer)**, category `2D Animation`, `tool: '/whiteboard'`, alongside the untouched 99 Lemo styles. A legacy alias maps saved projects that still use the old style id `whiteboard` to `whtb`.
- `StylesPage` shows the `WHTB` badge, an "Open tool" button for styles that have a `tool` path, and the style is available in the Home creation flow (`CreateFlow` whiteboard fallback uses `whtb`).

## CSP changes

All responses inherit the global strict CSP from `server/security.js` (`script-src 'self'`, `frame-ancestors 'none'`, ...). Inkplainer is a static HTML app with inline `<script>` blocks, so `server/index.js` adds a dedicated route for `/whiteboard/index.html` that overrides the headers for that document only:

```
default-src 'self';
script-src 'self' 'unsafe-inline';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
media-src 'self' data: blob:;
font-src 'self' data:;
connect-src 'self' blob: data:;
worker-src 'self' blob:;
frame-ancestors 'self';
base-uri 'self';
form-action 'self';
object-src 'none'
```

It also sets `X-Frame-Options: SAMEORIGIN` (instead of the global `DENY`), so the `/whiteboard` React page can frame it. The rest of the Alavudin site retains the strict global headers.

## External dependencies / offline fallback

Inkplainer upstream loads two external resources by default:

| Upstream dependency | Local replacement in this repo | Notes |
| --- | --- | --- |
| Google Fonts stylesheet (`fonts.googleapis.com`, 2 URLs) | `client/public/whiteboard/fonts.css` + 37 local `.woff2` files | Works with strict `font-src 'self'` CSP and completely offline. All 9 font families used by Inkplainer (Caveat, DM Sans, Patrick Hand, Permanent Marker, Roboto, Merriweather, Space Mono, Nunito, Geist) are bundled. |
| `mp4-muxer@5.2.2` ES module from jsDelivr | `client/public/whiteboard/mp4-muxer.mjs`; import changed to `import('./mp4-muxer.mjs')` | Required for MP4 export via WebCodecs; no CDN access needed. |

With these changes `/whiteboard/index.html` makes no external network requests and works fully offline.

## WebCodecs / export requirement

Inkplainer records MP4 via WebCodecs and WebM via MediaRecorder/WebCodecs. Browsers only expose WebCodecs in a **secure context**:

- `http://127.0.0.1:7788/whiteboard` or `http://localhost:7788/whiteboard` works on the local machine.
- LAN plain-HTTP access (e.g. `http://192.168.x.x:7788`) will not have WebCodecs; use HTTPS or localhost for MP4 export.
- Chrome/Edge support both WebM and MP4; Firefox/Safari fall back to WebM when MP4 is unavailable.

## Manual verification steps

1. Run `npm run build` then `npm start` and open `http://127.0.0.1:7788/whiteboard`.
2. Confirm the page heading is "Inkplainer Whiteboard Animation" and the embedded Inkplainer editor loads (Projects / topbar, right panel with Animation and Drawing tabs, "Smooth hand movement" toggle, layer list).
3. Click **Open Fullscreen** and verify `/whiteboard/index.html` opens in a new tab.
4. Add an image or text layer, switch between Animation and Drawing tabs, toggle **Smooth hand movement**, and click Generate to preview the hand-drawn animation.
5. Export as **WebM** and **MP4** (1080p/720p). MP4 should work on `localhost`/`127.0.0.1` in Chrome/Edge; confirm no CSP errors in DevTools Console.
6. Open `http://127.0.0.1:7788/styles`, search "Inkplainer" or "WHTB", verify the `WHTB` badge and **Open tool** button navigate to `/whiteboard`.
7. On Home, pick the **Whiteboard animation** video type, confirm the sub-style shows **Whiteboard (Inkplainer)**, and confirm an empty prompt routes to `/whiteboard`.
8. Check offline behavior: DevTools Network tab shows no requests to `fonts.googleapis.com` or `cdn.jsdelivr.net`; all fonts and `mp4-muxer.mjs` load from `/whiteboard/`.
