// Deposition follows joints in the roof. A thin wet comb grows downward;
// the few upstanding, sounding fans follow the old dry shore below it.
import { vault, vaultWater, gallery, stream, hollow, balcony, returnPool, passage } from '../ring/formations.ts';
import { mulberry } from '../ring/noise.ts';
import type { Stratum } from '../ring/strata.ts';
import type { Masonry } from '../ring/masonry.ts';
import { type Builder, KARST, CALCITE, nearKey } from './masonry-kit.ts';

type Rand=()=>number;
const tint=(c:number[],k:number)=>c.map(x=>x*k);

// Ring sections share vertices on a flute. A faceted crystal instead
// changes normal across a growth edge. Both have actual taper and relief.
function spire(b:Builder,body:Masonry,s:number,d:number,r:Rand,x:number,y:number,z:number,h:number,radius:number,
  lean:number,angle:number,color:number[],crystal=false){
  const n=crystal?6:radius>.26?14:8;
  const phase=r()*6.283,side=Array.from({length:n},()=>r()*.18+.91);
  const profile=crystal?[[0,.93],[.18,1],[.7,.96],[.83,.85],[.98,.27],[1,.015]]:
    [[0,1.24],[.14,1.08],[.26,.86],[.48,.55],[.66,.42],[.76,.27],[.93,.158],[1,.016]];
  const flute=r()*5,az=Math.cos(angle)*lean,bz=Math.sin(angle)*lean;
  const bend=(t:number)=>crystal?t:t*(.73+.27*t);
  // Follow the broad socket and narrow free end independently.
  // Keep clearance through the gaps between pendant blades.
  for(const [a,c] of [[0,crystal?.76:.48],[crystal?.76:.48,1]]){
    const ra=radius*(a===0?(crystal?1:1.24):crystal?.95:.58);
    const rb=radius*(c===1?.022:crystal?.95:.58);
    const run=bend(c)-bend(a),lo=y+h*a,hi=y+h*c;
    body.sweep({s:s+x+az*bend(a),z:d+z+bz*bend(a),h:lo,x:az*run,d:bz*run,y:hi-lo,
      r:ra,dr:rb-ra,low:Math.min(lo-ra,hi-rb),high:Math.max(lo+ra,hi+rb)});
  }
  let last:number[]=[];
  for(let j=0;j<profile.length;j++){
    const [t,width]=profile[j],ring:number[]=[];
    const k=Math.max(0,j-1),l=Math.min(profile.length-1,j+1);
    const slope=radius*(profile[k][1]-profile[l][1])/((profile[l][0]-profile[k][0])*h);
    const want=crystal?2*n:n;
    for(let i=0;i<want;i++){
      const index=crystal?(i+1>>1)%n:i;
      const a=phase+index*Math.PI*2/n;
      const ridge=crystal?0:Math.sin(5*a+t+flute)*.132+.073*Math.sin(a*3-t*6+flute);
      const arc=crystal?phase+(Math.floor(i/2)+.5)*Math.PI*2/n:a+ridge;
      const R=radius*width*side[index]*(1+ridge),cs=Math.cos(arc),sn=Math.sin(arc);
      const u=slope-(az*cs+bz*sn)/h,mag=Math.hypot(1,u);
      const level=crystal?t+.104*Math.sin(a+flute)*Math.sin(Math.PI*t):t+.022*Math.sin(3*a+t*5)*width;
      const streak=crystal?.91+.11*Math.cos(arc*3)+t*.24:.73+ridge+.27*t;
      const v=b.v(x+R*Math.cos(a)+az*bend(t),y+h*level,z+R*Math.sin(a)+bz*bend(t),
        [cs/mag,u/mag,sn/mag],tint(color,streak),x+radius*arc,y+h*level,crystal?CALCITE:KARST);
      ring.push(v);
    }
    if(j)for(let i=0;i<want;i+=crystal?2:1){
      const k=(i+1)%want,a=last[i],c=last[k],p=ring[i],q=ring[k];
      if(h<0)b.idx.push(a,c,p,p,c,q);else b.idx.push(a,p,c,p,q,c);
    }
    last=ring;
  }
}

export function mineralGrowth(b:Builder,body:Masonry,cap:Stratum,bridge:Stratum,ground:(s:number,z:number)=>number){
  const r=mulberry(7821);
  const veins=[gallery,stream,hollow,returnPool,balcony];
  for(let i=0;i<198;i++){
    const x=338*r()-169,centre=veins[i%5](x),z=centre+(i%2?-1:1)*(.5+3.74*r());
    const s=vault.s+x,t=vault.z+z,bed=cap.at(s,t);
    if(!bed||bed.edge<1.9)continue;
    // Short parallel drip lines and occasional curtains at a joint.
    const a=.28+.48*Math.sin(.023*x)+.29*r(),length=1+3*r();
    const count=3+Math.floor(r()*6),tint=.57+.6*r();
    const taper=.55+2.66*r()**2;
    b.at(s,t,Math.PI/2,nearKey(s,t));
    for(let j=0;j<count;j++){
      const p=(j/count-.5)*length,u=p*Math.cos(a),v=p*Math.sin(a)+r()*.24;
      const roof=cap.at(s+u,t+v),shelf=bridge.at(s+u,t+v);
      if(!roof||roof.edge<.81)continue;
      const floor=Math.max(vaultWater,ground(s+u,t+v),shelf&&shelf.edge>0?shelf.high:-Infinity);
      const reach=Math.min(roof.low-floor-2.36,taper*(r()*.68+.51-.33*Math.abs(p/length)));
      if(reach<.16)continue;
      const w=.039+.14*reach*(.88+r()*.53);
      spire(b,body,s,t,r,u,roof.low+.73*w+.14,v,-reach-.73*w-.14,w,.093*reach,a,
        [.548*tint,.487*tint,.343*tint]);
    }
  }
  // A basin of broken material at the foot of a fan, not a set of
  // identical free-standing prisms. The playable note is at hand height.
  const pitch=mulberry(2023);
  for(let i=0;i<118;i++){
    const x=-160+pitch()*320,z=(i%5?hollow:gallery)(x)+(i%2?1:-1)*(2.1+1.08*pitch());
    const s=vault.s+x,t=vault.z+z,roof=cap.at(s,t),shelf=bridge.at(s,t);
    const floor=ground(s,t),dist=passage(x,z);
    if(!roof||roof.edge<1.21||roof.low-floor<1.58||floor<vaultWater+.73||dist.distance<1.89||
      shelf&&shelf.edge>-.84||body.chimes.some(v=>Math.hypot(v.s-s,v.z-t)<9.6))continue;
    const size=.36+.33*r(),height=Math.min(roof.low-floor-.36,.81+1.43*r()**2);
    const key=-17000-Math.floor((x+164)/54);
    b.at(s,t,Math.PI/2,key);
    body.chimes.push({s,z:t,h:floor+Math.min(height*.67,1.15),r:size,length:height});
    const a=6.28*r();
    const green=r(),jade=[.188+.117*green,.396+.126*green,.36+.19*green];
    for(let j=0;j<15;j++){
      const angle=a+2.4*j,ratio=Math.sqrt(j/15),length=(1-ratio*.83)*(.88+r()*.29)*height;
      const c=size*.79*ratio,radius=size*(.35-.208*ratio);
      const tone=.68+.68*r();
      spire(b,body,s,t,r,c*Math.cos(angle),floor-.178,c*Math.sin(angle),length+.178,
        radius,.068+ratio*length*.53,angle,j<9?tint(jade,tone):tint([.445,.511,.423],tone),j<12);
    }
  }
}
