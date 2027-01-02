# Asset provenance

## Maren · 2027-01-01

The playable surveyor in `src/assets/character/maren.bin` uses fitted head and hand geometry from the CC0 MakeHuman HM08 base and MPFB morph targets (September 2020 Data Collection AB, Joel Palmius and Jonas Hauquier). The proportions, clothing, compass, pouch, groom, skinning, blink and motion integration were made for this project. The selected Image 2.6 Sunburst front and revised profile studies supply skin detail. The eye uses pigment sampled below the reflection in the selected frontal iris. The corneal curvature and reflections are procedural. The ear has its own chart from the side study. The front, sides and rear guide the swept sections. The rear study supplies colour for the ponytail and nape. The raised sections, tapered locks and fine fibres are original geometry. The costume study supplies clothing detail. The scarf weave, strand grain and hand markings are procedural. The groom stores strand directions and exposure. Vertex colours use occlusion sampled from 72 directions around the head and scarf. The studies depict a fictional adult. No external portrait, stock character motion or third-party game art is required. The game loads a compressed GLB with one embedded JPEG atlas. [Appearance brief](docs/ART.md#maren) and [technical notes](docs/TECHNICAL_DESIGN.md#ownership).

## Tree reference and field derivative · 2026-12-15

[Tree Small 02](https://polyhaven.com/a/tree_small_02) by Rico Cilliers, Poly Haven ([CC0](https://polyhaven.com/license)). The [bottom right comparison](docs/concepts/leaf-structure.jpg) uses the lower cut from the 1K Blender package with a temporary game material. For the subsequent field release, [trace.py](art/plants/trace.py) extracted 56 branching paths from its wood into [fork.json](art/plants/fork.json). These paths inform the Bower geometry, timber contacts and distant crown projection. The original triangles, Blender file and textures are not distributed.

## Court and surfaces · 2026-12-15

Original segmented conductor, pillar geometry, leaf profiles and [game captures](docs/concepts/court-and-surfaces.jpg). The offline file embeds the simplifier from [meshoptimizer](https://github.com/zeux/meshoptimizer), MIT, copyright 2016–2026 Arseny Kapoulkine. Its license ships in the HTML. No third-party tree mesh is added.

## Herbarium · 2026-12-15

Procedural geometry (Bower uses the measured paths above), foliage drawings, bark colour and normal in [art/plants](art/plants/). The [review plate](docs/concepts/herbarium.jpg) pairs crops of existing [grass scale](docs/concepts/grass-scale-studies.jpg), [savanna](docs/concepts/savanna-studies.jpg) and [wild country](docs/concepts/wilds.jpg) studies with renders of the exported GLB. The studies are visual references, not texture inputs or photographs. No third-party plant texture.

For [field use](docs/concepts/plant-habitats.jpg), the same Blender construction exports the indexed meshes, spray displacements and structural joints in `src/assets/surfaces/plants.bin`. The drawn leaf sheet supplies eight game layers in `sprays.png`. Five growth profiles in `branching.png` are now projected from the exported middle meshes. The game keeps its own rind material; the workshop bark and GLB are not packaged. See [promotion](art/README.md#promote-to-the-game).

## Grass scale · 2026-12-15

[Six landscape frames](docs/concepts/grass-scale-studies.jpg) in two original text-only Sunburst triptychs, not photographs or runtime assets. [Matched captures](docs/concepts/grass-scale-game.jpg) are from the game.

The current traveller, folding wing, landmarks, heraldry, field atlas and compositions are original. The instrument samples are licensed separately below. The Rocketbox bodies and motion files below belong to the retired two-traveller build and are not loaded by the current game. The terrain, architecture and clothing use the licensed surface photographs listed below. The resident faces use original geometry and vertex colour. Maren has her own texture atlas. No model or audio download is required to play.

## Seasonal pasture · 2026-12-15

Two original text-only Sunburst studies are combined in `docs/concepts/pasture-briefs.jpg`. The crossing and approach sheets are captures of the game itself. [Briefs and production references](docs/ART.md#pasture-across-distance). None of these images is a runtime asset. The updated crown projections come from the original branch generator.

## Spring to crown · 2026-12-15

Five original, text-only Sunburst studies: [source, outlet, crown, inlet and four landscapes](docs/ART.md#spring-to-crown). The JPEGs in `docs/concepts/` are design references. None is shipped as geometry, scenery, material or a backdrop. The island groves reuse the existing original tree profiles and branch prints.

## Caps and turf · 2026-12-16

`node tools/bake/finishes.ts` also draws the cap skin, a fan of gills with the stem on the same plate, and the growing face of the planted roof. These three original, tracked plates in `src/assets/surfaces/` store value and two directions of relief. The folds, torn veil, projecting turf, turf stops and window gardens are built in the game.

## Living wood · 2026-12-16

`rind.jpg` is an original bark relief with branch collars and scales. After running `node tools/bake/finishes.ts`, run `node tools/bake/crowns.ts` to project the same bark and the game's branching plans into `branching.png`. The three 256 px projections of each habit encode pigment, surface direction and coverage. They contain no fixed sunlight. Both files are tracked. Smaller sprays and leaves are drawn at startup.

## Wood, stone and glass · 2026-12-16

`node tools/bake/finishes.ts` draws the bark and five original architectural 768 px plates in `src/assets/surfaces/`. The oak, overlapping slate and bound reed plates are dye-neutral with two slope channels. `rainwash.jpg` stores broad value, runoff and lichen masks. `west_light.jpg` holds the twelve coloured sectors of the council windows. The game builds the raised surrounds separately. These are tracked; regenerating the photographic scans below does not regenerate these plates.

## Ground at several scales · 2026-12-16

`node tools/bake/fabrics.ts` draws five original 512 px seamless plates in `src/assets/ground/` for wind-laid sand, drifted snow, grass clumps, broken stone and short grass blades. Red and green store surface slope and blue stores a variation around neutral. The same command writes `wind_survey.png` from the game's sand, loose grain and exposed sandstone fields. Regenerate the survey if those fields change. All six outputs are tracked. The [leaf and sward comparison](docs/concepts/leaf-and-sward.jpg) uses captures from the game. The curved leaf mesh, tissue shading and short grass relief are original procedural work.

## Ground and threshold studies · 2026-12-16

Four original Sunburst studies, generated from text only. See the [prompts and comparisons](docs/ART.md#cut-rock-moving-sand-and-the-uphill-street). The reduced sheet `docs/concepts/ground-studies.jpg` stays outside the build. The limestone uses the already credited cliff, rock and pasture scans at new projections and scales.

## Banks and street sections · 2026-12-15

Six new text-only Sunburst studies of the shore, floodplain, mineral pans, awnings, weaving yard and water court. The reduced contact sheet `docs/concepts/bank-studies.jpg` is design reference only. See [briefs and decisions](docs/ART.md#banks-and-inhabited-streets) for the prompts and corresponding staged views. No source image was uploaded. The shipping file uses the existing material library, original geometry and synthesis; none of these six photographs or their pixels is used as a game texture.

## Environment and sound · 2026-12-13

Three original Sunburst concept images informed the massing and landscape: terraced harbor and boat vaults, inhabited arches with two flanking water courts, and a monastery above a curtain of falls. They were visual references only. No generated picture, traced mesh or background plate is in the game. The geometry, plant cutouts, room fittings and water effects are built locally. `docs/concepts/inhabited-ring.jpg` combines six frames of the offline game, including one from `tools/filecheck.mjs` with the controls visible. The other five use staged views from `tools/vantages.mjs`.

Bell partials, hearth sounds, footfalls and layered ambience use original Web Audio synthesis.

## Instrument samples · 2026-12-15

The temporary [Bellhaven MIDI](src/assets/score/bellhaven.mid) was supplied by the project owner for this game; no separate sample licence applies to the composition. The four earlier original studies remain outside the live programme. The checked-in [note bank](src/assets/score/airs.bin) contains 59 mono notes. No external audio, MuseScore installation or network connection is required to play. [Credits and licences](src/assets/score/LICENSE.md) travel in the standalone HTML as `score-license`.

- 52 original Ogg Vorbis streams from MuseScore 4’s MS Basic.sf3: orchestral harp, soft cello, violin, concert flute, accordion, guitar, celesta and bass. Original tuning and loop points. See the MS Basic / MuseScore General / FluidR3 MIT notice above.
- Seven [Waltons Irish ThinWhistle in D](https://freesound.org/people/cernoel/packs/22189/) notes by cernoel, CC0 1.0. The sources are Freesound’s low-quality Ogg previews, not the uploaded WAVs. The builder trims the first sustained take, adjusts levels, encodes mono Opus and records corrected loop points and tuning. These are not low-whistle recordings.

To recreate the bank use `python3 tools/airs.py "/path/to/MS Basic.sf3" /path/to/whistle-notes` with the adjacent MS Basic notice, FFmpeg and the seven Ogg files named by numeric ID from the script (source pattern `https://cdn.freesound.org/previews/394/{id}_6676530-lq.ogg`). Verify both sample rates with `node tools/score-check.mjs`.


## Block-print cast · 2026-12-13

The block traveller's colour charts, clothes, knot, comb, eyes and satchel were drawn for this project in `src/render/block-traveller.ts`. The nine resident profiles in `src/render/block-residents.ts` use the local dyes and work animations. The game retains the residents and original folding wing. Maren replaces the block traveller. No reference screenshot or third-party game art is distributed.

## Masonry and tailoring · 2026-12-12

The following 1k JPEG inputs are from [Poly Haven](https://polyhaven.com/license), CC0. The checked-in derivatives in `src/assets/surfaces/` are all that a fresh build needs.

| Source | Credit | Use |
|---|---|---|
| [White Sandstone Blocks 02](https://polyhaven.com/a/white_sandstone_blocks_02) | Rob Tuytel | Ashlar |
| [Castle Wall Slates](https://polyhaven.com/a/castle_wall_slates) | Rob Tuytel | Rough masonry |
| [Cobblestone Floor 03](https://polyhaven.com/a/cobblestone_floor_03) | Rob Tuytel | Paving |
| [Rough Wood](https://polyhaven.com/a/rough_wood) | Rob Tuytel | Beams and planks |
| [Roof Tiles](https://polyhaven.com/a/roof_tiles) | Poly Haven | Roof courses |
| [Brick Wall 02](https://polyhaven.com/a/brick_wall_02) | Poly Haven | Fired brick |
| [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) | colormass, Rico Cilliers | Woven cloth |
| [Brown Leather](https://polyhaven.com/a/brown_leather) | Rob Tuytel | Leather grain |
| [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass, Rico Cilliers | Linen |

To reprocess, name the colour inputs `<slug>_diff.jpg` (use albedo for leather) and the first six OpenGL normal inputs `<slug>_nor.jpg`, using the slug at the end of each source link. Run `node tools/bake/surfaces.mjs input-directory`. Each 768 px architectural image stores tangent normal XY and normalized value in RGB. The 512 px `tailoring.jpg` stores wool, leather and linen values separately. Surface colour is supplied by the game.

## Third-party assets

Earlier terrain and character inputs. The two character entries at the end of the table are historical.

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

Retired character trials (provenance retained): Quaternius Universal Base Characters and Universal Animation Library 1/2 (CC0, downloaded 2026-11-14), and Rocketbox Female_Adult_03 (MIT, downloaded 2026-11-15). The old binaries, bake script and source links can be inspected at `1dfcd21`.
