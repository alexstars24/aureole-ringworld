import { expect,it } from 'vitest';
import { Builder, nearKey } from '../src/render/masonry-kit.ts';
import { charterFront } from '../src/render/charter-front.ts';
import { Masonry } from '../src/ring/masonry.ts';
import { R } from '../src/ring/const.ts';
import { household,roomAt } from '../src/ring/rooms.ts';
import { market,marketWear,workday } from '../src/ring/workday.ts';
import type { House } from '../src/ring/villages.ts';

it('packs each vertex stream across several page boundaries without a stray tail',()=>{
  const b=new Builder(),n=32769;
  for(let i=0;i<n;i++)b.v(0,12,0,[0,1,0],[.25,.75,0],i,-i,4,i+7,i+1);
  const data=b.finish();
  expect(data.indoor).toHaveLength(n*4);expect(data.col).toHaveLength(n*3);
  expect(data.meta2).toHaveLength(n*2);
  for(const i of [0,16383,16384,16385,32767,32768]){
    expect(data.pos[i*3+1]).toBeCloseTo(12-R,3);
    expect(data.nrm[i*3+1]).toBe(1);expect(data.col[i*3+1]).toBe(.75);
    expect(data.meta[i*3]).toBe(i);expect(data.meta2[i*2]).toBe(i+7);
  }
  expect(nearKey(40,-1200)).not.toBe(nearKey(0,1199));
});

it('keeps the full width of the long carpet soft underfoot',()=>{
  const q:House={s:100,z:0,heading:0,floor:7,w:39,d:45,round:false,loft:false,ground:6,stilts:0,seed:.1};
  q.room=household(q,'council',6);
  expect(roomAt([q],100,1.4,7)?.rug).toBe(true);
  expect(roomAt([q],100,1.5,7)?.rug).toBe(false);
  expect(roomAt([q],120,0,7)?.rug).toBe(false);
  q.room=household(q,'warehouse',6);
  expect(roomAt([q],100,1.4,7)?.rug).toBe(false);
});

it('wears down turf where people browse, and centres the worker at every strike',()=>{
  for(const sign of [-1,1]){
    expect(marketWear(sign*market.customer,market.z)).toBeLessThan(0);
    expect(marketWear(sign*market.worker,market.z)).toBeLessThan(0);
    expect(marketWear(sign*market.customer,2)).toBeGreaterThan(0);
  }
  for(let i=0;i<20;i++){
    for(const swing of [.35,.54,.92,1.3])expect(workday(i*4.8+swing).rest).toBe(0);
    expect(workday(i*4.8+2.8).rest).toBe(1);
  }
});

it('keeps the council door clear but stops the traveller and lens at the new piers',()=>{
  const body=new Masonry();
  charterFront(new Builder(),body,12800,0);
  for(const side of [-1,1]){
    const x=12739+side*2.62;
    expect(body.push(x,-24,272.21,.35,1.8)[1]).toBeLessThan(-24.2);
    expect(body.eyeGap(x,-23.9,273.8,.16)).toBeLessThan(0);
    for(let z=-25;z<-22;z+=.1){
      const edge=12739+side*.675;
      expect(body.push(edge,z,272.21,.35,1.8)).toEqual([edge,z]);
      expect(body.eyeGap(edge,z,273.8,.16)).toBeGreaterThan(0);
    }
  }
});
