import { HW, R } from '../ring/const.ts';
import { wrap } from '../ring/country.ts';
import type { Point, Pose } from './journey.ts';

export type View = Pose & {pitch:number; drift?:{s:number;z:number;h:number}};
type Surface = (s:number,z:number)=>number;
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));

// Looking up need not swing the eye down by the same angle. Limit only the
// vertical drop of the arm, not the aim. The two tangents agree at level gaze.
export function armPitch(pitch:number,reach:number,drop:number){
  if(pitch<=0 || drop>=reach)return pitch;
  const limit=Math.asin(drop/reach);
  return limit*Math.tanh(pitch/limit);
}

// Check the requested arm, not the shortened arm from the previous frame.
// The endpoint uses exactly the same clearance as every interior sample.
export function clearArm(reach:number,clearance:(distance:number)=>number){
  let lo=0,soft=reach;
  while(lo<soft){
    let hi=Math.min(lo+.28,soft);
    const gap=clearance(hi);
    if(gap<=0){
      for(let i=0;i<8;i++){
        const mid=(lo+hi)*.5;
        if(clearance(mid)<=0)hi=mid;else lo=mid;
      }
      return lo;
    }
    // A narrow post grazing the ray should not cut several metres off in one
    // frame. Ease in over a cone near the eye, tapering to zero at the pivot.
    const slope=Math.max(1.04,(reach-hi)/Math.min(1.9,hi*.75));
    soft=Math.min(soft,hi+gap*slope);
    lo=hi;
  }
  return soft;
}
export function followArm(previous:number,limit:number,dt:number){
  // Never interpolate through a wall. Restore the distance gradually once clear.
  return limit<=previous?limit:previous+(limit-previous)*-Math.expm1(-dt*7.5);
}

// Interpolate the two actual near-tile triangles, including the diagonal from
// (1,0) to (0,1). A continuous relief sample alone can be below a ridge face.
export function triangleHeight(s:number,z:number,spacing:number,height:Surface){
  const x0=Math.floor(s/spacing)*spacing,z0=Math.floor((z+HW)/spacing)*spacing-HW;
  const x=(s-x0)/spacing,y=(z-z0)/spacing;
  const a=height(x0+spacing,z0),b=height(x0,z0+spacing);
  return x+y<=1?a*x+b*y+height(x0,z0)*(1-x-y)
               :a*(1-y)+b*(1-x)+height(x0+spacing,z0+spacing)*(x+y-1);
}

// Accumulate relative motion until the next display frame. Spread a large
// batch over a few frames. Never queue up a long spin after a pointer warp.
export class MouseLook {
  x=0;y=0;
  reset(){this.x=this.y=0;}
  add(x:number,y:number,sensitivity:number){
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    const rate=.00237*sensitivity;
    this.x+=x*rate;this.y-=y*rate;
  }
  apply(view:{yaw:number;pitch:number},dt:number,lower:number){
    const length=Math.hypot(this.x,this.y);
    if(!length)return;
    const step=Math.min(length,Math.max(.14,Math.min(.36,dt*13)));
    view.yaw+=this.x*step/length;
    view.pitch=clamp(view.pitch+this.y*step/length,lower,1.5706);
    const rest=Math.min(.36,length-step)/length;
    this.x*=rest;this.y*=rest;
  }
}

// An atlas jump is vertical over the chosen coordinate, not a framing offset.
const edge=HW-2,ceiling=R-240;
export function aerialView(point:Point,yaw:number,surface:Surface,altitude=140):View{
  const s=wrap(point.s),z=clamp(point.z,-edge,edge);
  return {s,z,h:Math.min(ceiling,surface(s,z)+altitude),yaw,pitch:-.94};
}
export function moveSurvey(view:View,dt:number,move:{moveX:number;moveY:number},rise:number,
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
  const min=surface(view.s,view.z)+1.25;
  view.h=clamp(view.h+steer('h',rise*effort),min,ceiling);
  if(Math.abs(view.z)>=edge&&v.z*view.z>0)v.z=0;
  if(view.h<=min&&v.h<0||view.h>=ceiling&&v.h>0)v.h=0;
}
