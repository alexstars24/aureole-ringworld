import {it,expect} from 'vitest';
import {alight,footing,relay,ride,saddleTop,type Path} from '../src/ring/bridle.ts';
import {CIRC,HW} from '../src/ring/const.ts';
const field:Path={ground:()=>0,water:()=>-2,blocked:()=>false};
const forward={moveX:0,moveY:1,sprint:true,walk:false,down:false};
const idle={...forward,moveY:0};
const ignore=()=>{};
function start(s=100){return {...relay()[0],s,z:0,h:0,yaw:0};}

it('paces six hooves by actual distance, accelerates and brakes across refresh rates and the map seam',()=>{
  const run=(hz:number)=>{
    const m=start(CIRC-12);
    const feet=new Set<string>();
    const print=(s:number,z:number,yaw:number,side:number,row:number)=>feet.add(side+':'+row);
    for(let i=0;i<3*hz;i++)ride(m,1/hz,forward,field,print);
    expect(feet.size).toBe(6);
    expect(m.speed).toBeGreaterThan(12);
    expect(m.s).toBeGreaterThan(12);
    expect(m.s).toBeLessThan(16);
    const s=m.s;
    for(let i=0;i<2*hz;i++)ride(m,1/hz,{...idle,down:true},field,ignore);
    expect(m.speed).toBe(0);
    expect(m.s-s).toBeGreaterThan(4);
    return m.s;
  };
  expect(run(30)).toBeCloseTo(run(120),2);
});

it('will not jump a cut, walk into deep water or pivot its nose through stone',()=>{
  for(const path of [
    {...field,ground:(s:number)=>s>109?-5:0},
    {...field,water:(s:number)=>s>109?3:-2},
    {...field,blocked:(s:number,z:number,h:number,r:number)=>Math.abs(s-109)<r},
  ]){
    const m=start();
    ride(m,2,forward,path,ignore);
    expect(m.s).toBeLessThan(108.2);expect(m.speed).toBe(0);
    ride(m,1,{...forward,moveY:-1},path,ignore);
    expect(m.s).toBeLessThan(106.7);
  }
  const m=start();
  ride(m,1,{...idle,moveX:1},{...field,blocked:(_,z,h,r)=>z+r>.94},ignore);
  expect(m.yaw).toBeGreaterThan(.15);expect(m.yaw).toBeLessThan(.52);
  expect(footing(field,{...m,z:HW-1})).toBeUndefined();
});

it('supports a vertical flight return without turning nearby ground into a platform',()=>{
  const m=start(.18);
  expect(saddleTop([m],CIRC-.41,0,2.1)).toBeGreaterThan(1.6);
  expect(saddleTop([m],CIRC-.41,0,.1)).toBe(-Infinity);
  expect(saddleTop([m],.74,1.5,3)).toBe(-Infinity);
});

it('dismounts on clear footing on the opposite side and never through a fence',()=>{
  const m=start(),land=alight({...field,blocked:(_,z)=>Math.abs(z-.68)<.19},m,Math.PI/2);
  expect(land?.z).toBeLessThan(-1);
  expect(alight({...field,water:()=>3},m,0)).toBeUndefined();
  expect(alight({...field,blocked:()=>true},m,0)).toBeUndefined();
});
