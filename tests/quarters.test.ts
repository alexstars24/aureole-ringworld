import { blank } from '../src/game/shelf.ts';
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { parseWorld, sampleField } from '../src/ring/field.ts';
import { layoutVillages } from '../src/ring/villages.ts';
import { quarters, onPlot } from '../src/ring/quarters.ts';
import { roadAt } from '../src/ring/trails.ts';
import { seats } from '../src/ring/country.ts';
import { footways } from '../src/ring/footways.ts';
import { homes } from '../src/ring/homes.ts';
import { Masonry } from '../src/ring/masonry.ts';
import { pushRoom, roofHeight, roomLocal } from '../src/ring/rooms.ts';
import { fieldStops, nearest, reflections, visit } from '../src/game/journey.ts';
import { bearing } from '../src/audio/spatial.ts';
import { acoustics } from '../src/audio/landscape.ts';

const world=parseWorld(inflateSync(readFileSync('src/assets/world.bin')),
  JSON.parse(readFileSync('src/assets/places.json','utf8')));
const villages=layoutVillages(world);
const stops=fieldStops(world.places,(s,z)=>sampleField(world.height,s,z));

it('keeps separate yards and a drive through all eight greens',()=>{
  expect(quarters.map(v=>v.length)).toEqual([69,6,6,6,60,8,6,6]);
  for(const [i,plots] of quarters.entries()){
    const t=seats[i];
    for(let x=-13;x<=13;x++)expect(roadAt(t.s+x)).toBeCloseTo(t.z,3);
    for(const [index,p] of plots.entries()){
      for(const other of plots.slice(index+1)){
        const gap=Math.max(Math.abs(p.s-other.s)-(p.w+other.w)/2,Math.abs(p.z-other.z)-(p.d+other.d)/2);
        expect(gap).toBeGreaterThan(1.5);
      }
      for(let x=-p.w/2;x<=p.w/2;x++)expect(onPlot(p,p.s+x,roadAt(p.s+x),2)).toBe(false);
    }
  }
});

it('keeps street lanterns and their arms outside all houses, including open rooms', () => {
  for (const v of villages) {
    expect(v.lanterns.length).toBeGreaterThan(0);
    for (const { s, z } of v.lanterns) {
      for (const h of v.houses) {
        const [x, y] = roomLocal(h, s, z);
        expect(Math.max(Math.abs(x) - h.w / 2, Math.abs(y) - h.d / 2)).toBeGreaterThanOrEqual(1.2);
      }
      expect(quarters[v.index].some(p => onPlot(p, s, z, 1))).toBe(false);
    }
  }
});

it('retains walking routes clear of oblique house corners even when stepping aside', () => {
  for (const v of villages) {
    const routes = footways(v, (s,z) => sampleField(world.height,s,z) >= sampleField(world.water,s,z));
    expect(routes.length).toBeGreaterThanOrEqual(2);
    let gap = Infinity;
    for (const path of routes) for (let i = 1; i < path.length; i++) {
      const [s,z] = path[i - 1], dx = path[i][0] - s, dz = path[i][1] - z;
      const n = Math.ceil(5 * Math.hypot(dx,dz));
      for (let j = 0; j <= n; j++) {
        const a = s + dx*j/n, b = z + dz*j/n;
        for (const h of v.houses) {
          const [x,y] = roomLocal(h,a,b);
          gap = Math.min(gap, Math.max(Math.abs(x)-h.w/2, Math.abs(y)-h.d/2));
        }
      }
    }
    expect(gap).toBeGreaterThanOrEqual(1.55);
  }
});

