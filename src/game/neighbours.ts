// Moving bodies are not walls. Lose the part of a step into a neighbour,
// slide across the shoulder, but never have a passing animal push a still
// traveller through a wall. Solid architecture always resolves last.
import { offset } from '../ring/country.ts';
type Volume={s:number;z:number;bottom:number;top:number;r:number};

export class Neighbours {
  private bodies:Volume[]=[];
  private count=0;
  // Trees and rocks are registered first. They stop the lens; passing
  // bodies still stop a footstep, never the camera.
  private fixed=0;
  sealScenery(){this.fixed=this.count;}
  clear(){this.fixed=this.count=0;}
  add(s:number,z:number,bottom:number,height:number,r:number){
    const top=bottom+height;
    const v=this.bodies[this.count++];
    if(!v){this.bodies.push({s,z,bottom,top,r});return;}
    v.s=s;v.z=z;v.bottom=bottom;v.top=top;v.r=r;
  }
  gap(s:number,z:number,h:number,r:number,limit=this.count){
    let gap=Infinity;
    for(let i=0;i<limit;i++){
      const v=this.bodies[i];
      if(v.bottom>h+2||v.top<h-2)continue;
      gap=Math.min(gap,Math.max(Math.hypot(offset(s-v.s),z-v.z)-v.r,h-v.top,v.bottom-h)-r);
    }
    return gap;
  }
  cameraGap(s:number,z:number,h:number,r:number){return this.gap(s,z,h,r,this.fixed);}
  slide(s:number,z:number,r:number,h:number,fromS:number,fromZ:number):[number,number]{
    for(let i=0;i<this.count;i++){
      const v=this.bodies[i];
      if(h>=v.top||h+1.79<=v.bottom)continue;
      const x=offset(s-v.s),y=z-v.z,width=r+v.r;
      if(x*x+y*y>=width*width)continue;
      const a=offset(fromS-v.s),b=fromZ-v.z,d=Math.hypot(a,b);
      if(d<.001)continue;
      const into=Math.min(width,d)-(x*a+y*b)/d;
      if(into>1e-7){s+=a*into/d;z+=b*into/d;}
    }
    return [s,z];
  }
}
