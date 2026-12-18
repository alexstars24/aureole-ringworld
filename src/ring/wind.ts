import { CIRC, HW } from './const.ts';
import { ss } from './noise.ts';
import { discharge, vents } from './formations.ts';
import { offset } from './country.ts';

// Wind runs along the glass, a little towards the warm wall. Whole waves
// around the circuit let us cross longitude zero without a change of phase.
export const breeze={s:Math.PI*2*231/CIRC,z:.021,time:.73};
export const gust={s:Math.PI*2*788/CIRC,z:.084,time:1.92};
export const veer={s:Math.PI*2*53/CIRC,z:-.013,time:.285};
export function crosswind(s:number,z:number,t:number){
  return .24+.49*Math.sin(veer.time*t-veer.s*s-veer.z*z);
}
export function airAt(s:number,z:number,t:number){
  return .5+.33*Math.sin(breeze.time*t-breeze.s*s-breeze.z*z)+.17*Math.sin(gust.time*t-gust.s*s-gust.z*z);
}

export interface WindVec { ws: number; wz: number; wh: number }

/** Distance from (s, z) to a corridor segment (ax, az)->(bx, bz), plus normalised direction. */
function corridorSample(s: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const ds = offset(s - ax), dz = z - az;
  const dx = offset(bx - ax), dy = bz - az;
  const len = Math.hypot(dx, dy) || 1;
  const t = Math.max(0, Math.min(1, (ds * dx + dz * dy) / (len * len)));
  const dist = Math.hypot(ds - dx * t, dz - dy * t);
  return { dist, t, ux: dx / len, uz: dy / len };
}

/** Three-dimensional ring wind field (m/s) in strip coordinates (ws along ring, wz across, wh up).
 *  Combines:
 *   1. Glass rim-wall cascade & rebound ridge-lift band (|z| near +-1200 m).
 *   2. High-altitude prevailing ring current + the High Downs -> Needlewater sky jet stream.
 *   3. Periodic thermal plumes from The Breathers geysers.
 *  Island-specific updrafts (oculus shaft & relay thermals) are composed on top by sky-islands.ts. */
export function ringWindAt(s: number, z: number, h: number, t: number): WindVec {
  const g = airAt(s, z, t); // 0..1 periodic gust
  const pulse = 0.72 + 0.56 * g;

  // 1. Gentle high-altitude prevailing breeze along +s (strengthens smoothly above h = 180 m)
  const alt = ss(140, 420, h);
  let ws = (.28+alt*1.12)*pulse;
  let wz = ws*crosswind(s,z,t);
  let wh = 0;

  // 2. Glass rim-wall cascade & rebound band: cool air slides down the 1 km glazing near |z| > 1060 m,
  // curls inward away from the glass, and rebounds upward in a ridge-lift belt along |z| = 740..1040 m.
  const az = Math.abs(z);
  if (az > 680 && h > 60 && h < 990) {
    const wallSide = Math.sign(z) || 1;
    const wallAlt = ss(60, 190, h) * ss(990, 860, h);
    const downBand = ss(1040, HW - 25, az);
    const reboundBand = ss(680, 840, az) * ss(1090, 950, az);
    // Cascade downdraft right against the glazing + gentle inward curl
    wh -= downBand * wallAlt * 1.8 * pulse;
    wz -= wallSide * (downBand * 2.0 + reboundBand * 0.9) * wallAlt * pulse;
    // Upward rebound ridge-lift parallel to the glass wall
    wh += reboundBand * wallAlt * 3.2 * pulse;
    ws += reboundBand * wallAlt * 0.9 * pulse;
  }

  // 3. Sky-island tailwind corridor: High Downs Oculus (10950, 420) -> Needlewater Cascade (13580, 140)
  if (h > 360 && h < 660) {
    const c = corridorSample(s, z, 10950, 420, 13580, 140);
    if (c.dist < 165) {
      const radial = ss(165, 35, c.dist);
      const vert = ss(360, 465, h) * ss(660, 585, h);
      const ends = ss(0, 0.08, c.t) * ss(1, 0.92, c.t);
      const jet = radial * vert * ends * (0.8 + 0.4 * g);
      ws += c.ux * 2.8 * jet;
      wz += c.uz * 2.8 * jet;
      wh += 1.2 * jet;
    }
  }

  // 4. Periodic thermal plumes rising from The Breathers geysers
  for (const v of vents) {
    const ds = offset(s - v.s), dz = z - v.z;
    const d = Math.hypot(ds, dz);
    if (d < 34 && h > v.h && h < v.h + 150) {
      const strength = discharge(t, v.delay);
      if (strength > 0.05) {
        wh += 5.2 * strength * ss(34, 8, d) * ss(v.h + 150, v.h + 25, h);
      }
    }
  }

  return { ws, wz, wh };
}
