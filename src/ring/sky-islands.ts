// Pilot sky island archipelago: three terrain archetypes (Oculus, Cascade, Fragment),
// enclosed ancient anti-gravity core chambers reachable via narrow passages, updraft
// columns, and reserved crash-state hooks. Every island defines geometry in island-local
// coordinates around anchorPose so a future collapse moves mesh, collision, water and flora intact.
import { Stratum, type Section } from './strata.ts';
import { fbm, ss } from './noise.ts';
import { offset } from './country.ts';
import { crosswind, airAt, ringWindAt, type WindVec } from './wind.ts';
import type { Masonry } from './masonry.ts';

export type IslandArchetype = 'oculus' | 'cascade' | 'fragment';
export type IslandStatus = 'floating' | 'falling' | 'fallen';
export type FragmentKind = 'pad' | 'wedge' | 'rib';

export interface IslandPose {
  s: number;
  z: number;
  h: number;
  yaw: number;
  pitch?: number;
  roll?: number;
}

export interface IslandCore {
  /** [ds, dh, dz] relative to anchorPose (enclosed inside the island's interior chamber) */
  localPos: [number, number, number];
  /** Rotating core radius inside the enclosed vault */
  radius: number;
  /** Interior vault radius surrounding the core */
  chamberRadius: number;
  /** Direction vector [dx, dz] pointing from the chamber centre toward the narrow entry passage */
  portalDir: [number, number];
  /** Reserved for future destruction mechanic; Phase 1 stays true. */
  intact: boolean;
  tint: 'warm' | 'cold';
}

export interface IslandPool {
  localS: number;
  localZ: number;
  radius: number;
  /** Water surface elevation relative to anchorPose.h */
  localSurfaceH: number;
  bedDepth: number;
}

export interface IslandCascade {
  /** Run from the pool centre to the outer lip. */
  run: number;
  localH: number;
  dirS: number;
  dirZ: number;
  width: number;
  drop: number;
}

export interface IslandUpdraft {
  localS: number;
  localZ: number;
  radius: number;
  minLocalH: number;
  maxLocalH: number;
  /** Peak upward air speed (m/s) along the column centre */
  lift: number;
}

export interface ImpactTarget {
  s: number;
  z: number;
  surfaceKind: 'water' | 'meadow' | 'valley';
  restingH: number;
}

export interface SkyIslandSpec {
  id: string;
  name: string;
  archetype: IslandArchetype;
  fragmentKind?: FragmentKind;
  parentId?: string;
  anchorPose: IslandPose;
  /** Reserved state for future collapse; Phase 1 remains 'floating'. */
  status: IslandStatus;
  /** Reserved dynamic vertical offset from anchorPose.h (0 while floating). */
  dropOffset: number;
  radius: number;
  core?: IslandCore;
  impactTarget?: ImpactTarget;
  pool?: IslandPool;
  cascade?: IslandCascade;
  updraft?: IslandUpdraft;
}

export interface BuiltSkyIsland {
  spec: SkyIslandSpec;
  /** Walkable strata in island-local height coordinates (world h = pose.h + dropOffset + localH). */
  localStrata: { stratum: Stratum; kind: 'upper' | 'gallery' | 'fragment' }[];
  /** World-space strata registered into Masonry for walking, soffit, and atlas outlines. */
  worldStrata: Stratum[];
}

/** Distance from 2D point (x, z) to line segment (ax, az) -> (bx, bz). */
function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

