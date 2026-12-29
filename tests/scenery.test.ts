import {expect,it} from 'vitest';
import {timber,woodHeight,woodContact,rockIndex,type Joint} from '../src/game/scenery.ts';
import {Neighbours} from '../src/game/neighbours.ts';
import {rockCuts} from '../src/render/fracture.ts';
import {broadleaf,conifer,WALK} from '../src/render/tree-model.ts';
import {spruceSeed,oakSeed,thornSeeds,alderSeed} from '../src/render/branching.ts';
import {Builder,STONE} from '../src/render/masonry-kit.ts';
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
    ...thornSeeds.map(s=>broadleaf(s,WALK)),broadleaf(alderSeed,WALK,true)];
  for(const [i,g] of models.entries()){
    const plan=timber(13,2,5,14,.61,1,.75,[0,1,4,5,7,10,8][i],g.userData.wood);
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

it('keeps a shoulder outside both solids at a narrow junction in either insertion order',()=>{
  for(const dir of [-1,1]){
    const n=new Neighbours();
    for(const side of [dir,-dir])n.add(side*.52,0,0,2,.34);
    n.sealScenery();
    for(let i=-20;i<=20;i++){
      const [s,z]=n.slide(i*.006,.18,.3,0,0,.4);
      for(const side of [-1,1])expect(Math.hypot(s-side*.52,z)).toBeGreaterThanOrEqual(.64-1e-6);
    }
  }
});

it('stops the rounded shoulder of the lens above a stone lip without blocking clear air',()=>{
  const lip={s:0,z:0,h:1,r:2,top:2,at:(s:number)=>s>=.15?{low:0,high:1}:undefined};
  const n=new Neighbours();
  n.scenery(0,0,1,[],[lip],4);
  expect(n.cameraGap(0,0,1.09,.2)).toBeLessThanOrEqual(0);
  expect(n.cameraGap(0,0,1.24,.2)).toBeGreaterThan(0);
});

it('keeps a slide between a post and a stone edge clear of both, with an open exit',()=>{
  const bank={s:0,z:0,h:1,r:2,top:2,at:(s:number,z:number)=>z<.3?{low:0,high:1}:undefined};
  const n=new Neighbours();
  // The nearer post also starts the body in a small overlap.
  for(const x of [.48,.4]){
    n.clear();
    n.scenery(0,0,0,[],[bank],4);
    n.add(x,1,0,2,.32);
    n.sealScenery();
    const [s,z]=n.slide(.15,.6,.3,0,0,.6);
    expect(z).toBeGreaterThanOrEqual(.6-1e-7);
    expect(Math.hypot(s-x,z-1)).toBeGreaterThanOrEqual(.62-1e-7);
    expect(n.slide(-.12,.6,.3,0,s,z)).toEqual([-.12,.6]);
  }
});

it('walks through fine side shoots without deleting a trunk of equal diameter',()=>{
  const t=timber(0,0,0,5,0,1,.5,0,[
    [{...joint(0,0,.011),trunk:true},joint(0,1,.011)],
    [joint(.4,.2,.011),joint(.6,.2,.01)]
  ]);
  const wood=t.build();
  expect(wood).toHaveLength(1);
  expect(wood[0].y).toBeGreaterThan(4);
});

it('passes fine shoots in survey flight but retains a slender trunk and heavy fork',()=>{
  const t=timber(0,0,0,5,0,1,.5,0,[
    [{...joint(0,0,.014),trunk:true},joint(0,1,.014)],
    [joint(.4,.6,.012),joint(.6,.6,.01)],
    [joint(-.4,.6,.04),joint(-.6,.6,.03)]
  ],true);
  const n=new Neighbours();
  n.scenery(0,0,3,[t],[],7,true);
  expect(n.cameraGap(2.5,0,3,.01)).toBeGreaterThan(0);
  expect(n.cameraGap(-2.5,0,3,.01)).toBeLessThan(0);
  expect(n.cameraGap(0,0,3,.01)).toBeLessThan(0);
});

it('closes a dressed shaft and keeps its roll inside the support radius',()=>{
  const b=new Builder();
  b.at(0,0,Math.PI/2);
  b.shaft(0,0,.72,10,15,8,[1,1,1],STONE);
  const {pos}=b.finish();
  const edges=new Map<string,number>(),levels=new Set<number>();
  function key(i:number){
    const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
    const h=CIRC/(2*Math.PI)-Math.hypot(x,y);
    const u=Math.atan2(x,-y)*CIRC/(2*Math.PI);
    expect(Math.hypot(u,z)).toBeLessThan(.7201);
    levels.add(Math.round(h*1000));
    return [x,y,z].map(v=>Math.round(v*1e4)).join('/');
  }
  const keys=Array.from({length:pos.length/3},(_,i)=>key(i));
  for(let i=0;i<b.idx.length;i+=3)for(let j=0;j<3;j++){
    const a=keys[b.idx[i+j]],c=keys[b.idx[i+(j+1)%3]];
    const k=a<c?a+' '+c:c+' '+a;
    edges.set(k,(edges.get(k)??0)+(a<c?1:-1));
  }
  expect(levels.size).toBe(4);
  expect([...edges.values()].every(n=>n===0)).toBe(true);
});
