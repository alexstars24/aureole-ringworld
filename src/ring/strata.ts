// A heightfield alone cannot carry a person over someone else's head.
// Interpolate a second, finite bed on triangles. A positive margin is
// solid. Emitting and probing the same cut triangles keeps skylights open.
import { garden, vault, vaultRidge, throat, passage, gallery, balcony, balconyRise, dryBed } from './formations.ts';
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
  return new Stratum(vault,408,174,1.5,(x,z)=>{
    const seam=fbm(x+vault.s,z,488,3,73),chips=fbm(x+vault.s,z,2214,3,37);
    const tooth=fbm(x+vault.s,z,5337,2,169);
    const end=ss(123,183,Math.abs(x));
    const rim=178-Math.abs(x+6*Math.sin(z/12)+8*seam)-.0031*z*z+end*(1.22*Math.cos(z*.49)+1.31*chips);
    // The channels cut obliquely across the last folded bed. Leave
    // inclined spurs either side of the old river, not a sheer portal.
    const rib=(t:number,w:number)=>Math.max(0,1-Math.abs(z-t+1.69*chips+.38*tooth)/w);
    const buttress=end*(x<0?Math.max(12*rib(-25,9),9*rib(-5,7),16*rib(6,14),9*rib(26,8)):
      Math.max(8*rib(-39,12),14*rib(-10,13),10*rib(9,6)));
    const side=78-Math.abs(z+3*Math.sin(x/36))-.00038*x*x+5*seam;
    const lip=Math.min(rim,side)-.025*Math.max(0,24-Math.abs(rim-side))**2;
    const edge=Math.min(lip+buttress,throat(x,z))+1.61*seam+1.31*chips+.74*tooth;
    const {dry,wet,loft,chamber,distance}=passage(x,z);
    // The roof is a spur, not an extrusion with four equal walls.
    // Let it run back into the valley sides. Near the ends only one
    // oblique bed daylights above the mouth of each gully.
    const outlet=ss(32,6,distance);
    const broken=ss(13,-2,edge);
    // Carry the upper slope past the steep inner wall. Disappear into
    // the shoulder only after the lower ground is back at ridge height.
    const burial=ss(19,36,distance);
    const high=vaultRidge(x,z)+.38*chips+1.32*seam+1.47-3.7*burial
      -broken*(3.1+1.23*chips)*Math.max(outlet,end)-end*outlet*(4.5-1.47*tooth);
    const floor=dryBed(x,z),level=balconyRise(x);
    // Bedding divisions cut a scalloped lip into a slanted roof. A given
    // metre of headroom comes from one branch, not their sum at a junction.
    const ripple=.67*seam+.86*chips+.47*tooth;
    const arch=(d:number)=>ss(5.65+.78*seam+.52*chips,1.25,d);
    const dryArch=3.5+.62*Math.sin(x/12)+.29*Math.sin(z/6);
    const ceiling=Math.max(
      floor-3+(3+dryArch)*arch(dry),
      floor-3+(6.38+level)*arch(loft),
      8+(5.47+.74*Math.cos(x/11))*arch(wet));
    const nose=ss(145,173,Math.abs(x));
    const breakLine=(z-gallery(x))*(x<0?1:-1);
    const apex=Math.max(0,1-Math.abs(breakLine+.65)*.15);
    const low=ceiling+9.23*chamber+ripple+nose*(1.12+2.1*apex+.44*tooth);
    return {edge,low,high:Math.max(high,low+2)};
  });
}

// One older floor survives as a bridge across the newer east-west cut.
// Keep the tongue at each end below grade so the lip never becomes a step.
export function upperPassage(){
  const centre=-75;
  return new Stratum({s:vault.s+centre,z:vault.z-21},168,80,.75,(u,v)=>{
    const x=u+centre,z=v-21,d=Math.abs(z-balcony(x));
    const chips=fbm(x,z,2561,3,601),level=balconyRise(x);
    const edge=Math.min(x+146,-2-x,3.21+.51*Math.sin(x/6)+.85*chips-d);
    const high=dryBed(x,z)+level+.31*chips-.89*ss(1.7,0,level)-.44*ss(1.9,3.7,d);
    const low=high-1.74+.63*chips+.69*ss(2.3,3.75,d);
    return {edge,low,high};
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
