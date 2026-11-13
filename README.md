# Ringworld

Fly a small craft anywhere around a ring world that orbits the black hole Erebus, from deep space down to the streets of its towns.

## To play

Double-click **`Ringworld.html`**. It is the whole game in one file and needs a browser with WebGPU (current Chrome, Edge or Safari). Without WebGPU the page offers version 1 instead.

That is the only file to open. Everything else in this folder is source code, tools or reference.

## Folder

| Path | What it is |
|---|---|
| `Ringworld.html` | The game. Rebuilt from `src/` by `npm run build`. |
| `src/` | Version 2 source: `world/` (terrain, placement), `gpu/` (renderer), `shaders/` (WGSL), `game/` (flight, HUD), `main.ts` |
| `index.html` | Source page for development. Opening it directly shows nothing; it only works through `npm run dev`. |
| `tests/` | Checks that version 2's world is identical to version 1's |
| `tools/` | Screenshot, performance and self-test scripts that drive Chrome on the real GPU |
| `docs/V2_PLAN.md` | The plan for version 2 |
| `docs/NOTES.md` | Milestone log: what was done, measured frame times, what is still weak |
| `v1/` | Version 1: `dist/index.html` is the playable v1 (WebGPU fallback); `src/` is kept as the reference the tests compare against |
| `captures/` | Screenshots from the tools (not in git) |

## For development

```bash
npm install
npm run dev          # http://localhost:5173 with live reload
npm test             # world equivalence tests
npm run build        # writes Ringworld.html
node tools/shots.mjs v2          # the 12 standard vantage points -> captures/
node tools/perf.mjs              # GPU frame time per vantage at 2560x1600, GPU-vs-CPU terrain check
```

The tools need the dev server running and use the installed Google Chrome, which gets the real GPU even headless.
