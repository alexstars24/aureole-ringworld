// The Two Valleys. A 24 km circuit, 2.4 km from one sealed rim to the other.
// The day's light cycle is independent of the rotation providing gravity.
export const CIRC = 24000;
export const R = CIRC / (2 * Math.PI);
export const HW = 1200;
export const WALL_H = 1000;                // rim wall height above sea level (glass, framed)
export const WALL_T = 60;                  // rim wall thickness
export const DAY_LENGTH = 24 * 60;          // seconds per full turn of the sky
// Light enters the ring through its sides. The rim walls are glass in a structural frame, so
// only the far side of the ring can block the light: at 35 degrees each point sees the sun for
// 40-50% of the day, with long low-sun hours. (Opaque 1 km walls would allow only 20-26% and
// leave a 580 m strip beside one wall in permanent shade; see docs/TECHNICAL_DESIGN.md.)
export const SUN_TILT = 35 * Math.PI / 180;

// baked terrain grid (see tools/bake/world.ts)
export const DX = 4;                       // metres per texel
export const NX = CIRC / DX;               // 6000 texels along the ring (wraps)
export const NZ = (2 * HW) / DX;           // 600 texels across
export const H_MIN = -80, H_MAX = 1200;    // u16 height encoding range
export const H_SCALE = (H_MAX - H_MIN) / 65535;

/** Bend a strip point onto the cylinder. World axis = Z; s = 0 lies at -Y; up points toward the axis. */
export function stripToWorld(s: number, h: number, z: number): [number, number, number] {
  const th = s / R, r = R - h;
  return [r * Math.sin(th), -r * Math.cos(th), z];
}
/** Direction of key light in world space at sky angle phi. */
export function sunDir(phi: number): [number, number, number] {
  return [Math.cos(SUN_TILT) * Math.cos(phi), Math.cos(SUN_TILT) * Math.sin(phi), Math.sin(SUN_TILT)];
}
/** Sky angle that puts the light `delta` radians past local noon at ring position s. */
export const skyFor = (s: number, delta: number) => s / R + Math.PI / 2 + delta;
