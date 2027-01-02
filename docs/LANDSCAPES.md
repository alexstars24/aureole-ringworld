# Landscapes

**Brief.** A place should be attractive before it has a name. Look for a silhouette or reflection that draws someone off the road. What is hidden by the first turn? Is there a second way out that shows the place differently? Compare its colour, light and scale with its neighbours, including the view overhead. Keep a quiet interval between strong sights. Measure surrounding relief afterwards to catch repeated climbs across the circuit.

## World generation study

Use [Deep Space v0.119.0](https://github.com/Eray114514/Deep-Space/blob/bcd7eb1c111cc1a0371e31554d109eca110dd392/.github/readme/shafts.webp) as a world reference. Its [drainage solve](https://github.com/Eray114514/Deep-Space/blob/bcd7eb1c111cc1a0371e31554d109eca110dd392/src/landform/carve.js) establishes trunk valleys before tributaries. Rock resistance and contributing area affect the gradient. [Ground pages](https://github.com/Eray114514/Deep-Space/blob/bcd7eb1c111cc1a0371e31554d109eca110dd392/src/webgpu/world/ground-pages.js) retain distant gullies and woodland edges. [Canopy light](https://github.com/Eray114514/Deep-Space/blob/bcd7eb1c111cc1a0371e31554d109eca110dd392/src/vegetation/understorey-light.js) shares local and stand coverage across surfaces, while [terrain horizons](https://github.com/Eray114514/Deep-Space/blob/bcd7eb1c111cc1a0371e31554d109eca110dd392/src/webgpu/world/land-sky.js) estimate the visible sky in eight directions. [Distant trees](https://github.com/Eray114514/Deep-Space/blob/bcd7eb1c111cc1a0371e31554d109eca110dd392/src/webgpu/world/voxel-trees.js) retain depth from the source mesh. Compare live movement separately from [cinema sampling](https://github.com/Eray114514/Deep-Space/blob/bcd7eb1c111cc1a0371e31554d109eca110dd392/tools/cinema/shutter.js).

## Cedar Vale in play

The [catchment pass](../tools/bake/cedar.ts) runs before street grades and the final [runoff survey](../tools/bake/watershed.ts). The main river stays on its existing course. Flooding inland from the channel orders the hollows by their lowest escape. In the reverse order, each reach gathers the area above it. The outlet, contributing area and resistance of each rib set a target cut. Loose slopes relax towards that profile. These channels are relief. They do not all carry surface water. The logging track, walks, graded plots and Thread Lake remain explicit constraints.

The [sky survey](../tools/bake/horizon.ts) measures the obstructed part of the dome along eight directions, including curvature along the strip. It stores a diffuse integral and directional moments. The [forest lighting](../src/render/forest-light.ts) reads accepted crowns at root and stand scales. These determine needle litter, low grass, the loss of skylight below the canopy, distant transmission and adaptation in the shade. Direct shadows still resolve gaps near the eye.

Compare the same sky and camera with `tools/shots.mjs`. Use `vale-path`, `vale-bank`, `vale-return`, `vale-ravine`, `vale-outlook`, `cedar-ridges`, `timber-street` and a held-out view such as `hill-pasture`. Walk the logging track in both directions with `VALE=1 FIXED=1 SECONDS_RUN=9 node tools/moving-body.mjs previous.html Ringworld.html`. Omit `FIXED` to test normal adaptation. This short section does not cover the entire walk to the river.

## The Narrows

Stand on the inside of the bend below Cedarholt at (7826, 4). Follow the gravel bar towards increasing station, wade out and turn towards the opposite bank. From above, the channel bends around a rock shelf under a saddle between two higher ridges. The connected stretch runs from station 7392 to 8692 with its strongest relief from 7660 to 8280. The changes taper out towards the towpath and the rim.

The [bedrock pass](../tools/bake/narrows.ts) lifts the outside of the bend and cuts tributary gullies before grading. After soil settles, it exposes inclined beds on the high divide. The existing height field controls walking, the waterline, drainage, horizon sampling and tree sites. [Bank vegetation](../src/render/riparian.ts) follows distance and height above water. The gravel, rushes, fern and willow populations stay on fixed sites during a turn. Larger fractured boulders use the same solid geometry as other reaches.

The water and the reflection rays resolve the same oblique waves. The moist layer thins with altitude. [Local exposure and contact shading](../src/render/valley-light.ts) run in daylight within the valley. The rest of the ring retains its normal exposure.

After baking and building, use `node tools/shots.mjs world captures/narrows only=narrows,river-dusk,slip,low-ford,headland,reach,divide,saddle build=Ringworld.html w=1280 h=800`. Compare views at the same sun angle. Check the canopy against the sky, the waterline from both directions and the pass from above. Run `NARROWS=1 SECONDS_RUN=9 node tools/moving-body.mjs Ringworld.html` to walk both ways with the normal controller. Add `FIXED=1` for fixed resolution.

## Reading the country

The [two rivers](WORLD.md#what-the-builders-left) descend in opposite directions from the high basin. Walk upstream by the mills and downstream by the quarries, or reverse the journey. The river, the cart road and the rim should give three different readings of the same place. Use the [field atlas](concepts/field-atlas.jpg) for relief and the road, not for a guarantee of passage.

| Reach | Form and contrast | Reason to leave the main road |
|---|---|---|
| Chalkwater Bay | A low shoreline under pale, cut steps opposite a resistant headland. | Find the lowest continuous shelf between broken inlets. |
| The Cornlands | A working plain, a former meander and narrow raised strips. | Follow the mill levee between shallow cuts. |
| Cedar Vale | Connected shade on one bank, a clearing at Thread Lake on the other. | Cross the gravel bar and see the forest from the water. |
| The High Downs | A green plain rises to a golden savanna across from the White Nail. | Follow the green river margin beneath the spreading crowns, or take the higher line through the seed heads toward the dunes. |
| Crown Gorge | A steep interruption in the river, red slots and a dry basin. | Cross between the two arms of the Split; compare sheltered sand with the exposed edge. |
| The Seven Falls | Wet limestone ledges and isolated saline hollows. | Walk the saddle at the Winnows, or pass behind falling water. |
| The Long Lakes | The broken Red Selvage across from low tongues of gravel. | Follow the ribs at Sawwater to a flooded cut. |
| The Reed Isles | A network of deep bends separated by very little dry land. | Compare the route on a bank with that of a boat. |

## Off the road

These places share coordinates with the field atlas and in-game map. The water bodies, dry routes and woodland breaks are modelled in the ground itself.

- **Alder Water（桤木泽） → The Timber Run（运木道）.** Water between low wooded tongues gives way to a dry seam of light under cedar crowns. The central skid turns at a separate haul road into the joining sheds at Cedarholt.
- **The Folds（叠丘） and The Sisters（双姊湖）.** Long grass backs beside a short climb to paired cold lakes. Snow and steep relief concentrate around the high saddle.
- **Green Well（绿泉）.** A fringe of trees beyond a crescent dune marks a freshwater seep opposite the salt country. Follow the low gravel floor between two dune horns, or climb the long windward ramp to look for the dry crossing between red spurs.
- **Cinder Sound（烬湾）, The Swallows（落水洼） and The Stone Lanes（石巷）.** A breach in a bed of imported filter stone, hollows cut down into a limestone table, then residual towers above a level floor. The ring needs no active volcano.
- **The Reed Shares（苇圩） and The Hook（钩岬）.** A regular working bank opens into a branching delta behind a hooked beach.

## Where two surfaces meet

| Place | What to look for | Return by |
|---|---|---|
| The Sounding Vaults | The dry passage forks up onto an older ledge and back through a narrow return. Three sloping cuts lead down to the stream. Tap the facets at a dry bank. | Look down through a broken roof, walk the upper crossing and swim around the flooded loop. Watch the same light well pass overhead. |
| The Hanging Nursery | A timber footway from the low bank to rows of saplings. Two field housings under the bed flank the drain. | Look through the central opening to find the pond; glide to the other shore or descend by the bridge. |
| High Downs Oculus | From the western meadow see the towers across the paved forecourt. Both paths climb to the same hearing hall. | Fly below the west scarp to see the continuous keel. The two outer launch decks face opposite banks. |
| Needlewater Cascade | A high pool spills into mist above the reservoir. The vault lies behind the fall. | Take the falling water as a bearing to the lower lake or turn back towards the main court. |
| Kettle field (8670, −860) | Seven hollows interrupt the outwash slope. The western pair meet below a breached gravel collar. | Walk the winding dry divide or swim through the submerged neck. Compare the clear gravel shallows with the deeper scoured beds. |
| The Blue Stair | A stream of compressed ice crossing the older snowline. Look along the blue edges of the staggered cracks. | Cross the neck between the tarns and follow the old spillway to the unbroken shoulder. Walking on compressed ice gives more purchase than running. |
| The Keels | Wind exposes ochre fins. Their short, steep faces point the same way. | Follow the oblique cut through their long axes. |
| The Breathers | Three pools above one another, separate lips of warm scale. Watch the pressure pass between them. | Skirt the long, dry shelf on the glass side. |
| The White Orchard | Drowned tree rows cross the shore obliquely. Dark wood gives the old water mark. | Find the one dry cross-bank through the rows. |

Use `node tools/land-cover.mjs` to check the broad mix. Each sample belongs to one class: water, snow, dryland, wetland or potential woodland first, then the remaining open country by local relief. These are estimates of the view from above, not a census of plants, and do not count a second floor twice.

## Test on foot

Limit large climbs to places that earn the view. Check the local rise over a 200 m neighbourhood on dry land, separately from altitude. Inspect the worst slopes from below and across the ring. Reject isolated spikes, straight patch edges, perched water and repeating ridges. Follow a low route across each transition and the map seam. Contrast, curiosity and access decide the selection; flatness is a diagnostic.

[Selection and 100 alternatives](DEVLOG.md#landscape-study) · [Visual references](ART.md#banks-and-inhabited-streets) · [Settlement sites](SETTLEMENTS.md)
