// The green channel is written by accepted trees after clearance tests.
// Use the same crowns, averaged over a stand, to dim the forest interior.
// A single trunk affects the litter below it but cannot close the sky.
import {float,mix,smoothstep,vec3,dot,vec2} from 'three/tsl';

export function crownCover(local:any,stand:any){
  return smoothstep(.115,.64,local.mul(.44).add(stand.mul(.76)));
}

// Recover the diffuse field in the direction of the sun. The horizon
// integral is linear in light, so it can be filtered across a whole tile.
export function openSky(map:any,tangent:any,sun:any){
  const moment=map.gb.sub(128/255).mul(255/(48*8));
  const toward=dot(moment,vec2(dot(tangent,sun),sun.z));
  return float(1).sub(map.r.mul(.53)).sub(map.a.mul(.72)).sub(toward.mul(.86)).clamp(.22,1);
}

export function forestFill(roof:any,day:any,sunEnergy:any,elevation:any,base:any){
  const gaps=mix(vec3(1),vec3(.39,.44,.42),roof);
  const through=roof.mul(day).mul(sunEnergy).mul(elevation.clamp(0,1)).mul(.033);
  return base.mul(gaps).add(vec3(.86,1,.48).mul(through));
}

// Close shadows resolve individual holes. Beyond them the stand, rather
// than each isolated drawn tree, limits direct transmission to the floor.
export function forestSun(roof:any,range:any){
  return float(1).sub(roof.mul(smoothstep(53,222,range).mul(.52).add(.31)));
}