it('fits the two open doors to the ground and protects the aisle and the page inside',()=>{
  const plans=new Set<string>();
  for(const v of villages){
    const rooms=v.houses.filter(h=>h.room&&!h.room.fit);
    expect(rooms).toHaveLength(2);
    for(const h of rooms){
      const room=h.room!;
      expect(Math.abs(h.floor-sampleField(world.height,h.s,h.z+5))).toBeLessThan(.44);
      for(const z of [-2,-1,0,1,2,3,4])expect(pushRoom(h,0,z,.37,0,1.8)).toEqual([0,z]);
      if(!room.domestic)continue;
      plans.add(JSON.stringify(room.furniture));
      const home=homes[v.index];
      expect([h.s,h.z,room.name]).toEqual([home.s,home.z,home.name]);
      expect(nearest(stops,{s:h.s,z:h.z-1,yaw:0,h:h.floor},blank())?.id).toBe('home'+v.index);
      expect(nearest(stops,{s:h.s,z:h.z-1,yaw:0,h:h.floor+5},blank())?.id).not.toBe('home'+v.index);
    }
  }
  expect(plans.size).toBe(8);
});

it('links household pages to independent sources in either order without advancing the main survey',()=>{
  for(const [i,other] of ['ballad','way1','beam','deed','queen','names','house6','way6'].entries()){
    const read=(ids:string[])=>{
      const book=blank();
      for(const id of ids)visit(book,stops.find(q=>q.id===id)!);
      expect(book.ink).toHaveLength(2);
      const notes=reflections(book);expect(notes).toHaveLength(1);return notes[0];
    };
    expect(read(['home'+i,other])).toEqual(read([other,'home'+i]));
  }
});

it('lands on pitched roofs rather than their wall tops, without closing the boat channel',()=>{
  const masonry=new Masonry();masonry.add(22541,-109,16,36,7,12,false,true,5);
  expect(masonry.support(22541,-109,14)).toBe(12);
  expect(masonry.support(22545,-109,10)).toBe(9.5);
  expect(masonry.support(22541,-109,3)).toBe(-Infinity);
  expect(masonry.push(22541,-109,3,.3,1.8)).toEqual([22541,-109]);
  for(const v of villages){
    const h=v.houses.find(q=>q.room?.fit)!;
    expect(roofHeight(h,v.style,0,0)).toBeGreaterThan(roofHeight(h,v.style,0,h.d*.4));
    expect(roofHeight(h,v.style,h.w,0)).toBe(-Infinity);
  }
});

it('changes contact sound on material boundaries, even with a high orbit camera',()=>{
  const surface=(s:number,z:number,h:number,swim=false,canopy=0)=>acoustics({s,z,h,mode:swim?'swim':'ground',groundS:0,groundZ:0},0,
    ()=>({ground:h,canopy,paved:false})).surface;
  expect(surface(1530,-590,27.18)).toBe('wool');expect(surface(1528,-590,27.18)).toBe('wood');
  expect(surface(1500,-495,14)).toBe('stone');expect(surface(1500,-428,4.1)).toBe('wood');
  expect(surface(1500,-428,0,true)).toBe('water');expect(surface(1230,-719,130,false,.8)).toBe('needles');
  expect(surface(1240,-776,470)).toBe('snow');expect(surface(1200,-672,17)).toBe('grass');
});

it('shares the dry grass front with footsteps but not paving or water',()=>{
  const at=(s:number,paved=false)=>acoustics({s,z:778,h:205,mode:'ground',groundS:0,groundZ:0},3,
    ()=>({ground:205,canopy:0,paved})).straw;
  expect(at(10380)).toBeGreaterThan(.99);
  expect(at(9140)).toBe(0);
  expect(at(10380,true)).toBe(0);
  expect(acoustics({s:10380,z:778,h:205,mode:'swim',groundS:0,groundZ:0},3).straw).toBe(0);
});

it('places a call by the body across the seam, overhead and after a turn',()=>{
  const ear={s:23998,z:0,h:2,yaw:0};
  const bird={s:2,z:3,h:2};
  expect(bearing(ear,bird).dist).toBeCloseTo(5,2);
  expect(bearing(ear,bird).pan).toBeCloseTo(.6,2);
  ear.yaw=Math.PI;
  expect(bearing(ear,bird).pan).toBeCloseTo(-.6,2);
  expect(bearing(ear,{...ear,h:100}).pan).toBeCloseTo(0);
});
