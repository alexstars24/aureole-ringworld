// Pilot sky island archipelago: three terrain archetypes (Oculus, Cascade, Fragment),
// enclosed ancient anti-gravity core chambers reachable via narrow passages, and reserved
// crash-state hooks. Every island defines geometry in island-local coordinates around
// anchorPose so a future collapse moves mesh, collision, water and flora intact.
import { Stratum, type Section } from './strata.ts';
import { fbm, ss } from './noise.ts';
import { offset } from './country.ts';
import { crosswind, airAt } from './wind.ts';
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
  /** Finished deck, relative to the spindle centre. */
  floorY:number;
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

// Vault dimensions in the core frame. The shaft outside the chamber
// stays open; the entrance is the one facet with a raised lintel.
// The portico continues into the rock. Door sills and the individual
// piers share the footings below with the visible frame.
export const foundationDepth=4;
export function vaultSection(core:IslandCore){
  const [x,z]=core.portalDir,angle=Math.atan2(z,x),radius=core.chamberRadius;
  return {angle,px:Math.cos(angle),pz:Math.sin(angle),radius,floorY:core.floorY,roofY:8.8,
    wallT:2.4,lintelY:.2,halfW:3.1,frame:.32,depth:1.4,stations:[radius+2,radius+9,radius+16]};
}

