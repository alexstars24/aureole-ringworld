// Moving bodies are not walls. Lose the part of a step into a neighbour,
// slide across the shoulder, but never have a passing animal push a still
// traveller through a wall. Solid architecture always resolves last.
import {woodContact,woodHeight,type Timber,type Stone} from './scenery.ts';
import type { BellHull } from '../ring/bell-hull.ts';
import { offset } from '../ring/country.ts';
import type { Rod } from '../ring/sweep.ts';

// Flared feet and collars can widen toward the second endpoint.
const span=(v:Rod)=>v.r+Math.max(0,v.dr);
type Section=Stone|BellHull;
type Volume={s:number;z:number;bottom:number;top:number;r:number};

const rim=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
// Sample the rounded edge of the camera as well as its equator.
const shoulder=rim.map(([u,v])=>[u*.8,v*.8]);
// The same vertical section stops a shoulder and a lens. A point test
// misses the rim of an overhang even while the eye is still outside it.
function sectionGap(b:Section,s:number,z:number,h:number,r:number){
  const q=b.at(s,z);
  const gap=q?Math.max(q.low-h,h-q.high)-r:Infinity;
  if(gap<=0||r<=0)return gap;
  for(const [u,v] of rim){
    const edge=b.at(s+r*u,z+r*v);
    if(edge&&h>=edge.low&&h<=edge.high)return 0;
  }
  for(const [u,v] of shoulder){
    const edge=b.at(s+r*u,z+r*v);
    if(edge&&h>=edge.low-.6*r&&h<=edge.high+.6*r)return 0;
  }
  return gap;
}
// The centre ray can miss a thin lip while jumping beside it. Sample
// the same rounded cross section used by the lens, returning the height
// of the crown, not the centre of the sphere.
function headroom(b:Section,s:number,z:number,foot:number,head:number){
  const centre=b.at(s,z);
  let low=centre&&foot<centre.low?centre.low:Infinity;
  if(head<=0)return low;
  for(let i=0;i<rim.length;i+=2){
    const [x,y]=rim[i];
    const q=b.at(s+x*head*.8,z+y*head*.8);
    if(q&&foot<q.low)low=Math.min(low,q.low+.4*head);
    const edge=b.at(s+x*head,z+y*head);
    if(edge&&foot<edge.low)low=Math.min(low,edge.low+head);
  }
  return low;
}
function slideSection(b:Section,step:number,s:number,z:number,r:number,h:number,height:number,
  fromS:number,fromZ:number):[number,number]{
  const blocked=(x:number,y:number)=>{
    const q=b.at(x,y);
    return q&&q.high>h+step&&q.low<h+height;
  };
  if(blocked(s,z)&&!blocked(fromS,fromZ))return [fromS,fromZ];
  const dx=offset(s-fromS),dz=z-fromZ;
  for(const [u,v] of rim){
    if(dx*u+dz*v<=0)continue;
    const a=u*r,c=v*r;
    if(blocked(s+a,z+c)&&!blocked(fromS+a,fromZ+c)){
      if(!blocked(fromS+a,z+c))s=fromS;
      else if(!blocked(s+a,fromZ+c))z=fromZ;
      else return [fromS,fromZ];
    }
  }
  return [s,z];
}
const nearCap=(b:BellHull,s:number,z:number,r:number)=>
  Math.abs(z-b.z)<=b.size+r&&Math.abs(offset(s-b.s))<=b.size+r;

