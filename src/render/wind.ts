import { abs, length, sin, smoothstep, vec2 } from 'three/tsl';
import { relativeTo } from './meadow-cells.ts';
import { breeze, gust, veer } from '../ring/wind.ts';

// Shader counterpart of airAt. Bend in the world frame, after orienting
// the tree, so two different trees lean in the same passing gust.
export function blown(s:any,z:any,t:any){
  const wave=(v:typeof breeze)=>sin(t.mul(v.time).sub(s.mul(v.s)).sub(z.mul(v.z)));
  return wave(breeze).mul(.33).add(wave(gust).mul(.17)).add(.5);
}

export function heading(s:any,z:any,t:any){
  const side=sin(t.mul(veer.time).sub(s.mul(veer.s)).sub(z.mul(veer.z))).mul(.49).add(.24);
  return vec2(1,side);
}

// The visitor is the moving body, not the end of the camera arm. One
// uniform lets the same step part stems above either side of the map cut.
export function brush(s:any,z:any,h:any,feet:any){
  const v=relativeTo(vec2(s,z),feet.xy);
  const d=length(v),touch=smoothstep(.64,.08,d).mul(smoothstep(.96,.35,abs(h.sub(feet.z))));
  return {touch,push:v.mul(touch.div(d.max(.19)))};
}