function vaultContacts(body:Masonry,spec:SkyIslandSpec){
  const core=spec.core!,p=spec.anchorPose,[x,y,z]=core.localPos;
  const X=p.s+x,Y=p.h+spec.dropOffset+y,Z=p.z+z,r=core.radius;
  const {angle,px,pz,radius,floorY,roofY,wallT,lintelY,halfW,frame,depth,stations}=vaultSection(core);
  // Swept envelopes of the rotating hoops. Do not fill the entire
  // chamber to the height of the spindle.
  body.add(X,Z,1.4*r,1.4*r,Y-r,Y+r,true);
  for(const [arm,level] of [[1.58,.24],[1.08,.54]]){
    const high=r*level+.38;
    body.add(X,Z,arm*r*2,arm*r*2,Y-high,Y+high,true);
  }
  const flat=Math.cos(Math.PI/8),outer=radius+wallT;
  for(let i=0;i<8;i++){
    const a=angle+i*Math.PI/4,mid=(radius+wallT/2)*flat;
    body.beam(X+mid*Math.cos(a),Z+mid*Math.sin(a),wallT*flat,
      2*outer*Math.sin(Math.PI/8),Y+(i?floorY-foundationDepth:lintelY),Y+roofY,a);
  }
  // Four crossing chords cover the octagon without sealing the passage.
  for(let i=0;i<4;i++){
    const a=angle+i*Math.PI/4;
    body.beam(X,Z,2*radius*flat,2*radius*Math.sin(Math.PI/8),Y+floorY-.24,Y+floorY,a);
    body.beam(X,Z,2*outer*flat,2*outer*Math.sin(Math.PI/8),Y+roofY,Y+roofY+.24,a);
  }
  for(const station of stations){
    const cx=X+px*(station+depth/2),cz=Z+pz*(station+depth/2);
    for(const sign of [-1,1]){
      const d=sign*(halfW+frame/2);
      body.beam(cx-pz*d,cz+px*d,depth,frame,Y+floorY-foundationDepth,Y+lintelY,angle);
    }
    body.beam(cx,cz,depth,2*(halfW+frame),Y+lintelY,Y+lintelY+frame,angle);
  }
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
    core: { floorY:-5.92, localPos: [56, -15.5, 22], radius: 4.8, chamberRadius: 13.5, portalDir: [-0.93, -0.37], intact: true, tint: 'warm' },
    impactTarget: { s: 10950, z: 420, surfaceKind: 'valley', restingH: 155 },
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
    core: { floorY:-4.98, localPos: [-22, -11.5, -15], radius: 3.9, chamberRadius: 10.5, portalDir: [-22, -12], intact: true, tint: 'cold' },
    impactTarget: { s: 13580, z: 140, surfaceKind: 'water', restingH: 255 },
    pool: { localS: -4, localZ: 0, radius: 38, localSurfaceH: 0.65, bedDepth: 3.3 },
    cascade: { run: 74, localH: 0.45, dirS: -0.78, dirZ: -Math.sqrt(1-.78**2), width: 17.5, drop: 260.8 },
  },
  // West Approach Chain: bridges The Blue Stair (457 m) into I-01 (540 m)
  {
    id: 'F-01', name: 'West Step I', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-01',
    anchorPose: { s: 10995, z: -420, h: 432, yaw: 0.3 }, status: 'floating', dropOffset: 0, radius: 29,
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
  },
  {
    id: 'F-05', name: 'West Sentinel', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-01',
    anchorPose: { s: 10825, z: 255, h: 522, yaw: 1.05 }, status: 'floating', dropOffset: 0, radius: 22,
  },
  // Inter-Island Relay Chain: links I-01 (540 m) across to I-02 (515 m)
  {
    id: 'F-06', name: 'Relay Shard I', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-01',
    anchorPose: { s: 11460, z: 455, h: 542, yaw: 0.15 }, status: 'floating', dropOffset: 0, radius: 35,
  },
  {
    id: 'F-07', name: 'Relay Shard II', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-01',
    anchorPose: { s: 11940, z: 415, h: 530, yaw: -0.5 }, status: 'floating', dropOffset: 0, radius: 26,
  },
  {
    id: 'F-08', name: 'Relay Shard III', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-02',
    anchorPose: { s: 12430, z: 355, h: 545, yaw: 0.45 }, status: 'floating', dropOffset: 0, radius: 36,
  },
  {
    id: 'F-09', name: 'Relay Shard IV', archetype: 'fragment', fragmentKind: 'wedge', parentId: 'I-02',
    anchorPose: { s: 12915, z: 270, h: 532, yaw: -0.9 }, status: 'floating', dropOffset: 0, radius: 28,
  },
  {
    id: 'F-10', name: 'Relay Shard V', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-02',
    anchorPose: { s: 13265, z: 210, h: 520, yaw: 0.25 }, status: 'floating', dropOffset: 0, radius: 24,
  },
  // High Downs Oculus Surrounding Rock Shards: stepped anchor stones orbiting I-01 for future grapple/zipline routes
  {
    id: 'F-11', name: 'Oculus Skirt I', archetype: 'fragment', fragmentKind: 'wedge', parentId: 'I-01',
    anchorPose: { s: 10720, z: 365, h: 355, yaw: 0.45, pitch: 0.08 }, status: 'floating', dropOffset: 0, radius: 22,
  },
  {
    id: 'F-12', name: 'Oculus Skirt II', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-01',
    anchorPose: { s: 10760, z: 455, h: 425, yaw: -0.35 }, status: 'floating', dropOffset: 0, radius: 25,
  },
  {
    id: 'F-13', name: 'Oculus Skirt III', archetype: 'fragment', fragmentKind: 'wedge', parentId: 'I-01',
    anchorPose: { s: 10780, z: 390, h: 488, yaw: 0.85, roll: -0.07 }, status: 'floating', dropOffset: 0, radius: 19,
  },
  {
    id: 'F-14', name: 'North Drift I', archetype: 'fragment', fragmentKind: 'wedge', parentId: 'I-01',
    anchorPose: { s: 10815, z: 590, h: 515, yaw: -0.65 }, status: 'floating', dropOffset: 0, radius: 24,
  },
  {
    id: 'F-15', name: 'North Drift II', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-01',
    anchorPose: { s: 10945, z: 635, h: 552, yaw: 0.25, pitch: -0.06 }, status: 'floating', dropOffset: 0, radius: 20,
  },
  {
    id: 'F-16', name: 'North Drift III', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-01',
    anchorPose: { s: 11095, z: 650, h: 530, yaw: 1.1 }, status: 'floating', dropOffset: 0, radius: 27,
  },
  {
    id: 'F-17', name: 'South Crag I', archetype: 'fragment', fragmentKind: 'wedge', parentId: 'I-01',
    anchorPose: { s: 10945, z: 225, h: 472, yaw: 0.7, roll: 0.08 }, status: 'floating', dropOffset: 0, radius: 21,
  },
  {
    id: 'F-18', name: 'South Crag II', archetype: 'fragment', fragmentKind: 'pad', parentId: 'I-01',
    anchorPose: { s: 11085, z: 200, h: 510, yaw: -0.5 }, status: 'floating', dropOffset: 0, radius: 23,
  },
  {
    id: 'F-19', name: 'East Key Shard', archetype: 'fragment', fragmentKind: 'wedge', parentId: 'I-01',
    anchorPose: { s: 11245, z: 350, h: 525, yaw: 0.35, pitch: 0.06 }, status: 'floating', dropOffset: 0, radius: 22,
  },
  {
    id: 'F-20', name: 'East Bridge Crag', archetype: 'fragment', fragmentKind: 'rib', parentId: 'I-01',
    anchorPose: { s: 11295, z: 510, h: 558, yaw: -0.75 }, status: 'floating', dropOffset: 0, radius: 20,
  },
];

