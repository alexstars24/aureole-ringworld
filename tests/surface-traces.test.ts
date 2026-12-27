import {expect, test} from 'vitest';
import {surfaceTraces} from '../src/render/surface-traces.ts';

test('one continuous wake cannot starve another or a footfall',()=>{
  const traces=surfaceTraces(()=>1);
  const boat={},other={};
  traces.splash(6,5,1,.6,0,boat);
  traces.splash(6,5,1.1,.6,0,boat);
  traces.splash(6,5,1.1,.6,0,other);
  traces.splash(6,5,1.1,.6);
  expect(traces.rings.filter(r=>r.w>=0)).toHaveLength(3);
  traces.transport(1.9);
  const first=traces.rings.map(v=>v.toArray());
  traces.transport(1.9);
  expect(traces.rings.map(v=>v.toArray())).toEqual(first);
  traces.reset();
  traces.splash(6,5,1.2,.6,0,boat);
  expect(traces.rings.filter(r=>r.w>=0)).toHaveLength(1);
});

test('foot and hoof marks reuse fixed storage and clear on reset',()=>{
  const traces=surfaceTraces(()=>1);
  const slots=traces.prints.slice();
  for(let i=0;i<slots.length;i++)traces.tread(0,1,0,1,i);
  traces.cleft(3,4,0,100);
  expect(traces.prints).toHaveLength(slots.length);
  expect(traces.prints[0]).toBe(slots[0]);
  expect(slots[0].w).toBe(100);
  traces.reset();
  expect(traces.steps).toBe(0);
  expect(slots.every(m=>m.w<0)).toBe(true);
});
