import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {readCycle,sequencer} from '../src/audio/cycle.ts';

const cycle=readCycle(readFileSync('src/assets/score/bellhaven.mid'));
it('preserves the supplied conductor, instruments and all paired notes',()=>{
  expect(cycle.tempos.map(t=>Math.round(t.at))).toEqual([0,192,384,624,816,1040]);
  expect(cycle.notes.length).toBe(13267);
  expect(new Set(cycle.notes.map(n=>n.program)).size).toBe(8);
  expect(cycle.duration).toBeCloseTo(1440,1);
});
it('plays each note exactly once across a long pause and a repeat',()=>{
  const played:number[]=[];
  const update=sequencer(cycle,(_,time)=>played.push(time));
  update(0);const n=played.length;
  update(70);
  expect(played.length).toBe(cycle.notes.filter(note=>note.at<.77).length);
  for(let i=1;i<=14400;i++)update(70+i/10);
  expect(played[n]).toBeGreaterThan(70);
  expect(played[cycle.notes.length]-played[0]).toBeCloseTo(cycle.duration+70-.42+.035,5);
  expect(played.every((t,i)=>!i||t>=played[i-1])).toBe(true);
});
