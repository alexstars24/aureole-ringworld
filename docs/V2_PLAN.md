# Ringworld v2 — plan

The game was renamed from Aureole to Ringworld on 2026-11-13; older text below may still say Aureole for the ring itself.

Version 2 keeps the world of v1 (same ring, same black hole, same towns and relics) and rebuilds everything else: a WebGPU renderer, real assets where they beat procedural ones, a designed soundtrack, and a main quest that guides the player from first contact to an ending.

Decisions already made by the owner:

| Question | Decision |
|---|---|
| Graphics API | WebGPU |
| Where to work | Claude Code, in this folder, on the owner's Mac |
| Game direction | A main quest to restore the failing ring; racing and town errands as side content |
| Third-party assets | Case by case, quality first; your judgement |
| Size | Quality over size, without bloat |

Everything below is a recommendation. Change it when you find something better, and say why.

## 1. Goals and limits

**Goals**

1. A first-time player always knows what to do next and why.
2. Every altitude looks finished: deep space, orbit, cloud tops, treetops, street level.
3. Smooth on the owner's MacBook Air at native resolution, with dynamic resolution as the safety net. Target 60 frames per second; never below 30.
4. The main quest takes roughly 60 to 90 minutes.

**Not in scope**

- Combat, multiplayer, mobile-first controls.
- A WebGL fallback for the game itself. Detect missing WebGPU and offer the v1 build instead.

## 2. Stack

| Choice | Reason |
|---|---|
| TypeScript + Vite | Typed world/render/game modules, instant reload, WGSL imported as text |
| Raw WebGPU, own double-precision maths (no `wgpu-matrix`: every world-scale value is f64 on the CPU and camera-relative on the GPU, which a float32 matrix library cannot help with) | The world needs a custom pipeline (camera-relative ring coordinates, cylindrical atmosphere, lensed sky). A general engine would fight it. |
| WGSL split into modules, concatenated at build time | Noise, terrain and shadow code are shared by render and compute passes |
| glTF 2.0 for meshes, KTX2/Basis for textures | Standard, compact, GPU-compressed |
| Web Audio with `AudioWorklet` for synthesis | Sample-accurate synths and a proper mix bus |
| Vitest for the pure logic (terrain mirror, quest state, save format) | The CPU and GPU terrain functions must agree; test it |

Consider Three.js's WebGPU renderer only for the prop and character-scale meshes if writing a glTF path by hand proves slow. Do not route terrain, sky or atmosphere through it.

## 3. World constants (unchanged from v1)

Circumference 10 240 km (64 noise cells of 160 km), radius about 1 630 km, band 160 km wide, rim walls 20 km high and 2.5 km thick, hull 5 km deep, light source 35 degrees off the ring plane, one sky rotation every 12 minutes at normal speed. Keep the v1 noise seeds so the geography, the 84 settlements and the 14 relics stay where they are.

## 4. Renderer

### 4.1 Frame

1. **Compute:** bake newly needed terrain tiles; cull and bin instances; update cloud and atmosphere volumes.
2. **Shadow maps:** four cascades from the light, covering the nearest 20 km or so.
3. **G-buffer pass** (reversed-Z `depth32float`): terrain, hull, props, vegetation, buildings.
4. **Lighting:** sun with cascades and the analytic ring shadow, sky and ring ambient, emissive.
5. **Water:** forward pass with screen-space reflection and refraction.
6. **Sky and atmosphere:** stars, black hole, volumetric clouds, aerial perspective.
7. **Transparent and additive:** beams, engine glow, particles.
8. **Post:** temporal antialiasing, bloom, exposure from a luminance histogram, tone map, grain.

Reversed-Z float depth replaces v1's logarithmic depth hack.

### 4.2 Terrain

- Keep the CDLOD quadtree over the ring's (along, across) surface coordinates and the camera-relative lattice noise.
- **Bake tiles with compute shaders** into a texture-array cache (height, normal, material weights), least-recently-used eviction. Shading then samples textures instead of running 20 noise octaves per pixel. This is the single largest performance gain available.
- **Real drainage.** The ring unrolls to a strip. Build one coarse global height field at load (for example 8192 x 128, about 1.25 km per texel), run flow accumulation on it, and derive rivers that run downhill to the seas and lakes. Carve valleys from that network. This replaces v1's rivers, which follow noise contours and sometimes climb.
- **Material detail up close:** triplanar rock, soil, sand and snow from tiling texture sets, blended by slope, height and climate; detail normals; parallax on rock.
- **Ground cover:** GPU-instanced grass, shrubs and rocks within a few hundred metres, faded by distance and density.

### 4.3 Light and shadow

- Cascaded shadow maps for terrain, vegetation and buildings near the camera.
- Beyond the cascades, bake a horizon angle per tile (ray-march the height field toward the light during the tile bake) so distant mountains shade the valleys behind them at dusk.
- Keep the analytic ring shadow for the terminator and the rim-wall shadow strip.
- Contact shadows or ambient occlusion in screen space for street-level depth.

