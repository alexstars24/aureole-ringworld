import { atomicAdd, atomicStore, storage, vec4, uniformArray, Fn, If, Loop, dot, float, hash, instanceIndex, instancedArray, select, uint, vec2, vec3 } from 'three/tsl';
import { nearSpacing } from './terrain-cuts.ts';
import { type ComputeNode, type Vector4, IndirectStorageBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute } from 'three/webgpu';
import { mulberry } from '../ring/noise.ts';
import { CIRC, HW } from '../ring/const.ts';

export function plantCulling(grassPlanes:Vector4[]){
  const planes=uniformArray<'vec4'>(grassPlanes,'vec4');
  // Both the bank and the meadow submit only live plants. Keep the cell
  // index: wind, footprints and colour must never depend on draw order.
  return function compact(geo:InstancedBufferGeometry,count:number,queue:ComputeNode[],
      site:()=>{root:any;radius:any;alive:any}){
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
export const outerStand={grid:grassGrid(77,1.55),pitch:1.55,reach:77,inner:24};
export const seedBedWidth=110;

// Distance changes the number of resolved shoots, never the scale of
// the plant. Full discs also work directly below an ascending camera.
// Stagger each smooth window by a stable fraction of its width per site.
export const grassCuts=[
  {pitch:.3, inner:0, full:0, retire:12, reach:20, blades:11, segments:2, breadth:.035},
  {pitch:.625, inner:9, full:17, retire:29, reach:45, blades:7, segments:1, breadth:.074},
  {...outerStand, full:37, retire:48, blades:9, segments:1, breadth:.104},
] as const;
export const stagger=.34;
export function grassGrid(reach:number,pitch:number){
  // Include the snapped centre and a full jittered site.
  return 2*Math.ceil((reach+.3)/pitch+1);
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
export function tuftGeometry(blades:number,segments:number,breadth:number,colony=false,pitch=1){
  const pos:number[]=[],fold:number[]=[],crop:number[]=[],idx:number[]=[];
  const rng=mulberry(416+blades);
  for(let b=0;b<blades;b++){
    const i=pos.length/3,a=b*2.4+.73*rng(),age=rng();
    // At the outer cut one cell represents a patch. Plant the nine
    // strips across its area rather than radiating from one black hub.
    // Root azimuth is independent from the direction the stem leans.
    const angle=b*2.4+1.26;
    // Crops stand across the whole cell, not in a bouquet at its
    // centre. Keep the centreline separate from the half-width so a
    // retiring blade does not slide sideways or collapse to its root.
    const radius=.54*pitch*Math.sqrt((b+.5)/blades);
    const stalk=(r:number,heading:number,width:number)=>{
      crop.push(radius*Math.cos(angle)+r*Math.cos(a),radius*Math.sin(angle)+r*Math.sin(a),
        -Math.sin(heading)*width,Math.cos(heading)*width);
    };
    const reach=colony?.46*Math.sqrt((b+.5)/blades):0;
    const dx=reach*Math.cos(angle),dz=reach*Math.sin(angle);
    const root=colony?.012+.052*age*rng():.015+.086*rng();
    // Broad, arching basal blades share the stem's root, wind, fade
    // and footprint instead of forming a second camera-centred disc.
    const basal=!colony&&b%3===0&&b!==blades-1;
    const lean=basal?.092+.093*age:colony?.042+.143*age:.038+.183*age;
    const tall=(1-.26*age+.24*(rng()-.5))*(basal?.72:1),w=breadth*(.6+.57*rng())*(basal?1.46:1);
    const twist=1.7*(rng()-.5);
    // One bent culm per close tuft. Lower joints have a fine stem;
    // the narrow head stands above the blades in mature stands.
    if(!basal&&segments>1&&b===blades-1){
      const heading=a+.87;
      const joint=(u:number,w:number,part:number)=>{
        const r=.042+u*(.052+.115*u*u);
        for(const side of [-1,1]){
          pos.push(Math.cos(a)*r-Math.sin(heading)*w*side,u,Math.sin(a)*r+Math.cos(heading)*w*side);
          stalk(r,heading,w*side);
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
      pos.push(x-Math.sin(t)*width,tall*u*(1-(basal?.48:.34)*age*u*u),z+Math.cos(t)*width);
      stalk(r,t,width);
      fold.push(u,side,age,w*(1-.67*u));
    }
    // The low leaf sits inside the canopy; reserve the bend for the silhouette.
    const joints=basal||age<.42?1:segments;
    for(let j=0;j<joints;j++){
      at(j/joints,-.5);at(j/joints,.5);
      const k=i+j*2;
      idx.push(k,k+1,k+2);
      if(j+1<joints)idx.push(k+1,k+3,k+2);
    }
    at(1,0);
  }
  const g=new InstancedBufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('stalk',new Float32BufferAttribute(crop,4));
  g.setAttribute('blade',new Float32BufferAttribute(fold,4));
  g.setIndex(idx);
  return g;
}
