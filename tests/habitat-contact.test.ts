import {it,expect} from 'vitest';
import {shelter} from '../src/ring/stands.ts';
import {CIRC} from '../src/ring/const.ts';
import {RootSites} from '../src/ring/root-sites.ts';
import {savanna,dryWash} from '../src/ring/rain-shadow.ts';
import {growingRegion,REGION_LEN,REGIONS} from '../src/ring/regions.ts';
import {grassCuts,grassGrid,stagger,meadowCells,bedWidth,seedBedWidth,tuftGeometry,plantingGrid} from '../src/render/meadow-cells.ts';
import {nearSpacing} from '../src/render/terrain-cuts.ts';
import {Neighbours} from '../src/game/neighbours.ts';
import {household,pushRoom} from '../src/ring/rooms.ts';
import type {House} from '../src/ring/villages.ts';
import {Masonry} from '../src/ring/masonry.ts';
import {timberClearance,timber} from '../src/game/scenery.ts';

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

it('keeps overlapping stone claims until the next placement survey',()=>{
  const sites=new RootSites();
  sites.reserve(CIRC-1,0,3,6,2);
  sites.reserve(1,0,4,7,2);
  expect(sites.clear(2.9,0,6,8,.3)).toBe(false);
  expect(sites.clear(.1,0,8,10,.3)).toBe(true);
  sites.reset();
  expect(sites.claim(2.9,0,6,8,.3)).toBe(true);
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

it('keeps the seasonal feeders in the same dry grassland as their shoulders',()=>{
  let runs=0;
  for(let z=610;z<=940;z+=20)for(let s=10540;s<10900;s+=4){
    if(dryWash(s,z).run<.9)continue;
    expect(savanna(s,z)).toBeCloseTo(1);
    runs++;
  }
  expect(runs).toBeGreaterThan(20);
});

it('keeps the whole walking neighbourhood intact and overlaps resolved shoots before they retire',()=>{
  expect(grassCuts[0].inner).toBe(0);
  expect(grassCuts[0].retire).toBeGreaterThanOrEqual(12);
  let roots=0,triangles=0;
  for(const [i,cut] of grassCuts.entries()){
    const {pitch,inner,full,retire,reach,blades,segments,breadth}=cut;
    const outer=i===grassCuts.length-1;
    expect(full).toBeLessThan(retire);
    if(i){
      const before=grassCuts[i-1];
      expect(inner).toBeLessThan(before.retire);
      expect(full).toBeLessThan(before.reach);
      expect((full-inner)*(1-stagger)).toBeGreaterThan(5);
    }
    expect((reach-retire)*(1-stagger)).toBeGreaterThan(5);
    const grid=grassGrid(reach,pitch);
    const cells=meadowCells(grid,pitch,reach);
    const {step}=plantingGrid(pitch);
    expect((grid/2-.5)*Math.min(step,pitch)-.15).toBeGreaterThan(reach);
    const safe=((outer?seedBedWidth:bedWidth)/2-1)*nearSpacing;
    let edge=0;
    for(const c of cells)edge=Math.max(edge,Math.abs(c+.5)+1);
    expect(edge*Math.max(step,pitch)).toBeLessThan(safe);
    const patch=tuftGeometry(blades,segments,breadth,outer);
    roots+=cells.length/2;
    triangles+=cells.length/2*patch.index!.count/3;
  }
  expect(roots).toBeLessThan(50000);
  expect(triangles).toBeLessThan(720000);
  expect(grassCuts.at(-1)!.reach).toBeLessThan(80);
});

it('recovers into the room instead of wedging a shoulder between a chimney and the back shelf',()=>{
  const q:House={s:100,z:0,heading:0,floor:7,w:6.057,d:6.13,round:false,loft:false,ground:6,stilts:0,seed:.84};
  q.room=household(q,'cottage',6.86);
  const [l,,,,a,b]=q.room.furniture[2];
  const [x,z]=pushRoom(q,l,(2*a+b)/3,.35,.6,1.8);
  expect(z).toBeGreaterThanOrEqual(b+.35);
  expect(pushRoom(q,x,z,.35,.6,1.8)).toEqual([x,z]);
  // The smaller gap is still usable by a much narrower object.
  expect(pushRoom(q,l-.15,(a+b)/2,.09,.6,.25)).toEqual([l-.15,(a+b)/2]);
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

it('tests a bough against construction without clearing the whole canopy radius',()=>{
  const m=new Masonry();
  m.add(1,10,.07,4,2,5);
  m.add(1,10,.07,4,0,.18);
  const clear=timberClearance(m,[]);
  const fits=(h:number)=>clear(CIRC-2,10,0,8,1,()=>({
    s:CIRC-2,z:10,h:0,r:.23,extent:6,top:8,build:()=>[
      {s:CIRC-2,z:10,h,x:5,d:0,y:0,r:.09,dr:-.04,low:h-.09,high:h+.09}]
  }));
  expect(fits(.12)).toBe(false);
  expect(fits(4)).toBe(false);
  expect(fits(5.5)).toBe(true);
  expect(fits(1)).toBe(true);
});

it('checks a long limb in a different room cell and skips distant trees',()=>{
  const q:House={s:1,z:0,heading:0,floor:7,w:6,d:6,round:false,loft:false,ground:6,stilts:0,seed:.84};
  q.room=household(q,'cottage',6.86);
  const clear=timberClearance(new Masonry(),[q]);
  const s=CIRC-53;
  expect(clear(s,0,7,60,1,()=>({
    s,z:0,h:7,r:.23,extent:55,top:60,build:()=>[
      {s,z:0,h:8,x:54,d:0,y:0,r:.09,dr:-.04,low:7.91,high:8.09}]
  }))).toBe(false);
  expect(clear(900,100,0,40,1,()=>{throw Error('unnecessary skeleton')})).toBe(true);
});

it('follows an inclined rail while leaving space below and beside it',()=>{
  const m=new Masonry();
  m.rail(300,100,1,3,4,2,.12,.09);
  for(const t of [.1,.5,.9]){
    const s=300+3*t,z=100+4*t,h=1+2*t;
    expect(m.soffit(s,z,0)).toBeCloseTo(h);
    expect(m.support(s,z,h+.15)).toBeCloseTo(h+.09);
    expect(m.support(s,z,h-.04)).toBe(-Infinity);
    expect(m.eyeGap(s,z,h+.04,.01)).toBeLessThan(0);
    expect(m.eyeGap(s+.32,z-.24,h+.04,.01)).toBeGreaterThan(0);
    expect(m.push(s,z,h-.3,.08,.12)).toEqual([s,z]);
    expect(m.push(s,z,h-.3,.08,.35)).not.toEqual([s,z]);
  }
});

it('keeps shelter belts local, open between folds and continuous across the ring seam',()=>{
  let open=0,young=0,cluster=0;
  for(let j=-800;j<=800;j+=16){
    expect(shelter(0,j,0)).toBeCloseTo(shelter(CIRC,j,0),8);
    for(let i=9000;i<9800;i+=8){
      const h=shelter(i,j,0);
      if(h===0)open++;
      if(h>.5){
        young++;
        if(shelter(i+8,j,0)>.25)cluster++;
      }
    }
  }
  expect(open).toBeGreaterThan(5000);
  expect(young).toBeGreaterThan(100);
  expect(cluster).toBeGreaterThan(young*.42);
});

it('lets feet climb a raised first tread but never lifts a head through its underside',()=>{
  const m=new Masonry();
  m.stairs(true,10,12,13.92,10,20,20.72,4,20);
  expect(m.push(12,10,19.29,.35,1.8)[0]).toBeLessThan(12);
  expect(m.support(12,10,19.29)).toBe(-Infinity);
  expect(m.push(12.1,10,20,.35,1.8)[0]).toBeCloseTo(12.1);
  expect(m.support(12.1,10,20)).toBeGreaterThan(20);
  expect(m.soffit(12.1,10,19)).toBe(20);
});

it('retires crop width around fixed stem centres at every sampling pitch',()=>{
  for(const cut of grassCuts){
    const g=tuftGeometry(cut.blades,cut.segments,cut.breadth,cut.pitch===grassCuts[2].pitch,cut.pitch);
    const pos=g.getAttribute('position'),pair=g.getAttribute('blade'),stalk=g.getAttribute('stalk');
    expect(stalk.count).toBe(pos.count);
    for(let i=0;i<pos.count;i++){
      if(pair.getY(i)>=0)continue;
      expect(stalk.getX(i)).toBe(stalk.getX(i+1));
      expect(stalk.getY(i)).toBe(stalk.getY(i+1));
      expect(stalk.getZ(i)).toBeCloseTo(-stalk.getZ(i+1),6);
      expect(stalk.getW(i)).toBeCloseTo(-stalk.getW(i+1),6);
    }
  }
});