export const PILOT_ISLANDS: SkyIslandSpec[] = [
  {
    id: 'I-01',
    name: 'High Downs Oculus',
    archetype: 'oculus',
    anchorPose: { s: 10950, z: 420, h: 540, yaw: 0 },
    status: 'floating',
    dropOffset: 0,
    radius: 164,
    // Hidden deep inside the thick NE mountain body; reachable from the oculus hanging gallery via an 18 m cliff passage
    core: { localPos: [56, -15.5, 22], radius: 4.8, chamberRadius: 13.5, portalDir: [-0.93, -0.37], intact: true, tint: 'warm' },
    impactTarget: { s: 10950, z: 420, surfaceKind: 'valley', restingH: 155 },
    updraft: { localS: 0, localZ: 0, radius: 40, minLocalH: -155, maxLocalH: 60, lift: 22 },
  },
  {
    id: 'I-02',
    name: 'Needlewater Cascade',
    archetype: 'cascade',
    anchorPose: { s: 13580, z: 140, h: 515, yaw: 0 },
    status: 'floating',
    dropOffset: 0,
    radius: 86,
    // Enclosed inside a wet behind-the-falls rock vault; reachable via a narrow ledge behind the waterfall lip
    core: { localPos: [-22, -11.5, -15], radius: 3.9, chamberRadius: 10.5, portalDir: [-0.82, -0.57], intact: true, tint: 'cold' },
    impactTarget: { s: 13580, z: 140, surfaceKind: 'water', restingH: 255 },
    pool: { localS: -4, localZ: 0, radius: 38, localSurfaceH: 0.65, bedDepth: 3.3 },
    cascade: { run: 74, localH: 0.45, dirS: -0.78, dirZ: -Math.sqrt(1-.78**2), width: 17.5, drop: 260.8 },
    updraft: { localS: -74, localZ: -56, radius: 44, minLocalH: -255, maxLocalH: 52, lift: 22 },
  },
  // West Approach Chain: bridges The Blue Stair (457 m) into I-01 (540 m)
  {
    id: 'F-01', name: 'West Step I', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-01',
    anchorPose: { s: 10995, z: -420, h: 432, yaw: 0.3 }, status: 'floating', dropOffset: 0, radius: 29,
    updraft: { localS: 0, localZ: 0, radius: 34, minLocalH: -70, maxLocalH: 68, lift: 21 },
  },
  {
    id: 'F-02', name: 'West Step II', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-01',
    anchorPose: { s: 10955, z: -210, h: 462, yaw: -0.4 }, status: 'floating', dropOffset: 0, radius: 24,
  },
  {
    id: 'F-03', name: 'West Step III', archetype: 'fragment', fragmentKind: 'wedge', parentId: 'I-01',
    anchorPose: { s: 10900, z: -15, h: 486, yaw: 0.8 }, status: 'floating', dropOffset: 0, radius: 27,
  },
  {
    id: 'F-04', name: 'West Step IV', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-01',
    anchorPose: { s: 10845, z: 135, h: 506, yaw: -0.2 }, status: 'floating', dropOffset: 0, radius: 32,
    updraft: { localS: 0, localZ: 0, radius: 36, minLocalH: -65, maxLocalH: 68, lift: 21 },
  },
  {
    id: 'F-05', name: 'West Sentinel', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-01',
    anchorPose: { s: 10825, z: 255, h: 522, yaw: 1.05 }, status: 'floating', dropOffset: 0, radius: 22,
  },
  // Inter-Island Relay Chain: links I-01 (540 m) across to I-02 (515 m)
  {
    id: 'F-06', name: 'Relay Shard I', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-01',
    anchorPose: { s: 11460, z: 455, h: 542, yaw: 0.15 }, status: 'floating', dropOffset: 0, radius: 35,
    updraft: { localS: 0, localZ: 0, radius: 38, minLocalH: -90, maxLocalH: 72, lift: 22 },
  },
  {
    id: 'F-07', name: 'Relay Shard II', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-01',
    anchorPose: { s: 11940, z: 415, h: 530, yaw: -0.5 }, status: 'floating', dropOffset: 0, radius: 26,
  },
  {
    id: 'F-08', name: 'Relay Shard III', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-02',
    anchorPose: { s: 12430, z: 355, h: 545, yaw: 0.45 }, status: 'floating', dropOffset: 0, radius: 36,
    updraft: { localS: 0, localZ: 0, radius: 38, minLocalH: -100, maxLocalH: 74, lift: 22 },
  },
  {
    id: 'F-09', name: 'Relay Shard IV', archetype: 'fragment', fragmentKind: 'wedge', parentId: 'I-02',
    anchorPose: { s: 12915, z: 270, h: 532, yaw: -0.9 }, status: 'floating', dropOffset: 0, radius: 28,
  },
  {
    id: 'F-10', name: 'Relay Shard V', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-02',
    anchorPose: { s: 13265, z: 210, h: 520, yaw: 0.25 }, status: 'floating', dropOffset: 0, radius: 24,
    updraft: { localS: 0, localZ: 0, radius: 34, minLocalH: -85, maxLocalH: 66, lift: 21 },
  },
];

