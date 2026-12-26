import {expect,it} from 'vitest';
import {frameBudget,FrameMeter} from '../src/render/frame-budget.ts';

it('reserves the lowest tier for sustained load, ignores pauses and waits before recovery',()=>{
  const run=(hz:number,n:number)=>Array.from({length:n},()=>meter.sample(1/hz)).filter(x=>x!==undefined);
  const meter=new FrameMeter();
  expect(run(27,5)).toHaveLength(0);
  expect(meter.sample(.8)).toBeUndefined();
  expect(run(27,6)).toHaveLength(0);
  expect(run(27,6)[0]?.reserve).toBe(true);
  expect(run(45,100).every(s=>!s?.reserve)).toBe(true);
  expect(run(60,300)).toHaveLength(0);
  expect(run(60,160)[0]?.factor).toBeGreaterThan(1);
});
it('bounds actual pixel cost on laptop and high density displays',()=>{
  for(const area of [1280*832,1920*1080,3840*2160])for(const dpr of [1,2]){
    const b=frameBudget(area,dpr);
    expect(b.low).toBeLessThan(b.normal);
    expect(b.normal).toBeLessThanOrEqual(b.start);
    expect(b.start).toBeLessThan(b.high);
    expect(area*(b.high*dpr)**2).toBeLessThanOrEqual(2600001);
  }
});

it('recovers from emergency density even below display refresh but not during overload',()=>{
  const meter=new FrameMeter();
  const run=(hz:number)=>Array.from({length:hz*4},()=>meter.sample(1/hz,true));
  expect(run(43).some(x=>x&&x.factor>1)).toBe(false);
  expect(run(52).some(x=>x&&x.factor>1)).toBe(true);
});
