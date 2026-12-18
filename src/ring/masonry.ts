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
type Stair={across:boolean;grade:number;low:number;nose:number;thickness?:number};
export interface Block {stair?:Stair;bore?:number;lights?:Shutter[];indoor?:boolean;x:number;z:number;a:number;b:number;bottom:number;top:number;round:boolean;deck:boolean;rise:number}
// One continuous walking line through the centres of the treads. Collision
// probes can still clear the high nosings and the low soffit independently.
function stairLine(q:Block,s:number,z:number){
  const f=q.stair!,distance=f.across?s-q.x:z-q.z;
  return (f.low+q.top)*.5+distance*f.grade;
}
function stairHeight(q:Block,s:number,z:number){
  const f=q.stair!,y=stairLine(q,s,z);
  // Ease the first half riser out of the landing without a step at its edge.
  return Math.max(f.low,Math.min(q.top,y+Math.min(f.nose,(y-f.low)*.5)));
}
function underside(q:Block,s:number,z:number){
  const f=q.stair;
  return f?.thickness?stairHeight(q,s,z)-f.thickness-f.nose:q.bottom;
}
function inside(q:Block,x:number,z:number){
  if(Math.abs(x)>q.a||Math.abs(z)>q.b)return false;
  if(!q.round)return true;
  const d=x*x+z*z;
  return d<=q.a*q.a&&(!q.bore||d>=q.bore*q.bore);
}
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
  benches:{s:number;z:number;h:number;face:1|-1}[]=[];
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
  stairs(across:boolean,centre:number,start:number,end:number,width:number,low:number,high:number,count:number,bottom:number,thickness?:number){
    const mid=(start+end)/2,run=Math.abs(end-start),nose=count?(high-low)/(2*count):0;
    const q=this.add(across?mid:centre,across?centre:mid,across?run:width,across?width:run,bottom,high,false,true);
    q.stair={across,grade:(high-low)/(end-start),low,nose,thickness};
    q.indoor=!!thickness;
    return q;
  }
  stairAt(s:number,z:number,h:number){
    const list=this.local(s,z);
    if(list)for(const q of list)if(q.stair&&inside(q,s-q.x,z-q.z)&&Math.abs(stairHeight(q,s,z)-h)<.01)return q.stair;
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
      if(!inside(q,x,d))continue;
      const top=q.stair?stairHeight(q,s,z):q.top-q.rise*Math.abs(x)/q.a;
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
      if(!inside(q,x,y))continue;
      const ceiling=underside(q,s,z);
      if(h<ceiling)low=Math.min(low,ceiling);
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
      const stair=q.stair,margin=stair?Math.abs(stair.grade)*r:0;
      // Use the leading edges, not the eased foot path, even on the
      // first tread.
      const top=stair?Math.min(q.top,Math.max(stair.low,stairLine(q,s,z)+margin)+2*stair.nose):q.top-q.rise*Math.min(1,Math.max(0,x-r)/q.a);
      const side=q.round?Math.max(Math.hypot(x,d)-q.a,q.bore?q.bore-Math.hypot(x,d):-Infinity):Math.max(x-q.a,d-q.b);
      gap=Math.min(gap,Math.max(side-r,(h-top-r)*3,(underside(q,s,z)-margin-h-r)*3));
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
      if(h+height<q.bottom||h>=q.top)continue;
      const top=q.stair?stairHeight(q,s,z):q.top-q.rise*Math.min(1,Math.abs(s-q.x)/q.a);
      if(h+height<underside(q,s,z)||h>=top-(q.deck?.76:.29))continue;
      const x=s-q.x,d=z-q.z,ax=q.a+r-Math.abs(x),az=q.b+r-Math.abs(d);
      if(ax<=0||az<=0)continue;
      if(q.round){
        const l=Math.hypot(x,d);
        const target=q.bore&&q.bore>r&&l<(q.bore+q.a)/2?Math.min(l,q.bore-r):Math.max(l,q.a+r);
        if(target!==l){s=q.x+(l?x/l:1)*target;z=q.z+(l?d/l:0)*target;}
      }
      else {
        const point=clearBox(s,z,r,q.x-q.a,q.x+q.a,q.z-q.b,q.z+q.b);
        if(point)[s,z]=point;
      }
    }
    return [s,z];
  }
}