// East shoulder of the Oculus. The drawing origin lies west of the shaft.
// Both stair landings clear the 40 m wind column even at the inner rail.
export const court = {
  island: PILOT_ISLANDS.find(q=>q.id==='I-01')!, name: 'Court of the Keys',
  originX: -30, landing: 20, rise: 12.25, stairZ: 44.3, hallX: 120, walkZ: 78,
  rearX:189, wingZ:111, galleryRise:10,
  // Distance from drawing origin, offset either side, radius, shaft height.
  towers: [[78,29,5.3,51],[89,59,7.1,78],[118,59,5.1,54],[147,59,7,91],[164,22,8.3,115]],
} as const;

export function courtSite(){
  const {island,originX,landing,rise}=court;
  const {s,z,h}=island.anchorPose;
  return {s:s+originX,z,h:h+island.dropOffset+landing+rise};
}

export function courtClearing(x:number,z:number){
  return (x>-16 && Math.abs(z)<132) || (x>-91 && Math.abs(Math.abs(z)-court.stairZ)<10)
    || (x<0 && Math.abs(z)<36);
}

function oculusUpperShape(spec: SkyIslandSpec): (x: number, z: number) => Section {
  const { s, z: oz } = spec.anchorPose;
  const [coreS, , coreZ] = spec.core!.localPos;
  return (x, z) => {
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const n1 = fbm(x + s, z + oz, 200, 3, 71);
    const n2 = fbm(x + s, z + oz, 560, 2, 19);
    // True closed ring island matching docs/SKY_ISLANDS_DESIGN.md (no Pac-Man slice):
    // Asymmetric upland mountain ring with a central vertical oculus wind-tunnel shaft (r ~ 27 m).
    const outerR = 114 + 11.5 * Math.sin(ang * 2 + 0.35) + 7.5 * Math.cos(ang * 3 - 0.6) + 11.0 * n1;
    const oculusR = 26.5 + 2.2 * Math.sin(ang * 3 + 1.1) + 1.8 * n2;
    // A buried spur continues under the east towers. Keep the shaft cut
    // independent of the new footprint and retain the west glide saddle.
    // The long east arcade has a broad load-bearing shelf. A rounded
    // rectangular shoulder leaves the west silhouette and bore untouched.
    const spur = 1 - Math.hypot(((x-91)/119)**3,(z/154)**3)**(1/3);
    // Erode the outer lip at two smaller scales. Keep the shaft, landing,
    // and the bed of the castle intact. Both contact and drawing use this cut.
    const fracture = fbm(x+s,z+oz,850,3,114);
    const margin = Math.max(outerR-r,spur*71+5*n1+2*n2);
    const outer = margin + ss(19,0,margin)*(9*n2+8*fracture);
    const edge = Math.min(outer,r-oculusR);
    const rim = ss(0, 14, edge);

    // Dual-tier upper terrace:
    // - SW/W approach saddle stays low & gentle (< 10 deg meadow landing apron, localH = +1.5..+5 m)
    // - NE/E crescent rises cleanly in two natural tiers into a dramatic mountain ridge (+22..+32 m)
    const dir = (x * 0.72 + z * 0.69) / Math.max(25, r); // -1 at SW approach, +1 at NE ridge
    const lowerTier = ss(-0.55, 0.05, dir) * 7.5;
    const upperTier = ss(0.18, 0.78, dir) * 19.5;
    // Slight dip along the SW glide saddle so approaching flyers look straight across into the oculus
    const saddleDip = ss(0.45, 0.92, -dir) * ss(95, 40, r) * 3.2;
    const natural = 2.8 + lowerTier + upperTier - saddleDip + 3.4 * n1 + 1.2 * n2 - (1 - rim) * 3.2;

    // Two graded paths join a quarried bench. Cut into the rock rather
    // than laying a second collidable surface on top of rough ground.
    const path = ss(19,6,Math.abs(Math.abs(z)-court.stairZ))*ss(-61,0,x);
    const apron = ss(87,101,Math.abs(z));
    const bench = ss(-12-13*apron,7-12*apron,x)*ss(145,132,Math.abs(z))*ss(0,8,edge);
    const grade = Math.max(bench,path*ss(62,42,x));
    const high = natural + grade*(court.landing-.13-natural);

    // Dramatic inverted conical mountain keel tapering deep underneath (-72 m beneath the thick ring)
    // while keeping an open underside throat funnel beneath the central oculus!
    const ringCore = ss(0, 38, edge) * ss(oculusR + 2, oculusR + 28, r);
    const outerTaper = ss(0, 34, outer);
    const crag = Math.abs(fracture + n2*.7);
    const spire = Math.pow(Math.max(0, .4 + fbm(x+s, z+oz, 430, 3, 131)), 2);
    let low = -7.5 - ringCore * outerTaper * (26 + 15 * Math.max(0, dir) + 25 * crag + 24 * spire)
              - ss(0, 18, edge) * 9.0 - 7 * n2 - 4 * fracture;

    // Open underside throat flare around the central oculus so gliders can dive under the mountain and shoot up the shaft
    const throat = ss(oculusR + 22, oculusR + 3, r);
    low = low * (1 - throat) + Math.max(low, -14.5) * throat;

    // Hold >= 10 m vaulted headroom above the underside hanging gallery wrapping the NE inner shaft
    const galleryArc = ss(22, 28, r) * ss(54, 44, r) * ss(-0.85, -0.35, ang) * ss(2.35, 1.85, ang);
    low = low * (1 - galleryArc) + Math.max(low, -12.5) * galleryArc;

    // Carve an enclosed ceiling for the narrow cliff entry passage (28,11)->(46,18) & hidden Core Chamber (56,22)
    const passDist = segDist(x, z, 28, 11, 46, 18);
    const passCut = ss(7.2, 3.8, passDist);
    low = low * (1 - passCut) + Math.max(low, -13.5) * passCut;

    const chamberDist = Math.hypot(x - coreS, z - coreZ);
    const chamberCut = ss(20.5, 13.5, chamberDist);
    low = low * (1 - chamberCut) + Math.max(low, -4.5) * chamberCut;

    return { edge, low: Math.min(low, high - 4.5), high };
  };
}

