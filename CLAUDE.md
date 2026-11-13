# Ringworld

A browser game: fly a small craft anywhere around a ring world that orbits the black hole Erebus, from deep space down to the streets of its towns. Version 1 (WebGL 2, single file, exploration only) is finished and lives in `v1/`. The job now is **version 2: a WebGPU rebuild that is a real, guided game**. The full plan is in `docs/V2_PLAN.md`, the milestone log with measured frame times in `docs/NOTES.md`, the folder map in `README.md`; read them before writing code.

The game is called **Ringworld** (owner's decision, 2026-11-13; it was "Aureole" before). The project folder keeps its old name.

## What the owner would like

The owner said (2026-11-13) that none of this is a hard rule: every request is a suggestion to weigh with judgement, and every question is a question to answer and teach, not an instruction to change something. Disagree when there is a better option, and explain why. This file and `docs/V2_PLAN.md` were written by earlier Claude sessions, not by the owner: treat them as proposals too, and replace any part you can do better.

- It must read as a **ring world**: an engineered megastructure, not a landscape with an arch behind it. From the surface the far side arches across the sky.
- Fly anywhere, deep space to ground level, with no loading breaks.
- **Visually stunning, highly detailed, cinematic.** Detail was asked for twice; treat "more detailed" as a standing bar.
- **Deep space is nearly empty: a few pale stars.** A dense starfield was explicitly rejected.
- **Sound gets the same weight as the visuals.**
- **A real game with guidance**, not free wandering. Chosen direction: a main quest to restore the failing ring (see the plan).
- **WebGPU**, and other modern techniques where they help.
- **Quality first.** Do not trade quality for a small download, but do not bloat it either.
- **Find and fix flaws yourself.** Test in a real browser, look at the result critically, and refine before reporting. Do not wait for the owner to point problems out.

## Working rules

- How the game is opened today: `npm run build` inlines everything into one `Ringworld.html`, which runs straight from disk. This is a technical choice made for convenience, not an owner requirement; revisit it if assets make it awkward.

- Reply in Chinese when the owner writes in Chinese, with English technical terms in parentheses. Code, comments, docs, commit messages and all in-game text are in English.
- Be concise and direct. Lead with the conclusion. Say plainly what is untested or uncertain.
- Challenge weak ideas, including the owner's and the ones in this file, and propose a better option.
- Interface design defaults: serif type throughout (body in Times New Roman, or the owner's Anthropic Serif webfont if he supplies it; Georgia for titles but never for digits); one background per screen (ivory `#F0EEE6` or dark `#141413`); Claude orange `#D97757` as the single accent; hairline rules; no rounded cards, pills, gradients, glows or icon decoration; high information density; every element earns its place.
- After any visual change, capture the standard vantage points (list in the plan) and compare before and after. After any performance-relevant change, record frame time on the owner's machine.
- Commit small and often.

## Version 1 at a glance (`v1/`)

`node build.mjs` concatenates `src/*.js` into `dist/index.html` (about 160 KB, no dependencies). `window.__dbg` exposes camera, time and render hooks for scripted screenshots.

| File | Role |
|---|---|
| `10_const.js` | World constants: circumference 10 240 km (radius about 1 630 km), band 160 km wide, rim walls 20 km high |
| `20_glsl.js` | Shared GLSL: camera-relative integer-lattice noise, terrain function, analytic ring shadow, cloud cover |
| `30_terrain.js` | Exact JavaScript mirror of the terrain function, for collision and placement |
| `40_shaders_world.js` | Terrain (biomes, water, rivers, farmland, town ground) and hull shaders |
| `45_shaders_sky.js` | Composite pass: stars, lensed black hole, clouds, atmosphere; bloom; exposure; tone map |
| `50_gl.js`, `60_engine.js` | WebGL helpers; frame setup, CDLOD tile selection, render passes |
| `55_world.js` | Deterministic placement of 84 settlements and 14 relics, density map, lore |
| `62_scatter.js` | Instanced trees and buildings generated per lattice cell around the camera |
| `64_props.js` | Relic meshes, rim towers, light beams |
| `70_audio.js` | Generative score and flight/world sound, all synthesised |
| `80_game.js` | Input, flight model, collision, discoveries, HUD, codex and fast travel |

`v1/dist/index.html` is the playable v1 and the fallback when WebGPU is missing. `v1/src/` stays as the reference that `tests/terrain.test.ts` compares v2 against. v1's sandbox-only tools were removed; `tools/` replaces them and drives the installed Chrome, which gets the real Apple GPU even headless (`tools/shots.mjs v1` still captures v1).

### Ideas from v1 worth carrying forward

- **Precision scheme.** Every noise octave runs on an integer lattice addressed relative to the camera (`uCell` + `uFrac` per octave, computed in double precision on the CPU). The pattern wraps exactly once around the ring and stays exact from orbit to centimetres. Positions are computed in a camera-local ring frame (tangent, up, axial), never in world coordinates.
- **One light, one shadow function.** The accretion disk is the sun. The ring's own shadow is analytic (ray against the band and rim walls), which gives the terminator, the wall shadows and the day-night cycle for free.
- **Atmosphere as a cylindrical shell** held in by the rim walls, ray-marched in up to two segments (near side, far side), with cloud-deck crossings handled as events along the ray.
- **Speed scales with distance to the surface** (0.25 x distance per second, boost x6), which makes one control scheme work at every scale.
- **Deterministic world.** Towns and relics are placed from a survey of the terrain, so the ring is identical on every visit.

### Known weaknesses of v1

- Noise is re-evaluated per pixel every frame (up to 20 octaves). This is the main cost.
- No cast shadows from terrain, buildings or trees. No antialiasing. Single scattering only. A flat cloud layer.
- Trees and buildings are crude procedural shapes. Rivers follow noise contours rather than flowing downhill.
- No game structure beyond finding things.
- First run on a real GPU on 2026-11-13 (`captures/v1-baseline`): it renders as intended. At native resolution its approach costs 45–80 ms per frame on the owner's M4 Air, dominated by per-pixel terrain noise and the per-pixel atmosphere march. The sound was measured, never listened to.

### Lessons that cost time

- Ridged noise combined with slope-based erosion needs a smooth absolute value, or heights jump along ridge crests and show as vertical curtains.
- The level-of-detail distance must be the identical expression on CPU and GPU, or neighbouring tiles disagree and skirts show as walls.
- Screen-space derivatives of large or wrapped coordinates are garbage; derive filter widths from the precise coordinate.
- Pure metering overexposes daylight. Cap exposure by whether the camera itself is sunlit and in air.
- Stars must sit far below the daytime sky's radiance, and night emissive averages should stay near 0.05, or cities turn into glowing slabs.
- For laptop speakers keep less than about 60% of the energy below 150 Hz.
