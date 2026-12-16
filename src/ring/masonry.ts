// Multiple walkable levels in one ground sample. The building kit registers
// real dimensions here, in metres. Each query only visits the local column.
import type { Stratum } from './strata.ts';
import type { House } from './villages.ts';
import { mill, wrap } from './country.ts';
import { clearBox } from './rooms.ts';
import { CIRC } from './const.ts';
export interface Chime {s:number;z:number;h:number;r:number;length:number}
export interface Shutter {
  s:number;z:number;h:number;threshold:number;night?:boolean;open:boolean;slide:number;
}
export function boardTravel(w:Shutter){return 1.86*w.slide*w.slide*(3-2*w.slide);}
export interface Block {lights?:Shutter[];indoor?:boolean;x:number;z:number;a:number;b:number;bottom:number;top:number;round:boolean;deck:boolean;rise:number}
// Each half runs from the middle to the hinge, then along a fixed approach.
export const crossing={...mill,h:22.1,width:5.3,leaf:26,approach:27};
const {s:centre,h:deckHeight,leaf,approach}=crossing,half=crossing.width/2;
const cell=32,raised=1.17;
const key=(i:number,j:number)=>(i+CIRC/cell)%(CIRC/cell)*2048+j;
export class Masonry {
  strata:Stratum[]=[];
  fragments:import('./talus.ts').Fragment[]=[];
  rooms:House[]=[];
  windows:Shutter[]=[];
  chimes:Chime[]=[];
  benches:{s:number;z:number;h:number}[]=[];
  grid=new Map<number,Block[]>();
  bridge=false;
  private lowering=false;
  private angle=raised;
  get leafAngle(){return this.bridge?0:this.angle;}
  release(){if(!this.bridge)this.lowering=true;}
  advance(dt:number){
    if(this.bridge||!this.lowering||dt<=0)return false;
    const started=this.angle===raised;
    this.angle=Math.max(0,this.angle-dt*.61);
    if(!this.angle)this.bridge=true;
    return started;
  }
  add(x:number,z:number,width:number,depth:number,bottom:number,top:number,round=false,deck=false,rise=0):Block{
    const a=width/2,b=depth/2,box={x,z,a,b,bottom,top,round,deck,rise};
    for(let i=Math.floor((x-a-2)/cell);i<=Math.floor((x+a+2)/cell);i++) for(let j=Math.floor((z-b-2)/cell);j<=Math.floor((z+b+2)/cell);j++){
      const k=key(i,j);if(!this.grid.has(k))this.grid.set(k,[]);this.grid.get(k)!.push(box);
    }
    return box;
  }
  // A long deck appears in many search cells. Draw it only once on a plan.
  decks(){
    const result=new Set<Block>();
    for(const list of this.grid.values())for(const q of list)if(q.deck&&!q.rise&&!q.indoor)result.add(q);
    return result;
  }
  local(s:number,z:number){return this.grid.get(key(Math.floor(wrap(s)/cell),Math.floor(z/cell)));}
  support(s:number,z:number,h:number){
    let y=(this.bridge||Math.abs(z)>=leaf) && Math.abs(s-centre)<half && Math.abs(z)<=leaf+approach && h>deckHeight-1.3 ? deckHeight : -Infinity;
    for(const bed of this.strata){
      const q=bed.at(s,z);
      if(q&&q.edge>=0&&h>=q.high-.42)y=Math.max(y,q.high);
    }
    const list=this.local(s,z);if(!list)return y;
    for(const q of list){
      const x=s-q.x,d=z-q.z;
      if(Math.abs(x)>q.a||Math.abs(d)>q.b||q.round&&x*x+d*d>q.a*q.a)continue;
      const top=q.top-q.rise*Math.abs(x)/q.a;
      if(h>=top-(q.deck?.76:.29))y=Math.max(y,top);
    }
    return y;
  }
  // Jumping into the middle of a flat overhang has no lateral normal.
  // Limit vertical travel first, and let the side probe handle the lips.
  soffit(s:number,z:number,h:number){
    let low=Infinity;
    for(const bed of this.strata){
      const q=bed.at(s,z);
      if(q&&q.edge>=0&&h<q.high-.42)low=Math.min(low,q.low);
    }
    const list=this.local(s,z);
    if(list)for(const q of list){
      const x=s-q.x,y=z-q.z;
      if(h<q.bottom&&Math.abs(x)<=q.a&&Math.abs(y)<=q.b&&(!q.round||x*x+y*y<=q.a*q.a))low=Math.min(low,q.bottom);
    }
    return low;
  }
  // Walking tolerates small steps. A camera near plane must clear the actual
  // deck and roof, including their undersides, without the step allowance.
  eyeGap(s:number,z:number,h:number,r:number){
    let gap=Infinity;
    if(Math.abs(s-centre)<5 && Math.abs(z)<leaf+approach+2){
      const d=leaf-Math.abs(z),angle=this.leafAngle;
      const across=(h-deckHeight)*Math.cos(angle)-d*Math.sin(angle);
      const lateral=Math.abs(s-centre)-half-r;
      gap=Math.max(lateral,-d-approach-r,d-r,(h-deckHeight-r)*3,(deckHeight-.4-h-r)*3);
      gap=Math.min(gap,Math.max(lateral,-d-r,d-leaf*Math.cos(angle)-r,
        h-deckHeight-leaf*Math.sin(angle)-r,across-r,-.4-r-across));
    }
    for(const bed of this.strata){
      const q=bed.at(s,z);
      if(q)gap=Math.min(gap,Math.max(-q.edge-r,h-q.high-r,q.low-h-r));
    }
    const list=this.local(s,z);if(!list)return gap;
    for(const q of list){
      const x=Math.abs(s-q.x),d=Math.abs(z-q.z);
      if(x>q.a+2||d>q.b+2||h<q.bottom-1||h>q.top+1)continue;
      // Only the field glass (a single ray) passes through the actual
      // gap between boards and mullions. The orbit and body stay inside.
      if(r===0&&q.lights&&x<1.9&&Math.abs(x-.917*Math.round(x/.917))>.058&&
        q.lights.some(w=>Math.abs(h-w.h)<.715&&x<boardTravel(w)))continue;
      const top=q.top-q.rise*Math.min(1,Math.max(0,x-r)/q.a);
      const side=q.round?Math.hypot(x,d)-q.a:Math.max(x-q.a,d-q.b);
      gap=Math.min(gap,Math.max(side-r,(h-top-r)*3,(q.bottom-h-r)*3));
    }
    return gap;
  }
  push(s:number,z:number,h:number,r:number,height:number):[number,number]{
    // Permanent approaches end at the two pivots. A raised leaf stops a
    // walker at the hinge, but leaves the river navigable underneath it.
    if(!this.bridge&&Math.abs(s-centre)<half+r&&Math.abs(Math.abs(z)-leaf)<r+.5&&h+height>deckHeight-.4&&h<deckHeight+leaf*Math.sin(this.angle)){
      z=Math.sign(z)*(leaf+r+.01);
    }
    for(const bed of this.strata)if(bed.at(s,z))[s,z]=bed.avoid(s,z,h,r,height);
    const list=this.local(s,z);if(!list)return [s,z];
    for(const q of list){
      const top=q.top-q.rise*Math.min(1,Math.abs(s-q.x)/q.a);
      if(h+height<q.bottom||h>=top-(q.deck?.76:.29))continue;
      const x=s-q.x,d=z-q.z,ax=q.a+r-Math.abs(x),az=q.b+r-Math.abs(d);
      if(ax<=0||az<=0)continue;
      if(q.round){const l=Math.hypot(x,d);if(l<q.a+r){s=q.x+(l?x/l:1)*(q.a+r);z=q.z+(l?d/l:0)*(q.a+r);}}
      else {
        const point=clearBox(s,z,r,q.x-q.a,q.x+q.a,q.z-q.b,q.z+q.b);
        if(point)[s,z]=point;
      }
    }
    return [s,z];
  }
}
