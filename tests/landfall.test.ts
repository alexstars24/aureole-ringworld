import { expect,it } from 'vitest';
import { landfall } from '../src/game/landfall.ts';
import { opening } from '../src/game/shelf.ts';
import { gap } from '../src/ring/country.ts';
import { mulberry } from '../src/ring/noise.ts';
import { HW,CIRC } from '../src/ring/const.ts';
import { BellHull } from '../src/ring/bell-hull.ts';
import { bellCuts } from '../src/render/bellcap.ts';
import { Neighbours } from '../src/game/neighbours.ts';
import { sweepWalls } from '../src/ring/rooms.ts';

const open={terrain:()=>7,dryAndClear:()=>true,clearScenery:()=>true};
it('samples both banks and the entire ring, keeping the previous stop clear across the seam',()=>{
  const random=mulberry(153),districts=new Set<number>();
  let last={s:CIRC-1,z:0};
  for(let i=0;i<500;i++){
    const place=landfall(open,last,random);
    expect(gap(place,last)).toBeGreaterThanOrEqual(600);
    expect(Math.abs(place.z)).toBeLessThanOrEqual(HW-24);
    districts.add(Math.floor(place.s/3000)*2+Number(place.z>0));
    last=place;
  }
  expect(districts.size).toBe(16);
  let first=true;
  const draw=()=>{if(!first)return .5;first=false;return 0;};
  expect(landfall(open,{s:CIRC-1,z:0},draw).s).toBeGreaterThan(600);
});
it('rejects a wet approach, a ledge and a trunk before recording the first stop',()=>{
  let trees=0;
  const place=landfall({
    terrain:s=>s>12001&&s<12004?90:7,
    dryAndClear:s=>s>5000,clearScenery:()=>++trees>1,
  },undefined,()=>.5);
  expect(place.s).toBeGreaterThan(5000);
  expect(place.s).not.toBe(12000);
  expect(trees).toBe(2);
  expect(landfall({...open,dryAndClear:()=>false})).toEqual(opening);
});
it('samples the tilted gills and crown of the rendered bell without closing the space below',()=>{
  const g=bellCuts()[2],n=new Neighbours();
  const shell=new BellHull(CIRC-1,0,5,18,.31,1.13,.053,g.attributes.position.array,
    g.index!.array,g.attributes.panel.array);
  n.addCap(shell);n.sealScenery();
  const cap=shell.at(4,0)!;
  expect(cap.low).toBeGreaterThan(11);
  expect(cap.high).toBeGreaterThan(cap.low+2);
  expect(n.soffit(4,0,6)).toBe(cap.low);
  expect(n.support(4,0,6)).toBe(-Infinity);
  expect(n.support(4,0,25)).toBe(cap.high);
  expect(n.cameraGap(4,0,cap.low+.5,.16)).toBeLessThan(0);
  expect(n.cameraGap(4,0,8,.16)).toBeGreaterThan(0);
  // Sweep along the lip with only the edge of the camera inside.
  let lip=4;
  while(lip<18&&shell.at(lip,0))lip+=.02;
  const q=shell.at(lip-.12,0)!;
  const y=(q.low+q.high)/2;
  expect(shell.at(lip+.04,0)).toBeUndefined();
  expect(n.soffit(lip+.04,0,6)).toBe(Infinity);
  expect(n.soffit(lip+.04,0,6,.16)).toBeLessThan(cap.high+2);
  expect(n.soffit(lip+.25,0,6,.16)).toBe(Infinity);
  expect(n.cameraGap(lip+.04,0,y,.16)).toBeLessThanOrEqual(0);
  expect(n.cameraGap(lip+.04,0,6,.16)).toBeGreaterThan(0);
  const pass=(h:number)=>sweepWalls((x,z)=>[x,z],4,0,.35,h,17,0,n.slide.bind(n));
  expect(pass(6)).toEqual([expect.closeTo(4),0]);
  expect(pass(cap.low+.2)[0]).toBeGreaterThan(4);
  expect(n.support(19,0,25)).toBe(-Infinity);
});
it('sweeps past a narrow solid and never treats a passer-by as a landing',()=>{
  const n=new Neighbours();
  n.add(10,0,0,4,.08);n.sealScenery();n.add(15,0,0,1.8,.32);
  const [s]=sweepWalls((x,z)=>[x,z],12,0,.35,0,8,0,n.slide.bind(n));
  expect(s).toBeCloseTo(9.57);
  expect(n.support(10,0,5)).toBe(4);
  expect(n.support(15,0,5)).toBe(-Infinity);
  expect(n.slide(10,0,.35,0,10,0)[0]).toBeCloseTo(10.43);
});
