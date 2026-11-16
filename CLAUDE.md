# Ringworld

A browser game set on a small ring world that orbits the black hole Erebus. You play a character who walks, swims, climbs and, early on, gains flight. The whole 24 km ring is one playable world. The plan is in `docs/V2_PLAN.md`, the milestone log with measured frame times in `docs/NOTES.md`, the folder map in `README.md`; read them before writing code.

## How to treat instructions here

The owner said (2026-11-13) that nothing they say is a hard rule: every request is a suggestion to weigh with judgement, and every question is a question to answer and teach, not an instruction to change something. Disagree when there is a better option, and explain why. This file and the plan were written by Claude sessions, not by the owner: treat them as proposals too, and replace any part you can do better.

## Direction (owner's suggestions)

- One playable world: every place reachable; you are a character, not a free camera; flight early for travel; teleport anchors; Genshin Impact as a reference for what works.
- Landscape and light realistic and visually striking; characters may be stylized.
- Varied landscapes, swimmable water, towns with residents. Moderate combat, mostly against the ring's native creatures (owner, 2026-11-16).
- Sound weighs as much as the picture.
- Visual choices (sky, black hole, aurora, sun, stars) are Claude's to make for the most striking result; they are not player settings.
- Find and fix flaws yourself: test in a real browser on the real GPU, look critically, refine before reporting.

## Working rules

- Replies to the owner in Chinese when they write Chinese, with English technical terms in parentheses. Code, comments, docs, commit messages and in-game text in English.
- Lead with the conclusion; say plainly what is untested.
- Interface: serif type (the owner's Anthropic Serif, `src/claude-serif.woff2`; Georgia for titles but never for digits); dark `#141413` or ivory `#F0EEE6` backgrounds; Claude orange `#D97757` as the single accent; hairline rules; no rounded cards, pills, gradients or icon decoration.
- After visual changes, capture the standard views (`tools/shots.mjs`) and compare before and after. After performance-relevant changes, record frame rate in the real game loop (`tools/fps.mjs`) and the work per frame (`tools/load.mjs`: triangles and draw calls by part, which heat cannot distort); compare two builds with `tools/ab.mjs`. Never benchmark while the owner may be playing: both share the GPU.
- Downloading assets needs the owner's go-ahead per batch; record each in `ASSETS.md`.
- Commit small and often. Old versions live in git history, not in the folder.
- `captures/` is scratch for before/after comparisons: once a pass is committed, delete its captures (the owner asked to keep the folder small; nothing there is kept).

## Build and tools

- `npm run dev` for development (http://localhost:5173). `npm run build` writes one self-contained `Ringworld.html` (git-ignored; the temporary `dist/` is removed); it runs when opened from disk.
- `tools/` drives the installed Google Chrome, which gets the real Apple GPU even headless: `shots.mjs` (captures), `fps.mjs` (frame rate per view in the real loop at the owner's display density), `cost.mjs` (cost of each scene part), `filecheck.mjs` (opens the build from disk and plays). Headless and a visible window measured the same.
- Owner's machine: MacBook Air M4, 16 GB, 2560 × 1664, no fan (long runs throttle).

## Lessons that cost time

- Measure performance only in the real requestAnimationFrame loop. Three.js renders a scene pass at most once per animation frame, so calling render() many times in one task measures only post-processing; waiting for the GPU after every frame measures latency and low GPU clocks instead.
- Three.js data textures are not sRGB-decoded; decode photographs in the shader.
- Three.js WebGPU: shadow updates are per light (`light.shadow.autoUpdate/needsUpdate`); a shadow camera needs `updateProjectionMatrix()` after its bounds change; materials with a custom `positionNode` need `receivedShadowPositionNode`; inside a post pass the camera nodes refer to the pass's own camera.
- Run `npm test` before every commit (a constant change once went untested).
- On Apple GPUs, timestamp queries per pass overlap; attribute time by the gaps between consecutive pass ends.
- WGSL: derivatives and implicit-LOD sampling must sit in uniform control flow; `target`, `meta` and `fn` are reserved words (also as attribute names); use an own `sstep` because `smoothstep` with reversed edges is undefined on some backends.
- A page opened from disk cannot load neighbouring files; everything the build needs must be inlined.
- Ridged noise combined with slope-based erosion needs a smooth absolute value, or heights jump along ridge crests.
- Level-of-detail distance must be the identical expression on CPU and GPU, or neighbouring tiles disagree.
- Screen-space derivatives of large or wrapped coordinates are garbage; derive filter widths from the precise coordinate.
- Pure metering overexposes daylight; cap exposure by whether the camera itself is sunlit.
- Stars must sit far below the daytime sky's radiance; night emissive averages near 0.05, or cities turn into glowing slabs.
- For laptop speakers keep less than about 60% of the energy below 150 Hz.
- The fanless laptop throttles within minutes of benchmarking; frame times drift by 2x. Judge cost by triangles per frame and by interleaved A/B, not by sequential runs.
- Grids over the ring must divide 30 000 m exactly (a 32 m cell gave a fractional width and silently broke the lookup).
- Per-instance work belongs in a compute pass (`instancedArray`), not in every vertex: grass did its ground rules in all 42 vertices of each tuft.
- Compile shaders behind the title (`renderer.compileAsync`), or the first frames freeze.