// East shoulder of the Oculus. The drawing origin lies west of the shaft.
// Both stair landings clear the open shaft even at the inner rail.
export const court = {
  island: PILOT_ISLANDS.find(q=>q.id==='I-01')!, name: 'Court of the Keys',
  originX: -30, landing: 20, rise: 12.25, stairZ: 44.3, hallX: 120, walkZ: 78,
  rearX:189, wingZ:111, galleryRise:10, launchStart:126, launchEnd:164,
  // Distance from drawing origin, offset either side, radius, shaft height.
  towers: [[78,29,5.3,51],[89,59,7.1,83],[118,59,5.1,69],[147,59,7,107],[164,22,8.3,124]],
} as const;

export function courtSite(){
  const {island,originX,landing,rise}=court;
  const {s,z,h}=island.anchorPose;
  return {s:s+originX,z,h:h+island.dropOffset+landing+rise};
}

export function courtClearing(x:number,z:number){
  return (Math.abs(x-court.rearX-court.originX)<12&&Math.abs(z)<court.launchEnd+2)
    || (x>-16 && Math.abs(z)<132) || (x>-91 && Math.abs(Math.abs(z)-court.stairZ)<10)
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
    // Asymmetric upland mountain ring with a central vertical shaft (r ~ 27 m).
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
    // The shelf breaks into a stair of harder beds. Leave solid
    // footings under the galleries, the bore and west meadow uncut.
    const shoulder=ss(0,35,x)*ss(24,0,outer)*
      Math.max(ss(170,184,x),ss(131,145,Math.abs(z)));
    const fault=outer+4*n1+1.6*fracture;
    const benches=4*ss(20,14,fault)+6*ss(12,7,fault)+7*ss(5,0,fault);
    const high = natural + grade*(court.landing-.13-natural)-shoulder*benches;

    // Dramatic inverted conical mountain keel tapering deep underneath (-72 m beneath the thick ring)
    // while keeping an open underside throat funnel beneath the central oculus!
    const ringCore = ss(0, 38, edge) * ss(oculusR + 2, oculusR + 28, r);
    const outerTaper = ss(0, 34, outer);
    const crag = Math.abs(fracture + n2*.7);
    const spire = Math.pow(Math.max(0, .4 + fbm(x+s, z+oz, 430, 3, 131)), 2);
    let low = -7.5 - ringCore * outerTaper * (26 + 15 * Math.max(0, dir) + 25 * crag + 24 * spire)
              - ss(0, 18, edge) * 9.0 - 7 * n2 - 4 * fracture;

    // Open underside throat flare around the central oculus so a folded wing can drop through the open shaft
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
    const dx=x-pool.localS,dz=z-pool.localZ;
    const along=dx*cas.dirS+dz*cas.dirZ,across=dz*cas.dirS-dx*cas.dirZ;
    const cut=poolSection(spec,along);
    const rib=fbm(x+s,z+oz,1850,3,307);
    // Bring the rock to the actual lip under the whole sheet. Otherwise
    // part of the channel floats in space and another part hits the rim.
    const mouth=ss(48,65,along)*ss(23,11,Math.abs(across));
    const edge=(1-mouth)*((1-oval)*70+7.2*n1+2.6*rib)+mouth*(cas.run-along);
    const rim = ss(0, 12.5, edge);

    // Windward NE stone ridge shelters the hanging lake; SW bank stays low and landable
    const ridge = ss(10, 78, x * 0.72 + z * 0.69);
    let high = 4.2 + 21.0 * ridge + 2.8 * n1 + 0.9 * n2 - (1 - rim) * 3.0;

    // Carve top condensation lake basin (diameter ~76 m, depth ~3.3 m)
    const pr=Math.hypot(dx,dz);
    const shore=pr+(3.9*n1+2.2*rib)*ss(12,32,pr);
    const basin=ss(pool.radius+10,pool.radius-6,shore);
    // A gravel fan shoals the north shore. A dipping bed of hard rock
    // crosses the beach and reappears in the water as a broken skerry.
    const fan=ss(22,2,Math.hypot(dx+12,(dz-27)*1.3));
    const ledge=ss(7,1,Math.abs(dx+.54*dz-21+rib*2))*ss(20,7,Math.abs(dz+12));
    const bed=pool.localSurfaceH-pool.bedDepth*ss(pool.radius,8,shore)
      +.47*n2+.29*rib+1.84*fan+2.05*ledge;
    high=high*(1-basin)+bed*basin;

    // Deep outer bend, walkable inside gravel bench and an eroded
    // throat. Keep the drifting line deep all the way to the free edge.
    const v=across-cut.centre;
    const width=cas.width*.5;
    const point=ss(16,2,Math.abs(along-47))*ss(2,7,v);
    const narrows=ss(12,1,Math.abs(along-58))*ss(-2,-8,v);
    const bank=Math.abs(v)+(.86*rib+1.82*narrows+2.0*point)*ss(71,60,along);
    const notch=ss(16,32,along)*ss(width+5.4,width-1.1,bank);
    const shelf=ss(2.4,width,bank);
    const scour=1.96+.28*rib+.33*ss(6,0,Math.abs(along-53));
    const channel=cut.h-scour+shelf*(1.73+.91*point+.45*narrows)*ss(74,66,along);
    high=high*(1-notch)+channel*notch;

    // Three oblique beds of resistant stone. Each dips beneath the
    // swimming line. The inside beach grows into the lee of the first.
    if(along>27&&along<70){
      const seam=along+.56*v+.74*rib;
      const bench=ss(5.5,.8,Math.abs(seam-38))+.88*ss(4,.6,Math.abs(seam-55));
      const spur=ss(4.7,.65,Math.abs(seam-64));
      const left=bench*ss(-2.35,-5.85,v)*ss(-14,-9,v);
      const right=spur*ss(1.65,5,v)*ss(14,8,v);
      const beach=ss(12,2,Math.abs(along-46+.32*v))*ss(1.55,5.7,v)*ss(13,7,v);
      const relief=ss(27,34,along)*ss(70,66,along);
      // A low, washed apron beyond the inside bank. Break the opposite
      // edge into tilted steps rather than grass growing on a smooth hump.
      high+=relief*((2.58+.53*rib)*(left+right)+beach*(.42+.24*rib));
      const apron=ss(14,5,Math.abs(along-45))*ss(3.5,7,v)*ss(14,9,v);
      high-=Math.max(0,high-cut.h-.12-.12*(v-5)-.27*rib)*apron;
      const rock=ss(28,33,along)*ss(68,65,along)*ss(-1.7,-4.85,v)*ss(-15,-10,v);
      const ledges=Math.max(.92*ss(3.8,.68,Math.abs(seam-32)),bench,spur*.82);
      const face=cut.h-.26-(v+4)*.25+ledges*1.52+rib*.64+.32*n2;
      high=Math.max(high,high+(face-high)*rock);
    }

    // The spring cuts down through four resistant ledges into the lake.
    // Incise the banks before the wet bed, preserving dry stone along
    // the sheet boundary even where the channel turns sharply.
    if(along< -28&&along> -springReach&&Math.abs(v)<19){
      const r=-along,rock=Math.abs(v+.35*rib);
      const scour=.54+.46*ss(1.6,.4,cut.speed);
      const width=1.46+.67*ss(1.9,.42,cut.speed)+.29*n2;
      const toe=ss(width*.35,width+1,rock);
      const bench=cut.h-scour+toe*(scour+.51)+.19*rib;
      const side=ss(width+1,v>0?16:10,rock);
      const ledge=ss(.35,.88,Math.sin(1.36*cut.h+v*.71+2.23*rib));
      const ravine=bench+(high-bench)*side+side*(1-side)*(rib*3.1+3.3*ledge+.16*v);
      high+=(ravine-high)*ss(28,36,r)*ss(springReach,springReach-4,r);
    }

    // Sculpted deep inverted mountain spire underneath Needlewater Cascade; carve enclosed vault behind falls
    const mass = ss(0, 36, edge);
    const centerCone = ss(1.0, 0.12, oval);
    const crag = Math.abs(fbm(x + s, z + oz, 105, 3, 113));
    const spire = Math.pow(Math.max(0, 0.55 + fbm(x + s, z + oz, 64, 2, 149)), 2);
    let low = -7.5 - mass * (26.0 + 34.0 * centerCone + 19.0 * crag + 16.0 * spire) - 4.5 * n2;

    const passCut = ss(6.2, 3.5, segDist(x, z, -44, -27, cs, cz));
    low = low * (1 - passCut) + Math.max(low, -10.0) * passCut;
    const vaultCut = ss(14.6, 11.5, Math.hypot(x - cs, z - cz));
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
  // Pitch and roll are grades on the surveyed footprint. Bake both
  // faces here so trees, landing contacts and the rendered cut agree.
  const riseX=Math.tan(spec.anchorPose.roll??0),riseZ=-Math.tan(spec.anchorPose.pitch??0);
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
    const tilt=riseX*x+riseZ*z;
    return { edge, low: Math.min(low, high - 3.2)+tilt, high:high+tilt };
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
  // The same grid order and size: sample the rock only once.
  let i=0;
  const world = new Stratum(origin, width, depth, step, () => {
    const q = local.vertices[i++];
    return { edge: q.edge, low: baseH + q.low, high: baseH + q.high };
  });
  return { local, world };
}

