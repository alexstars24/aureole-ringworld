// Resolve one physical action from the traveller's eye. Recompute on use,
// not from the last HUD update. A third-person camera cannot reach around a
// wall and the doorway still works when the arm retracts.
import { lampKey,roomLamp,roomLocal,insideRoom,hitBox,nearRoom,type roomIndex } from '../ring/rooms.ts';
import { localToStrip } from '../ring/villages.ts';
import type { RingScene } from '../render/scene.ts';
import { P,type Body } from './player.ts';

type Target =
  | {label:'Light lamp'|'Snuff lamp';key:string}
  | {label:'Pass shuttle';loom:NonNullable<ReturnType<RingScene['looms']['get']>>}
  | {label:'Draw water';well:RingScene['wells'][number]}
  | {label:'Greet';person:RingScene['residents']['people'][number]};

export function withinReach(st:Body,look:{pitch:number;yaw:number},scene:RingScene,
  rooms:ReturnType<typeof roomIndex>,unlit:string[]=[]):Target|null{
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
  for(const well of scene.wells)if(!well.busy&&Math.abs(s-well.s)<3)
    consider({label:'Draw water',well},well.s,well.z,well.h+1.42,2.85);
  for(const person of scene.residents.people){
    if(!person.onStreet||person.wave>0||person.post==='smith'||Math.abs(s-person.s)>3.6)continue;
    consider({label:'Greet',person},person.s,person.z,person.height+1.42*person.scale,3.6);
  }
  return result;
}
