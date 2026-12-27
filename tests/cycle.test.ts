import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {readCycle,sequencer,listeningPlan} from '../src/audio/cycle.ts';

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

it('spaces all six complete movements and leaves silence for the landscape',()=>{
  for(const draw of [0,.21,.4,.58,.78,.99999]){
    const plan=listeningPlan(cycle,()=>draw);
    const coverage=cycle.duration/plan.duration;
    expect(coverage).toBeGreaterThan(.26);
    expect(coverage).toBeLessThan(.4);
    expect(new Set(plan.sections.map(p=>p.movement)).size).toBe(6);
    for(const [i,p] of plan.sections.entries()){
      const notes=cycle.notes.slice(p.start,p.stop);
      expect(notes[0].at).toBeCloseTo(p.from,6);
      expect(Math.max(...notes.map(n=>n.at+n.duration))-p.from).toBeLessThanOrEqual(p.end-p.at+1e-6);
      expect((plan.sections[i+1]?.at??plan.duration)-p.end).toBeGreaterThanOrEqual(359.99);
    }
    const last=plan.sections.at(-1)!.movement;
    expect(listeningPlan(cycle,()=>draw,last).sections[0].movement).not.toBe(last);
  }
});

it('schedules only the active movement, tapers attacks and survives a pause in silence',()=>{
  const played:{at:number;gain:number}[]=[];
  const update=sequencer(cycle,(_,at,__,gain)=>played.push({at,gain}),()=>0);
  const [a,b]=listeningPlan(cycle,()=>0).sections;
  update(0,11);expect(played).toHaveLength(0);
  update(11,a.end-11);
  expect(played).toHaveLength(a.stop);
  const straight:number[]=[];
  sequencer(cycle,(_,at,__,gain)=>straight.push(gain))(0,a.end-a.at);
  expect(played[0].gain).toBeLessThan(straight[0]*.1);
  expect(played[200].gain).toBe(straight[200]);
  expect(played.at(-1)!.gain).toBeLessThan(straight.at(-1)!*.1);
  update(a.end+30,b.at-a.end);
  expect(played).toHaveLength(a.stop);
  update(b.at+30);
  expect(played[a.stop].at).toBeCloseTo(b.at+30+.07,5);
});
