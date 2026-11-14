// Fill light shared by every material, in one place so the balance can be tuned together.
// Direct sun comes from the light and its shadows; this is everything else: the sky above
// (blue-grey by day; at night the light of the sunlit arch overhead) and warm light bounced
// up from the ground. It sets how readable shade and night are.
import * as THREE from 'three/webgpu';
import { uniform, float } from 'three/tsl';

export const LIGHT = {
  sky: uniform(new THREE.Color(0.44, 0.52, 0.68)),
  night: uniform(new THREE.Color(0.46, 0.49, 0.58)),
  bounceCol: uniform(new THREE.Color(0.32, 0.27, 0.19)),
  daySky: uniform(0.17),      // sky fill by day, times the sun's strength (was 0.08: shade read as black)
  nightSky: uniform(0.062),   // arch light at night (dark, but the ground stays readable)
  bounce: uniform(0.05),
};

/** Fill irradiance for a surface: day is 1 where the ring does not shadow the sun, up 0..1 how
 *  much the surface faces the sky; sunE the sun's strength. Multiply by albedo. */
export function ambient(day: any, up: any, sunE: any) {
  const skyL = LIGHT.sky.mul(day.mul(LIGHT.daySky)).add(LIGHT.night.mul(LIGHT.nightSky)).mul(sunE);
  const ground = LIGHT.bounceCol.mul(sunE).mul(day.mul(LIGHT.bounce).add(0.004));
  return skyL.mul(float(0.35).add(up.mul(0.65))).add(ground.mul(float(1).sub(up)));
}
