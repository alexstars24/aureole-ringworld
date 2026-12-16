// The land, its water and all three sun maps use one continuous cover of
// the strip. Survey once; a camera move only walks the cached branches.
import * as T from 'three/webgpu';
import {CIRC, HW, DX, NX, NZ} from '../ring/const.ts';
import type {WorldData} from '../ring/field.ts';
import {patchBounds} from '../ring/tile-bounds.ts';

export const GRID=24;
const ROOT=2*HW, LEVELS=6, BLOCK=30, COLS=CIRC/BLOCK, ROWS=2*HW/BLOCK;
export const nearSpacing=ROOT/(1<<LEVELS)/GRID;
export const MAX_TILES=3072;
type Patch={
  s:number;z:number;size:number;land:T.Sphere;water:T.Sphere|null;
  relief:number;coast:boolean;children?:Patch[];d:number;morph:number
};

function sphere(s:number,z:number,size:number,lo:number,hi:number){
  const b=patchBounds(s,z,size,lo,hi);
  return new T.Sphere(new T.Vector3(...b.centre),b.radius);
}

// A 30 m sample is large enough to see either side of a crest. Use local
// relief, not the total altitude change of an entire mountain range.
// A shoreline needs finer cuts even where it is nearly flat.
export function cutReach(size:number,rise:number,coast:boolean,zoom:number){
  const relief=Math.min(1,rise/18);
  const reliefGain=size<=75?.22:size<=150?.79:size<=300?1.36:2.27;
  const factor=(size<=75?1.53:1.71)+Math.max(reliefGain*Math.sqrt(relief),coast?Math.min(reliefGain,.85):0);
  return size*factor*(1+(zoom-1)*(size<=75?.32:1));
}

export function terrainCuts(world:Pick<WorldData,'height'|'water'>){
  const layer=(initial:number)=>new Float32Array(COLS*ROWS).fill(initial);
  const bottom=layer(Infinity),top=layer(-Infinity),low=layer(Infinity),high=layer(-Infinity);
  const wet=new Uint8Array(COLS*ROWS);
  for(let y=0;y<NZ;y++)for(let x=0;x<NX;x++){
    const b=Math.floor(y*DX/BLOCK)*COLS+Math.floor(x*DX/BLOCK),i=y*NX+x;
    const h=world.height[i],w=world.water[i];
    low[b]=Math.min(low[b],h);high[b]=Math.max(high[b],h);
    bottom[b]=Math.min(bottom[b],w);top[b]=Math.max(top[b],w);
    wet[b]|=w>h-1.5?1:2;
  }
  function patch(s:number,z:number,size:number):Patch{
    let lo=Infinity,hi=-Infinity,bed=Infinity,peak=-Infinity,relief=0,cover=0;
    // Include the neighbouring cells for filtering at the boundary, and
    // wrap the survey at the seam just like the real height texture.
    for(let row=Math.max(0,Math.floor((z+HW-DX)/BLOCK));row<=Math.min(ROWS-1,Math.floor((z+HW+size+DX)/BLOCK));row++){
      for(let col=Math.floor((s-DX)/BLOCK);col<=Math.floor((s+size+DX)/BLOCK);col++){
        const b=row*COLS+(col+COLS)%COLS;
        lo=Math.min(lo,low[b]);hi=Math.max(hi,high[b]);
        bed=Math.min(bed,bottom[b]);peak=Math.max(peak,top[b]);
        cover|=wet[b];relief=Math.max(relief,high[b]-low[b]);
      }
    }
    // Keep only the texels the bilinear sampler can reach. A single
    // marsh cell in a neighbouring block used to submit acres of water.
    if(cover===3&&size<=150){
      cover=0;bed=Infinity;peak=-Infinity;
      for(let y=Math.max(0,Math.floor((z+HW)/DX-.5));y<=Math.min(NZ-1,Math.ceil((z+HW+size)/DX-.5));y++){
        for(let x=Math.floor(s/DX-.5);x<=Math.ceil((s+size)/DX-.5);x++){
          const i=y*NX+(x+NX)%NX,w=world.water[i];
          cover|=w>world.height[i]-1.5?1:2;
          bed=Math.min(bed,w);peak=Math.max(peak,w);
        }
      }
    }
    return {s,z,size,relief,coast:cover===3,land:sphere(s,z,size,lo-7-size*.04,hi+4),
      water:cover&1?sphere(s,z,size,bed-.3,peak+.3):null,d:0,morph:0};
  }
  const roots=Array.from({length:CIRC/ROOT},(_,i)=>patch(i*ROOT,-HW,ROOT));
  const leaves:Patch[]=[];
  function select(eye:T.Vector3,view:T.Frustum,fov:number){
    leaves.length=0;
    const zoom=Math.max(1,Math.min(1.86,Math.sqrt(.601/Math.tan(fov*Math.PI/360))));
    let count=roots.length;
    function visit(q:Patch,morph:number){
      const {s,z,size,land,water}=q;
      q.d=Math.max(0,eye.distanceTo(land.center)-land.radius);
      if(size>nearSpacing*GRID&&count+3<=MAX_TILES&&morph===0){
        const visible=view.intersectsSphere(land)||water&&view.intersectsSphere(water);
        // Turning must not change the terrain in the light beam. Only
        // looking through the glass needs extra refinement in front.
        const edge=cutReach(size,q.relief,q.coast,visible?zoom:1);
        if(q.d<edge){
          // Introduce all four children on the parent's triangles, then
          // unfold their additional rows. Never drop a far side for space.
          count+=3;
          const h=size/2;
          const next=q.children??=[patch(s,z,h),patch(s+h,z,h),patch(s,z+h,h),patch(s+h,z+h,h)];
          const weight=T.MathUtils.smoothstep(q.d,edge*.71,edge);
          for(const child of next)visit(child,weight);
          return;
        }
      }
      q.morph=morph;leaves.push(q);
    }
    for(const root of roots)visit(root,0);
    return leaves.sort((a,b)=>a.d-b.d);
  }
  return select;
}
