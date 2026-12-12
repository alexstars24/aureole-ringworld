# Ringworld

**Design for review:** [Ringworld · Game concept](docs/PLAN.md). The proposed single-player adventure takes place on a smaller engineered ring inspired by Larry Niven's *Ringworld*. The instructions below are for the earlier playable experiment.

## Existing browser build

A small ring world, 30 km around, orbiting the black hole Erebus. You play a character who walks, swims, climbs and flies across it. (In development: the whole ring, eight regions with towns, a playable traveller, places and embers in Red Canyon. See `docs/V2_PLAN.md` and the log in `docs/NOTES.md`.)

## To play

Double-click **`Ringworld.html`**. It is the whole game in one file and needs a browser with WebGPU (current Chrome, Edge or Safari). It is produced by `npm run build` and is not stored in git.

Hold **Alt / Option** while moving to walk, use **WASD** to run, **Shift** to sprint, **V** for upright flight and **H** to switch traveller. While swimming, hold **C** to dive, release to hold depth, and hold **Space** to rise. After landing on water with C, release and press it again to dive. **V** takes off from the surface. Double Space and digit shortcuts are development survey aids.

In six towns look near the green for a real open doorway and a hanging ochre cloth. Walk straight in. The place readout identifies the room; it also names surveyed terrain near the river and at selected lake and ridge locations. See the [field atlas](docs/concepts/field-atlas.jpg). The monumental district has no selected design or playable site; older studies are archived in the setting notes.

Everything else in this folder is source code, tools or documentation.

## Folder

| Path | What it is |
|---|---|
| `Ringworld.html` | The game, built from `src/` by `npm run build`. |
| `src/` | Source: `ring/` (world constants, regions, noise, loading the baked world, village layout), `render/` (Three.js WebGPU scene, shadows, sky and air shaders, trees, rocks, villages, villagers), `app.ts` (entry, camera, readout) |
| `src/assets/world.bin` | The baked world (built by `npm run bake`, not in git) |
| `index.html` | Source page: the skeleton the build fills with code. Opening it directly shows nothing; it works only through `npm run dev`. |
| `tests/` | Automatic checks (the world must not change by accident) |
| `tools/` | `bake/world.ts` builds the world, `bake/ground.ts` the ground textures; `shots.mjs`, `fps.mjs`, `load.mjs`, `ab.mjs`, `still.mjs`, `cost.mjs`, `filecheck.mjs` drive Chrome on the real GPU |
| `docs/PLAN.md` | Current game concept, awaiting review |
| `docs/V2_PLAN.md` | The plan for the earlier playable experiment |
| `docs/WORLD.md` | Worldbuilding studies, followed by the older V2 setting |
| `docs/DIRECTIONS.md` | Review of the earlier build and archived design pitches |
| `docs/NOTES.md` | Milestone log: what was done, measured frame times, what is still weak |
| `AGENTS.md` | Rules for the AI agents that work on the project (Claude and Astra); `CLAUDE.md` only points to it |
| `captures/` | Screenshots from the tools, scratch: deleted once a pass is committed (not in git) |

## For development

```bash
npm install
npm run bake         # build the world (about 2 minutes, needed once)
npm run dev          # http://localhost:5173 with live reload
npm test             # automatic checks
npm run build        # writes Ringworld.html
node tools/shots.mjs a6           # the standard views -> captures/a6/montage.jpg
node tools/fps.mjs                # frame rate per view in the real game loop
node tools/cost.mjs               # what each scene part costs
node tools/load.mjs Ringworld.html  # triangles and draw calls per frame, by part (heat cannot skew it)
node tools/ab.mjs old.html new.html # two builds taking turns, so throttling hits both alike
node tools/footing.mjs Ringworld.html # both travellers: measure skinned soles on actual flat ground, cross-slope, uphill and downhill
node tools/travellers.mjs /tmp/traveller-poses Ringworld.html --cycles  # both bodies, matched poses and motion strips; staged clear of the ground
node tools/ab.mjs old.html Ringworld.html traveller-saltgate 3 2 --fresh  # alternate single-browser runs when two WebGPU worlds cannot coexist
node tools/still.mjs a.html b.html  # how much the picture changes with the camera still (shimmer); HEAT=dir writes heat maps
```

The tools need the dev server running and use the installed Google Chrome, which gets the real GPU even headless.

**Whole-ring checks:** `npm run bake` regenerates the tracked survey as well as local terrain and places; `node tools/atlas-map.mjs` draws the four sheets from that same run. After `npm run build`, `node tools/rooms.mjs [scratch-dir]` walks into and out of all six public rooms in the disk build and tests landing on each bench. It also reports herd grounds by region. `node tools/water-entry.mjs` tests descending into a deep lake in normal flight, the swimming readout, diving with the orbit camera, holding depth, resurfacing and taking off again with both travellers.

**Water and scenery checks:** `node tools/water-visibility.mjs` checks that the actual selected water geometry covers independently projected wet samples, including on the opposite side. `node tools/shots.mjs review /tmp/ring-views build=Ringworld.html meshes=check only=sounding-room-eye,needlewater-bed,wending-to-lakes,forest-floor-eye` takes fixed disk-build views and checks that generated stones have volume. `node tools/sound-water.mjs` uses the dev server to render the same airborne call above and below water offline. None of these replaces a timed gameplay comparison.
