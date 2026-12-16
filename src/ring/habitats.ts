// Survey coordinates shared by the sculpt and the living cover. None of
// these boundaries is a gameplay trigger; even the sheltered paths taper.
import { formations } from './formations.ts';
import { ss } from './noise.ts';

export function floodwood(s:number,z:number){
  return ss(2980,3510,s)*ss(5830,5320,s)*ss(548,785,z+58*Math.sin(s/141));
}
export function folds(s:number,z:number){
  const shore=ss(166,412,z+46*Math.cos(s/160));
  const back=ss(-52,-386,z)*ss(9890,8820,s);
  return ss(7780,8670,s)*ss(11400,10680,s)*Math.max(shore,back);
}
export function cinder(s:number,z:number){
  const x=(s-17222)*.69,y=z-764;
  const r=Math.hypot(x,y)+17*Math.sin(y/39)+13*Math.sin(x/28);
  return ss(394,232,r);
}
// Swales on the wood bank open onto an old timber slide. Its bottom
// stays clear even where the forest on either side closes overhead.
export const skid=(s:number)=>-709+77*Math.sin((s-6450)/167)+36*Math.sin((s-6180)/81);
// At the timber yard the skid curves between the joining sheds.
export const haul=(z:number)=>7800-134*ss(-385,-693,z)+12*Math.sin((z+385)/43);
export const reedBank=(s:number)=>-838+63*Math.sin((s-20322)/203)+15*Math.sin((s-20322)/67);
export function glade(s:number,z:number){
  const run=ss(5530,6090,s)*ss(8420,7960,s);
  if(!run)return 0;
  const bay=ss(.16,.88,Math.cos((s-6630)/121))**2;
  const cut=ss(-749,-653,z)*ss(-318,-420,z)*ss(29,7,Math.abs(s-haul(z)));
  return Math.max(cut,run*ss(18+54*bay,4+17*bay,Math.abs(z-skid(s))));
}
export function springBank(s:number,z:number){
  const x=s-14680,y=z-746;
  return Math.hypot(x*.62,y+.24*x+17*Math.sin(x/52))+8*Math.sin(y/22)+5*Math.cos(x/18);
}
// Two independent faults carry walkers between the limestone towers.
export const cleft=(s:number)=>665+72*Math.sin((s-18000)/128)+23*Math.cos(s/61);
export const split=(z:number)=>18203+.31*(z-650)+43*Math.sin(z/79);

// Red grit eroding down from the quarry over the haulway.
export function quarry(s:number,z:number){
  return ss(1,.51,Math.hypot((s-18906)/576,(z+770)/336));
}

// Shared survey sheet and walking captions.
export const landmarks = [
  ...formations,
  { p:{s:4388,z:846}, r:416, name:'Alder Water' },
  { p:{s:6658,z:-702}, r:402, name:'The Timber Run' },
  { p:{s:9110,z:701}, r:467, name:'The Folds' },
  { p:{s:10156,z:-894}, r:258, name:'The Sisters' },
  { p:{s:14680,z:746}, r:186, name:'Green Well' },
  { p:{s:17222,z:764}, r:323, name:'Cinder Sound' },
  { p:{s:17743,z:-855}, r:370, name:'The Swallows' },
  { p:{s:18262,z:682}, r:306, name:'The Stone Lanes' },
  { p:{s:20322,z:-838}, r:411, name:'The Reed Shares' },
  { p:{s:22264,z:815}, r:402, name:'The Hook' },
  { p:{s:14912,z:-850}, r:310, name:'The Winnows' },
  { p:{s:7040,z:708}, r:288, name:'Thread Lake' },
  { p:{s:11945,z:732}, r:303, name:'The Split' },
  { p:{s:20020,z:712}, r:367, name:'Sawwater' },
];
