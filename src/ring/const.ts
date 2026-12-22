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

// Choose once at the bed. Wrap the local angle, not the global clock;
// a tick landing on the boundary belongs to the new part of the day.
export function nextRest(s:number,phi:number){
  const turn=2*Math.PI,daySpan=1.48+.86;
  let elapsed=((phi-skyFor(s,-.86))%turn+turn)%turn;
  if(turn-elapsed<1e-9)elapsed=0;
  if(Math.abs(elapsed-daySpan)<1e-9)elapsed=daySpan;
  const day=elapsed<daySpan;
  return {label:day?'Sleep until evening' as const:'Sleep until morning' as const,
    seconds:DAY_LENGTH*((day?daySpan:turn)-elapsed)/turn};
}
export function untilMorning(s:number,phi:number){
  const rest=nextRest(s,phi);
  return rest.label==='Sleep until morning'?rest.seconds:0;
}

function easedFraction(x: number) {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
}

/** CPU mirror of ringShadow: does world point P see the light along L? */
export function sunLit(P: number[], L: number[]) {
  const a = L[0] * L[0] + L[1] * L[1], b = P[0] * L[0] + P[1] * L[1], c = P[0] * P[0] + P[1] * P[1] - R * R, disc = b * b - a * c;
  if (a < 1e-9 || disc <= 0) return 1;
  const t1 = (-b + Math.sqrt(disc)) / a; if (t1 <= -1) return 1;
  const pw = Math.max(t1, 0) * 0.012 + 2, x = Math.abs(P[2] + t1 * L[2]) - (HW + WALL_T);
  return easedFraction((x + pw) / (2 * pw));
}

/** The eye responds to a broad patch of sky, not the narrow solar disc.
 * At altitude the sun can still clear the rim below the local tangent.
 * Project the patch onto the sunward glass; let twilight persist after
 * the centre crosses the rim. Deep below the horizon little light reaches
 * the walking surface even right against the glass. */
export function availableSky(s: number, h: number, z: number, L: number[]) {
  const [x, y] = stripToWorld(s, h, z);
  const path = (HW + WALL_T - z) / L[2]; // sunDir has a fixed positive tilt
  const clearance = R - Math.hypot(x + path * L[0], y + path * L[1]);
  const penumbra = 24 + path * .12;
  const elevation = L[1] * Math.cos(s / R) - L[0] * Math.sin(s / R);
  return easedFraction((clearance / penumbra + 1) / 1.32) * easedFraction((elevation + .62) / .34);
}