function oculusGalleryShape(spec: SkyIslandSpec): (x: number, z: number) => Section {
  const { s, z: oz } = spec.anchorPose;
  const [cs, , cz] = spec.core!.localPos;
  return (x, z) => {
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x); // hanging gallery wraps NE inner shaft, climbs up at NW end
    const n = fbm(x + s, z + oz, 480, 2, 43);
    const inArc = Math.min(ang + 0.55, 2.38 - ang) * r;
    const band = Math.min(r - 28.5, 48.0 - r);
    const galleryEdge = Math.min(band, inArc) + 1.4 * n;

    // Narrow rock passage (width ~6.4 m) leading from the hanging gallery into the enclosed Core Chamber
    const passEdge = 3.6 - segDist(x, z, 28, 11, 46, 18) + 0.4 * n;
    // Enclosed octagonal Core Chamber floor (radius ~14.5 m) completely sealed from below by deep bedrock
    const chamberEdge = 14.8 - Math.hypot(x - cs, z - cz) + 0.5 * n;

    const edge = Math.max(galleryEdge, passEdge, chamberEdge);
    const inInner = ss(2.0, -2.0, Math.min(segDist(x, z, 34, 13.5, 48, 19) - 4.0, Math.hypot(x - cs, z - cz) - 15.0));
    const climb = ss(1.48, 2.38, ang) * (1 - inInner);
    const high = -24.0 + 32.0 * climb + 2.4 * inInner + 0.6 * n * (1 - inInner);
    // Deep rock belly beneath the enclosed chamber so the core is never visible from below
    const vaultBase = ss(19, 10, Math.hypot(x - cs, z - cz));
    const low = high - 6.8 - 4.5 * ss(0, 11, edge) - 16.0 * vaultBase;
    return { edge, low, high };
  };
}

