# Development log

Read [the changelog](../CHANGELOG.md) for short changes and [the roadmap](ROADMAP.md) for priorities. Entries below record decisions, experiments, evidence and limits at the time. Old counts are snapshots.

## 2026-12-17 · One branch for both collaborators · Astra

- Both older tips were ancestors of `ab3dd5a`: the old default was 51 commits behind and the atlas branch 47 behind. No open pull requests. Fast-forwarded the default and renamed it to `main` on GitHub without rewriting history. Local tracking, the Pages environment and publication trigger now target `main`.
- No changes to the game, hosted path or save keys. Keep the old development refs until the first publication from `main` is verified.

## 2026-12-16 · Browser release · Astra

- Enabled Pages in workflow mode and allowed `codex/ringworld-directions` in the deployment environment. Build from the lockfile, bake missing geography, run tests and write only the standalone game into the site directory. Only the deployment job can publish.
- All 173 tests passed locally. The staged index and the offline release matched byte for byte (14,877,022 bytes). [First deployment](https://github.com/alexstars24/aureole-ringworld/actions/runs/49983402301) passed. The public HTTPS response returned 200. Only the compressed world stream differed from disk; all 18,000,734 inflated bytes matched. Added the live address to the repository homepage field.
- Fresh headless Chrome profile on the public URL: Explore, walk from z = -470.7 to -492.32, open and close the map, reload and Continue. Same position, no page errors. No mobile or other browser coverage. Browser storage is separate from the offline release.

## 2026-12-16 · Two pastures above Highfold · Astra

- Keep the low bank green and let one broad front of standing hay follow the shoulder toward the sand. The same survey places open-grown trees, limits flowers and colours both the ground and the individual shoots. The field atlas reads it too. No change to heights, water courses or saved state.
- Reducing contrast everywhere also erased the grass texture from overhead. Instead, reduce root shadows when leaves overlap, keep the short windrows and let young shoots stay olive. At open-downs, the standard deviation of the foreground luminance difference between 7 and 45 px blurs dropped from 4.30 to 2.51 (1060 × 648, crop 218,468,596,164). The new independent 1152 × 704 guard in distance measured 2.33 against a 3.5 ceiling. Green and gold both cleared the same fine and middle detail floors at seven settings each. Their 104 m repetition peaks were 0.017 and 0.016.
- Share the full-resolution linear atmosphere with bloom instead of integrating it again. This trades an additional half-float colour target for less shading. Short air paths well away from rim shadow use fewer intervals. Skip indoor light calculations outside, fully buried soil, inactive vertex detail, distant chop and out-of-range bank reflection. A wave temporary inside the face split was still duplicated in the generated shader; choosing only a scalar there left one wake loop instead of three.
- Real animation loop, 1920 × 1248 fixed, previous disk release versus this one. Fresh Chrome per build and round, AB / BA / AB. In each process: bridge-roofs, waterline, open-downs; 1.8 s settle and 2.3 s timed per view. Median ms/frame: 47.22 → 45.12, 51.14 → 46.05, 41.09 → 40.54 respectively. No reliable plains gain. The two busy views improved but remain above the 33 ms target. No sustained travel benchmark or cross-device claim.
- Built in place and ran all 173 unit tests. Disk checks: distance, water visibility (7,667 projected samples, zero missing in eight views), water entry in both perspectives, house-day (216 people restored exactly), filecheck (no warnings or errors). Held forward and reverse in flight across the two pastures and the strip join, opened the map and returned. The flight check used a byte-identical copy; enter flight with F before staging the pilot, since placing the body alone does not switch the camera. The earlier look-flight check preceded the last grass shading pass.

## 2026-12-16 · Thresholds, swimming and the Court of the Keys · Astra

- A clean waist-height ray missed a fight between the stone footing and the boards. Separate the layers, return the wood through the opening and register projecting trim for the lens. The long chord through the bridge shops also broke through the floor. Split it into eight spans. On the disk build, door-sight tested 516 entrances (441,006 candidate intersections, no cuts) and 72 floor clearances in 24 bridge shops. Free-roam checked both jambs. Reviewed moving sills and a turn through the opening. Close-pass: 5,400 orbit increments, worst contraction 0.091 m, none over 0.19 m. These are sample paths, not pixel coverage of every frame.
- Keep the treads but carry the feet on one grade. Integrate the change of support across the frame. The third-person arm still retracted at the landing on descent: blend to a shorter reach inside the stair bay before contact. Presence walked from door to top and back in all 148 ranges (408 flights). At 60 Hz on a 3.48 m flight, peak change between successive vertical eye displacements over 34 mid-run samples went from 34.2/34.2 mm up/down in first person and 35.4/35.5 mm in third to under 0.006 mm in both views. This measures regularity on the slope, not vertical travel or the turns. The check now rejects excursions above 2 mm in either view.
- Replaced the alternating swim with a common pull, recovery and kick. Keep the head up when treading, turn the chest with velocity under water and clear the boots with the camera arm. Inspected side views and the normal moving views. Water-entry checked actual rig pitch on a dive, level stroke and coast, depth hold, ascent and flight re-entry. Look-flight included 9,600 clearance samples and a synthetic pad. No physical controller check.
- Built paired stairs, open galleries, a vaulted hearing hall, four cupolas and a ribbed central dome on the reservoir side of Crownbridge. Walked both approaches from the public street to the dais at h 284.97 and back. Checked all 23 bench approaches. The obligations of the three road towns are history, not new tasks. The 57 existing high rooms elsewhere still need flight.
- The old dry fringe pulled reservoir water up the bank. Extend the local plane beneath the first bank sample, use signed depth and separate the seven spillway channels from the dry gallery below. Start the falls at the brink, not upstream as suspended white strips. Water-visibility: eight views, no missing sampled tiles. After trimming inactive wave and foam work, three interleaved 1920 × 1248 rounds at waterline gave medians of 47.0 → 48.4 ms. Bridge-roofs measured 41.7 → 46.3 ms before the last water optimisation; revisit this view. No general performance gain claimed.
- Align the distant meadow with the planted field and restrict sandstone, scatter and grit sounds to exposed ribs. Paired depth samples removed diagonal shading from the slip face. Distance survey included reapproach, grazing light, the join and field colour. At 104 m the grass and sand repetition peaks were 0.017 and 0.024 against a 0.08 limit.
- Ran `node tools/bake/fabrics.ts`, `npm run bake` (spillway sill, 34 height samples changed, unchanged wet mask), `node tools/atlas-map.mjs`, `npm run build` and `npm test` (172). Additional disk checks: routes (27), house-day, filecheck (no errors or warnings). Repeated presence and close-pass after the last change to stair framing. Motion review used staged starts and fixed simulation steps, not a real-time benchmark.

## 2026-12-16 · The eye under a cap and a planted eave · Astra

- The earlier cap drew square chips with a fixed step. Use a single fluted section with three joined surfaces. Fit the finer geometry and its skin back to the parent triangle as the viewer retreats. Only the eye needs the finer cuts. Preserve the planted sites, collision stem and tap. Added tests for winding, common edges and independent eye and sun selections.
- The green roof was a flat wash. A first cut in rectangular sod blocks still read as a grid. Stagger the edges and turn the turf up at the ridge, leaving a few shoots above the retaining timbers. Move the public standards beyond the full eave and turn the cloth outwards. Plant the pole, replace the exposed luminous block with a housed light and fit pots with soil and leaves to the sills.
- Ran `node tools/bake/finishes.ts`, `npm run bake` (world, places, atlas hashes unchanged), `npm run build`, `npm test` (167). Disk checks: distance (now including 11 cap and roof frames), free-roam, door-sight, presence, routes, close-pass, house-day, look-flight, filecheck. At 362 m in a diagnostic 2.5° view of planted roof the two local bands went from 1.72/1.56 to 4.72/5.72. Inspected the moving view on a held-key flight through the timber street and back (987 frames, 124 terrain count changes, zero eye drift).
- Three fresh interleaved rounds, 1920 × 1248, medians before → after (ms): cedar-shade 35.6 → 37.2, forest-floor-eye 32.7 → 32.0, cedar-vale 26.7 → 28.6, timber-street 25.4 → 25.4. One browser startup timed out before the final pair; on rerunning those two separately bridge-roofs was 41.7 → 41.7, folds-high 33.1 → 33.1. Slow frames in the thick wood still matter. A small patch can pass the contrast check while the country as a whole looks discoloured. Inspect the open downs and the sand basin independently.

## 2026-12-16 · A fork survives the far bank · Astra

- A gap showed up between the last fork and its leaves at the ridge cut. Keep the paired tips and bend the elbow at every range. Give bark its own closed coordinates, rind, undercut scales and root fluting. Use an open print on the youngest shoots. A flat crossed spray was drawing lines like blades across the crown in the glass; bow the larger sprays and stagger their angles.
- A sun-facing tree shadow cut a straight line through its own eye-facing silhouette. Test the receiver on the sunward side of the same casting plane. Preserve neighbouring shade. Turn two premultiplied profiles and a plan about the planted axis. Even on the opposite shore light still moves across the exposed forks and the lobes of each crown. The three views approximate the branches; do not expect identical twigs across cuts. Keep filtering the printed leaves as the eye turns. Four-way anisotropy on every spray cost more than it returned in the small cuts.
- Ran `node tools/bake/finishes.ts`, `node tools/bake/crowns.ts`, `npm run bake` (world, places and atlas hashes unchanged), `npm run build`, `npm test` (165). In the disk file, distance, look-flight, presence, free-roam, water-entry, water-visibility and filecheck passed. Added 15 matched views of one solitary tree including the return. On the stem at 313 m with a diagnostic 1° lens the local contrast bands rose from 0/0 to 1.02/3.27. Both readings agreed on returning to 82 m. Inspected a held-key flight from the wood through the timber street and back (886 frames, 114 cut-count changes, no eye drift).
- Three fresh interleaved rounds at fixed 1920 × 1248, median ms/frame before → disk build: cedar-shade 34.0 → 36.2, forest-floor-eye 22.7 → 23.3, cedar-vale 30.8 → 22.7, timber-street 20.4 → 22.0, bridge-roofs 37.9 → 40.8, folds-high 30.2 → 30.8. Wide spread in the valley and city. The closest stands still cost more. The same glass exposed square flakes on the large caps and insufficient variation on turf roofs.

## 2026-12-16 · Stop shading a hidden surface · Astra

- At a distant meadow edge, four latent costs survived the disappearance of a feature. Stop reading the tiny ground photographs when the weight is zero, skip grass where an opaque layer is above it, skip displacement differences where the actual ground displacement is zero and skip the four contact taps beyond their last footprint. Establish the common gradients in uniform flow, before branching. Use the distance to the bank already read for the shore. House shadows need no texture to determine opacity. The extra 174 kB house fragment shader is absent from the captured depth programs.
- Ran `npm run build` in place and `npm test` (163). At fixed 1920 × 1248 on the same machine, three fresh interleaved rounds with `tools/ab.mjs`, median ms/frame before → after: erg-look 33.4 → 29.7, ice-high 47.1 → 38.1, wet-meadow 35.6 → 33.4, cedar-shade 35.7 → 34.8, bridge-roofs 43.3 → 40.0, timber-street 23.9 → 20.8, bay-lane 18.7 → 17.7. Short samples; not a frame-rate guarantee.
- Compared all 141 frames from `tools/distance.mjs` before/after. Average absolute RGB difference below 0.001 levels in 255 over the set. Both material bands on the four 555 m/24° sites agree to two decimals. In a held-key flight over sand (434 frames, 81 cut count changes) no missing patch under the traveller or eye drift. Light-study, look-flight, water-entry, water-visibility and filecheck passed. These guard the change in work, not the quality of trees in the same pictures.

## 2026-12-16 · The cut of a timber and the face of the town · Astra

- Treat wood, joinery, cut ends, metal, glass, linen, crockery and paper as different surfaces. The kit follows the cut, not a global vertical. Fit the same boards through a stair opening. Carry loft openings, braces, a roof ridge, folded edges and gutter ends in the larger batch. Add a stone plinth below the lime, patches of exposed wall, actual petal tracery and a coloured plate behind the council lights. Oars, planking, shutters and looms use the moving finish. The exterior no longer borrows the interior lamp index. Look for it especially at loom and mill-kilns.
- Compile the shared house reads before branching on the finish. One experimental fragment module exceeded 200 kB; scheduling the common reads in the parent reduced that trial to 78 kB. Ran `node tools/bake/finishes.ts`, `npm run bake` (unchanged world, places and atlas hashes) and `npm run build`. Compared the real file against the previous one in the street, indoors, overhead and at night. `tools/distance.mjs` adds 21 views of timber, slate and stone between 6 and 362 m. At 362 m the two local contrast bands were 3.95/4.93, 3.22/3.22 and 5.82/3.84. This uses a diagnostic 5° lens, not the player's normal view. Both readings matched on the return to 110 m. These samples cannot judge every frontage.
- Three interleaved fresh rounds at fixed 1920 × 1248, ms/frame before → disk build: bay-lane 18.9 → 18.6, timber-street 21.1 → 23.2, bridge-roofs 43.4 → 42.2, home-2 18.9 → 18.6, water-court 30.2 → 24.6. Short runs vary. Inspected a held-key flight down to the town and back (892 frames, 115 cut count changes, no eye drift). The magnified settlement view also exposes the flat tree profiles and square cap flecks behind it.
- `npm test`: 163. Distance, house-day, door-sight, presence, bridle, close-pass, routes, light-study, free-roam, wonders and filecheck passed. A look-flight run counted free coasting between two browser calls as part of a brake. Measure from the actual key edge for the same simulated duration as the 30/60/120 Hz unit test, and require positive initial velocity, negative final velocity and a lower eye. No change to flight physics. Two repeat runs, controls-check and pad-trip passed with a simulated controller.

## 2026-12-16 · Material between the boot and the horizon · Astra

- The fine ground scans were disappearing long before a stand or a drift would. Draw four original continuous relief plates. A tuft, a stand and a field turn at different angles; all close around the ring. Their colour, normal and roughness remain coupled. Keep the photographic grains small. Snow breaks along scoured lips. The stationary gravel follows the gaps in the very same wind deposit which buries the loose stones. Tighten only the normal of a convex, mobile brink. Let the sun decide which face is dark.
- Seven taps per material plus triangular scrambling and a second copy of the whole cover graph inside the sand branch were too expensive (two rounds in erg-look: 50–53 ms against 35–36). Use three filtered taps, soft phase changes and one common evaluation. Stop differentiating subpixel relief and keep opaque terrain cast shadows independent of colour. Three fresh interleaved rounds of `tools/ab.mjs` at fixed 1920 × 1248 internal resolution: median ms before/after erg-look 35.2/39.3, ice-high 48.6/53.3, wet-meadow 39.5/41.5, cedar-shade 40.3/38.4, bay-lane 20.0/20.9. These are short tests at a forced scale above the normal starting scale; the aerial work still costs more.
- `tools/distance.mjs` now checks the lower quartile of clipped local contrast on small patches in two frequency ranges. At 555 m and 24°, short-band contrast was 0.75 → 1.81 on the gravel apron, 0.68 → 1.52 on a mobile crest, 1.38 → 3.42 on snow, 2.20 → 2.99 on pasture. This checks that structure survives, not whether it is beautiful. Reviewed the whole pictures, low light and a reduced scale too. At 104 m/24° lower sand repeat 0.017. With W held across the desert, 430 frames, 87 changes of cut count, no missing centre or eye drift; inspected 15 frames.
- Ran `node tools/bake/fabrics.ts`, `npm run bake` (terrain, places and atlas hashes unchanged), `npm run build`, `npm test` (161). Distance, look-flight, water-entry, water-visibility, wonders, presence, routes, light-study and filecheck passed on the disk file. Revisit how the settlement kit maps a scan onto a beam, and the simplified silhouettes on the plain.

## 2026-12-16 · Where a foot crosses the meadow · Astra

- A thistle was drawn with two intersecting cards. Paint six separate botanical plates, cup the nearest heads, lift the fibres of the ripe ones, bend the stems and fold their leaves. Germinate once per cell for both distances, with a shared shape at the handover. Thin young blades break up the larger tufts. Plant against a 64 × 64 sample of the same triangles that are drawn underfoot. Keep the placement cache independent of the fade, which follows the actual eye each frame. Wrap shrub, small rock, canopy and foot contact calculations.
- Parting stems follow the traveller's body. Boots and hooves use the same sole stamps as the wet and sandy ground; bent grass springs back in 2.8 seconds. The effect is local, not a saved trail. On the disk build at a fixed eye across zero: 52,779 colour channels moved by over 18 levels on contact, none when two metres above, below or after leaving. The three stamps changed 39,549 channels and none after three seconds against the same wind. The flower repeat test read 0.038. Test these in `tools/distance.mjs` on the plain circuit.
- `npm run build`, `npm test` (159); distance, presence, look-flight and water-entry passed. Classified the new flower batches in load and cost. At bay-lane, cedar-shade and wet-meadow the real loop submitted about 0.22 M grass and 0.05 M flower triangles per frame. This measures submitted work, not frame time. The new contact tests cover a patch of pasture, not every overhang. Next: hold the character of materials between distances, particularly at a grazing angle.

## 2026-12-16 · Where the strip closes · Astra

- The ground already met geometrically. Texture axes and jitter corners did not agree at longitude zero, nor did the two path palettes. Use full turns for both axes of a rotated field. Blend the road material across all eight borders. Carry the gradient field through the end of the water strip, including wind drift. Break up the two crossing waves in the solar glint.
- A second, physical grid occurred on the negative-z bank. Converting negative floating seeds to unsigned made unrelated plants take the same offsets, colours, orientations and heights. Give each cell a stable integer address. Only the displacement to the eye uses a local unrolled copy. Compare the same path from both directions.
- On the disk build the 2-pixel contrast across the strand was 2.86 against a local 3.13 (formerly 42.41), the grass was 2.82 against 3.04 (formerly 7.19), the glint 0.40 against 0.45 (formerly 19.87). Wildflower residual repeat fell from 0.206 at 24 pixels to 0.042. At 104 m through the glass the lower sand band measured 0.017. Added these checks and the eight road edges to `tools/distance.mjs`. Use matched light, not a different time of day. The checks sample a small fraction of the circuit.
- `npm run build`, `npm test` (157). Distance, look-flight, presence, water-entry and water-visibility passed. On four out-and-back flights across the join at z=-650, -418, 367 and 127 m, all 2,641 sampled animation frames had one covering land cut, the traveller's longitude and free flight. Wait for the first render after moving the pilot before sampling. Close-up driftseed heads still show the intersection of the two cards.

## 2026-12-16 · A faint second grid, paving in the sand and light on the joins · Astra

- The lower part of a magnified view still repeated individual flecks. One shared jitter cell was larger than the small sand photograph. Keep a separate pitch for fine layers. At 1152 × 704, check the lower 872 × 286 as well as the centre, across, along and on both diagonals. Clip the high-pass residual at ±6 in that lower band so a few stones cannot mask the grid. At 104 m and 24° the strongest correlation on that band was 0.254 in the earlier desert, 0.104 after the first fix, 0.020 here. At 104 m and 60°: 0.196, 0.036, 0.039. The centre still has 2.17–2.54 grey levels of detail. The views share a site, not an unchanged height field across all three builds.
- A flight revealed grey patches much closer in. Colouring the paving pass alone showed flagstones in the open desert and on the downs. Its boundary noise could turn on even when the occupancy channel was zero. Bind that variation to the actual margin. Inspect `empty-apron` and the doorstep in `bay-lane`.
- Settle adjacent edges together before splitting again. Collapse odd vertices exactly to the coarser lattice, including across longitude zero. The world, its water and the local and distant sunlight share the topology. Pair the actual uploaded edges over 21 combinations of gaze, height and lens. A fixed tent in light space softens the serrated edge of grazing shadows. Sample multiple maps only in the overlap. Parallel crown silhouettes in the sun. Refresh distant light on a new lens or a large jump. Two short interleaved trials of the filtering change at three sites showed no consistent penalty; insufficient to claim a frame rate.
- `npm test`: 156. Rebuilt in place; the disk distance check at twelve sites, water visibility, look-flight and 15 inspected views passed. The immediately preceding build also passed water-entry, presence, routes, bridle, free-roam, living-world, house-day, wonders and light-study. On a held-W first-person flight from s=14929 to 15358, 434 frames, 87 changes in total cut count, no missing centre patch or eye drift; in 19 sampled frames no blue gaps over the brown ground. This is a sampled check. Although the geometry now meets, a high view over s=0 still shows a colour discontinuity across pasture; inspect the material coordinates next.

## 2026-12-16 · An old spillway and the still backwaters · Astra

- The tarns and the ice used to end on separate steep plinths. Fit a common backslope before cutting the two beds. A first trial added a relative rise to an absolute elevation and doubled the effect. A second left an 8.64 m drop from wet to dry south of the pools. Constrain the basin, retain a dry sill and weather the front. Cut the return pass into the underlying ground rather than raising a false ice peak beside it. Use crossed, continuously blended projections with separate phases for the major faults and the hand-scale rock. Snow falls away to shale, not yellow turf. Tilt the ice seams with the flow.
- The white seam through the reeds and the flat white triangles in the orchard both vanished with foam disabled. Limiting the wash to exposed water only fixed the first. The hidden dry water mesh three metres below ground was feeding the current estimate. Sample the nearest true water level and signed distance already held by the shore field instead. Verified the still ponds, waterfalls and flooded orchard at eye level.
- One pasture check missed its target. Thirty-eight independent approaches did not repeat the miss. Use the wrapped near shoulder rather than reaching for the animal's centre. Allow the loaded herd and collision bodies to arrive before asking to stroke a resting adult; then check that specific animal. The single original miss is not diagnosed conclusively.
- Ran `npm run bake`, `node tools/atlas-map.mjs`, `npm run build`, `npm test` (155). On disk: presence, wonders, water-entry, water-visibility, routes, distance and living-world passed. The same walking controller crossed the 1,322 m strip route from the moraine through the pass to the far end of the ice and back without entering air or water. Tested a specific line, not every snow slope. Matched the daylight on twelve returns. The next separate check is the edge shared by two terrain cuts while moving.

## 2026-12-16 · Light across the sand and the woods · Astra

- With the old land held fixed, tested the lee with and without the light, cap, dry material and sand samples. Much of the broad strip was a second, fixed darkening of the lee. The fine grid lower in the same view came from the 3.6 m beach photograph. Softened indirect shelter, removed the fixed stain, blended independent patches of the same photograph with shared normal coordinates and filtered the unresolved flecks. Recut the windward slope, crest, concave toe and smaller detached dunes. Transmitted shade still follows the sun. No change to saved light or journey data.
- At 1152 × 704, best horizontal correlation of the high-pass grain (centre 384 × 224, 8–69 px lag) at 104 m fell from 0.422 to 0.009, through the glass from 0.529 to 0.048 and at 42 m from 0.220 to 0.040. Residual RMS 2.01–2.57 grey levels. This is a check against periodic detail in one sampled patch, not a check of every angle. Ground layers now use sRGB filtering and linear means. Separate illumination and low-frequency material variation survive the change of range.
- One cached survey of rises and shores drives the cuts. New rows unfold from their parent triangles. Test the light independently of the eye and keep the returning shore. Save grass work outside the actual growing disc. Share a stand survey between the roots, branching trees and projected crowns. Age, site, exposure and family affect height, lean, stem, branching, colour and crown shape. Retain tall, planted or isolated trees first. On the same seven load views, submitted triangles fell from 2.01 M to 1.80 M in cedar-shade, 1.53 M to 1.25 M in erg-look and 0.99 M to 0.80 M in seed-high; no increase at the other four. Not a frame rate claim.
- Ran `npm run bake`, `node tools/atlas-map.mjs`, `npm run build`, `npm test` (153). Tested the disk release at 12 sites, 240, 480, 625, 1060, 1940 and back to 480 m along the strip. Same sun and manual time: mean absolute brightness change of the central 472 × 260 on return was 0.00 at the sampled sites. Checked water visibility, look-flight, bridle, free-roam, wonders, living-world, light-study, filecheck, conversations, controls-check, water-entry, pad-trip and door-sight. The route harness used to invoke every possible action during the walk, entering conversation well before the mill, without ever advancing the conversation controller. Use the real release once. Routes then passed the 48,000 towpath points and the wheel bridge both released and crossed dry. Revisit steep cliff projection, glacial margins and moving transitions separately.

## 2026-12-16 · Two voices at one door · Astra

- A visitor and an available neighbour take alternating turns only within reach of one another. The home clock owns those turns even out of earshot. The traveller can greet one speaker without joining a group or starting a quest. Thirty-two local questions accompany work, parcel and bridge-dependent remarks. The private exchange is neither a menu nor a saved task. End it on departure, lost sight, flight, reset or a real pause. Names stay off the street. Corrected a line which implied a person was out even while they stood at the door.
- Use the same opening for sight and sound, including the curved wall at Reedwick. Short original pitched syllables with breath and three moving resonances distinguish calls, greetings and answers. Not a voice-over. A wall reduces the voice. Work sounds include the actual start of a shuttle pass or draw. Contact positions for brief sounds are sampled at the onset, not re-panned over their tails.
- Built and ran the disk game. `conversations` staged two actual visits in Bellhaven and Cedarholt, heard the right pair with no text, greeted one interlocutor, checked that only this person waited, asked about the local boats, walked away and checked a return to the route. Also tried LB, X, B and flight via standard gamepad injection. `living-world` passed. Earlier in this pass `house-day` and `free-roam` passed. The offline porch mix peaked at 0.154 and measured -38.77 dB versus -56.28 through the wall; mute zero. `npm test`: 146 tests. No physical pad, group dialogue or recorded speech.

## 2026-12-16 · Cut limestone, sand and the underground river · Astra

- Used four original Sunburst studies for reference only. Prompts, decisions and contact sheet in [Art](ART.md#cut-rock-moving-sand-and-the-uphill-street). The earlier mouth had vertical black stripes, an exposed cylindrical wall and piles of plates. Attenuate light under real cover without flipping it on a hard boundary. Split the cut along the seams. Fracture the blocks across three resolutions from the same parent face. Put the foot of the scree against the actual slope. Keep tall rocks in masonry and the smaller cuts in the renderer.
- The dry route (412 m), the higher bypass and the side loop share a cap with the swimming channel and a second water loop. Sampled headroom on the main walk: 2.54 m minimum, 3.84 m median. The first shore grade of 2.17 broke the return trip; reshaped the three sills. Jumping, flight and loading a prior journey check the underside. Checked the main routes both ways and the three water crossings on disk. The pools and covered bends now sound different. The light falloff approximates indirect daylight, not a transport simulation. The join to turf still needs work at a grazing angle.
- Gave the dry country a wind direction, windward ramps, asymmetric lee slopes and oblique beds of harder rock. Protected them from the final smoothing pass. On 17 sampled lines the count with a 3 m fall in 12 m went from zero to 17. A wide stripe on the sand came from the overhead structure. Reduced the shadow at the glass but kept the moving shade. Distant tree cover at the oasis needs a better silhouette.
- Ran `npm run bake`, `node tools/atlas-map.mjs`, `npm run build`, `npm test` (142 tests). Compared matched views with the old disk file; corrected the pool camera after moving the stream. Checked wonders, listen, free-roam, door-sight, bridle and presence. Peak absolute samples for the dry chamber, river and sand: 0.0348, 0.0385, 0.0776; mute zero. No field recordings or reference images embedded in the game.

## 2026-12-15 · An address for everyone on the street · Astra

- The old day had 95 people attached to only 85 addresses. The street planner now connects 216 people to as many different rooms, including 22 on the high span. Real arrivals reserve a well, measuring place, ledge or porch. A free neighbour can walk out to meet someone; otherwise the visitor goes home. Buyers take deliveries, carriers carry a bucket or a bundle. Darkness sends even the smith home. Households in all eight districts continue away from the eye. Only nearby poses and stall stock are uploaded.
- First trial exceeded the vertex buffer limit. Interleaved the three instance records. Put the worker at a side bench instead of the centre aisle. A stalled post initially caused a large lateral correction: survey with shoulder clearance and retain corrected drift. Rare close passes are still possible. The saved route, phase and stock are optional, validated together against the actual street layout. No overnight advancement outside the running game.
- Built the disk file. `house-day` used the loom, then staged 680 s including 195 s of darkness out of sight: 216 at their own beds and all up again, 119 answered visits (not all carrying goods), 108 deliveries and 86 collections. No duplicate station use or blocked sampled outside legs; largest measured horizontal displacement 0.262 m per tenth of a second. Tested rejection of an invalid route and automatic resume of all 216 records on reload. `living-world` now allows walkers to get up when bringing light back to the span. Checked `free-roam`, `close-pass` and worker views. Not a survey of every hand, doorway pairing or encounter. `npm test`: 138 tests.

## 2026-12-15 · Hands, wind and passage · Astra

- Rebuilt the lapstrake hull, forward seating, ties and hardware. First-person rowing originally duplicated two grips in camera space. A trial hiding all but the forearms left the sleeves hanging when looking down. Show the seated arms, hands and knees from the same pose as the exterior view. Cut away the passenger's foredeck to make room for boots. Close fittings are a separate range on shared geometry, and empty launches no longer carry an invisible crew. The two blades can back and drive separately. Bank clearance lifts them at a jetty. The skipper takes a detour around a moored launch and yields to an abrupt crossing. Short delays survive a reload. Not a full vessel or rope simulation; the tests do not cover every moving interception or a blade under every overhang.
- On the wing, ribs, curved panels, edge bindings and bridle eyes use one cut; the halves flex on their common yoke. Added regional pennants and double-hemmed market canopies. Only the outdoor cloth has a separate moving vertex pass. No change to the height cost of gliding. A keyboard trip left flight, opened the wing by a double tap, banked over Bellhaven and looked back from first person.
- `npm run build`, `npm test` (138 tests). On-disk `poses`, `free-roam`, `presence`; also `pad-trip` before the final passenger footwell change. Checked 225 rig poses, 72 live rowing frames and two passage reloads. Largest line or grip slip below 0.001 m. Four parked obstructions per course on ten circuits in the source test: clearance over 6 m centre-to-centre. Recheck performance after settlement work.

## 2026-12-15 · The public relay · Astra

- The road breed follows from [the second crossing](WORLD.md#the-second-crossing). The pad, panniers, hands on the reins, grazing, horn hooks and hoof contact are built locally. Eight roadside stations, one animal on the starting approach. A laid rein means stay. There is no simulation of a hired rider taking an animal while it is away.
- Turns test shoulder, centre, hindquarters and head. Separate a hard stop, a backing step and a wide fast turn. Choose a reachable, dry side for a dismount. The first farm stand coincided with a fence; moved it. Added vertical support over the saddle after identifying an in-place flight exit that could put feet inside the animal. A limited set of moving contacts softens the ground under people and animals even in shade. Exit prompts no longer cover a whole passage.
- `npm run build`, `npm test` (136 tests, 21 files) and `bridle` on disk. Began at the quay, approached and mounted without repositioning the traveller, rode up the steps, checked 24 fresh marks and recovered the animal and independent look after a reload. Dismounted and reloaded; later staged the approaches to all eight other animals and used the standard controller mapping for X and a stick departure. A vertical flight return stopped 1.637 m above the animal's footing. Tested a scratch, steering, braking, changing perspective, held W through two flight changes, and discarding a stale underwater mount. No physical controller. Before the vertical return fix: pad-trip, presence, look-flight and light-study also passed. Substep and blocked-turn tests are not a guarantee that every passage is wide enough for a laden animal.

## 2026-12-15 · Above and below the limestone · Astra

- Ran `npm run bake`, `node tools/atlas-map.mjs` and `npm run build`. Added six landforms, two independent ceilings and a footbridge. A clipped signed margin and common triangles keep the crest, opening and underside in agreement. The upper soil gets its grass and trees from that same surface. Seasonal and heat-engine details in [World](WORLD.md) are background, not simulations.
- Measured 225,000 mutually exclusive 16 m centres: 26.57% rolling, 24.77% plain, 15.53% surface water, 15.51% potential woodland, 9.20% dryland, 4.13% steep open ground, 3.32% wetland, 0.97% likely snow. The open-country classes use 12/65 m of relief in a 192 m window. The two largest classes stayed ahead at 10/55 and 14/75. This measures the base field and masks, not exact rendered pixels or the extra ground above them.
- Adjacent water/land check found a 13.83 m suspended rim by the reservoir, a separate gap at the glass and lips where new patches overlapped. Bound each pool to its actual bowl. Largest remaining wet level above the next dry sample is about 0.55 m, excluding the pouring edge of the Seven Falls. A straight return on the ice failed on local slope. Wind-packed snow now carries that shoulder.
- `wonders` drove the disk build in both directions over the 310 m causeway approach, the 412 m dry and 294 m swimming lines, the gap between the Keels, the drowned orchard's embankment, the ice shoulder and the sinter shelf. No registered head cuts. Tested the 110 m upper reload, a flight into the soffit and a crystal strike. Other footways, decorative wire, branches and dripstone do not have exhaustive body/eye probes.
- Shared wind and pressure clock. Packed existing rock and soil scans with masonry. Rejected a shader variant over the sample limit, corrected a scan stride, replaced paving on the crystals. A matching pair of views over the Keels exposed a rigid shadow sliding across the whole cut. For the solid cap, use the two ends of the light ray through the rim and a penumbra proportional to distance instead of quantizing that strip into three shadow maps. The hull keeps its ordinary shadow. The 18-view light study passed (sky and river patches, p90 residual 0.50/0.75 at scale 1 and 0.75/0.75 at 0.6). 132 tests passed in 20 files. Before the final material/shoulder pass: presence, routes, look-flight, water-visibility, water-entry, filecheck and offline listening checks passed too. Verify performance and returns after the travel and population work.

## 2026-12-15 · Low banks, inhabited lofts and passage by water · Astra

- Ran `npm run bake`, `node tools/atlas-map.mjs` and `npm run build`. Ten local landscapes added to the field atlas. Connected the timber skid to the new Cedarholt site. Cut repeated waterfront ridges and reduced oversize stones. A first draft still rose 59 m in 8 m beside the lower lake; the corrected shore, dry through-routes and five new inland water rims have regression tests. Dry centres at 20 m intervals within ±1,100 m, 11 × 11 height samples in a 200 m square: local relief under 12 m rose from 12.1% to 31.2%, under 25 m from 33.2% to 62.6%; over 100 m fell from 21.4% to 4.5%. Relief is not a land-cover census.
- 224 cottages; 516 furnished entrances including 57 still reached by flight. 148 street ranges have 408 internal flights with beds, stored goods, runners and sliding boards. Walked every flight up and down from just inside the door. All 516 threshold, jamb, lamp and exterior sight checks passed (378,444 candidate ray tests). Corrected the field glass stopping at a window's solid camera barrier: a closed shutter stopped the mark at 1.67 m and opening it revealed land 168 m away. All 17 bench approaches passed; sat down, watched time advance and walked away. During a staged 680 s day away from the traveller, 69 of 95 household workers completed an errand and rested, 94 rested, no sampled route conflicts or wall cuts. Corrected a 1.34 m sideways jump upstairs from a downstairs fitting. 216 people total, not all on household routes.
- Tested taking and leaving the oars at Bellhaven, turning, coasting, reloading both sorts of passage, jumping from a moving skiff and swimming. Checked ten rowers, five launch sites, 24 fading footfalls, water rings, touching a grazing animal, tapping a stem and fern cover. Rejected intersecting hare runs before placement. Staged the pull-up test on the opposite unstepped pier after the original water spot became a stair. The field atlas uses live boat positions. Large sailboats are still fixed. No simulation while the game is closed.
- 128 tests in 19 files. Disk checks: presence, free-roam, door-sight, house-day, look-flight, pad-trip, controls-check, close-pass, living-world, filecheck, routes, water-entry, water-visibility, poses and light-study; listen and score-check offline. Water checks now inspect the complete tile population rather than the last shadow subset. Held W and synthetic stick exits passed. Orbit near a resident: worst 0.089 m one-step retraction in the sampled sweep. Compared overhead, street and eye-height views. No physical controller or long-duration play judgement.
- Close shadows now refresh every frame. Restricted the close casters to the beam through the ring, not the eye. Before the final bench and window edits, short interleaved 2 × 1.5 s samples of old → new medians in ms: bay-lane 16.7 → 16.7, cedar-shade 24.6 → 22.4, wet-meadow 23.8 → 24.6. Work per frame 1.69 → 2.09, 1.77 → 2.02, 1.52 → 1.54 M triangles. More detail is not free. No sustained thermal result. Next: measure landscape coverage and try contrasting unusual routes, a working mount and shared wind.

## 2026-12-15 · Documentation structure · Astra

The previous world index mixed several settings with a paused personal story. Consolidated the independent gazetteer and glossary in [World](WORLD.md); separated design, verification, future work and the history below. Kept all six [visual briefs](ART.md#banks-and-inhabited-streets). The [landscape study](#landscape-study) is design research, not release evidence. Checked the 16 documents and 92 local links, six briefs and 100 landscape candidates. All 121 tests passed in the working tree (including terrain work in progress). Documentation only; no new disk build in this step.

## 2026-12-15 · The chalk road, shared workyards and inland pans · Astra

- Six original land and street studies, with prompts, are in [Environment studies](ART.md#banks-and-inhabited-streets). They are references, not frames. The first high-quality generation lost its connection without returning a file. Six medium-quality files were received. Nothing from the project was uploaded. Captured 46 views of the new disk game and eight matched approaches to the preceding build. At eye level the first low bank was a broad white ribbon dotted with trees and the pans were two round holes. Thinned the canopy on the chalk, split the benches, sheared the salt bowls together, changed the contact textures and brought the shore into the walk.
- Ran `npm run bake`, `node tools/atlas-map.mjs` and `npm run build`. The travel DEM, collision, water, cover and atlas share one release. The road now has a low chalk approach on either side of Bellhaven, a raised mill levee between flooded cuts, and low fans on both approaches to the quarry country. On sampled stretches the chalk road is 6.7–10.6 m above water rather than climbing past 100 m. The Winnows have two wet pans and a dry pan. Far bank: broken chalk ridge, Thread Lake and its walkable bar, the two arms and connecting cut at the Split, flooded cuts at Sawwater. Added the local uses to [the setting](WORLD.md). No plot changes.
- 201 cottages now vary in section, roof direction, material repairs, shop openings, awnings, shutters, timber knees and use. Stone arcades stand outside court and cloister workshops. A first attempt at the worn flagstones exceeded the 16 sampled texture limit; the final terrain interpolates occupancy from its existing vertex inputs. The screenshot script now fails on rendering errors. The 55 watch chambers and two cistern rooms bring the room total to 493. The tower landings are reached in flight, not by stairs from the ground. Other upper storeys and structural piers remain closed. A body probe missed hanging stonework crossing the door of 29 towers; moved the cornice above the lintel and added a rendered-triangle regression check. All 493 thresholds passed the body, jamb, lamp and sight checks; the latter found no cuts in 319,362 candidate ray/triangle tests. Not an exhaustive test of every possible approach.
- Of 205 residents, 88 have a home work station. The planner found outdoor errands for 69 of those people: 52 routes to wells, 50 to counters and 17 to the upper measuring table. The remaining households keep shorter routes rather than cross obstructions. People carry bundles, approach the actual work and rest as the light fails. Reserve a single crank and separate counter positions. The avatar can operate any of 55 loom shuttles with E or X. In the 680-second staged test, the observer stayed away, all eight towns used common stations, 57 individual workers completed an outdoor stop and a night rest, 88 rested and none remained asleep after morning. Zero simultaneous uses at the same stop and zero masonry hits on the sampled outdoor legs. This is not general crowd separation or a persistent economy. Ordinary walkers and bridge traffic still follow shorter routines. Grouped grazers follow daylight, calves follow adults, and 331 submerged fish schools give way to swimmers. No off-session simulation.
- The player and camera now use nearby moving volumes; resolve the fixed walls last. In the same 5,400 one-degree camera steps at a jamb, wall, bed and corners, the largest one-step retraction changed from 0.621 m to 0.097 m, with 15 then zero cuts over 0.19 m. One additional 360° sweep per subject measured 0.103 m beside a resident and 0.059 m beside a grazer. Rendered doorway turn p95 16.8 ms. No claim about all corners, frame rates or devices. The glide smoke test now samples the actual F key event, not an earlier frame during fast ascent.
- 121 tests in 19 files. Disk checks: house-day, living-world, close-pass, free-roam, door-sight, filecheck, routes, look-flight, pad-trip, controls-check, poses, water-entry, light-study, water-visibility, listen and score-check. Six water views had zero missing samples. Synthetic Xbox only. The in-game play check covered the landing, walking, flight, wing, map and pause. Short interleaved 2×1.5 s measurements at fixed 0.75 scale and device scale 2, before the last counter-reservation edit: bay-lane 16.7/16.7 → 16.9/16.9 ms; bridge-roofs 31.3/26.4 → 29.4/28.9; wet-meadow 24.2/24.7 → 24.6/24.6. New build load samples for those views: 1.70/1.86/1.52 M triangles and 124/63/66 calls. The full city at a distance is still heavy. No extended thermal run or hand-held pad test. Fine shore fracture, less repetitive upper streets, additional ways to reach the tower rooms, and less mechanical transitions between jobs remain open. Defer new movement tuning until world review.

## 2026-12-15 · Two river valleys and a traveller in the air · Astra

- The owner wants presence, one free exploration activity and no plot. The current independent setting is in [The Two Valleys](WORLD.md). The older expedition material stays archived. The compact, land law and trades explain the places; they are not simulated economic or seasonal systems.
- Reshaped the two banks independently, preserving the high divide, headworks, road, crossings and town sites. Chalk benches, old river bend, floodplain fields, cedar ridges, grazed downs, limestone steps, dune basin, gravel spits and branching reed channels. Crops, bushes and stones consult the same long-field footprint. The marsh uses sheltered mud and reed colour instead of a sand outline. Ran `npm run bake` and `node tools/atlas-map.mjs`; keep the ignored world and places outputs together.
- Compared 20 m grids before and after. Among dry centres, relief in the surrounding 200 m square (clipped at the glass) exceeded 100 m at 61.0% then 22.1%, and was below 25 m at 9.7% then 33.6%. Water at all sampled centres: 9.9% then 11.9%. A first sculpt joined the road but put a 24.90 m step across the outer bank. Matched the underlying chalk on both sides and tapered the short road wiggle. Largest vertical change across the final 4 m wrap is 0.86 m over all 600 rows. Added relief and wrap tests.
- Flight now steers the same body as walking. Sweep powered motion past rooms and decks; share the eye, camera arm, movement and hand poses across views. Exit restores gravity at the boots. An atlas flight jumps above the selected coordinate. The detached eye is for staged views only. Flight does not overwrite the safe return point. The wing still spends height.
- Lamp reach exposed two guard towers through shop walls. Moved the paired towers onto outboard footings. Added independent lamps on shelves and desks, hearth flues and smoke, working well drums and buckets, hand gestures and short sound cues. Lamp state uses the existing edition 3 save. Local daylight controls shifts; people turn and wave back, and distant walks and herds advance during play. Remote animals update less often. There is no off-session population simulation or saved actor history.
- Rebuilt the disk file with `npm run build`. Inspected 27 fixed views including the star field, evening arch, marsh and field rows. Compared matched views and moving approaches. Light study passed all 18 views; the two dusk patches measured 0.5 and 1.75 at full scale, 0.75 and 1.25 at 0.6 scale (90th percentile luma residual). The distant land, smoke, interior light pools and reed tops are approximations.
- Chrome with fresh profiles: `living-world` selected 436 unique lamps from staged indoor points, none through the rear wall. In one cottage E changed the crop mean from 183.5 to 82.8; reloaded, relit and checked that ascent stopped under the roof. Drew water at the well, greeted a walker and saw the route resume. During the well check 53 distant walkers and 208 animal phases advanced. `free-roam` passed room approaches, four stair and gallery trips, 42 rails, eight markets and ten skiff routes. `routes`: 48,000 road points, 27 approaches. `water-visibility`: no missing tiles at 4,491 samples, including 31 distant. Both views passed `water-entry`.
- `look-flight`: 9,600 poses, no sampled masonry intrusion, minimum terrain clearance 0.400 m. Three moving turns had a 16.7 ms median, worst frame 33.3 ms, no visibility flips. `controls-check`, `pad-trip`, `poses`, `listen`, `score-check` and `filecheck` passed; the latter logged no warnings or errors. 113 tests in 18 files passed. These are sampled checks with synthetic controller input and offline audio measurements, not a physical pad, speaker audition or thermal endurance run. No external assets, dependencies or story added.

## 2026-12-15 · Stable light along the sky ray · Astra

- In the disk build, the near-dusk river and sky were peppered with bright and dark pixels. Integrate the illuminated fraction of each half interval across the projected shadow of the rim instead of querying one jittered point. No image blur or extra pass.
- Same camera over the river: 90th percentile luma residual against opposite neighbours three pixels away went from 13.5 to 1 in sky and 8 to 1.25 on water (8-bit levels at 1×). Added both patches at 1× and 0.6× to light-study. Inspected 12 flight views, including comparison to a temporary many-sample reference. All 18 exposure checks and filecheck passed on the disk build. No frame-time comparison or claim about other causes of shimmer.

## 2026-12-14 · Street access and navigation · Astra

- On the previous disk build, a 35 cm body aimed 25 cm inside either jamb stopped at all 872 staged approaches. Round the moving contact, not the buildings. Rooms, fittings and projecting masonry share the closest-point calculation. Circular walls end at the actual opening. The council piers were the last two failures. All 872 passed on the new file as well as the 436 centred entries and exits. This checks those approach lines, not every diagonal or crowd encounter.
- The same descent in the two disk files lost a pin at h=125.66 m in the air, then kept it. The bearing now turns with the eye and remains available in free flight. Only ground, climbing and swimming count for the path, town visits and arrival. The saved pin is still a surface coordinate; vertically stacked destinations share it. The map and field glass use the same place names.

Separated controls, atlas, camera and save handling to keep one owner per rule. A quick tap could end entirely between frames; physical edges now survive to the next step. The west stair and both high returns needed complete route checks, not isolated doors. The full progression of movement tests is in the archive.

## 2026-12-13 · Open exploration · Astra

The original block-print cast replaced inconsistent human trials; the comparison file was retired without overwriting its browser data. Direct exploration replaced the journal flow. Keep historic saves readable. The first 418 door round trips were staged; they did not prove every approach was walkable. Ten skiffs, household interiors and working streets made time in flight matter.

## 2026-12-12 · A smaller inhabited ring · Astra

A single open activity gave the 24 km country a more coherent scale than several separate games. Retained the curved terrain and lighting machinery; replaced the geography, travel, sound and presentation. Earlier pitches and the industrial harbour premise did not fit. Rooftop communication made little sense over local distances. The personal survey prototype belongs to history, not active requirements.

## November 2026 · Earlier prototype

The 30 km study established the curved water bounds, dive camera, surface bake and thermal measurement lessons used in [technical design](TECHNICAL_DESIGN.md). Its travellers, anchors and progression were retired. Keep the [empty frame](concepts/empty-frame-street.jpg), [hanging sea](concepts/hanging-sea-quay.jpg) and [underside](concepts/underside-road.jpg) images as design history only.

## Archive

The complete pre-migration documents are in Git at `05ab61b`. To inspect without replacing working files, run `git show 05ab61b:docs/NOTES.md`. The same revision retains the previous proposal, setting treatments, discarded pitches, V2 plan and original environment studies. For measured runs use the original dated entry and build, not a later count.

## Landscape study

<details>
<summary>Design research · 100 alternatives, six comparisons and town siting</summary>

### A hundred possibilities

This is a design inventory, not a claim about the release. Include the existing country as alternatives to expanding it. Within each row move from one formation process to the next; changing the colour of a grass blade is not a candidate.

| No. | Land | What would change underfoot or ahead |
|---:|---|---|
| 01 | Alluvial plain | Dry, nearly uninterrupted silt on both banks |
| 02 | Natural levee | One dry crest above parallel wet ground |
| 03 | Point bars | Sand on the inside of a river bend, a scoured bank opposite |
| 04 | Cutoff meander | Follow an almost closed loop of still water |
| 05 | Anastomosing river | Several permanent deep channels around wooded islands |
| 06 | Braided outwash | Wade between shifting lines of pale gravel |
| 07 | Crevasse splay | A single breach spreads shallow fingers over an old field |
| 08 | Abandoned river terrace | A long elbow above a younger, narrower river |
| 09 | Delta with an outer spit | Cross a widening fan behind a hooked beach |
| 10 | Blind wash | A dry channel dwindling into sand before it reaches a river |
| 11 | Waterlogged alder wood | Walk through shallow water between root knees |
| 12 | String mire | Step across alternating narrow peat bars and wet flarks |
| 13 | Raised bog | A low moss dome with a wet moat and dry centre |
| 14 | Rush fen | Knee-deep water with lanes visible only by the reed heads |
| 15 | Sedge tussock marsh | Isolated dry clumps, irregular openings in the water |
| 16 | Floating peat islands | A surface that yields to the weight of a walker |
| 17 | Spring marsh | Branching clear rills staining the surrounding ground |
| 18 | Wooded bayou | Dense low limbs over a winding deep channel |
| 19 | Seasonal mudflat | Sun-dried polygons interrupted by wet animal paths |
| 20 | Wet prairie | Open, periodically flooded grazing without tall cover |
| 21 | Longshore strand | A nearly horizontal walk between surf and grass |
| 22 | Shell ridges | Parallel white lines at the limits of past high water |
| 23 | Tombolo | Gravel link to a former island with water on both sides |
| 24 | Barrier lagoon | Calm sheltered water behind an unbroken beach |
| 25 | Shingle cusp | A pebbled triangle reaching far into the bay |
| 26 | Wave-cut pavement | Shallow rock pools in benches of soft stone |
| 27 | Blowout dunes | Wind-cut corridors leading down to the water |
| 28 | Drowned woodland | Bare tree tops standing beyond a new shoreline |
| 29 | Reef table | Wade over a rocky shelf above a sudden blue drop |
| 30 | Coastal stacks | Isolated remnants of a headland with coves in between |
| 31 | Closed lowland hardwood | High canopy, broad trunks, dim level floor |
| 32 | Open oak savanna | Widely spaced spreading crowns over dry pasture |
| 33 | Old cedar timber slide | Follow an open run through dense tall wood |
| 34 | Birch succession | Strips of white bark on recent clearings |
| 35 | Burn scar | A field of black snags and fresh ground growth |
| 36 | Coppice stools | Multi-stem rings and paths wide enough to haul a bundle |
| 37 | Windthrow corridor | Fallen trunks aligned across a gap in mature forest |
| 38 | Gallery forest | A ribbon of trees that reveals water at a distance |
| 39 | Forest pools | Find the next clearing by reflections between trunks |
| 40 | Elfin woodland | Windswept low trees on a bare exposed shoulder |
| 41 | Shortgrass steppe | A long horizon with little cover above the ankle |
| 42 | Tallgrass sea | Grass hides the next few steps, seed heads show the wind |
| 43 | Heather heath | Low woody cover with sandy bare paths |
| 44 | Loess table | Deep fertile dust, nearly level until a sunken road cuts through |
| 45 | Wildflower flush | Short-lived carpet along a retreating wet margin |
| 46 | Drumlin trains | Walk the troughs between elongated rounded hills |
| 47 | Rolling chalk downs | Long convex sheep walks and open shoulders |
| 48 | Dry valley | A footprint of old drainage without a stream |
| 49 | Terracettes | Small stock paths carried along contours |
| 50 | Fan aprons | Broad gravel fans coalescing below a rare steep range |
| 51 | Desert pavement | An almost level armour of dark wind-polished stones |
| 52 | Crescent dune field | Walk between two horns and up the windward ramp |
| 53 | Longitudinal dunes | A choice of parallel sand valleys |
| 54 | Star dune | Several ridges meeting at a single crest |
| 55 | Seep oasis | A grove and pool at the lowest point in a sand hollow |
| 56 | Clay pan | A smooth reflective floor in a shallow closed basin |
| 57 | Saline flats | A crust, two wet pans and a dry saddle |
| 58 | Yardangs | Parallel ribs of harder clay among wind-cut passages |
| 59 | Gypsum flowers | Isolated rosettes in an otherwise empty pale flat |
| 60 | Desert varnish plain | Dark exposed surfaces cut by pale flash-flood lines |
| 61 | Limestone pavement | Broad blocks split by narrow deep joints |
| 62 | Tower karst | Navigate a level floor between isolated towers |
| 63 | Doline field | Descend from intact flat cap rock into sink ponds |
| 64 | Polje | A long flat enclosed floor drained through a swallow hole |
| 65 | Travertine pans | A sequence of shallow pools held by scalloped sills |
| 66 | Tufa curtains | Permeable rock walls below a line of springs |
| 67 | Stone bridge | One path over another, both exposed to daylight |
| 68 | Blind cave | An entrance with no second daylight exit |
| 69 | River cave | Follow a current underground and emerge downstream |
| 70 | Split slot | Turn from a dry cut into a second one through a low notch |
| 71 | Scoria lake | A breached cone, a black strand and an isolated plug |
| 72 | Basalt pavement | Jointed planar blocks with shallow pools in the low joints |
| 73 | Lava ropes | A dark flat broken by frozen overlapping folds |
| 74 | Lava tube skylights | Open pits offering glimpses of a lower passage |
| 75 | Ash field | Fine powder blown into the lee of larger stones |
| 76 | Columnar headland | Vertical joints in the exposed ends of a flow |
| 77 | Geothermal terrace | Vents and thin veils of steam above several hot springs |
| 78 | Pumice raft | Floating debris collecting on one side of a pool |
| 79 | Spatter ramparts | A broken low ridge around a fissure |
| 80 | Obsidian strand | A black pebbled curve between two weathered flows |
| 81 | Twin cirque lakes | A narrow moraine across cold high water |
| 82 | Snow saddle | A low passage over the watershed between two shaded bowls |
| 83 | Kettle plain | Ponds left by isolated blocks of melting ice |
| 84 | Esker | A single winding dry ridge across wet ground |
| 85 | Boulder train | Dark erratics in a line across polished rock |
| 86 | Glacial trough | Flat bottom, steep flanks and a distant opening |
| 87 | Stone stripes | Sorted stones and fine soil forming parallel bands |
| 88 | Frost polygons | Level ground outlined by shallow ice wedges |
| 89 | Ice shelf | A low overhang at the edge of open water |
| 90 | Scree tongue | A wedge of mobile stone below a single crag |
| 91 | Reed polders | Low rectangular beds divided by ditches with dry crossings |
| 92 | Irrigation stairs | Flat cultivated beds one step above their neighbours |
| 93 | Quarry fingers | Drowned cuts and long winding dry ribs |
| 94 | Abandoned orchard | Ordered fruit trees interrupted by wild seedlings |
| 95 | Hay commons | A level area kept open by cutting rather than poor soil |
| 96 | Sunken cart road | The path material outlives the soil on either side |
| 97 | Reservoir ghost shore | A line of foundations just below the water |
| 98 | Hull-rib seep lines | Straight wet seams where old drains meet the shell |
| 99 | Condensation gardens | A strip of moist ground in the shadow of the glass |
| 100 | Exposed lining | A missing patch of fill reveals the continuous supporting bed |

### Selection for this pass

Two alternatives can both be beautiful and still duplicate one another. These are the comparisons that determined the cut:

| Approach | Selection and the experience it earns | What lost the comparison |
|---|---|---|
| Grain country | **11 over 13.** Light on water through dark trunks, then a channel visible down its length only after walking into the wood. A flooded forest makes a stronger change from the open mill fields than another bare surface. | A bog dome barely reads from the towpath. |
| Cedar bank | **33 with 31.** Follow a seam of daylight through a roof of green. See the tall joining sheds where the seam divides; emerge between them into a yard open towards the water. Walking back, the timber frames point out the cut in the wood. | 37 would be another obstacle course. |
| Sheep country | **46 beside 41, then 81.** Let the skyline disappear and reappear over low overlapping backs. Keep one white summit. The reward for a climb is an unexpected walk between two blue waters. | A continuous trough (86) would put a wall back behind every pasture. |
| Dry country | **52 and 55 opposite 57.** A broken fringe of trees above the next dune leads down into a sheltered hollow. Across the river the white pans suggest water from afar but one is entirely dry. | Another giant dune (54) would compete with the existing slots and hide the grove. |
| Below the falls | **71 and 63, then 62.** Enter through the missing part of a dark rim to see an island. Beyond it the same pale rock is legible in reverse on the two banks: holes in a table, towers in a clearing. Follow one joint into the other. | 76 would repeat the towers. A thermal vent needs its own explanation and material behaviour here. |
| Return to the bay | **91 then 09 with 24.** Walk a line of cut reed beds along their common bank. Compare the regular work of many households with the hooked outer shingle and branching channels beyond it. | 14 alone would look too much like the wet meadows upstream. |

**Siting.** Keep the crossing, falls, cranes and grain mill attached to the water that gives them a purpose. Move the timber settlement with its road and frame yard to the forest run. Pull the middle sheep sheds back from the lane to form working courts. Keep the two harbour stair streets clear by the granaries. A moved street must still work for residents, doorways, gardens and a person on foot.

**Held for later.** A second ground level (67–69, 74, 89), moving support (16, 78), seasonal water or succession (19, 34, 35, 45) would require their own physical systems. The numbers above identify ideas, not a count of finished locations. See [landscapes](LANDSCAPES.md) for the current selection.

</details>
