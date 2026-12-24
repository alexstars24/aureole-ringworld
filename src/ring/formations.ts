// Survey marks shared by the bed, the extra walkable surfaces and their
// inhabitants. Coordinates are metres along and across the unrolled strip.
import { ss, fbm } from './noise.ts';

export const vault={s:3010,z:-793};
// A continuous dipping bed shared by the sculpted valley and its
// load-bearing ceiling. Only the openings expose the broken rock.
export function vaultRidge(x:number,z:number){
  const s=vault.s+x,fold=fbm(s,z,166,3,73),grain=fbm(s,z,667,2,37);
  const axis=z+19*fold-9*Math.sin(x/49);
  const backbone=ss(148,29,Math.abs(axis+.09*x))*ss(241,99,Math.abs(x-.24*z));
  // Raise the watershed itself, not a detached cap around every passage.
  const shoulder=ss(252,154,Math.abs(x-.13*z))*ss(133,43,Math.abs(axis));
  return 21+backbone*15+shoulder*10+5.4*fold+1.72*grain+.012*x-.021*z;
}
export const garden={s:5760,z:792};
export const tarns={s:10156,z:-894};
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

// Successive water levels left a dry meander, a hanging bypass and a
// lower active stream. A bed pinches out where a branch leaves its parent.
// Distances here are in metres, not a second set of drawing coordinates.
export const gallery=(x:number)=>-18+9*Math.sin(x/38)+6*Math.cos(x/17)+2.5*Math.sin((x-12)/8.5)-11*ss(-178,-202,x);
export const stream=(x:number)=>26+10*Math.cos((x-30)/33)-6*Math.sin(x/20)+2.17*Math.cos(x/9);
const bow=(x:number,start:number,end:number)=>Math.sin(Math.PI*Math.max(0,Math.min(1,(x-start)/(end-start))));
export const hollow=(x:number)=>gallery(x)-(23+2.91*Math.sin(x/9))*bow(x,15,149);
export const returnPool=(x:number)=>stream(x)+(17.2+2.1*Math.sin(x/8))*bow(x,26,141);
export const balcony=(x:number)=>gallery(x)-16.3*bow(x,-154,-67)+12.4*bow(x,-67,5);
// The fossil level climbs out of the rock at either end. The active
// level dies in two blind pools BEFORE the ridge daylights.
export function dryBed(x:number,z:number){
  const descent=9.8*ss(103,193,-x)+7.9*ss(103,194,x);
  const benches=2.1*ss(-79,-40,x)*ss(32,-5,x)+1.53*ss(32,58,x)*ss(94,65,x);
  return 13.22+descent+benches+.69*Math.sin(x/22)+.42*Math.sin(z/10+x/7)+.38*Math.cos(x/11-z/7);
}
export const balconyRise=(x:number)=>7.18*ss(-140,-108,x)*ss(-8,-42,x);
export function rockMargin(x:number,z:number){
  const end=179-Math.abs(x+5.9*Math.sin(z/12)+2.4*Math.cos(z/5)+2.2*Math.sin(z/2.8));
  const side=77-Math.abs(z+4.2*Math.sin(x/36)+2*Math.sin(x/11));
  return Math.min(end,side)-.012*Math.max(0,30-Math.abs(end-side))**2;
}
// A drowned rock saddle in the outer loop. The inner stream always has air.
export function sump(x:number,z:number){
  if(x<=54||x>=106)return 0;
  return ss(54,70,x)*ss(106,91,x)*ss(9,4,Math.abs(z-returnPool(x)));
}
export const joints=[
  (z:number)=>-104-z*.28+2.8*Math.sin(z/6),
  (z:number)=>9+z*.43+3.3*Math.cos(z/7),
  (z:number)=>112-z*.47-3.2*Math.sin(z/7),
];
// Follow each crack to the actual intersections with the two meanders.
export const crossings=joints.map(line=>{
  const meet=(course:(x:number)=>number,z:number)=>{
    for(let i=0;i<16;i++)z=course(line(z));
    return z;
  };
  return {line,start:meet(gallery,-18),end:meet(stream,27)};
});
export function passage(x:number,z:number){
  const trunk=gallery(x),river=stream(x);
  const joint=Math.min(Math.abs(x-joints[0](z)),Math.abs(x-joints[1](z)),Math.abs(x-joints[2](z)));
  const cross=joint+Math.max(0,trunk-z,z-river);
  const dry=Math.min(Math.abs(z-trunk),Math.abs(z-hollow(x)),cross);
  const wet=Math.hypot(Math.max(0,Math.abs(x)-146),Math.min(Math.abs(z-river),Math.abs(z-returnPool(x))));
  const loft=Math.abs(z-balcony(x));
  const distance=Math.min(dry,wet,loft);
  // Dissolution has enlarged just a few junctions. The hollows between
  // them should feel quite tight, not a succession of broad halls.
  const chamber=Math.max(ss(1,.07,Math.hypot((x+90)/13,(z-gallery(-90))/9)),
    ss(1,.1,Math.hypot((x-18)/18,(z-28)/11)),
    ss(1,.09,Math.hypot((x-111)/10,(z+4)/9)),
    ss(1,.12,Math.hypot((x-51)/17,(z+35)/15)),
    ss(1,.15,Math.hypot((x+143)/14,(z-30)/16)));
  return {dry,wet,loft,distance,chamber};
}

// An outcrop of ice over the cold trunk. Keep a continuous strip of firn
// along one side of the fractures so there is a return route on foot.
export const divideLine=(v:number)=>28-v*.83-19*Math.sin(v/31);
export const snowPass=(s:number)=>{
  const t=(s-10400)/398;
  return -987+69*t-26*Math.sin(Math.PI*t)+13*Math.sin(2*Math.PI*t);
};
export const flowLine=(x:number)=>x*.26+13*Math.sin(x/66);
export const iceLevel=(x:number,d:number)=>457-.289*x-.145*d+11*Math.sin((x-15)/103);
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

// Keep the buried routes and the two approaches clear. The shaded woodland
// scatter is not a proxy for an underground ecosystem.
export function openRock(s:number,z:number){
  if(Math.abs(s-vault.s)<259&&Math.abs(z-vault.z)<113){
    const x=s-vault.s,y=z-vault.z;
    const tongue=ss(238,183,Math.abs(x))*ss(11,2.8,Math.abs(y-gallery(x)));
    const bed=ss(1.02,.76,Math.hypot(x/192,(y+4*Math.sin(x/19))/81));
    return Math.max(tongue,bed);
  }
  if(Math.abs(s-springs.s)<241)return mineral(s,z);
  if(Math.abs(s-ice.s)<363)return blueIce(s,z);
  if(Math.abs(s-orchard.s)<409)return ss(1,.67,Math.hypot((s-orchard.s)/407,(z-orchard.z)/277));
  if(Math.abs(s-garden.s)<350&&Math.abs(z-garden.z)<100)return ss(71,32,Math.abs(z-garden.z))*ss(350,289,Math.abs(s-garden.s));
  return 0;
}