function cascadeShape(spec: SkyIslandSpec): (x: number, z: number) => Section {
  const { s, z: oz } = spec.anchorPose;
  const pool = spec.pool!;
  const cas = spec.cascade!;
  const [cs, , cz] = spec.core!.localPos;
  return (x, z) => {
    const n1 = fbm(x + s, z + oz, 190, 3, 53);
    const n2 = fbm(x + s, z + oz, 560, 2, 29);
    const oval = Math.hypot(x / 82, z / 64);
    const edge = (1 - oval) * 70 + 7.2 * n1;
    const rim = ss(0, 12.5, edge);

    // Windward NE stone ridge shelters the hanging lake; SW bank stays low and landable
    const ridge = ss(10, 78, x * 0.72 + z * 0.69);
    let high = 4.2 + 21.0 * ridge + 2.8 * n1 + 0.9 * n2 - (1 - rim) * 3.0;

    // Carve top condensation lake basin (diameter ~76 m, depth ~3.3 m)
    const pr = Math.hypot(x - pool.localS, z - pool.localZ);
    const basin = ss(pool.radius + 11, pool.radius - 7, pr);
    const bed = pool.localSurfaceH - pool.bedDepth * ss(pool.radius, 8, pr) + 0.5 * n2;
    high = high * (1 - basin) + bed * basin;

    // Carve wide stone weir spillway notch toward Crownbridge / Needlewater
    const along = (x - pool.localS) * cas.dirS + (z - pool.localZ) * cas.dirZ;
    const perp = Math.abs(-(x - pool.localS) * cas.dirZ + (z - pool.localZ) * cas.dirS);
    const notch = ss(pool.radius - 17, pool.radius - 4, along) * ss(cas.width * 0.72, cas.width * 0.34, perp);
    high = high * (1 - notch) + Math.min(high, cas.localH - 0.67) * notch;

    // Sculpted deep inverted mountain spire underneath Needlewater Cascade; carve enclosed vault behind falls
    const mass = ss(0, 36, edge);
    const centerCone = ss(1.0, 0.12, oval);
    const crag = Math.abs(fbm(x + s, z + oz, 105, 3, 113));
    const spire = Math.pow(Math.max(0, 0.55 + fbm(x + s, z + oz, 64, 2, 149)), 2);
    let low = -7.5 - mass * (26.0 + 34.0 * centerCone + 19.0 * crag + 16.0 * spire) - 4.5 * n2;

    const passCut = ss(5.0, 2.6, segDist(x, z, -46, -28, cs, cz));
    low = low * (1 - passCut) + Math.max(low, -10.0) * passCut;
    const vaultCut = ss(12.5, 9.0, Math.hypot(x - cs, z - cz));
    low = low * (1 - vaultCut) + Math.max(low, -5.0) * vaultCut;
    return { edge, low: Math.min(low, high - 4.0), high };
  };
}

/** Narrow behind-the-falls stone ledge & enclosed Core Vault floor inside Needlewater Cascade. */
function cascadeVaultShape(spec: SkyIslandSpec): (x: number, z: number) => Section {
  const { s, z: oz } = spec.anchorPose;
  const [cs, , cz] = spec.core!.localPos;
  return (x, z) => {
    const n = fbm(x + s, z + oz, 520, 2, 61);
    // Exterior narrow wet ledge hugging the cliff just beside the waterfall curtain, turning inward
    const ledgeEdge = 3.8 - segDist(x, z, -52, -16, -44, -27) + 0.4 * n;
    const tunnelEdge = 3.5 - segDist(x, z, -44, -27, cs, cz) + 0.35 * n;
    const vaultEdge = 11.4 - Math.hypot(x - cs, z - cz) + 0.4 * n;
    const edge = Math.max(ledgeEdge, tunnelEdge, vaultEdge);
    const ramp = ss(-26, -15, z) * ss(8, 0, Math.hypot(x - (-52), z - (-16)));
    const high = -16.8 + 16.5 * ramp + 0.3 * n;
    const vaultBase = ss(15, 8, Math.hypot(x - cs, z - cz));
    const low = high - 5.5 - 12.0 * vaultBase;
    return { edge, low, high };
  };
}

