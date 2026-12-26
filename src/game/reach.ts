// Resolve one physical action from the traveller's eye. Recompute on use,
// not from the last HUD update. A third-person camera cannot reach around a
// wall and the doorway still works when the arm retracts.
import { berth,type Box,lampKey,roomLamp,roomLocal,insideRoom,hitBox,nearRoom,type roomIndex,CEILING } from '../ring/rooms.ts';
import { localToStrip,type House } from '../ring/villages.ts';
import type { Walker } from '../ring/townsfolk.ts';
import type { RingScene } from '../render/scene.ts';
import type { Voyage } from '../ring/boatways.ts';
import { archive } from '../ring/court-life.ts';
import { registers, type Register } from '../ring/dispatch.ts';
import { vault } from '../ring/formations.ts';
import { offset } from '../ring/country.ts';
import { P,type Body } from './player.ts';
import { BELLHAVEN_SPOTS, type SpotLabel } from './quest-spots.ts';
import type { SpotId } from './quests.ts';

type Target =
  | {label:'Read record';record:typeof archive[number]}
  | {label:'Read petition'|'Read ruling';register:Register}
  | {label:'Board skiff'|'Take oars';route:Voyage}
  | {label:'Ride Woolback'|'Scratch muzzle';mount:RingScene['mounts']['animals'][number]}
  | {label:'Wake resident';resident:Walker}
  | {label:'Lie down';owner?:Walker;bed:{s:number;z:number;h:number;yaw:number}}
  | {label:'Sit down';seat:{s:number;z:number;h:number;yaw:number}}
  | {label:'Light lamp'|'Snuff lamp';key:string}
  | {label:'Pass shuttle';loom:NonNullable<ReturnType<RingScene['looms']['get']>>}
  | {label:'Draw water';well:RingScene['wells'][number]}
  | {label:'Sound crystal';crystal:RingScene['masonry']['chimes'][number]}
  | {label:'Tap stem';s:number;z:number}
  | {label:'Stroke coat';animal:{s:number;z:number;calm:number;size:number}}
  | {label:'Open shutters'|'Close shutters';window:RingScene['windows'][number]}
  | {label:SpotLabel;spot:SpotId}
  | {label:'Greet'|'Talk';person:Walker};

// A doorway is an opening for both voices and hands. In the round houses
// test each intersection with the arc, not just whether one end is inside.
export function acrossWall(houses:House[],s:number,z:number,eye:number,x:number,t:number,h:number){
  for(const q of houses){
    if(Math.max(eye,h)<q.floor||Math.min(eye,h)>q.floor+CEILING&&!q.room!.stairs)continue;
    if(Math.abs(q.s-s)>Math.abs(x-s)+q.w+q.d||Math.abs(q.z-z)>Math.abs(t-z)+q.d+q.w)continue;
    const [u,v]=roomLocal(q,s,z),[l,r]=roomLocal(q,x,t);
    if(q.round){
      const a=l-u,b=r-v,f=a*a+b*b,k=u*a+v*b;
      const e=k*k-f*(u*u+v*v-q.w*q.w*.25);
      if(f>0&&e>=0)for(const d of [(-k-Math.sqrt(e))/f,(-k+Math.sqrt(e))/f]){
        if(d>=0&&d<=1&&(v+b*d<0||Math.abs(u+a*d)>q.room!.fit!.door))return true;
      }
    }
    const start=[u,eye-q.floor,v],end=[l,h-q.floor,r];
    for(const box of q.room!.walls)if(hitBox(box,start,end,.012)<1)return true;
  }
  return false;
}

