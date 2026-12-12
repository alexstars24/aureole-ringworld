# Asset provenance

The current traveller, folding wing, landmarks, heraldry, field atlas and score are original procedural work. The Rocketbox bodies and motion files below belong to the retired two-traveller build and are not loaded by the current game. The terrain still uses the licensed surface photographs listed below. No model or audio download is required to play.

## Third-party assets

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
| Cliff Side | colour, normal (GL) 1k | https://polyhaven.com/a/cliff_side | Poly Haven (James Ray Cock, Dario Barresi, Jenelle van Heerden) | CC0 | 2026-11-16 | bedded sandstone on canyon walls; chosen over rock_06, rock_boulder_cracked, worn_rock_natural_01, marble_cliff_04 for its level strata |
| Microsoft Rocketbox: Female_Adult_01, Male_Adult_01 | `Export/*_facial.fbx` and `Textures/` (colour, normal, opacity) of each, baked by `tools/bake/rocketbox.ts` into `src/assets/character/rb_f01.glb` and `rb_m01.glb` (6 face shape keys; faces smoothed; clothes recoloured as a field explorer's) | https://github.com/microsoft/Microsoft-Rocketbox | Microsoft (Rocketbox Studios) | MIT (LICENSE.md in the repository) | 2026-11-15 | the two player characters; animated through `src/render/retarget.ts` |
| Mixamo animations | Breathing Idle, Standard Walk, Medium Run, Fast Run, Jump (Jumping In Place), Falling Idle, Falling To Landing, Hard Landing, Treading Water, Swimming, Climbing Up Wall, Flying (FBX without skin, 30 fps, locomotion in place; Medium Run and the in-place jump downloaded 2026-11-16 with ten other candidates that were measured and not used: Standard Run, Slow Run, Unarmed Run Forward, two other Running takes, Jog Forward, Standing Jump Running, Unarmed Jump Running, Running Jump; Running, Jogging and the Forward Running Jump of 2026-11-15 were replaced), baked by `tools/bake/mixamo.ts` into `src/assets/character/mx_anims.glb` | https://www.mixamo.com | Adobe | Mixamo terms: free, royalty-free use in games and other projects; the raw files may not be redistributed on their own | 2026-11-15 | the player's movement, motion capture; carried to the Rocketbox skeleton by `src/render/retarget.ts`; hips processed in rig space. Raw source files are not shipped |

Poly Haven publishes all of its assets under CC0 (https://polyhaven.com/license). Individual authors are credited on each asset page.

Retired character trials (provenance retained): Quaternius Universal Base Characters and Universal Animation Library 1/2 (CC0, downloaded 2026-11-14), and Rocketbox Female_Adult_03 (MIT, downloaded 2026-11-15). The old binaries, bake script and source links can be inspected at `1dfcd21`. The current field vest, neckerchief and pouch are project geometry/materials; no new external assets were acquired.
