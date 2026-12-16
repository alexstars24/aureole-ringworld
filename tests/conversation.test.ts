import { expect, it } from 'vitest';
import type { Walker } from '../src/ring/townsfolk.ts';
import type { House } from '../src/ring/villages.ts';
import { StreetTalk, conversation, givenName } from '../src/ring/conversation.ts';
import { acrossWall } from '../src/game/reach.ts';
import { household } from '../src/ring/rooms.ts';

const neighbour=(task='visit',s=0)=>({
  s,z:0,height:0,task,pause:5,wave:0,sleep:0,saying:0,seed:.78,
  v:{index:0},trip:{stop:'visit'},homeLife:{index:1},
} as Walker);

it('only starts an audible exchange if the two neighbours meet, and never replays it on return',()=>{
  const t=new StreetTalk(),v=neighbour(),h=neighbour('answer',1.26);
  t.step(.1,v);v.pause=4.9;
  t.exchange(v,undefined,.1);expect(t.onsets).toHaveLength(0);
  t.exchange(v,h,.1);expect(t.onsets).toEqual([{w:v,kind:'call'}]);
  t.step(.1,v);v.pause=3.51;t.exchange(v,h,.1);
  expect(t.onsets).toEqual([{w:h,kind:'reply'}]);
  t.step(.1,null);v.pause=1.6;t.exchange(v,h,.1);
  expect(t.onsets).toHaveLength(0);
  t.step(.1,v);v.pause=1.5;t.exchange(v,h,.1);
  expect(t.onsets).toHaveLength(0);
});

it('waits for a voice to finish, addresses just that person and lets them go',()=>{
  const t=new StreetTalk(),v=neighbour(),h=neighbour('answer',1.26);
  v.saying=.35;t.greet(v);t.step(.1,v);expect(v.wave).toBe(0);
  v.saying=0;t.step(.1,v);
  expect(v.wave).toBeGreaterThan(0);expect(t.onsets[0].kind).toEqual('hello');
  t.talk(h,false);expect(t.active).toBeNull();t.talk(v,false);
  expect(t.active?.person).toBe(v);
  const topics=t.active!.topics.slice();
  t.ask(1);expect(t.active?.line).toEqual(topics[1][1]);expect(t.active?.topics.length).toBe(2);
  v.pause=3.51;t.step(.1,v);t.exchange(v,h,.1);expect(t.onsets).toHaveLength(0);
  t.step(.1,{s:-5,z:0});expect(t.active).toBeNull();expect(t.greeted).toBeNull();
  h.task='rest';t.greet(h);expect(t.greeted).toBeNull();
});

it('local questions vary by street, household errand, trade, load and bridge position',()=>{
  const w=neighbour('mill');
  expect(conversation(w,true).line).not.toBe(conversation(w,false).line);
  w.cargo=2;expect(conversation(w,false).line).toContain('bucket');
  const questions=new Set<string>();
  for(let i=0;i<8;i++){
    w.v.index=i;
    expect(new Set(Array.from({length:54},(_,n)=>givenName(i,n))).size).toBe(54);
    for(let n=0;n<4;n++){
      w.homeLife.index=n;
      questions.add(conversation(w,false).topics[1][0]);
    }
  }
  expect(questions.size).toEqual(32);
});

it('an open doorway passes sound and greetings, a blind wall does not',()=>{
  for(const round of [true,false]){
    const q={s:80,z:0,heading:0,floor:0,w:6,d:6,seed:.31,round} as House;
    q.room=household(q,'cottage',0);
    expect(acrossWall([q],84,0,1.5,82,0,1.5)).toBe(false);
    expect(acrossWall([q],76,0,1.5,78,0,1.5)).toBe(true);
    expect(acrossWall([q],80,-4,1.5,80,-2,1.5)).toBe(true);
  }
});
