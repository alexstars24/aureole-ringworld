import { type Builder, GLASS, WALL, METAL, STONE, ROSE } from './masonry-kit.ts';
import type { Masonry } from '../ring/masonry.ts';
import { hanging } from './weavings.ts';

const chalk=[.64,.553,.412],sand=[.445,.344,.239],grey=[.227,.207,.182],
  gilt=[.736,.423,.087],bronze=[.075,.157,.149],ink=[.024,.043,.068];
const stone=WALL+8;

// Approach from the bridge. The masonry starts outside the measured door
// jambs (±1.03 m); only the fanlight spans the path below the great window.
export function charterFront(B:Builder,body:Masonry,s:number,z:number){
  const X=-61,Y=272.32,Z=-22.5;
  const block=(x:number,y:number,w:number,h:number,projection:number,c=chalk,m=c===bronze?METAL:stone)=>
    B.box(X+x-w/2,X+x+w/2,Y+y,Y+y+h,Z-projection,Z+.02,c,m,true);
  // Register continuous envelopes around the projecting stonework rather
  // than climbable slabs for each narrow band. Stay outside the door cut.
  const pier=(x:number,w:number,depth:number,h:number)=>
    body.add(s+X+x,z+Z-depth/2,w,depth,Y-.28,Y+h);
  function arch(x:number,h:number,r:number,thick:number,depth:number,c:number[],n=15,full=false){
    const p=(a:number,r:number,d:number)=>[X+x+r*Math.cos(a),Y+h+r*Math.sin(a),Z-d];
    for(let i=0;i<n;i++){
      const span=(full?2:1)*Math.PI/n,mid=(i+.5)*span;
      const lo=mid-.489*span,hi=mid+.489*span;
      const key=!full&&i===(n-1)/2,rad=r+thick*(key?1.18:1),front=depth+(key?.098:0);
      const u=Math.cos(mid),v=Math.sin(mid),a=p(lo,r,front),b=p(hi,r,front),e=p(hi,rad,front),f=p(lo,rad,front);
      const uv=[[0,0],[span*r,0],[span*r,thick],[0,thick]];
      B.quad([a,b,e,f],uv,[0,0,-1],c.map(q=>q*(.94+.08*Math.sin(i*14))),stone);
      B.quad([b,a,p(lo,r,0),p(hi,r,0)],uv,[-u,-v,0],grey,STONE);
      B.quad([f,e,p(hi,rad,0),p(lo,rad,0)],uv,[u,v,0],c,STONE);
    }
  }
  function wheel(x:number,h:number,r:number,depth:number,n:number){
    const p=(a:number,k:number,d:number)=>[X+x+r*k*Math.cos(a),Y+h+r*k*Math.sin(a),Z-d];
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,m=(a+b)*.5;
      const q=[p(a,1,depth),p(m,1,depth),p(b,1,depth),p(0,0,depth)];
      B.quad(q,q.map(([u,v])=>[.5+(u-X-x)/r*.5,.5+(v-Y-h)/r*.5]),[0,0,-1],ink,ROSE);
      for(const [lo,hi] of [[a,m],[m,b]]){
        const pts=[p(lo,.38,depth+.052),p(hi,.38,depth+.052),p(hi,.44,depth+.052),p(lo,.44,depth+.052)];
        B.quad(pts,[[0,0],[.4,0],[.4,.1],[0,.1]],[0,0,-1],gilt,METAL);
      }
      const fin=[p(a-.092,.04,depth+.075),p(a+.092,.04,depth+.075),p(a+.026,1,depth+.075),p(a-.026,1,depth+.075)];
      B.quad(fin,[[0,0],[.09,0],[.09,r],[0,r]],[0,0,-1],chalk,STONE);
    }
    arch(x,h,r-.018,r*.107,depth+.14,chalk,n*2,true);
  }
  for(const k of [-1,1]){
    // Stepped jambs, small engaged pillars and continuous string courses
    // return the ring of the main arch to the street.
    for(const [j,r] of [1.22,1.58,1.98].entries()){
      const x=k*r;
      pier(x,.376,.33+j*.178,3.19);
      block(x,0,.32,3.19,.26+j*.165,j===1?grey:chalk);
      for(const y of [.06,.39,2.69,2.88])block(x,y,.376,.127,.33+j*.178,y>.44?sand:grey);
      block(x,3.03,.387,.179,.41+j*.143,chalk);
    }
    for(const x of [2.62,6.92,10.47]){
      pier(k*x,1.136,1.368,12.2);
      block(k*x,-1,.93,13.2,1.03,grey);
      block(k*x,.7,.585,10.23,1.23,sand);
      for(const y of [.24,1.11,3.05,10.34,11.87])block(k*x,y,1.136,.294,1.368,chalk);
      block(k*x,11.52,1.02,.17,1.259,bronze);
    }
    for(const y of [.44,1.03,3.24,10.98])block(k*7.15,y,9.24,.214,.26,chalk);
    const x=k*4.77;
    block(x,10.66,3.41,.155,.665,bronze,METAL);
    block(x,10.75,3.317,.07,.69,gilt,METAL);
    hanging(B,X+x,Y+10.69,Z-.655,2.715,7.03,4,k>0?[.255,.043,.029]:[.03,.117,.153],-1);
    for(const i of [-1,1])block(x+i*1.52,10.56,.111,.4,.702,gilt,METAL);
    for(const x of [8.21,9.26]){
      block(k*x,4.123,.83,4.84,.143,ink,GLASS);
      arch(k*x,8.96,.413,.11,.33,chalk,9);
      block(k*x,4.01,.062,5.34,.182,bronze,METAL);
    }
    block(k*8.74,3.914,2.54,.222,.496,chalk);
  }
  block(0,2.742,2.13,.471,.196,bronze,METAL);
  block(0,3.21,2.2,1.07,.147,ink,GLASS);
  for(const i of [-1,0,1])block(i*.53,3.205,.076,.973,.251,gilt,METAL);
  arch(0,3.19,1.071,.335,.395,chalk);
  arch(0,3.19,1.416,.33,.505,grey);
  arch(0,3.19,1.758,.405,.668,chalk);
  wheel(0,8.248,2.141,.294,12);
  for(const [y,h,p,c] of [[11.43,.37,.51,grey],[12.19,.45,1.42,chalk],[12.68,.178,1.01,bronze]] as const)
    block(0,y,38.93,h,p,c);
  // The two upper storeys continue behind the flanking towers.
  for(let j=0;j<2;j++){
    const base=13.1+13.6*j;
    for(let i=-4;i<=4;i++){
      const x=i*3.75;
      block(x,base+1.16,2.145,7,.147,ink,GLASS);
      arch(x,base+8.16,1.067,.32,.462,chalk,9);
      block(x,base+1.12,.177,8.01,.299,chalk);
      block(x,base+6.9,2.22,.141,.268,chalk);
      block(x,base+.81,2.894,.351,.585,chalk);
      block(x+1.86,base,.442,12,.413,sand);
    }
    block(0,base+11.93,39,.532,.97,chalk);
  }
}
