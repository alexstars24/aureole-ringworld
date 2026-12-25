import {expect,it} from 'vitest';
import {timber,woodHeight,woodContact,rockIndex,type Joint} from '../src/game/scenery.ts';
import {Neighbours} from '../src/game/neighbours.ts';
import {rockCuts} from '../src/render/fracture.ts';
import {bush,broadleaf,conifer,WALK} from '../src/render/tree-model.ts';
import {spruceSeed,oakSeed,thornSeeds,alderSeed} from '../src/render/branching.ts';
import {CIRC} from '../src/ring/const.ts';

const joint=(x:number,y:number,r:number):Joint=>({x,y,z:0,r,fixed:true});
it('supports an overhead branch but leaves the space below it open across the seam',()=>{
  const t=timber(CIRC-.1,0,0,5,0,1,.5,0,[[joint(-.3,.6,.04),joint(.3,.6,.04)]],true);
  const n=new Neighbours();
  n.scenery(.1,0,0,[t],[],8);
  expect(n.soffit(.1,0,0)).toBeCloseTo(2.8);
  expect(n.support(.1,0,4)).toBeCloseTo(3.2);
  expect(n.support(.1,0,0)).toBe(-Infinity);
  expect(n.slide(.1,0,.3,0,.1,-.2)).toEqual([.1,0]);
  expect(n.cameraGap(.1,0,3,.02)).toBeLessThan(0);
  n.clear();
  expect(n.cameraGap(.1,0,3,.02)).toBe(Infinity);
});

it('does not let a passing shoulder deflect a tangential step into a trunk',()=>{
  const n=new Neighbours();
  const t=timber(0,0,0,5,0,1,.5,0,[[joint(0,0,.06),joint(0,1,.06)]],true);
  n.scenery(0,0,0,[t],[],4);
  n.sealScenery();
  n.add(.4,1,0,1.8,.32);
  const [s,z]=n.slide(.15,.6,.3,0,0,.6);
  expect(Math.hypot(s,z)).toBeGreaterThanOrEqual(.6-1e-7);
  expect(s).toBeGreaterThan(0);
});

it('keeps a widening collar in the shoulder, ceiling and support queries',()=>{
  const t=timber(0,0,0,5,0,1,.5,0,[[joint(0,0,.022),joint(0,.3,.066)]],true);
  const n=new Neighbours();
  n.scenery(0,.25,0,[t],[],3);
  expect(n.soffit(0,.25,0)).toBeLessThan(1.5);
  expect(n.support(0,.25,2)).toBeGreaterThan(1.5);
  expect(n.slide(0,.48,.24,0,0,.65)[1]).toBeCloseTo(.57);
});

it('keeps a tapered stem solid even where the eye misses both end balls',()=>{
  const [v]=timber(0,0,0,10,0,1,.5,0,[[joint(0,0,.08),joint(0,1,.01)]],true).build();
  expect(woodContact(v,.3,0,4,1.8,.2).distance).toBeLessThan(0);
  expect(woodContact(v,.3,0,9,1.8,.02).distance).toBeGreaterThan(0);
  expect(woodHeight(v,.45,0,1)).toBeCloseTo(5.016,2);
  expect(woodHeight(v,1,0,-1)).toBe(Infinity);
});

it('retains solid wood on each walking model without hardening the foliage',()=>{
  const models=[...spruceSeed.map(s=>conifer(s,WALK)),...oakSeed.map(s=>broadleaf(s,WALK)),
    ...thornSeeds.map(s=>broadleaf(s,WALK)),broadleaf(alderSeed,WALK,true),bush(5,WALK),bush(43,WALK,true)];
  for(const [i,g] of models.entries()){
    const small=i>=7;
    const plan=timber(13,2,5,small?2:14,.61,1,.75,[0,1,4,5,7,10,8,0,0][i],g.userData.wood,small);
    const n=new Neighbours();
    n.scenery(13,2,5,[plan],[],12);
    expect(plan.rods!.length).toBeGreaterThan(3);
    for(const v of plan.rods!){
      expect(n.cameraGap(v.s+v.x/2,v.z+v.d/2,v.h+v.y/2,0)).toBeLessThan(0);
    }
    expect(n.cameraGap(13,2,5+plan.top+2,0)).toBeGreaterThan(0);
  }
});

it.each([3,17,29,35,157,777])('lands on the actual tilted fracture and clears its rim: %i',seed=>{
  const g=rockCuts(seed)[2],p=g.attributes.position;
  const a=.84,yaw=1.62,size=3,thickness=.63;
  const stone=rockIndex(p.array,g.index!.array)(CIRC-.07,4,17,size,yaw,thickness,a);
  let high=-Infinity,s=0,z=0;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)*thickness,d=p.getZ(i);
    const h=17+size*(x*Math.sin(a)+y*Math.cos(a));
    if(h<=high)continue;
    const u=x*Math.cos(a)-y*Math.sin(a);
    high=h;s=-.07+size*(u*Math.cos(yaw)-d*Math.sin(yaw));
    z=4+size*(d*Math.cos(yaw)+u*Math.sin(yaw));
  }
  const n=new Neighbours();
  n.scenery(0,4,17,[],[stone],8);
  expect(n.support(s,z,high+.1)).toBeCloseTo(high,4);
  expect(n.support(s+6,z,high)).toBe(-Infinity);
  expect(n.cameraGap(s,z,high-.005,.02)).toBeLessThan(0);
  expect(n.soffit(-.07,4,10)).toBeLessThan(17);
  let x=-4;
  for(let i=0;i<80;i++)[x]=n.slide(x+.1,4,.3,16.7,x,4);
  expect(x).toBeLessThan(-.07);
});

it('keeps the thin upper trunk even on a short narrow fir',()=>{
  for(const seed of spruceSeed){
    const model=conifer(seed,WALK);
    const stem=model.userData.wood.filter(([p]:Joint[])=>p.trunk);
    const tree=timber(0,0,0,3,0,.58,.55,0,stem);
    const rods=tree.build();
    expect(rods.length).toBe(stem.length);
    expect(rods.at(-1)!.high).toBeGreaterThan(2.4);
  }
});
