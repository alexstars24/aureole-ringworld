# Sky islands terrain design

> **Status: Playable floating islands and exterior field core. No updraft lift, island destruction or collapse.**
> The pilot archipelago (`I-01`, `I-02`, `F-01`–`F-20`) and the enclosed bearings and exposed Oculus core are implemented in [sky-islands.ts](../src/ring/sky-islands.ts) and [sky-islands.ts](../src/render/sky-islands.ts); vertical updraft elevators have been removed in favour of physical travel, and core destruction/collapse remain intentionally unimplemented. See [Development log](DEVLOG.md) for measured verification and open items.

---

## Playable layout

The field measurements below supersede the proposal figures in sections 1–4. A chain is a route between separate pieces of rock. Neither major island nor the Hanging Nursery hangs from the rim. The nursery footbridge is for access only.

- **High Downs Oculus** (`I-01`, 10950, +420, 540 m): the western meadow rises into a continuous stone forecourt at 556.8 m. A graded approach turns from the western landing onto the processional axis. Paired planted banks rise behind stone retaining walls. Domed gatehouses frame the path; the outer walks serve the side stairs. The inner branches meet the stairs to the **Court of the Keys** at 559.87 m. Both gates reach the hearing floor at 572.25 m. The four staff lodgings open onto the lane behind the dais. The old vertical opening and spiral are gone. For the service chamber, leave the meadow at (10835, +338), walk west to the ramp, follow it down towards +420, then turn east under the terrace. The gallery floor sits at 518.4 m. The rock beneath the bearing closes the old underside. Two outer stairs lead to covered walks beyond the watch towers. Their eastern ends now climb to a shared cross-gallery at 582.25 m. Two domed lodges have their own broad stairs down to the meadow. A 32.7 m arch on each side joins the lodge to the watch tower above the walking route. Paired inclined ribs brace the central drum against the middle towers. Behind the towers the east gallery opens onto opposed 38 m launch decks with raised lanterns. The outer drum carries eight pierced leaves. The two above the east wall draw in to clear the beacon rooms. The crowned dome reaches about 725 m; the flight-map arrival is at 729 m. The House of the Eight at Crownbridge receives petitions for the crown and displays its replies. It is a public hall, not a second castle.
- **The exposed core (temporary geometry; redesign deferred)** is suspended above the terrace at (10950, +420, 581 m). It faces the west approach between the two stairs. Its entire footprint stays within 25 m of the axis. A single continuous, fluted conductor winds twice around a 10.4 m dark sphere. Follow the narrow gold line to see how the three crossings go over and under one another. The skin stays fixed while the light travels. Empty space is important: no scaffold, cage, tower or extra decks. The separate service bearing remains inside the maintenance vault at (11006, +442, 524.5 m). Its position no longer determines the exterior field. Only that internal bearing turns. [Field sections](../src/ring/lift-engine.ts) drive [rendering](../src/render/field-core.ts), foot support, headroom and camera clearance. Review from both sides, below and at night, not just from the palace.
- **Needlewater Cascade** (`I-02`, 13580, +140, 515 m): a high cirque wraps around the water, with a low outlet saddle. A narrow spring descends 9.53 m in four steps to a 76 m pool. The pool drains through a bent channel between dipping ledges and a gravel bar. The shallow upper stream can be waded. The deep outlet can carry a swimmer into free fall. The lip is 74 m from the centre. The roughly 260 m fall strikes the reservoir below, moving with the wind. Five fragments approach the Oculus from the mountains; another five lead towards the Cascade.
- **Travel:** There is no global wind field or vertical updraft elevator acting on the wing; gliding is strictly energy-limited. Hold forward to cross from the White Nail and ease back on approach to the west meadow. Ten additional floating rock shards (`F-11`–`F-20`) surround **High Downs Oculus** across lower west, north, south, and east tiers to frame the island and provide intermediate landings. The free-flight map also offers both islands by name. Do not infer controls from the early proposals below.
- **Scope:** the cores remain intact. The castle uses the fixed island pose at build time. A moving or falling island would also have to move its architecture, surveyed trees, spring sound sources, benches, collision and map targets.

