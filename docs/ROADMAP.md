# Roadmap

**What to build next.** A traveller should be able to start anywhere safe, notice something in the distance, reach it and find a place that works up close. A story is not required. This is the delivery order for the game itself, not a list of shipped features.

[Play today](../README.md#play) · [Design and controls](GAME_DESIGN.md) · [Art studies](ART.md) · [Technical design](TECHNICAL_DESIGN.md) · [Visual audit](VISUAL_AUDIT.md) · [Test evidence and handoff](DEVLOG.md)

## Delivery order

**Current work: [06 in Blender](ART.md#maren) alongside [05 in-world review](HANDOFF.md).** The owner opened a dressed, full-length study of Maren. Keep the character out of the game pending review. Track motion stalls, enlarged-looking surface detail and crude forms as parallel problems. Compare a walking approach and an exposed distant slope, not just the isolated plant. The latest [matched frames](concepts/surface-scale.jpg) are evidence for review, not approval. Insist on both equal-pixel comparisons and the actual play budget before declaring the frame goal met.

**01 — first pass delivered for review.** [Motion evidence and remaining limits](DEVLOG.md): keep the west approach cold start, high-load frame times and native detail under review. **02 — camera and contact delivered for review.** [Evidence and limits](DEVLOG.md). **03 — [grass scale](ART.md#grass-scale-review) in review.** The first drainage pass lost too much pasture structure. Compare its successor against both earlier builds. The interim music gaps are separate from the final score in 24. Fixed-resolution slow frames and independent aerial photo comparison remain open. Review [cultivated margins and the lower deck](concepts/field-crossings.jpg) in motion as well. **04 — [six isolated plant samples](ART.md#herbarium-review) cleared for placement.** **05 — [habitat deployment](ART.md#habitat-review) in review.** Review [measured valley forks and the dry crown](concepts/field-forks.jpg) and [the close leaf and sward changes](concepts/leaf-and-sward.jpg) in motion. Inspect contacts, repeated silhouettes, crown changes and fixed-pixel costs in travel to close 05. Continue with WebGPU. The Unity comparison (05A) is deferred indefinitely and does not block the protagonist. The numbered rounds below set the order of work. The topic sections further down are acceptance checks and design constraints, not competing queues. Update the active round, evidence and outstanding failures together; an implementation or a passing test is not visual sign-off. Keep the next round separate until review.

| Round | Delivery and review gate |
| --- | --- |
| 01 | Clarity and motion stability. Compare normal and matched resolution on foliage, paving, shadows and long views. Move the eye and sun separately; record actual pixels, frame times and failures. |
| 02 | Camera and contact. Eye origin, clear empty-hand view, held objects, third-person clearance including the near plane, full pitch sweep and tight spaces. Test walls, ceilings, rock, soft brush, walking, flight and swimming. |
| 03 | Grass and landscape scale. Before changing the field, compare real aerial photography with six Image 2.6 Sunburst studies: matched river panorama, low meadow, savanna, forest valley, summit and returning ring. Walk across the refresh radius and fly both ways. No travelling circle, grass as tall as trees, or empty painted plain. |
| 04 | Plants in isolation. Review reference → Blender source → game model at several distances for conifer, broadleaf, savanna crown, shrub, fern and grasses. No world rollout before review. |
| 05 | Apply approved plants by habitat. Check age, variation, grazing, forest edges, ground contact and frame cost. |
| 05A | **Deferred.** If resumed, rebuild one bounded stretch of the approved habitat in Unity. Use the same meshes, materials, ground data, camera paths, lighting intent and rendered pixels. Keep the web game playable throughout. |
| 06 | Protagonist design and anatomy. Review a consistent multi-view reference set, silhouette, scale, hands, face and neutral body in Blender. Keep the block placeholder in play through this study. Review the dressed figure as a whole before pursuing variants. Check licences before adopting a base mesh. |
| 07 | Protagonist appearance. Hair, clothing, equipment, skin and cloth response. Compare source and game mesh at portrait and walking distance; budget triangles, texture memory and material passes from measurements. |
| 08 | Rig and motion. Check deformation, foot plants, starts, stops, turns and blends between walking, running, jumping, swimming and flight. Review in isolation before integration. |
| 09 | Playable protagonist. Match both cameras, action hands, held objects, shadow and collision to one pose. Test stairs, confined rooms, water entry, mounting, clipping and moving frame cost. |
| 10 | Ecotones across the whole ring. Explain boundaries by drainage, exposure, soils and land use, not bands of colour. |
| 11 | Exposed ground. Remove repeating lines, grid, dirty patches and stretched grain across sand, volcanic slopes, marsh, rock and beds. |
| 12 | Royal island: solid footing, one visible core and fragment retirement brought forward. Review the silhouette, worn terraces, load-bearing details and field animation in motion. |
| 13 | Mountain, cliff and underground structure. Continuous grade over descending caves, flooded routes and real relief. |
| 14 | Rivers, shallows, beds, lake, falls, streams, wetlands and groundwater. Check flow and depth from bank and below. |
| 15 | Architectural parts. Construct backs, undersides, openings and joints as carefully as facades. |
| 16 | Settlements, fields, bridges, docks, hydraulics and roads. Walk the connections to the land. Stage the bridge as a physical action: reach, grip, sustained effort, mechanism travel and release. Check interruption, sound, safe passage and state on reload. |
| 17 | Boats and vehicles. Review build, detail and motion at human scale. Test a land mount and watercraft from ordinary play. Improve access along inhabited shores and across the map. Let a swimmer hail an occupied boat: notice, slow, wait safely for boarding, speak to the operator, request the helm, transfer control and return it. Never require a speed tie or free flight. |
| 18 | Flight creatures. Review anatomy, rig, silhouette and flight. A rideable creature supplies the third travel mode, distinct from the traveller’s own glider. |
| 19 | Land and aquatic animals. Review motion, behaviour and habitat. |
| 20 | Distinctive engineering and final court core art. Does not release the deferred machine proposal. |
| 21 | Light transport and material response, indirect fill, contact, translucency and reflections. |
| 22 | Sky, weather, air, shafts and time of day. Resolve sharp, stable star points. Check the apparent drift of an inertial sky over one 24-minute ring turn from a fixed point on the ground; apply relative rotation only once. Separate stellar glare from atmospheric depth: keep distant ridges readable in backlight. |
| 23 | Exposure, colour and photographic continuity across environments. |
| 24 | Background music rework. Revisit the exploration score, quiet intervals, transitions and uninterrupted playback during travel. |
| 25 | Compare with photography and travel continuously across regions. Check image, sound, movement and frame times together. |

### Deferred engine comparison

Keep editable sources, maps, licence records and portable exports independent of the runtime. If 05A resumes, compare release builds under the same conditions. Separate native and browser results. Measure frame-time distribution, stalls, memory, download and disk size, load time, visual quality in motion, iteration time and the cost of keeping web delivery and team workflows. Record what was omitted from the slice. A faster empty scene is not evidence for a port. Decide whether to stay, investigate further or propose a migration; do not replace the shared game as part of this experiment.

## Now — the playable world

### 1. Fix what breaks a journey

**Continuous release checks.** Choose work by [consequences for the traveller](PRINCIPLES.md#how-to-make-a-decision), not by the number of reports, list order or ease of taking a screenshot. These are concurrent checks, not sequential content releases.

- **Protect access first.** A trapped save, lost control, impassable route or severe frame stall can outrank a widespread visual fault even if rare. Regressions in existing sound, controls or daily life belong here even when expansion is scheduled later.
- **Restore trust across the journey.** In the absence of a blocker, prioritise repeated contradictions: visible solids and false barriers, unstable light, broad grey stains, flat distant cover and arbitrary habitat seams. Investigate the shared cause across places before polishing individual props. Keep one local reproducer and one contrary case.
- **Evaluate the place, too.** A technically clean landscape may still give no reason to look twice. Watch an [unprompted outing](PLAYTESTING.md#two-kinds-of-evidence). Can a visitor recognise a route in reverse, make an informed detour or find a quiet interval worth staying in? Check a muted or reduced-motion journey too. Do not prescribe a particular choice or compensate with more markers.

| Risk | What should happen | How to check |
|---|---|---|
| Start and recovery | Each fresh journey chooses safe ground across the ring. Continue restores the traveller, not a new roll. | Check the first visit, cancelling, starting over twice, resuming on foot, in transit and in the air, and returning to safe ground. No rebuilding the world or resetting preferences. |
| Solids | A wall stops a shoulder, an animal, a rider and a moving tool. A mushroom has a stem, a space beneath the gills and a crown you can land on. Cloth and foliage may yield; masonry cannot. | Approach both sides, corners, undersides and tops. Walk, jump, vault, fly fast, dismount, save and reload. Inspect gates, shutters, stairs, roofs, boats, caves, floating rocks and machinery as well as houses. Compare the visible surface with collision at the same instant. Check that real openings remain usable. |
| Stable picture | Stopping should stop the view. No flashing surfaces, moving seams, shadow jumps or sudden changes in silhouette. | Repeat a fixed eye and sun, then move only the sun, only the eye, then both. Turn slowly, reverse and hold. Check the street, thresholds, paths, palace stairs, west descent, forest floor, reeds, ice, dunes and skyline at three distances. Inspect the differing frames. |
| Camera and body | Look from the eyes in first person. In third person look up past the head, not from the boots. Looking down must not lift the lens into another floor. A passer-by cannot operate the camera. | Sweep both poles at normal and maximum zoom. Test close walls, water, a seated traveller, a moving neighbour, stairs, first/third person, reduced motion and held movement through flight changes. |
| Unfinished surfaces | The underside of a place should stand up to the same inspection as its front. | Follow the western ramp to the lower chamber and look back up at the forecourt. Check load paths, joints and feet of supports. Repeat behind shops, beneath bridges, at waterfall impacts, under roofs and inside caves. Remove abandoned geometry and duplicate faces before adding ornament. |
| Distance continuity | A meadow, tree line or street must remain the same place as the viewer backs away. Preserve height, gaps, light and the proportions of exposed soil and cover as individual shapes merge. | Cross a handoff in both directions, then climb vertically over the same patch. Compare footprints and adjacent steps as well as identical returns. Keep the [nursery landing, wet verge, sand front and grove](ART.md#motion-and-ground-contact) as checks, with an unrelated performance control. |
| Habitat boundaries | Changes in grade, soil, cover, sound and footing should have a local explanation. They need not change at exactly the same point. | Walk and fly both ways across a wet hollow in dry pasture, a forest edge, the snow line and the ring join. Compare with a sharp cut bank and an interior control. Check ground samples, plant density, footfalls and lighting separately. Reject a stripe locked to a region index or a blend that erases a real ledge. |

**Surface and collision review.** Test defect families before isolated assets. Pair an oblique view of the mesh with an approach to the same edge, a landing and a return. Recheck neighbouring objects together: body against tree, wall beside a bench, rock beside shallow water. Preserve the coordinates and a reproducer for each failure. Do not count an untested object as clean.

**Distance review is a world check.** Revisit each surface in the three views (on foot, at an angle across it, then from the opposite slope). Compare the same hill at the same hour: do the stand, breaks in the canopy and lit face stay in the same place? Inspect open grass, cut banks, dunefields, wet ground, snow, roof seams and isolated trees. Keep the 40 fps goal open, particularly the mill stream and the lake. Do not trade grey patches for featureless ground.

**Court and surface review.** [In-game comparison](concepts/court-and-surfaces.jpg). Review the new instrument from both stairways and below; keep the palace solid and the separate Cascade accessible. Judge surface clarity at grazing angles across towns, rock, leaves and grass. Check actual long frames as well as geometry budgets: reducing submitted triangles alone has not established a 30 fps floor.

**Repeatable journey:** keep a controlled 15–30 minute route alongside random starts. Walk from a furnished house through a village, cross a working bridge, follow a stream into the woods, go below ground, emerge to the first clear view of the court, then approach by wing and walk inside. Stop and look back at every change of surface. Repeat in different light and from the reverse direction.

**Performance and architecture apply to every stage.** Each moving view should sustain at least **30 fps** in normal adaptive play. A median is not a pass: revisit every slow site, inspect 95th-percentile intervals and report resolution and first-entry hitches separately. Compare the same moving routes on the same device, in both orders after equal warm-up. At fixed 1920 × 1248 the first target is **40 fps in each scene**, then 60. Record slow frames, first entry, long stays and adaptive play separately. Include dense woodland, crowded streets, palace, pasture and falls. Never trade away a landmark or reduce test resolution to pass. Share the source of shape, time and movement across rendering, physical contact and sound. Profile before adding caches. Load the immediate route first; fill in distant detail without a visible switch or a second simulation.

**Open frame checks.** At fixed pixels repeat `desert-rib,wet-meadow,hill-pasture,waterline` with movement after warm-up. Separate the cost of the paired near shadow updates from terrain shading on the hill; its long-frame tail still needs work. The [last moving survey](DEVLOG.md) is not a sustained frame floor.

## Next — make places convincing

**Order of work after the frame budget.** Verify real contact on both sides of every boundary first: stairs against walls, bridge feet, hillside foundations, buried roots and soft brush beside solid trunks. Include older hand placements. For the visual pass, prioritise **spatial lighting over adding more mid-distance geometry**. Establish separation with light first, then refine ecological succession and spatial organisation against the same exposures. Avoid compensating for missing depth by adding objects indiscriminately.

### 2. Light, depth and materials

Establish a day, dusk and night reference from identical viewpoints. Separate direct sun, sky fill, reflected light and local lamps. A high shore can stay lit after the lower street darkens. Test a shaded face, an interior lit through a door, a sunlit wall and a reflection together before changing exposure. Preserve the curved horizon and distant contrast without a grey veil. Judge quiet and spectacular scenes separately.

Build structural depth before surface wear. From across the valley keep volume, material grain and the large light pattern; across a street keep joints and recesses; at arm’s length add edge wear, wet lines and tool marks. Compare moving views, not concept art alone.

### 3. Land, water and ecology

Follow a continuous transect from wet meadow through seasonally dry grass, drought-tolerant scrub, mixed sand and soil to mobile dunes. Ask where each species can survive, not where one colour fades into another. From across a valley, drainage lines, age groups, outcrops, grazing and paths should organise the open spaces as well as the planted ones.

**Next field pass (not part of the water change):** survey the full circuit by air in matched light, then descend on representative failures and controls. Separate two problems before changing the renderer:

- Trace abrupt grass, bare earth and sand boundaries back through drainage, slope, soil, grazing and stand placement. Reconcile ground and vegetation decisions before tuning colours. Check how a short green sward reads from above; reserve tall and cured stands for sites that support them. A new lake is not a remedy for a broken transition.
- Isolate repeated rows, grey clumps and large-scale pigment breaks on exposed dunes, rock, wetland mud, volcanic ground and submerged beds. Compare relief alone, material, normals and light at several distances against real terrain. Correct shared generators rather than hiding repeats with new layers. Recheck contacts and frame time on the same route.

Keep plains and rolling hills each more extensive than any other single landscape. Let drainage, exposure, soil and erosion shape irregular boundaries. Distinguish green meadow from dry savanna by growth, tree form and ground cover. Test dunes, ice, wooded hills, wetlands and caves from both shores and on foot. Forests need gaps, regeneration, fallen wood and a feeding layer, not repeated trees.

Trace water from spring through pool, mill and falls to the lake bed. Let current, small wind waves, broken reflections, shoreline response and floating bodies agree. No repeated scrolling fronts, bright sheets or flat spray. Use air movement to explain cloth, leaves and ripples, not a continuous noise track.

#### Underground terrain — planned

Build a landscape beneath the surface, not a longer corridor. Start with one drainage basin around The Sounding Vaults. The current two walks and three crosscuts are a starting point, not the whole underground world.

- **Follow the missing river.** A stream disappears into a sinkhole. From a dry entrance, hear it through a crack, cross above it on a remnant of the old riverbed, then descend through a side ravine to find it again. Follow the water out at a spring in another valley. The inlet, drops, pools and outlet must agree in elevation.
- **Let routes overlap and reconnect.** Stack abandoned channels, shafts, ledges, collapse chambers and a living stream at different depths. A shaft can reveal a place long before it offers a way down. Give the traveller a dry detour around a flooded passage, a loop back to familiar ground and a second way to the surface. Keep side discoveries off the main crossing.
- **Make each system recognisable.** Try a root-filled limestone sink, a fractured ice conduit and a cooled lava tube with a broken roof in suitable regions. Vary the shape and behaviour, not just the rock colour. Let daylight die away around bends; use water sounds, high-water marks, changes in stone and roots to help people find their way back.
- **Prove the first crossing before expanding.** Walk it in both directions without flight, map pins or a forced underwater dive. Save and return on two floors at the same map position. Check overhead rock, footing, darkness, sound through walls and distant openings from both sides. Measure frame time underground and on the surface above it; keep unseen branches out of the surface rendering budget.

### 4. Buildings, settlements and the crown

Give each settlement a reason for its location, street pattern and materials. Vary homes by household, occupation and repairs. Test foundations, drainage, entrances, upper floors, furniture use and actual access before ornament. Keep the public link at Crownbridge distinct from the royal skyline. Judge the palace from the valley, the glide approach, the arrival court and the passage underneath. A grand silhouette needs recognisable human scale at the door.

## Later — a world worth revisiting

**Later modelling trial, not current work.** Consider the flying creature first for an authored Blender rig. Compare wing articulation, silhouette from below, fold clearance, contact and moving cost against the current model. Repeated vehicle families could share an authored chassis if it improves both close construction and distant recognition. Reuse alone does not require Blender. Keep placement, dynamics and variants in the game.

### 5. People, movement and physical sound

Follow a household through work, conversation, sleep, absence and reload across all eight villages. Explain a quiet street by where people went. Track wildlife between food, water and shelter. Make posture, grip, planted feet, shadows, footsteps and displaced material agree. Review walking, vaulting, swimming, rowing, riding and gliding in both views. Compare character proportions in play before choosing a new art style. Tie local sound to a moving source and listener; allow silence.

### 6. Discovery, interaction and interface

Let a player learn by observation, use an object and return to see a consequence. Start with a parcel carried from a rack to a working bench, or a mill release uncovering worn mooring stones and a passage. Test interruption, blocked space and persistence. Keep conversation personal, the view free of overhead labels, controls simple and the field glass optical. Make the atlas, prompts and settings agree on one action. Test the keyboard, a single-click trackpad and a controller.

**Retired:** The grapple was removed in a3eb2fe. Verify legacy control labels and saved key swaps separately; the second conversation topic still uses the old grab action.

**Ideas to test, not approved features:** a hand lantern revealing mineral seams; a seasonal underground branch; a return cargo line between previously reached ledges. Prototype one useful journey before adding a binding or an inventory system. A line never holds an island aloft.

## Deferred

**Distinctive assets.** Trial reference-led Blender modelling on a flying animal, then consider reusable vehicles, the core and exceptional architectural pieces. Compare silhouette, contact, motion, LOD cost and reuse against a procedural version before commissioning a set. This does not release the hold on the core redesign.

### 7. Music

Keep the temporary Bellhaven loop separate from the [score brief](AUDIO.md#score). Return to composition last. Compare complete performances with the collaborators: sparse exploration cues separated by real quiet, a simple recurring melody, Celtic colour within an orchestral palette, no vocals. This does not defer physical sound fixes.

### Ark maintenance machines — collaborator proposal, on hold

Record only. This is not established lore, a combat milestone or permission to build assets. Keep the following constraints together if the authors reopen the proposal.

- **Origin.** In this proposal the ring was a human-built ecological ark and automated way station. Its sealed machines outlasted the industry that built them. The roughly 4,200 inhabitants of eight settlements and the Court of the Keys understand the science but remelt old metal, use wood-fuel lamps at home and hand-wind small hydroelectric instruments at locks and monasteries. No new heavy industry, aliens, magic or cyberpunk styling.
- **Work before conflict.** A passer-by can watch safely. Consider clearing sluice silt and patching joints, cleaning and aligning collectors, sounding shafts and bridge piers for fractures, or sealing a restricted lift core. Only deliberate sabotage or crossing a restricted boundary warrants a warning and defensive use of the same tool. No roaming enemy spawns or human-shaped fighters.
- **Construction.** Read the job from the silhouette. Match the court's weathered ivory limestone and carved marble, verdigris copper, worn gilded brass, smoked bronze and forged iron. Reserve blue glaze, amber light and optical glass for accents. Show bevels, fasteners, gear trains, hoses and wear at contact. Use textured or baked PBR maps for surface colour, roughness, metal and relief. Trace every moving load through real bearings, trunnions, brackets, chains or cylinders. No unsupported floating ornaments.
- **Approval sequence.** If resumed, first present two or three original non-humanoid alternatives with work cycles, construction and tool reuse. Wait for the authors to choose before scripting or modelling. Only then prepare one to three editable Blender models with named moving parts, textured GLB exports and multi-angle renders. Review separately in a daylight stone-paved Three.js yard with a 1.75 m reference, distance rings, orbit, zoom and eye-level inspection. Check clearance at rest, throughout maintenance, warning, counteraction and stagger, and between states. No main-game integration at this stage.

## Maintaining this plan

Keep one active milestone. Record reproducible defects, measurements and outstanding checks in the [handoff](DEVLOG.md) and released changes in the [changelog](../CHANGELOG.md). Keep [earlier stage briefs](plans/01-presence.md) as snapshots. Story and setting live in their own documents.