function fragmentShape(spec: SkyIslandSpec): (x: number, z: number) => Section {
  const { s, z: oz, yaw } = spec.anchorPose;
  const R0 = spec.radius;
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const kind = spec.fragmentKind ?? 'pad';
  return (x, z) => {
    const lx = x * c + z * sn;
    const lz = -x * sn + z * c;
    const n1 = fbm(x + s, z + oz, 260, 2, 13 + Math.round(R0));
    const n2 = fbm(x + s, z + oz, 720, 2, 83);
    const rx = kind === 'rib' ? R0 * 1.22 : R0;
    const rz = kind === 'rib' ? R0 * 0.70 : R0 * 0.88;
    const dist = Math.hypot(lx / rx, lz / rz);
    const facet = 5.5 * n1 + 3.0 * Math.sin(Math.atan2(lz, lx) * 3 + yaw * 2);
    const edge = (1 - dist) * R0 + facet;
    const mass = ss(0, R0 * 0.52, edge);

    let high = 1.2 + 1.4 * n1 + 0.5 * n2;
    if (kind === 'wedge') {
      high = -3.5 + 12.5 * ss(-R0 * 0.55, R0 * 0.22, lx) + 1.2 * n1;
    } else if (kind === 'rib') {
      high = 1.6 + 1.9 * ss(7.2, 1.5, Math.abs(lz)) + 0.5 * n2;
    } else {
      high = 0.8 + 2.2 * mass + 0.9 * n1;
    }
    const keel = kind === 'wedge' ? 28 : kind === 'rib' ? 19 : 21;
    const skew = 0.50 + 0.50 * Math.sin(lx * 0.08 + lz * 0.09 + yaw);
    const low = -4.5 - mass * keel * (0.65 + 0.75 * Math.abs(n1) + 0.5 * skew) - 3.0 * Math.abs(n2);
    return { edge, low: Math.min(low, high - 3.2), high };
  };
}

function makeDualStratum(
  origin: { s: number; z: number },
  baseH: number,
  width: number,
  depth: number,
  step: number,
  localFn: (x: number, z: number) => Section,
) {
  const local = new Stratum({ s: 0, z: 0 }, width, depth, step, localFn);
  const world = new Stratum(origin, width, depth, step, (x, z) => {
    const q = localFn(x, z);
    return { edge: q.edge, low: baseH + q.low, high: baseH + q.high };
  });
  return { local, world };
}

/** Build the pilot sky islands and optionally register their collision into Masonry. */
export function buildSkyIslands(masonry?: Masonry): BuiltSkyIsland[] {
  const built: BuiltSkyIsland[] = [];
  for (const spec of PILOT_ISLANDS) {
    const origin = { s: spec.anchorPose.s, z: spec.anchorPose.z };
    const baseH = spec.anchorPose.h + spec.dropOffset;
    const localStrata: BuiltSkyIsland['localStrata'] = [];
    const worldStrata: Stratum[] = [];

    if (spec.archetype === 'oculus') {
      const upper = makeDualStratum(origin, baseH, 438, 342, 3, oculusUpperShape(spec));
      localStrata.push({ stratum: upper.local, kind: 'upper' });
      worldStrata.push(upper.world);
      const gallery = makeDualStratum(origin, baseH, 160, 140, 3.2, oculusGalleryShape(spec));
      localStrata.push({ stratum: gallery.local, kind: 'gallery' });
      worldStrata.push(gallery.world);
      if (masonry && spec.core) {
        const [cs, ch, cz] = spec.core.localPos;
        masonry.add(origin.s + cs, origin.z + cz, spec.core.radius * 1.4, spec.core.radius * 1.4,
          baseH + ch - spec.core.radius, baseH + ch + spec.core.radius, true);
      }
    } else if (spec.archetype === 'cascade') {
      const main = makeDualStratum(origin, baseH, 196, 160, 3.5, cascadeShape(spec));
      localStrata.push({ stratum: main.local, kind: 'upper' });
      worldStrata.push(main.world);
      const vault = makeDualStratum(origin, baseH, 130, 100, 2.8, cascadeVaultShape(spec));
      localStrata.push({ stratum: vault.local, kind: 'gallery' });
      worldStrata.push(vault.world);
      if (masonry && spec.core) {
        const [cs, ch, cz] = spec.core.localPos;
        masonry.add(origin.s + cs, origin.z + cz, spec.core.radius * 1.4, spec.core.radius * 1.4,
          baseH + ch - spec.core.radius, baseH + ch + spec.core.radius, true);
      }
    } else {
      const span = Math.ceil(spec.radius * 2.8);
      const step = spec.radius > 28 ? 3.2 : 2.6;
      const frag = makeDualStratum(origin, baseH, span, span, step, fragmentShape(spec));
      localStrata.push({ stratum: frag.local, kind: 'fragment' });
      worldStrata.push(frag.world);
    }

    if (masonry) {
      for (const s of worldStrata) masonry.strata.push(s);
    }
    built.push({ spec, localStrata, worldStrata });
  }
  return built;
}

