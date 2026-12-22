import type { World } from './player.ts';

type Start = {s:number;z:number;h:number};
export type Ledge = {from:Start; ds:number; dz:number; top:number; end:number; duration:number; lip:number; grip:number; speed:number};

// A pull-up needs a reachable lip, room for the body to rise in front of it,
// and a landing. A narrow parapet can be crossed if the far side is safe.
export function findLedge(w:World,from:Start,swim:boolean,forward:number,across:number,speed=0):Ledge|null {
  const base=swim?w.water(from.s,from.z):from.h;
  const reach=base+(swim?1.58:1.46);
  const sample=(d:number)=>({s:((from.s+forward*d)%w.circ+w.circ)%w.circ,z:from.z+across*d});
  const floor=(d:number)=>{const {s,z}=sample(d);return w.ground(s,z,reach);};
  const clear=(d:number,h:number)=>{
    const {s,z}=sample(d);
    if(Math.abs(z)>w.halfWidth-2)return false;
    if(w.soffit&&w.soffit(s,z,h)<h+1.87)return false;
    if(!w.collide)return true;
    // This is a clearance test at a single station of the arc. A
    // horizontal sweep at landing height would hit the seat just cleared.
    const [x,y]=w.collide(s,z,.35,h,s,z);
    return Math.abs(x-s)+Math.abs(y-z)<.001;
  };
  // Never pull up through a deck from directly underneath it.
  let prior=floor(0);
  if(prior>base+.2)return null;
  // Resolve a thin back rail even when the seat faces us. A smooth
  // slope isn't a lip. Swimming searches only for the first dry edge.
  let lip=0,top=0,grip=0;
  const range=swim?1:1.05+Math.min(.32,speed*.055);
  for(let i=1;i<=Math.floor(range*20);i++){
    const d=i/20,h=floor(d);
    if(h>reach)return null;
    if(h>base+(swim?.15:.46)&&h-prior>.12){grip=lip=d;top=h;break;}
    prior=h;
  }
  if(!lip)return null;
  if(!swim)for(let i=1;i<=14;i++){
    const d=lip+i/20,h=floor(d);
    if(h>reach)return null;
    if(h<base+.23)break;
    if(h>top+.08){top=h;grip=d;}
  }
  const crest=top+.055;
  for(let i=0;i<=8;i++)if(!clear(0,from.h+(crest-from.h)*i/8))return null;
  // Search for a full footprint beyond the obstacle before treating
  // its top as a terrace. Test the whole rise, crossing and descent.
  let foothold:Ledge|null=null;
  for(let i=1;i<=Math.ceil((lip+1.5)*20);i++){
    const d=i/20,h=floor(d);
    if(h>top+.05||!clear(d,crest))break;
    if(d<grip+.36)continue;
    if((swim&&h<base)||h<base-.28||Math.abs(floor(d+.23)-h)>.23||Math.abs(floor(d-.23)-h)>.23)continue;
    if(!clear(d,h)||!clear(d,(crest+h)/2))continue;
    const duration=.37+.14*(top-from.h)+d*.124+.112*Math.max(0,top-h)-Math.min(.08,speed*.013);
    const landing={from:{s:from.s,z:from.z,h:from.h},ds:d*forward,dz:d*across,top,end:h,
      duration,lip,grip,speed};
    if(swim||top-h>.22)return landing;
    foothold??=landing;
  }
  return foothold;
}

const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
export function overLedge(q:Ledge,t:number){
  const distance=Math.hypot(q.ds,q.dz),crest=q.top+.055;
  // Blend the run-in and the recovery with a single continuous crossing.
  // The close-start path must lift before the feet reach the obstacle.
  const through=q.top-q.end>.22,up=through?.39:.56,down=through?.61:.72;
  const approach=Math.max(0,q.lip-.4);
  const roll=ease((t-(through?.225:.34))/(through?.55:.66));
  // Carry some travel through touchdown instead of stopping in midair.
  const coast=through?Math.min(.19,.035+.032*q.speed):0;
  const x=approach*(1-(1-t)**3)+(distance-approach-coast)*roll+coast*t**5;
  const rise=ease(t/up),settle=ease((t-down)/(1-down));
  const h=q.from.h+(crest-q.from.h)*rise+(q.end-crest)*settle;
  const travel=x/distance;
  return {s:q.from.s+q.ds*travel,z:q.from.z+q.dz*travel,h,
    tuck:rise*(1-settle),handHeight:q.top-h,handReach:q.grip+.016-x};
}
