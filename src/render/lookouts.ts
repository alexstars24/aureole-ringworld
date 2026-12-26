// The same occupied storey closes a round tower or opens a water court.
// Enclosed shafts underneath are structural; a stone walk runs outside the
// lookout. The landing is broad enough to turn round after a glide.
import { type House, localToStrip } from '../ring/villages.ts';
import { CEILING,household } from '../ring/rooms.ts';
import type { Masonry } from '../ring/masonry.ts';
import { furnish } from './household.ts';
import { Builder,STONE,WALL,JOINERY } from './masonry-kit.ts';

export function lanternRoom(B:Builder,body:Masonry,s:number,z:number,r:number,y:number,heading:number,
  court=false){
  const lime=[.565,.504,.418],stone=[.319,.285,.225],oak=[.142,.084,.042];
  const seed=Math.abs(Math.sin(s*1.453+z*.718))*.999;
  const q:House={s,z,w:2*r,d:2*r,heading,floor:y,ground:y-.14,seed,round:true,loft:false,stilts:0};
  q.room=household(q,court?'cistern':'watch',y-.14);
  body.rooms.push(q);
  B.at(s,z,heading);
  const walk=r+(court?.52:1.85),top=y+CEILING;
  body.add(s,z,2*walk,2*walk,y-.63,y-.14,true,true);
  body.add(s,z,r*2,r*2,top,top+.18,true,true);
  const ring=(a:number,k:number,h:number)=>[Math.sin(a)*k,h,Math.cos(a)*k];
  B.cyl(0,0,walk,y-.63,y-.14,32,lime,WALL+8);
  B.cyl(0,0,r,top,top+.18,32,stone,STONE);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,b=a+Math.PI/16;
    const fan=(h:number,n:number,k:number)=>{
      const p=[ring(a,k,h),ring(b,k,h),[0,h,0]];if(n<0)p.reverse();
      B.tri(p,p.map(v=>[v[0],v[2]]),[0,n,0],stone,STONE);
    };
    // The cistern already stands on a solid terrace at y-.14.
    if(!court){fan(y-.14,1,walk);fan(y-.63,-1,walk);}
    fan(top+.18,1,r);
    if(!court&&i%2===0){
      const [u,,v]=ring(a,r+.28,y);
      B.cyl(u,v,.36,y-1.33,y-.62,6,stone,STONE);
    }
  }
  if(!court){
    // Split rail overlooking the valley. Leave a clear landing on the
    // entrance side; the solid stanchions are in the contact grid.
    for(let i=2;i<15;i++){
      const a=i*Math.PI/8,b=a+Math.PI/8;
      const [u,,v]=ring(a,walk-.14,y);
      B.cyl(u,v,.094,y-.19,y+.86,6,oak,JOINERY);
      body.add(s+u*Math.sin(heading)+v*Math.cos(heading),z-u*Math.cos(heading)+v*Math.sin(heading),.19,.19,y-.14,y+.86,true);
      if(i<14){
        // Cut both rails along the chord, mortised just inside each
        // post. The opening facing the landing stays clear.
        const [x,,t]=ring(b,walk-.14,y);
        const [cx,cz]=localToStrip(s,z,heading,(x+u)*.5,(t+v)*.5);
        const half=Math.hypot(x-u,t-v)*.5-.065;
        B.at(cx,cz,heading-(a+b)/2);
        for(const h of [y+.22,y+.69])B.solidBox(-half,half,h,h+.106,-.044,.044,oak,JOINERY);
        B.at(s,z,heading);
      }
    }
  }
  furnish(B,q,lime,WALL+8);
}
