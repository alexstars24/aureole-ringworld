// The ring, version 3 (2026-11-13): one playable world.
// Strip coordinates: s along the ring (0..CIRC, periodic), z across (-HW..HW), h above sea level.
// Physics runs in the unrolled strip; rendering bends it onto the cylinder (axis = world Z).
export const CIRC = 24000;                 // circumference, m
export const R = CIRC / (2 * Math.PI);     // floor radius at sea level, about 3820 m
export const HW = 1500;                    // half width between the rim walls
export const WALL_H = 1200;                // rim wall height above sea level
export const WALL_T = 60;                  // rim wall thickness
export const SPIN_PERIOD = 2 * Math.PI * Math.sqrt(R / 9.81); // 1 g at sea level, about 124 s

// baked terrain grid (see tools/bake/world.ts)
export const DX = 4;                       // metres per texel
export const NX = CIRC / DX;               // 6000 texels along the ring (wraps)
export const NZ = (2 * HW) / DX;           // 750 texels across
export const H_MIN = -80, H_MAX = 1200;    // u16 height encoding range
export const H_SCALE = (H_MAX - H_MIN) / 65535;

/** Bend a strip point onto the cylinder. World axis = Z; s = 0 lies at -Y. */
export function stripToWorld(s: number, h: number, z: number): [number, number, number] {
  const th = s / R, r = R - h;
  return [r * Math.sin(th), -r * Math.cos(th), z];
}
