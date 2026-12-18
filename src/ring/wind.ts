import { CIRC } from './const.ts';

// Wind runs along the glass, a little towards the warm wall. Whole waves
// around the circuit let us cross longitude zero without a change of phase.
export const breeze={s:Math.PI*2*231/CIRC,z:.021,time:.73};
export const gust={s:Math.PI*2*788/CIRC,z:.084,time:1.92};
export const veer={s:Math.PI*2*53/CIRC,z:-.013,time:.285};
export function crosswind(s:number,z:number,t:number){
  return .24+.49*Math.sin(veer.time*t-veer.s*s-veer.z*z);
}
export function airAt(s:number,z:number,t:number){
  return .5+.33*Math.sin(breeze.time*t-breeze.s*s-breeze.z*z)+.17*Math.sin(gust.time*t-gust.s*s-gust.z*z);
}
