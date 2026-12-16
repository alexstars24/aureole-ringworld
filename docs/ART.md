# Art direction

Build a plausible country around a single extraordinary sight: the landscape returning overhead. The opposite shore should read as air between two inhabited places. Preserve differences in height, haze and illumination. A flat blue band, a thin halo or uniform lights around the entire circuit loses that scale.

## Distance, light and material

- **Across the ring:** compare a town by day without lamps and after dark with only inhabited windows. Keep the great arches open to the valley. Hold a few sharp stars through clear sky without adding noise to the water or turning the night grey.
- **Walking in:** alternate shelter and long views. Keep the shape of a headland, a pair of keeps and a gallery distinct in silhouette. Let a stair, doorway or rower give the eye a human measure.
- **Within reach:** place joints according to load and grain, stains below ironwork, wear at a hand or foot and a damp margin beside water. Match texture scale across corners. Preserve detail inside a shaded door while the sky is in view. Compare the same surface in motion at two render scales.

## Cloth, wood and motion

The boats have a common mould. The high foredeck holds a coiled line on a loan boat; leave a footwell ahead of a passenger. Shape joints according to the load. The wood grain follows the planks, the pivot goes through the leather at the lock, and both gloves follow the sweep. Resolve the boat's whole silhouette at a distance before adding the close lashings, clinch nails and inlay.

Ash ribs frame scalloped panels. The two halves flex at the yoke; the four lines end at their moving ferrules. In a town, carry the weaving over from the room to the standard above the square. The same gust crosses the trees, water, wing and cloth. The crossbar and canopy rails stay still.

## People and interface

Keep the original block-print traveller and nine resident profiles. Shared dyes, coherent joints, weight on the floor, contact shadow and the same light as surrounding stone bind them to the landscape. Resist extra facial detail that belongs to a different style. First-person sleeves and third-person cloth should agree.

