# Ringworld — plan

Revised 2026-11-13 after the owner's new direction. This replaces the earlier plan for a 10 240 km ring explored by a flying camera; that version lives in git history (commit `bcc3c79` and before).

Everything here is a proposal. Change it when something better turns up, and write down why.

## 1. Direction

What the owner would like (suggestions, weighed with judgement):

- The whole ring is **one playable world**: small enough that every place is reachable and you keep meeting the same places, large enough to feel like a world.
- **You are a character**, not a free camera. Walking, swimming and climbing are the base; **flight is gained early** for travel; **teleport anchors** shorten long trips. Genshin Impact is a good reference for what works: anchors that unlock the map, small finds along every path, stamina that makes climbing and flying a choice.
- **Landscape and light are realistic and visually striking.** Characters may be stylized.
- Varied landscapes, water you can swim in, **towns with residents**.
- **Lived-in land** (owner, 2026-11-13: more human traces than wild land): towns, farmland and orchards around them, roads and bridges, single huts, farmsteads, mills, a lighthouse, waystations, and buildings with meaning (old observatories, shrines, the ring's machinery breaking the surface, ruins of the builders). Some places stay wild.
- **Vehicles** for travel besides flight: ground vehicles and air vehicles.
- Sound matters as much as the picture.
- **Never stranded in the wild** (owner, 2026-11-13): from anywhere, something worth reaching lies within a minute or two (an outpost, a hut, a ruin, a puzzle, a piece of the ring's machinery), every region has a town, and landmark megastructures are always in sight to steer by. The ring itself is the largest of them.
- **The player changes the world**: repairing and building (bridges, pumps, lighthouses, a camp that grows into a base), with repairs that visibly and permanently change a region.
- **Inventive, not routine** play: mechanics that only a ring world allows (section 4).

## 2. The world

| Quantity | Value | Why |
|---|---|---|
| Circumference | 30 km (radius 4 775 m; was 24 km until 2026-11-13) | About 90 km² of land: one or two Genshin regions. Dense enough to fill with detail. |
| Width | 3 km between the rim walls | Crossing on foot takes about 10 minutes |
| Rim walls | 1.0 km of glass in a structural frame, under a 60 m cap truss | They read as engineering and keep out the edge; being glass, they let the light in (opaque walls would allow only 20-26% daylight) |
| The air | Held by the Veil, a builders' field across each open side from the wall top to the axis; faintly visible at a slant | Walls alone cannot hold it here: the air's scale height is 8.4 km against 1 km walls, and with gravity falling to zero at the axis the pressure there would still be 75% of the ground's, so open sides would empty the ring in minutes. Niven's walls work because they are about 190 scale heights tall; this ring is smaller than one. Chosen by the owner (2026-11-13) over closing the sides with glass to the axis |
| Gravity | 1 g toward the floor; in the lore an engineered field | Real spin gravity at this radius would turn the sky every 124 s, a two-minute day. The day is 24 minutes instead. |
| Light | Erebus, a black hole whose accretion disk is the sun | The lensed disk in the sky is the signature image |
| Day and night | Light enters through the glass sides, 35 degrees above the ring plane; the far side of the ring shades the band as the sky turns | 40-50% daylight with long low-sun hours |

**Scale check.** Walking 1.7 m/s, running 4.7 m/s, ordinary flight 22 m/s before boosts. At that flight speed a theoretical continuous circuit takes about 23 minutes, and the far side is about 9.55 km overhead, close enough to see its lakes and towns in detail. That arch overhead is what makes it unmistakably a ring.

**Regions** (3.75 km of circumference each; the measured whole-ring geography is in `WORLD.md`):

1. Harbour coast: the starting town, a bay, cliffs.
2. River farmland: a market town, fields, mills, a river delta.
3. Old forest: tall trees, ravines, a hidden village.
4. Highlands: alpine meadows, a snow peak against the rim wall.
5. Red canyon: dry country, mesas, a waystation.
6. Lake district: islands, a lake town on stilts.
7. Machine quarter: where the ring's works break the surface; ruins, the ring's caretaker.
8. Wetland: reeds, mist, a fishing hamlet.

## 3. Player

- Third-person camera, stylized character.
- Walk, run, sprint, jump, climb (stamina), swim (stamina at speed), glide.
- **Flight** available from the start in the playable build: take off, fly and boost. The previously proposed prologue unlock is parked.
- **Teleport anchors:** four freestanding Pillars, one per quarter-turn. They are the principal long-distance waymarks, subordinate to the one great built district. Travelling to a region on foot needs no activation.
- No fall death: hard landings stagger; drowning is replaced by being washed back to shore.

## 4. Game

Under discussion with the owner (2026-11-13). Settled so far:

- **The core is freedom on the ring** (reaffirmed 2026-11-18): players choose where to go and what to pursue. Exploring to understand the world is worthwhile in itself; surviving in it and changing it are equally valid aims. None is a prerequisite for the others. The ideas below are things the player *can* do, not a fixed loop. (Minecraft was named as a comparison for this freedom, not as a model to copy.)
- **Guidance is detailed but never forced**: the world keeps offering reasons (a town short of water, a failing section, an unvisited landmark, a resident asking for help); the player may ignore all of it.
- **Building means placing structures and objects** (houses, bridges, lighthouses, farms, fences, stations). Reshaping terrain is possible but secondary. No voxel-style building: it would fight the realistic, eroded land.
- **Resources**: scarce at first; salvage from the ring's machinery, timber, stone, gathered food and herbs, trade with residents. No survival pressure (no hunger, no harsh death penalty).
- **Residents shallow first, deeper later**: talk, trade and requests first; later they react to what the player builds (farming land the player irrigated, building along a new cable line, moving into places the player made).
- **The ring's own character must shape play**: gravity falls to zero at the axis; from anywhere you can see the whole world, which should be made playable; flying vehicles or mounts are needed (open: jetpack, glider, creatures).
- **A real world and story**: the ring's history and lore are essential and large (owner, 2026-11-14: "the world and its lore matter very much").
- **Combat is a real part of play** (owner, 2026-11-14): moderate, not a small share. The enemies are mostly the native creatures in `docs/WORLD.md` (gnarlbacks, mire-stalkers, Spindle eels; owner, 2026-11-16), wakened machines and their tenders only now and then.
- **Story with a main line** (proposed 2026-11-14): a connected thread for players who want guidance. Following it is not a prerequisite for ordinary exploration, survival or building. Story production remains parked (§9).
- **Scarce at first, gathered in the wild** (owner, 2026-11-14): early on the player has little; plants and places yield things to collect, as in Genshin (fruit from bushes and trees, mushrooms, herbs, salvage from machines).

### Ideas within the sandbox (from the earlier proposal)

- **Falling upward.** Gravity weakens toward the axis (in the lore the builders' field follows spin gravity: zero at the axis). Climb or fly up, float through zero-g, fall onto the far side overhead.
- **Reshaping the ring.** Repairs that visibly and permanently change a region (a sluice that brings a river back, glass walls that change a region's light).
- **The transit network.** Cable cars and a maglev linking outposts and towns; the network is the fast travel.

### Recurring

- **Chasing the dawn.** The day-night line sweeps round the ring at about 60 km/h, so a vehicle can keep pace with it. Some things only happen on the line (light bridges, plants that bloom at first light, solar vehicles at full power): dawn races and timed puzzles.

### Towns with ring cultures

Each region's town lives differently because of the ring: sky-watchers who read the far side, ferrymen of the inland sea, wall-climbers who tend the glass, canal keepers, herders of the high meadows. Their problems are the quests, solved with the core mechanics rather than fetch errands. Residents walk daily routines, talk, trade and remember what the player fixed.

### Never stranded

From anywhere, something worth reaching lies within a minute or two: an outpost (teleport anchor, supply and save point, about every 600-800 m; also where the player turns collected light into flight stamina through the builders' station, proposed 2026-11-16), a hut, a ruin, a piece of the ring's machinery, a puzzle. Landmark megastructures are always in sight to steer by.

### Progression and guidance

- Main thread: the Warden, the ring's caretaker intelligence, guides the player from the first outpost to the failing systems in each region; restoring them stops the drift. Objective line, waypoint, compass and map.
- Abilities in order: walk, climb and swim; glide; flight (early, prologue); zero-g handling near the axis; vehicles (a ground vehicle, a boat, an air vehicle).
- Moderate combat (see above; it replaced the earlier "no combat for now"). No harsh game over: hard landings stagger, deep water washes you ashore; defeat returns you to the last anchor.
- Saving: automatic, local, with an export string.

## 5. Technology

| Choice | Reason |
|---|---|
| **Three.js WebGPURenderer with TSL**, TypeScript, Vite | Mature glTF loading, skinned animation, cascaded shadows, PBR, post (TRAA, ambient occlusion, bloom, reflections). Custom WGSL where needed. Writing all of this by hand would cost months. |
| **Character controller** | A custom strip-space controller queries terrain, water, bridge decks and building footprints. |
| **Physics in the unrolled strip** | Spin gravity points straight out from the axis, so unrolled into (along, height, across) the world is a flat, periodic strip with ordinary downward gravity. Simulate there; bend positions onto the cylinder only for rendering. At character scale the error is under 0.3%. |
| **Offline world generation** | The world baker computes erosion, drainage, lakes and rivers on a periodic 4 m grid (7 500 × 750). The client loads the compressed terrain and baked places. |
| Terrain rendering | Level-of-detail patches that sample the heightfield plus fine procedural detail near the camera; materials from photographed texture sets |
| Vegetation | GPU-instanced grass and plants; trees from real meshes or a careful procedural generator, with impostors in the distance |
| Water | Sea level and lakes with reflections, refraction, shore foam; swimming |
| Sky and air | Erebus and the lensed disk (shader carried over from milestone 1), physically based atmosphere, volumetric clouds |
| Build | One self-contained HTML (`dist/index.html`, copied to `Ringworld.html`) while assets stay a reasonable size; revisit above about 40 MB |

**Assets.** See `ASSETS.md` for actual sources and licences, including Poly Haven ground, Rocketbox bodies and Mixamo motion capture. The owner is asked before each download batch; every asset is recorded in `ASSETS.md` with source, author, licence and date.

**Performance target.** 60 fps on the owner's MacBook Air M4 at about 0.75 render scale with temporal upscaling; never below 30. Measured at the standard captures after every performance-relevant change.

## 6. Milestones

Each ends with captures, frame times and a short note of what is still weak (`docs/NOTES.md`).

| | Milestone | Done when |
|---|---|---|
| A | **World** | Eroded terrain with rivers and lakes on the 30 km ring; bent rendering; sky, Erebus, light and the ring's own shadow; free camera to inspect it |
| B | **Character** | Walk, run, jump, climb, swim, glide and fly on that terrain with a good third-person camera |
| C | **Landscape quality** | Materials, grass, trees, water, shadows, atmosphere and clouds at the realistic bar |
| D | **Towns and built land** | Eight settlements with buildings, streets and residents; roads; huts, farmsteads and waystations scattered where they make sense |
| D2 | **Vehicles** | A ground vehicle and an air vehicle, boarded and driven by the character |
| E | **Game** | Guidance, map, outposts, prologue with the flight unlock, falling upward, the first region's repair and its town |
| F | **The whole ring** | All regions' repairs and towns, the transit network, dawn races, ending |
| G | **Sound** | Score, world ambience, character and interface sounds, mix |
| H | **Polish** | Play the whole game, fix what drags |

## 7. Standard captures

Defined in `tools/vantages.mjs` once milestone A exists: the arch from the harbour at dawn; looking along the ring from the top of the rim wall; the far side overhead at noon; a river valley from 300 m; a lake at sunset; a forest path at eye level; the snow peak; a town street at night; the black hole through the gap in the walls; the whole ring from outside.

## 8. Carried over from milestone 1

The sky and black-hole shader, the analytic ring shadow, the cloud and atmosphere ideas, the capture and timing tools, the single-file build. Dropped: the 10 240 km world, its 20-octave lattice noise and the v1 town and relic placement; the new world is generated for the new scale.

## 9. Current production queue (owner, 2026-11-17)

World foundations first. Setting design is active alongside these foundations: see `WORLD.md` for the monumental-site discussion. The narrative proposals above remain design background, not active tasks. Do not add dialogue, quests or a story-gated flight unlock during this pass.

1. **Traveller quality.** Start at walking height. Review both bodies from behind and in profile; compare weight transfer, soles, take-off, landing, upright flight, treading, strokes and climbing. The current pair and verification commands are in `README.md`; distinguish driven pose samples from actual controller runs. Soles now follow the controller’s ground plane; check `tools/footing.mjs` before adjusting them. Open contact problems: keeping a planted shoe from sliding sideways during sharp turns, abrupt ledges, and individual handholds on irregular cliffs.
2. **World generation and visuals.** Audit a continuous ground route through a town, riverbank and cliff. Prioritize defects visible during movement: terrain/tree LOD transitions, settlement materials up close, cliff stretching, and river/terrain contacts. Rivers already flow, with foam and waterfalls; inspect their edges before adding more effects.
3. **Performance and stability.** Establish real-loop cost in the active traveller view as well as forest and village views. Compare interleaved builds and work submitted, watch low-percentile frame times and cold load on the fanless M4. Historical FPS figures are baselines, not a guarantee for the current build.
4. **Sound foundation.** Surface footsteps, movement through water and air, wind and nearby settlement activity. These can ship independently of story.

The eight settlements, four Pillars and the Red Canyon places/embers already exist. The next region does not need a new story to benefit from better generation, navigation and movement.

**Whole-world pass (2026-11-18):** `WORLD.md` now anchors the physical atlas to the actual bake. Six towns have one signposted furnished public room; the forest and marsh need entrances suited to raised floors. All eight regions have habitat-filtered herds. No monumental district is placed or approved. The older district studies remain in `WORLD.md` for comparison.

**Decision (2026-11-19):** The owner rejected The Underside. Stop work on the lifted panel and its cut. No successor or site has been chosen; do not revert to The Hanging Sea by default. Continue hands-on polish in the existing world. Retest deep-water arrival and departure with `tools/water-entry.mjs` and town thresholds and landings with `tools/rooms.mjs` after controller or settlement changes.

**After the foundation checks (2026-11-21; playtest proposal, not a new system).** Give a first-time traveller the view from the farmland toward Needlewater without a marker. Can they point out a feature, choose how to get there, and recognise it from the bank or from below the surface? Observe what they *choose* to do next. If the first sight does not survive the change of viewpoint, improve the sightline or the near-bank evidence before adding rewards. Walking the shore, crossing the water and staying in town all count as choices. The reference *Starry Nightrider* makes its steeple destination and carry/deliver loop legible; borrow that clarity, not its leaderboard, guide arrow or art. Defer survival/crafting systems until this route feels worth repeating without a task list.
