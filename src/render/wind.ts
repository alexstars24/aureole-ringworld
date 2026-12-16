import { sin } from 'three/tsl';
import { breeze, gust } from '../ring/wind.ts';

// Shader counterpart of airAt. Bend in the world frame, after orienting
// the tree, so two different trees lean in the same passing gust.
export function blown(s:any,z:any,t:any){
  const wave=(v:typeof breeze)=>sin(t.mul(v.time).sub(s.mul(v.s)).sub(z.mul(v.z)));
  return wave(breeze).mul(.33).add(wave(gust).mul(.17)).add(.5);
}