/** Build the pilot sky islands and optionally register their collision into Masonry. */
export function buildSkyIslands(masonry?: Masonry): BuiltSkyIsland[] {
  const built: BuiltSkyIsland[] = [];
  for (const spec of PILOT_ISLANDS) {
    const origin = spec.anchorPose;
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
    } else if (spec.archetype === 'cascade') {
      const main = makeDualStratum(origin, baseH, 196, 160, .91, cascadeShape(spec));
      localStrata.push({ stratum: main.local, kind: 'upper' });
      worldStrata.push(main.world);
      const vault = makeDualStratum(origin, baseH, 130, 100, 2.8, cascadeVaultShape(spec));
      localStrata.push({ stratum: vault.local, kind: 'gallery' });
      worldStrata.push(vault.world);
    } else {
      const span = Math.ceil(spec.radius * 2.8);
      const step = spec.radius > 28 ? 3.2 : 2.6;
      const frag = makeDualStratum(origin, baseH, span, span, step, fragmentShape(spec));
      localStrata.push({ stratum: frag.local, kind: 'fragment' });
      worldStrata.push(frag.world);
    }

    if (masonry) {
      if(spec.core)vaultContacts(masonry,spec);
      for (const s of worldStrata) masonry.strata.push(s);
    }
    built.push({ spec, localStrata, worldStrata });
  }
  return built;
}

