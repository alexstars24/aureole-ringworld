// Moving bodies are not walls. Lose the part of a step into a neighbour,
// slide across the shoulder, but never have a passing animal push a still
// traveller through a wall. Solid architecture always resolves last.
import type { BellHull } from '../ring/bell-hull.ts';
import { offset } from '../ring/country.ts';
type Volume={s:number;z:number;bottom:number;top:number;r:number};

export class Neighbours {
  private bodies:Volume[]=[];
  private count=0;
  private caps:BellHull[]=[];
  addCap(shell:BellHull){this.caps.push(shell);}
  support(s:number,z:number,foot:number){
    let high=-Infinity;
    for(const cap of this.caps){
      const q=cap.at(s,z);
      if(q&&foot>=q.high-.26)high=Math.max(high,q.high);
    }
    for(let i=0;i<this.fixed;i++){
      const v=this.bodies[i];
      if(foot>=v.top-.025&&offset(s-v.s)**2+(z-v.z)**2<=v.r**2)high=Math.max(high,v.top);
    }
    return high;
  }
  soffit(s:number,z:number,foot:number){
    let low=Infinity;
    for(const cap of this.caps){
      const q=cap.at(s,z);
      if(q&&foot<q.low)low=Math.min(low,q.low);
    }
    for(let i=0;i<this.fixed;i++){
      const v=this.bodies[i];
      if(foot<v.bottom&&offset(s-v.s)**2+(z-v.z)**2<=v.r**2)low=Math.min(low,v.bottom);
    }
    return low;
  }
  // Trees and rocks are registered first. They stop the lens; passing
  // bodies still stop a footstep, never the camera.
  private fixed=0;
  sealScenery(){this.fixed=this.count;}
  clear(){this.caps.length=this.fixed=this.count=0;}
  add(s:number,z:number,bottom:number,height:number,r:number){
    const top=bottom+height;
    const v=this.bodies[this.count++];
    if(!v){this.bodies.push({s,z,bottom,top,r});return;}
    v.s=s;v.z=z;v.bottom=bottom;v.top=top;v.r=r;
  }
  gap(s:number,z:number,h:number,r:number,limit=this.count){
    let gap=Infinity;
    for(const cap of this.caps){
      const q=cap.at(s,z);
      if(q)gap=Math.min(gap,Math.max(q.low-h,h-q.high)-r);
    }
    for(let i=0;i<limit;i++){
      const v=this.bodies[i];
      if(v.bottom>h+2||v.top<h-2)continue;
      gap=Math.min(gap,Math.max(Math.hypot(offset(s-v.s),z-v.z)-v.r,h-v.top,v.bottom-h)-r);
    }
    return gap;
  }
  cameraGap(s:number,z:number,h:number,r:number){return this.gap(s,z,h,r,this.fixed);}
  slide(s:number,z:number,r:number,h:number,fromS:number,fromZ:number,height=1.8):[number,number]{
    for(const cap of this.caps){
      const blocked=(x:number,y:number)=>{
        const q=cap.at(x,y);
        return q&&h<q.high-.26&&h+height>q.low;
      };
      const dx=offset(s-fromS),dz=z-fromZ,d=Math.hypot(dx,dz);
      if(!d)continue;
      const a=r*dx/d,b=r*dz/d;
      if(blocked(s,z)||blocked(s+a,z+b)&&!blocked(fromS+a,fromZ+b)){
        if(!blocked(fromS,fromZ))return [fromS,fromZ];
      }
    }
    for(let i=0;i<this.count;i++){
      const v=this.bodies[i];
      if(h>=v.top-1e-5||h+height<=v.bottom)continue;
      const x=offset(s-v.s),y=z-v.z,width=r+v.r;
      if(x*x+y*y>=width*width)continue;
      const a=offset(fromS-v.s),b=fromZ-v.z,d=Math.hypot(a,b);
      if(d<.001){
        if(i<this.fixed){const l=Math.hypot(x,y);s=v.s+(l?x/l:1)*width;z=v.z+(l?y/l:0)*width;}
        continue;
      }
      const into=(i<this.fixed?width:Math.min(width,d))-(x*a+y*b)/d;
      if(into>1e-7){s+=a*into/d;z+=b*into/d;}
    }
    return [s,z];
  }
}
