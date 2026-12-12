# Ringworld

A single-player exploration adventure on a continuous 24 km × 2.4 km ring. Maren arrives centuries after the people she was meant to survey it with. The shores are still there. A town has become a lake.

## Play

Open **Ringworld.html** in a desktop browser with WebGPU enabled. The built file runs offline. It is generated locally, not checked into Git. Progress and controls are saved in the browser for that file. Keep the same browser profile and location to continue.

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

## Build and verify

```sh
npm ci
npm run bake                     # required on a clean checkout
node tools/atlas-map.mjs          # regenerate the illustrated survey if geography changed
npm run dev                       # optional, for development
npm test
npm run build                     # typecheck and write a single self-contained Ringworld.html
node tools/inspect-game.mjs captures/start start
node tools/inspect-game.mjs captures/views views
node tools/validate-journey.mjs captures/journey
node tools/pad-trip.mjs captures/pad     # continuous trip using a synthetic standard controller
node tools/score-check.mjs               # three offline audio renders
node tools/shots.mjs survey captures/world build=Ringworld.html meshes=check
ADAPT=1 node tools/fps.mjs 4 Ringworld.html
node tools/load.mjs Ringworld.html forest-floor-eye,bridge-street
node tools/endurance.mjs 1200             # real-time 20 minute thermal test
```

The browser checks use installed Google Chrome. Journey validation stages travel between distant places, then exercises local movement and interaction in the file. It does not measure how long a natural playthrough takes. Older V2 utilities can assume retired coordinates or models.

## Project map

- [Plan](docs/PLAN.md), [setting](docs/WORLD.md), [milestone log and known limitations](docs/NOTES.md), [asset credits](ASSETS.md).
- `src/app.ts` owns the real-time loop, camera and orchestration. `src/game/` owns motion, input, story, map, menus and local saves.
- `src/ring/` describes the country and collision. `tools/bake/` compiles relief and sites to local `src/assets/world.bin` and `places.json`.
- `src/render/` builds the WebGPU scene, articulated traveller, towns, resident population and wildlife. `src/audio/` synthesises the score and environment. `index.html` holds the interface.
