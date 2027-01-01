import {triangleSampler} from '../ring/field.ts';
// Both views are solved from one body pose. No renderer, input or DOM state:
// the caller supplies the terrain triangles, dwellings and masonry clearance.
import { HW, R, stripToWorld } from '../ring/const.ts';
import { wrap } from '../ring/country.ts';
import { CEILING, hitBox, rakeHeight, nearRoom, roomLocal, roomRoof, type roomIndex } from '../ring/rooms.ts';
import { armPitch, clearArm, followArm, lensPadding } from './camera.ts';
import { P, type Body, type Mode } from './player.ts';

type Surface=(s:number,z:number)=>number;
type Site={lens?:{near:number;fov:number;aspect:number};terrain:Surface;water:Surface;nearSpacing:number;rooms:ReturnType<typeof roomIndex>;
  eyeGap:(s:number,z:number,h:number,radius:number)=>number};
type Subject=Pick<Body,'s'|'z'|'h'|'mode'|'submerged'|'yaw'>;
type Orbit={dist:number;yaw:number;pitch:number};
const ss=(a:number,b:number,x:number)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);
};

// Broad phase in unrolled metres. Keep the *requested* reach even
// when a contact has already collapsed the arm. Otherwise an obstacle
// disappears from the next query and the camera oscillates through it.
export const DEFAULT_ORBIT=2.9;
const GLIDE=1.48;
// A monotonic zoom curve preserves the full range for larger silhouettes.
function wideOrbit(dist:number){
  const span=dist<DEFAULT_ORBIT?(dist-1.7)/(DEFAULT_ORBIT-1.7):(13.5-dist)/(13.5-DEFAULT_ORBIT);
  return dist+(4.8-DEFAULT_ORBIT)*span;
}
export function cameraRange(height:number,dist:number,framing:number){
  const reach=Math.max(framing,wideOrbit(dist)*GLIDE)+2;
  return reach*R/Math.max(R*.7,R-height-reach);
}

