import {expect,it} from 'vitest';
import {drainage} from '../tools/bake/cedar.ts';
import {horizonMap} from '../tools/bake/horizon.ts';

it('routes every saddle and closed hollow to an earlier downstream node',()=>{
  const bed=Float32Array.from([0,4,5,4,0,2,3,8,3,2,3,6,1,5,3,4,7,1,7,4]);
  const sea=Uint8Array.from(bed,h=>Number(h===0));
  const {parent,order,area}=drainage(bed,sea,5);
  const visited=new Set<number>();
  for(const i of order){
    if(!sea[i]){
      expect(visited.has(parent[i])).toBe(true);
      expect(Math.abs(i%5-parent[i]%5)).toBeLessThanOrEqual(1);
      expect(Math.abs(Math.floor(i/5)-Math.floor(parent[i]/5))).toBeLessThanOrEqual(1);
      expect(area[parent[i]]).toBeGreaterThan(area[i]);
    }
    visited.add(i);
  }
  expect(visited.size).toBe(bed.length);
  expect(area[0]+area[4]).toBe(bed.length);
});

it('keeps the side of a ridge, wrapping longitude but never the glass edges',()=>{
  const width=512,height=256,bed=new Float32Array(width*height);
  for(let z=0;z<height;z++)bed[z*width]=35;
  const sky=horizonMap(bed,width,height);
  const at=(x:number,z:number)=>sky.slice(z*width+4*x,z*width+4*x+4);
  const left=at(width/4-1,30),right=at(0,30),open=at(64,30);
  expect(left[1]).toBeGreaterThan(128);
  expect(right[1]).toBeLessThan(128);
  expect(Math.min(left[3],right[3])).toBeGreaterThan(open[3]+10);
  bed.fill(0);
  // Even a level floor curves upward along the ring. Compare the far
  // rim to its own unobstructed aperture, including that curvature.
  const flat=horizonMap(bed,width,height);
  bed.fill(65,0,width);
  const rim=horizonMap(bed,width,height);
  expect(rim[2]).toBeLessThan(128);
  expect(rim.slice(-width)).toEqual(flat.slice(-width));
});
