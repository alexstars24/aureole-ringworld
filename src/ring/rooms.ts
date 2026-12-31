// The public rooms share one physical plan with their rendered fittings. Coordinates are
// relative to the floor, with the front at +z. The central aisle is always unobstructed.
import type { House,Style } from './villages.ts';
import { CIRC } from './const.ts';
export const DOOR = 1.12, LINTEL = 2.65, CEILING = 3.35;
// x0,x1,y0,y1,z0,z1. A raked board has parallel upper and lower
// faces. Heights are measured at the low-coordinate end of its span.
export type Box = [number,number,number,number,number,number] & {step?:number;slope?:{axis:0|2;grade:number}};
export function rakeBox(box:Box,axis:0|2,rise:number){
  box.slope={axis,grade:rise/(box[axis*2+1]-box[axis*2])};
  return box;
}
export function rakeHeight(box:Box,x:number,z:number){
  const s=box.slope;
  return s?s.grade*(s.axis===0?x-box[0]:z-box[4]):0;
}
export interface Room {
  // Both the body and a following camera meet projecting trim. Keep
  // the walking space below a canopy separate from the surface above.
  trim:Box[];
  lights?:import('./masonry.ts').Shutter[];
  fit?:{trade:string;door:number;doorX:number;front:number;steps:Box[];windows:number[];runner:number;style?:Style;stove?:Box};
  stairs?:{rise:number;levels:number;edge:number;run:number};
  partition?:boolean;plan?:number;domestic?:boolean;
  pitch:number;hip:boolean;name:string;walls:Box[];furniture:Box[];
}
export function makeRoom(w: number, d: number, name: string, pitch = 0, hip = false): Room {
  const x = w/2, z = d/2, t = 0.16;
  return { name, pitch, hip, trim:[], walls: [[-x,-x+t,0,CEILING,-z,z],[x-t,x,0,CEILING,-z,z],[-x,x,0,CEILING,-z,-z+t],
    [-x,-DOOR,0,CEILING,z-t,z],[DOOR,x,0,CEILING,z-t,z],[-DOOR,DOOR,LINTEL,CEILING,z-t,z]],
    furniture: [[-x+0.25,-x+0.79,0,0.49,-z+0.6,z-0.6],[-1.24,1.24,0,0.92,-z+0.26,-z+1.14],
      [x-0.91,x-0.25,0,0.8,-z+0.48,-z+1.72]] };
}
// Furniture is specified in local metres. Tall fixed fixtures go with the
// walls: they must stop the camera as well as the body, not act as steps.
export function furnished(name:string,pitch:number,hip:boolean,domestic=false,area=0):Room {
  const room=makeRoom(10,8,name,pitch,hip);
  room.domestic=domestic;
  if(domestic){
    room.plan=area+1;
    // Sleeping alcove on the quieter side. The joiner, binder and weaver
    // need a wall bench; the lock keeper has a second narrow cot.
    const side=[1,-1,-1,1,-1,1,1,-1][area];
    const set=(x:number,z:number,w:number,d:number,h:number):Box=>[side*x-w/2,side*x+w/2,0,h,z-d/2,z+d/2];
    const tableZ=[1.52,.61,1.24,-.24,.33,.24,1.81,.28][area];
    const bx=[2,3,5].includes(area)?3.42:2.76;
    room.furniture=[set(-3.74,2.02,1.6,2.8,.74),[-1.24,1.24,0,.92,-3.74,-2.86],
      set(bx,tableZ,1.46,2.2,.81),set(bx-1.14,tableZ,.41,1.84,.45)];
    if(area===4)room.furniture.push(set(-2.1,2.35,1.18,1.77,.57));
    room.partition=[2,3,5,7].includes(area);
    if(room.partition)room.walls.push(set(-3.74,.49,1.67,.13,2.44));
    room.walls.push([-4.6,-2.39,0,3.35,-3.85,-2.72],[2.53,4.54,0,2.35,-3.84,-3.23]);
  }else{
    room.walls.push([-4.61,-2.20,0,2.77,-3.84,-3.46]);
  }
  // A demonstration frame, loom, book press or model stands on this dresser.
  if(!domestic)room.walls.push([1.65,3.96,0,2.28,-3.84,-3.03]);
  return room;
}
// Every lane dwelling and street workshop gets a measured plan. Dimensions
// below are in the door frame; beds fit crosswise with a clear central aisle.
export const isStore=(trade:string)=>['malt','byre','truss','stone','warehouse','mill'].includes(trade);
export const isPublicRoom=(trade:string)=>['keep','council','gallery','cloister','court','cistern','watch'].includes(trade);
export const runnerHalfWidth=(trade:string,w:number)=>w>16&&isPublicRoom(trade)?1.46:.52;
// A bench outlives its tenant. The same work sets both the furniture
// on the right or left of the aisle and the resident's hand movements.
export type Craft='weave'|'turn'|'bind'|'measure';
const workshops:Craft[][]=[
  ['bind','measure','turn'],['measure','turn','weave'],['turn','bind','weave'],['weave','weave','turn'],
  ['measure','bind','turn'],['bind','weave','measure'],['measure','turn','bind'],['weave','bind','turn'],
];
export function craftAt(q:House){
  const row=workshops[Math.floor(q.s/3000)%8];
  return row[Math.floor(q.seed*293)%row.length];
}

