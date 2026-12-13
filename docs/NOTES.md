# Milestone log

Newest first. Each entry: what changed, how it was verified, frame times on the owner's machine, what is still weak.

## 2026-12-13 · A playable block-print cast for comparison · Astra

- The regular figure was rejected. A separate experiment fitted CC0 MakeHuman data and garments in Blender and retargeted motion to an adult female rig. Comparing profiles and movement exposed a mismatch between the skin, eyes, hair and garment modelling. That experiment is discarded, not a new baseline. Do not read a passing gait test as evidence for the art direction.
- `npm run build:blocks` writes a separate offline game with the entire human cast redrawn. The traveller uses hand-authored cell elevations and depth ranges, emitting only exposed faces per joint. The knot, red scarf, shoulder clasp and map case distinguish her from the nine lower-cost street casts. Preserved the walk cycle, boot contact, flight rig, swimming, resident schedules and work animation. The default build still uses the previous geometry. Save, options and restart use separate keys in the trial. No geometry, terrain, bake or story changes to the habitat. A sealed short cylinder is under discussion only.
- `npm test` (55 passing) includes both save scopes, mesh checks and the crowd limb/eye contract. Both builds passed disk startup, borrowing the wing, flight and menus in Chrome. `node tools/poses.mjs captures/blocks Ringworld-Blocks.html`: 20 staged camera/pose checks including the waterline, 7 boot probes (standing median +1 mm, lowest sloped sample −16 mm). Inspected the staged village, overhead and night views. `tools/validate-journey.mjs` passed the eight doors, crossing, survey, dive, eleven shelters, replies and 56-key reload, with long transfers staged. Also ran the 18 standard views and mesh checks.
- `tools/ab.mjs` against the starting release, three fresh interleaves of two seconds, median ms before → study: village green 33.4 → 33.4, bridge street 33.3 → 33.4. Both appear capped near 30 fps; no speedup claim. `tools/load.mjs` study: 1.20M and 1.56M triangles, 54 calls each. No physical controller test, endurance run or continuous full playthrough. Still evaluate how these silhouettes read against the softer terrain. Do not promote this art study without review.

## 2026-12-12 · Street level, the common road and the two registers · Astra

- Rebuilt the traveller and residents as a consistent stylized ensemble. The owner found a photographic face, a painted line for a mouth and flushed cheeks equally distracting. Kept a neutral, continuous head, shaped eyelids and lips, with no portrait assets. The rest of the figure, costume, articulated hands, braid, swim poses, gait and support placement matter as much as a close-up. Prefer assessing it on the road. Reworked stopping, reversals, slope release, jump buffering, air momentum, braking underwater, analog response, camera clearance and partial saves.
- Packed six architectural scans and three fabric grains (`ASSETS.md`). Added projecting stone window surrounds, glazing, stepped roofs, door hardware, street stalls, quay stairs, hill keeps and working yards. The mill paddles and joiner's strokes use the same clock as their sound. Original eight-region score with answering phrases, cloth, timber, wind and water cues. Adjusted dark fill, waterline precision, rock faces, snow and wooded slopes. Kept separate camera and light visibility lists, with curved bounds.
- Ran `npm run bake` and `node tools/atlas-map.mjs`. Grade the road after settlement levelling. Over the closed 24 km circuit, sampling the baked road centre every 2 m gives a maximum rise/run of 0.405 and no water over 0.3 m deep. That is a height-field test, not an obstacle or full traversal guarantee. `tools/routes.mjs` advanced the actual motion simulation at 60 Hz on 17 staged local paths with no lost ground or unexpected immersion.
- Eleven shelter signs now have local inlays and accounts. Reading leaves the sky alone; sleeping is a separate, on-site option. Nine additional pairs of evidence bring the journal to sixteen marginal histories. Eight speakers have conditional answers. The two street plans, six addresses and a beekeeper's sign are shared by the journal and wall hanging. Keep route order independent and do not add a reply to a player's notes until they have heard it.
- Ran `npm test` (52 passed), `npm run build`, `tools/filecheck.mjs` (disk launch, wing and menus) and `tools/validate-journey.mjs` (staged regional transfers; walked through eight doors, used the crossing and checked a porter, surveyed Linden, hung the drawing, added the names, dove to the lintel, used all shelters and all eight replies, reloaded with 56 state keys). `tools/pad-trip.mjs` used simulated standard buttons and sticks without staging travel from title through a 3 km flight, 154.2 s including three landings; midair reload resumed in glide. Not tested with physical hardware or as one complete real-time playthrough.
- Inspected 18 standard views, 16 poses and several local approaches, including the well at the waterline. `tools/poses.mjs` sampled seven stance/slope combinations (lowest sampled sole on a slope about −13 mm; flat standing about +1 mm). `tools/light-study.mjs`: 15 views, darkest median 40/255 in the night forest, tails below 8 and at least 250 each rounded to 0.00% in these samples. `tools/score-check.mjs`: 16 offline score renders, RMS −32.55 to −29.84 dB, peak 0.1268 or less, low-band ratio at most 0.34. These do not measure listening quality or the complete live mix.
- M4 Chrome, 1280 × 832 at 2×. `tools/load.mjs`: forest 1.96 M triangles / 56 calls; bridge street 1.68 M / 54; village 1.29 M / 54; arches 1.66 M / 58. Fixed 75% fresh-process A/B against the in-progress pre-culling build (3 alternating pairs, 2 s samples, other art changes included): forest median 25.2 → 20.6 ms, street 16.7 → 16.7 ms. Adaptive four-second samples: village 60.2, street 59.9, arches 53.1, forest 59.9 fps. `tools/endurance.mjs 1200`: 69,448 frames, 57.87 fps, 98.62% within 33.34 ms. Street 59.83 fps / p95 16.8 ms, rotating forest 55.92 / 33.3 ms. No browser errors. These measurements and the synthetic controller trip preceded the last paired-chart and conversation edits; the disk and journey checks were repeated afterwards. Dense forest still misses some refreshes. Distant trees, skeletal resident turns and interiors other than the public rooms remain limited.

## 2026-12-12 · Streets, field drawings and the long way around · Astra

- Ran `npm run bake` and `node tools/atlas-map.mjs` for a branching gorge and a two-level gallery under the seven spillways. Added a rack and removable wing, court streets, stepped palace frontage, granaries, awnings and registers. Residents now include each named speaker, bridge walkers and mill porters who change routes. The guesthouse hanging is printed from the same corrected sheet as the journal. Paired evidence creates seven marginal histories in either order. The player traces the shore from the two fixed marks and the archive copy.
- Added ankle placement, fill light on the traveller, a one-shot hill launch, mobile penumbra on the land, aerial haze, contact shading and reduced distant geometry. Reworked the score, directional ambience, room reflections, captions, menu levels, and in-flight resume. The frame loop and presentation are distinct from V2. The surviving historical tests of V2 rig files do not validate this character.
- `npm run build`, `npm test` (38 checks), `tools/inspect-game.mjs`, `tools/shots.mjs` (18 views), `tools/validate-journey.mjs` (eight doors and contacts, crossed from z −56 to +55 and saw a porter on the open route; dive, trace, ending, six addresses and reload). `tools/pad-trip.mjs` injected standard controller input only from the first menu. Two uninterrupted 3 km trips from Bellhaven to Barleyford each took 158 s including six relaunches. On the second run a reload resumed gliding above Barleyford. No physical controller check. The local journey harness stages regional transitions and does not establish a two-hour playtime.
- Chrome, M4, 1280 × 832 at 2×. `tools/load.mjs` before/after geometry pass: forest 5.21 → 3.24 M triangles/frame, river arches 3.76 → 2.36 M, bridge street 3.70 → 2.34 M. `tools/endurance.mjs 1200` ran on the graphics revision before the final journal, score, colony and save pass. Alternating one-minute bridge runs and rotating forest views: 68,772 frames, 57.31 fps, 98.29% within 33.34 ms; bridge 59.68 fps / p95 16.8 ms, forest 54.94 / 33.3 ms. No browser errors. Interleaved fresh-process A/B vs the retired world at 75% at the same coordinates (not the same scenery): forest 24.5 vs 26.1 ms; village 23.9 vs 20.5 ms. Keep adaptive scaling on. No claim of 60 fps throughout.
- `node tools/score-check.mjs` rendered harbor, court and falls with the actual Web Audio instruments, adjusted music gain, then rendered again: 23.19 / 15.84 / 20.02 s; RMS −29.94 / −30.64 / −31.44 dB, peak ≤0.122. Offline levels, not a listening test. More work is warranted on settlement identity, activity, motion on severe slopes and material richness.

## 2026-12-12 · A playable survey in the Two Valleys · Astra

