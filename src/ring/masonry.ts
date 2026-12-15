// Multiple walkable levels in one ground sample. The building kit registers
// real dimensions here, in metres. Each query only visits the local column.
import type { House } from './villages.ts';
import { wrap } from './country.ts';
import { clearBox } from './rooms.ts';
import { CIRC } from './const.ts';
export interface Block {x:number;z:number;a:number;b:number;bottom:number;top:number;round:boolean;deck:boolean;rise:number}
const cell=32,raised=1.17;
const key=(i:number,j:number)=>(i+CIRC/cell)%(CIRC/cell)*2048+j;
export class Masonry {
  rooms:House[]=[];
  grid=new Map<number,Block[]>();
  bridge=false;
  private lowering=false;
  private angle=raised;
  get leafAngle(){return this.bridge?0:this.angle;}
  release(){if(!this.bridge)this.lowering=true;}
  advance(dt:number){
    if(this.bridge||!this.lowering||dt<=0)return false;
    const started=this.angle===raised;
    this.angle=Math.max(0,this.angle-dt*.61);
    if(!this.angle)this.bridge=true;
    return started;
  }
  add(x:number,z:number,width:number,depth:number,bottom:number,top:number,round=false,deck=false,rise=0){
    const a=width/2,b=depth/2,box={x,z,a,b,bottom,top,round,deck,rise};
    for(let i=Math.floor((x-a-2)/cell);i<=Math.floor((x+a+2)/cell);i++) for(let j=Math.floor((z-b-2)/cell);j<=Math.floor((z+b+2)/cell);j++){
      const k=key(i,j);if(!this.grid.has(k))this.grid.set(k,[]);this.grid.get(k)!.push(box);
    }
  }
  local(s:number,z:number){return this.grid.get(key(Math.floor(wrap(s)/cell),Math.floor(z/cell)));}
  support(s:number,z:number,h:number){
    let y=(this.bridge||Math.abs(z)>=26) && Math.abs(s-4500)<2.65 && Math.abs(z)<=53 && h>20.8 ? 22.1 : -Infinity;
    const list=this.local(s,z);if(!list)return y;
    for(const q of list){
      const x=s-q.x,d=z-q.z;
      if(Math.abs(x)>q.a||Math.abs(d)>q.b||q.round&&x*x+d*d>q.a*q.a)continue;
      const top=q.top-q.rise*Math.abs(x)/q.a;
      if(h>=top-(q.deck?.76:.29))y=Math.max(y,top);
    }
    return y;
  }
  // Walking tolerates small steps. A camera near plane must clear the actual
  // deck and roof, including their undersides, without the step allowance.
  eyeGap(s:number,z:number,h:number,r:number){
    let gap=Infinity;
    if(Math.abs(s-4500)<5 && Math.abs(z)<55){
      const d=26-Math.abs(z),angle=this.leafAngle;
      const across=(h-22.1)*Math.cos(angle)-d*Math.sin(angle);
      const lateral=Math.abs(s-4500)-2.65-r;
      gap=Math.max(lateral,-d-27-r,d-r,(h-22.1-r)*3,(21.7-h-r)*3);
      gap=Math.min(gap,Math.max(lateral,-d-r,d-26*Math.cos(angle)-r,
        h-22.1-26*Math.sin(angle)-r,across-r,-.4-r-across));
    }
    const list=this.local(s,z);if(!list)return gap;
    for(const q of list){
      const x=Math.abs(s-q.x),d=Math.abs(z-q.z);
      if(x>q.a+2||d>q.b+2||h<q.bottom-1||h>q.top+1)continue;
      const top=q.top-q.rise*Math.min(1,Math.max(0,x-r)/q.a);
      const side=q.round?Math.hypot(x,d)-q.a:Math.max(x-q.a,d-q.b);
      gap=Math.min(gap,Math.max(side-r,(h-top-r)*3,(q.bottom-h-r)*3));
    }
    return gap;
  }
  push(s:number,z:number,h:number,r:number,height:number):[number,number]{
    // Permanent approaches end at the two pivots. A raised leaf stops a
    // walker at the hinge, but leaves the river navigable underneath it.
    if(!this.bridge&&Math.abs(s-4500)<2.65+r&&Math.abs(Math.abs(z)-26)<r+.5&&h+height>21.7&&h<22.1+26*Math.sin(this.angle)){
      z=Math.sign(z)*(26+r+.01);
    }
    const list=this.local(s,z);if(!list)return [s,z];
    for(const q of list){
      const top=q.top-q.rise*Math.min(1,Math.abs(s-q.x)/q.a);
      if(h+height<q.bottom||h>=top-(q.deck?.76:.29))continue;
      const x=s-q.x,d=z-q.z,ax=q.a+r-Math.abs(x),az=q.b+r-Math.abs(d);
      if(ax<=0||az<=0)continue;
      if(q.round){const l=Math.hypot(x,d);if(l<q.a+r){s=q.x+(l?x/l:1)*(q.a+r);z=q.z+(l?d/l:0)*(q.a+r);}}
      else {
        const point=clearBox(s,z,r,q.x-q.a,q.x+q.a,q.z-q.b,q.z+q.b);
        if(point)[s,z]=point;
      }
    }
    return [s,z];
  }
}
