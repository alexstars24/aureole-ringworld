// Fill light shared by every material, in one place so the balance can be tuned together.
// Direct sun comes from the light and its shadows; this is everything else: the sky above
// (blue-grey by day; at night the light of the sunlit arch overhead) and warm light bounced
// up from the ground. It sets how readable shade and night are.
import { Fn, If, positionWorld, normalWorld, varying, float, vec3, max, smoothstep, dot, normalize, mix } from 'three/tsl';

// A diffuse sky and a ground return, not another shadowed sun.
// up = (1 + normal.up) / 2 is projected dome coverage. The bright
// circumsolar part also depends on which way a wall is facing.
export function ambient(day:any, up:any, sunE:any, elevation?:any, facing?:any){
  const dome=up.clamp(0,1);
  const high=elevation===undefined?float(1):smoothstep(-.12,.64,elevation);
  const arch=elevation===undefined?float(1):smoothstep(.03,-.58,elevation);
  const night=mix(vec3(.011,.016,.031),vec3(.022,.035,.054),arch);
  // Separate the cool overhead field, the low warm aperture and the
  // diffuse return from the ground. A vertical pier sees more horizon
  // than a horizontal roof, even when both are in the same shadow.
  const horizon=dome.mul(dome.oneMinus()).mul(4);
  const zenith=mix(vec3(.066,.059,.085),vec3(.065,.111,.186),high);
  const azimuth=facing===undefined?dome:facing.mul(.5).add(.5).clamp(0,1);
  const aperture=mix(vec3(.135,.059,.021),vec3(.045,.039,.026),high)
    .mul(azimuth.mul(azimuth).mul(.79).add(.21)).mul(horizon.mul(.77).add(.62));
  const sky=mix(night,zenith.add(aperture),day);
  const earth=mix(vec3(.061,.027,.014),vec3(.077,.054,.032),high);
  const ground=mix(vec3(.008,.008,.012),earth,day.mul(high.mul(.68).add(.32)));
  return mix(ground,sky,dome).mul(sunE);
}

// Thin foliage transmits warm light towards the eye. Exclude bark
// and fade the forward lobe as the sun goes below the local horizon.
export function leafLight(l:any,toEye:any,elevation:any){
  const facing=dot(l,toEye).negate().max(0);
  const forward=facing.mul(facing);
  return mix(vec3(.031,.049,.017),vec3(.34,.317,.073),forward.mul(forward))
    .mul(smoothstep(-.035,.26,elevation));
}

/** Night light of lamps and windows in the villages (set by src/render/villages.ts before the
 *  materials that read it are made). `lampLight` gives the warm irradiance at a world point,
 *  already scaled by how dark it is there; multiply by albedo. */
export const LAMPS: { atP: null | ((P: any, wallness?: any) => any); uSun: any; sky?:{shadowFn:any;uSunE:any} } = { atP: null, uSun: null };
export function lampLight(P: any, day: any, wallness: any = float(0)) {
  if (!LAMPS.atP) return vec3(0);
  const up = normalize(vec3(P.x.negate(), P.y.negate(), 0));
  const night = max(float(1).sub(day), smoothstep(0.12, -0.04, dot(LAMPS.uSun, up)));
  // Skip both deck selection and the lamp atlas when the sun is up.
  const lookup=LAMPS.atP;
  return Fn(()=>{
    const pool=vec3(0).toVar();
    If(night.greaterThan(0),()=>{pool.assign(lookup(P,wallness).mul(night));});
    return pool;
  })();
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
