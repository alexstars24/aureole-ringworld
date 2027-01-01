# Field checks for a playable build

Choose routes by what the change could break, not by the file edited. Start with [the current handoff](DEVLOG.md) for known failures, [verification](TECHNICAL_DESIGN.md#verification) for tools and [the roadmap](ROADMAP.md#now--the-playable-world) for release priorities. These are regression cases, not a claim of coverage or a mandatory full run for a local edit.

For Maren, press P on the quay and check the boots at level and uphill pitch. Rotate through the doorway, zoom through the full range and change modes. Compare the face and hair from [matching angles](ART.md#maren). Watch the tie after a stop. Switch views mid-wave, mid-climb and under the wing. Verify the same hand leads, the thumb opposes the fingers around the bar and the wrist meets the sleeve. Dive, exit, then look up and down again.

For frame pacing, use the [paired routes](HANDOFF.md#repeatable-checks) with the previous disk file and alternate order. Keep power mode and warmup comparable. Time the CPU survey separately from gameplay. Use `tools/load.mjs` for actual indirect counts, not as a frame timer. A scene median cannot clear a failed route.

Run `node tools/moving-body.mjs previous.html Ringworld.html` and reverse file order. Each temporary page starts on the quay. The startup marks use navigation as zero. Compare the time to ready separately from clickToQueue, which starts at Begin and ends when the first submitted player view completes on the queue. Neither measures display scanout. After five seconds the test holds W for 16 seconds. It repeats on the hillside in third person. `SECONDS_RUN=30` extends both legs. `HILL_ONLY=1` isolates the second. Pacing uses times between completed JavaScript render calls. Queue timings measure an asynchronous callback after submission, including browser scheduling. A slow completion can coexist with smooth frame intervals. For pixel-matched reruns use `MOVE=1 ONLY=hill-pasture,waterline node tools/fps.mjs 8 Ringworld.html`. Check changes between dry land and near water for frozen colour and graphics validation errors. In look-flight, the first trace column records wall time at render submission and the last records simulation seconds. Compare motion to the latter and report stalls from the former.

## Two kinds of evidence

**Unprompted outing.** With a willing first visitor, offer controls but no destination. Observe what they notice, expect, avoid and return to. Afterward ask what they thought would happen, what actually happened and how they would find their way back. Distinguish enjoying a long stop from being lost. A choice to stay is valid; do not grade the visitor on following our intended route. Without a visitor, label the result a developer walkthrough.

**Controlled return.** Save the build, position, lens, light, hour, motion, input and resolution. Keep the original failure, another instance from the same family and an unrelated control. Approach normally, hesitate or turn back, cross, inspect from behind, leave and return. Try interrupted actions and reloads. Test a newly chosen site outside the regular route too. Preserve a small failing trace rather than a pile of unlabeled screenshots.

## Start, move and regain control

**Startup and saves.** Keep Continue and New game available together for a returning traveller. Confirm replacement; Cancel must preserve the old journey. Reset mutable state in place, retain settings and never reload the world to start over. Run `node tools/start-over.mjs Ringworld.html` in a disposable browser profile. Check a real first launch as well as a warm reload.

Only first Explore and confirmed New game reroll dry footing across the ring. Continue, recovery and map jumps do not. Set `window.__quayStart` before load only for fixtures requiring the old quay, never for random-start checks.

**Input continuity.** Preserve saved swaps, held movement across flight changes and a keyboard-only reset. Use E to interact, Q to observe, R for the second conversation topic when available and C to dive or descend. Test the same actions on the standard pad. Keep prompts and help bound to the live layout.

**Exploration controls.** First person is the default. P / D-pad left and Settings change the view. F / D-pad right enters free flight; the map offers **Fly here**. The world stays alive. Leaving flight restores gravity at the traveller’s current position and heading, not the starting point. Only the menu pauses time. Press jump once in open air to glide without propulsion, again to fold. No dedicated wing key or timing window. Use ordinary movement: forward for distance, back to slow down, left/right to bank. Let the airframe manage tension. Never add lift for an unreachable destination. No global steering force or continuous wind track. Keep the viewing direction separate from the camera arm when looking up. Free flight moves the same upright body: first-person hands or third-person traveller. Hide the hands when using the field glass. Never use the camera boom tip as a landing position. Turning the view does not turn existing momentum; distinguish active counter-thrust from coasting. Check the eye, arm and obstructions with `tools/look-flight.mjs` in the disk build.

**Keep instruments believable.** Prefer a familiar movement or an observable response over a new binding or a readout. The field glass magnifies; lowering it changes nothing. Mark places on the map, never through the glass. Do not turn it into a grapple sight. Never show computed range, height or glide clearance in the glass. Check that a fast key release cannot trigger a nearby action, and that holding a bank then letting go does not reverse the turn.

**Merged builds.** Check flight, climbing, gliding, dialogue and resumed walking through the current bindings. The grapple review is historical, not a gate. Run all three view sweeps against the merged file; a single replay is not a substitute. Record the power mode alongside fixed-size timing and keep browser sweeps separate from timing runs.

## Structure, clearance and sight

**Scenery checks.** Keep structural contact independent of the visible distance cut. Use the planted wood skeleton, fracture section and built dimensions; leave flexible foliage open. Run `node tools/scenery-review.mjs Ringworld.html` for the wall caps, rock landings and planted stems. Check the actual interactions too: if a shelf blocks a record, aim at the open page rather than bypassing obstruction tests.

**Check what the old wall pass missed.** Run `node tools/solid-review.mjs Ringworld.html` for branches near rooms, village lights, the well roof and the open shaft. It samples rigid wood from 0.10 m up, not every twig or leaf, and checks furniture pairs and furniture against wall boxes. Try landing in the narrow slot between a rear shelf and the stove, and approaching a lookout through the open end of its rail. Follow the expanded wall checks with `node tools/free-roam.mjs captures/doors Ringworld.html --doors`. Test the approach from both jambs and cross sloped rails. The archive crossbar and the free end of the shelf require different landings.

**Wall and surface review.** Keep one outer face per joint. Reuse the actual foundation, opening, raked member and arch section for body and lens. Keep palette IDs and seeds constant across each face. Run the [wall and view sweeps](TECHNICAL_DESIGN.md#wall-and-view-sweeps), including both sides of every door, before signing off a building-kit change. Pair blocked wall approaches with successful door and stair travel. Diagnose fixed-eye mismatches separately from the connected flashes on a pan; a still return alone misses competing faces.

**Continuity in motion.** A traversable doorway or stair can still flicker or shake. Check the visible surfaces against the collision profile and measure the moving eye in both directions and both views. Run `tools/door-sight.mjs`, `tools/presence.mjs` and `tools/close-pass.mjs` on the rebuilt file.

Preserve mixed post/ledge escape and rounded lens tests. Include overlapping starts in `tools/wall-review.mjs`; resolve built-ins without losing the outer shell. Keep the zero contour in the cut-rock source grid and interpolate the conversion to metres for contact. Test two adjacent obstacles and a real gap, passing bodies beside trees, rock landings in shallow water and the live island floor, not the old shaft elevation.

The scenery review also samples tree bases against actual stone sections. Inspect both the trunk centre and the outer samples. A result of zero excludes neither unresolved branches nor unsampled overlaps. Compare [dry beds, watered banks and inland hollows](ART.md#pasture-across-distance). A dry feeder can support living shrubs without turning all the grass green. At `pasture-line` the downs below the nearest river level are dry, not a lake. Watch the crest and the intervals between colonies through a turn and return.

## Light and motion

Run `node tools/walk-review.mjs captures/walk Ringworld.html` for real approaches and tiny turns. Also repeat the short order; a longer run can hide a return failure:

```sh
ONLY=lane-0,lane-1,quay-stair,quay-stair,lane-1 node tools/walk-review.mjs captures/short Ringworld.html
```

Run `node tools/shadow-motion.mjs` across all three shadow ranges (frozen, moving sun and return). Repeat with `HOLD=12` across updates and `LIVE=1` for an inhabited view. Match shutter states. A beam passing a column is not a defect. Separate the 10789 endpoint handoff, 11006 polished facets and contact shadows. Preserve the live middle endpoint's texel phase through zoom and continuous travel. Check `tests/shadow-grid.test.ts` separately from moving sunlight. Trace competing faces before changing filters or offsets.

**Light and working crossings.** Compare the same sun, eye and hour before changing exposure. Check [two evenings](ART.md#two-evenings), `tools/light-study.mjs` and the return journey; one lit hall at midday cannot establish the night balance. At the mill use `node tools/crossing.mjs captures/crossing Ringworld.html` to test both banks, the saved position and an occupied skiff. The mill history mark is not the present position of a leaf.

## Ground, habitats and distance

Compare `court-lawn`, `court-verge`, `village-green-eye` and `fold-yard` against the unmanaged field beyond. Check a short planted edge, not a hole. Use `wood-stack` and `wood-end` for different lengths, bearing and grain across the cut. Approach `court-dais` from the landing and from below the first riser. A clean wall report alone does not prove an entrance works.

Compare `green-feet`, `green-walk` and `green-brow` at the same site and sun. Repeat with `straw-`. On the way down check grass against the horizon, then underfoot and across an actual track. Inspect the curing edge and the cropped foreground independently. A stronger distant contrast is not progress if it brings back dirty swaths.

In `tools/distance.mjs`, the 104, 252, 555 and 870 m overhead pairs keep soil, sward, angle and time fixed. The second image omits only the coarse grass draw. The crest signal is the percentage of the central 400 × 300 pixels changing by more than three levels in any RGB channel. It checks for a missing silhouette from above, not perceived depth or grass density. Inspect the actual oblique views at 1:1 as well. Check for repeating rows across and along the slope; inspect the 104 m residual autocorrelation in `surfaces.json`.

Use the [visual audit](VISUAL_AUDIT.md) as samples, not a limit. Read the [land pipeline](TECHNICAL_DESIGN.md#land-pipeline) and [savanna comparison](ART.md#dry-grass-table). Match CPU elevation, GPU relief, sediment bounds and nearby triangle roots. Derive wet margins from signed depth. Bake runoff offline; use the sediment survey for plants and stones. Use the clipped upper meadow, not a second masonry surface. Rebuild all three crown projections with `node tools/bake/crowns.ts` after branch or form changes; share their span with projected geometry.

At `straw-brow` look for an incised seasonal wash, broken shrub cover and fine grass surviving distance, not a tree stripe. Cross green and gold pastures in both directions, inside the grass and above it. Check at grazing angles and through the glass. Compare the same slope at walking height, from a low pass and in retreat. Cross the map join both ways: plants, texture, wave phase and movement should agree. Check a real abrupt bank as well as a gradual habitat transition. Compare `mill-stream` and `lake-glint` in motion and underwater. Depth should survive removing sediment colour.

Isolate cast shadows, slope light, relief and pigment on grass and sand. Keep coarse colour neutral in the four relief plates; no baked shadow. Run `node tools/bake/fabrics.ts` if the generator changes and commit all four plates. Rebake lowland grade changes. Run `node tools/distance.mjs captures/distance Ringworld.html` for both fine detail and broad stains. Reject lost detail even if open-downs contrast falls below 2.85. Check [material continuity](ART.md#material-continuity) by eye too.

## Water, air and physical sound

A released boat and a swimmer should experience the current. A stroke disturbs the water, not a decal attached to the boat. Look for air acting on cloth, plants and falling water, not trails in empty air. Check the bed, surface motion and reflections independently. Fix the sun, clock and eye, then change the source. Do not substitute a curtain or clipped glints for a missing reflection.

**Moving water.** Follow the four steps from the spring through the pool to the lip. Test a wet footfall above the valley, an unsteered exit into air and both the glide and the landing below with `tools/water-entry.mjs`. Compare a fixed sun and eye over the mill reach, the upper reservoir and the hanging pool with `node tools/water-motion.mjs Ringworld.html`. Check downstream drift, the response at the blades, shadow beside glints and the night falls. Keep the prevailing lift to a few centimetres. Inspect the lake at noon and against the sun for repeating fronts. Share the wind-wave solution between illumination and bank reflections. Verify that distant-only views skip refraction copies without dropping water or the far shore. Test idle and rowing separately. Inspect the actual sequence too: global brightness flicker is not travelling water. Keep the cut, swimming surface, fall and point of impact connected. Check the White Nail crossing without lift, both gallery launches and a downward sighting from the lip. A shaft must allow diving and folding. Walk both outer colonnades, across the east gallery and down the lodge stairs to the meadow without flight.

After a fresh bake check both approaches to the Sounding Vaults, the descending dry route, flooded return and inner air route. Establish a way back before any extension.

**Shore and sound checks.** Compare `quay-night`, `quay-day`, `reed-shelf` and `reed-spit` with the same eye and sun. An upstream bed is not necessarily exposed land. Cross the sediment draw split without changing material. Check the same step in isolation and with water audible in **Settings → Sound**. Keep the person's steps separate from residents, wildlife and swimming. A mute applies before sending a sound into the room. See [Audio](AUDIO.md#sound-controls).

Move away during a call, pass the source and return. Check whether a spatial event stays with its cause; do not add a continuous soundtrack to explain a still shore. Use `node tools/sound-water.mjs`, `node tools/listen.mjs captures/audio` and `node tools/score-check.mjs` as appropriate. Listen during a real journey. Levels cannot judge a melody.

## Court, streets and inhabited rooms

**Sky and ground.** Read [Sky islands](SKY_ISLANDS_DESIGN.md#playable-layout) before changing this skyline. The Court of the Keys stands on the east shoulder of High Downs Oculus. Walk both stairs from the landing meadow. The forecourt and keel form a single solid with one suspended core. Keep fieldBodies shared by rendering and contact. Inspect court-axis, west-scarp, field-west, field-south, field-night and field-under. Cross the old ramp site and check there is no opening or hidden collision. Check the separate Needlewater chamber from behind the waterfall. At village level show what each community does, not a second royal skyline. The House of the Eight in Crownbridge is the public link to the crown. Keep the shared seal, the four readable registers and their delivery times consistent without making a quest. Test both flight-map arrivals, the unpowered approach and the walk into each hall.

Inspect the supporting columns and climb the palace stairs in both directions. Compare the [street and bank studies](ART.md#banks-and-inhabited-streets) with the playable file. Identify landforms, settlements and livelihoods at a distance; inspect load paths, tools, wear and work at hand scale.

**Inhabited upper levels.** Keep the island archive separate from the changing public registers. Walk both ways from the gate to each garden in `tools/presence.mjs`. Test staff routes against the full building at the level of their feet, including the piers, not the valley below. Check work, sleep and reload in `tools/house-day.mjs`.

**Occupied rooms.** Every actual bed is usable, including cots, lofts and occupied berths. Match the household registry used to furnish the room; never treat a chest as a mattress. Wake the owner before yielding the place, keep it free while the traveller rests and release it on exit or reload. Test both local evening and morning. Do not add people to hide an empty street. Check the local hour, route, floor, sleeper and camera in that order. Run `node tools/overnight.mjs captures/beds Ringworld.html` for visible bodies, guest use, interruption and reload. Use the same clock ticks with or without a frame. A route count alone never establishes visibility.

**Street conversation.** Keep ambient exchanges in the world. No overhead words or markers. The traveller addresses one person at a time and can leave under ordinary movement. Test the other person's return to work as well as the start of the exchange.

## Cost of the journey

Time the actual disk build separately from browser sweeps. Record hardware, power mode, warm-up and resolution. Use `MOVE=1 node tools/fps.mjs 5` and matched moving routes in both orders, including lake and mill. Report first entry, long stays, slow frames and each miss at fixed 1920 × 1248 separately from adaptive play. The target is 40 fps in every scene, then 60. Submission or allocation counts are not timings; a median is not a guarantee. Keep the wet bank, bed, boat and glider on the route.
