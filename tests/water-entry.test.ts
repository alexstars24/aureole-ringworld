import { expect, it } from 'vitest';
import { createPlayer, P, type Input } from '../src/game/player.ts';
const input: Input = {moveX:0,moveY:0,camYaw:0,sprint:false,walk:false,jump:false,jumpPressed:false,down:false,toggleFly:false};
const body=(depth:number)=>createPlayer({ground:()=>-depth,water:()=>0,circ:30000,halfWidth:1500},5,0);
it('lands normal flight at swimming depth rather than flying down to the lake bed',()=>{
  const p=body(12); Object.assign(p.st,{h:3,mode:'fly'});
  let lowest=3;
  for(let i=0;i<200;i++){ p.update(1/60,{...input,down:true}); lowest=Math.min(lowest,p.st.h); }
  expect(lowest).toBeGreaterThanOrEqual(-P.swimDepth-.001); expect(p.st.mode).toBe('swim');
  p.update(1/60,{...input,toggleFly:true}); expect(p.st.mode).toBe('fly');
});
it('lands on a shallow bed and can take off from deep water without immediately relanding',()=>{
  const p=body(.7); Object.assign(p.st,{h:2,mode:'fly'});
  for(let i=0;i<150;i++) p.update(1/60,{...input,down:true});
  expect(p.st.mode).toBe('ground'); expect(p.st.h).toBeCloseTo(-.7);
  const q=body(12); Object.assign(q.st,{h:-P.swimDepth,mode:'swim'});
  q.update(1/60,{...input,toggleFly:true}); for(let i=0;i<60;i++) q.update(1/60,{...input,jump:true});
  expect(q.st.mode).toBe('fly'); expect(q.st.h).toBeGreaterThan(0);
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
  Object.assign(p.st,{h:1,mode:'fly'}); tick(150,{down:true}); expect(p.st.submerged).toBe(0);
  tick(1); tick(100,{down:true}); tick(90); const hold=p.st.h; tick(30);
  expect(p.st.h).toBeCloseTo(hold,3); expect(hold).toBeLessThan(-3);
  tick(1,{toggleFly:true}); tick(2,{jumpPressed:true}); expect(p.st.mode).toBe('swim'); expect(p.st.free).toBe(false);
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
  const p=body(8); Object.assign(p.st,{h:.1,mode:'fly'});
  for(let i=0;i<120;i++) p.update(1/60,{...input,down:true});
  p.update(1/60,{...input,down:true,downPressed:true});
  for(let i=0;i<90;i++) p.update(1/60,{...input,down:true});
  expect(p.st.submerged).toBeGreaterThan(1);
});
