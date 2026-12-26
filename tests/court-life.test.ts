import {it,expect} from 'vitest';
import {seats} from '../src/ring/country.ts';
import {courtSite} from '../src/ring/sky-islands.ts';
import {archive,wingRise,wingStair} from '../src/ring/court-life.ts';
import {townsfolk} from '../src/ring/townsfolk.ts';
import {conversation} from '../src/ring/conversation.ts';
import {Masonry} from '../src/ring/masonry.ts';
import {household} from '../src/ring/rooms.ts';
import type {House,Village} from '../src/ring/villages.ts';
import {Builder} from '../src/render/masonry-kit.ts';
import {palace} from '../src/render/palace.ts';

const site=courtSite();
const masonry=new Masonry();
palace(new Builder(masonry),masonry,()=>{},()=>{});

it('keeps eight public cases on the dry side, reachable from the aisle',()=>{
  expect(archive.map(q=>q.name)).toEqual(seats.map(q=>q.name));
  expect(new Set(archive.map(q=>q.entry)).size).toBe(8);
  for(const q of archive){
    expect(masonry.eyeGap(q.s,q.z+1.48,q.h+1.58,.34)).toBeGreaterThan(0);
    expect(masonry.eyeGap(q.s,q.z-.78,q.h+1.58,.34)).toBeLessThan(0);
  }
  for(const side of [-1,1]){
    const z=site.z+side*wingStair.z;
    expect(masonry.support(site.s+wingStair.to-2,z,site.h+wingRise)).toBe(site.h+wingRise);
  }
});

it('retains a street clock from before the four lodgings and keeps their work off the valley floor',()=>{
  // A small legacy address book still exercises the real assignment and
  // route hash, including the delivery reservations on the old street.
  const villages=seats.map((site,index)=>{
    const q:House={s:site.s+17,z:site.z+21,heading:0,w:8,d:7,floor:1.14,ground:1,
      seed:.29,loft:false,round:false,stilts:0};
    q.room=household(q,'cottage',1);
    return {site,index,houses:[q],well:[site.s-5.8,site.z+2]} as Village;
  });
  const run=(m:Masonry)=>townsfolk(villages,()=>1,m,()=>0);
  const legacy=run(new Masonry());
  for(let i=0;i<63;i++)legacy.step(.1,0,0);
  const save=legacy.remember(),now=run(masonry);
  expect(now.restore(save)).toBe(true);
  expect(now.remember().people.slice(0,save.people.length)).toEqual(save.people);
  expect(now.restore({...save,people:save.people.slice(1)})).toBe(false);
  const staff=now.people.slice(save.people.length);
  expect(staff.map(w=>w.post)).toEqual(['scribe','scribe','steward','steward']);
  // Sample at boot height on the upper court, including the hall piers.
  for(const {homeLife:home} of staff)for(const {path} of home.trips){
    for(let i=home.porch.path.length;i<path.length;i++){
      const [a,b]=path[i-1],[x,y]=path[i],n=Math.ceil(Math.hypot(x-a,y-b)*4);
      for(let j=1;j<=n;j++){
        const s=a+(x-a)*j/n,z=b+(y-b)*j/n;
        const [u,v]=masonry.push(s,z,site.h,.23,1.72);
        if(Math.hypot(s-u,z-v)>.001)throw Error('Blocked staff route at '+s+', '+z);
      }
    }
  }
  const working=new Set(),asleep=new Set();
  for(let i=0;i<4100;i++){
    now.step(.1,0,0,0,false,i*.1,undefined,+(i>2200));
    for(const w of staff){
      if(now.footHeight(w)<site.h)throw Error('Fell from the service lane');
      if(w.task==='tally')working.add(w);
      if(w.sleep===1)asleep.add(w);
    }
  }
  expect(working.size).toBe(4);
  expect(asleep.size).toBe(4);
  const night=now.remember();
  expect(now.restore(night)).toBe(true);
  now.step(.1,0,0,0,false,410,undefined,1);
  for(const w of staff)expect([w.s,w.z]).toEqual(w.homeLife.pillow);
  const host=staff[0];
  const advance=(ticks:number)=>{for(let i=0;i<ticks;i++)now.step(.1,0,0,0,false,411+i*.1,undefined,1);};
  now.wake(host);advance(4);
  expect(host.sleep).toBeGreaterThan(0);
  expect(host.sleep).toBeLessThan(1);
  advance(8);
  expect(host.sleep).toBe(0);
  expect(staff.slice(1).every(w=>w.sleep===1)).toBe(true);
  now.guestOf=host;
  advance(400);
  expect(host.sleep).toBe(0);
  expect(host.t).toBe(0);
  now.guestOf=null;
  advance(300);
  expect(host.sleep).toBe(1);
  now.wake(host);
  advance(450);
  expect(host.sleep).toBe(1);
  now.guestOf=host;
  expect(now.restore(night)).toBe(true);
  expect(now.guestOf).toBeNull();
  expect(host.bedWait).toBe(0);
  for(let i=0;i<150;i++)now.step(.1,0,1,0,false,411+i*.1,undefined,0);
  expect(staff.every(w=>w.sleep===0)).toBe(true);
  expect(conversation(staff[0],false).topics[0][0]).toBe('Which copy counts?');
  expect(conversation(staff[2],false).topics[0][0]).toBe('Why set a place so late?');
});
