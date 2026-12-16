// Resolve one physical action from the traveller's eye. Recompute on use,
// not from the last HUD update. A third-person camera cannot reach around a
// wall and the doorway still works when the arm retracts.
import { lampKey,roomLamp,roomLocal,insideRoom,hitBox,nearRoom,type roomIndex } from '../ring/rooms.ts';
import { localToStrip } from '../ring/villages.ts';
import type { RingScene } from '../render/scene.ts';
import type { Voyage } from '../ring/boatways.ts';
import { vault } from '../ring/formations.ts';
import { offset } from '../ring/country.ts';
import { P,type Body } from './player.ts';

type Target =
  | {label:'Board skiff'|'Take oars';route:Voyage}
  | {label:'Ride Woolback'|'Scratch muzzle';mount:RingScene['mounts']['animals'][number]}
  | {label:'Sit down';seat:{s:number;z:number;h:number}}
  | {label:'Light lamp'|'Snuff lamp';key:string}
  | {label:'Pass shuttle';loom:NonNullable<ReturnType<RingScene['looms']['get']>>}
  | {label:'Draw water';well:RingScene['wells'][number]}
  | {label:'Sound crystal';crystal:RingScene['masonry']['chimes'][number]}
  | {label:'Tap stem';s:number;z:number}
  | {label:'Stroke coat';animal:{calm:number;size:number}}
  | {label:'Open shutters'|'Close shutters';window:RingScene['windows'][number]}
  | {label:'Greet';person:RingScene['residents']['people'][number]};

