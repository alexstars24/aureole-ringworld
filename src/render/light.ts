// Fill light shared by every material, in one place so the balance can be tuned together.
// Direct sun comes from the light and its shadows; this is everything else: the sky above
// (blue-grey by day; at night the light of the sunlit arch overhead) and warm light bounced
// up from the ground. It sets how readable shade and night are.
import { positionWorld, normalWorld, varying, float, vec3, max, smoothstep, dot, normalize, mix } from 'three/tsl';

// Irradiance is integrated over a hemisphere. The cold light of the
// opposite shore persists at night, but is not added to the daytime sky.
// A downward-facing reveal receives warm, weaker reflected ground light.
export function ambient(day:any, up:any, sunE:any, elevation?:any){
  const open=up.clamp(0,1);
  const high=elevation===undefined?float(1):smoothstep(-.09,.62,elevation);
  const daylight=day.mul(high.mul(.38).add(.62));
  // At the terminator a low, warm beam still reaches exposed faces;
  // the valley floor sends less light back under a roof. On the dark
  // side the illuminated opposite shore is high, not on the horizon.
  const arch=elevation===undefined?float(1):smoothstep(.03,-.58,elevation);
  const indirect=mix(vec3(.011,.016,.031),vec3(.022,.035,.054),arch);
  const sky=mix(indirect,mix(vec3(.114,.097,.108),vec3(.077,.122,.187),high),daylight);
  const ground=mix(vec3(.009,.009,.011),vec3(.062,.044,.028),daylight.mul(high.mul(.75).add(.25)));
  return mix(ground,sky,open.mul(.89).add(.11)).mul(sunE);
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
