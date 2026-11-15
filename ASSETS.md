# Third-party assets

Every asset that was not made for this project. Licence checked on the asset's own page at download time.

| Asset | Files used | Source | Author | Licence | Downloaded | Notes |
|---|---|---|---|---|---|---|
| Grass Ground | colour, normal (GL) 1k | https://polyhaven.com/a/grass_ground | Poly Haven | CC0 | 2026-11-13 | re-encoded by `tools/bake/ground.ts` |
| Forest Leaves 02 | colour, normal (GL) 1k | https://polyhaven.com/a/forest_leaves_02 | Poly Haven | CC0 | 2026-11-13 | 〃 |
| Rock Face | colour, normal (GL) 1k | https://polyhaven.com/a/rock_face | Poly Haven | CC0 | 2026-11-13 | 〃 |
| Coast Sand 01 | colour, normal (GL) 1k | https://polyhaven.com/a/coast_sand_01 | Poly Haven | CC0 | 2026-11-13 | 〃 |
| Snow 02 | colour, normal (GL) 1k | https://polyhaven.com/a/snow_02 | Poly Haven | CC0 | 2026-11-13 | 〃 |
| Terrain Red 01 | colour, normal (GL) 1k | https://polyhaven.com/a/terrain_red_01 | Poly Haven | CC0 | 2026-11-13 | 〃 |
| Dry Ground 01 | colour, normal (GL) 1k | https://polyhaven.com/a/dry_ground_01 | Poly Haven | CC0 | 2026-11-13 | 〃 |
| Universal Base Characters (Standard) | `Superhero_Male_FullBody` with `Hair_SimpleParted` (and the female body, no longer used), re-encoded by `tools/bake/character.ts` into `src/assets/character/hero_m.glb` (`hero_f.glb`), clothes built in `src/render/hero.ts` | https://quaternius.itch.io/universal-base-characters | Quaternius | CC0 (License_Standard.txt in the pack) | 2026-11-14 | placeholder body for the player; may be replaced |
| Microsoft Rocketbox: Female_Adult_03 | `Export/Female_Adult_03_facial.fbx` and its `Textures/` (colour, normal, opacity), baked by `tools/bake/rocketbox.ts` into `src/assets/character/rb_f03.glb` (6 face shape keys; head texture smoothed, body skin matched to the head) | https://github.com/microsoft/Microsoft-Rocketbox | Microsoft (Rocketbox Studios) | MIT | 2026-11-15 | the female player; animated through `src/render/retarget.ts` |
| Universal Animation Library (Standard) | 18 clips (idle, walk, jog, sprint, jumps, swim, roll, sword idle, hits, talk, interact) in `src/assets/character/anims.glb` | https://quaternius.itch.io/universal-animation-library | Quaternius | CC0 (License.txt in the pack) | 2026-11-14 | baked with the next row |
| Universal Animation Library 2 (Standard) | 16 clips (climb-up, ninja jump, slide, sword combos, block, dash, knockback, harvest, consume, chest) in `src/assets/character/anims.glb` | https://quaternius.itch.io/universal-animation-library-2 | Quaternius | CC0 (License.txt in the pack) | 2026-11-14 | same skeleton as the library above |

Poly Haven publishes all of its assets under CC0 (https://polyhaven.com/license). Individual authors are credited on each asset page.
