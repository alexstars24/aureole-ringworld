import {expect,it} from 'vitest';
import {frameBudget,FrameMeter} from '../src/render/frame-budget.ts';

it('reserves the lowest tier for sustained load, ignores pauses and waits before recovery',()=>{
  const run=(hz:number,n:number)=>Array.from({length:n},()=>meter.sample(1/hz)).filter(x=>x!==undefined);
  const meter=new FrameMeter();
  expect(run(27,5)).toHaveLength(0);
  expect(meter.sample(.8)).toBeUndefined();
  expect(run(27,6)).toHaveLength(0);
  expect(run(27,6)).toHaveLength(0);
  expect(run(27,11)[0]?.reserve).toBe(true);
  expect(run(45,100).every(s=>!s?.reserve)).toBe(true);
  expect(run(60,170)).toHaveLength(0);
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
  expect(run(37).some(x=>x&&x.factor>1)).toBe(false);
  expect(run(41).some(x=>x&&x.factor>1)).toBe(true);
});

it('keeps detail at playable rates and uses reserve only under sustained pressure',()=>{
  const b=frameBudget(1460*788,2);
  expect(b.start*2).toBeGreaterThan(1.25);
  expect(1460*788*(b.start*2)**2).toBeCloseTo(1840000);
  expect(b.normal*2).toBeGreaterThan(1.1);
  const meter=new FrameMeter();
  const run=(hz:number)=>Array.from({length:hz*3},()=>meter.sample(1/hz)).filter(x=>x!==undefined);
  expect(run(42)).toHaveLength(0);
  expect(run(36)).toHaveLength(0);
  expect(run(33)[0]?.reserve).toBe(false);
  // The trailing 33 Hz window must not authorise emergency pixels.
  const falling=run(29);
  expect(falling[0]?.reserve).toBe(false);
  expect(falling.at(-1)?.reserve).toBe(true);
  expect(b.low*2).toBeGreaterThan(1);
  expect(run(15).every(x=>x.factor>=.92)).toBe(true);
});

it('continues down each window at 16 fps only after confirming overload',()=>{
  const meter=new FrameMeter(),changes=[];
  for(let frame=1;frame<=28;frame++){
    if(meter.sample(1/16)?.reserve)changes.push(frame);
  }
  expect(changes).toEqual([14,21,28]);
});

it('keeps adapting when short bursts of slow movement are punctuated by stalls',()=>{
  const meter=new FrameMeter();
  let reductions=0;
  for(let i=0;i<40;i++){
    const step=meter.sample(i%8===7?.32:1/17);
    if(step?.reserve&&step.factor<1)reductions++;
  }
  expect(reductions).toBeGreaterThan(0);
});
