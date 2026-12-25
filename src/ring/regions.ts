// The eight regions around the ring and their terrain character. Shared by the
// offline bake (tools/bake/world.ts) and the game (names, ambience, biomes).
import { fbm, ss } from './noise.ts';
import { CIRC } from './const.ts';

export interface Region {
  name: string;
  base: number;    // mean ground level, m above sea level
  hills: number;   // amplitude of rolling relief, m
  mount: number;   // amplitude of ridged mountains, m
  terrace: number; // 0..1, mesa-like stepping (canyon country)
  mesa: number;    // 0..1, cliffed mesas, buttes and slot canyons shaped after erosion
  basins: number;  // 0..1, lake basins
  arid: number;    // 0..1, dryness for vegetation and colour
  cold: number;    // 0..1, snow tendency
}

export const REGIONS: Region[] = [
  { name: 'Chalkwater Bay',   base: -10, hills: 45,  mount: 150, terrace: 0, mesa: 0,   basins: 0,   arid: 0.25, cold: 0 },
  { name: 'The Cornlands',  base: 16,  hills: 22,  mount: 70,  terrace: 0, mesa: 0,   basins: 0.2, arid: 0.3,  cold: 0 },
  { name: 'Cedar Vale',      base: 55,  hills: 110, mount: 220, terrace: 0, mesa: 0,   basins: 0.1, arid: 0.1,  cold: 0.1 },
  { name: 'The High Downs',       base: 150, hills: 120, mount: 620, terrace: 0, mesa: 0,   basins: 0.2, arid: 0.3,  cold: 0.35 },
  { name: 'Crown Gorge',      base: 105, hills: 50,  mount: 240, terrace: 0.14, mesa: 0,   basins: 0,   arid: 0.23,    cold: 0 },
  { name: 'The Seven Falls',   base: 14,  hills: 65,  mount: 150, terrace: 0, mesa: 0,   basins: 1,   arid: 0.15, cold: 0.1 },
  { name: 'The Long Lakes', base: 45,  hills: 70,  mount: 360, terrace: 0.3, mesa: 0, basins: 0,   arid: 0.29,  cold: 0.2 },
  { name: 'The Reed Isles',         base: 2,   hills: 7,   mount: 90,  terrace: 0, mesa: 0,   basins: 0.6, arid: 0,    cold: 0 },
];
export const REGION_LEN = CIRC / REGIONS.length;   // 3 km of circumference each

/** Blend weights of the two regions around position s (meander supplied by the caller). */
export function regionBlend(s: number): { a: number; b: number; t: number } {
  const r = (((s / REGION_LEN) % REGIONS.length) + REGIONS.length) % REGIONS.length;
  const i = Math.floor(r), f = r - i;
  // each region is uniform in its middle and blends over the outer 30% on each side
  if (f < 0.5) return { a: (i + REGIONS.length - 1) % REGIONS.length, b: i, t: 0.5 + 0.5 * ss(0, 0.3, f) };
  return { a: i, b: (i + 1) % REGIONS.length, t: 0.5 * ss(0.7, 1.0, f) };
}

/** Region parameters at s, blended. */
export function regionAt(s: number): Region & { index: number } {
  const { a, b, t } = regionBlend(s);
  const A = REGIONS[a], B = REGIONS[b];
  const m = (k: keyof Region) => (A[k] as number) * (1 - t) + (B[k] as number) * t;
  return { name: t < 0.5 ? A.name : B.name, index: t < 0.5 ? a : b, base: m('base'), hills: m('hills'), mount: m('mount'), terrace: m('terrace'), mesa: m('mesa'), basins: m('basins'), arid: m('arid'), cold: m('cold') };
}

// Regional names are discrete. Growing conditions, species frequencies
// and lichen are not. Share the soil survey's displaced boundary; blend
// the *probabilities*, not the shape of individual trees.
export function growingRegion(s:number,z:number){
  const station=s+420*fbm(s,z,24,3,7);
  const {a,b,t}=regionBlend(station),u=ss(.42,.58,t);
  const share=(i:number)=>a===i?1-u:b===i?u:0;
  const cedar=share(2),marsh=share(7);
  return {climate:regionAt(station),cedar,marsh,
    standBias:.063+.287*cedar+.107*(share(4)+share(5))};
}

/** Each region's town (docs/WORLD.md) and what kind of ground it wants. */
export type SiteKind = 'coast' | 'river' | 'forest' | 'meadow' | 'cliff' | 'lake' | 'machine' | 'marsh';
export const TOWNS: { name: string; region: number; kind: SiteKind; radius: number }[] = [
  { name: 'Bellhaven', region: 0, kind: 'coast', radius: 190 },
  { name: 'Barleyford', region: 1, kind: 'river', radius: 210 },
  { name: 'Cedarholt', region: 2, kind: 'forest', radius: 150 },
  { name: 'Highfold', region: 3, kind: 'meadow', radius: 150 },
  { name: 'Crownbridge', region: 4, kind: 'cliff', radius: 140 },
  { name: 'Seven Wells', region: 5, kind: 'lake', radius: 170 },
  { name: 'Stonequay', region: 6, kind: 'machine', radius: 170 },
  { name: 'Reedwick', region: 7, kind: 'marsh', radius: 160 },
];
export interface TownSite { name: string; s: number; z: number; h: number; r: number; kind: SiteKind }
