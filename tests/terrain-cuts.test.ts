import {it, expect} from 'vitest';
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {Frustum, Vector3} from 'three/webgpu';
import {CIRC, HW, DX, NX, NZ, stripToWorld} from '../src/ring/const.ts';
import {parseWorld} from '../src/ring/field.ts';
import {terrainCuts, cutReach, nearSpacing, GRID, MAX_TILES} from '../src/render/terrain-cuts.ts';
import {meadowCells} from '../src/render/meadow-cells.ts';

const world=parseWorld(inflateSync(readFileSync('src/assets/world.bin')));
const select=terrainCuts(world);
const full=new Frustum();
for(const plane of full.planes)plane.constant=1e5;

it('preserves one complete cover including overhead, both rims and every wet cell',()=>{
  const step=nearSpacing*GRID;
  for(const [s,h,z,fov] of [[1,60,-HW+1,64],[14700,355,710,24],[22410,1230,610,24]]){
    const leaves=select(new Vector3(...stripToWorld(s,h,z)),full,fov);
    expect(leaves.length).toBeLessThanOrEqual(MAX_TILES);
    const seen=new Uint8Array(CIRC*HW*2/(step*step));
    let lost=0,miss=0,under=Infinity;
    for(const q of leaves){
      const end=q.s+q.size,far=q.z+q.size;
      for(let t=q.s;t<end;t+=step)for(let y=q.z;y<far;y+=step)seen[(y+HW)/step*CIRC/step+t/step]++;
      if(q.s<=s&&s<end&&q.z<=z&&z<far)under=q.size;
      for(let j=Math.max(0,Math.ceil((q.z+HW)/DX-.5));j<NZ&&(j+.5)*DX<far+HW;j++){
        for(let i=Math.max(0,Math.ceil(q.s/DX-.5));i<NX&&(i+.5)*DX<end;i++){
          const k=j*NX+i;
          if(!world.wet[k])continue;
          if(!q.water){lost++;continue;}
          if((i+j)%43===0&&!q.water.containsPoint(new Vector3(...stripToWorld((i+.5)*DX,world.water[k],(j+.5)*DX-HW))))miss++;
        }
      }
    }
    expect(seen.every(n=>n===1)).toBe(true);
    expect(lost+miss).toBe(0);
    if(h<100)expect(under).toBe(step);
  }
});
it('refines relief and shores before flat country and returns to the identical cut',()=>{
  const flat=cutReach(300,0,false,1);
  expect(cutReach(300,0,true,1)).toBeGreaterThan(flat);
  expect(cutReach(300,19,false,1)).toBeGreaterThan(flat);
  const at=(s:number,fov:number)=>select(new Vector3(...stripToWorld(s,355,680)),full,fov)
    .map(q=>[q.s,q.z,q.size,q.morph]);
  const first=at(14421,66);
  expect(at(14421,18).length).toBeGreaterThan(first.length);
  at(1,50);at(11125,48);
  expect(at(14421,66)).toEqual(first);
});
it('excludes only meadow cells wholly outside the sampled annulus after jitter',()=>{
  const step=.42,n=128,outer=24,inner=11;
  const cells=meadowCells(n,step,outer,inner), kept=new Set<number>();
  for(let i=0;i<cells.length;i+=2)kept.add(cells[i]+cells[i+1]*n);
  expect(kept.size).toBeLessThan(n*n*.7);
  let missing=0;
  for(let y=-n/2;y<n/2;y++)for(let x=-n/2;x<n/2;x++){
    const a=Math.abs(x+.5),b=Math.abs(y+.5);
    if(Math.hypot(Math.max(a-1,0),Math.max(b-1,0))*step<=outer&&Math.hypot(a+1,b+1)*step>=inner&&!kept.has(x+y*n))missing++;
  }
  expect(missing).toBe(0);
});