### 4.4 Sky

- **Stars: sparse and pale.** This was an explicit correction from the owner. Keep v1's density and brightness as the ceiling.
- **Black hole:** precompute the Schwarzschild deflection into a lookup texture (impact parameter to exit direction and disk crossings), then shade the disk and lensed stars from it. Keep Doppler beaming, gravitational redshift and the animated disk. Consider a Kerr metric only if it changes the picture visibly.
- **Atmosphere:** keep the cylindrical-shell model. Add a multiple-scattering term, render scattering into a low-resolution froxel volume, and reproject over time.
- **Clouds:** a volumetric layer ray-marched at quarter resolution with temporal accumulation, driven by a weather map; cloud shadows on the ground; the player can fly through them.

### 4.5 Megastructure

The ring must look built. Model real relief on the hull and rim walls (plates, trenches, radiators, docking spines, conduit runs) at a few scales, with lights that read from orbit. Keep the rim towers and under-hull pylons. Add at least one large set piece per act location (see section 5).

### 4.6 Settlements and vegetation

- Replace v1's box buildings and lathe trees with proper meshes and level-of-detail chains, ending in impostors.
- GPU-driven instancing: a compute pass culls and bins instances; draw with indirect calls.
- Streets, squares, harbours and bridges laid out per town from the density map and the river network; lit windows and street lamps at night at believable levels.
- Wind animation on foliage.

### 4.7 Standard vantage points for before-and-after captures

High orbit; facing Erebus through the ring; the terminator at 2.6 km; the midnight meridian looking up at the lit arch; the top of the rim wall; beneath the hull; the starting coast at 7.8 km; farmland and river at 3.5 km; a city at night from 260 m; a town edge at 25 m by day; a forest floor; a mountain summit at dusk.

## 5. Game design

### Premise

The player is a survey pilot answering a beacon that has repeated for longer than its sender can have lived. The ring's attitude system has failed and the ring is drifting toward Erebus. Touching the first relic wakes the **Warden**, the ring's caretaker intelligence, which has no hands and needs a pilot. The towns below do not know anything is wrong.

### Structure

| Act | Place | What the player does | What it teaches or unlocks |
|---|---|---|---|
| Prologue: Arrival | Deep space to the first coast | Scripted approach, then free control; follow the beacon down through cloud to a harbour town | Look, thrust, boost, altitude-scaled speed |
| I. The Witness | Three spires | Reach each spire and complete a short resonance task (hold position in the beam, then fly its ring pattern) | Scanner, the strip map, the Warden's voice |
| II. The Gates | Five sky gates | Each gate starts a timed course through canyon, coast, city, desert and ice | Boost capacity and top-speed upgrades; ghost times for replay |
| III. The Rim | Rim wall and observatory | Trench runs along the wall to relight attitude jets; an alignment task at the observatory, timed to the disk's hot spot | Fine control; the scale of the structure |
| IV. The Keel | Beneath the hull | Re-couple the pylons in sequence in near darkness, guided by running lights | The underside; tension without combat |
| V. The Still Point | The hub | Final alignment at the centre; the axis lights from end to end; the drift stops | Ending, then free roam with time control and photo mode |

### Guidance

- **Objective line** on screen at all times: one sentence, with sub-steps when there are several.
- **Waypoint** to the current objective with distance and time to arrive; a key turns the craft toward it.
- **Compass ribbon** with the objective, nearby settlements and known relics.
- **Strip map:** the ring unrolled into a long band, showing terrain, the day-night edge, visited places and the objective; fast travel to places already visited.
- **The Warden** speaks in short text lines with a synthesised tone under them, and repeats or sharpens a hint if the player stalls.
- **Drift gauge** as the story clock. It advances with acts, not real time, so the player is never failed for sightseeing.

### Systems

- **Scanner:** hold to scan what is in front of the craft; reveals lore, marks resources and settlements, and is required at relics.
- **Energy:** boost drains it; sunlight and gate passes refill it. Flying on the night side is a real choice.
- **Upgrades:** three tracks (engine, energy, scanner), paid for by main-quest progress and side content.
- **Failure:** courses and timed tasks restart instantly from their start. Nothing sets the player back more than a minute.
- **Saving:** automatic, versioned, in local storage, with an export string as backup.

### Side content

- **Settlements (84):** each offers a rumour pointing at something nearby, and some have an errand (carry a message, find a lost survey drone, photograph a landmark).
- **Gate courses** can be re-flown against the player's own ghost.
- **Lore fragments** in remote places fill in who built the ring.
- **Photo mode** with a few composed challenges (the black hole rising behind the arch, a city under the lit far side).

## 6. Sound

The owner asked for sound on a par with the visuals. v1's synthesis was measured but never auditioned, so treat it as a sketch.

