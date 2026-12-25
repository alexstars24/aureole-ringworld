// Flight changes the forces on the same traveller. Neither perspective
// nor the camera's clearance from scenery can move the body.
import { R,HW } from '../ring/const.ts';
import { offset,wrap,type Point } from '../ring/country.ts';
import { CEILING,insideRoom,nearRoom,roomLocal,roomRoof,type roomIndex } from '../ring/rooms.ts';
import type { Masonry } from '../ring/masonry.ts';
import { P,type Body,type Input,type World } from './player.ts';
import type { View } from './camera.ts';

export type Pilot=View & {drift?:{s:number;z:number;h:number}};
type Surface=(s:number,z:number)=>number;
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));

// An atlas jump is vertical over the chosen coordinate, not a framing offset.
const edge=HW-2,ceiling=R-240;
export function aerialView(point:Point,yaw:number,surface:Surface,altitude=140):Pilot{
  const s=wrap(point.s),z=clamp(point.z,-edge,edge);
  return {s,z,h:Math.min(ceiling,surface(s,z)+altitude),yaw,pitch:-.94};
}
export function moveSurvey(view:Pilot,dt:number,move:{moveX:number;moveY:number},rise:number,
  fast:boolean,slow:boolean,surface:Surface){
  const clearance=Math.max(0,view.h-surface(view.s,view.z));
  const speed=slow?4:fast?Math.min(880,135+clearance*2.4):Math.min(170,14+clearance*.48);
  // Level translation even when looking straight down at the map. Compensate
  // for the shorter circumference at altitude without spinning near the axis.
  const {moveX:x,moveY:y}=move,cos=Math.cos(view.yaw),sin=Math.sin(view.yaw);
  // A survey is propelled, but the pilot still has mass. Integrate the
  // damped velocity analytically; the short coast is in strip space, not
  // screen space. Turning the eye cannot rotate existing momentum.
  const v=view.drift??={s:0,z:0,h:0};
  const effort=speed/Math.max(1,Math.hypot(x,y,rise));
  const steer=(axis:keyof typeof v,goal:number)=>{
    const initial=v[axis];
    // Counter-thrust is an active brake. In particular, releasing fast
    // ascent and pressing descend must overcome the *fast* velocity, not
    // spend the first few hundred milliseconds fighting it at walking speed.
    const reverse=goal*initial<0;
    const rate=reverse?58:slow?23:!goal?11:axis==='h'?18:9;
    const k=-Math.expm1(-rate*dt);
    v[axis]=initial+(goal-initial)*k;
    if(!goal&&Math.abs(v[axis])<.015)v[axis]=0;
    return goal*dt+(initial-goal)*k/rate;
  };
  view.s=wrap(view.s+steer('s',(cos*y-sin*x)*effort)*Math.min(3,R/(R-view.h)));
  view.z=clamp(view.z+steer('z',(sin*y+cos*x)*effort),-edge,edge);
  const min=surface(view.s,view.z)+P.eye;
  view.h=clamp(view.h+steer('h',rise*effort),min,ceiling);
  if(Math.abs(view.z)>=edge&&v.z*view.z>0)v.z=0;
  if(view.h<=min&&v.h<0||view.h>=ceiling&&v.h>0)v.h=0;
}

export function advanceFlight(st:Body,dt:number,input:Input,surface:Surface,world:World,
  rooms:ReturnType<typeof roomIndex>,masonry:Pick<Masonry,'eyeGap'>,prepareSweep?:(reach:number)=>void){
  const rise=Number(input.jump||input.jumpPressed)-Number(input.down||!!input.downPressed);
  const drift={s:st.vs,z:st.vz,h:st.vh};
  const goal={s:st.s,z:st.z,h:st.h+P.eye,yaw:input.camYaw,pitch:input.pitch??0,drift};
  moveSurvey(goal,dt,input,rise,input.sprint,input.walk,surface);
  // A boosted frame can cover a house. Sweep at shoulder spacing where
  // there are buildings, at terrain spacing above the inhabited layer.
  const ds=offset(goal.s-st.s),dz=goal.z-st.z,dh=goal.h-P.eye-st.h;
  // Collect hard scenery once for the actual swept frame, including coast.
  // Component bounds suffice for the square query; leave space for the arm.
  prepareSweep?.(12+Math.max(Math.abs(ds),Math.abs(dz),Math.abs(dh)));
  const high=Math.min(st.h,st.h+dh)>1080;
  const steps=Math.max(1,Math.ceil(Math.hypot(ds,dz,dh)/(high?4:.29)));
  for(let k=0;k<steps;k++){
    let s=wrap(st.s+ds/steps),z=st.z+dz/steps;
    const desired=st.h+dh/steps;
    let h=Math.max(desired,surface(s,z));
    if(h<1085){
      // Stop at the underside of a deck before resolving the sides.
      if(h>st.h){
        // A single boosted substep can clear both faces of a canvas.
        // Sweep from the previous feet, reserving the eye probe for lips.
        const stop=(world.soffit?.(st.s,st.z,st.h)??Infinity)-1.87;
        if(h>stop||masonry.eyeGap(st.s,st.z,h+1.83,.024)<0){
          h=h>stop?Math.max(st.h,stop):st.h;
          drift.h=Math.min(0,drift.h);
        }
      }
      h=Math.max(h,world.ground(s,z,Math.max(st.h,h)));
      for(const q of rooms(s,z))if(nearRoom(q,s,z)){
        const [x,d]=roomLocal(q,s,z);
        if(q.room!.stairs||!insideRoom(q,x,d))continue;
        const limit=q.floor+CEILING-1.9,top=roomRoof(q,x,d,Infinity);
        if(st.h<=limit+.01&&h>limit){
          h=limit;drift.h=Math.min(0,drift.h);
        }else if(h>limit&&h<top){
          if(st.h>=top-.02)h=top;
          else {s=st.s;z=st.z;break;}
        }
      }
      if(world.collide)[s,z]=world.collide(s,z,.35,h,st.s,st.z);
      h=Math.max(h,surface(s,z),world.ground(s,z,h));
    }
    if(h>desired+.001&&drift.h<0)drift.h=0;
    if(Math.abs(ds)>.001&&offset(s-st.s)*ds<=0)drift.s=0;
    if(Math.abs(dz)>.001&&(z-st.z)*dz<=0)drift.z=0;
    st.s=wrap(s);st.z=z;st.h=h;
  }
  Object.assign(st,{yaw:input.camYaw,vs:drift.s,vz:drift.z,vh:drift.h,speed:Math.hypot(drift.s,drift.z)});
}
