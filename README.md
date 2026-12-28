# ALAVUDIN LAMP ERA

AI video creation studio (real generation pipeline).

## Stack

- React + Vite client (`client/`)
- Express server (`server/`)
- Canvas / WebGL / HyperFrames renderer (`renderer/`)
- Lemo 99 styles library (`server/engine/lemoStyles.json`)

## Setup

```bash
npm install
npm run build
npm start
```

Server runs on the port configured in `server/config.js`. Configure providers and API keys from the in-app Admin page (stored locally in `data/settings.json`, never committed).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Start server |
| `npm run build` | Build client |
| `npm run dev` | Dev server + client |
| `npm run check` | Static checks |
| `npm run verify` | Verification |

## Notes

`data/` (settings, API keys, projects, renders, cache) is git-ignored.
