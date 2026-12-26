// The north limestone gallery has an upper surface as well: see strata.ts.
// All low routes, melt fissures, pond depths and the causeways are in the
// ordinary terrain field. A skiff, foot and camera see the same shoreline.
import { vault, vaultWater, garden, ice, snowPass, keels, springs, orchard, vents, dryBed, balconyRise,
  passage, crossings, sump, gallery, flowLine, iceLevel, blueIce, bankRow } from '../../src/ring/formations.ts';
import { DX, HW, NX } from '../../src/ring/const.ts';
import { quantiseHeight } from './watershed.ts';
import { fbm, ss } from '../../src/ring/noise.ts';

type Patch=(x:number,y:number,a:number,b:number,level:number|((x:number,z:number)=>number),
  shape:(x:number,z:number,n:number,g:number,base:number)=>number,round?:boolean)=>void;
const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
export function carveVault(H:Float32Array,W:Float32Array){
  // Keep the floor and headroom independent. The shelf crosses the path
  // overhead, then rests on the rising rock at both ends. A bypass opens
  // behind each of the two main passages.
  const cutFloor=(x:number,z:number,n:number,g:number,mass:number)=>{
    const {dry,wet,loft,distance,chamber}=passage(x,z);
    const cut=distance-chamber*4.3+.89*g+.52*n;
    const border=ss(296,229,Math.abs(x+11*n))*ss(155,94,Math.abs(z+17*n));
    // Cut a valley only along the fossil course. Dissolution away from
    // this path ends underground; it cannot trench the shoulder beyond it.
    const mouth=ss(149,174,Math.abs(x));
    const valley=ss(4,17+6*mouth,Math.abs(z-gallery(x))+2*g+2.2*n);
    const wall=ss(4.6,15,cut);
    const rim=blend(wall,valley,mouth);
    const deep=ss(9,3.58,wet);
    const base=dryBed(x,z)+.54*n+.36*g;
    const ledge=ss(4,8.4,dry)*ss(9,3.5,loft)*Math.max(0,balconyRise(x)-.86);
    const basin=vaultWater-4.26+.76*g+.69*n-2.9*sump(x,z)-1.66*chamber;
    let floor=blend(blend(base+ledge,basin,deep),mass,rim);
    // At a crosscut the old floor has slumped into the stream. Keep
    // both the descent and the climb out below the sliding angle. A
    // distance to the *nearest* bank is not monotonic around a bend.
    for(const {line,end} of crossings){
      const join=ss(13,5,Math.abs(x-line(z)))*ss(end-26,end-20,z)*ss(end+6,end,z);
      floor=blend(floor,blend(base,vaultWater-3.86-.43*n,ss(end-20,end-1,z)),join);
    }
    return Math.min(mass,blend(mass,floor,border));
  };
  // Preserve only this small rectangle of the finished watershed. Its
  // uncut samples are the walkable upper surface, not a new height model.
  const x0=Math.floor((vault.s-305)/DX),y0=Math.floor((vault.z+HW-170)/DX);
  const width=Math.ceil(610/DX),rows=Math.ceil(340/DX),samples:number[]=[];
  for(let j=0;j<rows;j++)for(let i=0;i<width;i++){
    const k=(y0+j)*NX+x0+i,s=(x0+i+.5)*DX,z=(y0+j+.5)*DX-HW;
    samples.push(quantiseHeight(H[k]));
    const bed=cutFloor(s-vault.s,z-vault.z,fbm(s,z,89,4,910),fbm(s,z,386,3,333),H[k]);
    if(bed<H[k]){
      H[k]=bed;
      W[k]=bed<vaultWater-.03?vaultWater:-100;
    }
  }
  return {x0,y0,width,samples};
}

