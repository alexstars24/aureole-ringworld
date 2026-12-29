// The land, its water and all three sun maps use one continuous cover of
// the strip. Survey once; a camera move only walks the cached branches.
import * as T from 'three/webgpu';
import {CIRC, HW, R, DX, NX, NZ} from '../ring/const.ts';
import type {WorldData} from '../ring/field.ts';
import {patchBounds} from '../ring/tile-bounds.ts';

export const GRID=24;
const ROOT=2*HW, LEVELS=6, BLOCK=30, COLS=CIRC/BLOCK, ROWS=2*HW/BLOCK;
export const nearSpacing=ROOT/(1<<LEVELS)/GRID;
export const MAX_TILES=3072;
export const BED_DEPTH=.36,BANK_RELIEF=.284;
export type Patch={
  s:number;z:number;size:number;land:PatchBound;water:PatchBound|null;
  relief:number;coast:boolean;deep:boolean;sediment:boolean;children?:Patch[];d:number;morph:number;
  index:number;allow:number;
  west:number;east:number;south:number;north:number
};

// Keep the sphere for LOD. A sphere around a wide shallow shelf can
// intersect the camera even when the entire water plane is far below.
// Bound the curved strip in its own tangent frame. Convexity also covers
// the folded edges and every triangle between the extreme samples.
export class PatchBound extends T.Sphere {
  readonly boxCentre:T.Vector3;
  readonly along:number;
  readonly rise:number;
  readonly across:number;
  readonly sin:number;
  readonly cos:number;
  constructor(s:number,z:number,size:number,lo:number,hi:number){
    const b=patchBounds(s,z,size,lo,hi);
    super(new T.Vector3(...b.centre),b.radius);
    const a=(s+.5*size)/R;
    this.sin=Math.sin(a);this.cos=Math.cos(a);
    const half=size/(2*R),sag=(R-hi)*(1-Math.cos(half));
    this.along=(R-lo)*Math.sin(half)+1;
    this.rise=(hi-lo+sag)*.5+1;
    this.across=size*.5+1;
    this.boxCentre=this.center.clone();
    this.boxCentre.x-=this.sin*sag*.5;
    this.boxCentre.y+=this.cos*sag*.5;
  }
  visible(view:T.Frustum){
    // Neither volume contains the other near the corners.
    if(!view.intersectsSphere(this))return false;
    const {sin,cos,along,rise,across,boxCentre}=this;
    for(const plane of view.planes){
      const distance=plane.distanceToPoint(boxCentre);
      if(distance>=0)continue;
      const {x,y,z}=plane.normal;
      const radius=along*Math.abs(cos*x+sin*y)+rise*Math.abs(sin*x-cos*y)+across*Math.abs(z);
      if(distance < -radius)return false;
    }
    return true;
  }
  lowerBound(eye:T.Vector3){
    const x=eye.x-this.boxCentre.x,y=eye.y-this.boxCentre.y;
    const u=Math.max(0,Math.abs(this.cos*x+this.sin*y)-this.along);
    const h=Math.max(0,Math.abs(this.sin*x-this.cos*y)-this.rise);
    const v=Math.max(0,Math.abs(eye.z-this.boxCentre.z)-this.across);
    return Math.max(this.distanceToPoint(eye),Math.sqrt(u*u+h*h+v*v));
  }
}

// A 30 m sample is large enough to see either side of a crest. Use local
// relief, not the total altitude change of an entire mountain range.
// A shoreline needs finer cuts even where it is nearly flat.
export function gradedRelief(rise:number,bend:number){
  const broken=T.MathUtils.smoothstep(bend,.45,3.2);
  return Math.min(18,rise)*(.48+broken*.52)+broken*4;
}

export function cutReach(size:number,rise:number,coast:boolean,zoom:number){
  const relief=Math.min(22/18,rise/18);
  const reliefGain=size<=75?.22:size<=150?.79:size<=300?1.36:2.27;
  const factor=(size<=75?1.53:1.71)+Math.max(reliefGain*Math.sqrt(relief),coast?Math.min(reliefGain,.85):0);
  return size*factor*(1+(zoom-1)*(size<=75?.32:1));
}

