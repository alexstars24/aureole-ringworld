// The north limestone gallery has an upper surface as well: see strata.ts.
// All low routes, melt fissures, pond depths and the causeways are in the
// ordinary terrain field. A skiff, foot and camera see the same shoreline.
import { vault, garden, ice, keels, springs, orchard, vents, gallery, stream,
  tunnel, throat, flowLine, blueIce, bankRow } from '../../src/ring/formations.ts';
import { ss } from '../../src/ring/noise.ts';

type Patch=(x:number,y:number,a:number,b:number,level:number|((x:number,z:number)=>number),
  shape:(x:number,z:number,n:number,g:number)=>number,round?:boolean)=>void;
const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
export function sculptBasins(patch:Patch){
  // Dissolution along joints. Two spring lines cut below the cap, rejoin
  // at both ends and leave a short chain of full-height ribs in the middle.
  patch(vault.s,vault.z,513,372,(x,z)=>Math.abs(x)<280&&Math.abs(z)<98?10:-100,(x,z,n,g)=>{
    const cut=tunnel(x,z)+2.7*g+1.9*n;
    const border=ss(275,161,Math.abs(x+14*n))*ss(152,85,Math.abs(z+27*n));
    const pillar=(.27*ss(8.5,18,cut)+.54*ss(14,21,cut)+.19*ss(15,31,cut))*(38+7*n+4*g);
    const deep=ss(239,155,Math.abs(x))*
      Math.max(ss(9.3,3.7,Math.abs(z-stream(x)+2*g)),ss(5,-7,throat(x,z))*ss(4,17,z));
    const sand=12.53+1.69*n+.61*g+.72*Math.sin(x/51)+ss(13,5,Math.abs(z-gallery(x)))*1.4;
    const floor=sand+pillar-ss(0,.9,deep)*(6+1.6*g);
    const apron=16+.009*x-.011*z+n*5+g*1.5+ss(192,99,Math.abs(z))*ss(392,160,Math.abs(x))*5;
    return blend(apron,floor,border);
  });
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
    const trunk=457-.289*x-.145*d+11*Math.sin((x-15)/103);
    const walls=ss(86,183,Math.abs(d))*ss(491,218,Math.abs(x));
    const frame=trunk+walls*(d<0?88:-99)+13*n+3*g;
    let scission=0,rim=0;
    for(const [i,a] of [-203,-152,-64,7,71,115,189,237].entries()){
      const b=x-a+(.0036+.0011*Math.sin(i))*d*d+9*Math.sin(d/21+i)+11*g+9*n+d*.18*Math.cos(i*2);
      const stop=ss(60+19*Math.sin(i),14,Math.abs(d+(i%3-1)*38));
      scission=Math.max(scission,ss(10,2,Math.abs(b))*stop*(12+i%3*3));
      rim=Math.max(rim,ss(22,7,Math.abs(b))*stop*4);
    }
    const flank=ss(55,96,Math.abs(d));
    const lane=trunk+3.7*n+1.49*g+flank*(7+4*n+1.2*g);
    // Wind piles snow at the southern ends of the slots. Its packed
    // shoulder gives a less steep return than climbing the fracture lips.
    const drift=ss(27,11,Math.abs(d-72-4*Math.sin(x/39)))*ss(309,232,Math.abs(x));
    return blend(blend(frame,lane+rim-scission,r),trunk+3.12+1.58*n+.62*g,drift);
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
