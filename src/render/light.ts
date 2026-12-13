// Fill light shared by every material, in one place so the balance can be tuned together.
// Direct sun comes from the light and its shadows; this is everything else: the sky above
// (blue-grey by day; at night the light of the sunlit arch overhead) and warm light bounced
// up from the ground. It sets how readable shade and night are.
import * as THREE from 'three/webgpu';
import { uniform, float, vec3, max, smoothstep, dot, normalize } from 'three/tsl';

export const LIGHT = {
  sky: uniform(new THREE.Color(0.44, 0.52, 0.68)),
  night: uniform(new THREE.Color(0.46, 0.49, 0.58)),
  bounceCol: uniform(new THREE.Color(0.32, 0.27, 0.19)),
  daySky: uniform(0.17),      // sky fill by day, times the sun's strength (was 0.08: shade read as black)
  nightSky: uniform(0.079),   // arch light at night (dark, but the ground stays readable)
  bounce: uniform(0.075),
};

/** Fill irradiance for a surface: day is 1 where the ring does not shadow the sun, up 0..1 how
 *  much the surface faces the sky; sunE the sun's strength. Multiply by albedo. */
export function ambient(day: any, up: any, sunE: any) {
  const skyL = LIGHT.sky.mul(day.mul(LIGHT.daySky)).add(LIGHT.night.mul(LIGHT.nightSky)).mul(sunE);
  const ground = LIGHT.bounceCol.mul(sunE).mul(day.mul(LIGHT.bounce).add(0.016));
  return skyL.mul(float(0.35).add(up.mul(0.65))).add(ground.mul(float(1).sub(up)));
}

/** Night light of lamps and windows in the villages (set by src/render/villages.ts before the
 *  materials that read it are made). `lampLight` gives the warm irradiance at a world point,
 *  already scaled by how dark it is there; multiply by albedo. */
export const LAMPS: { atP: null | ((P: any, wallness?: any) => any); uSun: any } = { atP: null, uSun: null };
export function lampLight(P: any, day: any, wallness: any = float(0)) {
  if (!LAMPS.atP) return vec3(0);
  const up = normalize(vec3(P.x.negate(), P.y.negate(), 0));
  const night = max(float(1).sub(day), smoothstep(0.12, -0.04, dot(LAMPS.uSun, up)));
  return LAMPS.atP(P, wallness).mul(night);
}
