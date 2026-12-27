// A heightfield alone cannot carry a person over someone else's head.
// Interpolate a second, finite bed on triangles. A positive margin is
// solid. Emitting and probing the same cut triangles keeps entrances open.
import { garden, vault, vaultWater, rockMargin, sump, passage, gallery, balcony, balconyRise, dryBed } from './formations.ts';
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
  // Interpolate the scale, not the zero crossing. Normalising each
  // triangle independently makes the camera jump at its diagonal.
  private rates?:Float32Array;
  private edgeRate(n:number){
    const v=this.vertices,w=this.cols;
    const cache=this.rates??=new Float32Array(v.length);
    if(cache[n])return cache[n];
    const i=n%w,e=v[n].edge;
    const l=i?e-v[n-1].edge:0,r=i<w-1?v[n+1].edge-e:0;
    const b=n>=w?e-v[n-w].edge:0,f=n+w<v.length?v[n+w].edge-e:0;
    const x=(Math.abs(l)+Math.abs(r))/(i&&i<w-1?2:1);
    const z=(Math.abs(b)+Math.abs(f))/(n>=w&&n+w<v.length?2:1);
    return cache[n]=Math.hypot(x,z);
  }
  at(s:number,z:number,metric=false):Section|undefined{
    const u=(s-this.origin.s)/this.step+(this.cols-1)/2;
    if(u<0||u>=this.cols-1)return;
    const v=(z-this.origin.z)/this.step+(this.rows-1)/2;
    if(v<0||v>=this.rows-1)return;
    const i=Math.floor(u),j=Math.floor(v),d=u-i,t=v-j,flip=d+t>1;
    const n=j*this.cols+i,a=this.vertices[n+(flip?this.cols+1:0)];
    const b=this.vertices[n+1],c=this.vertices[n+this.cols];
    const y=(k:keyof Section)=>a[k]*Math.abs(1-d-t)+b[k]*(flip?1-t:d)+c[k]*(flip?1-d:t);
    let edge=y('edge');
    // The sign clips the triangle. Only contacts need the perpendicular
    // distance in metres: scaling an implicit mask cannot scale a body.
    if(metric){
      const run=this.edgeRate(n+(flip?this.cols+1:0))*Math.abs(1-d-t)
        +this.edgeRate(n+1)*(flip?1-t:d)+this.edgeRate(n+this.cols)*(flip?1-d:t);
      if(run>1e-9)edge*=this.step/run;
    }
    return {edge,low:y('low'),high:y('high')};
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
        const cut=p.edge===0?p:q.edge===0?q:
          {x:interp('x'),z:interp('z'),low:interp('low'),high:interp('high'),edge:0};
        if(p.edge>0)left=cut;else right=cut;
        // A cut through an existing corner visits it from both sides.
        // Do not emit a zero-area triangle or a wall with zero width.
        if(cut!==poly[0]&&cut!==poly[poly.length-1])poly.push(cut);
      };
      join(a,b);join(b,c);join(c,a);
      emit(poly,left&&right&&left!==right?[left,right]:undefined);
    };
    for(let j=0;j<this.rows-1;j++)for(let i=0;i<this.cols-1;i++){
      const n=j*this.cols+i,v=this.vertices;
      tri(v[n],v[n+this.cols],v[n+1]);
      tri(v[n+this.cols+1],v[n+1],v[n+this.cols]);
    }
  }
  // Test the step once, then differentiate the unmasked face. Taking a
  // finite difference of a blocked/free boolean produced infinite slopes
  // near ledges, leaving a shoulder embedded until the next frame.
  avoid(s:number,z:number,h:number,r:number,height:number):[number,number]{
    for(let i=0;i<4;i++){
      const q=this.at(s,z,true);
      if(!q||q.edge<=-r||h>=q.high-.42||q.low>=h+height+.015)break;
      const e=.012;
      const l=this.at(s-e,z)??q,u=this.at(s+e,z)??q;
      const b=this.at(s,z-e)??q,f=this.at(s,z+e)??q;
      let depth=Infinity,x=0,y=0;
      // Edge is an implicit cut, not necessarily a distance in metres.
      // Compare the three exit directions in the same units.
      const exit=(k:keyof Section,sign:number,d:number,padding:number)=>{
        const dx=sign*(u[k]-l[k])/(2*e),dz=sign*(f[k]-b[k])/(2*e);
        const g=Math.hypot(dx,dz);
        if(g<1e-5)return;
        const m=(k==='edge'?d:d/g)+padding;
        if(m<depth){depth=m;x=dx/g;y=dz/g;}
      };
      exit('edge',1,q.edge,r);
      if(depth<=0)break;
      exit('low',-1,h+height+.015-q.low,0);
      exit('high',1,q.high-h-.42,0);
      if(!Number.isFinite(depth)||depth<=0)break;
      const push=Math.min(depth+.002,1.2);
      s-=push*x;z-=push*y;
    }
    return [s,z];
  }
}

