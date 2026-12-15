# Ringworld

Explore the inside of a continuous 24 km × 2.4 km ring. The road overhead is the road underfoot, twelve kilometres farther along. Walk the towns, watch the herds, swim out to the boats or take a wing down from the high passes. No prologue, errands or unlocks.

## Play

Open **Ringworld.html** in a WebGPU-enabled desktop browser and select **Explore**. The single offline file is generated locally, not checked into Git. Continue in the same browser profile at the same file location. Existing saves and settings are retained. New saves also remember where you were looking. First person is the default; change it in **Settings → Camera view** or while playing.

| Action | Keyboard / mouse | Xbox |
|---|---|---|
| Move / look | WASD / mouse | Left / right stick |
| Sprint / walk or brake | Shift / Alt | RT / LT |
| Jump / vault / rise | Space | A |
| Open or fold the wing above a drop | Double-tap Space or press V | Double-tap A or press Y |
| Dive / release grip | C | B |
| Grip steep terrain | R | LB |
| Look closer / mark on release | Hold Q | Hold RB |
| Greet, use a lamp, loom or well, lower the mill crossing | E | X |
| Map / pause | M / Tab | View / Menu |
| Bearings and hints / hide display in flight | G | Left stick click |
| Switch view / third-person zoom | P / wheel or + and − | D-pad left / up and down |
| Enter or leave free flight here | F | D-pad right |

**Settings.** Select **Controls** to see the live keyboard bindings or Xbox layout. Select a keyboard action, then press a key to reassign it. Conflicting keys swap. Use the left and right arrows or D-pad to adjust values. **Bearings & hints** hides place names, the pin indicator and brief swimming and climbing reminders without turning off sound captions or the mill control.

**On foot.** Head towards a low wall or rail and jump to climb onto or vault it if there is a clear landing. At the waterline, face a low jetty and press forward and jump to pull up. Underwater, release the rise and dive controls to hold depth. Inside the settlements, walk straight through the open doorways. The 493 furnished rooms include cottages, raised homes, shops, stores, keeps, a mill, galleries and a council chamber. At Crownbridge, climb from the water landing to the west galleries or take the south return off the bridge street to the council chamber. Use flight to reach the balconies of the 55 watch chambers and two cistern rooms. Not every upper storey, shaft or ruin has an interior. The passing skiffs have rowers but cannot be boarded.

**Away from the road.** Follow the lower chalk strand out of Bellhaven, walk the bar at Thread Lake, cross the dry saddle between the Winnows, or pass between the two arms of the Split. In town, weavers lend their shuttles between passes. Look for awnings, the marked table above Crownbridge and the arcades beside the water offices. Households travel on local daylight even when you are elsewhere in the ring.

**From a height.** Step out and double-tap jump. The wing opens into your direction of travel. Look to steer, pitch down or hold dive to gain speed, and ease up or brake for a landing. Bank early at speed; folding the wing keeps your momentum. A wing only spends height. It cannot lift off from level ground. Hold the field glass to check the surface distance to a point and release to mark it on the map. The map retains up to 20 recent sightings.

**Reading the map.** Drag or use WASD / the left stick. Zoom with the wheel, + and − or RB and LB. At street scale a pale notch shows the entrance. The lines on the hills are 12 metres apart in elevation. The map is a plan view: where streets overlap it does not separate levels. Press Q / X to pin the cursor or F / Y to fly there. **Show pin** brings a distant mark back into view. The bearing follows the camera during flight; passing overhead does not clear the mark. Land, climb or swim within five metres to reach it.

**In town.** Face a passer-by to greet them. At the well, draw water and watch the crank and bucket. Inside, the little caged oil lamp stands on the back shelf or writing desk. Its light can be snuffed and relit; the house remembers even after a reload. Use E / X for all of these while standing on the ground. Turning off hints hides the local prompts.

**Free flight.** You fly, not a detached eye. P / D-pad left switches between hands and the full traveller even in the air. Move level, using jump and dive to rise and descend. Sprint goes fast; walk gives fine control. Let go to coast briefly, or press the opposite direction to brake. Time, people, boats and herds keep moving. In the detailed map choose **Fly here** to jump above the cursor. On **Whole ring**, click inside either strip to open the detailed map at that point. In flight, selecting a town takes you above it. Leave flight to continue at the current location, facing the same way. Gravity resumes immediately: glide, fall, land or swim. A solid obstruction can move the traveller just clear of the obstacle. The pause menu offers **Return to safe ground** separately.

**Across the water.** Beyond the river and reservoir opposite Crownbridge, the woodland gives way to red cliffs and bands of wind-shaped sand. On the map, look for the ochre basin beyond the wet fringe.

## Build and verify

