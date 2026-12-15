import { expect, it } from 'vitest';
import { createPlayer, P, idleInput as input, type Input } from '../src/game/player.ts';
const body=(depth:number)=>createPlayer({ground:()=>-depth,water:()=>0,circ:30000,halfWidth:1500},5,0);
it('lands a glide on deep water but stands on a shallow bed',()=>{
  for(const depth of [12,.7]){
    const p=body(depth);Object.assign(p.st,{h:3,mode:'glide',vs:6,vh:-3});
    for(let i=0;i<200;i++){
      p.update(1/60,{...input,down:true});
      expect(p.st.h).toBeGreaterThanOrEqual(-P.swimDepth-.001);
    }
    expect(p.st.mode).toBe(depth>P.swimDepth?'swim':'ground');
    expect(p.st.h).toBeCloseTo(-Math.min(depth,P.swimDepth));
  }
});
it('stops a long free fall at the surface even during a slow frame',()=>{
  const p=body(12);Object.assign(p.st,{h:.1,mode:'air',vh:-40});
  p.update(.1,{...input,down:true});
  expect(p.st.events).toContain('enter-water');
  expect(p.st.mode).toBe('swim');expect(p.st.h).toBeCloseTo(-P.swimDepth);
  expect(p.st.vh).toBe(0);
});
it('recovers fast swimming after resting in the water without requiring dry land',()=>{
  const p=body(12); Object.assign(p.st,{h:-P.swimDepth,mode:'swim',stamina:.01});
  const fast={...input,moveY:1,sprint:true}; p.update(1/60,fast); expect(p.st.exhausted).toBe(true);
  for(let i=0;i<500;i++) p.update(1/60,input);
  expect(p.st.stamina).toBeGreaterThan(25); expect(p.st.exhausted).toBe(false);
  const before=p.st.stamina; p.update(1/60,fast); expect(p.st.stamina).toBeLessThan(before);
});
it('dives on a fresh descent, holds depth, respects the bed and resurfaces without enabling flight',()=>{
  const p=body(8), tick=(n:number,keys:Partial<Input>={})=>{for(let i=0;i<n;i++) p.update(1/60,{...input,...keys});};
  Object.assign(p.st,{h:1,mode:'air'}); tick(150,{down:true}); expect(p.st.submerged).toBe(0);
  tick(1); tick(100,{down:true}); tick(90); const hold=p.st.h; tick(30);
  expect(p.st.h).toBeCloseTo(hold,3); expect(hold).toBeLessThan(-3);
  tick(1,{wing:true}); tick(2,{jumpPressed:true}); expect(p.st.mode).toBe('swim');
  tick(500,{down:true}); expect(p.st.h).toBeCloseTo(-8+P.bedClearance);
  tick(500,{jump:true}); expect(p.st.submerged).toBe(0); expect(p.st.mode).toBe('swim');
  tick(1,{jumpPressed:true}); expect(p.st.mode).toBe('air');
});
it('rises with the lake bed on the approach to a dry bank',()=>{
  const p=createPlayer({ground:s=>Math.min(1,s-10),water:()=>0,circ:30000,halfWidth:1500},2,0);
  Object.assign(p.st,{mode:'swim',h:-5,submerged:3.75});
  for(let i=0;i<400;i++) { p.update(1/60,{...input,moveY:1}); expect(p.st.h).toBeGreaterThanOrEqual(Math.min(1,p.st.s-10)-.001); }
  expect(p.st.mode).toBe('ground'); expect(p.st.submerged).toBe(0);
});
it('accepts a fresh C press after landing even if key-up fell between simulation ticks',()=>{
  const p=body(8); Object.assign(p.st,{h:.1,mode:'air'});
  for(let i=0;i<120;i++) p.update(1/60,{...input,down:true});
  p.update(1/60,{...input,down:true,downPressed:true});
  for(let i=0;i<90;i++) p.update(1/60,{...input,down:true});
  expect(p.st.submerged).toBeGreaterThan(1);
});
