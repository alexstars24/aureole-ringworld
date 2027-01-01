import { type Pose } from '../ring/country.ts';

export type View = Pose & {pitch:number};
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));

// Looking up need not swing the eye down by the same angle. Limit only the
// vertical drop of the arm, not the aim. The two tangents agree at level gaze.
export function armPitch(pitch:number,reach:number,drop:number){
  if(pitch<=0 || drop>=reach)return pitch;
  const limit=Math.asin(drop/reach);
  return limit*Math.tanh(pitch/limit);
}

// Enclose the whole near rectangle, including the distance from the
// optical centre. Keep a guard for the half-step between sweep samples.
const ARM_STEP=.21;
export function lensPadding(near:number,fov:number,aspect:number){
  const y=near*Math.tan(fov*Math.PI/360);
  return Math.hypot(near,y,y*aspect,ARM_STEP/2)+.025;
}

// Check the requested arm, not the shortened arm from the previous frame.
// The endpoint uses exactly the same clearance as every interior sample.
export function clearArm(reach:number,clearance:(distance:number)=>number){
  let lo=0,soft=reach;
  while(lo<soft){
    let hi=Math.min(lo+(lo<1.6?.085:ARM_STEP),soft);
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
    // Masonry registers a 2 m margin. Finish easing inside that margin
    // minus lens padding so a pier entering the query cannot snap the arm.
    const slope=Math.max(1,(reach-hi)/Math.min(1.75,.21+hi*.91));
    soft=Math.min(soft,hi+gap*slope);
    lo=hi;
  }
  return soft;
}
export function followArm(previous:number,limit:number,dt:number){
  // Never interpolate through a wall. Restore the distance gradually once clear.
  return limit<=previous?limit:previous+(limit-previous)*-Math.expm1(-dt*7.5);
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