```sh
npm ci
npm run bake                     # required on a clean checkout
node tools/atlas-map.mjs          # regenerate the illustrated survey if geography changed
npm run dev                       # optional, for development
npm test
npm run build                     # typecheck and write a single self-contained Ringworld.html
node tools/filecheck.mjs captures/start  # start, walk, exit flight, glide, map and menu
node tools/controls-check.mjs captures/controls  # bindings, zoom, drag, pin, flight, landing and restored view
node tools/house-day.mjs captures/day    # shuttle, stops, errands away from the eye, rest, return
node tools/door-sight.mjs captures/door  # actual triangles at the open thresholds
node tools/close-pass.mjs captures/close # orbit by jambs, furniture, moving bodies
node tools/look-flight.mjs captures/look  # walking turns, sky views, clearances and free flight
node tools/poses.mjs captures/poses      # current traveller and support-plane clearance
node tools/routes.mjs captures/routes    # road centre every half metre and 27 local approaches
node tools/light-study.mjs captures/lighting
node tools/inspect-game.mjs captures/views views
node tools/living-world.mjs captures/life # local actions, offscreen movement, lamp save, indoor flight
node tools/free-roam.mjs captures/roam   # centred and glancing entries, markets, boats, vaults, jetty, field glass and saves
node tools/water-entry.mjs captures/water # flight, lake entry, depth hold and resurfacing in both views
node tools/pad-trip.mjs captures/pad     # idle spare controller, disconnect and mid-glide reload
node tools/score-check.mjs               # three airs in eight regions
node tools/listen.mjs captures/audio     # six stereo scenes and Across the Water
node tools/water-visibility.mjs Ringworld.html
node tools/reel.mjs captures/reel --preview  # omit --preview to render 576 numbered frames
node tools/shots.mjs survey captures/world build=Ringworld.html meshes=check
ADAPT=1 node tools/fps.mjs 4 Ringworld.html
node tools/load.mjs Ringworld.html forest-floor-eye,bridge-street
node tools/endurance.mjs 1200             # real-time 20 minute thermal test
```

The browser checks use installed Google Chrome. Use `RINGWORLD_OUTPUT=captures/review.html npm run build` with an existing output directory to preview without replacing the player's file. Run `npm run build` for the normal disk release. Material photographs are already packed; the optional surface bake is documented in [asset credits](ASSETS.md). The doorway check stages each approach before moving through it both ways, samples ground under the floors and checks fittings against walls. Four additional round trips test entire stair and gallery routes, staging only the start of each itinerary. It is not a continuous walk around the ring. `tools/validate-journey.mjs` targets the paused narrative build; older V2 utilities can also assume retired coordinates or models.

## Project map

- [Plan](docs/PLAN.md), [setting](docs/TWO-VALLEYS.md), [glossary and archived studies](docs/WORLD.md), [milestone log and known limitations](docs/NOTES.md), [asset credits](ASSETS.md).
- `src/app.ts` runs one frame: read input, advance movement, render, update location and sound. The title and staged shots use a separate fixed view.
- **Change an action:** edit the row in `src/game/controls.ts`. It supplies the default key, controller button and label. `folio.ts` owns menu navigation.
- **Change movement:** `src/game/player.ts` owns physics, substeps and travel events. Call `update` once per frame. `flight.ts` moves the same body under power; `follow.ts` resolves both camera views. Only one solver runs in a frame.
- **Change a local action:** `src/game/reach.ts` checks aim and obstructions. `src/ring/rooms.ts` locates the lamp; `src/render/wells.ts` drives the crank, line and bucket.
- **Change the country:** `tools/bake/landmarks.ts` shapes local drainage and route sections. Run `npm run bake`, `node tools/atlas-map.mjs`, then rebuild. [Reference studies](docs/ENVIRONMENT-STUDIES.md) separate concept images from the disk views.
- **Change a neighbourhood:** `src/ring/errands.ts` plans paths once, `src/render/residents.ts` advances work and rest, `src/render/street-fronts.ts` builds porches and arcades. Keep the table and stopping points in the same coordinates.
- **Change a map:** `src/game/atlas.ts` owns projection, picking and drawing. It reads the actual room list, lanes and masonry decks. `src/ring/atlas.ts` names locations for the map, field glass and travel captions. The mill span is defined in `src/ring/masonry.ts`.
- **Change a save:** `src/game/shelf.ts` owns the edition 3 record, surface arrivals, safe positions, settings and migration. The parked story sheets in `journey.ts` and `palimpsest.ts` are outside the active game.
- `src/ui/` contains settings, bindings, transient feedback and the stylesheet. The release embeds the stylesheet from `index.html` alongside the application.
- `src/ring/` describes the country and collision. `tools/bake/` compiles relief and sites to local `src/assets/world.bin` and `places.json`.
- `src/render/` builds the WebGPU scene, articulated traveller, towns, resident population and wildlife. `src/audio/` synthesises the score and environment. `masonry-kit.ts` assembles paged building meshes. `workshop.ts`, `weavings.ts` and `charter-front.ts` supply the merchandise, textiles and council entrance.