// Channel coordinates are measured from the lake centre down its outlet.
// Both the drifter and the optical wave packets follow this bend.
const needle=PILOT_ISLANDS.find(q=>q.cascade)!;
const springBeds=[[36,5.4,1.46],[43.1,4.8,2.23],[50.6,6.2,3.12],[59.4,4.2,2.72]];
export const springReach=68;
export function poolSection(spec:SkyIslandSpec,along:number){
  const pool=spec.pool!,fall=spec.cascade!;
  const radius=pool.radius+2.5;
  const chord=Math.sqrt(Math.max(0,radius*radius-along*along));
  if(along< -27){
    const r=-along;
    const centre=ss(28,38,r)*(1.96*Math.sin((r-36)*.31)+.92*Math.sin(r*.58));
    let h=pool.localSurfaceH,speed=.09+.48*ss(29,36,r);
    for(const [start,span,rise] of springBeds){
      const t=ss(start,start+span,r);
      h+=rise*t;
      speed+=6*t*(1-t);
    }
    return {halfWidth:Math.max(chord,4.4),h,centre,speed};
  }
  const centre=3.45*ss(20,44,along)*ss(65,44,along)-1.24*ss(49,59,along)*ss(72,59,along);
  const margin=3.2*ss(fall.run,fall.run-6,along);
  const halfWidth=Math.max(chord,along>=0?fall.width*.5+margin:0);
  // Most of the head is lost at the three constrictions, not in the pools.
  const steps=ss(38,42,along)+ss(55,59,along)+ss(59,63,along);
  const drop=.34*ss(pool.radius-6,fall.run,along)+.22*steps;
  const h=pool.localSurfaceH+(fall.localH-pool.localSurfaceH)*drop;
  const throat=ss(6,1,Math.abs(along-41))+.87*ss(6,1,Math.abs(along-58));
  const speed=.09+.78*ss(3,45,along)+1.11*ss(46,fall.run,along)+.47*throat;
  return {halfWidth,h,centre,speed};
}