export function terrainCuts(world:Pick<WorldData,'height'|'water'>){
  const layer=(initial:number)=>new Float32Array(COLS*ROWS).fill(initial);
  const bend=layer(0);
  const bottom=layer(Infinity),top=layer(-Infinity),low=layer(Infinity),high=layer(-Infinity);
  // Retain both draws in a small band around the split. The actual
  // fragments compare the folded, interpolated depth against BED_DEPTH.
  // BANK_RELIEF bounds the shore displacement before the fade.
  // A patch just above the pass boundary still needs a land fallback.
  const flags=(depth:number)=>(depth>0?1:2)|(depth<=BED_DEPTH+BANK_RELIEF+.03?4:0)|(depth>=BED_DEPTH-.03?8:0);
  const wet=new Uint8Array(COLS*ROWS);
  for(let y=0;y<NZ;y++)for(let x=0;x<NX;x++){
    const b=Math.floor(y*DX/BLOCK)*COLS+Math.floor(x*DX/BLOCK),i=y*NX+x;
    const h=world.height[i],w=world.water[i];
    // Measure deviation from a straight grade, not just elevation
    // change. Flat tilted ground needs fewer cuts than a crest of
    // identical rise. Include both sides of the longitude seam.
    if(y&&y+1<NZ){
      const ds=world.height[x?i-1:i+NX-1]+world.height[x+1<NX?i+1:i+1-NX]-2*h;
      const dz=world.height[i-NX]+world.height[i+NX]-2*h;
      bend[b]=Math.max(bend[b],Math.abs(ds),Math.abs(dz));
    }
    low[b]=Math.min(low[b],h);high[b]=Math.max(high[b],h);
    bottom[b]=Math.min(bottom[b],w);top[b]=Math.max(top[b],w);
    wet[b]|=flags(w-h);
  }
  function patch(s:number,z:number,size:number):Patch{
    let lo=Infinity,hi=-Infinity,bed=Infinity,peak=-Infinity,relief=0,curvature=0,cover=0;
    // Include the neighbouring cells for filtering at the boundary, and
    // wrap the survey at the seam just like the real height texture.
    for(let row=Math.max(0,Math.floor((z+HW-DX)/BLOCK));row<=Math.min(ROWS-1,Math.floor((z+HW+size+DX)/BLOCK));row++){
      for(let col=Math.floor((s-DX)/BLOCK);col<=Math.floor((s+size+DX)/BLOCK);col++){
        const b=row*COLS+(col+COLS)%COLS;
        lo=Math.min(lo,low[b]);hi=Math.max(hi,high[b]);
        bed=Math.min(bed,bottom[b]);peak=Math.max(peak,top[b]);
        curvature=Math.max(curvature,bend[b]);
        cover|=wet[b];relief=Math.max(relief,high[b]-low[b]);
      }
    }
    // Keep only the texels the bilinear sampler can reach. A single
    // marsh cell in a neighbouring block used to submit acres of water.
    if((cover&3)===3&&size<=150){
      cover=0;bed=Infinity;peak=-Infinity;
      for(let y=Math.max(0,Math.floor((z+HW)/DX-.5));y<=Math.min(NZ-1,Math.ceil((z+HW+size)/DX-.5));y++){
        for(let x=Math.floor(s/DX-.5);x<=Math.ceil((s+size)/DX-.5);x++){
          const i=y*NX+(x+NX)%NX,w=world.water[i];
          const depth=w-world.height[i];
          cover|=flags(depth);
          bed=Math.min(bed,w);peak=Math.max(peak,w);
        }
      }
    }
    // Keep the original thresholds underfoot, on mixed shore
    // tiles and on the root strip. Spend the middle budget on broken
    // ridges and saddles instead of uniform ramps.
    if(size>=150&&size<=600&&(cover&3)===2){
      relief=gradedRelief(relief,curvature);
    }else relief=Math.min(relief,18);
    // Both vertex folds and the interpolated bed depth are convex
    // combinations. Skip the dry draw only if every contributing sample
    // (including the bilinear halo) is securely inside the bed pass.
    return {s,z,size,relief,coast:(cover&3)===3,deep:(cover&7)===1,sediment:!!(cover&8),land:new PatchBound(s,z,size,lo-3,hi+4),
      water:cover&1?new PatchBound(s,z,size,bed-.3,peak+.3):null,d:0,morph:0,
      index:(z+HW)/size*(CIRC/size)+s/size,allow:Infinity,
      west:0,east:0,south:0,north:0};
  }
  function divide(q:Patch){
    if(q.children)return q.children;
    const {s,z}=q,h=q.size/2;
    return q.children=[patch(s,z,h),patch(s+h,z,h),patch(s,z+h,h),patch(s+h,z+h,h)];
  }
  const roots=Array.from({length:CIRC/ROOT},(_,i)=>patch(i*ROOT,-HW,ROOT));
  const leaves:Patch[]=[];
  // Work breadth first so a patch knows how far its neighbours have
  // unfolded before admitting a finer row. 0 is closed, 1 is fully open.
  // Only the parents of the current level need a scratch grid.
  const rows=1<<(LEVELS-1),open=new Float32Array(rows*rows*roots.length);
  const even:Patch[]=[],odd:Patch[]=[];
  const fold=(v:number)=>1-T.MathUtils.smoothstep(v,0,1);

  function select(eye:T.Vector3,view:T.Frustum,fov:number){
    const zoom=Math.max(1,Math.min(1.86,Math.sqrt(Math.tan(31*Math.PI/180)/Math.tan(fov*Math.PI/360))));
    let count=roots.length,level=roots;
    leaves.length=0;
    for(let depth=0;level.length;depth++){
      const next=depth%2?odd:even;
      next.length=0;
      const height=1<<depth,width=height*roots.length;
      if(depth<LEVELS)open.fill(0,0,width*height);
      for(const q of level){
        const {land,water,size}=q;
        q.d=Math.max(0,eye.distanceTo(land.center)-land.radius);
        if(depth===LEVELS||q.allow<=0||count+3>MAX_TILES){leaves.push(q);continue;}
        // Blend the glass's extra resolving power outside the image.
        // A hard frustum cut also changes visible shadows when turning.
        let lens=1;
        if(zoom>1){
          let margin=0;
          for(const plane of view.planes){
            let reach=plane.distanceToPoint(land.center)+land.radius;
            if(water)reach=Math.max(reach,plane.distanceToPoint(water.center)+water.radius);
            margin=Math.min(margin,reach);
          }
          lens+=(zoom-1)*T.MathUtils.smoothstep(margin,-size,0);
        }
        const edge=cutReach(size,q.relief,q.coast,lens);
        if(q.d>=edge){leaves.push(q);continue;}
        open[q.index]=Math.min(q.allow,(edge-q.d)/(.29*edge));
        count+=3;
      }
      if(depth===LEVELS)break;
      for(const q of level){
        const i=q.index,k=open[i];
        if(!k)continue;
        const x=i%width,west=open[x?i-1:i+width-1],east=open[x+1<width?i+1:i-width+1];
        const south=i<width?k:open[i-width],north=i+width>=width*height?k:open[i+width];
        const children=divide(q),m=fold(k);
        for(let j=0;j<4;j++){
          const child=children[j],a=Math.min(k,j&1?east:west),b=Math.min(k,j&2?north:south);
          child.morph=m;
          child.west=j&1?m:fold(a);child.east=j&1?fold(a):m;
          child.south=j&2?m:fold(b);child.north=j&2?fold(b):m;
          // The next cut starts only once both outside edges have
          // reached full pitch. This also enforces the 2:1 limit.
          child.allow=(Math.min(a,b)-1)*3;
          next.push(child);
        }
      }
      level=next;
    }
    return leaves.sort((a,b)=>a.d-b.d);
  }
  return select;
}

