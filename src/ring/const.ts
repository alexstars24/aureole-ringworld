// The ring, version 3 (2026-11-13): one playable world.
// Strip coordinates: s along the ring (0..CIRC, periodic), z across (-HW..HW), h above sea level.
// Physics runs in the unrolled strip; rendering bends it onto the cylinder (axis = world Z).
// Gravity is 1 g toward the floor everywhere (in the lore an engineered field, not spin: real
// spin gravity at this radius would turn the sky every 124 s), and the day lasts 24 minutes.
export const CIRC = 30000;                 // circumference, m (24 km made the far side loom too large)
export const R = CIRC / (2 * Math.PI);     // floor radius at sea level, about 4775 m
export const HW = 1500;                    // half width between the rim walls
export const WALL_H = 1000;                // rim wall height above sea level (glass, framed)
export const WALL_T = 60;                  // rim wall thickness
export const DAY_LENGTH = 24 * 60;          // seconds per full turn of the sky
// Light enters the ring through its sides. The rim walls are glass in a structural frame, so
// only the far side of the ring can block the light: at 35 degrees each point sees the sun for
// 40-50% of the day, with long low-sun hours. (Opaque 1 km walls would allow only 20-26% and
// leave a 580 m strip beside one wall in permanent shade; see docs/NOTES.md.)
export const SUN_TILT = 35 * Math.PI / 180;

// baked terrain grid (see tools/bake/world.ts)
export const DX = 4;                       // metres per texel
export const NX = CIRC / DX;               // 7500 texels along the ring (wraps)
export const NZ = (2 * HW) / DX;           // 750 texels across
export const H_MIN = -80, H_MAX = 1200;    // u16 height encoding range
export const H_SCALE = (H_MAX - H_MIN) / 65535;

/** Bend a strip point onto the cylinder. World axis = Z; s = 0 lies at -Y; up points toward the axis. */
export function stripToWorld(s: number, h: number, z: number): [number, number, number] {
  const th = s / R, r = R - h;
  return [r * Math.sin(th), -r * Math.cos(th), z];
}
/** Direction toward Erebus (the light) in world space at sky angle phi. */
export function sunDir(phi: number): [number, number, number] {
  return [Math.cos(SUN_TILT) * Math.cos(phi), Math.cos(SUN_TILT) * Math.sin(phi), Math.sin(SUN_TILT)];
}
/** Sky angle that puts the light `delta` radians past local noon at ring position s. */
export const skyFor = (s: number, delta: number) => s / R + Math.PI / 2 + delta;
