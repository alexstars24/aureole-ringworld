// A heightfield alone cannot carry a person over someone else's head.
// Interpolate a second, finite bed on triangles. A positive margin is
// solid. Emitting and probing the same cut triangles keeps skylights open.
import { garden, vault, throat, tunnel } from './formations.ts';
import { fbm, ss } from './noise.ts';
import type { Point } from './country.ts';

export type Section={edge:number;low:number;high:number};
export type Corner=Section&{x:number;z:number};
export class Stratum {
  readonly origin:Point;
  readonly step:number;
  readonly cols:number;
  readonly rows:number;
  readonly vertices:Corner[]=[];
  constructor(origin:Point,width:number,depth:number,step:number,shape:(x:number,z:number)=>Section){
    this.origin=origin;this.step=step;
    this.cols=1+Math.ceil(width/step);this.rows=1+Math.ceil(depth/step);
    for(let j=0;j<this.rows;j++)for(let i=0;i<this.cols;i++){
      const x=(i-(this.cols-1)/2)*step,z=(j-(this.rows-1)/2)*step;
      this.vertices.push({x,z,...shape(x,z)});
    }
  }
  at(s:number,z:number):Section|undefined{
    const u=(s-this.origin.s)/this.step+(this.cols-1)/2;
    if(u<0||u>=this.cols-1)return;
    const v=(z-this.origin.z)/this.step+(this.rows-1)/2;
    if(v<0||v>=this.rows-1)return;
    const i=Math.floor(u),j=Math.floor(v),d=u-i,t=v-j,flip=d+t>1;
    const n=j*this.cols+i,a=this.vertices[n+(flip?this.cols+1:0)];
    const b=this.vertices[n+1],c=this.vertices[n+this.cols];
    const y=(k:keyof Section)=>a[k]*Math.abs(1-d-t)+b[k]*(flip?1-t:d)+c[k]*(flip?1-d:t);
    return {edge:y('edge'),low:y('low'),high:y('high')};
  }
  // All triangles wind up. A cut polygon has exactly one new side face.
  faces(emit:(points:Corner[],side?:[Corner,Corner])=>void){
    const tri=(a:Corner,b:Corner,c:Corner)=>{
      if(Math.max(a.edge,b.edge,c.edge)<=0)return;
      if(Math.min(a.edge,b.edge,c.edge)>0){emit([a,b,c]);return;}
      let left:Corner|undefined,right:Corner|undefined;
      const poly:Corner[]=[];
      const join=(p:Corner,q:Corner)=>{
        if(p.edge>0)poly.push(p);
        if((p.edge>0)===(q.edge>0))return;
        const w=p.edge/(p.edge-q.edge);
        const interp=(k:keyof Corner)=>p[k]+(q[k]-p[k])*w;
        const cut={x:interp('x'),z:interp('z'),low:interp('low'),high:interp('high'),edge:0};
        if(p.edge>0)left=cut;else right=cut;
        poly.push(cut);
      };
      join(a,b);join(b,c);join(c,a);
      emit(poly,left&&right?[left,right]:undefined);
    };
    for(let j=0;j<this.rows-1;j++)for(let i=0;i<this.cols-1;i++){
      const n=j*this.cols+i,v=this.vertices;
      tri(v[n],v[n+this.cols],v[n+1]);
      tri(v[n+this.cols+1],v[n+1],v[n+this.cols]);
    }
  }
  // Project along the local normal of the lip or sloping soffit. Sampling
  // a small gradient only on contact avoids walking every triangle.
  avoid(s:number,z:number,h:number,r:number,height:number):[number,number]{
    const margin=(u:number,v:number)=>{
      const q=this.at(u,v);
      return !q||h>=q.high-.42?-Infinity:Math.min(q.edge+r,h+height+.015-q.low);
    };
    for(let i=0;i<3;i++){
      const m=margin(s,z);
      if(m<=0)break;
      const e=.05,x=(margin(s+e,z)-margin(s-e,z))/(2*e),y=(margin(s,z+e)-margin(s,z-e))/(2*e);
      const k=x*x+y*y;
      if(!Number.isFinite(k)||k<.00001)break;
      const push=Math.min((m+.002)/k,1.2/Math.sqrt(k));
      s-=push*x;z-=push*y;
    }
    return [s,z];
  }
}

export function caveCap(){
  return new Stratum(vault,408,172,4,(x,z)=>{
    const seam=fbm(x+vault.s,z,488,3,73),chips=fbm(x+vault.s,z,1383,2,37);
    const rim=178-Math.abs(x+7*Math.sin(z/15)+8*seam);
    const side=66-Math.abs(z+8*Math.sin(x/36));
    const edge=Math.min(rim,side,throat(x,z))+3*seam+1.55*chips;
    const arch=ss(17,2,tunnel(x,z));
    const high=45+2.1*Math.sin(x/45)+3.4*seam+1.06*chips-ss(19,-4,edge)*2.66;
    const low=21+12*arch+2.2*seam+2.7*chips-ss(8,-2,edge)*1.85;
    return {edge,low,high:Math.max(high,low+2)};
  });
}

export const bridgeTop=(x:number)=>54.15+55.85*ss(-296,-84,x);
export function footbridge(){
  return new Stratum({s:garden.s-183,z:garden.z},252,12,2,(u,z)=>{
    const x=u-183,high=bridgeTop(x);
    const edge=Math.min(2.52-Math.abs(z),x+301,-65-x);
    return {edge,high,low:high-.56};
  });
}
export function seedBed(){
  return new Stratum(garden,182,106,2,(x,z)=>{
    const bend=z-5*Math.sin(x/39)+.12*x;
    const outline=Math.hypot(x*.49,bend);
    const oculus=Math.hypot((x-18)*.83,z+5)-9;
    const edge=Math.min(38.5-outline,oculus);
    const rim=ss(0,9,edge);
    const high=110+rim*(1.12+1.78*Math.sin(x/19)*Math.sin(z/13))*ss(4,15,Math.abs(z));
    const low=108.6-rim*(3.9+6.8*ss(37,7,outline));
    return {edge,high,low};
  });
}
