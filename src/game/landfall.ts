import { CIRC, HW } from '../ring/const.ts';
import { offset, wrap, type Point } from '../ring/country.ts';
import { opening, type Checkpoint } from './shelf.ts';

type Site={
  terrain:(s:number,z:number)=>number;
  dryAndClear:(s:number,z:number,h:number)=>boolean;
  clearScenery:(s:number,z:number,h:number)=>boolean;
};

// Only a new journey rolls a position. Probe the approach as well as the
// footprint before asking the more expensive local scenery survey.
export function landfall(site:Site,last?:Point,random=Math.random):Checkpoint{
  const phase=random()*CIRC;
  for(let i=0;i<160;i++){
    const s=wrap(phase+i*CIRC*.61803398875),z=(2*random()-1)*(HW-24);
    if(last&&Math.hypot(offset(s-last.s),z-last.z)<600)continue;
    const h=site.terrain(s,z),yaw=random()*Math.PI*2;
    if(!Number.isFinite(h)||!site.dryAndClear(s,z,h))continue;
    let safe=true;
    for(let k=0;k<10;k++){
      const a=k<8?yaw+k*Math.PI/4:yaw,d=k<8?1.6:k===8?3:5;
      const x=wrap(s+d*Math.cos(a)),y=z+d*Math.sin(a),b=site.terrain(x,y);
      if(!(Math.abs(b-h)<d*.32)||!site.dryAndClear(x,y,b)){safe=false;break;}
    }
    if(safe&&site.clearScenery(s,z,h))return {s,z,h,yaw};
  }
  return {...opening};
}
