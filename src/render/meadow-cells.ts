import { atomicAdd, atomicStore, atomicLoad, atomicOr, wgslFn, storage, vec4, uniformArray, Fn, If, Loop, dot, float, hash, instanceIndex, instancedArray, select, uint, vec2, vec3 } from 'three/tsl';
import { nearSpacing } from './terrain-cuts.ts';
import { type ComputeNode, type Vector4, IndirectStorageBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute } from 'three/webgpu';
import { mulberry } from '../ring/noise.ts';
import { CIRC, HW } from '../ring/const.ts';

export function plantCulling(grassPlanes:Vector4[]){
  const planes=uniformArray<'vec4'>(grassPlanes,'vec4');
  // Both the bank and the meadow submit only live plants. Keep the cell
  // index: wind, footprints and colour must never depend on draw order.
  return function compact(geo:InstancedBufferGeometry,count:number,queue:ComputeNode[],
      site:()=>{root:any;radius:any;alive:any},ordered=false){
    const args=new IndirectStorageBufferAttribute(new Uint32Array([geo.index!.count,0,0,0,0]),1);
    geo.setIndirect(args);
    const draw=storage(args,'uint',5).toAtomic(),visible=instancedArray(count,'uint');
    const keepRoot=()=>{
      const {root,radius,alive}=site();
      let keep=alive;
      for(let i=0;i<grassPlanes.length;i++)
        keep=keep.and(dot(planes.element(i),vec4(root,1)).greaterThan(radius.negate()));
      return keep;
    };
    if(ordered){
      // Folded bunches can share a depth sample at a kilometre. Emit
      // the same order on every visit, regardless of workgroup order.
      // One bit per cell, one exclusive prefix per 32 cells.
      const words=Math.ceil(count/32);
      const bits=instancedArray(words,'uint').toAtomic(),offset=instancedArray(words,'uint');
      const pop:any=wgslFn('fn pop(bits:u32)->u32 { return countOneBits(bits); }');
      const word=instanceIndex.shiftRight(uint(5));
      const flag=uint(1).shiftLeft(instanceIndex.bitAnd(uint(31)));
      const reset=Fn(()=>{atomicStore(bits.element(instanceIndex),uint(0));})().compute(words);
      const mark=Fn(()=>{
        If(keepRoot(),()=>{atomicOr(bits.element(word),flag);});
      })().compute(count);
      // Scan disjoint runs in parallel; only their totals are serial.
      // Preserve cell order even for the last incomplete word and run.
      const shift=5,span=1<<shift,runs=Math.ceil(words/span);
      const base=instancedArray(runs,'uint');
      const local=Fn(()=>{
        const n=uint(0).toVar(),start=instanceIndex.shiftLeft(uint(shift));
        Loop(span,({i})=>{
          const k=start.add(uint(i));
          If(k.lessThan(uint(words)),()=>{
            offset.element(k).assign(n);
            n.addAssign(pop(atomicLoad(bits.element(k))));
          });
        });
        base.element(instanceIndex).assign(n);
      })().compute(runs);
      const scan=Fn(()=>{
        const n=uint(0).toVar();
        Loop(runs,({i})=>{
          const total=base.element(i).toVar();
          base.element(i).assign(n);
          n.addAssign(total);
        });
        atomicStore(draw.element(1),n);
      })().compute(1);
      const emit=Fn(()=>{
        const mask=atomicLoad(bits.element(word)).toVar();
        If(mask.bitAnd(flag).notEqual(uint(0)),()=>{
          const lower=mask.bitAnd(flag.sub(uint(1)));
          visible.element(base.element(word.shiftRight(uint(shift))).add(offset.element(word)).add(pop(lower))).assign(instanceIndex);
        });
      })().compute(count);
      queue.push(reset,mark,local,scan,emit);
      return visible.element(instanceIndex);
    }
    const reset=Fn(()=>{atomicStore(draw.element(1),uint(0));})().compute(1);
    const selectRoots=Fn(()=>{
      If(keepRoot(),()=>{
        const slot=atomicAdd(draw.element(1),uint(1)).toVar();
        visible.element(slot).assign(instanceIndex);
      });
    })().compute(count);
    queue.push(reset,selectRoots);
    return visible.element(instanceIndex);
  };
}

