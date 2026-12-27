import { Vector4 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { currentAt, impactWaves } from '../ring/water.ts';
import { poolCurrent, skyPoolAt } from '../ring/sky-islands.ts';

// Physical marks live on the receiving surface, not on floating planes.
// Bound both histories regardless of how many times a trail is revisited.
export function surfaceTraces(depthAt:(s:number,z:number,h:number,upper?:number)=>number){
  const buffer=(n:number)=>Array.from({length:n},()=>new Vector4(0,0,0,-1000));
  const prints=buffer(24),rings=buffer(9),sources=buffer(9);
  const speeds=buffer(rings.length);
  // Only continuous sources need throttling. A blade strike or footfall
  // is already a discrete event and must never silence a different body.
  let emitted=new WeakMap<object,number>();
  let foot=0,wave=0;
  const lastSplash=uniform(-10);
  return {prints,rings,speeds,lastSplash,reset(){
      for(const mark of [...prints,...rings])mark.w=-1000;
      foot=wave=0;lastSplash.value=-10;emitted=new WeakMap();
    },get steps(){return foot;},
    tread(s:number,z:number,yaw:number,side:number,time:number){
      prints[foot++%prints.length].set(s-.114*side*Math.sin(yaw),z+.114*side*Math.cos(yaw),Math.atan2(Math.sin(yaw),Math.cos(yaw))+.064*side,time);
    },
    cleft(s:number,z:number,yaw:number,time:number){
      // The direction is modulo 2π. One extra turn outside the range
      // [-π,π] distinguishes a cloven print without another uniform.
      prints[foot++%prints.length].set(s,z,Math.atan2(Math.sin(yaw),Math.cos(yaw))+4*Math.PI,time);
    },
    // Carry each impact with the water, not the hull. Re-evaluate from
    // birth so paused/repeated renders cannot advance a wave.
    transport(time:number){
      if(time-lastSplash.value>2.4)return;
      rings.forEach((r,i)=>{
        const age=time-r.w,src=sources[i];
        if(age<0||age>2.4)return;
        // Midpoint transport follows the changing current through bends.
        // Always integrate from the source, never from the last render.
        const s=src.x+src.z*age*.5,z=src.y+src.w*age*.5;
        const v=r.z<0?poolCurrent(s,z):currentAt(s,z,r.w+age*.5);
        r.x=src.x+v.s*age;r.y=src.y+v.z*age;
      });
    },
    splash(s:number,z:number,time:number,force:number,h=0,source?:object){
      if(source){
        const last=emitted.get(source)??-Infinity;
        if(time>=last&&time-last<.32)return;
        emitted.set(source,time);
      }
      const pool=skyPoolAt(s,z,h),upper=pool!==undefined;
      const flow=upper?poolCurrent(s,z):currentAt(s,z,time);
      const slot=wave++%rings.length;
      const {k,phase,group,broad}=impactWaves(depthAt(s,z,h,pool),force);
      speeds[slot].set(k,phase,group,broad);
      sources[slot].set(s,z,flow.s,flow.z);
      // Sign selects the water layer. A boot in the spring must not
      // create a second wake hundreds of metres below it.
      rings[slot].set(s,z,upper?-force:force,time);
      lastSplash.value=time;
    }};
}
