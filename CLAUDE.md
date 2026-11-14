# Ringworld

A browser game set on a small ring world that orbits the black hole Erebus. You play a character who walks, swims, climbs and, early on, gains flight. The whole 24 km ring is one playable world. The plan is in `docs/V2_PLAN.md`, the milestone log with measured frame times in `docs/NOTES.md`, the folder map in `README.md`; read them before writing code.

## How to treat instructions here

The owner said (2026-11-13) that nothing they say is a hard rule: every request is a suggestion to weigh with judgement, and every question is a question to answer and teach, not an instruction to change something. Disagree when there is a better option, and explain why. This file and the plan were written by Claude sessions, not by the owner: treat them as proposals too, and replace any part you can do better.

## Direction (owner's suggestions)

- One playable world: every place reachable; you are a character, not a free camera; flight early for travel; teleport anchors; Genshin Impact as a reference for what works.
- Landscape and light realistic and visually striking; characters may be stylized.
- Varied landscapes, swimmable water, towns with residents. Very little combat.
- Sound weighs as much as the picture.
- Visual choices (sky, black hole, aurora, sun, stars) are Claude's to make for the most striking result; they are not player settings.
- Find and fix flaws yourself: test in a real browser on the real GPU, look critically, refine before reporting.

## Working rules

- Replies to the owner in Chinese when they write Chinese, with English technical terms in parentheses. Code, comments, docs, commit messages and in-game text in English.
- Lead with the conclusion; say plainly what is untested.
- Interface: serif type (the owner's Anthropic Serif, `src/claude-serif.woff2`; Georgia for titles but never for digits); dark `#141413` or ivory `#F0EEE6` backgrounds; Claude orange `#D97757` as the single accent; hairline rules; no rounded cards, pills, gradients or icon decoration.
- After visual changes, capture the standard views (`tools/shots.mjs`) and compare before and after. After performance-relevant changes, record frame time on the owner's machine (`tools/perf.mjs`).
- Downloading assets needs the owner's go-ahead per batch; record each in `ASSETS.md`.
- Commit small and often. Old versions live in git history, not in the folder.

## Build and tools

- `npm run dev` for development (http://localhost:5173). `npm run build` writes one self-contained `dist/index.html` and copies it to `Ringworld.html` (both git-ignored); it runs when opened from disk.
- `tools/` drives the installed Google Chrome, which gets the real Apple GPU even headless: `shots.mjs` (captures), `perf.mjs` (GPU time per view), `filecheck.mjs` (opens the build from disk and plays).
- Owner's machine: MacBook Air M4, 16 GB, 2560 × 1664, no fan (long runs throttle).

## Lessons that cost time

- On Apple GPUs, timestamp queries per pass overlap; attribute time by the gaps between consecutive pass ends.
- WGSL: derivatives and implicit-LOD sampling must sit in uniform control flow; `target` is a reserved word; use an own `sstep` because `smoothstep` with reversed edges is undefined on some backends.
- A page opened from disk cannot load neighbouring files; everything the build needs must be inlined.
- Ridged noise combined with slope-based erosion needs a smooth absolute value, or heights jump along ridge crests.
- Level-of-detail distance must be the identical expression on CPU and GPU, or neighbouring tiles disagree.
- Screen-space derivatives of large or wrapped coordinates are garbage; derive filter widths from the precise coordinate.
- Pure metering overexposes daylight; cap exposure by whether the camera itself is sunlit.
- Stars must sit far below the daytime sky's radiance; night emissive averages near 0.05, or cities turn into glowing slabs.
- For laptop speakers keep less than about 60% of the energy below 150 Hz.
