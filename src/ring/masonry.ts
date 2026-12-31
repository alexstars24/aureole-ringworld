// Multiple walkable levels in one ground sample. The building kit registers
// real dimensions here, in metres. Each query only visits the local column.
import {sweepContact,sweepHeight,type Rod} from './sweep.ts';
import type { Stratum } from './strata.ts';
import type { House } from './villages.ts';
import { mill, wrap } from './country.ts';
import { clearBox,delta } from './rooms.ts';
import { CIRC } from './const.ts';
export interface Chime {s:number;z:number;h:number;r:number;length:number}
export interface Shutter {
  s:number;z:number;h:number;threshold:number;night?:boolean;open:boolean;slide:number;
}
export function boardTravel(w:Shutter){return 1.86*w.slide*w.slide*(3-2*w.slide);}
// Only exceptional latches need saving. Identity follows the opening,
// not the order that neighbourhoods happen to be built in.
const latch=(w:Shutter)=>[w.s,w.z,w.h].map(x=>Math.round(x*10)).join(':');
export function rememberBoards(windows:Shutter[]){
  return windows.filter(w=>w.open===w.night).map(w=>latch(w)+':'+Number(w.open));
}
export function restoreBoards(windows:Shutter[],saved?:string[]){
  const keys=new Set(saved);
  for(const w of windows){
    const key=latch(w);
    w.night=keys.has(key+':1')?true:keys.has(key+':0')?false:undefined;
    if(w.night!==undefined){w.open=w.night;w.slide=+w.open;}
  }
}
export function moveBoards(w:Shutter,night:boolean,dt:number){
  if(w.night!==night){
    w.open=!night;
    if(w.night===undefined)w.slide=+w.open;
    w.night=night;
  }
  const gap=+w.open-w.slide;
  w.slide+=Math.sign(gap)*Math.min(Math.abs(gap),Math.max(0,dt)*1.17);
}
type Stair={across:boolean;grade:number;low:number;nose:number;thickness?:number};
export interface Block {rake?:{grade:number;thickness:number};curve?:Rod;haunch?:{across:boolean;grade:number;span:number;shift:number};axes?:{c:number;s:number};stair?:Stair;bore?:number;lights?:Shutter[];indoor?:boolean;x:number;z:number;a:number;b:number;bottom:number;top:number;round:boolean;deck:boolean;rise:number}
// One continuous walking line through the centres of the treads. Collision
// probes can still clear the high nosings and the low soffit independently.
function stairLine(q:Block,s:number,z:number){
  const f=q.stair!,distance=f.across?delta(s-q.x):z-q.z;
  return (f.low+q.top)*.5+distance*f.grade;
}
function stairHeight(q:Block,s:number,z:number){
  const f=q.stair!,y=stairLine(q,s,z);
  // Ease the first half riser out of the landing without a step at its edge.
  return Math.max(f.low,Math.min(q.top,y+Math.min(f.nose,(y-f.low)*.5)));
}
// Walking can take a stair, not snap from beneath a thin roof to its top.
function stepUp(q:Block,top:number){
  if(q.rake)return Math.min(.29,q.rake.thickness);
  // A run can be climbable from its landing, but not from
  // underneath the first riser of a raised platform.
  if(q.stair)return q.stair.thickness&&!q.stair.nose?Math.min(.29,q.stair.thickness):Math.min(.76,top-q.bottom);
  // A narrow lintel or coping is not a stair. Never step through its underside.
  return Math.min(q.deck&&Math.min(q.a,q.b)>=.65?.76:.29,q.top-q.bottom);
}
// Inclined rails are solid only between their two faces. Project onto
// the actual run and clamp at the post rather than growing an AABB.
function railTop(q:Block,s:number,z:number,r=0){
  const {c,s:sn}=q.axes!,g=q.rake!.grade;
  const x=delta(s-q.x)*c+(z-q.z)*sn+Math.sign(g)*r;
  return q.top-Math.abs(g)*q.a+g*Math.max(-q.a,Math.min(q.a,x));
}
function underside(q:Block,s:number,z:number,r=0){
  if(q.rake)return railTop(q,s,z,-r)-q.rake.thickness;
  const f=q.stair;
  if(q.haunch){
    const {across,grade,span,shift}=q.haunch;
    const offset=q.axes?delta(s-q.x)*q.axes.c+(z-q.z)*q.axes.s:across?delta(s-q.x):z-q.z;
    const run=shift+offset-Math.sign(grade)*r;
    // Project the reveal outside the springer without extrapolating
    // the steepest tangent down into the water passage.
    return q.bottom+Math.abs(grade)*span+grade*Math.max(-span,Math.min(span,run));
  }
  return f?.thickness?stairHeight(q,s,z)-f.thickness-f.nose:q.bottom;
}
function inside(q:Block,x:number,z:number){
  if(q.axes){const {c,s}=q.axes;[x,z]=[x*c+z*s,z*c-x*s];}
  // Two rotated wedges can disagree by a few ulps at the crown.
  if(Math.abs(x)>q.a+1e-8||Math.abs(z)>q.b+1e-8)return false;
  if(!q.round)return true;
  const d=x*x+z*z;
  return d<=q.a*q.a&&(!q.bore||d>=q.bore*q.bore);
}
// Each half runs from the middle to the hinge, then along a fixed approach.
export const crossing={...mill,h:22.1,width:5.3,leaf:26,approach:27,thickness:.55,rail:2.49,winches:[30,47]};
const {s:centre,h:deckHeight,leaf,approach}=crossing,half=crossing.width/2;
// Registration includes a two-metre margin. Keep street probes local even
// among the court's thousands of thin individual pieces.
const cell=8,raised=1.17;
const {thickness,rail}=crossing;
// In the plane of a leaf, d points from the pivot towards midstream.
// Project the actual timber section onto a vertical line at this d.
function deckAt(d:number,a:number){
  if(d<0)return d>=-approach?deckHeight:-Infinity;
  return d<=leaf*Math.cos(a)?deckHeight+d*Math.tan(a):-Infinity;
}
function boardGap(d:number,y:number,a:number,r:number,top=0){
  const c=Math.cos(a),t=Math.sin(a),along=d*c+y*t,normal=y*c-d*t;
  return Math.max(-along,along-leaf,normal-top,-thickness-normal)-r;
}
const key=(i:number,j:number)=>(i+CIRC/cell)%(CIRC/cell)*2048+j;
export class Masonry {
  strata:Stratum[]=[];
  fragments:import('./talus.ts').Fragment[]=[];
  rooms:House[]=[];
  windows:Shutter[]=[];
  chimes:Chime[]=[];
  benches:{s:number;z:number;h:number;face:1|-1}[]=[];
  grid=new Map<number,Block[]>();
  private travel=1;
  private direction=0;
  private queued=false;
  get bridge(){return !this.travel&&!this.direction;}
  set bridge(down:boolean){this.travel=down?0:1;this.direction=0;this.queued=false;}
  get leafAngle(){return raised*this.travel*this.travel*(3-2*this.travel);}
  get moving(){return this.direction!==0;}
  get waiting(){return this.queued;}
  get admitting(){return this.bridge&&!this.queued;}
  get targetDown(){return this.bridge||this.direction<0;}
  release(){if(!this.moving&&!this.bridge)this.direction=-1;}
  requestLift(){if(this.bridge)this.queued=!this.queued;}
  advance(dt:number,occupied=false){
    if(dt<=0)return false;
    if(this.queued&&!occupied){this.queued=false;this.direction=1;}
    if(!this.direction)return false;
    const started=this.travel===0||this.travel===1;
    this.travel=Math.max(0,Math.min(1,this.travel+dt*this.direction*.52));
    if(this.travel===0||this.travel===1)this.direction=0;
    return started;
  }
  add(x:number,z:number,width:number,depth:number,bottom:number,top:number,round=false,deck=false,rise=0):Block{
    const a=width/2,b=depth/2,box={x,z,a,b,bottom,top,round,deck,rise};
    for(let i=Math.floor((x-a-2)/cell);i<=Math.floor((x+a+2)/cell);i++) for(let j=Math.floor((z-b-2)/cell);j<=Math.floor((z+b+2)/cell);j++){
      const k=key(i,j);if(!this.grid.has(k))this.grid.set(k,[]);this.grid.get(k)!.push(box);
    }
    return box;
  }
  // Index the enclosing cell rectangle only. A ray or shoulder meets
  // the variable-radius section, never the surrounding box.
  sweep(v:Rod){
    const d=2*Math.max(v.r,v.r+v.dr);
    this.add(v.s+v.x/2,v.z+v.d/2,d+Math.abs(v.x),d+Math.abs(v.d),v.low,v.high).curve=v;
  }
  // Clip the underside against the actual two ends of a voussoir.
  // An average height leaves an opening through each steep springer.
  arch(x:number,z:number,across:boolean,width:number,depth:number,mid:number,rise:number,top:number,skirt=0){
    const shift=skirt*.5,run=width+Math.abs(skirt);
    const q=this.add(x+(across?shift:0),z+(across?0:shift),across?run:depth,across?depth:run,mid-Math.abs(rise),top);
    q.haunch={across,grade:2*rise/width,span:width*.5,shift};
    return q;
  }
  // Only angled members pay for a basis transform. Index the projected
  // bounds once, then use the member's local section for all four queries.
  beam(x:number,z:number,length:number,width:number,bottom:number,top:number,angle:number){
    const c=Math.cos(angle),s=Math.sin(angle);
    const q=this.add(x,z,Math.abs(length*c)+Math.abs(width*s),Math.abs(length*s)+Math.abs(width*c),bottom,top);
    q.axes={c,s};q.a=length/2;q.b=width/2;return q;
  }
  // Around a drum the opening is tangent to the circle. Resolve each
  // wedge along its own axis rather than a chain of overlapping discs.
  archBeam(s:number,z:number,a:number,width:number,depth:number,mid:number,rise:number,top:number,skirt:number){
    const shift=skirt*.5;
    const q=this.beam(s+shift*Math.cos(a),z+shift*Math.sin(a),width+Math.abs(skirt),depth,mid-Math.abs(rise),top,a);
    q.haunch={across:true,grade:2*rise/width,span:width*.5,shift};
    return q;
  }
  rail(s:number,z:number,h:number,ds:number,dz:number,dh:number,width:number,thickness:number){
    const length=Math.hypot(ds,dz);
    const q=this.beam(s+ds/2,z+dz/2,length,width,h+Math.min(0,dh),h+Math.max(0,dh)+thickness,Math.atan2(dz,ds));
    q.rake={grade:dh/length,thickness};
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
    if(list)for(const q of list)if(q.stair&&inside(q,delta(s-q.x),z-q.z)&&Math.abs(stairHeight(q,s,z)-h)<.01)return q.stair;
  }
  // A long deck appears in many search cells. Draw it only once on a plan.
  decks(){
    const result=new Set<Block>();
    for(const list of this.grid.values())for(const q of list)if(q.deck&&!q.rise&&!q.indoor)result.add(q);
    return result;
  }
  nearConstruction(s:number,z:number,r:number){
    // The movable bridge is analytic, outside the static block grid.
    if(Math.abs(s-centre)<5+r&&Math.abs(z)<leaf+approach+2+r)return true;
    for(let i=Math.floor((s-r)/cell);i<=Math.floor((s+r)/cell);i++)
      for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++)
        if(this.grid.has(key(i,j)))return true;
    return false;
  }
  local(s:number,z:number){return this.grid.get(key(Math.floor(wrap(s)/cell),Math.floor(z/cell)));}
  support(s:number,z:number,h:number){
    let y=-Infinity;
    if(Math.abs(s-centre)<half&&Math.abs(z)<=leaf+approach){
      const top=deckAt(leaf-Math.abs(z),this.leafAngle);
      if(h>=top-.42)y=top;
    }
    for(const bed of this.strata){
      const q=bed.at(s,z);
      if(q&&q.edge>=0&&h>=q.high-.42)y=Math.max(y,q.high);
    }
    const list=this.local(s,z);if(!list)return y;
    for(const q of list){
      if(h<q.bottom-.76)continue;
      const x=delta(s-q.x),d=z-q.z;
      if(!inside(q,x,d))continue;
      const top=q.curve?sweepHeight(q.curve,s,z,1):q.rake?railTop(q,s,z):q.stair?stairHeight(q,s,z):q.top-q.rise*Math.abs(x)/q.a;
      if(h>=top-stepUp(q,top))y=Math.max(y,top);
    }
    return y;
  }
  // Jumping into the middle of a flat overhang has no lateral normal.
  // Limit vertical travel first, and let the side probe handle the lips.
  soffit(s:number,z:number,h:number){
    let low=Infinity;
    if(Math.abs(s-centre)<half&&Math.abs(z)<=leaf+approach){
      const d=leaf-Math.abs(z),a=this.leafAngle;
      const bottom=deckAt(d,a)-thickness/(d>0?Math.cos(a):1);
      if(h<bottom)low=bottom;
    }
    for(const bed of this.strata){
      const q=bed.at(s,z);
      if(q&&q.edge>=0&&h<q.high-.42)low=Math.min(low,q.low);
    }
    const list=this.local(s,z);
    if(list)for(const q of list){
      const x=delta(s-q.x),y=z-q.z;
      if(!inside(q,x,y))continue;
      const ceiling=q.curve?sweepHeight(q.curve,s,z,-1):underside(q,s,z);
      if(h<ceiling)low=Math.min(low,ceiling);
    }
    return low;
  }
  // Walking tolerates small steps. A camera near plane must clear the actual
  // deck and roof, including their undersides, without the step allowance.
  eyeGap(s:number,z:number,h:number,r:number,builtOnly=false){
    let gap=Infinity;
    if(Math.abs(s-centre)<5 && Math.abs(z)<leaf+approach+2){
      const d=leaf-Math.abs(z),a=this.leafAngle,y=h-deckHeight;
      const distance=(x:number,top:number)=>Math.max(x-r,
        Math.min(Math.max(-d-approach,d,y-top,-thickness-y)-r,boardGap(d,y,a,r,top)));
      gap=Math.min(distance(Math.abs(s-centre)-half,0),distance(Math.abs(Math.abs(s-centre)-rail)-.09,1.12));
    }
    if(!builtOnly)for(const bed of this.strata){
      const q=bed.at(s,z,true);
      if(q)gap=Math.min(gap,Math.max(-q.edge-r,h-q.high-r,q.low-h-r));
    }
    const list=this.local(s,z);if(!list)return gap;
    for(const q of list){
      if(q.curve){
        if(h>q.top+r+2||h<q.bottom-r-2)continue;
        gap=Math.min(gap,sweepContact(q.curve,s,z,h,0,r).distance);
        continue;
      }
      if(h<q.bottom-1||h>q.top+1)continue;
      let x=delta(s-q.x),d=z-q.z;
      if(q.axes){const a=q.axes;[x,d]=[x*a.c+d*a.s,d*a.c-x*a.s];}
      x=Math.abs(x);d=Math.abs(d);
      if(x>q.a+2||d>q.b+2)continue;
      // Only the field glass (a single ray) passes through the actual
      // gap between boards and mullions. The orbit and body stay inside.
      if(r===0&&q.lights&&x<1.9&&Math.abs(x-.917*Math.round(x/.917))>.058&&
        q.lights.some(w=>Math.abs(h-w.h)<.715&&x<boardTravel(w)))continue;
      const stair=q.stair,margin=stair?Math.abs(stair.grade)*r:0;
      // Use the leading edges, not the eased foot path, even on the
      // first tread.
      const top=q.rake?railTop(q,s,z,r):stair?Math.min(q.top,Math.max(stair.low,stairLine(q,s,z)+margin)+2*stair.nose):q.top-q.rise*Math.min(1,Math.max(0,x-r)/q.a);
      const side=q.round?Math.max(Math.hypot(x,d)-q.a,q.bore?q.bore-Math.hypot(x,d):-Infinity):Math.max(x-q.a,d-q.b);
      gap=Math.min(gap,Math.max(side-r,(h-top-r)*3,(underside(q,s,z,r)-margin-h-r)*3));
    }
    return gap;
  }
  push(s:number,z:number,h:number,r:number,height:number):[number,number]{
    // Clip against the sloping boards at body height, not an invisible
    // vertical plane extending from the axle to the height of the tip.
    const dx=s-centre;
    if(Math.abs(dx)<half+r&&Math.abs(z)<leaf+approach+r){
      const d=leaf-Math.abs(z),a=this.leafAngle,y=h-deckHeight;
      const c=Math.cos(a),t=Math.sin(a),side=Math.sign(z)||1;
      if(a>0&&y+height> -thickness&&y<leaf*t){
        // Horizontal section of the rotated slab between boots and head.
        const lo=Math.max(0,y*c/t),hi=Math.min(leaf*c+thickness*t,((y+height)*c+thickness)/t);
        if(lo<=hi&&d>lo-r&&d<hi+r&&(a>.52||deckAt(d,a)>h+.42||d>leaf*c)){
          const escape=Math.min(d-lo+r,hi+r-d);
          if(half+r-Math.abs(dx)<escape)s=centre+Math.sign(dx||1)*(half+r);
          else z=side*(leaf-(d-lo<hi-d?lo-r-.001:hi+r+.001));
        }
      }
      const top=deckAt(leaf-Math.abs(z),a);
      if(h<top+1.12&&h+height>top-thickness&&Math.abs(Math.abs(dx)-rail)<r+.09){
        s=centre+Math.sign(dx)*(rail+(Math.abs(dx)<rail?-1:1)*(r+.09));
      }
    }
    for(const bed of this.strata)if(bed.at(s,z))[s,z]=bed.avoid(s,z,h,r,height);
    const list=this.local(s,z);if(!list)return [s,z];
    for(const q of list){
      if(h+height<q.bottom||h>=q.top)continue;
      if(q.curve){
        const v=q.curve;
        if(Math.abs(delta(s-q.x))>q.a+r||Math.abs(z-q.z)>q.b+r)continue;
        const hit=sweepContact(v,s,z,h,height,r);
        if(hit.distance>=0||hit.rise>=hit.radius)continue;
        const y=sweepHeight(v,s,z,1);
        if(Number.isFinite(y)&&h>=y-.29)continue;
        const len=Math.hypot(hit.u,hit.w),radius=Math.sqrt(hit.radius**2-hit.rise**2)+r;
        if(len<1e-7){s+=radius;continue;}
        if(len<radius){s+=hit.u*(radius/len-1);z+=hit.w*(radius/len-1);}
        continue;
      }
      const top=q.rake?railTop(q,s,z,r):q.stair?stairHeight(q,s,z):q.top-q.rise*Math.min(1,Math.abs(delta(s-q.x))/q.a);
      if(h+height<underside(q,s,z,r)||h>=top-stepUp(q,top))continue;
      if(q.axes){
        const a=q.axes,x=delta(s-q.x),d=z-q.z;
        const point=clearBox(x*a.c+d*a.s,d*a.c-x*a.s,r,-q.a,q.a,-q.b,q.b);
        if(point){
          s=q.x+point[0]*a.c-point[1]*a.s;
          z=q.z+point[0]*a.s+point[1]*a.c;
        }
        continue;
      }
      const x=delta(s-q.x),d=z-q.z,ax=q.a+r-Math.abs(x),az=q.b+r-Math.abs(d);
      if(ax<=0||az<=0)continue;
      if(q.round){
        const l=Math.hypot(x,d);
        const target=q.bore&&q.bore>r&&l<(q.bore+q.a)/2?Math.min(l,q.bore-r):Math.max(l,q.a+r);
        if(target!==l){s=q.x+(l?x/l:1)*target;z=q.z+(l?d/l:0)*target;}
      }
      else {
        const point=clearBox(x,d,r,-q.a,q.a,-q.b,q.b);
        if(point){s=q.x+point[0];z=q.z+point[1];}
      }
    }
    return [s,z];
  }
}
