import { wrap,offset } from './country.ts';
import { HW } from './const.ts';
import { waveAt } from './water.ts';

// Closed routes on broad, navigable stretches. The two long sides of each run
// are joined by half circles so speed is continuous even at the landing.
export const boatways=[
  // centre along/across, half straight, turn radius, cruise m/s, initial phase
  [1500,-351,68,15,2.45,.17], [1382,-261,94,26,3.15,.49], [1745,-218,84,34,2.8,.81],
  [4538,0,53,8,2.1,.72], [12570,0,44,10,2.55,.56], [13595,-20,91,26,3.2,.06],
  [16596,22,71,18,2.45,.42], [19504,-124,83,21,2.83,.73],
  [22492,-32,72,13,2.13,.74], [22571,68,87,21,2.55,.22],
];
export function course([s,z,a,r,speed,phase]:number[],time:number){
  const half=2*a+Math.PI*r,arc=(time*speed+phase*2*half)%(2*half);
  const k=arc<half?1:-1,d=arc%half,t=Math.max(0,(d-2*a)/r);
  const along=d<2*a?d-a:a+r*Math.sin(t);
  return {s:s+k*along,z:z-k*r*Math.cos(t),yaw:t+(k<0?Math.PI:0)};
}

// The waterline is an oval in the boat's own frame. A diver can pass under
// the keel. Do not add moving vessels to the permanent masonry grid.
export function clearHull(s:number,z:number,h:number,r:number,height:number,
  boat:{s:number;z:number;h:number;yaw:number}):[number,number]{
  if(h+height<boat.h-.16||h>boat.h+.65||Math.abs(offset(s-boat.s))>3.4||Math.abs(z-boat.z)>3.4)return [s,z];
  const c=Math.cos(boat.yaw),u=Math.sin(boat.yaw),dx=offset(s-boat.s),dz=z-boat.z;
  const along=dx*c+dz*u,side=dz*c-dx*u,a=2.46+r,b=.89+r;
  if(Math.abs(along)>=a)return [s,z];
  const width=b*Math.sqrt(1-(along/a)**2);
  if(Math.abs(side)>=width)return [s,z];
  const delta=Math.sign(side||1)*width-side;
  return [wrap(s-u*delta),z+c*delta];
}

// Small uncrewed boats on the harbour steps and at the lake crossings.
export function launches(){
  return [[1513.35,-374,0],[7028,712,1.36],[17203,778,2.62],[20016,696,-1.71],[20330,-854,-1.27]]
    .map(([s,z,yaw])=>({s,z,yaw,speed:0,stroke:-1.7,pull:0,turn:0}));
}
export type Launch=ReturnType<typeof launches>[number];
export type Voyage=number[]|Launch;

// The length of the inboard loom, and the bronze rowlock centres.
export const loom=.54, lock={span:.895,height:.596,aft:-.234,bow:.555};
export function sweep(k:number,stroke:number,pull=1){
  const power=Math.abs(pull),yaw=k*.395*(Math.sin(stroke)*power+.72*(1-power));
  // On the drive the blade is below the water. Feather the broad side
  // parallel to the surface on the return, or while resting at the quay.
  const angle=.098+.127*power+.154*pull*Math.cos(stroke);
  return {yaw,angle,feather:k*Math.min(1,Math.max(0,(angle-.09)*5.2))*1.36};
}
export function rippleAtBlade(b:Launch,k:number,reach=2.057){
  const {yaw,angle}=sweep(k,b.stroke,b.pull+k*b.turn);
  const span=reach*Math.cos(angle);
  const along=lock.bow-k*span*Math.sin(yaw),side=-k*(lock.span+span*Math.cos(yaw));
  const c=Math.cos(b.yaw),v=Math.sin(b.yaw);
  return {s:wrap(b.s+along*c-side*v),z:b.z+along*v+side*c};
}

// Use the water's wave train, damped by the keel and the load. The eye
// follows the height of its own seat, never the full roll of the hull.
export function rocking(s:number,z:number,yaw:number,t:number,stroke:number,effort:number){
  const {h,ds,dz}=waveAt(s,z,t),c=Math.cos(yaw),v=Math.sin(yaw);
  const heave=h*.91+effort*.006*Math.sin(stroke*2);
  const pitch=-(c*ds+v*dz)*.82+effort*.013*Math.sin(stroke);
  const roll=v*ds-c*dz;
  return {heave,pitch,roll};
}

type Heading={s:number;z:number;yaw:number};
export function passenger(boat:Voyage,time:number,side=0,at?:Heading){
  const {s,z,yaw}=at??(Array.isArray(boat)?course(boat,time):boat),c=Math.cos(yaw),v=Math.sin(yaw);
  const seat=Array.isArray(boat)?1.35:.18;
  return {s:wrap(s+seat*c-1.76*side*v),z:z+seat*v+1.76*side*c,yaw};
}

export function afloat(boat:Voyage,pose:Heading&{speed:number},t:number,clock=t){
  const {s,z,yaw,speed}=pose;
  const stroke=Array.isArray(boat)?clock*3.16+boat[5]*17:boat.stroke;
  const effort=Array.isArray(boat)?+(speed>0):Math.abs(boat.pull)+Math.abs(boat.turn);
  return {stroke,effort,...rocking(s,z,yaw,t,stroke,effort)};
}