Use the same serif typography, spacing, fine rules and restrained accent from title to atlas. Show only the next useful hint. Check controller focus, captions and a small window with large values. [Controls](../README.md#play) · [Asset credits](../ASSETS.md)

## Banks and inhabited streets

Six original text-to-image studies for Ringworld, 15 December 2026. Sunburst, 1536 × 1024, medium quality. These are **reference images**, not gameplay. In each row, land is on the left and construction is on the right: 01 / 04, 02 / 05, 03 / 06.

![Concepts for chalk, sedge, salt, harbour, cloth yard and gallery](concepts/bank-studies.jpg)

The design question is what a person standing on the ground can read about the next few metres. The comparison below separates decisions taken into the game from details that exist only in a study. Use `node tools/shots.mjs banks captures/banks build=Ringworld.html only=chalk-level,levee-low,salt-walk,coopers,cloth-lane,spire-porch` to see the six corresponding game views. Those are staged cameras in the disk build, not an unbroken walk.

<details>
<summary>Six original prompts, reference features and views for comparison</summary>

### Shared direction

Append this paragraph to each of the six prompts:

> Original, physically grounded environment design for a freely explorable place. A single widescreen location photograph, not a collage or a painted travel poster. This countryside is built along the INSIDE face of an ancient rotating cylindrical strip: the land continues gently upward in the far distance. If sky is visible, one faint, very broad ribbon of distant water and land continues across the high sky, atmospheric blue, never a thin floating ring. Everything here is seen at human scale. Materials must be recognisable by construction, use, edge damage, irregularity and scale, not by a random noise overlay. Restrained colours, realistic light transport and atmospheric perspective, readable shadow detail. No UI, lettering, captions, logos, toy scale, luminous magic or modern equipment.

### 01 · The low chalk road

> A human at normal walking eye level just outside a salt-stained harbour, looking along an exposed chalk littoral. A narrow pale track traverses the LEFT foot of a bank only two storeys high. On the right a sequence of shelving ivory wave-cut pavements, thin empty inlets, low oyster-shaped stacks, pale gravel tongues almost but not quite joined across clear jade pools. Crisp close stratification flakes from the curb onto a ribbon of damp grey shingle. A few contorted windswept pines and fennel tufts, almost no lawn. The track can be followed to a small town one kilometre down the coast, its roofs low against the opening. Three distinct heights of water wear on the same soft stone. Sea-level, silvery broken morning sun, extremely spacious lateral view. A route-finding study: which way can one get to the base of the outcrop on foot? No huge peaks looming behind the lane.

Keep the high cart road and a separate lower, broken shore. Cut real channels, low stacks and ramps into the bed. Thin out trees on the pale pavement. Inspect the line on foot at `chalk-level`, then from the other bank at `chalk-needles`. The outcrops remain much smoother in the game than in the study.

### 02 · Between the mill and the levee

> From the edge of an old mill village at the height of a standing adult, look lengthwise along a crooked earthen levee across a huge nearly flat river plain. On one side a dry abandoned channel full of willow coppice and umber sedge; on the other a patchwork of cut barley, shallow water meadows and narrow flooded borrow trenches. An oxbow glistens behind three long sloping fingers of ochre earth. It is a productive place with differences of only a metre or two that matter: clumps of bulrushes on the margin, a break in the reeds where small hooves have come to drink, a thin strand of shell gravel. A cluster of old russet roofs is partly visible through the willow crowns. Deep late afternoon, low warm side light, clean shadows holding reflected sky. Horizon open. No garden lawns, no alpine backdrop, no endless grid of fields. Frame the gap between exposed mud and dry reed bed so someone could actually walk from here to the water.

Cut the borrow trench on the land side of the raised mill road. Keep the tongues of earth between water and road low, let the reed field follow shallow water and keep the road usable. Inspect `levee-low`, `wet-meadow` and `wet-fingers`. The study is a reference for the section, not a request to tile the whole plain with cereal.

### 03 · The inland mineral pans

> From just above a shoulder of porous limestone, look across the floor of a shallow, expansive endorheic basin. The low crust near the viewer is ivory, cracked into curling dinner-plate-sized scales along a dark wet edge. Three interlocking asymmetrical evaporating pans are divided by scalloped ochre causeways; one holding shallow chalk-turquoise brine, one dry linen-coloured salt, one a faint rust film fed by iron-rich seeps. The outermost lip becomes a wind-scoured apron with small gravel fans and low drifts of sand. An occasional muted olive cushion plant rooted above the brine, no trees or pasture. A foot track at the upper edge loops through a natural breach onto the white floor. Long, very low silhouettes. No monumental peaks, no geological rainbow. Clear near-noon light, dry air with a little dust suspended above distant ground. Show believable transitions from centimetre crust to kilometre-wide land.

Shear the basins along the same fault. A person can cross the sinuous ochre saddle between two wet pans. The western pan is dry. Read salt and iron from height and weathering, not rainbow-coloured water. Inspect `salt-walk`, `salt-rim` and `salt-bend`. The game has no dynamic evaporation or separate fluid simulation.

### 04 · Salt wind and the occupied street

> Eye-level 30mm lens looking diagonally along a dense lane in an old chalk harbour, with the water visible at its far end. Five different frontages sharing the same cheap local stone: a shallow two-bay limewashed workshop sheltering folded sailcloth under a faded blue striped canvas on two cantilevered timber brackets; a narrow steep street-facing gable, pegged rafters and slate verge; a deep recessed loggia with an uneven round arch; a lower eaves-front cottage with its apron mended in mismatched courses. Vary widths and thresholds; street doors open into rooms in use, warm but unlit at midday. Quoins worn at shoulder height, oxide streaks below iron pins, a single earthenware pot, old pale cyan wood shutters. Open stepping space, living residents carrying cloth between actual doors. Architecture is the subject, not costume. A broad inhabited bridge tower rises in the gap between roofs in the distance. No identical storefront modules, no modern shop signs, banners, text or logos.

Separate the cloth hood from the braces that carry it. Open larger workshop bays, preserve passage through each door, and make the worn paving stop at the edge of the occupied lots. Inspect `coopers`, `bay-lane` and `awning-row`. Keep the existing original cast rather than tracing the figures.

### 05 · Wood and wool on a sheltered bench

> Street-level three-quarter view into the shared working court of an upland weaving settlement. Opposite is a wide farmhouse dug into a shallow bank, thick turf roof held by a honey-dark timber verge, deep triangular open gable truss, pale stone gable wall only below the eaves. To the left a taller timber cruck hall, with true load paths, dark diagonal braces and an overhang exposing the rafter ends; to the right an older low workshop of warm lime infill, a hedge of neatly stacked cut timber. A single deep madder drying cloth hanging on a bar clear of the walking aisle. Afternoon light reaches a half-finished standing loom by the window inside the nearest open doorway. Someone takes folded dyed cloth across the yard, a neighbour rests on a wide threshold. Rutted dirt, straw and sparing grass, sheltering cedar windbreak, deep vista beyond. Design the buildings so the trade can be read from the street even without signs. Avoid the same house repeated, over-decoration and decorative nonsense.

Build a broad shaded opening, project the timber frame, hang a dyed length at the side and leave the working loom reachable. Residents work, leave with tied loads and come back. Inspect `cloth-lane`, `loom` and the route in `tools/house-day.mjs`. A parcel is a visible sign of an errand, not a simulated inventory.

### 06 · A gallery above the sluices

> View from the open arched gallery of a mighty limestone water court, slightly above the level where the workers live. A narrow carved stone balustrade turns around the edge of a round terrace, with a broad open landing next to it. Through three tapering octagonal shafts and two deeply recessed half-round arches are the next linked courtyard, a many-storey occupied bridge across a river gorge and a copper-clad council roof oxidised turquoise. In the near bay see the craft of construction: joined wedge stones in the soffit, thin recessed bands, a rain runnel cut into the paving, paired corbels exactly under the projecting stone walk. Next to a full-height open door an inset wooden rack with a rolled survey, shallow cupboards and a table of stone standard weights. A visitor can identify a route along the gallery, past that table and back into daylight. Natural stone carried by people for centuries; profound scale by repeated small human openings, not endless spires. Soft late morning grazing light. Avoid cliches, floating pieces, theatrical blue shadows and gold palace opulence.

In front of the water offices fit three stone openings, with the central arch over the actual door. Keep the paving, soffit, real piers and the scale of a person readable from below. Inspect `water-court`, `measure-arch` and `spire-porch`. Read the wedge stones in the arches from the pavement. Inside the street ranges, check the thickness of each stair opening and the strip of light left by the moving shutters.

</details>