export function createFollow({terrain,water,nearSpacing,rooms,eyeGap,lens}:Site){
  let boom=0,framing=0,lag=0,visible=false,clearTime=0,release=0;
  const triangles=triangleSampler(nearSpacing,terrain);
  function cameraLand(s:number,z:number){
    return Math.max(terrain(s,z),triangles.at(s,z));
  }
  function drySurface(s:number,z:number){return Math.max(cameraLand(s,z),water(s,z));}

  let fromEye=false,shoulder=1;
  function reset(distance:number){
    shoulder=1;boom=framing=distance;lag=clearTime=release=0;visible=distance>.56;fromEye=false;triangles.clear();
  }
  function frame(dt:number,st:Subject,oldH:number,oldMode:Mode,orbit:Orbit,
    options:{motion:boolean;firstPerson:boolean},bodyMatrix:ArrayLike<number>,seated=false,weight=0,resting=false){
    // Only filter changes in the support under our feet. Integrating a fall
    // here used to store 31 cm of hidden lift and apply it all on touchdown.
    const step=oldMode==='ground'&&st.mode==='ground'?st.h-oldH:0;
    // Integrate a constant grade over the whole display interval. Treating
    // it as a jump at frame start makes the eye surge on longer frames.
    const k=dt*18,decay=Math.exp(-k);
    lag=st.mode==='ground'?Math.max(-.31,Math.min(.31,lag*decay-step*(k?(1-decay)/k:1))):0;
    triangles.clear();
    const swimming=st.mode==='swim',surfaceSwim=swimming?1-ss(.03,.92,st.submerged):0;
    const floor=swimming?cameraLand:drySurface;

    const tuck=st.mode==='mantle'?weight:0;
    if(options.firstPerson){
      // A stable eye at the body's horizontal centre. Looking straight up or
      // down, banking and running never displace it into a wall or the ground.
      // Keep the eye just above the waterline on the surface, then follow depth.
      const eye=resting?.34:st.mode==='ride'?.94:seated?.87:swimming?P.swimDepth+(P.eye-P.swimDepth)*surfaceSwim:P.eye+lag+(options.motion?weight:tuck);
      const h=Math.max(st.h+eye,floor(st.s,st.z)+.4);
      visible=false;clearTime=.12;fromEye=true;
      const pillow=resting?.68:0;
      return {eye:{s:st.s-pillow*Math.cos(st.yaw),z:st.z-pillow*Math.sin(st.yaw),h,yaw:orbit.yaw,pitch:orbit.pitch},visible,transform:null};
    }
    // The camera orbits a point at the shoulders, pulled in when the ground is in the way. The boom is
    // laid out in the world's own space, in the character's frame (along the ring, toward the axis,
    // across), not in strip coordinates: high up, a metre of s is far shorter than a metre, and near
    // the axis the frame turns within the boom's length, so a boom in the strip drifted off the body.
    const targetHeight=st.h+(resting?.38:seated?.85:swimming?1.2+.65*surfaceSwim:1.53)+lag+tuck;
    const tH=Math.max(targetHeight,floor(st.s,st.z)+.45);
    const th=st.s/R,ca=Math.cos(orbit.yaw),sa=Math.sin(orbit.yaw);
    const U=[-Math.sin(th),Math.cos(th),0];
    const direction=(pitch:number)=>{
      const cp=Math.cos(pitch),sp=Math.sin(pitch);
      return [U[1]*cp*ca+U[0]*sp,-U[0]*cp*ca+U[1]*sp,cp*sa];
    };
    const pivot=stripToWorld(st.s,tH,st.z);
    if(st.mode==='climb'){
      const m=bodyMatrix;
      for(let i=0;i<3;i++)pivot[i]=m[12+i]+U[i]*1.45;
    }
    // Keep the wider view for a wing or mount at the new walking distance.
    const close=1-ss(DEFAULT_ORBIT,4.8,orbit.dist);
    const walking=!seated&&(st.mode==='ground'||st.mode==='air'||st.mode==='mantle');
    const offset=walking?close:0;
    shoulder=fromEye?offset:shoulder+(offset-shoulder)*(1-Math.exp(-dt*13));
    const distance=walking?orbit.dist:wideOrbit(orbit.dist);
    const normalReach=distance*(st.mode==='ride'?1.29:st.mode==='glide'?(options.motion?GLIDE:1.23):1);
    // A neck turn is not a crane shot. Approach the shoulder when looking
    // overhead; look down from eye level, not from above the storey.
    const upright=!swimming&&!seated&&orbit.pitch>0;
    const above=ss(.06,1.02,orbit.pitch);
    const angle=upright?orbit.pitch-.37*Math.tanh(orbit.pitch/.53):0;
    // Let the body leave through the top of the picture as the gaze
    // reaches the boots. Never zoom through the back of the head.
    const lookingDown=!swimming&&!resting&&orbit.pitch<0;
    const downAngle=lookingDown?.78*Math.tanh(orbit.pitch/.78):0;
    const roomBelow=Math.min(1.01-.17*above,Math.max(.04,tH-floor(st.s,st.z)-.48));
    const ratio=normalReach*Math.sin(angle)/roomBelow;
    let reach=upright?normalReach/Math.pow(1+ratio**6,1/6)
      :normalReach+(1.15-normalReach)*above;
    // Bound vertical travel even at the widest zoom and on a fast tilt.
    const headroom=1.92-1.22*ss(.25,1.34,-orbit.pitch);
    const maxDown=lookingDown?headroom/-Math.sin(downAngle):Infinity;
    reach=Math.min(reach,maxDown);
    // Frame a stairwell from inside the bay. Otherwise the boom keeps
    // reaching back over the landing and retracting at its trailing edge.
    // Blend on approach, including from the return aisle on upper floors.
    const nearby=rooms(st.s,st.z);
    if((st.mode==='ground'||st.mode==='air')&&reach>2.25)for(const q of nearby){
      const flight=q.room!.stairs;
      if(!flight||!nearRoom(q,st.s,st.z,4+Math.max(q.w,q.d)/2))continue;
      const [x,z]=roomLocal(q,st.s,st.z),y=st.h-q.floor;
      const distance=Math.max(flight.edge-x,x-q.w/2,Math.abs(z)-flight.run/2,-y,y-flight.rise*(flight.levels-1));
      reach=Math.min(reach,2.25+(normalReach-2.25)*ss(1,4,distance));
    }
    if(fromEye){framing=boom=reach;release=0;fromEye=false;}
    framing+=(reach-framing)*(1-Math.exp(-dt*7.8));
    // Keep the arm above the player's feet. The lens can still aim at the zenith.
    const drop=(.74-.58*surfaceSwim)*(1-.81*above);
    // A horizontal swimmer seen straight down the spine is just two
    // boots. Raise the arm, not the aim, leaving room to cross the
    // interface once and to look straight up or down under water.
    const lift=swimming?(surfaceSwim*.11+ss(1.4,3.8,st.submerged)*.235)
      *(1-ss(.1,.95,Math.abs(orbit.pitch)))*ss(1.7,4,framing):0;
    // A fast tilt must not put the head outside the frame while the
    // dolly catches up. Constrain travel, never rotate the player's aim.
    if(upright&&angle>.001)framing=Math.min(framing,roomBelow/Math.sin(angle));
    framing=Math.min(framing,maxDown);
    const arm=direction(upright?angle:lookingDown?downAngle:armPitch(orbit.pitch,framing,drop)-lift),aim=direction(orbit.pitch);
    // Apply the shoulder displacement to the swept direction before
    // testing walls. It collapses with the arm, leaving aim unchanged.
    const blend=shoulder*(1-ss(.18,.75,Math.abs(orbit.pitch)))*ss(1.7,2.65,framing);
    if(blend>.0001){
      const across=[U[1]*sa,-U[0]*sa,-ca],vertical=direction(orbit.pitch+Math.PI/2);
      const lower=.34+.16*ss(-.15,.14,orbit.pitch);
      for(let i=0;i<3;i++)arm[i]+=blend*(lower*vertical[i]+.4*across[i])/framing;
      const norm=Math.hypot(...arm);
      for(let i=0;i<3;i++)arm[i]/=norm;
    }
    const at=(d:number)=>{
      const x=pivot[0]-arm[0]*d,y=pivot[1]-arm[1]*d,z=pivot[2]-arm[2]*d;
      return {x,y,s:wrap(Math.atan2(x,-y)*R),h:R-Math.hypot(x,y),z};
    };
    // The same volume protects near-plane corners for any pitch.
    // Convert world distances along the ring into strip metres.
    const scale=Math.max(1,R/Math.max(.7*R,R-tH-framing));
    const pad=(lens?lensPadding(lens.near,lens.fov,lens.aspect):.16)*scale;
    const tip=at(framing);
    let limit=framing;
    // Exact cuts through thin door frames, floors and room fittings. Use the
    // same original segment for every room, including adjacent buildings.
    for(const q of nearby)if(nearRoom(q,st.s,st.z,framing*scale+Math.max(q.w,q.d))){
      const [x,z]=roomLocal(q,st.s,st.z),[ex,ez]=roomLocal(q,tip.s,tip.z);
      const a=[x,tH-q.floor,z],b=[ex,tip.h-q.floor,ez];let t=1;
      for(const boxes of [q.room!.walls,q.room!.furniture,q.room!.trim,q.room!.fit?.steps??[]])for(const box of boxes)t=Math.min(t,hitBox(box,a,b,pad));
      if(!q.round)t=Math.min(t,q.room!.stairs?1:hitBox([-q.w/2,q.w/2,CEILING-.1,CEILING+.1,-q.d/2,q.d/2],a,b,pad),
        hitBox([-q.w/2,q.w/2,-.35,0,-q.d/2,q.d/2],a,b,pad));
      if(t<1)limit=Math.min(limit,Math.max(0,framing*t-.03));
    }
    const clearance=(d:number)=>{
      const {s,z,h}=at(d);
      let gap=Math.min(HW-1.72-Math.abs(z),(h-floor(s,z)-.4)*5,eyeGap(s,z,h,pad));
      if(gap<=0)return gap;
      for(const q of rooms(s,z))if(nearRoom(q,s,z)){
        const [x,k]=roomLocal(q,s,z),y=h-q.floor;
        if(y>CEILING-.12&&h<roomRoof(q,x,k,Infinity)+pad)return -1;
        if(q.round&&y>-.1&&y<CEILING&&(k<0||Math.abs(x)>q.room!.fit!.door-pad)){
          gap=Math.min(gap,Math.abs(Math.hypot(x,k)-q.w*.5)-.06-pad);
        }
        // These distances must approach the padded slab continuously. A
        // bare hitBox cut on a grazing bed, lintel or sill snaps the eye.
        const side=q.round?Math.hypot(x,k)-q.w*.5:Math.max(Math.abs(x)-q.w*.5,Math.abs(k)-q.d*.5);
        gap=Math.min(gap,q.room!.stairs?Infinity:Math.max(side,CEILING-.1-y,y-CEILING-.1)-pad,
          Math.max(side,-.35-y,y)-pad);
        for(const boxes of [q.room!.walls,q.room!.furniture,q.room!.trim,q.room!.fit?.steps??[]])for(const box of boxes){
          const [l,r,b,t,back,front]=box,localY=y-rakeHeight(box,x,k);
          gap=Math.min(gap,Math.max(l-x,x-r,b-localY,localY-t,back-k,k-front)-pad);
        }
      }
      return gap;
    };
    // The contact may change abruptly as a ray crosses a jamb, but the
    // avoidance cone must keep the same slope on both sides of that edge.
    const safe=Math.min(limit,clearArm(framing,clearance));
    // A thin edge can leave and re-enter the ray on successive steps.
    // Retreat immediately; require sustained clearance before extending.
    if(safe<boom-.025&&safe<framing-.05)release=.055;
    else release=Math.max(0,release-dt);
    boom=followArm(boom,release?Math.min(boom,safe):safe,dt);
    const c=at(boom);
    // A tight corner may force the eye into first person. Separate hide and
    // reveal distances keep the head from blinking at the edge of a door.
    // A shoulder can briefly clear the arm on each stride. Require a
    // sustained opening before bringing the head back into the frame.
    // Boom length alone overstates separation on a steep upward
    // view: the lens can be beside the torso, not behind the head.
    const lateral=Math.hypot(arm[0]*U[1]-arm[1]*U[0],arm[2])*boom;
    const separation=c.h<tH?Math.min(boom,lateral):boom;
    // A steep rear view can skim the waist while clearing both shoulders.
    // Keep the full guard around the head and the swinging arms at the sides.
    const back=walking&&upright?ss(.83,.99,Math.cos(st.yaw-orbit.yaw))*ss(.22,.43,tH-c.h):0;
    const hide=.275-.056*back;
    clearTime=boom>.56&&separation>hide+.045?clearTime+dt:0;
    visible=visible?boom>.34&&separation>hide:clearTime>=.065;
    const minH=floor(c.s,c.z)+.4;
    c.h=Math.max(c.h,minH);
    const pos=stripToWorld(c.s,c.h,c.z);
    const transform={pos,tgt:pos.map((v,i)=>v+aim[i]),up:direction(orbit.pitch+Math.PI/2)};
    return {eye:{s:c.s,z:c.z,h:c.h,yaw:orbit.yaw,pitch:orbit.pitch},visible,transform};
  }
  return {frame,reset,range:(height:number,dist:number)=>cameraRange(height,dist,framing),arm:()=>boom,cameraLand,drySurface,clearSamples:()=>triangles.clear()};
}