export function household(q:House,trade:string,approach:number,style?:Style,doorX=0):Room{
  const a=q.w/2,b=q.d/2,round=q.round,wide=a>=3.6;
  const open=!round&&trade==='cottage'&&(craftAt(q)==='weave'||q.seed*79%1<.29);
  const door=open?Math.min(1.62,Math.max(.82,a-1.19)):isStore(trade)?1.51:wide?1.03:.82;
  const front=round?Math.sqrt(a*a-door*door):b;
  const plan=makeRoom(q.w,q.d,trade,style?style.pitch*(q.loft?1.1:1):0,style?.roofKind==='hip');
  const rise=Math.max(.14,q.floor-approach),count=Math.ceil(rise/.235);
  const countBays=Math.max(1,Math.floor(q.d/3.1));
  const windows=round?[]:Array.from({length:countBays},(_,i)=>(i-(countBays-1)*.5)*q.d/countBays);
  const runner=Math.min(isStore(trade)?2.3:a>8?q.d*.82:5.3,q.d-1.52);
  plan.fit={trade,door,doorX,front,style,windows,runner,steps:Array.from({length:count},(_,i):Box=>
    [doorX-door-.09,doorX+door+.09,-rise-.34,-rise*(i+1)/(count+1),front+i*.31,front+(i+1)*.31])};
  const height=CEILING;
  plan.walls=round?[]:[[-a,-a+.16,0,height,-b,b],[a-.16,a,0,height,-b,b],[-a,a,0,height,-b,-b+.16],
    [-a,doorX-door,0,height,b-.16,b],[doorX+door,a,0,height,b-.16,b]];
  for(const k of [-1,1]){
    const x=doorX+k*(door+.01);
    plan.trim.push([x-.07,x+.07,0,LINTEL,front-.18,front+.18]);
  }
  plan.trim.push([doorX-door-.2,doorX+door+.2,LINTEL-.05,LINTEL+.13,front-.24,front+.24]);
  plan.walls.push([doorX-door,doorX+door,LINTEL,height,front-.16,front]);
  const side=q.seed<.5?1:-1;
  const set=(x:number,z:number,w:number,d:number,h:number):Box=>[side*x-w/2,side*x+w/2,0,h,z-d/2,z+d/2];
  const pad=round?.55:.26,span=round?Math.min(1.86,(b-pad)*1.52):2.02;
  const shift=round?0:(b-span/2-.29)*(q.seed*2-1);
  plan.furniture=[set(-a+pad+.38,shift,.76,span,.57),set(a-pad-.36,-shift,.72,Math.min(1.75,b*.88),.8),
    set(0,-b+.47,Math.min(a*.87,1.65),.42,1.48)];
  if(!round&&a>2.61&&b>2.22&&q.seed>.22){
    const x=-a*.55;
    const stove:Box=[x-.49,x+.49,0,CEILING,-b+.16,-b+.91];
    plan.fit.stove=stove;plan.walls.push(stove);
    // Keep the sleeper and the rack clear of the chimney breast.
    for(const box of plan.furniture.slice(0,2))if(box[0]<0&&box[4]<-b+1.02){
      const delta=-b+1.02-box[4];box[4]+=delta;box[5]+=delta;
    }
  }
  if(wide&&trade!=='cottage'){
    plan.furniture.push(set(a-1.48,Math.max(1.84-b,-shift),.4,1.55,.44));
    const rows=Math.floor(b/2.5);
    // Align work tables with the open bays rather than passing their ends
    // through the columns. Leave the central aisle and both door jambs free.
    const lanes=a>8?Array.from({length:Math.floor((a-2.1)/5.2)},(_,i)=>6+i*5.2):[a*.48];
    for(const lane of lanes)for(let j=0;j<rows;j++)for(const k of [-1,1]){
      const z=(j-(rows-1)*.5)*3.1;
      if(Math.abs(side*k*lane-doorX)<1.25||a-lane-1.48<.8)continue;
      if((trade==='terrace'||trade==='loft'||trade==='bridge')&&k<0)continue;
      plan.furniture.push(set(k*lane,z,.88,2.28,.82));
    }
  }
  // Arcades carry the long spans of the keeps and chapter house. They
  // belong to the collision plan, not just to the drawing of the hall.
  if(!round&&a>8)for(let x=3.4;x<a-1.8;x+=5.2)for(const sign of [-1,1]){
    for(let t=-b+2.65;t<=b-2;t+=4.9)plan.walls.push([x*sign-.28,x*sign+.28,0,CEILING,t-.28,t+.28]);
  }
  return plan;
}