// Reject cells outside the growing disc before dispatch. A cell can jitter
// up to half its diagonal, and the coarse grids can be half a cell out of
// phase with the main one. Round out, including at the inner edge.
export function meadowCells(n:number,step:number,outer:number,inner=0){
  const points:number[]=[];
  for(let y=-n/2;y<n/2;y++)for(let x=-n/2;x<n/2;x++){
    const d=Math.hypot(x+.5,y+.5)*step;
    if(d<=outer+Math.SQRT2*step&&d>=inner-Math.SQRT2*step)points.push(x,y);
  }
  return new Float32Array(points);
}

// Give each plant the same address whichever side of zero the eye is on.
// A signed, floating seed is unsafe here: converting a negative value to
// unsigned can collapse a hillside of different plants to a single one.
export function plantingGrid(pitch:number){
  const cols=Math.round(CIRC/pitch);
  return {cols,step:CIRC/cols,zeroRow:Math.ceil((HW+64)/pitch)};
}

export function meadowPoint(camera:any,offset:any,pitch:number){
  const {cols,step,zeroRow}=plantingGrid(pitch);
  const size=vec2(step,pitch);
  const cell=camera.div(size).round().add(offset);
  const x=cell.x.sub(cell.x.add(.5).div(cols).floor().mul(cols));
  // Pack first, then hash as unsigned integers. At the closest spacing
  // all three samples for every plant fit comfortably within 32 bits.
  const index=cell.y.add(zeroRow).toUint().mul(uint(cols)).add(x.toUint()).mul(uint(3));
  const r1=hash(index),r2=hash(index.add(uint(1))),r3=hash(index.add(uint(2)));
  const jitter=vec2(r1,r2);
  const gs=vec2(x,cell.y).add(jitter).mul(size);
  return {r1,r2,r3,gs,turn:hash(index.add(uint(74638113)))};
}

export function relativeTo(p:any,eye:any){
  const ds=p.x.sub(eye.x);
  return vec2(ds.sub(ds.div(CIRC).round().mul(CIRC)),p.y.sub(eye.y));
}

// A grass root is on a triangle, not on the continuous height function
// that displaced its three vertices. Sample only the vertices under the
// growing disc. The patch follows the cell, not the moving eye.
// Cover the reed fringe too (51 m + jitter + two grid intervals).
export const bedWidth=72;
// The outer band must retire before the finest cut starts folding.
// Leave room for jitter, both ends of a triangle and the survey step.
export const outerStand={grid:102,pitch:1.55,reach:77,inner:31};
export const seedBedWidth=110;

// The coarse bed is a single draw. Double the root pitch each time the
// terrain can drop another set of vertices. Retire the stand BEFORE the
// matching cut starts to fold (150 * 1.71 * .71 = 182 m on flat land).
// Use discs, not annuli: flying above a stand must not open a hole below.
export const pastureBeds=[-1,0,1,2,3].map(i=>({
  step:nearSpacing*2**(i+1),start:i===-1?13:i===0?52:113*2**(i-1),end:i===-1?81:180*2**i,
}));
export const pastureReach=pastureBeds.at(-1)!.end;
export const pastureSnap=12.5;
export function pastureCells(){
  const cells:number[]=[];
  for(const {step,start,end} of pastureBeds){
    const margin=(2*step+pastureSnap)*Math.SQRT1_2+1;
    const n=Math.ceil((end+margin)/step);
    for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
      if(Math.hypot(i,j)*step<=end+margin)cells.push(i,j,step,start);
    }
  }
  return new Float32Array(cells);
}

export function pasturePoint(camera:any,site:any){
  const pitch=site.z;
  const centre=camera.div(pastureSnap).round().mul(pastureSnap);
  const cell=centre.div(pitch).round().add(site.xy);
  const cols=float(CIRC).div(pitch);
  const x=cell.x.sub(cell.x.div(cols).floor().mul(cols));
  const id=cell.y.add(2048).toUint().mul(uint(8192)).add(x.toUint())
    .add(pitch.mul(64).toUint().mul(uint(524287)));
  const r1=hash(id),r2=hash(id.add(uint(53457041))),r3=hash(id.add(uint(93551031)));
  const point=vec2(x,cell.y).add(vec2(r1,r2).sub(.5).mul(.96)).mul(pitch);
  const gs=vec2(point.x.sub(point.x.div(CIRC).floor().mul(CIRC)),point.y);
  return {gs,r1,r2,r3,turn:hash(id.add(uint(112078521)))};
}

