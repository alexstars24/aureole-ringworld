import {it,expect} from 'vitest';
import {CIRC} from '../src/ring/const.ts';
import {RootSites} from '../src/ring/root-sites.ts';
import {curedCover,savanna,dryWash} from '../src/ring/rain-shadow.ts';
import {growingRegion,REGION_LEN,REGIONS} from '../src/ring/regions.ts';
import {ridgeStand,meadowCells,plantingGrid,outerStand} from '../src/render/meadow-cells.ts';
import {Neighbours} from '../src/game/neighbours.ts';
import {timber} from '../src/game/scenery.ts';

it('keeps the base of trees and the next boulder distinct across cell and ring boundaries',()=>{
  for(const s of [0,12,10440]){
    const sites=new RootSites();
    expect(sites.claim((s-.4+CIRC)%CIRC,-.2,10,25,.67)).toBe(true);
    expect(sites.claim(s+.3,.2,9,14,.32)).toBe(false);
    expect(sites.clear(s+3.2,.25,8,14,3.5)).toBe(false);
    expect(sites.clear(s+.3,.2,26,27,1.6)).toBe(true);
    expect(sites.clear(s+3.2,.25,8,14,2.5)).toBe(true);
  }
});

it('changes habitat proportions continuously even where the region name flips',()=>{
  for(let i=0;i<REGIONS.length;i++){
    // At z=0 each 3 km boundary is also on the climate lattice.
    const s=i*REGION_LEN,a=growingRegion(s-.01,0),b=growingRegion(s+.01,0);
    expect(a.climate.index).not.toEqual(b.climate.index);
    for(const key of ['standBias','cedar','marsh'] as const)
      expect(Math.abs(a[key]-b[key])).toBeLessThan(.001);
  }
  const first=growingRegion(900,132),last=growingRegion(CIRC+900,132);
  expect(first.climate.arid).toBeCloseTo(last.climate.arid,12);
  expect(first.standBias).toBeCloseTo(last.standBias,12);
});

it('keeps the exposed table gold and the irregular drainage greener without changing tree habit',()=>{
  for(let z=610;z<=940;z+=20){
    let min=1;
    for(let s=10420;s<10900;s+=4){
      const fraction=curedCover(s,z);
      if(dryWash(s,z).run>.9)min=Math.min(min,fraction);
      expect(fraction).toBeLessThanOrEqual(savanna(s,z));
      expect(fraction).toBeGreaterThanOrEqual(0);
    }
    expect(min).toBeLessThan(.7);
  }
  expect(curedCover(11068,892)).toBeCloseTo(1);
  expect(curedCover(9200,845)).toBe(0);
});

it('overlaps the close grass cut, closes around the ring and bounds the coarse survey',()=>{
  const {grid,pitch,inner,reach}=ridgeStand;
  const layout=plantingGrid(pitch);
  expect(inner+20).toBeLessThan(outerStand.reach);
  expect(layout.cols*layout.step).toBeCloseTo(CIRC);
  expect((grid/2-1)*layout.step).toBeGreaterThan(reach);
  expect(meadowCells(grid,pitch,reach).length/2).toBeLessThan(6700);
});

it('blocks the side of the head at a branch and a rock overhang without closing adjacent air',()=>{
  const n=new Neighbours();
  const branch=timber(0,0,0,4,0,1,.5,0,[[{x:-.2,y:.65,z:0,r:.02,fixed:true},
    {x:.2,y:.65,z:0,r:.02,fixed:true}]],true);
  n.scenery(0,0,0,[branch],[],5);
  expect(n.soffit(0,0,0,.16)).toBeCloseTo(2.52);
  expect(n.soffit(0,.15,0,.16)).toBeLessThan(2.6);
  expect(n.soffit(0,.26,0,.16)).toBe(Infinity);
  n.clear();
  n.scenery(0,0,0,[],[{s:0,z:0,h:2,r:2,top:2,
    at:(s:number)=>s>=.12?{low:2.2,high:2.6}:undefined}],5);
  expect(n.soffit(0,0,0,.16)).toBeCloseTo(2.264);
  expect(n.soffit(-.1,0,0,.16)).toBe(Infinity);
});