function blocked(scene:RingScene,s:number,z:number,eye:number,a:number,b:number,c:number,d:number,trim=0){
  for(let i=.08;i<d-trim;i+=.09){
    const f=i/d;
    if(scene.masonry.eyeGap(s+a*f,z+b*f,eye+c*f,.025)<0)return true;
  }
  return false;
}
export function facing(st:Body,look:{pitch:number;yaw:number},w:Walker,scene:RingScene,rooms:ReturnType<typeof roomIndex>){
  const a=w.s-st.s,b=w.z-st.z,eye=st.h+P.eye,h=w.height+1.42*w.scale,c=h-eye,d=Math.hypot(a,b,c);
  if(st.mode!=='ground'||w.sleep||w.task==='rest'||d>4.2||Math.abs(st.h-w.height)>1.64)return false;
  const dot=(a*Math.cos(look.yaw)+b*Math.sin(look.yaw))*Math.cos(look.pitch)+c*Math.sin(look.pitch);
  return dot>.34*d&&!acrossWall(rooms(st.s,st.z),st.s,st.z,eye,w.s,w.z,h)&&!blocked(scene,st.s,st.z,eye,a,b,c,d);
}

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
    const aim=(a*dx+b*dz+c*dy)/d,score=d+4*(1-aim)-(target.label==='Talk'?.64:0);
    if(aim<.78||score>=best)return;
    if(acrossWall(local,s,z,eye,x,t,h))return;
    // The masonry registry includes the whole well cylinder. Test up to
    // the coping, not through that cylinder to the centre of its bucket.
    if(blocked(scene,s,z,eye,a,b,c,d,target.label==='Draw water'?1.15:0))return;
    best=score;result=target;
  }
  if(Math.abs(st.h-archive[0].h)<.32)for(const record of archive){
    if(Math.abs(record.s-s)>2.6||z<=record.z||z-record.z>2.6)continue;
    consider({label:'Read record',record},record.s,record.z+.29,record.h+1.11,2.49);
  }
  for(const register of registers){
    if(Math.abs(register.s-s)>2.5||Math.abs(register.z-z)>2.5||Math.abs(register.h-st.h)>.32)continue;
    consider({label:register.reply?'Read ruling':'Read petition',register},register.s,register.z,register.h+1.15,2.23);
  }
  for(const q of local){
    const [u,v]=roomLocal(q,s,z);
    if(!insideRoom(q,u,v))continue;
    const room=q.room!,owner=scene.residents.tenants.get(q);
    // Only the bays furnished with bedding are usable. Other identical
    // footprints are linen chests, including the space below a loft.
    function offerBed([l,r,base,top,back,front]:Box,tenant?:Walker){
      if(Math.abs(st.h-q.floor-base)>.16)return;
      const x=(l+r)/2,t=(back+front)/2;
      const [a,b]=localToStrip(q.s,q.z,q.heading,
        Math.max(l+.15,Math.min(r-.15,u)),Math.max(back+.18,Math.min(front-.18,v)));
      if(tenant?.sleep){
        if(!tenant.bedWait)consider({label:'Wake resident',resident:tenant},a,b,q.floor+top+.18,2.32);
        return;
      }
      // The guest house has the pillow at the front; private headboards
      // face the other way. Keep the short cot centred under the body.
      const [bs,bz]=localToStrip(q.s,q.z,q.heading,x,t+(tenant?0:Math.min(.14,Math.max(0,(front-back-1.85)/2))));
      consider({label:'Lie down',owner:tenant,bed:{s:bs,z:bz,h:q.floor+top,yaw:q.heading+(tenant?0:Math.PI)}},a,b,q.floor+top+.04,2.32);
    }
    if(owner)offerBed(berth(q),owner);
    else if(room.domestic){
      offerBed(room.furniture[0]);
      if(room.furniture[4])offerBed(room.furniture[4]);
    }
    if(Math.abs(st.h-q.floor)>1.1)continue;
    const loom=scene.looms.get(q);
    if(loom&&!loom.busy)consider({label:'Pass shuttle',loom},loom.s,loom.z,loom.y,2.08);
    const {x,y,z:t}=roomLamp(q),key=lampKey(q);
    const [a,b]=localToStrip(q.s,q.z,q.heading,x,t);
    consider({label:unlit.includes(key)?'Light lamp':'Snuff lamp',key},a,b,q.floor+y,2.35);
  }
  for(const q of local)for(const w of q.room!.lights??[]){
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
    const approach=(z-b.z)*b.face;
    if(approach<=.33||approach>1.88||Math.abs(b.s-s)>1.74||Math.abs(b.h-st.h-.53)>.4)continue;
    const x=Math.max(b.s-1.12,Math.min(b.s+1.12,s));
    consider({label:'Sit down',seat:{s:x,z:b.z+.091*b.face,h:b.h,yaw:b.face*Math.PI/2}},x,b.z+.21*b.face,b.h+.12,2.24);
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
    if(b.calm>2||b.walk===2||Math.abs(b.z-z)>3)continue;
    const ds=offset(s-b.s);
    if(Math.abs(ds)>3)continue;
    // Reach the nearer shoulder, not the centre of the barrel. These
    // are the same two contact centres as the moving body in app.ts.
    const x=Math.cos(b.hd),y=Math.sin(b.hd),k=.52*b.size;
    const along=Math.max(-k,Math.min(k,ds*x+(z-b.z)*y));
    consider({label:'Stroke coat',animal:b},s-ds+along*x,b.z+along*y,scene.groundAt(b.s,b.z)+1.28*b.size,2.18);
  }
  for(const well of scene.wells)if(!well.busy&&Math.abs(s-well.s)<3)
    consider({label:'Draw water',well},well.s,well.z,well.h+1.42,2.85);
  for(const spot of BELLHAVEN_SPOTS){
    if(Math.abs(offset(spot.s-s))>spot.range+1||Math.abs(spot.z-z)>spot.range+1)continue;
    const sh=scene.groundAt(spot.s,spot.z);
    if(Math.abs(sh-st.h)>2.2)continue;
    consider({label:spot.label,spot:spot.id},spot.s,spot.z,sh+spot.aimHeight,spot.range);
  }
  for(const person of scene.residents.people){
    if(person.task==='rest'||person.sleep||Math.abs(s-person.s)>3.6||Math.abs(st.h-person.height)>1.64)continue;
    consider({label:scene.residents.talk.greeted===person?'Talk':'Greet',person},person.s,person.z,person.height+1.42*person.scale,3.6);
  }
  return result;
}