- **Score:** adaptive, in layers that cross-fade with place and state (deep space, daylight, night, tension, resolution). Keep one key and tempo family so transitions are seamless. Write it as real music first: themes for the ring, the Warden and Erebus, then orchestrate into stems.
- **Instruments:** better synthesis in an `AudioWorklet` (unison pads, granular textures, physical-model plucks and bells) and sampled instruments where synthesis sounds cheap.
- **World:** recorded ambience for wind, surf, rain, birds, insects and town life, positioned in space; a convolution reverb with a real impulse response.
- **Craft:** layered engine, air rush tied to speed and density, boost, scanner, gate pass.
- **Mix:** buses for music, world, craft and interface; a limiter on the master; aim near -16 LUFS; check on laptop speakers and headphones.
- **Listen to it.** Ask the owner to play each milestone with sound on and say what he hears.

## 7. Assets

Use third-party assets where they clearly beat what can be generated, and generate where generation is better.

| Kind | Default |
|---|---|
| Terrain shape, sky, black hole, atmosphere, hull plating, town layout | Procedural |
| Trees, plants, rocks, buildings, ships | Meshes, CC0 where suitable, otherwise modelled in code |
| Ground and wall materials | CC0 texture sets, compressed to KTX2 |
| Ambience and instrument samples | CC0 recordings |

Rules: public-domain (CC0) only unless the owner approves otherwise; check the licence on each asset's own page at download time; record source, author, licence and date in `ASSETS.md`; restyle so the set looks like one world. Load by area and on demand. As a working budget, keep the first load under about 15 MB and the whole game under about 80 MB.

## 8. Milestones

Each ends with captures at the standard vantage points, frame times on the owner's machine, and a short note of what is still weak.

1. **Skeleton.** Vite project, WebGPU device, camera-relative frame, v1 terrain function ported to WGSL with the JavaScript mirror under test, flat-shaded ring you can fly around.
2. **Terrain cache and drainage.** Compute-baked tiles, global flow network, rivers and lakes, materials.
3. **Light and air.** Cascades, horizon shadows, atmosphere volume, volumetric clouds, water.
4. **Sky and structure.** Black hole from the lookup table, sparse stars, modelled hull and rim, night lights.
5. **Life.** Vegetation, settlements, GPU-driven instancing, level of detail.
6. **Image.** Temporal antialiasing, exposure, tone map, bloom, dynamic resolution.
7. **Game.** Quest state machine, guidance interface, strip map, scanner, energy, upgrades, saving; Prologue and Act I playable end to end.
8. **Acts II to V** and side content.
9. **Sound.** Score, world, craft, mix.
10. **Polish.** Play the whole quest, fix what drags, tune difficulty and pacing.

Getting milestone 7 playable early is worth more than finishing the renderer first: build 1, a thin slice of 2 to 4, then 7, then return.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Tile seams and popping from the bake cache | Bake with a border texel; keep the CPU and GPU distance metric identical; morph as v1 does |
| Temporal ghosting on thin geometry and fast flight | Velocity buffer, history rejection by depth and luminance, lower history weight at speed |
| WebGPU differences between browsers | Develop in Chrome, check Safari regularly, avoid optional features without a fallback |
| Scope | The act table is the scope. Cut side content before cutting an act; cut an act before shipping one that is not fun. |
| Sound judged only by meters | Schedule listening sessions with the owner at milestones 7 and 9 |

## 10. Revisions after milestone 1 (2026-11-13)

Findings from the first real-GPU runs, and what they change. Measurements are in `docs/NOTES.md`.

1. **Performance decides the order.** The v1 approach costs 45–80 ms per frame at native resolution on the owner's M4 Air: per-pixel terrain noise (up to 56 ms) and the per-pixel atmosphere march (up to 32 ms). Playtesting the guided game at 15–25 frames per second would teach the wrong lessons about feel and pacing. New order: **milestone 2 (terrain cache) and the atmosphere part of milestone 3 first, then milestone 7**, then the rest. The "build 7 early" principle stands; it just moves behind the two changes that make the game run.
2. **Native resolution is the wrong target for a fanless laptop.** Plan for about 0.6–0.75 render scale with temporal upsampling (milestone 6), and spend the saved time on detail. Measure sustained frame times, not short bursts, because the Air throttles.
3. **Distribution versus assets.** The build is currently one double-clickable file, which is convenient. A page opened from disk cannot load neighbouring files, so every texture, mesh and sound must be inlined (base64 adds a third) or generated. This sits against section 7's 15 MB first load and 80 MB total. Keep it while it costs little: procedural first, small CC0 assets inlined. When large assets arrive, compare inlining, hosting and a local server, and pick the best.
4. **The renderer is now a measured baseline.** Milestone 1 is a faithful port of v1's look, so every later change can be compared before and after at the 12 vantage points (`tools/vantages.mjs`) with real frame times (`tools/perf.mjs`).
