# Ringworld changelog

- 2027-01-02 · Codex · Reshape [the Narrows](docs/LANDSCAPES.md#the-narrows) below Cedarholt. The river runs past a gravel bar, a broken rock shelf and a forested divide. Rework the shallows, shoreline plants, canopy and daylight together.

- 2027-01-02 · Codex · Rebuild [Cedar Vale](docs/LANDSCAPES.md#cedar-vale-in-play) from its drainage, grade Cedarholt, and share terrain and forest light across the walk and the long view. Rebake the world before building.

- 2027-01-02 · Codex · Ship the current [Maren](docs/ART.md#maren) provisionally. Her likeness remains unresolved. Pause character iteration for the world design discussion.

- 2027-01-01 · Codex · Refit [Maren’s](docs/ART.md#maren) skull, eyes, lower face and ears. Give the swept hair overlapping curved sections and the short tail separate tapered locks. Local static review.

- 2027-01-01 · Codex · Rebuild [Maren’s](docs/ART.md#maren) resting face and eyelids after the previous head was rejected. Reshape the nape and gather the rear hair into a single moving ponytail with separate ends. Local review.

- 2027-01-01 · Codex · Rebuild [Maren’s head and short ponytail](docs/ART.md#maren) from the approved four views. Refit the layered outfit, straighten the resting stance and check that the tail stays behind the neck.

- 2027-01-01 · Codex · Keep [Maren’s](docs/ART.md#maren) approved front and rear views fixed. Revisit only the two side views after the owner rejected their shape. No game change.

- 2027-01-01 · Codex · Keep [Maren’s](docs/ART.md#maren) selected face, hide the offset ponytail in the level front study and prioritize the original rear silhouette for third-person play. Reference work only.

- 2027-01-01 · Codex · Return to a single level frontal [portrait](docs/ART.md#maren) after the profile studies changed Maren’s expression and head angle. Keep the original face and rear hair reference. No game change.

- 2027-01-01 · Codex · Refine [Maren’s](docs/ART.md#maren) portrait brief after the last studies left too much loose hair and a flat profile. Keep the rear view. No game change.

- 2027-01-01 · Codex · Preserve [Maren’s](docs/ART.md#maren) rear hair study and revisit the expression and head contour in profile. The original portrait remains the likeness reference. No game change.

- 2027-01-01 · Codex · Pair [Maren’s](docs/ART.md#maren) original face and calm expression with a neatly combed short mid-height ponytail. Keep freckles subtle. The playable model is unchanged.

- 2027-01-01 · Codex · Allow a simpler tied hairstyle for [Maren](docs/ART.md#maren) while keeping the selected costume portrait for her face. Reference studies only. The game is unchanged.

- 2027-01-01 · Codex · Record the rejection of the entire head in `a329dc7`, including the fixed gaze and excessive hair volume. The neutral pose retains the distortion. Retire the incremental refit approach. The playable file is unchanged. [Finding and next decision](docs/DEVLOG.md).

- 2027-01-01 · Codex · Reshape [Maren’s](docs/ART.md#maren) eye sockets, nose, mouth, jaw and neck together. Settle the chin at rest and check lid coverage against both irises during expressions. [Review and timings](docs/DEVLOG.md). Rebuild from `ed4863a` without a bake.

- 2027-01-01 · Codex · Refit [Maren’s](docs/ART.md#maren) face and neck from several angles, close the lids around the eyes, separate the tied waves and fit the scarf over the shoulders. [Motion and timing checks](docs/DEVLOG.md). Keep Three.js and WebGPU. Reserve [Deep Space](docs/LANDSCAPES.md#world-generation-study) for the world study. No rebake.

- 2027-01-01 · Codex · Fit [Maren’s](docs/ART.md#maren) brow, cheeks, jaw and hairline to the multi-angle studies. Separate hair from cloth lighting, group the moving ponytail into waves and let the loose ends at the temples trail the head. [Field checks](docs/DEVLOG.md). No rebake.

- 2027-01-01 · Codex · Reshape [Maren](docs/ART.md#maren) from front and profile studies. Rebuild the swept hair and ponytail, animate the cheeks, eyelids and mouth together and bring the greeting into sync across both views. [Checks and limits](docs/DEVLOG.md). No rebake.

- 2027-01-01 · Codex · Refit Maren’s face and tied hair from [multiple views](docs/ART.md#maren). Correct handedness, grip, climbing and head movement after swimming. Bring the walking camera closer. Shorten the working agreement. See [checks and limits](docs/DEVLOG.md). No rebake.

- 2026-12-31 · Codex · Load the rig alongside the world, narrow street and branch checks and build distant shells from local vertex sets. Limit queued frames during movement and retain evidence of sustained overload through brief stalls. Rework Maren’s foot roll, weight transfer and arm swing. Add a [sustained movement check](docs/PLAYTESTING.md) and record [timings and limitations](docs/DEVLOG.md). From `a088886` run `npm run build`.

- 2026-12-31 · Codex · Put [Maren](docs/ART.md#maren) in both camera views. Attach the fitted coat, articulated hands and tied hair to the traveller's actions. [Motion checks and remaining issues](docs/DEVLOG.md). From `fd61099` run `npm run build`. No terrain rebake.

- 2026-12-31 · Codex · Revise [Maren’s review method](docs/ART.md#maren) after the standing pose and likeness missed the reference. [Neutral pose, eye and scalp checks](docs/DEVLOG.md) remain local to Blender. Documentation only from `d396d7e`.

- 2026-12-30 · Codex · Open [Maren’s full-figure study](docs/ART.md#maren) in Blender. Keep the existing playable traveller. [Review criteria and open issues](docs/DEVLOG.md) for the local study. Documentation only from `bca60d0`.

- 2026-12-30 · Codex · [Restore continuous green pasture and raise the White Nail](docs/concepts/grass-and-divide.jpg). Remove field-scale blade repeats and patch colouring. Shape the divide above the tarns and retest the glide to the court. [Both moving comparisons](docs/DEVLOG.md) show the hill below target. The reverse run lost frames at the waterline. From `922dad6` run `npm run bake` then `npm run build`.

- 2026-12-30 · Codex · [Differentiate open hills, forest floors and river terraces](docs/concepts/landscapes.jpg) across the ring. Share grass and wave calculations. [Motion tests](docs/DEVLOG.md) still show variable frame times. Round 05 remains in review. From `51e95dd` run `npm run build`. No rebake.

- 2026-12-30 · Codex · [Curve close leaves and separate short grass from broad clumps](docs/concepts/leaf-and-sward.jpg). Share wet shading, skip spent tufts and check rigid buildings independently for the eye and sun. [Moving comparisons and remaining misses](docs/DEVLOG.md). Round 05 stays in review. Defer Unity and continue in WebGPU. Build only from `d2886e3` with the tracked plant and ground assets.

- 2026-12-15 · Codex · Stream tree addresses rather than entire stands, reuse rock surveys, refine [surface grain and geometry](docs/concepts/surface-scale.jpg). Add [a starting point for the next session](docs/HANDOFF.md) and [matched measurements](docs/DEVLOG.md). Fixed-size waterline still below target. Build only from `40a11e0`.

- 2026-12-15 · Codex · [Solid royal island, one field core and sharper surfaces](docs/concepts/court-and-surfaces.jpg). Close column ends, fold individual leaves, reuse distant mesh buffers and skip hidden terrain and grass work. [Measurements and limits](docs/DEVLOG.md). Build only from `a3eb2fe`; field products included.

- 2026-12-15 · Codex · [Rebuild three field crowns](docs/concepts/field-forks.jpg) with measured broadleaf forks, smaller dry sprays and irregular needle whorls. Taper distant twigs, skip unchanged plant uploads and test terrain depth before shading. [Moving results and limits](docs/DEVLOG.md). Build only from `c54c0dd`.

- 2026-12-15 · Codex · [Separate overlapping sprays and fold close foliage along a central vein](docs/concepts/leaf-structure.jpg). Compare one Poly Haven tree without packaging it. Dry valley still below 30 fps. Build only from `11c40ab`.

- 2026-12-15 · Codex · Bring the six plant studies into [living stands and undergrowth](docs/concepts/plant-habitats.jpg). Share meshes, root placement, close contact and distant crown projection. [Review and timing limits](docs/DEVLOG.md). Build only from `e2e922d`; field exports tracked, no terrain or places rebake.

- 2026-12-15 · Codex · Separate land sampling and surface traces from scene assembly. Add a [rebuildable art workshop](art/README.md) and [six isolated plant studies](docs/concepts/herbarium.jpg), with checked geometry, shared materials and an offline viewer. [Review limits](docs/DEVLOG.md). Game build only from `0e7e060`; no habitat replacement or rebake.

- 2026-12-15 · Codex · Filter crop margins, remove painted rows and cracked ordinary soil, keep stalks rooted through distance changes, align nursery paving and filter deck joints. Protect clarity under load. [Before and after](docs/concepts/field-crossings.jpg) · [Tests and limits](docs/DEVLOG.md). Record physical interactions, travel handoffs and sky review in the [roadmap](docs/ROADMAP.md). Build only from `81cfb33`.

- 2026-12-15 · Codex · Remove the height stain and district wash from closed pasture; keep resolvable clumps in flight. [Three versions](docs/concepts/pasture-light.jpg) · [Measurements and open failures](docs/DEVLOG.md). Schedule an engine comparison and four protagonist reviews [after plants](docs/ROADMAP.md#delivery-order). Build only from `f16caca`.

- 2026-12-15 · Codex · Filter distant grass and hillside light by scale, follow drainage and let [Bellhaven](docs/AUDIO.md) rest between complete movements. [Three slope comparisons](docs/concepts/pasture-drainage.jpg) · [Moving tests and limits](docs/DEVLOG.md). Build only from `8f5cd7c`.

- 2026-12-15 · Codex · Replace the short basal disc and kilometre-wide grass system with shared tufts, overlapping ranges and filtered low cover. [Comparison](docs/ART.md#grass-scale-review) · [Moving tests and limits](docs/DEVLOG.md). Schedule background music for round 20. Build only from `5b76730`.

- 2026-12-15 · Codex · Move camera and contact ahead of landscape studies. Clear the empty-hand view, extend scenery checks to full orbit and protect the near plane at wide aspect ratios. [Tests](docs/DEVLOG.md) · [Delivery order](docs/ROADMAP.md#delivery-order). Build only; no rebake from `3f1100d`.

- 2026-12-15 · Codex · Retain more image detail during travel, filter thin court inlays and moving shadows, and compare slow edge motion on both axes. [Round 01 results and remaining issues](docs/DEVLOG.md) · [Delivery order](docs/ROADMAP.md#delivery-order). Build only; no rebake from `596c103`.

- 2026-12-15 · Codex · Hand distant trees over without a one-frame silhouette swap, refresh both near shadow maps on a stride, and preserve coloured transmission through air. Skip resolved-out ground detail and unused bank traces. Four fixed-resolution views remain below 30 fps. [Motion checks](docs/ART.md#motion-and-ground-contact) · [Measurements](docs/DEVLOG.md). Run `npm run build`; no rebake from `e349340`.

- 2026-12-15 · Codex · Stop the Hanging Nursery ramp at the landing. Keep low cover across roadsides and dry fringes, preserve tree fans and vertical planting bands, and stabilise the light grid on ascent. [Moving checks](docs/ART.md#motion-and-ground-contact) · [Results and remaining issues](docs/DEVLOG.md). No terrain rebake from `2d9b888`.

- 2026-12-15 · Codex · Batch vegetation work, reuse terrain uploads, trim shadow casters and spread optional shadow updates. Add an adaptive pixel reserve and report slow moving views separately from fixed-size checks. [Measurements and limits](docs/DEVLOG.md) · [Priorities](docs/ROADMAP.md). No rebake from `061debe`.

- 2026-12-15 · Codex · Cut the galleries beneath the original plain. Share dry margins across soil, planting, rocks and footsteps, break up repeated exposed grain and keep water readable from above. Walk through low brush without losing solid trunks. Embed the supplied temporary Bellhaven loop. [Field comparisons](docs/ART.md#field-comparisons) · [Checks](docs/DEVLOG.md). From `0d56765`, run `npm run bake` then `npm run build`.

- 2026-12-15 · Codex · Keep shallow water visible from the bank and above while preserving submerged detail on a dive. Reshape scoured beds and gravel bars, break up distant wave trains and carry aeration down the spring steps and through falling water. [Comparisons](docs/ART.md#moving-water) · [Checks](docs/DEVLOG.md). From `17da4a6` run `npm run bake` then `npm run build`.

- 2026-12-15 · Codex · Separate planting updates from scene assembly. Cut the royal lawns and village verges without thinning the grass. Replace repeating spikes with curved stands that retain width from above, break up grid repeats, carry small groves through the distant cuts, weather masonry by course, and give logs, hanging lamps, shutters, cave roots and mineral growth physical sections. Make lookout rails solid and recover from tight furniture gaps. Expand wall checks and retain walkable thresholds. [Game comparisons](docs/ART.md#pasture-across-distance) · [Checks and limits](docs/DEVLOG.md). No rebake from `b925f21`.

- 2026-12-15 · Codex · Close gaps between flowering stems with low leaves. Carry taller groups over the hill, cut individual capstones without paving joints, and fit branches, arch openings, fences and street fittings to their visible sections. Restore glancing entries at cottages, a terrace and warehouse steps. [Comparisons](docs/ART.md#pasture-across-distance) · [Coverage and limits](docs/DEVLOG.md). No rebake from `f33845a`.

- 2026-12-15 · Codex · Separate rooted grass from soil, carry folded bunches across the downs and plant the court verge. Keep distant water from clearing inland hollows, stabilise draw order and separate more woody bases from stone. [Matched views](docs/ART.md#pasture-across-distance) · [Measurements](docs/DEVLOG.md). No rebake from `0ffe5b7`.

- 2026-12-15 · Codex · Carry grass clumps farther, follow seasonal drainage and soften habitat transitions. Reshape thorn forks and scrub, separate tree bases from rock placements and check head clearance beside overhangs. Add a 600-position tree/rock review. [Matched views](docs/ART.md#pasture-across-distance) · [Checks and remaining limits](docs/DEVLOG.md). No terrain rebake from `5260c75`.

- 2026-12-15 · Codex · Separate [design judgement](docs/PRINCIPLES.md), [current priorities](docs/ROADMAP.md) and [field checks](docs/PLAYTESTING.md). Judge the whole journey, including why someone might choose a route, how it changes with distance and what happens on return. Documentation only.

- 2026-12-15 · Codex · Adopt [six principles for building the world](docs/ART.md#from-observation-to-a-playable-place). Rework growth and lighting across distance, rock burial, roof edges and supports, the western court and contact at mixed obstacles. Batch the walking checks without dropping later sites after a visual failure. [Matched game views and studies](docs/ART.md#living-ground-and-the-western-court) · [Evidence and open issues](docs/DEVLOG.md). No new terrain bake from `aea8198`.

- 2026-12-15 · Codex · Reduce broad stains without flattening grass, sand and snow. Settle steep lowland soil offline. Seal the Oculus forecourt, route the service walk down the west cliff and match pool stones to their visible surfaces. Fix deflections into trunks and duplicate timber on detail fallback. **Run `npm run bake` before rebuilding.** [Before and after](docs/ART.md#forecourt-and-surface-review) · [Evidence and open defects](docs/DEVLOG.md).

- 2026-12-15 · Codex · Move the exposed field above the Court of the Keys forecourt, keeping the shaft open and the service bearing in place. Wrap stone grain over stair edges, join root flares, correct widening timber and mushroom lip contact, and revise ground colour, tree shadows and wet-bed sampling. [Game comparisons](docs/ART.md#forecourt-and-surface-review) · [Checks and remaining issues](docs/DEVLOG.md).

- 2026-12-15 · Codex · Separate pigment from relief in turf, windblown sand, snow and broken rock. Carry green as well as dry tufts across the middle distance. Narrow the middle shadow filter, retain gaps in tree shadows and stop painting dry gullies wet. [Verification and remaining costs](docs/DEVLOG.md).

- 2026-12-15 · Codex · Route the spiral around the shaft instead of through its ceiling. Share cliff clearance between body and camera, join the main boughs, fold the council roof and anchor upland blades to their contact surface. [Core redesign deferred](docs/ROADMAP.md#now--the-playable-world).

- 2026-12-15 · Codex · Replace the underside of High Downs Oculus with a freestanding field core, split rock keels and a flyable arch. Reshape the Cascade rim, align travel with curved surfaces and close roof and ceiling gaps. See [playable layout](docs/SKY_ISLANDS_DESIGN.md#playable-layout).

- 2026-12-15 · Codex · Fit traveller and camera contact to tapered wood, fractured rock, wall caps, beams and furniture. Rework foliage, turf, snow, karst, bed grain, falls and architectural finishes. Add a [walking-build probe](tools/scenery-review.mjs).

- 2026-12-15 · Codex · Reshape the dry grass table and seasonal tributaries; align granite, thorns, scrub, standing grass and distant light. Add [paired studies and game views](docs/ART.md#dry-grass-table). Re-run `npm run bake`.

- 2026-12-15 · Codex · Review the dry savanna against a new local Sunburst study. Record visual targets only; no runtime change.

- 2026-12-15 · Codex · Shape submerged channels and savanna washes in the terrain bake, revise the Sounding Vaults and water waves, and cache fitted bed detail. Re-run `npm run bake`.

- 2026-12-15 · Codex · Rebuild drainage, river cuts and upper meadow geometry; share the bed survey, pasture growth and triangle sampler. Re-run `npm run bake`.

- 2026-12-15 · Codex · Align banks, shallow relief, shingle and rooted vegetation; revise water motion, cave and meadow transitions, building finishes, fish, contact shadows and startup. Add the [100-item audit](docs/VISUAL_AUDIT.md).

- 2026-12-15 · Codex · Recover overlapping shoulders on the original side of a partition, resolve built-ins before the outer walls and steady middle-distance shadows across zoom and travel. Archive the maintenance-machine proposal; retain current grapple controls.

- 2026-12-15 · Codex · Plan interconnected underground terrain and a two-way exploration test. Documentation only.

- 2026-12-15 · Codex · Randomise fresh landfalls while preserving Continue. Correct steep camera angles, camera release and close shadow anchoring. Sweep scenery during travel, add mushroom crown and gill contact, tighten roofs, ceilings and resident sidesteps, and check grazing paths. Fit both island vaults with supported entrances, inset walls, rotor casings and matching floors. Put defect checks first in the game roadmap; defer the score.

- 2026-12-15 · Codex · Use R alone to hook or release, X/C to reel or pay out, and Space to jump, climb or toggle the wing. Walking away feeds rope up to the edge. Keep Q for observation and pins on the atlas. Update controller equivalents, saved bindings and Reset keys.

- 2026-12-15 · Codex · Let travellers wake a resident, borrow any bed, rest until local evening or morning and return to the aisle. Keep owners off occupied beds and clear their way back.

- 2026-12-22 · maaaxishere111 · Add physical PBD rope collision with thin-wall crest lift, hollow-dome CCD anti-tunneling, wooden floor contact, smooth Catmull-Rom braided hemp rendering, and cliff-edge/mantle/ceiling tether safety.

- 2026-12-15 · Codex · Verify the merged wall and view sweeps, add a browser check for grapple release and resumed walking, and record low-power performance misses.

- 2026-12-21 · Codex & Antigravity · Stop wall crossings and remove competing faces from homes, stairs and vaults. Stabilise sunlight, foliage, cloth and reflections; add ring-wide and room-by-room checks.

- 2026-12-21 · maaaxishere111 · Add a 150 m aiming grapple hook (`Q` + `R`) with 3D pendulum swinging, reel-in (`R`), rope pay-out (`X`), release (`C`), wing-open detach (`V`), brass reticle feedback, and a 3D braided rope and hook renderer.

- 2026-12-15 · Codex · Stabilise turns and distant shadows, separate direct sun from sky and room light, rebuild stair joints and sloping shelter contacts, and give residents and guests usable beds.

- 2026-12-15 · Codex · Separate playable milestones from setting review, repair stair and vault surfaces, share waterfall spray and adjust twilight, waves and household rest.

- 2026-12-15 · Codex · Record open questions about the living harbour, settlement and Maren’s return, with a review order for both authors. Documentation only.

- 2026-12-15 · Codex · Smooth upstream reflections and shallow banks, cut tidal rills, rebuild reed heads and quarry hoists, relax hovering hands and add separate sound levels with quieter footsteps. Run `npm run bake` before rebuilding.

- 2026-12-15 · Codex · Pack buildings and cull unseen plants, fit dome inlays, fix flying gravel and return shadows, align both views with footsteps and restore the water theme with an Irish whistle answer.

- 2026-12-15 · Codex · Agree on an instrumental Celtic and orchestral score, five initial colours and the original Mi–Re–Do–La rhythm. Documentation only.

- 2026-12-15 · Codex · Repair detuned clarinet loops and give the water theme a breathing flute line, open fifths, a dance interlude and a new lower reply.

- 2026-12-15 · Codex · Revoice four airs for woodwinds and harp with supporting strings, keep a shared pulse through each piece and answer the water theme with the sung variation.

- 2026-12-15 · Codex · Replace paired ripple trains with a shared directional spectrum, skip distant refraction copies and cull unused bed, core and waterfall draws.

- 2026-12-15 · Codex · Blend sunlight across all three shadow ranges, stabilise thin edges, skip hidden terrain work, measure moving frame times and agree on editable solo sketches for the score.

- 2026-12-15 · Codex · Steady palace shadows, budget grass and lighting work, distinguish dry tussocks from pasture, follow moving sound sources and play the original airs with sampled instruments.

- 2026-12-15 · Codex · Archive the Presence stage. Steady the travelling camera and starting stairs, give bench vaults a hand plant, fold nearby leaves, and leave real quiet between original Celtic-inspired pieces.

- 2026-12-15 · Codex · Record the vault timing boundary and distinguish existing pull-ups from an unassigned crouch proposal.

- 2026-12-15 · Codex · Document camera failures and review criteria for movement, sound and physical depth. No gameplay changes.

- 2026-12-15 · Astra · Wade down a four-step spring, drift through the hanging lake and glide off its lip. Rebuild island groves, refraction, falls and sound, open the palace crown and let market purchases travel home. No new bake over 9bfc89b.

- 2026-12-15 · Astra · Fly with ordinary movement, look without measuring, explore hooked shallows and broken snow shores, and return to the shutters you left. Rework reflected light, woodland and sound. Run `npm run bake`.

- 2026-12-15 · Astra · Cross from the White Nail on a trimmed wing, measure a landing with the field glass and launch from either end of the rebuilt palace gallery. Align tilted rocks with footing, rework snow and pasture, and refine water reflections. No rebake.

- 2026-12-19 · maaaxishere111 · Remove vertical updraft elevator columns from the sky islands and player flight physics, and ring High Downs Oculus with ten additional floating rock shards (`F-11`–`F-20`) to prepare for future player-built grapple/zipline traversal.

- 2026-12-15 · Astra · Reflect live banks and falling water, temper glare, carve connected kettles and plant the shallows. Clear crosswinds from the wing, rebuild terrace bays and tie the high court together with open vaults. Run `npm run bake`.

- 2026-12-15 · Astra · Couple small waves, drift and wind to movement and lighting. Extend the palace with a walkable east circuit. Parallelise startup, restart in place from the title, stabilise distant light and record the collaborators’ worldbuilding plan.

- 2026-12-15 · Astra · Embed the ring seal as the tab icon so shared builds do not request an absent host icon.

- 2026-12-15 · Astra · Rework sunlight, shadow and deck lighting, raise the island court, carry current over the falls, restore control in lift and let both banks operate the mill bridge.

- 2026-12-15 · Astra · Open both palace galleries and roof gardens, with eight village records, supper seating and four resident workers behind the dais.

- 2026-12-15 · Astra · Crown the island palace with a gilded dome and connect it to the House of the Eight at Crownbridge with timed public petitions, rulings and a bell.

- 2026-12-15 · Astra · Move the sole castle to High Downs Oculus, free the nursery from its stays and return the eight ground settlements to village life.

- 2026-12-18 · maaaxishere111 · Add the pilot sky island archipelago (High Downs Oculus, Needlewater Cascade, and two fragment anchor chains) with enclosed anti-gravity core chambers, 3D ring wind currents, and vertical updraft elevator columns with ceiling hover-lock.

- 2026-12-17 · Astra · Use one shared `main` for development and the GitHub Pages playtest so fresh clones start on the current game.

- 2026-12-16 · Astra · Build and publish the tested game to GitHub Pages from the exploration branch.

- 2026-12-16 · Astra · Carry green pasture into tall golden savanna above Highfold. Match the map, crowns and grass at both distances. Share the sky and wave work and skip hidden soil and interior lighting.

- 2026-12-16 · Astra · Clear flickering sills, steady stairs and coordinate swimming in both views. Open the Court of the Keys, carry water over the spillway and restore meadow and dune colour at distance.

- 2026-12-16 · Astra · Give Bellcaps a folded rim and gills. Grow the planted roofs in courses, clear the public doors of cloth, and fit lanterns and window gardens.

- 2026-12-16 · Astra · Keep bending limbs, bark and three views of each crown on one root. Remove the diagonal shadow that crossed a turning tree.

- 2026-12-16 · Astra · Recover time in the high views without losing the grain. Skip contributions of zero weight and cast opaque house shadows without sampling the façade.

- 2026-12-16 · Astra · Keep timber joints and grain, slate, copper, reed and weathered stone readable on the skyline. Fit the west lights and stop room lamps leaking through solid walls.

- 2026-12-16 · Astra · Carry wind-laid sand, gravel aprons, snow, sward and fractured stone through a change of scale. Test four patches from 42 to 870 m.

- 2026-12-16 · Astra · Root the grass in the visible slope. Give wildflowers folded leaves and separate seed heads, and let pressed grass rise after a boot or hoof has passed.

- 2026-12-16 · Astra · Join the light on water, earth, grass and roads around the circuit. Break up artificial rows of flowers, tufts and reeds.

- 2026-12-16 · Astra · Remove a second sand repeat and stray paving from open country. Stitch land, water and sunlight at changing resolutions and steady the edges of low shadows.

- 2026-12-16 · Astra · Join the tarns to the ice on foot, break up the rock-wall repeat and stop white triangles and bright seams on still water.

- 2026-12-16 · Astra · Remove a dark band and the repeating sand grid. Carry the relief, planted avenues and ten distinct tree forms into the distance without drawing every stem.

- 2026-12-16 · Astra · Let neighbours talk at their doors. Greet one, ask about their work or the district and walk away. Give their tools, steps and voices a place in the sound field.

- 2026-12-16 · Astra · Open a three-level limestone crossing, replace stacked rubble and the dark curtain at the entrance, and give the desert an asymmetric dune field and a sound of its own.

- 2026-12-15 · Astra · Linked townspeople to individual homes, sleep, visits, shared work and stocked counters. The street resumes with the journey.

- 2026-12-15 · Astra · Fit boat planks, oars, riding hands and a flexing wing to actual contact points. Town cloth shares the wind.

- 2026-12-15 · Astra · Ride and leave nine saddled Woolbacks. Follow six-foot prints, stroke a muzzle, return to the same saddle and keep the view clear during travel.

- 2026-12-15 · Astra · Add six traversable landscapes, including a cave stream and a suspended orchard. Link foliage, sound and water to the wind, and replace hanging shorelines.

- 2026-12-15 · Astra · Lower repeated ridges, move Cedarholt, open inhabited lofts, ride or row skiffs, leave tracks, sit, work shutters and approach wildlife. Preserve held movement through flight transitions.

- 2026-12-15 · Astra · Separate current design, the [roadmap](docs/ROADMAP.md) and [development history](docs/DEVLOG.md); index them from [Read](README.md#read).

- 2026-12-15 · Astra · Cut new shores, lake paths and salt pans, open tower rooms, differentiate workshops and schedule shared errands around the eight settlements.

- 2026-12-15 · Astra · Reshape both valleys, document their history, sharpen the sky, fly as the traveller and interact with working wells, lamps and residents.

- 2026-12-15 · Astra · Remove speckled dusk haze on water and sky by integrating the rim shadow.

- 2026-12-14 · Astra · Slide past door frames, keep pins through overflight and add a zoomable street atlas drawn from the playable town, crossing and terrain data.

- 2026-12-14 · Astra · Unify travel steps and controls, remove powered body flight, separate saves and maps from story code, and fix missed taps, map picks, view restoration and idle controller selection.

- 2026-12-14 · Astra · Separate camera and interface code, smooth stops and landings, shorten prompts, and give eight markets local cloth, working counters and visitors. Add the council frontage, patterned floor runners, worn trails, dune ripples and shoreline shingle.

- 2026-12-14 · Astra · Preserve momentum and fresh controls through movement transitions, add first-person hands and articulated rowing, open 18 more interiors with connected gallery stairs, keep ground below floors, and shape the dry basin and glass margins.

- 2026-12-13 · Astra · Open directly into first-person exploration. Restore gravity at the free-flight destination, glide only from height, vault low obstacles, climb onto jetties and sight landmarks through a field glass. Open 418 furnished ground floors, animate streets and herds, add ten rowed skiffs, and correct camera clearance, land generation and save transitions.

- 2026-12-13 · Astra · Consolidated the block-print cast and inhabited valleys into a single Ringworld.html release, keeping the regular save keys and retiring the comparison build.

- 2026-12-13 · Astra · Rebuilt the valleys and settled streets, opened eight households alongside the halls, added their local histories, spatial sound and a third original air, made the block cast standard and checked the roads and roofs.

- 2026-12-13 · Astra · Added a separate playable block-print art study for the traveller and nine resident casts, isolated its saves and extended the in-game pose checks.

- 2026-12-12 · Astra · Unified the traveller and residents, dressed the inhabited streets and harbors, regraded the circuit, connected eleven shelter boards to local histories and the paired chart, and improved movement, acoustics, lighting and visibility costs.

- 2026-12-12 · Astra · Shaped the bridge city and seven falls, gave Maren a planted gait and hill launch, connected local accounts, illustrated both routes and the survey, remixed the score, saved airborne travel and tested a continuous controller journey and twenty-minute rendering load.
- 2026-12-12 · Astra · First playable Two Valleys build: rebaked 24 km world, new traveller, wing, survey, eight public houses, persistent crossing, atlas, controller bindings, original score and local saves.
- 2026-12-12 · Astra · Selected free exploration on a 24 km ring after comparing world concepts and a shared-survey premise. [Design history](docs/DEVLOG.md#archive).
