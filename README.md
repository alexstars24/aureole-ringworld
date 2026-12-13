# Ringworld

A single-player exploration adventure on a continuous 24 km × 2.4 km ring. Maren arrives centuries after the people she was meant to survey it with. The shores are still there. A town has become a lake.

![In-game views: Bellhaven, Crownbridge, an orchard, the falls at Seven Wells, the first flight and a weaver’s hearth.](docs/concepts/inhabited-ring.jpg)

## Play

Open **Ringworld.html** in a desktop browser with WebGPU enabled. The built file runs offline. It is generated locally, not checked into Git. Progress and controls are saved in the browser for that file. Keep the same browser profile and location to continue.

The traveller and townspeople use the block-print style in both builds. If you started in **Ringworld-Blocks.html**, continue there to keep your save. `npm run build:blocks` updates it alongside the main file. The two files have separate journey and settings keys.

| Action | Keyboard / mouse | Xbox |
|---|---|---|
| Move / look | WASD / mouse | Left / right stick |
| Read, speak, use | E | X |
| Jump, surface, brake | Space | A |
| Open / fold the wing after borrowing it | V | Y |
| Dive, let go | C | B |
| Hold a steep slope | R | LB |
| Hurry / walk | Shift / Alt | RT / LT |
| Sight the far shore | Hold Q, aim, release | Hold RB, aim, release |
| Atlas / journal | M / J | View / right stick click |
| Bearings / pause | G / Tab | Left stick click / Menu |

Both valleys are open. Start at the bronze roll near the cradle. The wing post is uphill, on the way to the guesthouse. Sight the other shore or choose a bearing in the atlas. A route can be followed in either direction. Returning with the two surveys leaves the country open for further exploration.

Each settlement has two doors open to travellers. Look above the porch. Two pale pages on ochre mark a public hall; a diamond on green marks a household. In Bellhaven the bell keeper lives about thirty metres along the street from the guesthouse. Look for the open page at the back of the room. Reading it before or after hearing the harbor song gives the same journal entry.

Blue pennants mark roadside shelters. Read a board and continue in the same light, or choose **Rest until morning**. Related discoveries are paired in the journal in either order. Bring them back to the people who live nearby: a second conversation can change what a journey meant. The house chart and the journal use the same ink, even after the survey ends.

## Build and verify

```sh
npm ci
npm run bake                     # required on a clean checkout
node tools/atlas-map.mjs          # regenerate the illustrated survey if geography changed
npm run dev                       # optional, for development
npm test
npm run build                     # typecheck and write a single self-contained Ringworld.html
npm run build:blocks              # optional: keep the original study save slot
node tools/filecheck.mjs captures/start  # boot, interact, glide, atlas, journal and menu
node tools/poses.mjs captures/poses      # current traveller and support-plane clearance
node tools/routes.mjs captures/routes    # road centre every half metre and 27 local approaches
node tools/light-study.mjs captures/lighting
node tools/inspect-game.mjs captures/views views
node tools/validate-journey.mjs captures/journey
node tools/pad-trip.mjs captures/pad     # continuous trip using a synthetic standard controller
node tools/score-check.mjs               # three airs in eight regions
node tools/listen.mjs captures/audio     # six stereo scenes and Across the Water
node tools/water-visibility.mjs Ringworld.html
node tools/reel.mjs captures/reel --preview  # omit --preview to render 576 numbered frames
node tools/shots.mjs survey captures/world build=Ringworld.html meshes=check
ADAPT=1 node tools/fps.mjs 4 Ringworld.html
node tools/load.mjs Ringworld.html forest-floor-eye,bridge-street
node tools/endurance.mjs 1200             # real-time 20 minute thermal test
```

The browser checks use installed Google Chrome. Use `RINGWORLD_OUTPUT=captures/review.html npm run build` with an existing output directory to preview without replacing the player's file. Run `npm run build` for the normal disk release. Material photographs are already packed; the optional surface bake is documented in [asset credits](ASSETS.md). Journey validation stages travel between distant places, then exercises local movement and interaction in the file. It does not measure how long a natural playthrough takes. Older V2 utilities can assume retired coordinates or models.

## Project map

- [Plan](docs/PLAN.md), [setting](docs/WORLD.md), [milestone log and known limitations](docs/NOTES.md), [asset credits](ASSETS.md).
- `src/app.ts` owns the real-time loop, camera and orchestration. `src/game/` owns motion, input, story, map, menus and local saves.
- `src/ring/` describes the country and collision. `tools/bake/` compiles relief and sites to local `src/assets/world.bin` and `places.json`.
- `src/render/` builds the WebGPU scene, articulated traveller, towns, resident population and wildlife. `src/audio/` synthesises the score and environment. `index.html` holds the interface.