## 1. Premises and physical benchmarks

> The following sections are the original design study. In particular, its heights, lift routes and movement figures are not instructions for the live build.

### 1.1 Scope locked for this proposal

1. **No reliance on debug flight.** Free flight (`F`) is treated as a developer/debug aid for this design track. Reaching, traversing, and recovering from sky islands must work strictly through terrain routes, gliding, wind/updrafts, climbing/ropes, and Driftwings.
2. **Three terrain archetypes only.** Retain **Oculus (Hollow-Core) Islands**, **Cascade (Hanging-Pool) Islands**, and **Fragment Anchor Chains**. Rim-tethered cable structures are excluded from this pass.
3. **Physical origin.** Buoyancy comes from an **ancient anti-gravity core** embedded inside each major island's interior chamber.
4. **Crash architecture reserved, not implemented.** Data structures, local-space transforms, fragment parentage, and ground impact footprints are designed so that destroying a core can drop an island in a later phase. Phase 1 keeps every island fixed in the `'floating'` state with no destruction or collapse behaviour.

### 1.2 Engine benchmarks

All spatial constraints are calibrated against [const.ts](../src/ring/const.ts) and [player.ts](../src/game/player.ts):

| Parameter | Current value | Terrain constraint |
|---|---|---|
| Ring radius `R` / rim wall height `WALL_H` | `3819.7 m` / `1000 m` | Keep the primary archipelago within **`h = 260–720 m`** (inside the glass rim walls) to avoid near-axis `(s, z, h)` metric compression noted in [Technical design](TECHNICAL_DESIGN.md#rendering-and-performance). |
| Glide forward speed / sink rate | `20.5 m/s` / `1.24 m/s` (**~16.5:1** glide ratio) | Losing `50 m` of altitude covers `~825 m` horizontally in still air. Because banked turns carry momentum, **landable main islands need an open approach diameter of at least `50 m`** with a gentle touchdown slope. |
| Climb trigger slope `climbSlope` | `1.0` (`45°`) | Keep walkable terraces and landing aprons **`< 18°`**; sculpt intentional grip-climbing faces at **`50°–70°`** to avoid ambiguous slip zones around `40°–45°`. |
| Walk / sprint jump reach | `~4.5 m` / `~6.5 m` | Any gap meant to be crossed on foot between ledges or adjacent shards must stay within **`3.0–5.0 m`** with a slight step down. |
| Solar tilt `SUN_TILT` | `35°` | An island at `h = 500 m` casts a ground shadow offset by roughly `700 m`—usable as a natural ground-level clue near roads or water. |

---

## 2. The three terrain archetypes

### 2.1 Archetype A — Oculus Island (hollow-core primary exploration island)

**Role:** Multi-level exploration centerpiece. Avoid flat solid discs; every approach (top, underside, windward, leeward) should offer a distinct route.

#### Cross-section

```text
                       [ Upper terraced meadow (landing apron, slope < 14°) ]
                  ________/                                \________
                /   Upper rim (h +14 to +22 m)      Central oculus   \
               /   ────────────────────────┐      ∅ 22–28 m        ┌───\
  Leeward  →  |  (55°–68° hidden climb)    │   ↑ Vertical updraft ↑ │   | ← Windward cliff
  stair        \___  Underside gallery ____│    [Anti-gravity core] │__/
                   \ (h -8 to -2 m) ──→ entry ─▶    ◈ CORE ◈    ◀──/
                    \_______                 (mid-lower shaft)    /
                            \____   ↓ Open underside throat ↓ ___/
                                 \___ (weathered rock keel) _/
```

#### Quantitative specification
- **Planform:** Asymmetric horseshoe / breached ring, outer diameter **`85–115 m`**, leeward breach width **`20–30 m`** (serving both as a glide funnel and a readable distant silhouette).
- **Thickness:** **`32–45 m`** from the upper overlook down to the underside keel so the mass reads as geology rather than a thin slab.
- **Central oculus:** Diameter **`22–28 m`**—wide enough to enter on a wing from underneath or ride a central updraft straight through the top. Stepped rock shelves line the shaft wall for mid-ascent resting and downward sightlines toward the core.
- **Three playable layers:**
  1. **Dual-tier upper terrace:** Open meadow landing apron (`35 m+` run, `< 14°`) on the approach side, rising `8–12 m` to a weathered overlook on the opposite arc.
  2. **Underside hanging gallery:** Semi-circular covered ledge wrapping half the interior shaft (`4–7 m` wide, `3.5–5.5 m` headroom), linked to a sheltered leeward exterior climb so players can reach the core without performing an underside aerial entry.
  3. **Core chamber:** Suspended in the mid-lower shaft behind three dark load-bearing ribs, emitting a low resonant hum and faint seam light visible from the oculus rim above.

#### Engine mapping
Mirrors the dual-surface pattern of The Sounding Vaults in [strata.ts](../src/ring/strata.ts):
- **Upper `Stratum`:** Main horseshoe mass with an open `oculus` cut (supports turf, trees, and top landings).
- **Lower `Stratum`:** Underside gallery and leeward ledge (provides independent walkable footing and `soffit` clearance).
- **Interior `Masonry`:** Load-bearing ribs and core housing built in island-local coordinates.

---

### 2.2 Archetype B — Cascade Island (hanging-pool visual beacon)

**Role:** Long-range natural landmark visible from kilometres away on the ground—guiding curiosity with falling water and shadow instead of interface markers.

#### Cross-section

```text
                       [ High-altitude condensation basin (depth 1.2–2.2 m) ]
                 _____/ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ \_____
                /  Gentle bank (landing)      Stone weir notch \
               /______________________________(width 6–9 m)_____\
               \     Rock hull (18–28 m)        │                ║ ← Cascade curtain
                \          ┌──────────────┐     │                ║   (drop 200–350 m)
                 \         │ Behind-falls │◀────┘ (wet ledge)    ║   bent by high wind
                  \________│   ◈ CORE ◈   │______________________║
                           └──────────────┘                      ░ ← Lower spray mist
                            (cold sink)                          ░   (natural wind vane)
```

#### Quantitative specification
- **Planform:** Tilted bowl-shaped oval, **`55–75 m × 45–60 m`**. A windward rock ridge shelters a shallow top basin (`28–40 m` across, `1.2–2.2 m` deep, wadeable/swimmable), draining through a **`6–9 m`** weir notch on the low edge.
- **Physical rationale:** Consistent with the cold trunk beneath The Blue Stair ([World](WORLD.md#the-high-downs--highfold)), the cold side of the anti-gravity core condenses moisture from passing air inside the rock mass, feeding the pool continuously without violating water conservation on the ring.
- **Hidden core chamber:** Recessed `12–18 m` behind the weir curtain, reachable either by wading behind the lip from the upper pool or climbing a wet side ledge.
- **Water & cascade rendering:**
  - Use a local water mesh for the top basin rather than modifying the ring-wide 2D `world.water` heightfield.
  - Reuse the segmented parabolic ribbon, `blown()` wind deflection, and `plungeMist` fan approach from Seven Falls in [falls.ts](../src/render/falls.ts). Let the lower half of the 200+ m fall break up and fade into wind-blown mist—saving geometry, avoiding ground-seam artefacts, and giving players a readable wind indicator from afar.

---

### 2.3 Archetype C — Fragment Anchor Chain (inter-island connectors)

**Role:** Stepping stones, glide waypoints, climbing/rope relays, Driftwings perches, and forgiving catch ledges between major islands.

| Subtype | Size (diameter × thickness) | Top slope | Visual & geological character | Gameplay function |
|---|---|---|---|---|
| **Catch pad** | `14–20 m × 5–9 m` | `< 16°` | Flat cleaved slab with sparse turf and moss | Mid-glide rest, stamina recovery, fall recovery |
| **Climb wedge** | `8–14 m × 10–16 m` | `50°–68°` | Angular fractured rock block with stepped joints | Intentional `R` grip-climbing and future rope grapple |
| **Builder rib perch** | `6–12 m × 4–8 m` | Level / slight arch | Exposed dark ceramic rib and brass band fragments | Spatial beacon tracing a major core's field; Driftwings perch |

#### Layout rules
- **Core parentage:** Fragments carry **no independent major core**. Each shard belongs to a parent Oculus or Cascade island (`parentId`) and orbits its periphery (`40–280 m` out) in curved or stepped chains, making the spatial hierarchy readable at a glance.
- **Spacing rhythm:**
  - Climbing / rope chains: horizontal gap `15–35 m`, vertical step `6–18 m`.
  - Glide relay chains: horizontal gap `80–180 m`, vertical step `10–35 m`.

---

## 3. Anti-gravity core & reserved crash architecture

> **Important:** Core destruction, collapse physics, and crash visuals are **out of scope for Phase 1**. The constraints below exist solely to prevent a full rewrite of island geometry and collision when the crash feature is added later.

### 3.1 Self-contained island units

Existing overhangs such as The Hanging Nursery are baked into the single global static batch in [overhangs.ts](../src/render/overhangs.ts). Sky islands must instead be modelled as **self-contained local-space units** so a single pose update can move geometry, collision, water, cascade ribbons, vegetation, and core props together:

```mermaid
flowchart LR
    A["SkyIslandSpec (data)"] --> B["Local-space Geometry & Stratum"]
    A --> C["Local water / cascade / flora"]
    A --> D["CoreNode (anti-gravity core)"]
    B --> E["Runtime Pose (s, z, h, pitch, roll)"]
    C --> E
    D --> E
    F["Reserved Status (Phase 1: floating)"] -.future hook.-> E
    G["Pre-validated ImpactZone"] -.future hook.-> F
```

Proposed schema (design reference only):

```ts
export type IslandArchetype = 'oculus' | 'cascade' | 'fragment';
export type IslandStatus = 'floating' | 'falling' | 'fallen'; // Phase 1: always 'floating'

export interface SkyIslandSpec {
  id: string;
  archetype: IslandArchetype;
  parentId?: string;          // Links fragments to a parent core island for future cascade drop
  anchorPose: { s: number; z: number; h: number; yaw: number };
  status: IslandStatus;
  core?: {                    // Present on 'oculus' and 'cascade' islands
    localPos: [number, number, number];
    radius: number;
    intact: boolean;          // Phase 1: always true
  };
  impactTarget?: {            // Pre-verified safe ground/water footprint
    s: number;
    z: number;
    surfaceKind: 'water' | 'meadow' | 'valley';
    restingH: number;
  };
}
```

For save compatibility in [shelf.ts](../src/game/shelf.ts), future crash persistence requires only an optional `fallenIslands?: string[]` array on `RecordBook`, leaving existing edition 3 saves intact.

### 3.2 Impact footprint siting rules

Every core-bearing island's ground projection (`R_island + 40 m` safety buffer) must remain clear of:
1. All eight settlements and the 216 resident errand routes ([country.ts](../src/ring/country.ts), [errands.ts](../src/ring/errands.ts)).
2. The main circuit road (`roadAt(s)`) and the eleven roadside shelters.
3. Existing multi-level landmarks (The Sounding Vaults, The Hanging Nursery, The Blue Stair, etc. in [formations.ts](../src/ring/formations.ts)).
4. Current GPU frame-time hotspots (especially the dense Crownbridge span).

Prefer open water basins, wide floodplains, or uninhabited high meadows directly underneath so a future crash transforms the site cleanly into a new landmark without breaking navigation.

---

## 4. Candidate pilot archipelago (verified on the 24 km ring)

Cross-checking [atlas.json](../src/assets/atlas.json), [country.ts](../src/ring/country.ts), and [habitats.ts](../src/ring/habitats.ts), the strongest candidate for a first pilot cluster is:

> **The High Downs (`+z` open valley) → Needlewater east basin (`s ≈ 10600–13800`)**

### Why this corridor works
1. **Immediate natural launch points:** Across the valley on the `-z` bank stand the highest elevations on the ring—The White Nail (`s = 10630, z = -1190, h = 634 m`) and The Blue Stair (`s = 11022, z = -934, h ≈ 457 m`). Even before updrafts or rideable Driftwings exist, a player can climb the ridge and glide straight across the `~1.6 km` valley onto the pilot island with the existing 16.5:1 wing.
2. **Clean impact footprints:** Between The Folds (`s = 9110, z = 701`) and The Split (`s = 11945, z = 732`), the `+z` flank (`s = 10200–11500, z = +250–+750`) has no towns, no main road (the road runs along `z ≈ -440`), and no landmarks. Further along, `s = 13400–13900, z = +120–+320` sits squarely over the `720 m`-wide open water of Needlewater, well clear of Crownbridge (`s = 12800`) and submerged Linden (`s = 13500, z = -332`).
3. **Strong cross-ring sightlines:** Visible from Highfold, Crownbridge, the Court of the Keys, and across the opposite arc of the ring—without blocking the starting harbour view at Bellhaven.
4. **GPU headroom:** Open pasture and reservoir water carry lower shading cost than dense forest or town centres.

### Pilot cluster layout (2 major islands + 10 fragments)

| ID | Working label | Archetype | Proposed `(s, z, h)` | Dimensions | Safe footprint below | Role |
|---|---|---|---|---|---|---|
| `I-01` | High Downs Oculus | Oculus | `10950, +420, 510 m` | `∅ 100 m`, oculus `26 m`, thickness `38 m` | Open upland valley (`h ≈ 155 m`) | Primary exploration island; reachable directly by glide from The White Nail (`634 m`). |
| `I-02` | Needlewater Cascade | Cascade | `13580, +190, 480 m` | `66 × 52 m`, drop `~225 m` | Open Needlewater reservoir (`h = 255 m`) | Long-range waterfall beacon over the reservoir; `~2.6 km` from `I-01`. |
| `F-01`–`F-05` | West Approach Chain (5) | Fragment | `s = 10750→10920`, `z = -50→+340`, `h = 350→495 m` | `10–18 m` | River valley & open slope | Stepped approach from The Blue Stair (`457 m`) to `I-01`'s underside gallery and fall catch. |
| `F-06`–`F-10` | Inter-Island Relay Chain (5) | Fragment | `s = 11200→13350`, `z = +450→+260`, `h = 490→540 m` | `12–20 m` | Uninhabited ridge & far lakeshore | Waypoints, updraft relays, and Driftwings perches linking `I-01` and `I-02`. |

### Vertical travel loop

```mermaid
flowchart TD
    S1["Launch A: The White Nail (h = 634 m)"] -->|"Cross-valley glide ~1.6 km"| M1["I-01 High Downs Oculus (h = 510 m)"]
    S2["Launch B: The Blue Stair (h = 457 m)"] -->|"Glide into low approach chain"| C1["F-01..F-05 West Chain (h = 350–495 m)"]
    C1 -->|"Climb / updraft into underside throat"| M1
    M1 -->|"Underside gallery or leeward climb"| K1["I-01 Core Chamber (reserved)"]
    M1 -->|"Oculus updraft -> relay chain"| C2["F-06..F-10 Relay Chain (h = 490–540 m)"]
    C2 -->|"Tailwind glide / Driftwings"| M2["I-02 Needlewater Cascade (h = 480 m)"]
    M2 -->|"Wade / climb behind weir curtain"| K2["I-02 Core Chamber (reserved)"]
    M2 -->|"Leap off return"| E1["Safe landing at Needlewater or Crownbridge"]
```

---

## 5. Original questions before prototyping (historical)

1. **Whitebox scope:** Start with a minimal slice (`I-01` + `F-01`–`F-05` to validate glide arrival and dual-layer traversal from The White Nail), or place `I-02` over Needlewater in the same pass to judge long-range silhouettes?
2. **Core visual language:** Restrained builders' geometry (dark banded ceramic rings, subtle warm/cool seam light, low hum—matching the existing ring architecture) or a more overtly luminous crystalline core?
3. **Surface biome:** Continue the golden-green High Downs pasture and Driftseed on the island tops, or introduce a distinct high-altitude palette (pale moss, cool stone, subterranean Bellcaps)?
4. **First-pass wind coupling:** Test pure static terrain whiteboxes and collision first, or pair the whitebox with a basic vertical updraft inside the `I-01` oculus so the underside-to-rim ascent loop can be playtested immediately?
