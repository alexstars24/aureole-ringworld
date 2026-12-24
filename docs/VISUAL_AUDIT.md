# Playable world · visual audit

## 2026-12-15 · implemented locally

This is a review of 100 defects, art observations and engineering risks, not 100 separate bug reproductions. Each number pairs an issue with the implemented change. Where several issues had one cause they share code. The [development log](DEVLOG.md) records test results, remaining limits and performance. The [roadmap](ROADMAP.md) still owns priorities.

### Repeat the visual pass

Build first. This command recreates the **100 views** sampled together. They are a coverage set, not one proof per finding. Inspect the eight bank views in particular at full size. Compare the same lenses before/after, not adjacent random starts.

```sh
node tools/shots.mjs review captures/ground-audit build=Ringworld.html w=880 h=550 only=mill-bed,lake-bed,kettle-bed,gallery-mouth,gallery-eye,gallery-pool,gallery-roof,gallery-high,straw-walk,straw-brow,straw-folds,straw-river,desert-rib,forest-floor-eye,court-approach,court-stairs,mill-stream,lake-glint,reed-beds,court-archive,shore-shelf,reed-bank,fan-bank,bay-shingle,high-lake,sand-rill,ice-bank,delta,tidal-runs,wet-fingers,barley-bank,salt-deposit,green-walk,cinder,dune-road,sluice-eye,sky-shore,flank,exit,basin,mill-toe,river-toe,willow-toe,straw-toe,tailwater-toe,north-toe,tide-toe,gravel-toe,shoal,lake-fins,ice-spur,ice-run,ice-high,ice-lip,ice-light,ice-fall,ice-spine,ice-foothills,keel-road,seed-bank,seed-bridge,seed-bed,seed-below,reed-shelf,reed-spit,shingle-hook,kettle-ridge,low-channel,vault-bridge,alcove,night-arc,quay-day,quay-night,quay-hoist,wood-hollow,wood-road,tarn,windcut,oasis,stone-maze,sink,karst,orchard-high,open-downs,chalk-level,chalk-treads,green-brow,green-folds,wet-meadow,salt-bank,coopers,loom,ledger-row,water-court,court-lane,court-walk,court-night,court-shadow,slot-cross,falls-night
```

Run `node tools/water-motion.mjs Ringworld.html`, `node tools/water-visibility.mjs Ringworld.html`, `node tools/shadow-motion.mjs Ringworld.html captures/audit-shadow` and `node tools/start-over.mjs Ringworld.html` separately. These check motion and continuity rather than art quality.

## Sediment

scene.ts, shore.ts · mill-toe, gravel-toe, mill-bed, lake-bed, kettle-bed

1. Sand grains stretch over 3.6 m tiles → reduce sample pitch.
2. Bright white specks dominate gravel → compress outlier reflectance.
3. Gravel blankets the mill slope → narrow the slope response and reduce grain contrast.
4. Deep quiet shelves read as river gravel → settle fine sediment with depth.
5. Salt basin loses all grain → retain the underlying relief in brine.
6. Fixed midpoint between wet and dry samples → solve signed depth on each crossing edge.
7. Margin, bed and lamp-reeds use different footing → seat on the drawn triangles and resolve water depth after relief.
8. Bed normals stay equally harsh at grazing distance → attenuate subpixel relief.
9. Underwater gloss ignores substrate → carry grain roughness through both passes.
10. Grain mips depend on derivatives inside a conditional shoreline pass → pass local strip gradients to both colour and normal samples.

## Stream stones

bed-stones.ts · mill-bed, kettle-bed

11. Flat foreground gravel lacks silhouettes → expose embedded cobbles.
12. No fine satellite stones around coarse deposits → scatter graded clusters.
13. Stone outlines indistinguishable from printed spots → use asymmetric shoulders.
14. No worn bevel under glancing light → taper rounded upper rings.
15. No orientation along bank → align long axes with contours.
16. Fine stones risk floating above the folded surface → sample triangle height and embed their base.
17. Vertical cut faces unsuitable for loose gravel → reject steep sites.
18. No coarse fraction change with depth → thin deep clusters.
19. A scatter pass can cross a built sill → reject stones inside masonry.
20. Unbounded small-stone tessellation is too expensive → use one local instanced mesh, capped at 1,452 stones before rejection and fade.

## Aquatic plants

pondweed.ts, scene.ts · mill-bed, lake-glint, straw-toe, tide-toe

21. Still-water shoots sway as fast as stream shoots → weight by flow.
22. All shoots share a beat → vary frequency by root.
23. Fold lighting ignores bending → shear normal with leaf.
24. Leaves full green at depth → attenuate by water column.
25. Uniform tip colour within a rosette → vary blade age.
26. Flat cut-out reeds have angular elbows → fold four tapering blades around their midribs.
27. No width change between beds → vary habit by root.
28. Strong currents do not thin growth → reduce stand density.
29. Daughters inherit parent current → sample flow at each shoot.
30. Empty land still runs scatter → skip cells above water.

## Shoals

shoals.ts, app.ts · shoal, lake-fins