// Individual sound sources at the four breaks, not a waterfall that
// follows the listener. Use the same bed section as the visible water.
export const springSteps=springBeds.map(([start,span])=>{
  const u=-start-span*.5,{centre,h}=poolSection(needle,u),p=needle.anchorPose;
  const f=needle.cascade!,pool=needle.pool!;
  return {s:p.s+pool.localS+u*f.dirS-centre*f.dirZ,z:p.z+pool.localZ+u*f.dirZ+centre*f.dirS,h:p.h+h};
});

export function poolCurrent(s:number,z:number){
  const {anchorPose:p,pool,cascade}=needle,f=cascade!;
  const x=offset(s-p.s-pool!.localS),y=z-p.z-pool!.localZ;
  const u=x*f.dirS+y*f.dirZ;
  const {centre,speed}=poolSection(needle,u);
  const v=y*f.dirS-x*f.dirZ-centre;
  const tangent=poolSection(needle,u+.5).centre-poolSection(needle,u-.5).centre;
  const bank=u< -28?ss(.38,2.25,Math.abs(v))*ss(-28,-37,u):ss(1.6,f.width*.5,Math.abs(v))*ss(7,35,u);
  const run=speed*(1-.84*bank);
  const cross=run*tangent;
  return {s:run*f.dirS-cross*f.dirZ,z:run*f.dirZ+cross*f.dirS};
}

// Elapsed time, not height fraction, indexes a parcel leaving the lip.
// Gravity bends it down from a horizontal tangent. The same path drives
// the rendered sheet, the listener and the disturbance on the reservoir.
export function fallPath(spec:SkyIslandSpec){
  const f=spec.cascade!;
  const duration=Math.sqrt(2*f.drop/9.81);
  return {duration,throwDistance:poolSection(spec,f.run).speed*duration};
}

export function cascadeAt(time:number,height=-Infinity){
  const {anchorPose:p,pool,cascade}=needle,f=cascade!;
  const top=p.h+needle.dropOffset+f.localH;
  const u=Math.max(0,Math.min(1,(top-height)/f.drop));
  const t=Math.sqrt(u),path=fallPath(needle);
  const reach=f.run+path.throwDistance*t;
  const wind=(airAt(p.s,p.z,time)+airAt(p.s,p.z,time-2)+airAt(p.s,p.z,time-4))/3;
  const side=(crosswind(p.s,p.z,time)+crosswind(p.s,p.z,time-2)+crosswind(p.s,p.z,time-4))/3;
  const ds=10+wind*16,dz=side*ds*.72;
  return {s:p.s+pool!.localS+f.dirS*reach+ds*u,z:p.z+pool!.localZ+f.dirZ*reach+dz*u,
    h:top-u*f.drop,ds,dz};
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
    if(along< -springReach||along>f.run+1e-6)continue;
    const cut=poolSection(spec,along);
    if(Math.abs(dz*f.dirS-ds*f.dirZ-cut.centre)<=cut.halfWidth)return baseH+cut.h;
  }
  return undefined;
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