// One centreline for the falling ribbons, the disturbance below and the
// listener. Average several seconds of wind over the long drop: the foot
// of the curtain must not follow every gust at the lip instantaneously.
const needle=PILOT_ISLANDS.find(q=>q.cascade)!;
export function cascadeAt(time:number,height=-Infinity){
  const {anchorPose:p,pool,cascade:f}=needle;
  const top=p.h+needle.dropOffset+f!.localH;
  const u=Math.max(0,Math.min(1,(top-height)/f!.drop));
  const t=(Math.sqrt(.0144+3.52*u)-.12)/1.76;
  const reach=f!.run+17.5*t**.72;
  const wind=(airAt(p.s,p.z,time)+airAt(p.s,p.z,time-2)+airAt(p.s,p.z,time-4))/3;
  const side=(crosswind(p.s,p.z,time)+crosswind(p.s,p.z,time-2)+crosswind(p.s,p.z,time-4))/3;
  const ds=10+wind*16,dz=side*ds*.72;
  return {s:p.s+pool!.localS+f!.dirS*reach+ds*t*t,z:p.z+pool!.localZ+f!.dirZ*reach+dz*t*t,
    h:top-u*f!.drop,ds,dz};
}

// The reservoir and outlet form one cross-section. Do not end the
// swimming surface at a circular edge or start the fall inside the cliff.
export function poolSection(spec:SkyIslandSpec,along:number){
  const pool=spec.pool!,fall=spec.cascade!;
  const radius=pool.radius+2.5;
  const chord=Math.sqrt(Math.max(0,radius*radius-along*along));
  const halfWidth=Math.max(chord,along>=0?fall.width*.5:0);
  const h=pool.localSurfaceH+(fall.localH-pool.localSurfaceH)*ss(pool.radius-6,fall.run,along);
  return {halfWidth,h};
}

export function poolCurrent(s:number,z:number){
  const {anchorPose:p,pool,cascade:f}=needle;
  const along=offset(s-p.s-pool!.localS)*f!.dirS+(z-p.z-pool!.localZ)*f!.dirZ;
  const speed=.06+.62*ss(0,f!.run,along);
  return {s:speed*f!.dirS,z:speed*f!.dirZ};
}

/** Local water elevation of the hanging pool; the valley grid is unchanged. */
export function skyPoolAt(s: number, z: number, h: number): number | undefined {
  for (const spec of PILOT_ISLANDS) {
    if (!spec.pool || spec.status === 'fallen') continue;
    const baseH = spec.anchorPose.h + spec.dropOffset;
    const surface = baseH + spec.pool.localSurfaceH;
    if (h < surface - spec.pool.bedDepth - 1.25 || h > surface + 40) continue;
    const ds = offset(s - (spec.anchorPose.s + spec.pool.localS));
    const dz = z - (spec.anchorPose.z + spec.pool.localZ);
    const f=spec.cascade!;
    if(Math.abs(ds)>f.run+f.width||Math.abs(dz)>f.run+f.width)continue;
    const along=ds*f.dirS+dz*f.dirZ;
    if(along< -spec.pool.radius-2.5||along>f.run+1e-6)continue;
    const cut=poolSection(spec,along);
    if(Math.abs(dz*f.dirS-ds*f.dirZ)<=cut.halfWidth)return baseH+cut.h;
  }
  return undefined;
}