31. Open snout and tail sections → close both end rings.
32. Alarm displacement can carry a fish sideways toward a diver → deflect away and turn into the escape.
33. Diving through a school can push fish into bed → bound dive.
34. All fish beat tails together locally → vary cadence per fish.
35. Identical adult size → stable individual scale.
36. Rigid single-plane side fins → articulate pectorals.
37. Forked tail reads as one flat plate → spread lobes in depth.
38. Black eyes have no iris → inset dark pupils in amber rims.
39. Square range pop at school boundary → fade school perimeter.
40. Tail normal ignores body curvature → deform normal with tail.

## Grasslands

scene.ts, land-grain.ts, meadow-cells.ts · straw-walk, straw-brow, forest-floor-eye

41. Dry grass resembles cropped pasture → open gaps by patch.
42. Long seed spikes look like pins → bend and taper culms.
43. Blades grow stiffly upright → fan older leaves outward.
44. Little shadow at the base of the stand → deepen sheath tones.
45. Savanna reads as bare sand at range → carry oriented windrows past the last blade.
46. No visible soil in grazed openings → expose warm root litter.
47. Wet gullies nearly as dry as ridges → expand live vegetation on wet toes.
48. Whole stalks shine white → reduce unresolved head highlights.
49. Individual leaves all share a tuft colour → age-dependent pigments.
50. Stand contrast collapses at distance → preserve broad leaf variation after fine grain retires.

## Vault

overhangs.ts, house-skin.ts, scene.ts · gallery-high, gallery-roof, gallery-eye, gallery-mouth

51. Brown rectangle above green valley → match meadow palette.
52. Roof turf lacks relief at a second scale → combine grass ground with a finer fractured layer, not jointed sod.
53. Exposed soil forms a uniform collar around openings → vary with inclination and fold.
54. Grass near mouth resembles evenly spaced needles → confine to pockets.
55. Roof grass ignores slope → estimate roof grades.
56. Wall facets have abrupt brightness jumps → sample shared weather at corners.
57. Regular black bands across limestone → break course spacing.
58. Shoreline sediment on the gallery floor reads like a dry field → carry finer deposits and actual wet relief into the gallery.
59. Ceiling has a uniform rusty cast → introduce cooler mineral variation.
60. Low limestone has the finish of dry rock → vary roughness below the seep line.

## Built fabric

house-skin.ts · court-stairs, court-archive, court-approach

61. Lime finish has uniform gloss → expose aggregate in worn patches.
62. Steps and walls share pore pitch → finer treads.
63. Stone paving has no mineral hue variation → weather tint.
64. Too much contrast in distant carved blocks → filter scan gain.
65. End grain loses almost all fine relief → retain a close cut-specific pore response.
66. Timber colour changes but sheen barely follows grain → link roughness to fibres.
67. Oxidised metal as reflective as clean fittings → reduce metallic response in patina.
68. Metal patina repeats one weather channel twice → separate stain and lichen.
69. Blue glaze has flat specular response → vary glaze roughness.
70. Painted window lead vanishes to clear glass → conserve distant coverage.

## Terrain filtering

ground-cover.ts, scene.ts · desert-rib, reed-beds, straw-folds

71. Cracked dry ground under wet reeds → sort mud, sand and gravel by local exposure.
72. Forest debris carries into worked plots → retire relief on the built mask.
73. Sheltered fragments receive an extra additive weight → allocate lag within the remaining ground fraction.
74. Grazing sand ridges sparkle → footprint filter normal.
75. Distant snow sheen carries high-frequency flutes → retire grain with projected footprint.
76. Broad dune relief washed out with ripples → separate macro slope.
77. Same tuft pitch in snow and grass → vary by deposit.
78. Submerged banks retain dry canopy grain → fade it with immersion.
79. Fixed-width wet stripe despite differing drainage → tie retention to grade and marsh shelter.
80. Rubble competes with forest floor → partition duff.

## Surface dynamics

water.ts, water-light.ts, scene.ts, sky-islands.ts · water-motion

81. Short repeating facet field → independent spectral domains.
82. Dominant swell fronts remain coherent too far → split the strongest pair into neighbouring frequencies.
83. Orbit exaggerated by coordinate shear → use physical excursion.
84. Swimmer suppresses nearby boats → per-source cooldown.
85. A rower cannot register two simultaneous weaker impulses → keep discrete steps and strikes out of the continuous-source throttle.
86. Shallow pulses travel as in deep water → sample bed clearance.
87. Impact phase locked to envelope → separate group velocity.
88. Impact centres continue straight through changing flows → integrate from birth using the midpoint current.
89. Local impacts have no broad displacement → lift the surface with the pressure pulse.
90. Island pool lacks corresponding lift → share pressure displacement.

## Frame stability and startup

shadows.ts, app.ts, scene.ts, masonry-kit.ts, errands.ts

91. Contact budget follows insertion order → select nearest receivers.
92. Other floors consume near shadow slots → rank in three dimensions.
93. Twelfth contact switches abruptly → fade near overflow boundary.
94. Remote contacts uploaded beyond receiver range → reject by reach.
95. Terrain survey waits for unrelated setup → start with world data.
96. Renderer and asset startup serialised → overlap independent work.
97. Bare scene compilation misses the final passes → warm the actual render path.
98. No way to isolate load stalls → mark startup stages.
99. Temporary face arrays during construction → index consecutive vertices.
100. Repeated path clearance tests for shared lattice edges → reuse village-local results.