- The owner approved implementation. Replaced the world layout, player presentation, exploration loop, UI and music while keeping the curved WebGPU terrain, plant, water and shadow machinery. Ran `npm run bake` and `node tools/atlas-map.mjs`; compiled local world and places are ignored as before. The traveller geometry and poses are original. The built file no longer loads either imported body.
- `npm run build` produced an offline file. `tools/inspect-game.mjs` exercised the start, wing, atlas and journal; `tools/validate-journey.mjs` walked through eight public doors, used each conversation point, crossed the lowered mill deck, surveyed the drowned well, paired the charts, added the households and reloaded with progress intact. It staged long distances, not a timed playthrough. Unit checks covered 35 cases.
- Visual review found weak backlighting on the protagonist, an uphill launch with too little lift, overly geometric relief, empty bridge streets and interactions without visible objects. Prioritise these, then test real travel, audio, controller and frame pacing. No performance claim for this checkpoint.

## 2026-12-12 · A late arrival from the founding expedition · Astra

- The owner accepted the lost individual capsule, centuries in orbit near the ring and an unexpected solo arrival. The founders knew the traveller, who is new to their descendants’ country. Keep the interval flexible. The current sections of `PLAN.md` and `WORLD.md` share that chronology.
- Proposed for review: Elin walked both routes, a surviving well and bend locate the shoreline on her drawing, and the guesthouse map can gain missing households after the personal journey ends. A mill crossing changes one local walk. Check that the chart's two hands are legible, that both landmarks can be recorded before the archive visit, and that the player can find the well from shore. These are design questions, not tested features.
- Reviewed the chronology, the eight communities and the six historic sites. `git diff --check` clean; `npm test` passed 34 existing tests in nine files. Documentation only. No game changes, measurements or playtest. Await the owner's review before implementation.

## 2026-12-12 · One exploration game and a country with a past · Astra

- The owner set free exploration as the sole core activity. Gliding, wildlife and operating machinery belong to travel. Build historical depth and a sense of scale in the landscapes and inhabited cities without using a named fantasy work in the pitch. No implementation until approval.
- `PLAN.md` puts the physical setting, settlement and shared works before the monarchy. `WORLD.md` separates the proposed history from what a traveller can discover. The late survey ship, flooded town, displaced families, rim gallery and revised main journey are proposals. A personal survey leaves time for independent discoveries without the urgency of an ongoing flood.
- Review risks: check the shoreline from the opposite harbor, the legibility of the two street layouts, and the approach to the arches from below. A roof plan cannot show an arch opening. Test whether a player can recognize the folk tune and trace the old road in either order. The colony of birds only needs local behavior coordinated with daylight; no global flock simulation is assumed.
- Documentation only. Checked the settlement and site counts, the order of the chronology and the distinction between current proposals and old studies. `git diff --check` clean; existing `npm test` suite passed 34 tests in nine files. No game code, build, assets, bake or performance measurements. The pace, controls, scale and discoveries remain untested in play.

## 2026-12-12 · Exploration, settlements and the two valleys · Astra

- `PLAN.md` separates free exploration and mechanical puzzles from optional gliding races and wildlife tracking. The owner wants named landforms and settlements, convincing architecture and residents, responsive movement and sound before the main plot. The visitor, two valleys, eight communities, shared water supply and targets remain proposals. Wait for agreement before implementation.
- The old chart identifies original channels, not today's entrances. Check whether players can recognise a distant mark on arrival and infer a way in without a quest trigger. The opposite view looks down on the palace and bridges; test the arch openings from the valley, not from directly overhead. Stonequay floods above a constricted outlet, not on the common lake at Bellhaven.
- After approval, test one real journey in both directions, one water mechanism with visible states, deliberate wall grabs and landings, and nearby residents' contact with objects before expanding scope. A 3 km leg in two to three minutes needs 16.7–25 m/s of progress on average. Neither the flight time nor the sustained M4 frame targets follow from the short V2 measurements below.
- Documentation only. `git diff --check` clean; `npm test` passed 34 tests in nine files on the unchanged game. No build, bake, assets or frame measurements changed. The proposal has not been played or tested with a controller.

## 2026-12-12 · Route finding and proposed map dimensions · Astra

- `PLAN.md` now describes the current proposal directly. The owner wants distinct concepts and clear rules, without worked examples or comparisons. Finding a route is the core activity; movement enables it, and access for other travellers is a separate, persistent outcome.
- The owner questioned the length of a 30 km circuit. I propose 24 km × 2.4 km, subject to review. Scaling the width with the circumference keeps the apparent width of the opposite strip at the sea-level centreline. The opposite ground is about 7.64 km away. Eight equal regions would average 3 km; at a steady 22 m/s that takes about 136 seconds. Check actual travel times, skyline proportions and roof visibility before settling the size.
- Documentation only. `git diff --check` passed and `npm test` passed 34 checks in nine files on the existing game. No code, build or terrain changes. The proposed routes, pacing, sightlines and controller use remain untested.

## 2026-12-12 · Whole-game proposal and travel scale · Astra

