// The long fields above the mill use the same crop codes as the kitchen
// gardens. Work at terrain spacing in this one valley, not around the ring.
import { DX,HW,NX,NZ } from './const.ts';
import { hash,ss } from './noise.ts';
import { valley } from './country.ts';
import type { WorldData } from './field.ts';

export function longFields(world:WorldData,shore:Float32Array,canopy:(s:number,z:number)=>number){
  const start=3000,width=3000/DX;
  const data=new Uint8Array(width*NZ*2);
  for(let x=0;x<width;x++){
    const s=start+(x+.5)*DX,{road,centre}=valley(s);
    const edge=ss(3190,3590,s)*ss(5770,5370,s);
    if(!edge)continue;
    const drift=28*Math.sin(s/249)+9*Math.sin(s/94);
    for(let y=1;y<NZ-1;y++){
      const z=(y+.5)*DX-HW,i=x+start/DX+y*NX;
      const path=Math.abs(z-road),town=Math.hypot(s-4500,z+148);
      if(shore[i]<24||path<37||town<306)continue;
      const a=Math.abs(z),d=Math.abs(z-centre);
      if(a>1010||d<96)continue;
      const slope=Math.hypot(world.height[i+1]-world.height[i-1],world.height[i+NX]-world.height[i-NX])/(2*DX);
      const fit=edge*ss(1010,730,a)*ss(96,194,d)*ss(24,72,shore[i])*ss(.23,.095,slope);
      // Strips terminate at a common headland. Lateral divisions shift at
      // each headland, so the next group can follow a different contour.
      const v=z+drift+.047*(s-4500)-world.height[i]*1.8;
      const row=Math.floor(v/161),seed=hash(row,1,621);
      const span=53+(seed%74);
      const u=s+seed%283+((seed%101)/200-.25)*z+9*Math.sin(z/121);
      const col=Math.floor(u/span),lot=hash(row,col,16);
      // Integrate suitability across the margin instead of classifying
      // whole four-metre squares at a single slope or tree threshold.
      const threshold=.21+(lot%31)*.014;
      const margin=ss(threshold-.15,threshold+.14,fit)*ss(37,48,path)*ss(306,324,town);
      if(!margin)continue;
      const lane=Math.min(u-col*span,(col+1)*span-u,v-row*161,(row+1)*161-v);
      const crop=lot%11<6?1:lot%11<9?2:3;
      const j=(y*width+x)*2;
      data[j]=Math.round(255*ss(1,10,lane)*margin*ss(.17,.04,canopy(s,z)));
      data[j+1]=crop*64+((lot>>8)&63);
    }
  }
  // The shader interpolates four texels. Keep trees, scrub and boulders
  // out of that footprint, but leave the unploughed edges for hedges.
  function cultivated(s:number,z:number){
    const x=Math.floor((s-start)/DX-.5),y=Math.floor((z+HW)/DX-.5);
    if(x<0||x>=width-1||y<0||y>=NZ-1)return false;
    const i=2*(y*width+x),j=i+2*width;
    return Math.max(data[i],data[i+2],data[j],data[j+2])>48;
  }
  return {start,width,data,cultivated};
}
