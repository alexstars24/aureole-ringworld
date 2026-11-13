// Ring geometry: conversions between world space and ring coordinates
// (s along the ring, z across, h above the datum) and the analytic self-shadow.
import { CIRC, R, HW, HWALL, TWALL, TH } from './const';
import { sstep, wrapS } from './terrain';
import type { V3 } from '../math/vec';

export function ringToWorld(s: number, z: number, h: number): V3 { const th = s / R, r = R - h; return [r * Math.cos(th), r * Math.sin(th), z]; }
export function worldToRing(p: V3) { const rho = Math.hypot(p[0], p[1]); return { s: wrapS(Math.atan2(p[1], p[0]) * R), z: p[2], h: R - rho }; }
/** Local frame at angle theta: tangent (+s), up (toward the axis), axial. */
export function ringFrame(th: number): { t: V3; u: V3; z: V3 } { const c = Math.cos(th), s = Math.sin(th); return { t: [-s, c, 0], u: [-c, -s, 0], z: [0, 0, 1] }; }
export const ringDist = (s1: number, z1: number, s2: number, z2: number) => { let d = Math.abs(s1 - s2); d = Math.min(d, CIRC - d); return Math.hypot(d, z1 - z2); };

/** Fraction of the light reaching world point P along direction L (mirror of ringShadow in WGSL). */
export function ringShadow(P: V3, L: V3): number {
  let lit = 1;
  const a = L[0] * L[0] + L[1] * L[1], b = P[0] * L[0] + P[1] * L[1], c = P[0] * P[0] + P[1] * P[1] - R * R, disc = b * b - a * c;
  if (a > 1e-9 && disc > 0) {
    const sq = Math.sqrt(disc);
    for (const t of [(-b - sq) / a, (-b + sq) / a]) if (t > 60) { const pw = t * 0.03 + 1; lit = Math.min(lit, sstep(-pw, pw, Math.abs(P[2] + t * L[2]) - (HW + TWALL))); }
  }
  if (Math.abs(L[2]) > 1e-6) for (const sg of [1, -1]) {
    const t = (sg * HW - P[2]) / L[2];
    if (t > 30) { const h = R - Math.hypot(P[0] + t * L[0], P[1] + t * L[1]), pw = t * 0.03 + 1; lit = Math.min(lit, 1 - sstep(-pw, pw, HWALL - h) * sstep(-pw, pw, h + TH)); }
  }
  return lit;
}