export function caveCap(surface:(s:number,z:number)=>number){
  return new Stratum(vault,408,174,1.5,(x,z)=>{
    const seam=fbm(x+vault.s,z,488,3,73),chips=fbm(x+vault.s,z,2214,3,37);
    const tooth=fbm(x+vault.s,z,5337,2,169);
    const edge=rockMargin(x,z)+1.05*seam+.72*chips+.46*tooth;
    const {dry,wet,loft,chamber}=passage(x,z);
    // The upper skin terminates inside the uncut flank. Only a valley
    // incision can expose a cut face, never the ends of the watercourse.
    const high=surface(vault.s+x,vault.z+z);
    const floor=dryBed(x,z),level=balconyRise(x);
    // Bedding divisions cut a scalloped lip into a slanted roof. A given
    // metre of headroom comes from one branch, not their sum at a junction.
    const ripple=.67*seam+.86*chips+.47*tooth;
    const arch=(d:number)=>ss(5.65+.78*seam+.52*chips,1.25,d);
    const dryArch=3.75+.62*Math.sin(x/12)+.29*Math.sin(z/6);
    const ceiling=Math.max(
      floor-3+(3+dryArch)*arch(dry),
      floor-3+(6.67+level)*arch(loft),
      vaultWater-2+(5.47+.74*Math.cos(x/11))*arch(wet));
    const nose=ss(145,173,Math.abs(x));
    const breakLine=(z-gallery(x))*(x<0?1:-1);
    const apex=Math.max(0,1-Math.abs(breakLine+.65)*.15);
    const drowned=sump(x,z);
    const air=ceiling+9.23*chamber+ripple+nose*(1.12+2.1*apex+.44*tooth);
    const low=air+(vaultWater-1.72+.46*ripple-air)*drowned;
    return {edge,low:Math.min(low,high-2),high};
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

// Walk and deck share a two-metre chord. Stop the deck at the edge
// of the landing, not thirteen metres inside the growing bed.
export const nurseryWalk={start:-300,end:-76,half:2.52,thickness:.56,board:.5};
const riseAt=(x:number)=>54.15+55.85*ss(-296,-84,x);
export function bridgeTop(x:number){
  const a=2*Math.floor(x/2);
  return riseAt(a)+(riseAt(a+2)-riseAt(a))*(x-a)*.5;
}
// Unlike an eroded shelf, a milled board ends in square corners.
// Interpolating a signed distance over a diagonal clips one corner and
// invents support beyond the rail at the other.
function deckSection(x:number,z:number){
  const {start,end,half,thickness}=nurseryWalk;
  const high=bridgeTop(x);
  return {edge:Math.min(x-start,end-x,half-Math.abs(z)),high,low:high-thickness};
}
class Deck extends Stratum {
  override at(s:number,z:number){
    const x=s-garden.s,d=z-garden.z;
    if(x<nurseryWalk.start-4||x>nurseryWalk.end+4||Math.abs(d)>6)return;
    return deckSection(x,d);
  }
}
export function footbridge():Stratum{
  const {start,end}=nurseryWalk,mid=(start+end)/2;
  return new Deck({s:garden.s+mid,z:garden.z},end-start+8,12,2,(u,z)=>deckSection(u+mid,z));
}
export const gardenHalfPath=4;
export function seedBed(){
  // Centre the grid on a vertex row: both paving edges must also
  // be vertex rows, even where the oculus clips a triangle.
  return new Stratum(garden,184,108,2,(x,z)=>{
    const bend=z-5*Math.sin(x/39)+.12*x;
    const outline=Math.hypot(x*.49,bend);
    const oculus=Math.hypot((x-18)*.83,z+5)-9;
    // A square-cut receiving lip, blended back into the oval outside
    // the rail ends. The zero contour lands on an actual vertex row.
    const natural=Math.min(38.5-outline,oculus);
    const join=ss(10,4,Math.abs(z))*ss(-64,-74,x);
    const edge=natural+(x-nurseryWalk.end-natural)*join;
    const rim=ss(0,9,edge);
    const high=110+rim*(1.12+1.78*Math.sin(x/19)*Math.sin(z/13))*ss(gardenHalfPath,15,Math.abs(z));
    const low=108.6-rim*(3.9+6.8*ss(37,7,outline));
    return {edge,high,low};
  });
}
