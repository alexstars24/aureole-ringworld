# Milestone log

Newest first.

## 2026-11-13 · Direction change

The owner redirected the game: a 24 km ring that is one playable world, a character instead of a free camera, flight gained early, realistic landscape and light, stylized characters, very little combat. The plan was rewritten (`docs/V2_PLAN.md`). Milestone 1 below remains useful for its tools, the sky shader and the measurements; its 10 240 km world is retired. v1 was removed from the folder (in git history).
 Each entry: what changed, how it was verified, frame times on the owner's machine, what is still weak.

Machine: MacBook Air, Apple M4 (8-core GPU), 16 GB, display 2560 × 1664. Frame times are GPU time from timestamp queries in headless Chrome on the real GPU, measured at the 12 standard vantage points (`tools/perf.mjs`). The Air has no fan, so long runs throttle; treat differences under about 15% as noise.

## 2026-11-13 · Milestone 1: skeleton

**Done**

- Vite + TypeScript project, single-file production build (`Ringworld.html`, 100 KB) that runs when opened from disk.
- World port: constants, terrain mirror, climate, ring shadow, settlement and relic placement. `npm test` proves it identical to v1: terrain bit-exact at 20 000 random points and every octave cut; the same 84 towns, 14 relics and density map.
- WebGPU renderer: a direct WGSL port of v1's terrain, hull, sky, atmosphere, bloom, exposure and tone map, with reversed-Z `depth32float` replacing v1's logarithmic depth.
- GPU-vs-CPU check (`__dbg.terrainSelfTest`): at 16 384 points from 1 m to 200 km from four camera positions, the GPU terrain matches the CPU to at most 1.0 cm (mean under 1 mm). The camera-relative integer lattice works in WGSL.
- Flight model, collision, title screen and readout ported from v1. The game is renamed **Ringworld** at the owner's request.
- Tools: `shots.mjs` (vantage captures and montage), `perf.mjs` (frame times and per-pass split), `filecheck.mjs` (opens `Ringworld.html` from disk and flies).
- Version 1 ran on a real GPU for the first time (`captures/v1-baseline`). It renders as intended; the exposure and night lighting look right.

**Frame time at 2560 × 1600 (native)**

| Vantage | Total | Terrain | Atmosphere | Bloom |
|---|---|---|---|---|
| high orbit | 24 | 4 | 14 | 5 |
| midnight meridian | 45 | 8 | 32 | 4 |
| start coast 7.8 km | 57 | 33 | 19 | 4 |
| farmland 3.5 km | 70 | 51 | 14 | 4 |
| town edge 25 m | 82 | 56 | 21 | 4 |
| median of 12 | about 46–62 | | | |

Milliseconds. At 1280 × 800 the median is about 33 ms. Dynamic resolution keeps play fluid by dropping the render scale, but native resolution is out of reach with v1's approach. **The per-pixel terrain noise and the per-pixel atmosphere march are the two costs**, exactly the parts milestones 2 and 3 replace.

**Still weak** (all known; scheduled)

- Performance, as above.
- No trees, buildings, relics, rim towers or beams yet: v1's crude versions were deliberately not ported; milestone 5 replaces them.
- Close-up ground is flat colour (forest floor, town edge at 25 m).
- No sound, no guidance, no quest.
- The `gpu … ms` readout in the corner is a development aid and will move behind a key.