// One low wind-combed ridge per group of plants. Adjacent crests
// share a saddle instead of leaving the gaps between isolated spikes
// empty. Curl the row across the slope; both ends taper back to soil.
export const crestPairs=6;
export function hummockGeometry(){
  const pos:number[]=[],fold:number[]=[],idx:number[]=[];
  const rng=mulberry(3851);
  for(let clump=0;clump<6;clump++){
    const a=clump*2.4,r=.36*Math.sqrt((clump+.3)/6);
    const x=r*Math.cos(a),z=r*Math.sin(a);
    const size=.83+.36*rng(),angle=clump*2.14+rng();
    const u=Math.cos(angle),v=Math.sin(angle),half=.145+.062*rng();
    const age=rng(),curl=.04+.07*rng();
    for(let j=0;j<crestPairs;j++){
      const k=pos.length/3;
      const t=2*j/(crestPairs-1)-1;
      const along=half*(t+.16*(rng()-.5)),bow=curl*(1-t*t);
      const rx=x+along*u-bow*v,rz=z+along*v+bow*u;
      const peak=(!j||j===crestPairs-1)?.24:(j+clump)%2?.99+.23*rng():.69+.22*rng();
      // A whole shoulder of low leaves runs out under the heads,
      // with an exposed windward slope visible from above.
      const h=size*peak,lean=(.147+.062*age)*Math.sqrt(h);
      pos.push(rx,0,rz,rx+lean*(.23-v),h,rz+lean*u);
      fold.push(0,t,age,half,1,t,age,half);
      if(j)idx.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  const geo=new InstancedBufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('blade',new Float32BufferAttribute(fold,4));
  geo.setIndex(idx);
  return geo;
}

// Barycentric height and tangent of the triangle carrying this stand.
export function ridgeRoot(p:any,height:(v:any)=>any,step:any){
  const grid=p.div(step),cell=grid.floor(),f=grid.sub(cell);
  const flip=f.x.add(f.y).greaterThan(1);
  const a=height(cell.add(select(flip,1,0)).mul(step));
  const b=height(cell.add(vec2(1,0)).mul(step));
  const c=height(cell.add(vec2(0,1)).mul(step));
  const rise=select(flip,vec2(a.sub(c),a.sub(b)),vec2(b.sub(a),c.sub(a)));
  const h=a.add(dot(rise,vec2(f).sub(select(flip,1,0))));
  return vec3(h,rise.div(step));
}
export function meadowBed(centre:any,surface:(p:any)=>any){
  // One buffer, two dispatch sizes. Short vegetation uses its middle;
  // the tall stand surveys the whole square INSTEAD of refitting the
  // central 5,184 vertices twice. The lookup stride never changes.
  const width=seedBedWidth;
  const heights=instancedArray(width*width,'float');
  const origin=centre.div(nearSpacing).floor().sub(width/2);
  const scan=(span:number)=>Fn(()=>{
    const k=vec2(instanceIndex.mod(uint(span)),instanceIndex.div(uint(span))).add((width-span)/2);
    const v=origin.add(k).mul(nearSpacing);
    const x=v.x.sub(v.x.div(CIRC).floor().mul(CIRC));
    const slot=span===width?instanceIndex:k.y.mul(width).add(k.x).toUint();
    heights.element(slot).assign(surface(vec2(x,v.y)));
  })().compute(span*span);
  function at(p:any){
    const pos=relativeTo(p,centre).add(centre).div(nearSpacing).sub(origin);
    const u=pos.floor(),f=pos.sub(u),flip=f.x.add(f.y).greaterThan(1);
    const i=u.y.mul(width).add(u.x).toUint();
    const a=heights.element(i.add(select(flip,uint(width+1),uint(0))));
    const b=heights.element(i.add(uint(1))),c=heights.element(i.add(uint(width)));
    const du=select(flip,float(1).sub(f.y),f.x),dv=select(flip,float(1).sub(f.x),f.y);
    const h=a.add(b.sub(a).mul(du)).add(c.sub(a).mul(dv));
    const slope=select(flip,vec2(a.sub(c),a.sub(b)),vec2(b.sub(a),c.sub(a))).div(nearSpacing);
    return vec3(h,slope);
  }
  return {survey:scan(bedWidth),wide:scan(width),at};
}

// Hash receiving ground into 2 m squares. A bit names an exact stamp,
// never a pre-painted footprint. The strip circumference is a multiple
// of the repeating 16 m window; seams and negative rows wrap identically.
export function printBuckets(marks:readonly {x:number;y:number;w:number}[],time:number,out:number[]){
  out.fill(0);
  marks.forEach(({x,y,w},i)=>{
    if(time-w>80||time<w)return;
    for(let z=Math.floor((y-.22)/2);z<=Math.floor((y+.22)/2);z++)
      for(let s=Math.floor((x-.22)/2);s<=Math.floor((x+.22)/2);s++)
        out[(s&7)+8*(z&7)]|=1<<i;
  });
}

// A footstep already stamped into the soil also flattens nearby shoots.
// Store its direction and effective time once per tuft. The same grass
// springs back continuously, even when the eye has stopped moving.
export function lastStep(p:any,eye:any,onSoil:any,prints:any,count:number,now:any){
  const step=vec2(0,-1000).toVar(),v=relativeTo(p,eye);
  If(onSoil.and(dot(v,v).lessThan(64)),()=>{
    Loop(count,({i})=>{
      const mark=prints.element(i);
      If(mark.w.greaterThan(now.sub(2.8)).and(mark.w.lessThanEqual(now)),()=>{
        const d=relativeTo(p,mark.xy);
        const t=mark.w.sub(dot(d,d).mul(22));
        If(t.greaterThan(step.y),()=>{step.assign(vec2(mark.z,t));});
      });
    });
  });
  return step;
}

// Mix upright young shoots, arching old leaves and a dry tip or two.
// Store the blade cross-section as well as height so even the simplest
// distant strand can turn from light to dark along its length.
export function tuftGeometry(blades:number,segments:number,breadth:number,colony=false,basal=false){
  const pos:number[]=[],fold:number[]=[],idx:number[]=[];
  const rng=mulberry(416+blades);
  for(let b=0;b<blades;b++){
    const i=pos.length/3,a=b*2.4+.73*rng(),age=rng();
    // At the outer cut one cell represents a patch. Plant the nine
    // strips across its area rather than radiating from one black hub.
    // Root azimuth is independent from the direction the stem leans.
    const angle=b*2.4+1.26;
    const reach=colony?.46*Math.sqrt((b+.5)/blades):0;
    const dx=reach*Math.cos(angle),dz=reach*Math.sin(angle);
    const root=colony?.012+.052*age*rng():.015+.086*rng();
    const lean=basal?.088+.126*age:colony?.042+.186*age:.048+.285*age;
    const tall=1-.26*age+.24*(rng()-.5),w=breadth*(.6+.57*rng());
    const twist=1.7*(rng()-.5);
    // One bent culm per close tuft. Lower joints have a fine stem;
    // the narrow head stands above the blades in mature stands.
    if(!basal&&segments>1&&b===blades-1){
      const heading=a+.87;
      const joint=(u:number,w:number,part:number)=>{
        const r=.042+u*(.052+.115*u*u);
        for(const side of [-1,1]){
          pos.push(Math.cos(a)*r-Math.sin(heading)*w*side,u,Math.sin(a)*r+Math.cos(heading)*w*side);
          fold.push(Math.min(1,u),side*.61,part,w*2);
        }
        if(u){
          const k=pos.length/3;
          idx.push(k-4,k-3,k-2,k-3,k-1,k-2);
        }
      };
      joint(0,.004,1.2);joint(.79,.003,1.2);joint(.91,.008,1.5);joint(1.064,.0004,1.5);
      continue;
    }
    function at(u:number,side:number){
      const r=root+lean*u*(.47+.67*u);
      const x=dx+Math.cos(a)*r,z=dz+Math.sin(a)*r,t=a+twist*(.32+u);
      const width=w*side*(1-.67*u);
      pos.push(x-Math.sin(t)*width,tall*u*(1-(basal?.72:.34)*age*u*u),z+Math.cos(t)*width);
      fold.push(u,side,age,w*(1-.67*u));
    }
    for(let j=0;j<segments;j++){
      at(j/segments,-.5);at(j/segments,.5);
      const k=i+j*2;
      idx.push(k,k+1,k+2);
      if(j+1<segments)idx.push(k+1,k+3,k+2);
    }
    at(1,0);
  }
  const g=new InstancedBufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('blade',new Float32BufferAttribute(fold,4));
  g.setIndex(idx);
  return g;
}
