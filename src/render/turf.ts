// A load of wet turf creeps downhill. A raised board and hooked pegs
// stop the bottom course, a second stringer takes the steeper roofs.
// Dimensions are half widths, in the frame of the ridge.
import { hash, mulberry } from '../ring/noise.ts';
import { type Builder, nearKey, SHOOT, ROOF, WOOD, METAL } from './masonry-kit.ts';

const oak=[.167,.088,.041],iron=[.081,.075,.057],peat=[.066,.043,.015];
const sod=ROOF+16;
export function turfRoof(b:Builder,s:number,z:number,heading:number,y:number,rise:number,
  width:number,depth:number,ridge:number,dye:number[]){
  const seed=hash(Math.round(73*s),Math.round(73*z),7),r=mulberry(seed);
  const high=y+rise,steep=rise>depth*.56;
  const hip=ridge<width;
  const key=-1000-48*Math.floor(s/75)-Math.floor((z+1200)/75);
  const near=nearKey(s,z);
  // A broken roll of heavier turf protects the cut at the top. Keep
  // the same outline from outside the village, even after the fine cuts.
  b.at(s,z,heading);
  if(ridge>.06){
    const n=Math.ceil(2*ridge/.57);
    const fold=(i:number)=>{
      const u=i/n*2*ridge-ridge,h=high+.075+.079*r(),w=.137+.067*r();
      return [[u,high-.213,-w],[u,h-.027,-w*.66],[u,h,.03],[u,h-.049,w*.58],[u,high-.213,w]];
    };
    let start=fold(0);
    for(let i=1;i<=n;i++){
      const end=fold(i),x=2*ridge/n*(i-1),u=2*ridge/n*i;
      for(let j=0;j<4;j++){
        const k=j*.199+1.45,nz=[-.97,-.24,.34,.97][j];
        b.quad([start[j+1],end[j+1],end[j],start[j]],[[x,k],[u,k],[u,k+.199],[x,k+.199]],
          [0,Math.sqrt(1-nz*nz),nz],dye,sod);
      }
      start=end;
    }
  }
  // Along all four edges the retaining plank sits outside the last
  // sod. The verge boards of a gable take the side load instead.
  function slope(f:number,w:number,edge:number,run:number,top:number){
    const pitch=rise/run;
    b.at(s,z,f);
    b.solidBox(-w-.026,w+.026,y-.128,y+.099,edge+.036,edge+.108,oak,WOOD,true);
    if(steep&&top>.1){
      const t=.313+.176*r(),u=w+(top-w)*t-.061,a=edge-run*t,h=y+rise*t;
      b.solidBox(-u,u,h-.051,h+.056,a-.018,a+.063,oak,WOOD);
    }
    // Give each plug its own cut and let some of the outer clods
    // overhang the board. The opening between pegs remains visible.
    const count=Math.ceil(w*2/.417),v=Math.hypot(run,rise);
    const roll=(u:number)=>[u,y+.061+r()*.083,edge+.02+r()*.034];
    const back=(p:number[])=>[p[0],y+.172*pitch-.006,edge-.172];
    let a=roll(-w);
    for(let i=0;i<count;i++){
      const q=roll(w*(2*(i+1)/count-1)),x=a[0]+w,j=q[0]+w;
      b.quad([a,q,back(q),back(a)],[[x,.04],[j,.04],[j,.24],[x,.24]],[0,run/v,rise/v],dye,sod);
      b.quad([[a[0],y-.018,a[2]],[q[0],y-.018,q[2]],q,a],
        [[x,0],[j,0],[j,.096],[x,.096]],[0,0,1],peat,sod);
      a=q;
    }
    b.at(s,z,f,key);
    const pegs=Math.ceil(w*2/(steep?1.39:1.79));
    for(let i=0;i<=pegs;i++){
      const x=(2*i/pegs-1)*(w-.159),h=y+.103+.044*r();
      b.box(x-.034,x+.034,y-.152,h,edge+.098,edge+.156,iron,METAL,true);
      b.box(x-.035,x+.035,h-.031,h,edge+.012,edge+.157,iron,METAL);
      b.box(x-.044,x+.044,y-.155,y-.102,edge-.28,edge+.147,oak,WOOD,true);
    }
    // Small pockets of growth rather than a comb along the silhouette.
    // Plant in slope coordinates. Even the blades on a narrowing hip
    // stay between the two rakes.
    b.at(s,z,f,near);
    const bunches=Math.ceil((w+top)*v*1.57);
    for(let i=0;i<bunches;i++){
      const t=.09+.81*r(),x=(r()*2-1)*(w+t*(top-w)-.168);
      const size=.062+.155*r()**2;
      const c=r()<.18?[.231,.189,.073]:dye.map(k=>k*(.68+.47*r()));
      for(let j=0;j<5;j++){
        const u=x+.213*(r()-.5),d=run*t+.117*(r()-.5),a=y+d*pitch-.023;
        const h=size*(.56+.64*r()),k=.018+r()*.023,lean=(r()-.43)*h*1.49;
        const v0=d*v/run;
        b.tri([[u-k,a,edge-d],[u+k,a,edge-d],[u+lean,a+h,edge-d+h*r()]],
          [[u+w-k,v0],[u+w+k,v0],[u+w+lean,v0+h]],[0,.637,.771],c,SHOOT);
      }
    }
  }
  for(const side of [0,Math.PI]){
    slope(heading+side,width,depth,depth,ridge);
    if(hip)slope(heading+side+Math.PI/2,depth,width,width-ridge,0);
    else{
      b.at(s,z,heading+side+Math.PI/2);
      for(const x of [-depth,depth])
        b.rake(0,high+.038,x,y+.038,width-.136,width+.039,.221,oak);
    }
  }
  b.at(s,z,heading);
}
