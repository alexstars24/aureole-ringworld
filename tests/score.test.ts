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

it('keeps the flute contour, breathes over the cello and answers in a lower register',()=>{
  const flute:number[]=[],answer:number[]=[],levels:number[]=[],breaths:number[]=[];
  let time=0,shortest=Infinity,droneEnd=0;
  for(let bar=0;bar<bars;bar++){
    const river=(bar>=8&&bar<16)||(bar>=40&&bar<48);
    let windEnd=0;
    const next=unfold((pitch,start,len,gain,voice,_,taper)=>{
      if(voice==='whistle'||voice==='reed')windEnd=start+len;
      if(bar>=8&&bar<16&&voice==='whistle'){
        flute.push(pitch);
        levels.push(gain);
        shortest=Math.min(shortest,len);
      }
      if(taper)breaths.push(bar);
      if(bar>=40&&bar<48&&voice==='reed')answer.push(pitch);
      if(river&&bar%8<4)expect(voice).not.toBe('harp');
      if(river&&voice==='cello'){
        if(bar%8<4)expect(pitch).toBe(38);
        droneEnd=start+len;
      }
    },time,bar,'water',5);
    if(river){
      expect(windEnd).toBeLessThanOrEqual(next+1e-8);
      if(bar%2===0)expect(droneEnd).toBeGreaterThan(next+1);
      else expect(droneEnd).toBeCloseTo(next-.06);
      if(bar%4===3)expect(next-time).toBeGreaterThan(.424*6);
    }
    time=next;
  }
  expect(flute).toEqual([76,74,72,69,65,67,69,72,70,77,76,74,72,69,64,67,64,62]);
  expect(shortest).toBeLessThan(.24);
  expect(breaths).toEqual([11,15,43,47]);
  expect(answer.slice(0,3)).toEqual([57,62,65]);
  expect(Math.max(...answer)).toBeLessThan(70);
  expect(answer).toContain(59);
  expect(answer.at(-1)).toBe(62);
  expect(Math.max(...levels)/Math.min(...levels)).toBeGreaterThan(2);
});

it('fits both dance ornaments inside the pulse and returns the borrowed time',()=>{
  let at=0;
  const grace:number[]=[];
  for(let bar=0;bar<32;bar++){
    at=unfold((pitch,_,len,_g,v)=>{
      if(bar>=24&&v==='whistle'&&len<.09)grace.push(pitch);
    },at,bar,'water',5);
    if(bar===15||bar===23)expect(at).toBeCloseTo((bar+1)*6*.424);
  }
  expect(grace).toEqual([76,77]);
  expect(at).toBeCloseTo((24+8*.86)*6*.424);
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
      if(bar>=16&&bar<24)expect(parts.has('harp')).toBe(false);
      if(parts.has('violin')){
        entries++;
        expect(parts.has('cello')&&(parts.has('harp')||parts.has('whistle')||parts.has('reed'))).toBe(true);
        expect(bar).toBeGreaterThanOrEqual(8);
      }
    }
    expect(entries).toBeGreaterThan(0);
    expect(entries).toBeLessThan(bars/3);
  }
});
