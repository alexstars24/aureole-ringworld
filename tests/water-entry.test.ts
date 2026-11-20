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