// The first upper landing replaces the downstairs sleeping bay, never
// duplicates it. Keep the same footprint for a closed linen chest.
export function berth(q:House):Box {
  const {stairs,furniture}=q.room!;
  if(!stairs)return furniture[0];
  const left=-q.w*.5+.39;
  return [left,left+1,stairs.rise,stairs.rise+.62,-1.08,1.08];
}

// Oil on the centre shelf or the right edge of the writing desk. The
// switch, glass and light share a local position even in the largest hall.
export function roomLamp(q:House){
  if(!q.room!.fit)return {x:.96,y:1.075,z:-q.d/2+.68};
  const [l,r,,,a,b]=q.room!.furniture[2];
  return {x:(l+r)/2,y:1.68,z:(a+b)/2};
}
export const lampKey=(q:House)=>Math.round(q.s*100)+':'+Math.round(q.z*100);

// The workroom looks onto the street. Keep a collision wall for the
// walker, but leave the four lights between the mullions open to sight.
export function streetLight(q:House){
  const fit=q.room?.fit;
  if(!fit||fit.doorX!==0||q.round||!['cottage','terrace','loft'].includes(fit.trade))return;
  const space=q.w*.5-fit.door-.45;
  if(space<=1.04)return;
  const x=-(fit.door+.15+space*.5),w=Math.min(space-.04,1.33);
  return {x,w,left:x-w/2,right:x+w/2,low:1.01,high:2.22,bar:1.72};
}

// Sight passes through window lights; a walker and the camera boom cannot
// squeeze between the mullions. The long walls are the first two boxes.
export function blocksSight(q:House,x:number,z:number,y:number){
  const plan=q.room!,fit=plan.fit;
  if(q.round&&y<CEILING&&Math.abs(Math.hypot(x,z)-q.w/2)<.13&&(z<0||Math.abs(x)>fit!.door))return true;
  return plan.walls.some(([l,r,b,a,k,j],index)=>{
    if(x<l||x>r||z<k||z>j||y<b||y>a)return false;
    if(index===3){
      const light=streetLight(q);
      if(light&&x>light.left+.04&&x<light.right-.04&&Math.abs(x-light.x)>.034&&
        y>light.low&&y<light.high&&Math.abs(y-light.bar)>.035)return false;
    }
    if(index>1||q.round)return true;
    if(!fit)return !(y>1.09&&y<2.48&&Math.abs(z+.28)<.91);
    return !(y>1.06&&y<2.36&&Math.abs(y-2.04)>.034&&fit.windows.some(t=>Math.abs(z-t)<.54&&Math.abs(z-t)>.038));
  });
}

