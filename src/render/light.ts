// Fill light shared by every material, in one place so the balance can be tuned together.
// Direct sun comes from the light and its shadows; this is everything else: the sky above
// (blue-grey by day; at night the light of the sunlit arch overhead) and warm light bounced
// up from the ground. It sets how readable shade and night are.
import { positionWorld, normalWorld, varying, float, vec3, max, smoothstep, dot, normalize, mix } from 'three/tsl';

// A diffuse sky and a ground return, not another shadowed sun.
// up = (1 + normal.up) / 2 is projected dome coverage. The bright
// circumsolar part also depends on which way a wall is facing.
export function ambient(day:any, up:any, sunE:any, elevation?:any, facing?:any){
  const dome=up.clamp(0,1);
  const high=elevation===undefined?float(1):smoothstep(-.12,.64,elevation);
  const arch=elevation===undefined?float(1):smoothstep(.03,-.58,elevation);
  const night=mix(vec3(.011,.016,.031),vec3(.022,.035,.054),arch);
  const blue=mix(vec3(.086,.071,.083),vec3(.072,.115,.184),high);
  const facingSky=facing===undefined?dome:facing.mul(.5).add(.5).clamp(0,1);
  const rim=mix(vec3(.098,.044,.017),vec3(.026,.026,.023),high).mul(facingSky);
  const sky=mix(night,blue.add(rim),day);
  const ground=mix(vec3(.009,.009,.011),vec3(.072,.051,.032),day.mul(high.mul(.79).add(.21)));
  return mix(ground,sky,dome).mul(sunE);
}

/** Night light of lamps and windows in the villages (set by src/render/villages.ts before the
 *  materials that read it are made). `lampLight` gives the warm irradiance at a world point,
 *  already scaled by how dark it is there; multiply by albedo. */
export const LAMPS: { atP: null | ((P: any, wallness?: any) => any); uSun: any; sky?:{shadowFn:any;uSunE:any} } = { atP: null, uSun: null };
export function lampLight(P: any, day: any, wallness: any = float(0)) {
  if (!LAMPS.atP) return vec3(0);
  const up = normalize(vec3(P.x.negate(), P.y.negate(), 0));
  const night = max(float(1).sub(day), smoothstep(0.12, -0.04, dot(LAMPS.uSun, up)));
  return LAMPS.atP(P, wallness).mul(night);
}

// A shutter, an oar or a moving bridge has no baked indoor flag. Read
// the sky at the moving vertex and the local lamps on the receiving face.
export function movingLight(){
  const light=LAMPS.sky;
  if(!light)return vec3(0);
  const up=normalize(vec3(positionWorld.xy.negate(),0));
  const day=varying(light.shadowFn({P:positionWorld,L:LAMPS.uSun}),'vMovingDay');
  const fill=ambient(day,dot(normalWorld,up).mul(.5).add(.5),light.uSunE,dot(up,LAMPS.uSun));
  return fill.add(lampLight(positionWorld,day));
}