export function sculptBasins(patch:Patch){
  // Irrigation pond under the suspended seed bed. The haulway begins just
  // below the surviving west abutment, on entirely dry ground.
  patch(garden.s,garden.z,543,345,(x,z)=>Math.hypot(x*.67,z)<180?34:-100,(x,z,n,g)=>{
    const t=z+.15*x-22*Math.cos(x/82)+13*n;
    const bowl=Math.hypot(x*.69,t)+14*n+8*g+9*Math.cos(4*Math.atan2(t,x));
    const rim=ss(78,127,bowl),ridge=ss(118,197,bowl);
    const tongue=ss(140,29,Math.abs(x+281+8*n))*ss(116,9,Math.abs(z));
    const f=39+.026*x+.011*z+5*n+g*1.2;
    const bed=26.1+11.12*rim+n*2+g+.034*x*(1-rim);
    const bank=ss(144,217,bowl);
    return blend(blend(bed,Math.max(36.5,f),bank)+ridge*(2+n*4),54+.36*n+.57*g,tongue);
  },true);
  // Cross-glacier tension leaves open slots which end before the moraine.
  // Their staggered heads make it possible to descend on either side.
  patch(ice.s,ice.z,513,260,-100,(x,z,n,g)=>{
    const d=z-flowLine(x),r=blueIce(x+ice.s,z+ice.z);
    const trunk=iceLevel(x,d);
    const outer=ss(57,174,Math.abs(d)+17*n+7*g)*ss(521,219,Math.abs(x));
    const side=ss(15,64,Math.abs(d)+4*g);
    const frame=trunk+outer*(d<0?76:-63)+19*n+7*g+
      side*(9+3.6*Math.sin(x/28+d*.17)+5*g)+7*ss(61,100,d)*ss(171,108,d);
    let scission=0,rim=0;
    for(const [i,a] of [-203,-152,-64,7,71,115,189,237].entries()){
      const b=x-a+(.0036+.0011*Math.sin(i))*d*d+9*Math.sin(d/21+i)+14*g+11*n+d*.23*Math.cos(i*2);
      const stop=ss(64+19*Math.sin(i),14,Math.abs(d+(i%3-1)*38));
      const fork=Math.abs(b+.61*d+18*Math.sin(i))+.19*Math.abs(d-19);
      const seam=Math.min(Math.abs(b),fork);
      scission=Math.max(scission,ss(10,2,seam)*stop*(12+i%3*3));
      rim=Math.max(rim,ss(22,7,seam)*stop*(4.22+g*3.1));
    }
    const flank=ss(55,96,Math.abs(d));
    const lane=trunk+3.7*n+1.49*g+flank*(7+4*n+1.2*g);
    // Wind piles snow at the southern ends of the slots. Its packed
    // shoulder gives a less steep return than climbing the fracture lips.
    const drift=ss(27,11,Math.abs(d-72-4*Math.sin(x/39)))*ss(309,232,Math.abs(x));
    return blend(blend(frame,lane+rim-scission,r),trunk+3.12+1.58*n+.62*g,drift);
  },true);
  // An earlier pass of the ice spilled back to the tarns. Meet the
  // same shoulder as the dry crossing, rather than a second cliff
  // where the clipped edges of two independent basins overlap.
  patch(10612,-966,276,158,-100,(x,z,n,g,base)=>{
    const s=x+10612,d=z-966-snowPass(s);
    const r=Math.abs(d+6*g+9*n);
    const reach=ss(-239,-169,x)*ss(238,152,x);
    const ice=ss(10661,10799,s);
    const grade=446+68*ss(10410,10725,s)-11*ss(10727,10820,s);
    const rise=ss(13,63,r)*reach;
    const pass=grade+.077*d+4.2*n+1.9*g+rise*(11+12*n+8*g);
    return blend(base,pass,ss(93-39*ice,11,r)*reach);
  },true);
  // Abrasion in one prevailing wind. The blunt prow, table, ledges and
  // attenuated tail of each yardang cut across the earlier dune pattern.
  patch(keels.s,keels.z,741,352,-100,(x,z,n,g)=>{
    const a=x+.22*z+24*n,b=z-.118*x+16*Math.sin(x/109)+17*n+7*g;
    const gap=ss(10,39,Math.abs(x+.46*z+53*Math.sin(z/82)+9*g));
    let ribs=0;
    for(const [u,v,len,w,h] of [
      [-246,-151,212,38,32],[-72,-96,317,24,41],[181,-128,186,27,24],
      [-352,-52,195,39,46],[118,-36,342,32,61],[-92,41,249,28,27],
      [-311,114,243,30,38],[147,101,266,34,54],[226,168,227,26,17],
    ]){
      const l=(a-u)/len;
      if(l< -1.4||l>1.24)continue;
      const toe=Math.max(0,l+.37);
      const side=(b-v+.029*(a-u))/(w*(1.16-.45*toe));
      const d=Math.hypot(l,side)+.043*g;
      const face=.34*ss(1.36,.75,d)+.41*ss(.88,.57,d)+.25*ss(.54,.39,d);
      ribs=Math.max(ribs,h*face*(.94-.44*toe+.15*n));
    }
    return 258+.044*x+.019*z+3*n+1.6*g+ss(210,298,Math.abs(z))*(11+10*n)+ribs*gap;
  });
  // Disjoint bowls. Each one is dry above its lip before the next water
  // level starts. A flat rib of sinter separates the stepped, warm pools.
  function bowl(x:number,z:number){
    let j=0,best=Infinity;
    for(const [i,v] of vents.entries()){
      const a=x+springs.s-v.s,b=z+springs.z-v.z;
      const d=Math.hypot(a*.96,b*.72)+3*Math.sin(Math.atan2(b,a)*5+.052*a)+1.7*Math.sin(b/4.5);
      if(d/v.r<best){j=i;best=d/v.r;}
    }
    return [j,best];
  }
  patch(springs.s,springs.z,531,345,(x,z)=>{const [k,d]=bowl(x,z);return d<1.14?vents[k].h:-100;},(x,z,n,g)=>{
    const [j,d]=bowl(x,z),lip=vents[j].h,reach=Math.hypot(.69*x,z+x*.18);
    const step=235-5*ss(-48,-23,x)-5*ss(28,57,x);
    const r=d+.093*g;
    const pool=lip-5.4+.67*g+6.3*ss(.34,.81,r)+1.35*ss(.95,1.083,r)+2.1*ss(1.18,1.39,r);
    const shelf=blend(pool,step+.72*n+g,ss(1.29,1.6,r));
    return blend(shelf,231-.06*x+.008*z+6*n+g*2,ss(106,233,reach));
  },true);
  // A low orchard lost when the drain was stopped. The ribs which once
  // carried the trees lead into the water. One transverse headland remains.
  patch(orchard.s,orchard.z,547,341,(x,z)=>Math.hypot(x*.53,z)<206?25:-100,(x,z,n,g)=>{
    const y=bankRow(x,z),r=Math.hypot(x*.53,z+23*n)+8*g;
    const runs=Math.abs(Math.sin((y+2*n+1.5*g)*Math.PI/39));
    const furrow=ss(.2,.82,runs);
    const bed=25.46-5.6*furrow+.92*n+.27*g-.0064*x;
    const foot=ss(42,11,Math.abs(x+133+z*.43+14*n));
    const lee=ss(123,171,r);
    const end=29-.035*x+.013*z+4*n+2*g;
    return blend(blend(bed,27+.6*n+.54*g,foot),Math.max(27,end),lee)-ss(214,294,r)*Math.max(27-end,0);
  },true);
}
