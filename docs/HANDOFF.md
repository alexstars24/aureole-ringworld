# Resuming Ringworld

Read [AGENTS](../AGENTS.md) first, including the shared-main procedure. This is the **current state**, not a second backlog. [Roadmap](ROADMAP.md#delivery-order) owns order and approval; [Devlog](DEVLOG.md) owns dated evidence and failed trials. If asked only to read, report the current build, the open problems and a proposed first check; do not start the next round.

## Where we are

**The Narrows below Cedarholt is the current visual study in Cedar Vale.** Start at strip position (7826, 4), looking 27° along the bank, or use the [review views](LANDSCAPES.md#the-narrows). Run `npm run bake` before building. The v5 sky survey accompanies the new valley relief. Review [the route](LANDSCAPES.md#cedar-vale-in-play) from the grass, street and air. Retain the main river, resident access, glass and inhabited arch. Further regions, full building replacement and resource streaming remain open.

**Maren ships provisionally.** The owner still finds her unnatural and has paused further character work. The owner has started the world rebuild in Cedar Vale. The owner rejected both the head in `a89c80b` and the next local version. The replacement keeps the [approved front, both profiles and rear](ART.md#maren). Compare the unposed game model against those studies, especially the expression from the front and three-quarter angles, temple roots, ear folds and the shape of the rear hair. The rear should read in relief without the colour atlas. Likeness is still open. Leave movement and expression work separate. A normal build includes the new asset. Keep saddle and slope checks open. Keep [world generation](LANDSCAPES.md#world-generation-study) separate.

The rebuilt logging track runs slower at equal resolution than 3cfc872 in both directions. Check the [measurements](DEVLOG.md) before expanding to another region. Keep the owner's reports of long loads, low teens and repeated movement stalls open. Compare `node tools/moving-body.mjs previous.html Ringworld.html` in both orders, on battery as well as AC. The December 31 changes overlapped rig loading and limited queued frames. See [measurements and remaining uncertainty](DEVLOG.md). Short hill runs cannot clear a sustained hitch report.

One offline-capable WebGPU exploration game. Inside a 24 km ring, the far side is real terrain overhead. Walk, fly, glide, dive, ride and visit settlements without an assigned quest. Play the [published build](https://alexstars24.github.io/aureole-ringworld/) or open `Ringworld.html` in desktop Chrome. Saves are local to the origin. Never replace a player's save to stage a test. The [README](../README.md) explains controls, build and routes.

**Round 05 is in review.** Six plant studies are already deployed by habitat. Do not restart from isolated assets. Rounds 01–03 are still subject to play review. Round 12's main structural change is already present: one solid royal island and one exterior field core; no surrounding fragments or second buried royal chamber. Needlewater Cascade is a separate place. The collaborator removed grapple travel in a3eb2fe. Legacy controls can still mention it: check dialogue and key migration before removing names.

| Equal priorities | Current implementation | What would disprove success |
| --- | --- | --- |
| Frame pacing | Static stand records, reused geology, tighter terrain bounds, separate eye and sun tests for rigid walls and a shorter indirect list for fading grass. See [timings](DEVLOG.md). | Recurring hitches while moving, especially waterline, dense stands and meadow. Goal: at least 30 fps per route on an M4 Air class machine with 16 GB. A short adaptive pass is insufficient. |
| Material scale | Grain in metre coordinates; colour and relief stay aligned on rock. Nearby grass has a short-blade layer independent of broader clumps. Sand and gravel share one wet evaluation. | Motion looks blurred or shimmers. Grey stripes or dirty patches remain on bare slopes; field boundaries, dunes, wet soil and beds need independent checks. |
| Physical form | The White Nail now rises to 790 m. The summit, side ridges and gullies are in the 4 m ground survey. The pass and tarns retain their approach. | Check both saddles from the lake. Long smooth faces, straight cuts between rock and grass and an obstructed glide to the court need review. |

**First review.** Start with the [pasture and divide](concepts/grass-and-divide.jpg). The owner rejected the patchwork in `922dad6`. Keep distant pasture continuous green with variation from light and relief. Compare `hill-pasture`, `high-pasture`, `wood-hollow` and `wet-meadow` in motion. Check flat green openings, repeated marks, triangular margins and shimmer. At `ice-spur` look up at the range and return from `ice-banks`. Check the actual flight from the new summit. Dive early and level out over the valley. From `922dad6` run `npm run bake` before building.

**Performance.** The first matched four-route run against `922dad6` at 1920 × 1248 moved from 20.7 to 33.1 median fps. In reverse the medians were 31.2 and 32.3. The hill still averaged 28.9 and waterline fell from 26.2 to 24.8 with 7 to 15 intervals over 50 ms. No reliable speedup. See [timings and limits](DEVLOG.md). Next measure sustained waterline and hill travel with shadow refreshes and vegetation uploads. Keep the same density and pixel policy.

## Decisions that should survive a new chat

- A screenshot is a lead. Find the common generator and check another habitat and a control. Prefer an observable, shared fix over many local exceptions. Give short progress reports with the finding, consequence and next experiment. Stop a local investigation when it no longer changes a wider decision.
- No camera-centred growth rings, also in yellow crops. Cut lawns low, vary wild heights, reserve tall stands for the right habitat. Dense vegetation hides actual earth. In the distance preserve coverage, not inflated blades. Reject a flat green carpet, broad watercolour patches, grid lines and stair-step ecotones. Let drainage, exposure, disturbance and land use explain change.
- Match texture scale, outlines and physical contact. Never blur the entire image, thicken haze, lower resolution or place an invisible wall to conceal a defect. Low soft shrubs yield. Trunks, solid stone and walls stop the body; gaps remain passable. Test both camera and body. A cave descends below the continuous surface instead of adding a mound.
- Water must read as moving water even at a shallow bank. Preserve legibility below the surface without exposing every stone from above. Check the same shelf from land, air and below.
- [Plant workflow](../art/README.md): credited reference → editable source → portable export → matched field check. The Poly Haven study is a reference, not a packaged model or permission for a library import. Do not conflate Blender preview, approved runtime geometry and distant prints. Track credits in [ASSETS](../ASSETS.md).
- Build on Three.js and WebGPU. Discuss world generation after the character review. Review anatomy, clothing, rig and play together in 06–09. 10–14 cover ecotones, bare surfaces, island review, geology and water. 15–20 include architecture, physical interactions that take time, boat access and handover, mounts and creatures. 21–24 cover light, sky, colour and score. Review light during all rounds. Preserve distant clarity, sharp moving stars and the 24-minute sky cycle. Interim music uses whole movements and silence; [Audio](AUDIO.md) owns timing versus original musical identity.

## Repeatable checks

Use Node 26 and Chrome with WebGPU. Fresh clone: `npm ci` then `npm run bake`. Existing checkout: inspect the whole pulled range for world/places inputs; rebuild only when required. The large baked files and HTML are untracked. Keep an old disk build outside the repository before replacing it. Use one heavy job at a time, not alongside the player's session.

```sh
npm test && npm run build
node tools/presence.mjs captures/presence Ringworld.html
views=ice-spur,hill-pasture,high-pasture,waterline
WORK=1 MOVE=1 WARMUP_MS=5000 ONLY="$views" node tools/fps.mjs 6 Ringworld.html
REVERSE=1 WORK=1 MOVE=1 WARMUP_MS=5000 ONLY="$views" node tools/fps.mjs 6 Ringworld.html
node tools/load.mjs Ringworld.html waterline,ground-meadow-eye,thorn-fork
node tools/plant-review.mjs captures/plants Ringworld.html
ADAPT=1 MOVE=1 WARMUP_MS=5000 ONLY="$views" node tools/fps.mjs 8 Ringworld.html
node tools/stream-review.mjs Ringworld.html
UPLOADS=1 node tools/stream-review.mjs Ringworld.html
node tools/scenery-review.mjs Ringworld.html
node tools/water-visibility.mjs Ringworld.html
ONLY=palace-stair,court-lawn,ground-meadow-eye,waterline node tools/walk-review.mjs captures/return Ringworld.html
```

Pass an optional second HTML path to either stream check. One compares ordered stone-centre fingerprints and measures CPU work at 50 m transitions; the other counts queue writes, not GPU execution. Neither replaces controller checks. `WORK` is one main-pass sample; `tools/load.mjs` audits indirect draws separately. Compare identical power mode, warmup, lens and output size and repeat in reverse order. Do not infer fps from geometry, transfers or a single run.

## Ownership and maintenance

- [Technical design](TECHNICAL_DESIGN.md#ownership): `src/app.ts` owns the loop and scaling; `src/game/` movement, controls and gameplay; `src/ring/` physical world; `tools/bake/` generated data. `src/render/scene.ts` assembles passes. Keep new work in its owning module.
- `stands.ts` → `trees.ts` / `crowns.ts` for plant distribution and cuts. `planting.ts` / `ground-cover.ts` for rooted grass and filtered cover. `terrain-cuts.ts` for shared edges. `fracture.ts` / `rocks.ts` for rock shape and placement. `masonry-kit.ts` / `house-skin.ts` for buildings. Distinguish the physical island survey from its renderer.
- [Playtesting](PLAYTESTING.md) and [Art](ART.md) describe acceptance. [Sky islands](SKY_ISLANDS_DESIGN.md#playable-layout) opens with current status; old proposals below it are not the shipped design. Keep this page short and current, update the owning docs, add evidence to the log and check shared main before publishing.
