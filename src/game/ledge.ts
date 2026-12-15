import type { World } from './player.ts';

type Start = {s:number;z:number;h:number};
export type Ledge = {from:Start; ds:number; dz:number; top:number; end:number; duration:number};

// A pull-up needs a reachable lip, room for the body to rise in front of it,
// and a landing. A narrow parapet can be crossed if the far side is safe.
export function findLedge(w:World,from:Start,swim:boolean,forward:number,across:number):Ledge|null {
  const base=swim?w.water(from.s,from.z):from.h;
  const reach=base+(swim?1.58:1.46);
  const sample=(d:number)=>({s:((from.s+forward*d)%w.circ+w.circ)%w.circ,z:from.z+across*d});
  const floor=(d:number)=>{const {s,z}=sample(d);return w.ground(s,z,reach);};
  const clear=(d:number,h:number)=>{
    const {s,z}=sample(d);
    if(Math.abs(z)>w.halfWidth-2)return false;
    if(!w.collide)return true;
    const [x,y]=w.collide(s,z,.35,h,from.s,from.z);
    return Math.abs(x-s)+Math.abs(y-z)<.001;
  };
  // Never pull up through a deck from directly underneath it.
  if(floor(0)>base+.2)return null;
  let lip=0,top=0;
  for(let i=1;i<=10;i++){
    const d=i*.1,h=floor(d);
    if(h>reach)return null;
    if(h>base+(swim?.15:.68)){lip=d;top=h;break;}
  }
  if(!lip)return null;
  for(let i=0;i<=8;i++)if(!clear(0,from.h+(top+.09-from.h)*i/8))return null;
  // A slanted rail's collision envelope can be wide enough to stand on.
  // Prefer the clear far side; keep the first foothold for a broad terrace.
  let foothold:Ledge|null=null;
  for(let i=1;i*.1<=lip+1.36;i++){
    const d=i*.1,h=floor(d);
    if(h>top+.08||!clear(d,top+.09))break;
    if(d<lip+.36)continue;
    // For a thin wall, both feet must be able to land on the far side.
    if((swim&&h<base)||h<base-.28||Math.abs(floor(d+.23)-h)>.23||Math.abs(floor(d-.23)-h)>.23)continue;
    if(!clear(d,h))continue;
    const landing={from:{s:from.s,z:from.z,h:from.h},ds:d*forward,dz:d*across,top,end:h,
      duration:.31+.14*(top-from.h)+d*.085+.13*Math.max(0,top-h)};
    if(swim||top-h>.22)return landing;
    foothold??=landing;
  }
  return foothold;
}

const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
export function overLedge(q:Ledge,t:number){
  const through=q.top-q.end>.22,up=through?.35:.5,down=through?.71:.66;
  const travel=ease((t-up)/((through?down:1)-up));
  const crest=q.top+.09;
  return {s:q.from.s+q.ds*travel,z:q.from.z+q.dz*travel,
    h:q.from.h+(crest-q.from.h)*ease(t/up)+(q.end-crest)*ease((t-down)/(1-down))};
}