export function insideRoom(q:House,x:number,z:number){
  return q.round?Math.hypot(x,z)<=q.w/2&&z<=q.room!.fit!.front:Math.abs(x)<=q.w/2&&Math.abs(z)<=q.d/2;
}
// Keep the stair and both landings free of randomly placed work tables.
// A bed that faced this wall moves to the inner face of the stringer.
export function stairPlan(q:House,levels:number,rise:number){
  if(levels<2)return;
  const plan=q.room!,edge=q.w*.5-2.05,run=rise>4?6.4:5.36;
  plan.stairs={levels,rise,edge,run};
  plan.furniture=plan.furniture.filter((box,i)=>{
    if(i<2&&box[0]>0){
      const len=box[5]-box[4],width=box[1]-box[0];
      box[1]=edge-.16;box[0]=box[1]-width;
      box[4]=-len*.5;box[5]=len*.5;
    }
    if(i<3)return true;
    return box[1]<0;
  });
}

export function roomAt(candidates:House[],s:number,z:number,h:number){
  for(const q of candidates){
    const stair=q.room!.stairs;
    if(h<q.floor-.12||h>q.floor+(stair?stair.rise*stair.levels:CEILING)||!nearRoom(q,s,z))continue;
    const [x,t]=roomLocal(q,s,z),plan=q.room!,fit=plan.fit;
    if(!insideRoom(q,x,t))continue;
    if(stair&&h>q.floor+.95){
      const level=Math.round((h-q.floor)/stair.rise);
      const rug=level>0&&level<stair.levels&&Math.abs(h-q.floor-level*stair.rise)<.1&&
        Math.abs(x)<Math.min(1.225,q.w*.12)&&Math.abs(t)<Math.min(3.56,q.d*.5-1.22);
      const window=q.room!.lights?.[level-1];
      const aperture=window?window.slide**2*(3-2*window.slide)/(1+((window.s-s)**2+(window.z-z)**2)/13):0;
      return {rug,hearth:null,aperture};
    }
    const rug=fit?Math.abs(x)<runnerHalfWidth(fit.trade,q.w)&&Math.abs(t-.23)<fit.runner/2:Math.abs(x)<.65&&t>1.27-q.d/2&&t<q.d/2-.42;
    const stove=fit?.stove, dx=stove?(stove[0]+stove[1])/2:-3.51,dz=stove?stove[5]-.25:-3.22;
    const c=Math.cos(q.heading),v=Math.sin(q.heading);
    const hearth=stove||plan.domestic?{s:q.s+v*dx+c*dz,z:q.z-c*dx+v*dz,h:q.floor+.5}:null;
    return {rug,hearth};
  }
  return null;
}

