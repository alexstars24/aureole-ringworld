import { CIRC, DX, NX } from './const.ts';
import { valley, wrap, offset } from './country.ts';
import { ss } from './noise.ts';

// The same polyline clears the road through vegetation and drives its GPU surface.
export const towpath=Float32Array.from({length:NX},(_,x)=>valley((x+.5)*DX).road);
export function roadAt(s:number){
  const f=wrap(s)/DX-.5,i=Math.floor(f),t=f-i;
  return towpath[(i+NX)%NX]*(1-t)+towpath[(i+1)%NX]*t;
}
export function reserved(s:number,z:number){
  return Math.abs(roadAt(s)-z)<6 || (Math.abs(offset(s-12800))<70&&Math.abs(z)<360) ||
    (Math.abs(s-13500)<96&&Math.abs(z+360)<108) || (Math.abs(s-1500)<17&&z>-770&&z<-421) ||
    (Math.abs(s-4500)<9&&Math.abs(z)<137) || (Math.abs(s-16356)<40&&Math.abs(z)<117);
}
// Warm ground by day, wind deflected up saddles after dark. Long valleys have
// strung-out lines of lift. The crosswind ribbon is centred over the open road.
export function movingAir(s:number,z:number,above:number,day:number,slope:number){
  const road=Math.abs(roadAt(s)-z),wind=.5+.5*Math.cos(s*Math.PI*2*15/CIRC+z*.006);
  const lane=(1-ss(85,315,road))*(1.54+1.95*wind+day*.92);
  const rising=ss(.1,.52,slope)*(1.7+day*3.2);
  const thermal=day*ss(.62,.95,wind)*2.5;
  return Math.max(lane,rising,thermal)*(1-ss(54,142,above));
}