// A crew keeps to its circuit until a borrowed boat is left in the lane.
// The signed distance to the whole capsule (not just to its current tangent)
// chooses a side of the obstruction even at the tightest turn.
export function passing(track:number[],loans:Launch[]){
  const [x,y,a,r,speed]=track;
  let previous=NaN,slide=0,delay=0,helm=0;
  const offsetAt=(p:Heading)=>{
    let target=0;
    for(const b of loans){
      if(Math.abs(b.s-p.s)>22||Math.abs(b.z-p.z)>22)continue;
      const lane=r-Math.hypot(Math.max(0,Math.abs(b.s-x)-a),b.z-y);
      if(Math.abs(lane)>6.2)continue;
      const w=Math.min(1,Math.max(0,(22-Math.hypot(b.s-p.s,b.z-p.z))/15));
      target=(lane>0?-1:1)*(6.2-Math.abs(lane))*w*w*(3-2*w);
    }
    return target;
  };
  const move=(t:number,d?:number)=>{
    const p=course(track,t),v=d??offsetAt(p);
    p.s-=v*Math.sin(p.yaw);p.z+=v*Math.cos(p.yaw);return p;
  };
  let pose={...course(track,0),speed};
  return {at(time:number,late?:number){
    if(previous===time&&late===undefined)return pose;
    const dt=time-previous;
    const start=late!==undefined||!Number.isFinite(dt)||dt<0||dt>.28;
    if(start)delay=late??0;
    previous=time;
    const t=time-delay,base=course(track,t),desired=offsetAt(base);
    const step=Math.max(-dt*3,Math.min(dt*3,desired-slide));
    const slip=start?desired:slide+step;
    let yaw=base.yaw;
    if(Math.abs(slip)>.001){
      const a=move(t-.42),b=move(t+.42);yaw=Math.atan2(b.z-a.z,b.s-a.s);
    }
    const turn=Math.atan2(Math.sin(yaw-helm),Math.cos(yaw-helm));
    const next=move(t,slip);
    // A last-instant crossing can change the side after the helmsman
    // committed. Give way; do not push the other hull through a quay.
    if(!start&&loans.some(b=>Math.abs(b.s-next.s)<4&&Math.hypot(b.s-next.s,b.z-next.z)<3.52)){
      delay+=dt;
      // A crossed bow can still slip sideways once the other boat stops.
      const clear=move(t-dt,slip);
      if(loans.every(b=>Math.hypot(b.s-clear.s,b.z-clear.z)>=Math.min(3.52,Math.hypot(b.s-pose.s,b.z-pose.z)))){
        slide=slip;pose.s=clear.s;pose.z=clear.z;
      }
      pose.speed=0;return pose;
    }
    slide=slip;helm=start?yaw:helm+Math.min(dt,Math.max(-dt,turn));
    pose={s:next.s,z:next.z,yaw:helm,speed};return pose;
  },late:()=>delay};
}

// Integrate the keel and sweep both ends. A blocked bow can still reverse;
// grazing the bank never snaps the hull through a jetty or up a fall.
export function row(b:Launch,dt:number,move:{moveX:number;moveY:number},
  wet:(s:number,z:number,r:number)=>boolean,current={s:0,z:0}){
  const effort=Math.min(1,Math.hypot(move.moveX,move.moveY));
  const old=b.stroke,norm=Math.max(.001,Math.abs(move.moveY)+Math.abs(move.moveX));
  const grip=1-Math.exp(-dt*16);
  b.pull+=(move.moveY/norm-b.pull)*grip;
  b.turn+=(move.moveX/norm-b.turn)*grip;
  b.stroke+=dt*effort*3.82;
  const drive=move.moveY*(move.moveY<0?2.8:5.34)*(.94+.23*Math.sign(move.moveY)*Math.cos(b.stroke));
  b.speed+=(drive-b.speed)*(1-Math.exp(-dt*(effort?1.72:.81)));
  const clear=(s:number,z:number,yaw:number)=>{
    for(const d of [0,1.26,-1.26,2.19,-2.19]){
      const t=z+d*Math.sin(yaw);
      if(Math.abs(t)>HW-3||!wet(wrap(s+d*Math.cos(yaw)),t,Math.abs(d)>2?.43:.95))return false;
    }
    return true;
  };
  const n=Math.max(1,Math.ceil(dt*37));
  for(let i=0;i<n;i++){
    const a=b.yaw+1.36*move.moveX*dt/n;
    if(a!==b.yaw&&clear(b.s,b.z,a))b.yaw=a;
    const s=wrap(b.s+(Math.cos(b.yaw)*b.speed+current.s)*dt/n),z=b.z+(Math.sin(b.yaw)*b.speed+current.z)*dt/n;
    if(clear(s,z,b.yaw)){b.s=s;b.z=z;}
    else{
      // A cross-current against a quay must not pin a boat that is
      // rowing parallel to it. Test the whole keel before sliding.
      const along=wrap(b.s+Math.cos(b.yaw)*b.speed*dt/n),across=b.z+Math.sin(b.yaw)*b.speed*dt/n;
      if(clear(along,across,b.yaw)){b.s=along;b.z=across;}
      else b.speed=0;
    }
  }
  // In a turn one blade drives and the other backs water. Count the two
  // catches independently, including a blade re-entering after a rest.
  let catches=0;
  for(const k of [-1,1]){
    const force=b.pull+k*b.turn;
    if(Math.abs(force)<.48)continue;
    const phase=force<0?Math.PI:0;
    const entered=(t:number)=>Math.floor((t+1.1+phase)/(2*Math.PI));
    if(entered(b.stroke)!==entered(old))catches|=k>0?2:1;
  }
  return catches;
}