// Small buckets avoid scanning the entire population of houses for every
// stair, slope and camera sample. The margin covers the longest camera arm.
export function roomIndex(rooms:House[],margin=22){
  const grid=new Map<number,House[]>(),size=48,empty:House[]=[];
  const key=(i:number,j:number)=>((i+CIRC/size)%(CIRC/size))*128+j;
  for(const q of rooms){
    const radius=Math.hypot(q.w,q.d)*.5+margin;
    for(let i=Math.floor((q.s-radius)/size);i<=Math.floor((q.s+radius)/size);i++)
      for(let j=Math.floor((q.z-radius)/size);j<=Math.floor((q.z+radius)/size);j++){
        const k=key(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k)!.push(q);
      }
  }
  return (s:number,z:number)=>grid.get(key(Math.floor(s/size),Math.floor(z/size)))??empty;
}
export const delta = (a: number) => a > CIRC/2 ? a-CIRC : a < -CIRC/2 ? a+CIRC : a;
export function roomLocal(q: House,s: number,z: number) {
  const ds = delta(s-q.s), dz = z-q.z, sf = Math.sin(q.heading), cf = Math.cos(q.heading);
  return [ds*sf-dz*cf,ds*cf+dz*sf];
}
export function nearRoom(q: House,s: number,z: number,pad = Math.max(8,Math.hypot(q.d,q.w)*.5+2)) { return Math.abs(delta(s-q.s)) < pad && Math.abs(z-q.z) < pad; }
export function roomFloor(q: House,x: number,z: number,foot = -Infinity) {
  const fit=q.room!.fit;
  if(foot>=q.floor+2.4){
    let support=-Infinity;
    for(const box of q.room!.trim){
      const [l,r,base,top,a,b]=box;
      if(base<2.4||z<a||z>b||x<l||x>r)continue;
      const height=q.floor+top+rakeHeight(box,x,z);
      if(foot>=height-1e-5)support=Math.max(support,height);
    }
    if(support>-Infinity)return support;
  }
  if (insideRoom(q,x,z)) {
    // An elevated bridge shop must never pull a swimmer up from the river.
    if(fit&&!fit.style&&foot<q.floor-2.2)return -Infinity;
    let support=q.floor;
    for (const [l,r,,height,a,b] of q.room!.furniture) {
      const top = q.floor+height;
      if (foot >= top-1e-5 && x >= l && x <= r && z >= a && z <= b) support=Math.max(support,top);
    }
    for(const box of q.room!.trim){
      const [l,r,,height,a,b]=box;
      if(x<l||x>r||z<a||z>b)continue;
      const top=q.floor+height+rakeHeight(box,x,z);
      if(foot>=top-1e-5)support=Math.max(support,top);
    }
    return support;
  }
  if(fit){
    if(foot<q.floor+fit.steps[0][2]-1||Math.abs(x-fit.doorX)>fit.door+.09||z<fit.front)return -Infinity;
    const step=fit.steps[Math.floor((z-fit.front)/.31)];
    return step?q.floor+step[3]:-Infinity;
  }
  if (Math.abs(x) <= DOOR && z > q.d/2 && z < q.d/2+0.85) return q.floor-0.1;
  return -Infinity;
}
// A street gable puts its ridge along local Z. The circular reed dwellings have a pitched conical cap, not a square collider.
export function roofHeight(q:House,style:Style,x:number,z:number){
  const wall=q.floor+CEILING,width=q.w*.5,depth=q.d*.5;
  if(q.round){
    const r=Math.hypot(x,z),e=width+.6;
    return r>e?-Infinity:wall+(e-r)*Math.tan(style.pitch)-.25*r/e;
  }
  const o=[1,2,4].includes(style.roofPat)?.7:.45;
  const dx=width-Math.abs(x),dz=depth-Math.abs(z);
  if(dx< -o||dz< -o)return -Infinity;
  if(style.roofKind==='flat')return Math.min(dx,dz)>=-.1?wall+.15:-Infinity;
  // Interpolate the side triangle even on the narrower hipped cottages.
  const run=style.roofKind==='hip'?Math.min(dz,(dx+o)*(depth+o)/(Math.min(width,depth)+o)-o):style.streetGable?dx:dz;
  return wall+run*Math.tan(style.pitch*(q.loft?1.1:1));
}
// Above the eaves, land on the roof. From inside, the floor remains the support.
export function roomRoof(q: House,x: number,z: number,h: number) {
  if(q.room!.fit){
    const style=q.room!.fit.style;
    if(!style||h<q.floor+CEILING-.45)return -Infinity;
    const y=roofHeight(q,style,x,z);
    return h>=y-.76?y:-Infinity;
  }
  const side = q.w/2-Math.abs(x), end = q.d/2-Math.abs(z);
  if (side < 0 || end < 0 || h < q.floor+CEILING-0.4) return -Infinity;
  return q.floor+CEILING+(q.room!.pitch ? Math.min(end,q.room!.hip ? side : Infinity)*Math.tan(q.room!.pitch) : 0.15);
}
// A round shoulder slides around the corner of a jamb, post or bench.
// Expanding both axes by r would turn that empty corner into a flat wall.
export function clearBox(x:number,z:number,r:number,x0:number,x1:number,z0:number,z1:number):[number,number]|undefined {
  if(x<=x0-r||x>=x1+r||z<=z0-r||z>=z1+r)return;
  const u=Math.max(x0,Math.min(x1,x)),v=Math.max(z0,Math.min(z1,z));
  const dx=x-u,dz=z-v,d=Math.hypot(dx,dz);
  if(d>=r)return;
  if(d>0)return [u+dx*r/d,v+dz*r/d];
  // Starting inside a solid (e.g. on leaving flight): use the nearest face.
  const a=x-x0<x1-x?x0-r:x1+r,b=z-z0<z1-z?z0-r:z1+r;
  return Math.abs(a-x)<Math.abs(b-z)?[a,z]:[x,b];
}
export function pushRoom(q: House,x: number,z: number,r: number,y: number,bodyHeight: number) {
  let blocked:Box|undefined;
  const solve = (boxes: Box[],step=0,reverse=false) => { for(let i=0;i<boxes.length;i++){
    const box=boxes[reverse?boxes.length-1-i:i];
    const [x0,x1,y0,y1,z0,z1]=box;
    const lift=rakeHeight(box,Math.max(x0,Math.min(x1,x)),Math.max(z0,Math.min(z1,z)));
    if(y>=y1+lift-(box.step??step)-1e-5||y+bodyHeight<=y0+lift)continue;
    // Test the cheek at the foot, not the riser two steps ahead.
    // A body below the entire plinth cannot climb the first riser.
    if(step&&z>z1+1e-5&&y>=y0)continue;
    const point=clearBox(x,z,r,x0,x1,z0,z1);
    if(point){
      if(boxes===q.room!.furniture)blocked=box;
      [x,z]=point;
    }
  } };
  // Resolve fittings first. A bench squeezed against an exterior wall
  // must never be the last constraint that places a shoulder in the wall.
  solve(q.room!.furniture);solve(q.room!.trim);
  if(y<0&&q.room!.fit)solve(q.room!.fit.steps,.25);
  if(q.round&&y<CEILING&&y+bodyHeight>0){
    const radius=q.w/2,dist=Math.hypot(x,z),{door,front}=q.room!.fit!;
    // Along the opening the closest part of the arc is its endpoint,
    // not a continuation of the wall across the door.
    if(Math.abs(x)*front<door*z){
      const edge=x<0?-door:door;
      const point=clearBox(x,z,r,edge,edge,front-.1,front);
      if(point)[x,z]=point;
    }else if(dist>radius-r-.1&&dist<radius+r){
      const next=dist<radius-.05?radius-r-.1:radius+r;
      x*=next/dist;z*=next/dist;
    }
  }
  // Plans list the outer shell before interior piers and built-ins.
  // Give the shell the final projection: a cupboard near the back corner
  // otherwise shoves the shoulder back inside the masonry on every pass.
  solve(q.room!.walls,0,true);
  // A shelf can be closer than a shoulder diameter to a stove.
  // Opposing projections into that slot used to cancel exactly. Only
  // recover an unresolved interior contact, never cross the shell.
  if(blocked&&!q.round&&insideRoom(q,x,z)){
    const [l,u,,,a,b]=blocked;
    const pad=r-.0001;
    if(clearBox(x,z,pad,l,u,a,b)){
      let best=Infinity,px=x,pz=z;
      const free=(boxes:Box[],s:number,t:number)=>!boxes.some(box=>{
        const [L,U,low,high,A,B]=box;
        const lift=rakeHeight(box,Math.max(L,Math.min(U,s)),Math.max(A,Math.min(B,t)));
        return y<high+lift-(box.step??0)&&y+bodyHeight>low+lift&&clearBox(s,t,pad,L,U,A,B);
      });
      for(const [s,t] of [[l-r,z],[u+r,z],[x,a-r],[x,b+r]]){
        const d=Math.hypot(s-x,t-z);
        if(d>=best||d>2*r||!insideRoom(q,s,t))continue;
        if(free(q.room!.walls,s,t)&&free(q.room!.trim,s,t)&&free(q.room!.furniture,s,t)){
          best=d;px=s;pz=t;
        }
      }
      x=px;z=pz;
    }
  }
  // A closed gable is still a wall above the eaves. Use the pitch and
  // orientation of the roof; do not cap a stairwell or a flat terrace.
  const style=q.room!.fit?.style;
  if(y>=CEILING&&!q.room!.stairs&&q.room!.pitch&&style?.roofKind!=='flat'&&
    Math.abs(q.floor+y-roomRoof(q,x,z,Infinity))>.01){
    const w=q.w/2,d=q.d/2,t=Math.tan(q.room!.pitch);
    // Take the section at foot height. A point on the gable can be a
    // fraction outside the footprint after conversion from world space.
    const inset=(y-CEILING)/t;
    if(q.round){
      const dist=Math.hypot(x,z),edge=(w+.6)*(1-(y-CEILING)/((w+.6)*t+.25));
      if(edge>0&&dist<edge+r){
        x=dist?x*(edge+r)/dist:edge+r;z=dist?z*(edge+r)/dist:0;
      }
    }else{
      const a=w-(q.room!.hip||style?.streetGable?inset:0);
      const b=d-(q.room!.hip||!style?.streetGable?inset:0);
      const point=a>0&&b>0&&clearBox(x,z,r,-a,a,-b,b);
      if(point)[x,z]=point;
    }
  }
  return [x,z];
}
// Trim is in the room frame, not the axis-aligned masonry grid.
// Use its lower face for rising contact as well as its top for landing.
export function roomSoffit(q:House,x:number,z:number,foot:number){
  const plan=q.room!;
  let low=Infinity;
  if(insideRoom(q,x,z)){
    if(foot<q.floor-.35)low=q.floor-.35;
    else if(!plan.stairs&&foot<q.floor+CEILING-.1)low=q.floor+CEILING-.1;
  }
  for(const boxes of [plan.trim,plan.walls,plan.furniture])for(const box of boxes){
    const [l,r,y,,a,b]=box;
    if(x<l||x>r||z<a||z>b)continue;
    const underside=q.floor+y+rakeHeight(box,x,z);
    if(foot<underside)low=Math.min(low,underside);
  }
  return low;
}
// First point at which a shoulder-to-camera segment enters the expanded box, not just its endpoint.
export function hitBox(box: Box, start: number[], end: number[], pad: number) {
  let lo = 0, hi = 1;
  for (let k = 0; k < 3; k++) {
    // Shear both ray endpoints into the board's level frame.
    const inclined=k===1&&box.slope;
    const first=start[k]-(inclined?rakeHeight(box,start[0],start[2]):0);
    const last=end[k]-(inclined?rakeHeight(box,end[0],end[2]):0);
    const d=last-first,a=box[k*2]-pad-first,b=box[k*2+1]+pad-first;
    if (Math.abs(d)<1e-8) { if (a>0 || b<0) return 1; continue; }
    lo = Math.max(lo, Math.min(a/d,b/d)); hi = Math.min(hi, Math.max(a/d,b/d)); if (lo>hi) return 1;
  }
  return lo;
}

