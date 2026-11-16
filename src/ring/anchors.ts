// The Spindle anchors (docs/WORLD.md): four builders' towers a quarter of the ring apart, each
// standing alone, tall but below the wall tops. The gate on each plinth links them: the
// travel network.
import { CIRC, HW, DX, WALL_H } from './const.ts';
import { sampleField, type WorldData } from './field.ts';
import type { Village } from './villages.ts';

export interface Anchor { name: string; place: string; s: number; z: number; h: number; heading: number }

/** Wanted: one on the highland peak (the anchor Cairnhold keeps), the others in open country
 *  near a village, 7.5 km apart so their beams split the sky into quarters. */
const SPECS = [
  { name: 'The Peak Pillar', place: 'above Cairnhold', s: 12750, peak: true },
  { name: 'The Field Pillar', place: 'near Wending', s: 5250, peak: false },
  { name: 'The Mere Pillar', place: 'near Mirrormere', s: 20250, peak: false },
  { name: 'The Reed Pillar', place: 'near Reedmoor', s: 27750, peak: false },
];

export const PLINTH = 110;   // plinth radius (m)

/** How tall a Pillar stands above its deck: tall, but its top stays below the wall tops
 *  (1 km above sea level), so on a peak it is shorter. */
export function towerHeight(a: { h: number }) { return Math.max(260, Math.min(640, WALL_H - 90 - a.h)); }

export function layoutAnchors(world: WorldData, villages: Village[]): Anchor[] {
  const H = (s: number, z: number) => sampleField(world.height, s, z);
  const wet = (s: number, z: number) => sampleField(world.water, s, z) > H(s, z) + 0.1;
  const rough = (s: number, z: number) => {
    let lo = 1e9, hi = -1e9;
    for (let a = 0; a < 8; a++) for (const r of [50, 110]) { const h = H(s + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    return hi - lo;
  };
  return SPECS.map(sp => {
    let best = -1e9, bs = sp.s, bz = 0;
    for (let s = sp.s - 900; s <= sp.s + 900; s += 30) for (let z = -HW + 260; z <= HW - 260; z += 30) {
      if (wet(s, z)) continue;
      let sc: number;
      if (sp.peak) sc = H(s, z) - rough(s, z) * 0.3;
      else {
        let near = 1e9;
        for (const v of villages) { let d = Math.abs(v.site.s - s); d = Math.min(d, CIRC - d); near = Math.min(near, Math.hypot(d, v.site.z - z)); }
        sc = -rough(s, z) * 3 - Math.abs(near - 650) * 0.02 - Math.abs(s - sp.s) * 0.01 - (near < 400 ? 100 : 0);
        for (let a = 0; a < 8; a++) if (wet(s + Math.cos(a * 0.785) * 90, z + Math.sin(a * 0.785) * 90)) sc -= 20;
      }
      if (sc > best) { best = sc; bs = s; bz = z; }
    }
    // the plinth deck sits at the highest ground under it; its walls reach down below the lowest
    let hi = -1e9;
    for (let a = 0; a < 16; a++) for (const r of [0, 55, PLINTH]) hi = Math.max(hi, H(bs + Math.cos(a * 0.39) * r, bz + Math.sin(a * 0.39) * r));
    // the gate faces the band's centre line
    return { name: sp.name, place: sp.place, s: ((bs % CIRC) + CIRC) % CIRC, z: bz, h: hi, heading: bz > 0 ? -Math.PI / 2 : Math.PI / 2 };
  });
}

/** Is (s, z) under or right beside an anchor plinth? */
export function nearAnchor(as: Anchor[], s: number, z: number, pad = 25) {
  for (const a of as) { let d = Math.abs(a.s - s); d = Math.min(d, CIRC - d); if (Math.hypot(d, a.z - z) < PLINTH + pad) return true; }
  return false;
}
void DX;