export class Neighbours {
  private bodies:Volume[]=[];
  private count=0;
  private wood:ReturnType<Timber['build']>=[];
  private stone:Stone[]=[];
  scenery(s:number,z:number,h:number,trees:Timber[],rocks:Stone[],reach:number,flight=false){
    for(const t of trees){
      if(Math.abs(offset(s-t.s))>reach+t.extent||Math.abs(z-t.z)>reach+t.extent||
         h>t.h+t.top+reach||h<t.h-reach-3)continue;
      for(const v of t.rods??=t.build()){
        if(flight&&v.flexible)continue;
        if(v.low>h+reach+2||v.high<h-reach)continue;
        if(Math.abs(offset(s-v.s))>reach+Math.abs(v.x)+span(v)||Math.abs(z-v.z)>reach+Math.abs(v.d)+span(v))continue;
        this.wood.push(v);
      }
    }
    for(const b of rocks)if(Math.abs(offset(s-b.s))<reach+b.r&&Math.abs(z-b.z)<reach+b.r&&Math.abs(h-b.h)<reach+b.top)
      this.stone.push(b);
  }
  private caps:BellHull[]=[];
  addCap(shell:BellHull){this.caps.push(shell);}
  support(s:number,z:number,foot:number){
    let high=-Infinity;
    for(const v of this.wood){
      if(v.low>foot+.23||v.high<=high||Math.abs(z-v.z)>Math.abs(v.d)+span(v))continue;
      const y=woodHeight(v,s,z,1);
      if(foot>=y-.23)high=Math.max(high,y);
    }
    for(const b of this.stone){
      const q=b.at(s,z);
      if(q&&foot>=q.high-.28)high=Math.max(high,q.high);
    }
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
  soffit(s:number,z:number,foot:number,head=0){
    let low=Infinity;
    for(const v of this.wood){
      if(v.high<=foot||v.low>=low||Math.abs(z-v.z)>Math.abs(v.d)+span(v)+head||
         Math.abs(offset(s-v.s))>Math.abs(v.x)+span(v)+head)continue;
      const y=woodHeight(v,s,z,-1,head)+head;
      if(foot<y)low=Math.min(low,y);
    }
    for(const b of this.stone){
      if(foot>=b.h+b.top||Math.abs(z-b.z)>b.r+head||Math.abs(offset(s-b.s))>b.r+head)continue;
      low=Math.min(low,headroom(b,s,z,foot,head));
    }
    for(const cap of this.caps)if(nearCap(cap,s,z,head))low=Math.min(low,headroom(cap,s,z,foot,head));
    for(let i=0;i<this.fixed;i++){
      const v=this.bodies[i];
      if(foot<v.bottom&&offset(s-v.s)**2+(z-v.z)**2<=(v.r+head)**2)low=Math.min(low,v.bottom);
    }
    return low;
  }
  // Trees and rocks are registered first. They stop the lens; passing
  // bodies still stop a footstep, never the camera.
  private fixed=0;
  sealScenery(){this.fixed=this.count;}
  clear(){this.stone.length=this.wood.length=this.caps.length=this.fixed=this.count=0;}
  add(s:number,z:number,bottom:number,height:number,r:number){
    const top=bottom+height;
    const v=this.bodies[this.count++];
    if(!v){this.bodies.push({s,z,bottom,top,r});return;}
    v.s=s;v.z=z;v.bottom=bottom;v.top=top;v.r=r;
  }
  gap(s:number,z:number,h:number,r:number,limit=this.count){
    let gap=Infinity;
    for(const v of this.wood){
      if(v.low>h+2||v.high<h-2||Math.abs(z-v.z)>Math.abs(v.d)+span(v)+r+2||
         Math.abs(offset(s-v.s))>Math.abs(v.x)+span(v)+r+2)continue;
      gap=Math.min(gap,woodContact(v,s,z,h,0,r).distance);
    }
    for(const b of this.stone){
      if(Math.abs(z-b.z)>b.r+r||Math.abs(offset(s-b.s))>b.r+r||Math.abs(h-b.h)>b.top+r)continue;
      gap=Math.min(gap,sectionGap(b,s,z,h,r));
    }
    for(const cap of this.caps)if(nearCap(cap,s,z,r))gap=Math.min(gap,sectionGap(cap,s,z,h,r));
    for(let i=0;i<limit;i++){
      const v=this.bodies[i];
      if(v.bottom>h+2||v.top<h-2)continue;
      gap=Math.min(gap,Math.max(Math.hypot(offset(s-v.s),z-v.z)-v.r,h-v.top,v.bottom-h)-r);
    }
    return gap;
  }
  cameraGap(s:number,z:number,h:number,r:number){return this.gap(s,z,h,r,this.fixed);}
  slide(s:number,z:number,r:number,h:number,fromS:number,fromZ:number,height=1.8):[number,number]{
    // A stone can push the remaining axis of a step into a branch;
    // two fixed posts can do the same. Revalidate only corrected steps,
    // without applying a moving neighbour twice. Never iterate forever
    // in a closed wedge. Preserve escape from an existing overlap.
    let [x,y]=this.resolve(s,z,r,h,fromS,fromZ,height,this.count);
    if(x===s&&y===z)return [x,y];
    for(let i=0;i<3;i++){
      const [u,v]=this.resolve(x,y,r,h,fromS,fromZ,height,this.fixed);
      if(Math.abs(offset(x-u))+Math.abs(y-v)<1e-6)return [u,v];
      x=u;y=v;
    }
    const [a,b]=this.resolve(fromS,fromZ,r,h,fromS,fromZ,height,this.fixed);
    const dx=offset(a-fromS),dz=b-fromZ;
    if(Math.abs(dx)+Math.abs(dz)<1e-6)return [fromS,fromZ];
    // Already overlapping at spawn or load. If the normal correction
    // runs into a ledge, try reaching its tangent along either free axis.
    // Never launch the body across a narrow blocker to fix a deep overlap.
    const d2=dx*dx+dz*dz;
    for(const horizontal of [Math.abs(dx)>=Math.abs(dz),Math.abs(dx)<Math.abs(dz)]){
      const shift=d2/(horizontal?dx:dz);
      if(!Number.isFinite(shift)||Math.abs(shift)>r)continue;
      const tx=fromS+(horizontal?shift:0),ty=fromZ+(horizontal?0:shift);
      const [u,v]=this.resolve(tx,ty,r,h,fromS,fromZ,height,this.fixed);
      if(Math.abs(offset(tx-u))+Math.abs(ty-v)<1e-6)return [u,v];
    }
    return [fromS,fromZ];
  }
  private resolve(s:number,z:number,r:number,h:number,fromS:number,fromZ:number,height:number,count:number):[number,number]{
    for(const v of this.wood){
      if(h>=v.high||h+height<=v.low||Math.abs(z-v.z)>Math.abs(v.d)+span(v)+r||
         Math.abs(offset(s-v.s))>Math.abs(v.x)+span(v)+r)continue;
      const hit=woodContact(v,s,z,h,height,r);
      if(hit.distance>=0||hit.rise>=hit.radius)continue;
      const top=woodHeight(v,s,z,1);
      if(h>=top-.23&&top!==-Infinity)continue;
      if(v.high<=h+.23)continue;
      const len=Math.hypot(hit.u,hit.w);
      if(len<1e-7)return [fromS,fromZ];
      const push=(Math.sqrt(hit.radius**2-hit.rise**2)+r)/len-1;
      if(push>0){s+=hit.u*push;z+=hit.w*push;}
    }
    for(const cap of this.caps)if(nearCap(cap,s,z,r)){
      [s,z]=slideSection(cap,.26,s,z,r,h,height,fromS,fromZ);
    }
    for(const b of this.stone){
      if(Math.abs(z-b.z)>b.r+r||Math.abs(offset(s-b.s))>b.r+r)continue;
      [s,z]=slideSection(b,.28,s,z,r,h,height,fromS,fromZ);
    }
    for(let i=0;i<count;i++){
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