// Use the same strip sweep for a glider and a walking shoulder. Never
// subdivide a normal walking step; only repeat contacts when projected.
export function sweepWalls(push:(s:number,z:number,r:number,h:number)=>[number,number],
  s:number,z:number,r:number,h:number,fromS:number,fromZ:number,
  slide?:(s:number,z:number,r:number,h:number,fromS:number,fromZ:number)=>[number,number]):[number,number] {
  const resolve=(u:number,v:number,a:number,b:number)=>{
    if(slide)[u,v]=slide(u,v,r,h,a,b);
    return push(u,v,r,h);
  };
  if(s===fromS&&z===fromZ)return resolve(s,z,fromS,fromZ);
  const ds=delta(s-fromS),dz=z-fromZ;
  const length2=ds*ds+dz*dz,step=.85*Math.max(r,.01);
  const count=length2<=step*step?1:Math.ceil(Math.sqrt(length2)/step);
  const maxTravel2=length2/(count*count)+1e-5;
  let x=fromS,y=fromZ;
  for(let i=0;i<count;i++){
    const target=count===1?s:x+ds/count,side=count===1?z:y+dz/count;
    let [u,v]=resolve(target,side,x,y);
    if(Math.abs(delta(u-target))+Math.abs(v-side)>1e-6){
      // A second feature (e.g. a chair or post) can project the body out
      // through the far side of a thin partition. Reject such a jump.
      const dx=delta(u-x),dy=v-y;
      if(dx*dx+dy*dy>maxTravel2){
        // The player may already be inside a newly closed object. Keep
        // an escape available instead of locking the body there.
        const [oldS,oldZ]=resolve(x,y,x,y);
        if(Math.abs(delta(oldS-x))+Math.abs(oldZ-y)<.001)return [x,y];
        // An overlap (landing, moving prop) can make the destination's
        // nearest face the *opposite* side. Recover the original side
        // first, then slide the remaining displacement along it. Don't
        // add the recovery twice if the step already heads out.
        const rx=delta(oldS-x),ry=oldZ-y;
        const inward=Math.min(0,(delta(target-oldS)*rx+(side-oldZ)*ry)/(rx*rx+ry*ry));
        [u,v]=resolve(target-inward*rx,side-inward*ry,oldS,oldZ);
        const sx=delta(u-oldS),sy=v-oldZ;
        if(sx*sx+sy*sy>maxTravel2)return [x,y];
      }
      const [a,b]=resolve(u,v,x,y);
      if(Math.abs(delta(a-u))+Math.abs(b-v)>.001)return [x,y];
    }
    x=u<0?u+CIRC:u>=CIRC?u-CIRC:u;y=v;
  }
  return [x,y];
}
