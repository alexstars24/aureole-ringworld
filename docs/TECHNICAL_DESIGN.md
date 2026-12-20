# Technical design

A TypeScript application with Three.js WebGPU rendering, an offline terrain bake, custom movement and Web Audio synthesis. The desktop browser must expose WebGPU. Vite inlines the script, CSS, font and game data into one disk file. [Build instructions](../README.md#build) · [Observed results](DEVLOG.md)

## Ownership

- **Change an action:** edit the row in `src/game/controls.ts`. It supplies the default key, controller button and label. `folio.ts` owns menu navigation.
- **Change movement:** `src/game/player.ts` owns physics, substeps and travel events. Call `update` once per frame. `flight.ts` moves the same body under power; `follow.ts` resolves both camera views. Only one solver runs in a frame.
- **Change swimming:** `src/render/swimming.ts` gives the sleeves in `first-person.ts` and the body in `maren.ts` a common stroke. Drive it from travel through the water, including vertical motion. Check the body angle as well as the actual depth.
- **Change land riding:** `src/ring/bridle.ts` owns relay stands, six-foot gait, ground tests, steering and clear dismount. `src/render/pack-animal.ts` shares two sets of jointed geometry and dyes the coats and blankets locally. The same distance phase sets feet, hoofbeats and soft-ground prints.
- **Change water travel:** `src/ring/boatways.ts` owns hulls, courses, seats and rowing. `app.ts` supplies water, masonry, controls and the common follow step. The scene and the map read the same launch coordinates. The crew and their passenger use the same pilot. `boatwright.ts` makes the shared moulds. `wing.ts` fits lines to the moving panels; outdoor cloth uses the same wind as the water without giving all masonry a moving vertex path.
- **Change a local action:** `src/game/reach.ts` checks aim and obstructions. `src/ring/rooms.ts` locates the lamp; `src/render/wells.ts` drives the crank, line and bucket.
- **Change the country:** `tools/bake/landmarks.ts` shapes local drainage and route sections. `src/ring/habitats.ts` aligns those routes with cover, maps and names. Run `npm run bake`, `node tools/atlas-map.mjs`, then rebuild. [Reference studies](ART.md#banks-and-inhabited-streets) separate concept images from the disk views.
- **Change the grassland:** `savanna` in `src/ring/rain-shadow.ts` locates the standing hay independently of the sand exclusion. The atlas, canopy survey and tree forms read it directly. In `scene.ts` the same survey shares the forest texture's alpha with quarry rock on the other side of 15,500 m. Keep both clear of that split. Ground, flowers and blades must agree on which side is gold.
- **Change distance detail:** `src/render/terrain-cuts.ts` surveys relief and shores and chooses the shared land, shadow and water cuts. Let adjacent cuts settle on the same edge vertices before subdividing again. Don't hide a gap with an opaque skirt: the water and the light also need the correct edge. `land-grain.ts` filters the surface and de-tiles ground samples. `ground-cover.ts` deposits coarser material on the same surface. Run `node tools/bake/fabrics.ts` after edits to `windDeposit` or the relief plates. The absolute sand survey is not a repeating UV. `meadow-cells.ts` assigns stable plant addresses and bounds the grass dispatch. Plant on the actual triangles of the near terrain. `wildflowers.ts` shares the planted cells between detailed and simple stalks; `corollas.ts` paints six original flower heads. Use the moving eye for detail, the body for contact and the last print for the recovery of a crushed tuft. Keep the plant and the sample point stable as the viewer moves.
- **Change a Bellcap:** `bellcap.ts` gives the stem, gills and crown three charts of one profile. In `flora.ts` keep the crown's centre at the disc centre. In `visible.ts` the eye selects the finer cut, while the two light columns use the parent. Check both the open rim and the underside in the field glass.
- **Change a second surface:** `src/ring/formations.ts` locates the openings and pressure cycles; `tools/bake/basins.ts` cuts the beds. `src/ring/strata.ts` supplies the same signed, clipped triangles to masonry collision and `src/render/overhangs.ts`. `src/render/vault-light.ts` shades covered points, not the entire view. `src/ring/talus.ts` lays out individual blocks with shared contact volumes. `src/render/fracture.ts` produces nested faces and their parent positions for moving between rock resolutions. `src/ring/dunes.ts` defines the sand and sandstone used by the bake and the surface renderer. Keep navigation, water, planting and map in agreement across the lip. `src/ring/wind.ts` holds the periodic gust shared by the visual and audible wind.
- **Change the wood:** `src/ring/stands.ts` owns sites, trunk contacts, growth habits and silhouette ranking. `src/render/branching.ts` is the shared skeleton. Build the three cuts in `tree-model.ts` and shade them in `trees.ts`; `crowns.ts` projects two upright profiles and the plan on the same roots. After changing a form, skeleton or rind, regenerate the [prints](../ASSETS.md#living-wood--2026-12-16). Test a solitary tree from above as well as the edge of a stand.
- **Change the score:** `src/audio/score.ts` owns the listening clock, recent choices, pickups and connecting sections. `src/audio/valleys.ts` schedules the same seven eight-bar sections in play and offline. First choice after 32–97 active seconds, then 112–255 after the final bar, counting stillness at 39% speed. Avoid the last two selections. Night, waterside, upland and sustained glide bias a choice; the area at entry sets the arrangement, not its lifetime.
- **Change a neighbourhood:** `src/ring/errands.ts` plans paths once, `src/ring/households.ts` fits homes and shifts, `src/ring/townsfolk.ts` advances work and rest, `src/ring/conversation.ts` owns local topics and speech turns, `src/audio/voices.ts` synthesises calls, `src/render/residents.ts` draws the near cast, `src/render/street-fronts.ts` builds porches and arcades. Keep the table and stopping points in the same coordinates.
- **Change a map:** `src/game/atlas.ts` owns projection, picking and drawing. It reads the actual room list, lanes and masonry decks. `src/ring/atlas.ts` names locations for the map, field glass and travel captions. The mill span is defined in `src/ring/masonry.ts`. The deck, head clearance, body section, camera, drawing and plan all use `leafAngle`. When a lift is requested, close admission to the mill route and wait for occupants before turning either leaf. Persist the destination in `bridgeDown`; infer it from the old mill journal mark only when the field is absent.
- **Change a save:** `src/game/shelf.ts` owns the edition 3 record, surface arrivals, safe positions, settings and migration. The parked story sheets in `journey.ts` and `palimpsest.ts` are outside the active game.
- `src/ui/` contains settings, bindings, transient feedback and the stylesheet. The release embeds the stylesheet from `index.html` alongside the application.
- `src/ring/` describes the country and collision. `tools/bake/` compiles relief and sites to local `src/assets/world.bin` and `places.json`.
- `src/render/` builds the WebGPU scene, articulated traveller, towns, resident population and wildlife. `src/audio/` synthesises the score and environment. `masonry-kit.ts` assembles paged building meshes. `workshop.ts`, `weavings.ts` and `charter-front.ts` supply the merchandise, textiles and council entrance.

## Frame and movement

Read physical edges before deciding mode. An active menu pauses play. Otherwise advance the clock and moving bridge, collect nearby bodies, resolve exactly one travel mode, update the shared pose and camera, render, then update travel records and the soundscape. Manual screenshot cameras cannot stand in for travel checks. Keep held travel separate from one-shot buttons and menu input.

Use the eye direction independently of the camera arm. Solve from the final body pose; reset stair smoothing in a fall. Recheck fixed obstructions after moving contacts. Seal the static portion of the neighbour list before adding residents and animals; only the body queries both. The walking pose owns the foot-contact clock. Do not transfer boom displacement to the feet on leaving flight. Field glass, map and local prompts share the same location names.

## Geography and buildings

`src/ring/spillway.ts` locates the seven raised channels, their partitions and the brink above the dry gallery. Use the height of the traveller or listener to choose the layer. The bed survey in `field.ts` describes the lower surface only. Keep the channels in `scene.ts`, the masonry in `kingdom.ts` and the drop in `falls.ts` on that one section.

`src/ring/water.ts` separates downstream transport from surface displacement. The velocity follows changing channel centre and width, with a wind-driven layer that decays with depth. The occupied launch tests drift and drive together against its keel clearance; swimming effort is relative to the water. The hanging lake drains along its own outlet. Unoccupied launches remain moored. Three long gravity modes lift the mesh and hull, with 29 mm total amplitude before attenuation. Shorter waves only affect filtered normals. This is an analytic approximation, not a fluid solver.

`src/render/water-light.ts` shares the slopes, sky reflection and highlight response. The shadowed direct light supplies the sun once. Custom blending marks water in scene alpha. The half-resolution reflection field projects low-frequency wave normals through the existing reversed depth and colour buffers. Refine a crossing, reject other water and blend out at the screen edge. The full-resolution composite reapplies coverage. Off-screen buildings and individual trees are not traced. Seven valley survey probes estimate the colour and light of a missed bank. For shallow water near the eye, project a refracted ray into the opaque colour and float depth captured before water. Correct its crossing once, fade mismatches and fall back to undistorted transmission. This cannot recover hidden geometry. Keep the direct solar shoulder ahead of bloom. `tools/water-motion.mjs` measures the 99th percentile of the lake and switches the seven jets off and back on to check the reflection independently. The main water mesh also receives broad pressure pulses from local impacts; finer rings propagate around drifting centres. The sign of a splash selects upper or lower water, so the hanging pool gets its own fine response without duplicating footprints below. `poolSection()` owns level, bend and speed from the spring through the lake to the brink. Increasing longitudinal distance runs downstream; negative values reach the spring. Interpolate the bed for the sheet, walk and grove survey. Register the upper strata before surveying trees. A time integral spaces wave packets through narrows; it is not a volume balance. `fallPath()` gives the release time scale and horizontal throw; `cascadeAt()` shares wind drift and the impact centre with sound and the receiving lake.

The bed is part of the baked height field. `scene.ts` submits visible wet land tiles independently of the water surface frustum. The submerged pass and the bank share folded depth and sediment. Shade the bed below 82 cm first, then reject equal-depth land fragments. `pondweed.ts` seeds roots by wrapped 4 m cell, filters on depth and slope and reuses a bounded instance buffer. Shore distance suppresses fully submerged grass layers. `falls.ts` follows release time along parabolic arcs. `spillway.ts` owns the widths and throws used for the impact zone.

`src/ring/sky-islands.ts` owns the island poses, walkable sections and the court plan. The wing always trades height for speed. Forward travel tensions the wing at speed; braking, banking and diving relax it automatically. The residual breeze animates the environment, not the pilot. The west apron and graded paths belong to the island surface. The court origin is offset from the shaft; use `courtSite()` for the hearing floor. `palace.ts` builds its approaches, galleries and hearing hall; `kingdom.ts` adds the curtain walls and towers. The court uses the fixed phase-one pose in the normal masonry batches. Moving an island would also require moving these batches, seats and contact surfaces. Use `tools/distance.mjs` with `oculus,bed,city,port` for the skyline checks.

`src/ring/court-life.ts` places the rooms, records, work points and stairs relative to that floor. `src/render/court-wings.ts` fits the galleries and roof walks. `households.ts` routes the island staff through the open bays. Sample routes at the actual walking level, never the valley height. `townsfolk.ts` appends the four staff after the street roster and checks the old route hash before extending a pre-court clock. A load with incompatible paths must still fail validation.

`src/ring/dispatch.ts` defines the two pairs of public registers, the bell and the approach over the bridge walk. `regalia.ts` draws the seal and desks; `reach.ts` checks distance and sight. Derive each posted copy from elapsed play time, not the local sun or the time a building becomes visible. The bridge bell observes the return stamp and does not replay missed returns. No new save fields.

`vault.ts` returns each arch into the stone and reports the occupied spans. For a dome register annular sections, not solid cylinders. For stairs draw the treads separately but register a single run in `src/ring/masonry.ts`: support, underside, foot angle and lens clearance all use its grade. Check the landing on descent. Keep projecting door trim in `Room.trim` for the lens, separate from walls that stop the body.

`turf.ts` lays planted courses between the roof stops. Check the free hems of the street standards against the full eave, not the footprint. `masonry-kit.ts` measures each cut in metres. Keep the cross-grain in U, fibres in V and the mark of the cut in `meta2.x` for timber. On a wall this channel instead stores the width of a row of shuttered lights (zero for actual openings). `meta2.y` is a finish seed or a negative interior lamp index; do not mix those across a face. `house-skin.ts` filters against the projected footprint, independent of range. Queue the shared samples before selecting finishes. `surfaces.ts` decodes the plates and shares the moving finish between shutter and boat; `villages.ts` applies house lighting. See [asset sources](../ASSETS.md).

In `src/ring/const.ts`, s wraps over 24,000 m, z spans ±1,200 m and h increases towards the axis. The 4 m grid is 6,000 × 600 samples. The sky period is 24 minutes of active play, independent of rotation for gravity. Light enters at 35° through framed glass. Use shortest wrapped offsets even at the map cut.

Shape both banks in `tools/bake/banks.ts`. Keep the river, road and seats aligned with `src/ring/country.ts`. Compile relief and places together. The two large generated outputs are ignored; the survey JSON and illustrated atlas are tracked. Regenerate both after a geography change.

Keep lots clear of paths and gardens. Share doors, walls, supports and fittings between `rooms.ts`, the masonry registry and `src/render/household.ts`. Round contact at rectangular corners; test glancing entries. Suppress fine relief under floors on CPU and GPU, not only in the bake. The counter, visitors, wear and sound share `src/ring/workday.ts`. Check every skiff course for depth and pier clearance.

## Saves

`ringworld.two-shores.3` and `ringworld.settings.3` are separate local storage records. Keep the edition 3 journal fields intact even though story code is parked. Preserve lamp identifiers and bridge state. Save safe footing separately from a swim, fall or glide checkpoint. Powered flight leaves the recovery point alone. `stock` and `saddle` hold relay positions and an optional rider with view. Never store the saddle height as a safe walking checkpoint. `boats` stores launch positions and `delays` any crew time lost yielding; `passage` identifies the current seat and view. Resume the route at the saved world duration. Reject dry positions after a rebake. `wards` stores route indices and progress, posture and counter stocks. Validate every row and the matching street layout before taking any station. Short-lived tracks, waves and animal reactions are not save data. Only surface travel reaches a pin. The field glass stores an optional height; old and flat map pins remain two-dimensional. Trace a sight only on the interact edge while the glass is raised. Saved height disambiguates stacked surfaces; keep the optical view uncalibrated. `shutters` stores exceptions by opening position and local day/night phase. Restore before the first frame so a household's next change can reclaim its boards. Verify restart through page hide and reload with a temporary profile. Never overwrite the comparison build's data.

A confirmed restart replaces the contents of the live book, not the object captured by the map. Reuse terrain, meshes and route tables; restore the initial town snapshot, stock, boats, mechanisms, controls and traveller. A clock seek is not a simulation step.

## Rendering and performance

- `survey.worker.ts` computes the derived shore, canopy and terrain grids in parallel with construction. The worker is inlined for disk play. Only derived buffers change owners. If workers are unavailable, run the same `survey.ts` on the main thread. Village batches yield between pairs. The world is still constructed before entry, not streamed from the network.
- Update the distant shadow cameras and depth maps together by accumulated sun angle, with tighter limits at low elevations. Keep the close map live. A rejected resolution is not periodically retried at the same viewpoint.

The first gate is above 40 fps in every test view at a fixed 1920 × 1248. Target 60 fps in ordinary travel and 95% of frames within 33.3 ms during a 20-minute forest and city run on the M4 Air. This is a target, not a measured guarantee. Compare matching views and interleave builds. Never benchmark while the owner may be playing.

- `sunLit` in `src/ring/const.ts` mirrors the aperture in `skyWgsl.ts`. Use the world position of the receiver for the colour of direct light and its sky fill. For eye adaptation, `availableSky` projects a broader patch through the same opening. A high eye can see daylight below the local tangent; do not key exposure to the floor lamps or distant surfaces. The short forward scattering integral reuses near shadow depth. The long atmospheric integral uses the rim and the valley density profile. Neither is a second render of the world.
- `pendant` registers powered fixtures at the actual wick. `villages.ts` builds lamp layers for the streets, hearing floor, upper drum and mill. RG store lamp and outward window irradiance; BA store weighted source height and local floor. Apply height and facing at the receiver. This is a filtered field, not a shadow map per lamp.
- Draw the celestial sphere at reversed depth zero after opaque geometry, before glass. Cull middle-distance terrain casters against the middle light column, including slopes outside the eye frustum. Refresh the close shadow every frame. `shadows.ts` pairs adjacent depth comparisons in light space and only blends adjacent maps in the overlap. A change of lens or a map jump invalidates distant cuts. Test the light column through the ring, not the eye frustum. Keep the full terrain pass for the far map and for independent water checks.
- Measure performance only in the real requestAnimationFrame loop. Three.js renders a scene pass at most once per animation frame, so calling render() many times in one task measures only post-processing; waiting for the GPU after every frame measures latency and low GPU clocks instead.
- Land shadow casters share the exact position graph and the eye's edge cuts, with an opaque depth material. Let the eye evaluate the common deposit before its first use in any conditional branch. Check the generated shader: using a component first inside a branch can duplicate the entire graph.
- Ground photographs use sRGB array textures. Average the decoded values, including in mipmaps. Normal, density, height and other data stay linear. Do not decode the photographs a second time in the shader.
- Three.js WebGPU: shadow updates are per light (`light.shadow.autoUpdate/needsUpdate`); a shadow camera needs `updateProjectionMatrix()` after its bounds change; materials with a custom `positionNode` need `receivedShadowPositionNode`; inside a post pass the camera nodes refer to the pass's own camera.
- Latch one-shot controls on keydown, consume them once in the simulation, ignore OS repeats, and clear them on blur. A press and release can both happen between frames.
- On Apple GPUs, timestamp queries per pass overlap; attribute time by the gaps between consecutive pass ends.
- WGSL: derivatives and implicit-LOD sampling must sit in uniform control flow; `target`, `meta` and `fn` are reserved words (also as attribute names); use an own `sstep` because `smoothstep` with reversed edges is undefined on some backends.
- A page opened from disk cannot load neighbouring files; everything the build needs must be inlined.
- Ridged noise combined with slope-based erosion needs a smooth absolute value, or heights jump along ridge crests.
- Level-of-detail distance must be the identical expression on CPU and GPU, or neighbouring tiles disagree.
- Derive filter widths before wrapping. Every axis of a rotated field accumulates a whole number of repeats around the strip. Wrap corners before hashing, including those on the other side of a cell. For plants, hash integer addresses, not a signed dot product cast to unsigned. Use the local copy of the plant only for the vector to the eye.
- Pure metering overexposes daylight; cap exposure by whether the camera itself is sunlit.
- Stars must sit far below the daytime sky's radiance; night emissive averages near 0.05, or cities turn into glowing slabs.
- For laptop speakers keep less than about 60% of the energy below 150 Hz.
- The fanless laptop throttles within minutes of benchmarking; frame times drift by 2x. Judge cost by triangles per frame and by interleaved A/B, not by sequential runs.
- For distant scenery, cull the **curved** bounds of non-shadow-casting water against the actual camera, never against along-strip distance. The land overhead is kilometres away by road and can still be in the centre of a walking view. Check directly overhead as well as along the arch.
- Grids over the ring must divide the current circumference exactly; derive the count from `CIRC`.
- Per-instance work belongs in a compute pass (`instancedArray`), not in every vertex: grass did its ground rules in all 42 vertices of each tuft.
- Compile shaders behind the title (`renderer.compileAsync`), or the first frames freeze.
- Strip coordinates (s, h, z) are not metric off the ground: a metre of s is (R − h) / R metres in the world, and near the axis the frame turns within a few metres. Lay out anything three-dimensional around a point (the camera boom) in world space.
- Per-instance geometry needs `InstancedBufferGeometry`; a varying of max(|x|, |z|) is useless (take the absolute values per pixel).
- To find what causes a visual flaw, switch parts off one at a time and look; guessing from photographs cost hours (the canyon-floor grid was an 18 m noise repeat).

## Verification

Run `npm test` before committing. After gameplay changes rebuild the disk file. Use installed Chrome, isolated profiles and scratch output; run GPU checks sequentially. Check the relevant paths in actual motion as well as staged views. `score-check` and `listen` exercise source audio offline. Controller injection does not verify a physical pad.

```sh
node tools/filecheck.mjs captures/start  # start, walk, exit flight, glide, map and menu
node tools/controls-check.mjs captures/controls  # bindings, zoom, drag, pin, flight, landing and restored view
node tools/land-cover.mjs                 # area estimate and threshold sensitivity
node tools/bridle.mjs captures/riding      # approach, saddle, ascent, saves, reins and flight
node tools/wonders.mjs captures/wonders   # six returns, underground swim, collision and chime
node tools/presence.mjs captures/presence # stair access and eye motion, summit glide, both launch decks, field glass, both palace approaches, roof walks, seating, eight archive cases, four registers, shutters, boats, tracks, grazing and woodland
node tools/conversations.mjs captures/talk # visit, single speaker, choices, departure, pad and flight
node tools/house-day.mjs captures/day    # shuttle, stops, errands away from the eye, rest, return
node tools/crossing.mjs captures/crossing Ringworld.html # both approaches, reloads and passage beneath the span
node tools/door-sight.mjs captures/door  # threshold triangles and deck clearance under shop floors
node tools/close-pass.mjs captures/close # orbit by jambs, furniture, moving bodies
node tools/look-flight.mjs captures/look  # walking turns, sky views, clearances and free flight
node tools/poses.mjs captures/poses      # current traveller and support-plane clearance
node tools/routes.mjs captures/routes    # road centre every half metre and local approaches
node tools/light-study.mjs captures/lighting
node tools/distance.mjs captures/distance Ringworld.html # 12 retreats and returns; surface bands, sod / oak / wall / bark / cap, sand grid, plants, circuit joins, glint and paths
node tools/inspect-game.mjs captures/views views
node tools/living-world.mjs captures/life # local actions, offscreen movement, lamp save, indoor flight
node tools/free-roam.mjs captures/roam   # centred and glancing entries, markets, boats, vaults, jetty, field glass and saves
node tools/water-entry.mjs captures/water # flight, lake entry, depth hold and resurfacing in both views
node tools/pad-trip.mjs captures/pad     # idle spare controller, disconnect and mid-glide reload
node tools/score-check.mjs               # four thematic sections in eight regions
node tools/listen.mjs captures/audio     # stereo scenes, wall attenuation, mute, two complete arrangements
node tools/start-over.mjs Ringworld.html # first visit, Cancel, title and pause restart, saved settings
node tools/water-motion.mjs Ringworld.html # optional second argument: directory for 20 Hz sequences
node tools/water-visibility.mjs Ringworld.html
node tools/reel.mjs captures/reel --preview  # omit --preview to render 576 numbered frames
node tools/shots.mjs survey captures/world build=Ringworld.html meshes=check
ADAPT=1 node tools/fps.mjs 4 Ringworld.html
node tools/load.mjs Ringworld.html forest-floor-eye,bridge-street
node tools/endurance.mjs 1200             # real-time 20 minute thermal test
```

The door tests stage approaches; add continuous walks from street to upper room and back. Compare fixed views against [the art studies](ART.md#banks-and-inhabited-streets). `tools/validate-journey.mjs` targets the paused story. Earlier 30 km utilities may assume retired coordinates or models.
