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

it('gives each air its own plain opening without extra grace notes',()=>{
  const phrases=new Set<string>();
  for(const air of ['crossing','water','upland','quay'] as const){
    let at=0;
    const line:number[]=[];
    let cuts=0;
    for(let bar=0;bar<8;bar++){
      at=unfold((m,start,len,amp,voice)=>{
        if(voice!=='flute')return;
        if(len<.09)cuts++;
        line.push(m);
      },at,bar,air,0);
    }
    expect(cuts).toBe(0);
    expect(line.at(-1)).toBe(62);
    phrases.add(line.join(','));
  }
  expect(phrases.size).toBe(4);
});

it('keeps the original water rhythm through every handoff without changing tempo',()=>{
  const original=[[76,3,74,3],[72,3,69,2,65,1],[67,3,69,2,72,1],[70,4],
    [77,3,76,2,74,1],[72,3,69,3],[64,3,67,2,64,1],[62,5]];
  const beat=.424;
  let at=0;
  for(let bar=0;bar<48;bar++){
    const section=Math.floor(bar/8),i=bar%8,melody:number[]=[];
    let t=0;
    const end=unfold((pitch,start,len,_,voice)=>{
      if(section===2&&voice!=='cello'){
        expect(voice).toBe('whistle');
        expect(pitch).toBeGreaterThanOrEqual(74);
        expect(pitch).toBeLessThanOrEqual(84);
      }
      if(![1,4,5].includes(section))return;
      if(voice==='cello')expect(len).toBeGreaterThan(11*beat);
      if(section!==4&&i<4)expect(voice).not.toBe('harp');
      if(voice!==(section===4?'harp':'flute'))return;
      expect(start).toBeCloseTo(at+t);
      melody.push(pitch,Math.round(len/beat));
      t+=len;
    },at,bar,'water',5);
    expect(end-at).toBeCloseTo(6*beat);
    if([1,4,5].includes(section))expect(melody).toEqual(original[i]);
    at=end;
  }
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
        expect(parts.has('cello')&&(parts.has('harp')||parts.has('flute'))).toBe(true);
        expect(bar).toBeGreaterThanOrEqual(8);
      }
    }
    expect(entries).toBeGreaterThan(0);
    expect(entries).toBeLessThan(bars/3);
  }
});
