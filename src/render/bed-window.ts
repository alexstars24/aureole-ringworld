import {NX,NZ} from '../ring/const.ts';
import type {WorldData} from '../ring/field.ts';

// Bilinear depth cannot exceed all four corners. A scatter cell
// straddles texel centres, so the conservative test spans 3 by 3.
export function wetCell(world:Pick<WorldData,'height'|'water'>,x:number,y:number){
  const row=y+NZ/2;
  for(let j=Math.max(0,row-1);j<=Math.min(NZ-1,row+1);j++){
    for(let i=x-1;i<=x+1;i++){
      const k=j*NX+((i%NX)+NX)%NX;
      if(world.water[k]>world.height[k])return true;
    }
  }
  return false;
}

// Static contacts are expensive (folded triangle + masonry), not the
// handful of floats sent to the GPU. Cache the fitted cell, even if empty.
// Consecutive world cells own distinct slots in a fixed square. A camera
// step therefore only refits the entering strip. Keep row order stable.
export function bedWindow(radius:number,capacity:number,
  fit:(x:number,y:number,out:Float32Array)=>number){
  const side=radius*2+1;
  const slots=Array.from({length:side*side},()=>({
    x:NaN,y:NaN,size:0,values:new Float32Array(capacity)
  }));
  const mod=(k:number)=>(k%side+side)%side;
  return (cx:number,cy:number,out:{[i:number]:number})=>{
    let n=0;
    for(let y=cy-radius;y<=cy+radius;y++)for(let x=cx-radius;x<=cx+radius;x++){
      const cell=slots[mod(y)*side+mod(x)];
      if(cell.x!==x||cell.y!==y){
        cell.size=fit(x,y,cell.values);
        cell.x=x;cell.y=y;
      }
      for(let i=0;i<cell.size;i++)out[n++]=cell.values[i];
    }
    return n;
  };
}