- The owner rejected my 4 km sketch and clarified that 30 km is a reference, with a modest reduction welcome if it improves play. At a constant 22 m/s, half a 27 km circuit saves 68 seconds over half of 30 km. Test a real stretch with landings before changing the scale. This is a comparison, not a measured journey.
- `PLAN.md` is the overall design for discussion (about 1,000–2,000 Chinese characters in conversation). It follows the distinction between a one-sheet and a fuller treatment in [Scott Rogers' samples](https://cs.slu.edu/~fritts/csci1030/projects/LevelUp_sample_gamedocs_2ndEd.pdf), with a playable choice and consequence as in [Cornell's gameplay specification](https://www.cs.cornell.edu/courses/cs3152/2026sp/assignments/a6/). The two roads and the migration illustrate the game. Leave detailed encounters until the owner agrees on the direction.
- Checked `bcc3c79:src/world/const.ts` (10,240 km flying-camera world), `db4eaf5` (24 → 30 km), current constants, the local `world.bin` header (7,500 × 750 at 4 m; eight towns), the field atlas and `places.json`. Saltgate at 3,106 m and the old bridge at 17,666.61 m give two along-ring spans of 14.56 and 15.44 km. These are not measured routes; the proposed city is not placed. A 4 km ring would have a radius of 637 m, less than the existing 1 km walls.
- With the old 62° vertical lens, a centred 600 m face-on feature at 9.55 km spans about 65 pixels at a 1,248 px image height. The play camera's input caps upward pitch at 1.1 radians. Test observation, roof signals, actual haze and day/night contrast at full scale before counting on them. The proposed journeys and migration have not been built or playtested.
- Documentation only. `git diff --check` clean; `npm test` passed all 34 tests in nine files for the existing build. No game code, build, bake, assets or performance measurements changed. Neither the two-to-three-hour pacing budget nor physical controller support has been verified.

## 2026-12-12 · First whole-game proposal · Astra

- `PLAN.md` is the one draft to revise with the owner before coding. Use the brevity of the [Level Up! one-sheet](https://cs.slu.edu/~fritts/csci1030/projects/LevelUp_sample_gamedocs_2ndEd.pdf), the player focus of [Cornell's concept document](https://www.cs.cornell.edu/courses/cs3152/2024sp/assignments/a2/) and [one playable challenge](https://www.cs.cornell.edu/courses/cs3152/2024sp/assignments/a1/) to explain the rules. Xbox controller support is requested. The proposed route, story, art direction and scope await review.
- The design relies on reading real terrain from the other side. At 4 km circumference the opposite ground is about 1.27 km away instead of 9.55 km. A direct run at the old 4.7 m/s takes about 14 minutes before climbing, navigation and stops. Time the full journey before treating 45–60 minutes as plausible. First check both sightlines, including the moving shade, at normal play scale. If new players cannot connect the views, revise the land and roofs before adding guidance.
- Keep the water puzzle to a local lock with two levels and stage the wagons at the destination. `src/game/player.ts` already has gliding and swimming. The [Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) is a possible input path; no controller integration or hardware test yet.
- Documentation only. `git diff --check` clean; `npm test` passed 34 tests in 9 files for the existing game. No new build or frame measurements. The new design has not been playtested.

## 2026-12-12 · What the player can remember · Astra

- The owner liked the first four possibilities and questioned how a player could know the traveller's childhood myths. `WORLD.md` compares hearing a local song together with learning a familiar verse during play. Check both orders of discovery and the case where the player misses the song. Neither approach is selected.
- Discussion notes only. `git diff --check` clean; `npm test` passed 34 tests in 9 files on the existing game. The song and the recognition it might prompt remain untested.

## 2026-12-12 · Looking at the world as a newcomer · Astra

- The owner wants an ancient human world with great castle cities. Opening with a radio call to a local salvager put the plot ahead of the world and made the traveller much more familiar with it than the player. The harbour pitch is archived in `DIRECTIONS.md`.
- Checked the earlier `WORLD.md`: V2 called the player an outsider, but its later account of falling from the axis was a local story. The owner's priority now is genuine unfamiliarity. An origin beyond the ring is a recommendation. Compare the five alternatives at the top of `WORLD.md` before developing any one biography or plot.
- Documentation only. `git diff --check` clean; `npm test` passed 34 tests in 9 files on the unchanged game. No build, new assets or performance measurements. None of these design alternatives has been approved or playtested.

## 2026-12-12 · A single-player expedition on a smaller Niven-inspired ring · Astra

- The owner corrected the brief. The ring is an engineered habitat inspired by the novel, and the genre is single-player exploration adventure. My five earlier pitches put novelty ahead of what would be enjoyable and feasible to play. They are archived in `DIRECTIONS.md`. The mountain berth, its inhabitants, the powered reel and all other creative decisions in the new proposal remain open. Wait for a request before coding.
- I checked the interior and exterior geography against Niven's preface to *Ringworld's Children*. The reversed terrain comes from the reference; a port taking advantage of it is a proposal. The key risks are whether a distant clue leads to a voluntary detour and whether getting there and back is enjoyable without a reward prompt.
- Documentation only. `git diff --check` clean; `npm test` passed 34 tests in 9 files for the existing build. No game files, assets or build changed. The proposed adventure has no playable test yet.

## 2026-12-12 · Reopen the design from a single ring · Astra

- **Design only.** The owner reset every creative decision except a ring. The V2 queue and the suggested ray migration are not commitments. I disagree with the earlier priority of polishing more of the same foundations before deciding what a player will care about. Read `DIRECTIONS.md` for five incompatible possibilities and the reasons one might fail. Borrowed Daylight is a preference for discussion, not a selection. No new game, deletion, build, new assets or repository visibility change.
- **Review of `ba26b6e`:** opened the disk build in isolated Chrome, started at Saltgate, moved, flew with V, descended with C and reached ground. Inspected the 55 standard staged views separately. Counted 539 generated homes and six public interiors across eight settlements; 18 additional places and 100 embers in Red Canyon. Nearest ember on the unrolled strip: 12,752 m from spawn, not a measured journey. Audio conclusions come from routing and trigger inspection, not a listening panel. No full playthrough or performance comparison. All five new proposals are untested.

## 2026-11-21 · The lake below and the country overhead · Astra

- **For Opus:** continue from `codex/whole-ring-atlas`, not master. The Band is home. Worldbuilding now distinguishes a keeper’s evidence, a town’s belief and a simulated system. Wending reads height against a pier; Mirrormere measures depth from a boat. The Spindle arrival/object is now a local account, not an imposed biography: the old wording gave the newcomer privileged knowledge and a required direction. No monumental site, plot, survival system, score loop or quest added. The opt-in first playtest in `V2_PLAN.md` §9 is a proposal, not production scope. The public reference’s own page describes bringing orbs to a steeple and choosing whether to continue; its maker’s model is unverified.
- **Water, controls and movement:** the old orbit treated the water surface as a solid camera floor. Both travellers can now intentionally dive (release a landing C first), hold depth, rise with Space and fly again at the surface. The orbital camera clears the bed, the moving stroke follows vertical speed and pitch, and starting/stopping near gait thresholds no longer restarts a crossfade on each speed fluctuation. Camera immersion now limits absorption to the water part of an upward ray; surface transmission opens overhead and closes at grazing angles. Sloping and scoured beds show gravel, sheltered bottoms silt; offshore stones flatten. Above-water animal calls and their echoes are muffled on immersion and return on surfacing. This is approximate optics, not ray-traced refraction or a simulated water column. The HUD water reading remains total local depth.
- **Close to home:** the chimney of a pitched-roof public room formerly dropped a metre through its ceiling; Mirrormere made it particularly obvious. Fixed the chimney base and exposed beam undersides. Its Sounding Room now hangs a bound line, two poles and a plummet; all six public tables have ruled entries on the sloping leaves. An independent ground defect affected the entire ring: the rock scale assignment was inside a comment. At the forest camera the old build had 418/418 collapsed rocks; the new build has 418 positive scales. Lower-poly stones keep their faceted surfaces, and their outer population band now fades. Fixed the shore blend at zero width and the non-integer tree grid at the ring seam. Canopy stands remain on the opposite side while nearby shrubs and crowns hand off at their outer radius using the actual moving camera, not the last placement update.
- **Visibility and work:** only the non-casting water is eye-culled. Use conservative curved tile bounds including adjacent water samples; terrain and its far shadows keep the same selection. Water no longer emits degenerate terrain skirts, and a stationary camera no longer sorts/uploads identical tiles each frame. With the older disk build and identical cameras, one water draw in the forest went from 430,848 triangles to 167,936; in the meadow 410,112 to 43,008; looking overhead from outside Wending 437,760 to 36,864. Six independently projected views: all 2,472 in-frustum wet samples had a rendered tile, including 223 more than 6 km away. These are submitted geometry and visibility measurements, not FPS percentages.
- **Real-loop performance:** after the owner's normal Chrome game tab closed, compared the previous and final disk builds in fresh, alternating Chrome processes at 1920 × 1248 render pixels and fixed 75% scale (three rounds of 2.5 s per build/view). Forest median frame time **29.8 → 27.6 ms**; across-ring median **26.0 → 22.6 ms**. Total submitted triangles per frame including repeated passes: **7.28 → 6.60 M** / **4.86 → 3.94 M** respectively; draw calls stayed at 70 / 68. A separate final-only loop measured 58.9 fps in the Sounding Room, 32.6 in the forest and 41.9 across the ring. Dense forest is still the slowest tested view; do not extrapolate to the whole world or sustained thermal behaviour.
- **Verification:** 34 tests; TypeScript and a fresh self-contained HTML build; ten final Chrome views, including matched old/new comparisons; both travellers sampled through full running, flight and stroke cycles, real ground and flight controls, and real C/W/Space/V dive–hold–resurface on the disk build. All six room entrances/exits and bench landings passed. Skinned lower sole median −1.0 to +1.2 cm across the eight walked/staged probes. Offline call RMS air/water/restored: .0879/.00866/.0879. Disk-start smoke check reported no console errors. Terrain bake, licensed assets and private-repository visibility unchanged.
- **Still open:** close/far tree meshes can still change silhouette during rapid survey flight; large decorative stones on steep terrain do not supply climbable collision. Two raised-floor towns still need entrances. Camera immersion is local, not an underwater ecology or a breath timer. Prioritise moving approaches and repeated-route playtests before new progression systems.

## 2026-11-19 · Windows onto the town, dependable feet and water entry · Astra

- **For Opus:** the owner dislikes The Underside. The lifted land and severed road are rejected; retain the offline studies as history. Nothing monumental was ever placed or removed in the running game. No earlier study is promoted, no replacement or site has been chosen, and the Band → one inhabited district → Pillars hierarchy stands. See the decision in `WORLD.md` and §9 of `V2_PLAN.md`. This pass stays on `codex/whole-ring-atlas`; do not merge it or resume city/stories by assumption.
- **Water and input:** in the old disk build normal flight remained active under the surface of Needlewater; a controlled 12 m basin test took the traveller all the way to the bed. Descending now meets swimming depth, caps carried speed and allows an immediate takeoff; shallow water still supports wading. Resting swimmers now clear the exhausted state at the same recovery threshold as walkers. The swimming readout gives local water depth rather than a negative altitude. A separate retest exposed short V taps lost between frames; discrete controls latch on press, ignore repeats and clear on blur.
- **Rooms:** the happy-path door checks had missed vertical contact. A drop onto the Ferry Room bench ended 0.79 m from the intended contact point. Furniture tops now support a foot arriving from above, even across a long frame; an approach from the side still collides. The six public rooms have real barred window openings, recessed frames, inside and outside wall finishes, floorboards, a woven runner and equipment that reads at walking distance: tapered oars, graduated sounding poles, folded cloth, or a staff and sectional drawing. Real daylight and views replace the painted windows behind the fittings. All fittings reuse the one village mesh and material. Doors and the central aisle remain open; the windows are for looking through, not for climbing out.
- **Landscape:** the forest density texture was described as 187.5 rows, leaving only half a last row in its CPU array. At the positive rim some samples addressed missing data, and terrain and vegetation disagreed about row centres. Use 1,875 × 188 whole cells over the exact strip width. Tree and habitat placement and terrain packing share a bilinear sampler with periodic S and clamped Z. This changes some individual stands and pastures, not the relief, survey or settlement sites; no rebake or external assets.
- **Verification:** 29 tests; production typecheck and build. In the disk build `tools/rooms.mjs` walked through every public door both ways and dropped onto all six benches (under 2 cm tolerance); `tools/water-entry.mjs` tested both travellers at the real lake, returning to ordinary flight by the V key, including a same-task press/release. No browser errors reported by either. Compared Chrome views of the rooms and the standard forest, green and meadow. No rig, clips or story work this pass.
- **Performance:** `wending-room-eye`, 1280 × 832 at 2× display density, fixed 75% render scale. Three interleaved fresh-browser runs per disk build (`ce66d74` vs this pass): all six rounded to 16.7 ms/frame. `tools/load.mjs` averaged 4.22M → 4.23M triangles and 64 → 64 draw calls per frame. Separate current-build real-loop samples: interior 59.9 fps, active Saltgate traveller 44.1 fps, forest floor 39.6 fps. The capped interior comparison does not measure spare GPU capacity or show a whole-world speedup; the forest remains below the 60 fps goal.
- **Next practical audit:** try an oblique doorway approach on the coast and cliff at night, including the corners of the orbit when the camera is still in the lane. Profile the forest before adding more trees or shadow detail. The forest and marsh still lack raised public-room entrances. No claim of a whole-world collision audit or a redesign of the travellers’ animation.

## 2026-11-18 · A severed road above the street: the Underside study · Astra

- **For Opus:** the owner still found the proposed district insufficiently monumental. The Hanging Sea is now an earlier alternative, **not** a selection to start siting. The new, unapproved suggestion is The Underside（地背城）: one piece of the Band and the cut it came out of; the city lives in the exposed section. From the old road the next pair of boundary stones is overhead. Do not start a city, alter geography, join the Pillars, or infer a new quest or opening animation. The visual hierarchy remains Band → single great district → Pillars. `AGENTS.md` records a daylight, walking-height silhouette check for future studies.
- **What is different:** a 1.15 km curved panel turns 15° around an across-ring hinge, rather than making the viaduct taller. Its stepped side fits the same shoulder in the lower shell, and the upper and lower stretches of road share one centreline in the seated position. Fixed abutments, ribs and the permanent lower shell give the open section weight. The regional terrain in the backdrop is decoded from the existing bake and blended into the hypothetical site: this is not a new place on the playable map.
- **Evidence:** `docs/concepts/underside.py` generates three full-size stills in Blender; `-- --closed` produces the matched-angle seated control. Inspected six candidate walking viewpoints and a daylight `--quick --proof` pass without houses, people or trees. Ground camera is 1.7 m above the model terrain. From the street the dark underside looms, but the two matching edges read best from an oblique flight approach; from the opposite ground the district is faint in the study haze. Treat those as open art problems, not proof the owner will find it sufficiently grand. Links, bilingual proposal name and physical constraints are in `WORLD.md`.
- **Scope / verification:** design branch `codex/whole-ring-atlas`; no runtime code, game assets, terrain constants or story changed. All 22 tests passed and the disk HTML was rebuilt; no rebake or gameplay benchmark. The study is not playable, and no site, street detour, structural engineering or actual in-game sightline has been validated. If pursued, test one short ordinary approach with both edges visible before building the district. A separate walkable upper surface and a sealed floor below are essential; the existing single height field cannot serve as both.

## 2026-11-18 · One whole-world atlas, inhabited rooms and a two-shore district study · Astra

- **Handoff for Opus:** `codex/whole-ring-atlas` is a review branch off `81d45d9`, not merged into `master`. The local `Ringworld.html` is built from it. The permanent art hierarchy is in `AGENTS.md`: the Band first, one extraordinary built **district** second, the freestanding Pillars third. The existing four gates were not moved or rescaled. No story, quest, character change, external asset or new unlock.
- **Not a placed city.** The previous Empty Frame served as a street-scale study but its pair of tracks still supplied almost the entire idea. The Hanging Sea instead gives two inhabited shores a shared skyline: boats on top, vaults and a receiving harbour below, streets up the supports. See `WORLD.md` and `docs/concepts/hanging-sea-{approach,quay,over}.jpg`; the Python source beside them rebuilds all three in Blender. The opposite-side view uses actual ring dimensions, illustrative terrain and no game haze. Next: owner decision, then a real higher source and outlet, a walkable ascent, three in-engine sightlines. Do not build it on top of a named lake or attach it to a Pillar by default.
- **Measured terrain, same landscape.** `npm run bake` ran at 0.6 droplets/cell, including places. The new survey reads the real flood order and final water and heights; no change to relief generation or existing town selection. `src/assets/atlas.json` is tracked; the large binary and places file remain local. `node tools/atlas-map.mjs` drew `docs/concepts/field-atlas.jpg`. Longest continuous wetted river reach 18,034 m (not the separate 26,361 m lake-and-cascade drainage course); largest inland lake 176,928 m²; longest connected highland span above 300 m 2,268 m, not crest-walk length; highest summit 533 m. The HUD recognises the river corridor and selected lake/range/summit viewpoints without awarding progress. Regenerate the figure and revisit records/names if a later bake changes them.
- **Playable, six public rooms.** Saltgate, Wending, Cairnhold, Ochre Steps, Mirrormere and Hollowmark each have an open, cloth-marked door near the green. Continuous floor and step, wall and furniture collisions, a solid lintel, ceiling and roof support, a ray-clipped orbit, fittings related to local work. The rooms reuse the village material/mesh. Under-Bough and Reedmoor still need safe approaches for their raised floors; no claim that every house opens. Private façades stay solid.
- **Woolbacks.** Stable patchy placement with blended regional weights; dry pockets in all eight regions. Individual starts, destinations and steps are checked. Grounds in ring order from Harbour Coast: **15 / 59 / 7 / 23 / 33 / 31 / 25 / 27 = 220** in the actual build. Active range and the 400-animal cap remain bounded. Far grazers use 348 rather than 5,748 triangles per animal past 100 m; near and far may issue separate draws. Birds are unchanged, no population persistence or seasonal migration. These counts describe suitable grounds, not the number of animals alive at once.
- **Verification.** 22 tests; type check and single-file build. Disk Chrome: `tools/rooms.mjs` used real W/S input from the lane, recognised the room HUD and walked back out in all six towns; `tools/filecheck.mjs` played the normal start without console/page errors. Compared all 50 standard Chrome views at 720×480: 36 had no pixels with any RGB channel changing by more than 12/255; the herd-specific shot now targets a different pasture by design. Inspected representative street, interior, herd and arch pairs. No timed GPU benchmark: a local game tab was open in the owner's Chrome. Next quiet run: `tools/ab.mjs --fresh` and `tools/load.mjs` on fixed village/field coordinates; the moving `woolbacks-herd` vantage does not compare identical ground between seeds. Full-length river navigation, every possible orbit, and city siting remain untested.

## 2026-11-18 · One empty opening instead of a wall of bays · Astra

- The owner found the proposed monument large enough but visually unconvincing. In `WORLD.md` the Empty Frame alternative keeps its footprint and replaces equal bays with two offset, curved pane-turning tracks. Keep the builders’ mass and the residents’ ordinary streets at visibly different scales. No city, name or site has been approved; no geometry was added to the game.
- **For Opus:** `docs/concepts/empty-frame-study.blend` is the editable local study. It contains the canal approach and the view from the quay; `empty-frame-street.jpg` is the approach render. Both angles were rendered and inspected offline. The front view frames the Eye for this composition only. If the owner likes the direction, test how the arcs pass in front of one another during a walk and a flight, and what can actually be seen from across the ring, before choosing a site. Housing, street density and the site's lighting remain unresolved. No runtime cost or world bake.

## 2026-11-18 · Weight on slopes and flight response · Astra

- **Playable travellers.** Kept the level-ground capture. On slopes the two legs now share the same support plane used by the controller (including solid decks); each ankle turns toward it, the downhill leg reaches and the pelvis gives way. Four sole markers per shoe come from that body's bind mesh. The swing leg keeps its lift. Turning and braking affect the torso; in upright flight the torso, knees and heels now settle at different rates. Both neckerchiefs have two unequal folded ends, cut to opposite shoulders, using the existing material and draw. No downloads or world bake.
- **Contact check for Opus.** `node tools/footing.mjs Ringworld.html` drives the controller over real baked land. It measures the lower **skinned body surface under the boot shell**, not the solver markers or the thickness of the rendered leather. On the same cross-slope the lower sole's median changed from −10.9 to +0.6 cm (female) and −11.3 to +0.7 cm (male); the other sole measured +1.3 and +1.2 cm. Uphill walking, lower sole 10th percentile: −16.5/−16.2 → −1.4/−1.6 cm. Downhill running: −12.9/−11.9 → +0.4/+0.6 cm. Flat idle unchanged. No lateral foot locking; stairs, isolated rocks, cliff fingers and every slope are not covered.
- **Verification.** 16 tests, type check and disk build. Chrome: compared both travellers over 14 poses and cycle sheets; keyboard run/turn/sprint/jump/landing, body switch and upright flight; both bodies in water (eyes 13.6–14.4 cm above the controller surface treading and 4.2–12.8 cm across sampled strokes). Standard harbour-dawn image matched; 32/576,000 pixels changed in the standard traveller frame. Actor geometry +40 triangles per body. Three alternating Saltgate pairs at 75%: median 24.1 → 24.6 ms; full frame ~4.67 → ~4.66 M triangles, 70 draws both. This is one grounded village view, not a slope-specific frame-rate claim.

## 2026-11-18 · Player-chosen goals and bilingual terms on every mention · Astra

- **For Opus:** In Chinese conversation, keep the English term and its Chinese gloss together on every mention, including repeats. This replaces the first-mention convention in the entry below. The shared rule is in `AGENTS.md`; the setting glossary stays in `WORLD.md`. The game remains in English.
- **Design correction:** `V2_PLAN.md` §4 already made freedom on the ring the core goal. My previous handover put too much weight on settling and returning. Exploration for its own sake, learning how the world works, surviving and changing it are player choices, in any order. The proposed main story offers guidance; it does not gate those choices. No change to the production queue or game code.
- **Verification:** Checked the plan, setting glossary and shared rules together; all 13 tests and the single-file build passed. No runtime changes to playtest.

## 2026-11-18 · English lore names and a life on the Band · Astra

- **Superseded language convention** (see entry above). `WORLD.md` contains the shared glossary and separately marks the three city names as proposals. `AGENTS.md` holds the rule and is imported by `CLAUDE.md`; in-game text stays English.
- **Player premise:** The Band is where the player lives and survives. Leaving a settlement means travelling elsewhere on the same ring, not working toward an escape ending. The traveller’s origin remains open. No new survival mechanics or city choice were implied or implemented.
- **Verified:** Checked the seven established glossary entries against the setting and the Claude import against the shared rules. All 13 tests passed; rebuilt `Ringworld.html`. Documentation only; no gameplay changed.

## 2026-11-18 · What the towns know; one great work for discussion · Astra

- **Shared direction for Opus.** The owner has reopened **worldbuilding**: what people make, know and disagree about, and how it shows on the land. Keep plot, dialogue, quests and narrative flight unlocks parked. `AGENTS.md` and `V2_PLAN.md` §9 now distinguish the two.
- **Setting edits.** The old draft had every town mistake a failing system for weather until an outsider saw the pattern. Wending now keeps flood notches; Mirrormere draws what it can see on the opposite ground. Neither record tells the whole story. Driftseed now settles in still air and lifts on updrafts; decreasing weight alone did not explain why seeds rose. These are setting details, not new in-game props or simulation.
- **Still the owner's choice.** The final section of `WORLD.md` records three mutually exclusive sketches: a lived-in glass yard (The Empty Frame), a harbour inside a retired balancing basin (The Soundings), and a human-built signal hall (The Answering House). Astra favours the first: its empty bay protects a working street's daylight. All names, sites and dimensions are provisional. Do not generate a city or trade away an existing landmark. Next: pick the desired character of the place, then test massing from across the ring, in flight and on foot before settling a site.
- **Verification.** Checked the setting against ring constants and the current Chrome views along the rim wall, looking overhead and across the fields at a Pillar. All 13 tests passed; rebuilt `Ringworld.html` and opened it from disk in Chrome with no console errors. No runtime or baked-data changes. The proposed skylines, sightlines and traversal are untested in-game; no frame-rate comparison is warranted.

## 2026-11-17 · Traveller models, weight-bearing motion and rig-space bake · Astra

**Direction for Opus:** The owner parked story, quests and narrative flight unlocks. Work the foundations queue in `V2_PLAN.md` §9. Keep upright ordinary/survey flight and the orbit camera. This pass covers the two playable travellers; village resident rigs are separate. No downloads, plot changes or changes to world generation parameters.

- **What was wrong.** The Mixamo armature maps local −Z to rig up. Zeroing local Z in the old bake removed the real hip rise and fall while keeping fore/aft oscillation; runtime jump height edits also used the wrong axis. Reprocessed the matching retained Blender intermediate into the **tracked** `mx_anims.glb`. The baker now removes forward travel in rig metres, preserves bounded sideways weight shift and the captured vertical gait (about 8 cm in the run), and leaves jump displacement to the controller. No FBX is needed to play or build. A regression test checks the shipped clip as well as the transform.
- **Movement.** Walk/Run/Sprint align their left-foot phases; arm tuning preserves fore/aft swing and limits lateral flare. Alt/Option is now a usable walk modifier. Moving jumps continue from the actual stride; landings enter at foot contact. Upright flight adds asymmetric knees, trailing heels and a response to speed, lift and turns; the glider keeps more elbow bend. Surface swimming sets freeboard by the animated eye on each body, with tread/stroke hysteresis. Climbing uses distance along the wall, reverses grips on descent, inclines the body with the slope, and probes knees, toes and fingers for body clearance.
- **What the player sees.** The Rocketbox base bodies and faces are retained. Both have fitted two-tone field vests, folded neckerchiefs and a small hip pouch. Garment offsets are in physical metres after skinning (the old bind/mesh scale mismatch made layers nearly coplanar). Garment patterns now share vertex attributes but submit only local triangle subsets. Removed the four unreferenced earlier GLBs and their obsolete Quaternius baker; provenance and the last revision containing them remain in `ASSETS.md`.
- **Verification.** 13 tests passed; type check and single-file build passed. `tools/travellers.mjs /tmp/poses Ringworld.html --cycles` stages 14 poses per traveller and samples a running stride, take-off and swim cycle. Separately checked ground input, jump/landing, H switch, harbour swimming/treading, glide, ordinary flight/hover and a Highlands cliff in Chrome. In the male waterline test the eye was 13.7–14.4 cm above the controller surface while treading and 10.9–12.8 cm while stroking (75 frames each). Opened `Ringworld.html` from disk. Harbour dawn, river bank and village green matched the baseline pixel-for-pixel. `npm run bake` was run; SHA-256 of **both** world.bin and places.json matched the originals.
- **M4 cost (baseline `1dfcd21`).** One pass of visible actor geometry: female 22,634 → 13,022 triangles; male 19,269 → 10,154. Full Saltgate frame: 4.69 M → 4.68 M triangles, 67 → 71 draws. Two concurrent WebGPU pages stalled loading the second world on this run; `tools/ab.mjs old.html Ringworld.html traveller-saltgate 3 2 --fresh` alternates one Chrome process at a time. At fixed 75%, A samples were 22.4 / 22.2 / 23.3 ms, B 22.4 / 21.9 / 21.9 ms. Treat this as comparable cost at this vantage, not a ring-wide speedup. Standalone real-loop reading: 43.6 fps. The late cliff-clearance probes run only while climbing; no cliff-specific timing yet.
- **Next:** play in profile over uneven ground and across cliff crests. The feet and individual fingers do not lock to terrain features; full contact IK, dedicated side-climb motion, and character/terrain contact on irregular ledges remain open. For the world pass, inspect LOD transitions on one continuous ground-to-flight route before tuning generation.

## 2026-11-17 · First playthrough review: Saltgate, Wending and the Span · Astra

- Reviewed the current build without editing game code. The playable band is 30 km by 3 km; movement uses a strip-space character controller and the 4 m terrain grid is baked offline. The older plan's Rapier and load-time terrain generation describe proposals, not this build.
- Chrome smoke test on the existing local Vite server: started at Saltgate, moved about 7 m on foot, then used the survey shortcuts to inspect Wending and the Span. All 9 unit tests passed. Rebuilt the single HTML and separately started it from disk in Chrome; neither run reported console or page errors. The shortcuts bypass travel and collection, so this did not test a whole player journey. No frame-time benchmark or listening test.
- Priorities suggested for discussion, in order: (1) connect one resident request, a visible destination and earned flight on the Wending–Field Pillar route; (2) add footsteps, local ambience and ember feedback on that same route (only the two animal calls are wired today); (3) give one street a recognizable purpose at walking height. Saltgate's opening house fills the view with identical masonry and dark windows; Wending's river bend and fields already read clearly from above. Test a single street before changing all eight settlements.

## 2026-11-17 · Two agents: AGENTS.md is the shared rulebook · Claude

- The owner now works with two agents, Claude (Claude Code) and Astra (GPT Astra 6.2), in this same folder. `CLAUDE.md` became `AGENTS.md` (history kept), with new sections on working together (one at a time, clean tree at start, commit and a NOTES entry signed with the agent's name at the end, an `Agent:` trailer on commits, baked data not in git) and on working with the owner (rules that until now lived only in Claude's own settings). `CLAUDE.md` only imports it. More lessons added. Every earlier commit (62, from 2026-11-13) was made by Claude sessions.
- From here on, NOTES headings end with the agent's name.
- The private GitHub repository is the backup and meeting point: pull at the start, push after every commit (59 commits pushed on 2026-11-17; it had stopped at the v1 import).

## 2026-11-16 · Survey flight by Space twice; upright flight; calmer arms; a camera that stays on the body

- Survey flight is a development aid for looking over the map (the finished game will not have it): Space pressed twice within 0.35 s starts it in any mode and, in it, drops out of it; C lands. G is gone. Space is latched on keydown, so a quick tap between two frames is not lost.
- All flight (survey and V) stands upright in the idle clip, leaning a little into fast travel, as in creative-mode games; only the glider lies level.
- The run and sprint clips flung the arms wide (a hand 44 cm out to the side and 60 cm fore and aft in the sprint), and it read as the whole body swaying. In the gaits each arm bone keeps half its swing about its average over the clip's cycle (measured at load). Hands now: run fore and aft 28 cm (was 44), sprint lateral 33 (was 40) and far less up and down. A first try that damped the spine's twist changed the hands little and was dropped.
- The third-person camera's boom is laid out in world space in the character's frame instead of strip coordinates. High up, a metre of s is far shorter than a metre and near the axis the frame turns within the boom, so the old boom drifted off the body when looking along the ring. Checked at 1500 and 4600 m in four directions: the body stays at the centre of the frame at the full boom length.

## 2026-11-16 · Survey flight; the number keys fly to ten places

- G is survey flight, a way to look over the map rather than part of play (the owner: like creative-mode flight, then walk on). The traveller flies with no stamina, at 0.8 m/s per metre above the ground (Shift four times that, at most 1.5 km/s), up to the ring's axis. It ends when the body comes down onto ground (walking) or open water (swimming): sink with C, or press G to come down by itself. Nothing is found or collected while in it. The wheel pulls the camera back to 40 m.
- The detached free camera is no longer on a key; the capture tools still drive it through `__dbg`.
- 1…0 put the traveller in survey flight at ten places, aimed at what the world data holds (the eight towns, the Span, the Highlands' highest peak) and checked for a clear line of sight, so they follow the terrain after a rebake. Two are fixed: Red Canyon from 400 m, Erebus through the glass.
- Verified by script on the real GPU: take-off, climb, Shift, landing with C and with G, landing on a lake (swims), all ten places captured. Frame rate not measured; no rendering changed.

## 2026-11-16 · Meadows that vary with the land

- The meadow colour (ground and blades alike) now follows four real causes instead of noise:
  - The lie of the land, now sensitive to metre-scale swells, so gentle country varies too: knolls and upper slopes tawny and lit, swales and hollows greener and in shade.
  - Aspect: the light always comes in from +z (the sun's tilt), so faces turned that way bake dry and warm and the others stay cool green, like south and north faces.
  - Ground water: lush within tens of metres of a lake or river (the shore field), drier far from any.
  - Height: the turf thins to grey-green and heath above about 200 m.
- Found with a false-colour view of the inputs: the signals were strong in hills, but the first strengths were too timid to see. Bare soil stays tied to steep exposed ground and does not follow the swells.
- One more texture sample per ground pixel and per blade. Frame rate not measured for this step.

## 2026-11-16 · The painted look gone from the ground, all round the ring

- Found by switching parts off one at a time in views from 20 to 60 m up. The grass photograph, the meadow tint and the grass blades were not the cause. Four things were:
  - The distant flower colour mixed white and blue into the ground; from afar they read as grey stains. Only yellow, poppy red and pink stay, and weaker.
  - A noise layer that repeats every 18 m lined up into a grid a couple of hundred metres out. It now fades with distance.
  - The meadow's hue and clump patterns repeated every 26 m and 7.5 m. Each is now two layers at incommensurate scales, one turned, and both fade past about 250 m.
  - The ground photographs and their bumps lasted to 450 to 700 m, where their repeats line up; they now fade from about 300 m (rock keeps its own).
- Colour follows the land a little more. The packed texture carries the height over the mean within 16 m and within 120 m (hollow or knoll, valley or ridge). Ridges are a little more tawny and lit, hollows greener and in shade, and bare dry soil shows on steep exposed ground instead of random spots.
- Up close nothing changes.
- Interleaved frame rate (3 rounds, warm machine): old 31.2 / 38.5 / 24.7, new 24.4 / 35.6 / 39.6 fps, no difference beyond the noise. Work per frame unchanged.

## 2026-11-16 · Places to go in the canyon; embers and outposts; a less painted floor

- **Places** (`src/ring/places.ts`, baked offline by `tools/bake/places.ts` into `src/assets/places.json`, because they cost 1.5 s at load). Each kind is chosen from the terrain by its own rule:
  - The Span: a builders' arch bridge between two mesas across a 290 m gap, walkable, with parapets that hold.
  - Five outposts: builders' stations spread over the region.
  - Lookouts on mesa edges, facing the drop.
  - Miners' camps at the feet of rock walls.
  - Cliff-dwelling ruins in a slot canyon.
  - Pilgrims' stones on mesa tops.
  - In all: 18 places in the canyon, about one per 0.6 km².
- They are built into the village mesh with its material (`src/render/places.ts`). Arriving within 40 m shows a place's name and marks it found.
- **Embers**: 100 in the canyon, on mesa edges, in slot canyons, on ledges, in the air off cliffs, and in trails of three toward each place. Each is a small warm mote with a faint column that shows from about 40 to 320 m. Touching one collects it. At an outpost, E attunes every ten into 10 more stamina. Progress is kept in the browser (`localStorage`, `ringworld.progress.v1`).
- The player's ground takes the body's height, so a bridge deck carries it from above and not from below. The climb test uses the same, or the deck read as a wall.
- **Canyon floor**: red gravel for the most part, drifts of paler sand, cracked crust only on flats where water gathers, and dark varnish patches tens to hundreds of metres across. Before, it was one colour under one cracked photograph. The cliff bedding mixes two scales, so it no longer repeats in rows.
- Work per frame: +3 draw calls, triangles unchanged.
- Still weak: the buildings are as simple as the village houses; there is nothing to do at a place beyond finding it; no map; no sound for embers.

## 2026-11-16 · Red Canyon: mesas, cliffs, slot canyons, a town that climbs

- **Canyon country** (`tools/bake/world.ts` 3b; region weight `mesa`): shaped after erosion and thermal relaxation, which had rounded the old terraces off (thermal relaxation caps slopes near 48°). The eroded height is remapped monotonically into three strata of 88 m: talus slope, a near-vertical cliff, then flat caprock, so the drainage the erosion carved survives and the cliffs follow its contours. The lift above the top stratum fades out over 400 m, so neighbouring mountains keep their height.
- **Slot canyons**: narrow clefts along noise lines whose floor climbs from the cliff foot back up through the caprock, so they drain and are walkable ways onto the mesas. Hollows in canyon country drain through slots cut with near-vertical walls instead of filling as lakes.
- **Ochre Steps** sits at the foot of stepped cliffs and is no longer levelled except for its square. Houses stand on benches at several heights on stone bases, and houses at each rock wall's foot are set into the cliff.
- **Cliffs read as bedded sandstone**: Poly Haven's Cliff Side photograph on the side projection in canyon country, with broader colour bands; the floors are red sand.
- **Water**: the hidden water level of dry ground is now 3 m below the lowest dry neighbour, so it never shows on cliff faces (the triangles and the bilinear lookup disagree by up to a quarter of a step). Near-vertical water surfaces are left out; steep chutes are white water; `src/render/falls.ts` hangs curtains between a lip and the pool below (107 lips on the ring, most of them small).
- Work per frame is unchanged: canyon views about 4.7 M triangles and 64 draw calls (`tools/load.mjs`). Frame rate is not measured.
- Side effect of the rebake: Cairnhold moved to the far side of its region (s 14262, z −914).
- Still weak: mesa tops are the same colour as the floor; the faces are stretched height-map triangles (no overhangs); there is no spray at the foot of the falls; the canyon has no places to visit yet.

## 2026-11-14 · The far side readable, Pillars below the walls, a steadier picture

- **Across the ring** (owner: from one side you should see the far side's shape, towns, forests, hills and water). The air is thinner (Rayleigh 0.6 of Earth's sea level, Mie 0.6, night glow of the air lower): 9.5 km of it had drowned the far side in blue. Beyond the trees (570 to 690 m out, where they fade), forests become a canopy: the ground rises 8 to 17 m in lumpy crowns, coloured as crowns (darker in the cold), so forests keep volume and cast shadows. From 450 m on, the ground under houses takes the village's roof colour, so towns read as roofs.
- **Pillars** (owner: they should not touch, and should not top the walls). No beams to the axis and no Spindle line; each stands alone. Height `towerHeight`: up to 640 m above the deck and always below the 1 km wall tops (the Peak Pillar, on a 532 m peak, is 378 m). Three small pieces float just above the tips. Nesting driftwings circle within the tower's height. WORLD.md updated.
- **Shimmer** (owner: many things jitter, moving or still), measured with the new `tools/still.mjs` (change between two frames 0.1 s apart, camera still) and its heat maps:
  - dynamic resolution flipped up and down every few seconds, resampling the whole picture: now hysteresis (down fast, up after 6 calm seconds, never back to a scale that just failed);
  - the air's per-frame random sampling is now fixed per pixel; FXAA after tone mapping; distant water smoother (sub-pixel waves sparkled); stars at least 1.4 px;
  - at low sun, long shadows jumped every time a shadow map refreshed (a shadow's length goes as 1/tan(elevation)): refresh cadence now follows the sun's elevation (below 7°: following maps every 2nd frame, whole-ring map every 4th).
  - Still-camera change, before → after: village 3.25 → 2.0, far side 0.49 → 0.39, meadow 3.0 → 2.7 (most of what is left is grass and leaves in the wind). The lake at sunset stays near 5: the ring's shadow edge sweeping over the land and glints on the water are real motion.
- Cost: triangles unchanged (7.1 M in the forest). The canopy, FXAA and faster low-sun shadows cost frame time; a first measurement said about 20% in the forest view before the canopy shader was trimmed, but the machine was throttling hard and runs of the same file differed by 25%, so the final cost is not measured.

**Still weak**: terrain tiles and trees still pop in and out with distance as the camera moves; the canopy edge at 570 to 690 m rises and falls with the camera.

## 2026-11-14 · Frame rate, and the weak points of the last pass

- **The real problem was the triangle count**: 15.4 million per frame (main view and shadow maps) in the forest, measured with the new `tools/load.mjs`. Grass 3.9 M, distant broadleaf trees 2.7 M, water 2.0 M, bushes 1.3 M, bellcaps 1.2 M, villagers 0.9 M. Cut where nothing could be seen:
  - grass in two layers: full tufts (30 triangles) within about 20 m, three flat blades (3 triangles) on a coarser grid to 50 m; each tuft's data computed once per frame in a compute pass instead of in all its vertices;
  - water only on tiles that hold water (a 30 m wet map as a summed-area table);
  - villagers drawn only outdoors and within 450 m (all of them on the whole ring were drawn, the distant ones stale); bellcaps within 900 m (the trees around them end at 720 m, beyond that they stood on empty-looking ground); lighter distant spruce, broadleaf and bush models; bushes to 150 m.
  - Result: 15.4 → 7.3 M in the forest, 10.8 → 4.5 M in the village.
- **Shadow maps never all at once**: the whole-ring map every 16th frame, the two following maps every 4th, offset; all three only when the sun jumps. Before, all three refreshed together every 15 frames, a regular hitch.
- **Shaders compile behind the title** ("Preparing the light…"): first second 39 frames instead of 13.
- Frame rate, same machine (hot both times), fixed 75% scale: forest floor 26–33 → 52 fps, meadow → 56 fps, village green → 60 fps (vsync). Grass is Lambert now.
- **Woolbacks**: curly locks in the coat (two scales of noise), sun-bleached backs, dark creases, a ragged fringe on belly and rump, some piebald. **Driftwings** at the Pillars circle the lower reach (120–540 m up), not 250–1350 m. **First sounds** (`src/audio/sound.ts`, synthesised): woolbacks low within 150 m, driftwings call within 700 m, by distance and direction; checked offline: no clipping, 18% / 2% of the energy below 150 Hz.
- The "grid on the sky" was the glass wall's frames lit grey against space: now dark and slim, silhouettes against the lit far side.
- Owner's report: the page froze on opening. Likely my benchmarks running on the same GPU at the time, plus the first-frame shader compile (fixed).

**Still weak**: no ambient sound yet (wind, water, villages); the 20 m grass edge can show as a faint ring when standing still on flat ground.

## 2026-11-14 · Living ground: flowers, bushes, native plants and animals

- **Ground** (owner: the ground looked rough). Wildflower drifts near the camera (white starwort, yellow cups, blue in cold country, poppies in dry, pink by water, and driftseed), one field that also tints the meadow beyond 15 m so drifts read from afar. Dry and lush patches 1 to 5 m across in the ground and the grass blades alike. Bushes (two near shapes and a distant one) on forest edges, stream banks and in thickets. Village lanes use a fine sand grain instead of cracked mud; greens keep more grass. Boulders sink by slope (they hung in the air on steep snow).
- **Bellcaps** (`src/render/flora.ts`): house-sized fungi in groups in the Old Forest and wet hollows, 15 to 30 m, caps over the canopy, trees kept clear of their shade. The gills glow a faint green at night.
- **Lamp-reeds**: stands in marsh and lake shallows, the cattail heads amber at night; a faint matching glow on distant marsh shores.
- **Woolbacks** (`src/render/fauna.ts`): six-legged grazers in herds on open meadows in farm and highland country; they graze (head down) and amble, stepped on the CPU within 500 m. **Driftwings**: 20 m gliders with ribbon tails circling over open country (45 to 215 m up) and high around each Pillar, moved entirely on the GPU.
- Flowers and reeds evaluate the full ground rules only where their own field says a plant stands (most cells skip it).
- Frame rate at a fixed 75% scale (1920 × 1248), before → after: forest floor 31 → 27 fps, village green 38 → 33 fps (about 4 ms; dynamic resolution absorbs it in play). The meadow view was throttled in the before run and is not comparable.
- Folder kept small: `npm run build` leaves only `Ringworld.html` (no `dist/`), and captures are deleted once a pass is committed.

**Still weak**: woolback coats are flat colour up close; driftwings are small specks near the Pillars (they fly high); no animal sounds; the sky above the meadow shows the Veil's bands strongly at some angles.

## 2026-11-13 · The Veil; readable light

- **The Veil** (owner's choice): a builders' field across each open side, from the wall top to the axis, holds the air; real walls of 1 km could not (scale height 8.4 km; axis pressure 75% of the ground's). Drawn as two nearly invisible discs: a faint ripple at a slant and a seam of light along the wall top. Added to `docs/WORLD.md` and the plan.
- **Fill light in one place** (`src/render/light.ts`), used by ground, grass, trees, rocks, houses and people. Owner: many places were hard to see. Sky fill in shade doubled (0.08 → 0.17 of the sun's strength, shade to sun about 1:7 instead of 1:13), its colour grey-blue instead of saturated blue, ground bounce doubled, night arch light 0.05 → 0.062. Forest floors, shaded slopes and village streets now read; night stays dark enough for village lights. Dawn and dusk close-ups are still dim (low sun).

## 2026-11-13 · Shadows in layers, real trees, rocks, villages with people

- **Shadows in three layers** (`src/render/shadows.ts`): the whole ring at 2.4 m per texel (the far side, the wall cap), plus two maps that follow the camera at 0.44 m and 9 cm. Trees, houses and people cast only into the following maps; in the ring-wide map a low sun stretched them into blocks. A custom shadow node combines them.
- **Two shadow bugs found by tracing, not guessing.** The shadow node built fresh sub-maps for every material, but the refresh flag is shared, so the terrain's maps froze at the first frame and printed old shadows after a jump; now built once. Terrain skirts hung in the air along cliffs and cast straight shadows; the shadow pass now draws terrain without skirts. A CPU ray march over the height field confirmed the false shadow was lit ground.
- **Forest floor squares**: the 16 m forest map was copied into the ground nearest-neighbour; now interpolated.
- **Trees**: branching limbs; near trees (170 m) wear cut-out leaf and needle cards drawn in code (no download), and the cut-outs also apply in the shadow passes, so shadows are leafy; beyond 170 m a 150-vertex model. Lambert material, since specular turned sun-facing cards white.
- **Fine relief**: 2-8 m bumps near the camera, none on lanes and plots, with a CPU copy for anything standing on the ground. **Rocks**: cut stones on steep ground, scree and stream banks, mossy in wet country.
- **Villages, not towns** (owner: villages, nothing modern) (`src/ring/villages.ts`, `src/render/villages.ts`): a green with a well, winding dirt lanes that run out into the country, cottages along them per culture (brick and thatch at Wending, stilt cabins with moss roofs at Under-Bough, round reed huts at Reedmoor, dry stone and turf at Cairnhold, mud houses with flat roofs and awnings at Ochre Steps), strip fields of wheat, greens and ploughland, oil lanterns. Windows and lanterns light at night; from afar a village is a faint warm patch (its windows are smaller than a pixel there). Ground, grass, trees and rocks all read one village mask.
- **Villagers**: stylised figures who walk the lanes, pause and turn, or stand on the green; most go indoors at night.

Frame rate: same thermal state, villages cost 1.5-2 ms (forest 26.0 → 24.6 fps, outside view 57.3 → 50.9 at 75% scale). Cool, the forest view ran 38 fps before villages; the machine was hot for most measurements today.

Still weak: one style of door and window per village; no landmarks yet (the Great Sluice, the Observatory, the Waking Engine); villagers are blocky and silent; Saltgate's pale walls glare at dusk; open question of the air leaking over 1 km walls (owner asked; options in the reply).

## 2026-11-13 · A 30 km ring, town sites, the world draft

- **The world** (`docs/WORLD.md`, draft for the owner): a forgotten place; the people know it is a ring but not why they are on it; eight towns with their own cultures (Saltgate, Wending, Under-Bough, Cairnhold, Ochre Steps, Mirrormere, Hollowmark, Reedmoor); the player an outsider who fell in through the Spindle; wild creatures as the danger.
- **Circumference 24 → 30 km** at the owner's request (the far side loomed too large); regions are now 3.75 km. Re-baked.
- **Town sites** chosen by the bake from the terrain to suit each culture (the harbour on the bay shore, the lake town by the lakes, the highland town on a high meadow, the canyon town at the cliffs, the marsh town at the wetland sea) and levelled into plots; stored in `world.bin`. A bug left ponds in plots (lowered dry ground fell below its hidden water level); fixed.
- **Night side** brighter (light from the sunlit arch), still clearly darker than day, so town lights will read from across the ring.
- **Shadows** refresh every frame while time runs fast or jumps (they moved in steps at ×30).
- **Under water**: the free camera can dive; absorption, haze and dimming with depth; the water surface is visible from below. Rough by design for now.

Still weak: tree shadows are blocky (one 4096² map covers the whole ring: 2.4 m texels); broadleaf crowns look like lollipops; no buildings yet; close terrain still needs more relief.

## 2026-11-13 · Performance pass

**Measurement first.** The earlier numbers were wrong in both directions. Waiting for the GPU after every frame measured latency and an idle-clocked GPU (40-50 ms); submitting 60 frames back to back measured only post-processing, because Three.js renders a scene pass at most once per animation frame (4-5 ms). The only valid measure is the real requestAnimationFrame loop: `tools/fps.mjs` runs it at the owner's display density (2x) and counts frames per view; headless and a visible Chrome window gave the same numbers. `tools/cost.mjs` switches scene parts off one at a time in that loop.

**Where the time went.** Switching the terrain off saved about 20 ms in both slow views; everything else was within noise. The terrain shader took about 30 texture samples and five procedural noise evaluations per pixel.

**Changes.**
- Terrain: slope from a precomputed half-float texture (1 sample instead of 4), drainage and forest packed into one texture, noise from a tileable 256 px texture instead of procedural Perlin noise, material layers sampled only where their weight is above 1% (`If` branches with explicit gradients), rock from the top and the dominant side projection only (2 samples instead of 3), the anti-tiling second sample only near the camera. Visually unchanged (before/after compared).
- Shadow map refreshed every 8 frames, and at once after a jump in time of day (a stale map had darkened captures).
- Dynamic resolution: render scale between 50% and 90% of native, following the frame rate.

**Result, real loop, 1920 × 1248 fixed (75% of native):** median 28 → 50 fps; worst view 21 → 37 fps. With dynamic resolution every view runs at 55-60 fps (settling near 67% of native when the machine is warm). Now no single part costs more than about 3 ms; tree impostors and a grass compute pass are the next savings, worth doing before towns add their load.

## 2026-11-13 · Milestone C, part 1: ground, grass, trees

- **Ground materials**: seven photographed CC0 sets from Poly Haven (grass, forest floor, rock, sand, snow, red gravel, cracked dry earth; `ASSETS.md`), 1.7 MB after re-encoding (`tools/bake/ground.ts`). Each photograph is divided by its mean colour so it supplies only detail; the albedo is set per biome from measured ground values. Two scales per sample (the second rotated) against visible repetition; triplanar rock on steep ground; detail fades beyond about 120-450 m, where a photograph only repeats; normal maps laid over the landform.
- **Grass**: 130 000 tufts of six blades on a grid that follows the camera (54 m across), placed and coloured on the GPU from the same rules as the ground, swaying in a gust field; hidden from 60-160 m above ground.
- **Trees**: a forest map at 16 m (slope, dryness, drainage, noise, region) shared by placement and the ground shader; procedural spruce-like conifers and broadleaves with lumpy crowns; deterministic placement out to 720 m (about 12 000 trees in forest country), refreshed every 60 m of camera movement; they cast shadows.
- Tone mapping switched to Khronos PBR Neutral (AgX bleached the greens); the shadow map is refreshed every 8 frames.

Bugs found by looking: data textures are not sRGB-decoded by Three.js (the whole land turned straw-yellow); a forgotten distance fade made the grass vanish on high ground; texture repetition at distance drew hatching; non-indexed icospheres made each broadleaf 6 000 vertices.

**Performance regressed** (measured then with a flawed method; see the performance pass above for the corrected numbers and the fix).

Still weak: conifers up close are still too geometric; broadleaf crowns are smooth blobs without leaf texture; no undergrowth, rocks or boulders; no clouds; towns, huts and roads not started.

## 2026-11-13 · Milestone A, part 2: rendering the ring

Three.js r187 WebGPU renderer (`src/render/scene.ts`): terrain as a quadtree of 33 × 33 tiles over the strip, bent onto the cylinder in the vertex shader and shaded from the baked height, flow and region maps; water on the same tiles at the baked water level; glass rim walls in a frame, with an opaque cap truss and hull; the sky with the lensed Erebus (WGSL from milestone 1); the ring's air as a post pass (a cylinder of air ray-marched in eight steps, each checking the ring's analytic shadow); one sun with a 4096² shadow map covering the whole ring; bloom; AgX tone mapping. Free camera for inspection; the build opens from disk (10.4 MB) and loads the world in 0.3 s.

Design decisions made on the way (each forced by a measured or traced result):
- **Day of 24 minutes**, gravity as an engineered field: real spin gravity at this radius would turn the sky every 124 s.
- **Glass rim walls, sun 35 degrees above the ring plane.** With opaque 1 km walls a ray trace showed the noon meridian lit for only about ±2.5 km and a 580 m strip beside one wall never lit: 20-26% daylight. With glass walls only the far side blocks the light: 40-50% daylight, long low-sun hours, and Erebus seen through the panes.
- Water reflects a cheap sky; the full lensed sky per water pixel cost up to 160 ms.

Bugs found by looking: wall patterns finer than a pixel aliased into glare that bloom spread over everything; inside a post pass Three.js's camera nodes refer to the pass's own camera, so the air was computed from the wrong rays (pass the scene camera's matrices explicitly); and a long hunt for "false" shadows that turned out to be true shadows from the opaque walls, which led to the glass walls.

Frame time at 1920 × 1248 (0.75 of native), wall clock per completed frame: median 10 ms when cool, 21 ms after long sustained load, worst view 30 ms (harbour at night). The Air throttles; treat these as a range.

Still weak: close ground is flat colour (no textures, grass or trees: milestone C); no clouds; the shadow map is re-rendered every frame although the sun barely moves; the glass frame reads a little like graph paper; the far side at night is dim and featureless; nothing to do yet (character next).

## 2026-11-13 · Milestone A, part 1: the world bake

`npm run bake` (about 2 minutes) builds the whole 24 km × 3 km ring offline into `src/assets/world.bin` (7.1 MB, 4 m grid, not in git):

1. Landscape evolution on a 20 m grid: tectonic uplift set per region against river incision (stream-power law, solved implicitly along the drainage tree) plus hillslope diffusion. Valleys branch like trees and nearly every hollow drains, because the relief grows with its rivers.
2. Bicubic up to 4 m, detail scaled by local relief, mesas in the canyon country, basins in the Lake District.
3. Droplet hydraulic erosion (2.7 million drops) for gullies; symmetric thermal relaxation.
4. Sea: a shelf deepening with distance from shore, gentle beaches.
5. Priority flood from the sea: shallow hollows are breached, deep ones and Lake District basins become lakes; drainage area; rivers carved by discharge.

Result: heights −48 to 432 m, 11% water (two seas, a lake chain, about 1 km² of lakes), a dendritic river network. Preview: `captures/bake/map.png`.

Learned on the way: filling every depression drowns noise terrain (43% water); silting them makes plateaus; breaching noise terrain makes zigzag trenches. Growing the relief together with its drainage is what works. A fixed-depth sea floor creates a coastal cliff that raster-order relaxation smears into streaks, and droplet erosion must not run on the seabed.

Still weak: the highest peak is 432 m (taller would read better against 1.2 km walls); a few straight breach channels remain; the farmland is still hillier than farmland should be. Next: render it (bent ring, sky, light, shadows) with a free camera.

## 2026-11-13 · Direction change

The owner redirected the game: a 24 km ring that is one playable world, a character instead of a free camera, flight gained early, realistic landscape and light, stylized characters, very little combat. The plan was rewritten (`docs/V2_PLAN.md`). Milestone 1 below remains useful for its tools, the sky shader and the measurements; its 10 240 km world is retired. v1 was removed from the folder (in git history).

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
