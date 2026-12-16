import { wrap,offset } from './country.ts';
import { HW } from './const.ts';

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
    .map(([s,z,yaw])=>({s,z,yaw,speed:0,stroke:-1.7}));
}
export type Launch=ReturnType<typeof launches>[number];
export type Voyage=number[]|Launch;

export function passenger(boat:Voyage,time:number,side=0){
  const {s,z,yaw}=Array.isArray(boat)?course(boat,time):boat,c=Math.cos(yaw),v=Math.sin(yaw);
  const seat=Array.isArray(boat)?1.35:.18;
  return {s:wrap(s+seat*c-1.76*side*v),z:z+seat*v+1.76*side*c,yaw};
}

// Integrate the keel and sweep both ends. A blocked bow can still reverse;
// grazing the bank never snaps the hull through a jetty or up a fall.
export function row(b:Launch,dt:number,move:{moveX:number;moveY:number},
  wet:(s:number,z:number,r:number)=>boolean){
  const effort=Math.min(1,Math.hypot(move.moveX,move.moveY));
  const old=b.stroke;
  b.stroke+=dt*effort*3.82;
  const drive=move.moveY*(move.moveY<0?2.8:5.34)*(.94+.23*Math.sin(b.stroke));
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
    const s=wrap(b.s+Math.cos(b.yaw)*b.speed*dt/n),z=b.z+Math.sin(b.yaw)*b.speed*dt/n;
    if(clear(s,z,b.yaw)){b.s=s;b.z=z;}else b.speed=0;
  }
  // A single catch when the blades enter, not another on the recovery.
  return Math.floor((b.stroke+1)/(2*Math.PI))!==Math.floor((old+1)/(2*Math.PI));
}
