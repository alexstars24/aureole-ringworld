import { expect,it } from 'vitest';
import { programme,bars,unfold } from '../src/audio/score.ts';

it('leaves silence, finishes without interruption and remembers the last two themes',()=>{
  const clock=programme(()=>0);
  const step=(dt:number,move=true,flight=false)=>clock.listen(dt,move,flight,true,false);
  expect(step(32,false)).toBeNull();
  expect(step(20)).toBe('water');
  expect(step(240,true,true)).toBeNull();
  clock.finish(3);
  expect(step(114,true,true)).toBeNull();
  expect(step(13,true,true)).toBe('crossing');
  clock.finish();expect(step(113)).toBe('upland');
  clock.finish();expect(step(113)).toBe('water');
});

it('keeps the composed transitions playable through the last cadence',()=>{
  for(const air of ['crossing','water','upland','quay'] as const){
    let at=0;
    for(let bar=0;bar<bars;bar++)if(Math.floor(bar/8)%2===0){
      const next=unfold((note,start,len,level)=>{
        expect(note).toBeGreaterThan(35);expect(start).toBeGreaterThanOrEqual(at);
        expect(len).toBeGreaterThan(0);expect(level).toBeGreaterThan(0);
      },at,bar,air,4);
      expect(next).toBeGreaterThan(at+2);at=next;
    }
  }
});

it('gives each air a different opening phrase and resolves its finger cut',()=>{
  const phrases=new Set<string>();
  for(const air of ['crossing','water','upland','quay'] as const){
    let at=0;
    const line:number[]=[];
    let cuts=0;
    for(let bar=0;bar<8;bar++){
      // The two held bow notes and plucked accompaniment are shared.
      at=unfold((m,start,len,amp,voice)=>{
        if(voice==='harp'||len>2.3)return;
        if(len<.09)cuts++;
        line.push(m);
      },at,bar,air,0);
    }
    expect(cuts).toBe(1);
    expect(line.at(-1)).toBe(62);
    phrases.add(line.join(','));
  }
  expect(phrases.size).toBe(4);
});