export function withinReach(st:Body,look:{pitch:number;yaw:number},scene:RingScene,
  rooms:ReturnType<typeof roomIndex>,unlit:string[]=[]):Target|null{
  if(st.mode==='swim'&&st.submerged<.6||st.mode==='ground'){
    for(const boat of scene.boats.all){
      const dx=offset(boat.s-st.s),dz=boat.z-st.z;
      if(Math.abs(dx)>4||Math.abs(dz)>4||Math.abs(st.h-boat.h) > 1.95)continue;
      const along=dx*Math.cos(boat.yaw)+dz*Math.sin(boat.yaw);
      const side=dz*Math.cos(boat.yaw)-dx*Math.sin(boat.yaw);
      if(Math.abs(along)>3.12||Math.abs(side)>2.15||dx*Math.cos(look.yaw)+dz*Math.sin(look.yaw)<.05)continue;
      return {label:Array.isArray(boat.route)?'Board skiff':'Take oars',route:boat.route};
    }
  }
  if(st.mode!=='ground')return null;
  const {s,z}=st,eye=st.h+P.eye;
  const dx=Math.cos(look.pitch)*Math.cos(look.yaw),dz=Math.cos(look.pitch)*Math.sin(look.yaw);
  const dy=Math.sin(look.pitch),local=rooms(s,z).filter(q=>nearRoom(q,s,z,4+Math.max(q.w,q.d)/2));
  let best=Infinity,result:Target|null=null;
  function consider(target:Target,x:number,t:number,h:number,range:number){
    const a=x-s,b=t-z,c=h-eye,d=Math.hypot(a,b,c);
    if(d>range||d<.09)return;
    const aim=(a*dx+b*dz+c*dy)/d,score=d+4*(1-aim);
    if(aim<.78||score>=best)return;
    for(const q of local){
      const [u,v]=roomLocal(q,s,z),[l,r]=roomLocal(q,x,t);
      if(q.round&&insideRoom(q,u,v)!==insideRoom(q,l,r))return;
      for(const box of q.room!.walls){
        if(hitBox(box,[u,eye-q.floor,v],[l,h-q.floor,r],.012)<1)return;
      }
    }
    // The masonry registry includes the whole well cylinder. Test up to
    // the coping, not through that cylinder to the centre of its bucket.
    const end=target.label==='Draw water'?d-1.15:d;
    for(let i=.08;i<end;i+=.09){
      const f=i/d;
      if(scene.masonry.eyeGap(s+a*f,z+b*f,eye+c*f,.025)<0)return;
    }
    best=score;result=target;
  }
  for(const q of local){
    const [u,v]=roomLocal(q,s,z);
    if(!insideRoom(q,u,v)||Math.abs(st.h-q.floor)>1.1)continue;
    const loom=scene.looms.get(q);
    if(loom&&!loom.busy)consider({label:'Pass shuttle',loom},loom.s,loom.z,loom.y,2.08);
    const {x,y,z:t}=roomLamp(q),key=lampKey(q);
    const [a,b]=localToStrip(q.s,q.z,q.heading,x,t);
    consider({label:unlit.includes(key)?'Light lamp':'Snuff lamp',key},a,b,q.floor+y,2.35);
  }
  if(local.some(q=>q.room!.stairs&&st.h>q.floor+2))for(const w of scene.windows){
    if(Math.abs(w.s-s)>3||Math.abs(w.z-z)>3||Math.abs(w.h-eye)>.72)continue;
    consider({label:w.open?'Close shutters':'Open shutters',window:w},w.s,w.z,w.h,2.46);
  }
  for(const m of scene.mounts.animals){
    const a=offset(s-m.s),b=z-m.z;
    if(Math.abs(a)>4||Math.abs(b)>4||Math.abs(m.h-st.h)>2.31)continue;
    const c=Math.cos(m.yaw),v=Math.sin(m.yaw);
    if(a*c+b*v>1.13)consider({label:'Scratch muzzle',mount:m},s-a+1.58*c,m.z+1.58*v,m.h+1.46,2.11);
    // A rider needs a route back onto a saddle left inside a narrow lane.
    consider({label:'Ride Woolback',mount:m},s-a,m.z,m.h+1.48,2.8);
  }
  for(const b of scene.masonry.benches){
    // The back is solid. Approach from the clear side and sit on the
    // nearest length of board, not the middle of a long bench.
    if(z<=b.z+.33||z>b.z+1.88||Math.abs(b.s-s)>1.74||Math.abs(b.h-st.h-.53)>.4)continue;
    const x=Math.max(b.s-1.12,Math.min(b.s+1.12,s));
    consider({label:'Sit down',seat:{s:x,z:b.z+.091,h:b.h}},x,b.z+.21,b.h+.12,2.24);
  }
  if(Math.abs(s-vault.s)<190)for(const q of scene.masonry.chimes){
    const a=s-q.s,b=z-q.z,d=Math.hypot(a,b);
    if(d>q.r+2.2||d<.01)continue;
    const edge=(q.r+.06)/d;
    consider({label:'Sound crystal',crystal:q},q.s+a*edge,q.z+b*edge,q.h,2.24);
  }
  for(const [x,y,size] of scene.bellcaps){
    const d=Math.hypot(s-x,z-y),r=size*.088;
    if(d>r+2||d<.01)continue;
    consider({label:'Tap stem',s:x,z:y},x+(s-x)*r/d,y+(z-y)*r/d,scene.groundAt(x,y)+Math.min(size*.35,1.26),2.16);
  }
  for(const herd of scene.fauna.herds.values())for(const b of herd.beasts){
    if(b.calm>2||b.walk===2||Math.abs(b.s-s)>3||Math.abs(b.z-z)>3)continue;
    consider({label:'Stroke coat',animal:b},b.s,b.z,scene.groundAt(b.s,b.z)+1.28*b.size,2.18);
  }
  for(const well of scene.wells)if(!well.busy&&Math.abs(s-well.s)<3)
    consider({label:'Draw water',well},well.s,well.z,well.h+1.42,2.85);
  for(const person of scene.residents.people){
    if(!person.onStreet||person.wave>0||person.post==='smith'||Math.abs(s-person.s)>3.6)continue;
    consider({label:'Greet',person},person.s,person.z,person.height+1.42*person.scale,3.6);
  }
  return result;
}