export interface UpdraftColumnHit {
  centerS: number;
  centerZ: number;
  radius: number;
  dist: number;
  bottomH: number;
  topH: number;
  speed: number;
}

/** Query whether (s, z, h) lies inside a vertical updraft elevator column (and its exact top ceiling). */
export function updraftColumnAt(s: number, z: number, h: number): UpdraftColumnHit | null {
  let best: UpdraftColumnHit | null = null;
  for (const spec of PILOT_ISLANDS) {
    const u = spec.updraft;
    if (!u || spec.status === 'fallen') continue;
    const baseH = spec.anchorPose.h + spec.dropOffset;
    const bottomH = baseH + u.minLocalH;
    const topH = baseH + u.maxLocalH;
    if (h < bottomH || h > topH + 1) continue;
    const centerS = spec.anchorPose.s + u.localS;
    const centerZ = spec.anchorPose.z + u.localZ;
    const ds = offset(s - centerS);
    const dz = z - centerZ;
    const dist = Math.hypot(ds, dz);
    if (dist >= u.radius) continue;
    if (!best || topH > best.topH) {
      best = { centerS, centerZ, radius: u.radius, dist, bottomH, topH, speed: Math.max(18, u.lift) };
    }
  }
  return best;
}

/** Vertical updraft air speed (m/s) at (s, z, h) from oculus wind shafts and relay thermals. */
export function updraftAt(s: number, z: number, h: number): number {
  let lift = 0;
  for (const spec of PILOT_ISLANDS) {
    const u = spec.updraft;
    if (!u || spec.status === 'fallen') continue;
    const baseH = spec.anchorPose.h + spec.dropOffset;
    const lo = baseH + u.minLocalH, hi = baseH + u.maxLocalH;
    if (h < lo || h > hi) continue;
    const ds = offset(s - (spec.anchorPose.s + u.localS));
    const dz = z - (spec.anchorPose.z + u.localZ);
    const r = Math.hypot(ds, dz);
    if (r >= u.radius) continue;
    const radial = ss(u.radius, u.radius * 0.25, r);
    const vertical = ss(lo, lo + 20, h) * ss(hi, hi - 22, h);
    lift = Math.max(lift, u.lift * radial * vertical);
  }
  return lift;
}

/** Full 3D wind vector (m/s) combining the ring wind field (rim-wall currents, high-altitude
 *  jet streams, geyser thermals) with island-local updraft columns (oculus shaft & relay shards). */
export function fullWindAt(s: number, z: number, h: number, t: number): WindVec {
  const base = ringWindAt(s, z, h, t);
  const localLift = updraftAt(s, z, h);
  // An absent column must not cancel the downdraft beside the glass.
  return { ...base, wh: base.wh + localLift };
}

// Flight-map jumps must not leave a traveller below the selected island.
export function islandView(s:number,z:number){
  const island=skyStations.find(q=>Math.hypot(offset(s-q.p.s),z-q.p.z)<q.r);
  if(!island)return;
  const {p}=island;
  const x=offset(s-p.s),d=z-p.z;
  const royal=p===court.island.anchorPose;
  const aim=royal?court.originX+court.hallX:0;
  const height=royal?189:96;
  return {s,z,h:p.h+height,yaw:Math.atan2(-d,aim-x),pitch:-Math.atan2(height-(royal?73:0),Math.hypot(aim-x,d))};
}

/** Named major sky islands for the field atlas and field glass. */
export const skyStations = PILOT_ISLANDS
  .filter(q => q.archetype !== 'fragment')
  .map(q => {
    const p = q.anchorPose;
    // Named arrivals frame the destination from above a safe landing.
    // A manual map click still takes the traveller to the exact cursor.
    const arrival = q === court.island ? {s:p.s-89,z:p.z-28} : {s:p.s+55,z:p.z+32};
    return {p, r:q.radius+45, name:q.name, arrival};
  });
