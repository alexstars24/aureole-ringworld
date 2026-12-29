# Resuming Ringworld

Read [AGENTS](../AGENTS.md) first, including the shared-main procedure. This is the **current state**, not a second backlog. [Roadmap](ROADMAP.md#delivery-order) owns order and approval; [Devlog](DEVLOG.md) owns dated evidence and failed trials. If asked only to read, report the current build, the open problems and a proposed first check; do not start the next round.

## Where we are

One offline-capable WebGPU exploration game. Inside a 24 km ring, the far side is real terrain overhead. Walk, fly, glide, dive, ride and visit settlements without an assigned quest. Play the [published build](https://alexstars24.github.io/aureole-ringworld/) or open `Ringworld.html` in desktop Chrome. Saves are local to the origin. Never replace a player's save to stage a test. The [README](../README.md) explains controls, build and routes.

**Round 05 is in review.** Six plant studies are already deployed by habitat. Do not restart from isolated assets. Rounds 01–03 are still subject to play review. Round 12's main structural change is already present: one solid royal island and one exterior field core; no surrounding fragments or second buried royal chamber. Needlewater Cascade is a separate place. The collaborator removed grapple travel in a3eb2fe. Legacy controls can still mention it: check dialogue and key migration before removing names. No engine migration or new asset download is authorised by this handoff.

| Equal priorities | Current implementation | What would disprove success |
| --- | --- | --- |
| Frame pacing | Static stand records on GPU, separate eye/sun address lists; reusable geology; tighter curved tile bounds. See [timings](DEVLOG.md). | Recurring hitches while moving, especially waterline, dense stands and meadow. Goal: at least 30 fps per route on an M4 Air class machine with 16 GB. A short adaptive pass is insufficient. |
| Material scale | Grain in metre coordinates; colour and relief stay aligned on rock. Fine plaster, masonry, timber, near turf and spray relief use surface sampling, not extra display sharpening. | Motion looks blurred or shimmers. Grey stripes or dirty patches remain on bare slopes; field boundaries, dunes, wet soil and beds need independent checks. |
| Physical form | Ridge-aware middle cuts, weathered boulder flanks, rolled structural shafts and joined rim normals. | Look edge-on. Long planar mountain facets, flat sprays, unsupported walls, phantom blockers or a cut that loses its silhouette still fail. The 4 m source survey has not gained heights. |

**First review:** see [six matched crops](concepts/surface-scale.jpg) and then actually move. Start at `waterline` and `ground-meadow-eye`, take `thorn-fork` as the forest control and `palace-stair` as the built control. Repeat warm, turn slowly, cross a streaming boundary, rise, reverse and descend. Check the long-frame tail and rendered pixels. If hitches persist, measure shadow refresh and wet/land passes independently before touching density. For leaf realism try one side-lit broadleaf at walking distance, compare edge-on parallax and holes against its full crown, then time the stand. Current close relief is subtle; a changed normal does not turn a whole spray into individual leaves.

## Decisions that should survive a new chat

- A screenshot is a lead. Find the common generator and check another habitat and a control. Prefer an observable, shared fix over many local exceptions. Give short progress reports with the finding, consequence and next experiment. Stop a local investigation when it no longer changes a wider decision.
- No camera-centred growth rings, also in yellow crops. Cut lawns low, vary wild heights, reserve tall stands for the right habitat. Dense vegetation hides actual earth. In the distance preserve coverage, not inflated blades. Reject a flat green carpet, broad watercolour patches, grid lines and stair-step ecotones. Let drainage, exposure, disturbance and land use explain change.
- Match texture scale, outlines and physical contact. Never blur the entire image, thicken haze, lower resolution or place an invisible wall to conceal a defect. Low soft shrubs yield. Trunks, solid stone and walls stop the body; gaps remain passable. Test both camera and body. A cave descends below the continuous surface instead of adding a mound.
- Water must read as moving water even at a shallow bank. Preserve legibility below the surface without exposing every stone from above. Check the same shelf from land, air and below.
- [Plant workflow](../art/README.md): credited reference → editable source → portable export → matched field check. The Poly Haven study is a reference, not a packaged model or permission for a library import. Do not conflate Blender preview, approved runtime geometry and distant prints. Track credits in [ASSETS](../ASSETS.md).
- After habitat review, 05A is a bounded Unity comparison only. Keep the web build. The block-style traveller is temporary: 06–09 cover anatomy, clothing, rig/motion and playable integration separately. 10–14 cover ecotones, bare surfaces, island review, geology and water. 15–20 include architecture, physical interactions that take time, boat access and handover, mounts and creatures. 21–24 cover light, sky, colour and score. Review light during all rounds. Preserve distant clarity, sharp moving stars and the 24-minute sky cycle. Interim music uses whole movements and silence; [Audio](AUDIO.md) owns timing versus original musical identity.

## Repeatable checks

Use Node 26 and Chrome with WebGPU. Fresh clone: `npm ci` then `npm run bake`. Existing checkout: inspect the whole pulled range for world/places inputs; rebuild only when required. The large baked files and HTML are untracked. Keep an old disk build outside the repository before replacing it. Use one heavy job at a time, not alongside the player's session.

```sh
npm test && npm run build
views=thorn-fork,waterline,field-west,palace-stair,ground-meadow-eye,cedar-vale
WORK=1 MOVE=1 WARMUP_MS=5000 ONLY="$views" node tools/fps.mjs 6 Ringworld.html
ADAPT=1 MOVE=1 WARMUP_MS=5000 ONLY="$views" node tools/fps.mjs 8 Ringworld.html
node tools/stream-review.mjs Ringworld.html
UPLOADS=1 node tools/stream-review.mjs Ringworld.html
node tools/scenery-review.mjs Ringworld.html
node tools/water-visibility.mjs Ringworld.html
ONLY=palace-stair,court-lawn,ground-meadow-eye node tools/walk-review.mjs captures/return Ringworld.html
```

Pass an optional second HTML path to either stream check. One compares ordered stone-centre fingerprints and measures CPU work at 50 m transitions; the other counts queue writes, not GPU execution. Neither replaces controller checks. `WORK` is one main-pass sample; `tools/load.mjs` audits indirect draws separately. Compare identical power mode, warmup, lens and output size and repeat in reverse order. Do not infer fps from geometry, transfers or a single run.

## Ownership and maintenance

- [Technical design](TECHNICAL_DESIGN.md#ownership): `src/app.ts` owns the loop and scaling; `src/game/` movement, controls and gameplay; `src/ring/` physical world; `tools/bake/` generated data. `src/render/scene.ts` assembles passes. Keep new work in its owning module.
- `stands.ts` → `trees.ts` / `crowns.ts` for plant distribution and cuts. `planting.ts` / `ground-cover.ts` for rooted grass and filtered cover. `terrain-cuts.ts` for shared edges. `fracture.ts` / `rocks.ts` for rock shape and placement. `masonry-kit.ts` / `house-skin.ts` for buildings. Distinguish the physical island survey from its renderer.
- [Playtesting](PLAYTESTING.md) and [Art](ART.md) describe acceptance. [Sky islands](SKY_ISLANDS_DESIGN.md#playable-layout) opens with current status; old proposals below it are not the shipped design. Keep this page short and current, update the owning docs, add evidence to the log and check shared main before publishing.
