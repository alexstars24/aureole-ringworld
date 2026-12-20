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
    for(let bar=0;bar<bars;bar++){
      const next=unfold((note,start,len,level)=>{
        expect(note).toBeGreaterThan(35);expect(start).toBeGreaterThanOrEqual(at);
        expect(len).toBeGreaterThan(0);expect(level).toBeGreaterThan(0);
      },at,bar,air,4);
      expect(next).toBeGreaterThan(at+1.9);at=next;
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
      at=unfold((m,start,len,amp,voice)=>{
        if(voice!=='whistle'&&voice!=='reed')return;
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

it('answers the flute with the sung phrase on one woodwind, leaving room for the cadence',()=>{
  const flute:number[]=[],answer:number[]=[],levels:number[]=[];
  let time=0;
  for(let bar=0;bar<bars;bar++){
    const next=unfold((pitch,start,len,gain,voice)=>{
      if(bar>=8&&bar<16&&voice==='whistle')flute.push(pitch);
      if(bar>=40&&bar<48&&voice==='reed'){
        answer.push(pitch);
        levels.push(gain);
      }
    },time,bar,'water',5);
    if(bar<48)expect(next-time).toBeCloseTo(.424*6);
    time=next;
  }
  expect(flute.slice(0,4)).toEqual([76,74,72,69]);
  expect(answer).toEqual([76,74,72,69,67,72,69,65,64,62,60,64,65,62]);
  expect(Math.max(...levels)/Math.min(...levels)).toBeGreaterThan(1.7);
});

it('keeps the violin in the middle of the ensemble and allows whole phrases without it',()=>{
  for(const air of ['crossing','water','upland','quay'] as const){
    let entries=0;
    for(let bar=0;bar<bars;bar++){
      const parts=new Set<string>();
      unfold((pitch,start,len,gain,voice)=>{
        parts.add(voice);
        if(voice==='violin'){
          expect(pitch).toBeGreaterThanOrEqual(55);
          expect(pitch).toBeLessThan(69);
          expect(len).toBeGreaterThan(1);
          expect(gain).toBeLessThan(.035);
        }
      },0,bar,air,4);
      if(parts.has('violin')){
        entries++;
        expect(parts.has('harp')&&parts.has('cello')).toBe(true);
        expect(bar).toBeGreaterThanOrEqual(8);
      }
    }
    expect(entries).toBeGreaterThan(0);
    expect(entries).toBeLessThan(bars/3);
  }
});
