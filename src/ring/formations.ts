// Survey marks shared by the bed, the extra walkable surfaces and their
// inhabitants. Coordinates are metres along and across the unrolled strip.
import { ss } from './noise.ts';

export const vault={s:3010,z:-793};
export const garden={s:5760,z:792};
export const ice={s:11022,z:-934};
export const keels={s:13414,z:839};
export const springs={s:15826,z:759};
export const orchard={s:21464,z:-795};
export const formations=[
  {p:vault,r:239,name:'The Sounding Vaults'},
  {p:garden,r:218,name:'The Hanging Nursery'},
  {p:ice,r:216,name:'The Blue Stair'},
  {p:keels,r:347,name:'The Keels'},
  {p:springs,r:208,name:'The Breathers'},
  {p:orchard,r:273,name:'The White Orchard'},
];

// One dry meander; a second branch carrying the seep; three crosscuts.
// The right bank survives between them as the pillars of the upper walk.
export const gallery=(x:number)=>-18+9*Math.sin(x/38)+6*Math.cos(x/17);
export const stream=(x:number)=>26+10*Math.cos((x-30)/33)-6*Math.sin(x/20);
export function tunnel(x:number,z:number){
  const dividing=Math.min(Math.abs(x+104+z*.28),Math.abs(x-9-z*.43),Math.abs(x-112+z*.47));
  const cross=dividing+Math.max(0,Math.abs(z-1)-24);
  return Math.min(Math.abs(z-gallery(x)),Math.abs(z-stream(x))*.86,cross*1.24);
}
export function throat(x:number,z:number){
  const eye=(a:number,b:number,r:number,w:number)=>Math.hypot((x-a+(z-b)*.27)*w,z-b)-r;
  return Math.min(eye(-90,-24,9,.8),eye(20,27,15,.76),eye(111,-4,7.6,1.11));
}

// An outcrop of ice over the cold trunk. Keep a continuous strip of firn
// along one side of the fractures so there is a return route on foot.
export const flowLine=(x:number)=>x*.26+13*Math.sin(x/66);
export function blueIce(s:number,z:number){
  const x=s-ice.s,v=z-ice.z;
  if(Math.abs(x)>363||Math.abs(v)>223)return 0;
  const d=v-flowLine(x);
  return ss(1,.77,Math.hypot(x/362,d/112));
}

// Three outlets on the same pressure line. The eastern pool empties last.
export const vents=[
  {s:springs.s-68,z:springs.z+27,h:229,r:27,delay:0,jet:12},
  {s:springs.s,z:springs.z,h:224,r:37,delay:4,jet:32},
  {s:springs.s+83,z:springs.z-22,h:219,r:25,delay:12,jet:18},
];
export function discharge(time:number,delay:number){
  const t=((time-delay)%39+39)%39;
  return ss(0,2.3,t)*ss(10,6.2,t)*(.9+.065*Math.sin(4*t)+.035*Math.cos(9.5*t))+.14*ss(35.1,36.5,t)*ss(38,36.7,t);
}
export function mineral(s:number,z:number){
  return ss(1,.66,Math.hypot((s-springs.s)/241,(z-springs.z+.26*(s-springs.s))/139));
}

export const bankRow=(x:number,z:number)=>z+x*.32+12*Math.sin(x/65);

// Keep the real sky holes and their approach clear. The shaded woodland
// scatter is not a proxy for an underground ecosystem.
export function openRock(s:number,z:number){
  if(Math.abs(s-vault.s)<259&&Math.abs(z-vault.z)<113)return ss(259,192,Math.abs(s-vault.s))*ss(113,77,Math.abs(z-vault.z));
  if(Math.abs(s-springs.s)<241)return mineral(s,z);
  if(Math.abs(s-ice.s)<363)return blueIce(s,z);
  if(Math.abs(s-orchard.s)<409)return ss(1,.67,Math.hypot((s-orchard.s)/407,(z-orchard.z)/277));
  if(Math.abs(s-garden.s)<350&&Math.abs(z-garden.z)<100)return ss(71,32,Math.abs(z-garden.z))*ss(350,289,Math.abs(s-garden.s));
  return 0;
}
