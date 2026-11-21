import { R, stripToWorld } from './const.ts';

/** A conservative sphere for the full curved strip patch, including bilinearly mixed heights. */
export function patchBounds(s: number, z: number, size: number, lo: number, hi: number) {
  const mid = (lo + hi) * .5, r = R - mid;
  // Polar distance squared to the centre: (r'-r)^2 + 4 r r' sin²(half angular offset).
  const chord = 2 * Math.sqrt(r * (R - lo)) * Math.sin(size / (4 * R));
  return { centre: stripToWorld(s + size / 2, mid, z + size / 2), radius: Math.hypot((hi-lo)/2, chord, size/2) + 1 };
}