// Identical topology in the eye, the two shadow populations and the
// water. One interleaved upload per pass. No hidden vertical skirts.
export function tileBatch(extra=0){
  const v=GRID+1,g=new T.InstancedBufferGeometry();
  const pos:number[]=[],index:number[]=[];
  for(let y=0;y<=GRID;y++)for(let x=0;x<=GRID;x++){
    pos.push(x,y,0);
    if(x<GRID&&y<GRID){
      const a=y*v+x;
      index.push(a,a+v,a+1,a+1,a+v,a+v+1);
    }
  }
  const stream=new T.InstancedInterleavedBuffer(new Float32Array(8*(MAX_TILES+extra)),8).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('tile',new T.InterleavedBufferAttribute(stream,4,0));
  g.setAttribute('folds',new T.InterleavedBufferAttribute(stream,4,4));
  g.setIndex(index);g.instanceCount=0;
  let count=0,dirty=false;
  // Negative span selects the underground copy of the same folded grid.
  function write(q:Patch,below:boolean){
    const i=8*count++,a=stream.array;
    // Compare the bytes that reach the GPU, not double precision
    // morph weights. An unchanged light column needs no buffer write.
    if(!dirty&&a[i]===q.s&&a[i+1]===q.z&&a[i+2]===(below?-q.size:q.size)&&
      a[i+3]===Math.fround(q.morph)&&a[i+4]===Math.fround(q.west)&&a[i+5]===Math.fround(q.east)&&
      a[i+6]===Math.fround(q.south)&&a[i+7]===Math.fround(q.north))return;
    dirty=true;
    a[i]=q.s;a[i+1]=q.z;a[i+2]=below?-q.size:q.size;a[i+3]=q.morph;
    a[i+4]=q.west;a[i+5]=q.east;a[i+6]=q.south;a[i+7]=q.north;
  }
  // A fixed rectangular water course above a second surface. Negative
  // morph stores its width and the four edge weights become the section.
  function channel(s:number,z:number,run:number,width:number,start:number,crest:number,end:number,bed:number){
    dirty=true;
    stream.array.set([s,z,run,-width,start,crest,end,bed],8*count++);
  }
  function submit(){
    g.instanceCount=count;
    if(dirty&&count){
      // A culled batch can shrink and grow again before its pending
      // upload is consumed. Keep the largest still-dirty prefix.
      const pending=stream.updateRanges[0];
      if(pending)pending.count=Math.max(pending.count,count*8);
      else stream.addUpdateRange(0,count*8);
      stream.needsUpdate=true;
    }
    count=0;dirty=false;
  }
  return {geometry:g,add:(q:Patch)=>write(q,false),subsurface:(q:Patch)=>write(q,true),channel,submit};
}
