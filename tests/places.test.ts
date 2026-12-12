import {expect,it} from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {layoutPlaces} from '../src/ring/places';
import {parseWorld,sampleField} from '../src/ring/field';
import {layoutVillages} from '../src/ring/villages';
import {Masonry} from '../src/ring/masonry';
import {reservoir,upperBend,seats} from '../src/ring/country';
import {blank,fieldStops,matched,households,visit,has,trace,reflections} from '../src/game/journey';
const w=parseWorld(zlib.inflateSync(fs.readFileSync('src/assets/world.bin')),JSON.parse(fs.readFileSync('src/assets/places.json','utf8')));
const ground=(s:number,z:number)=>sampleField(w.height,s,z);
it('ships the authored sites against the same loaded terrain and keeps both shores of Linden',()=>{
  expect(w.places).toEqual(layoutPlaces(w).places);expect(new Set(w.places.map(p=>p.id)).size).toBe(w.places.length);
  expect(w.towns).toEqual(seats);
  for(const p of w.places)expect(p.h).toBeCloseTo(ground(p.s,p.z),4);
  expect(sampleField(w.water,reservoir.s,reservoir.z)-ground(reservoir.s,reservoir.z)).toBeCloseTo(3.71,1);
  expect(ground(upperBend.s,upperBend.z)).toBeGreaterThan(255);
});
it('keeps a public house facing the green of every settlement',()=>{
 const v=layoutVillages(w);expect(v).toHaveLength(8);
 for(const t of v){const q=t.houses.find(h=>h.room)!;expect(q.floor-ground(q.s,q.z+5)).toBeLessThan(.51); expect(t.houses.length).toBeGreaterThan(4);}
});
it('allows a traveller below a bridge and catches one approaching from above',()=>{
 const m=new Masonry();m.add(12800,-140,34,170,269,272,false,true);
 expect(m.support(12800,-170,271.7)).toBe(272);expect(m.support(12800,-170,159)).toBe(-Infinity);
 expect(m.push(12800,-170,160,.32,1.8)).toEqual([12800,-170]);expect(m.support(4500,0,23)).toBe(-Infinity);
 m.bridge=true;expect(m.support(4500,0,23)).toBe(22.1);
});
it('binds either route and permits restoring the households after the ending',()=>{
 const stops=fieldStops(w.places,ground);
 for(const route of [['well','bend','house5'],['house5','bend','well'],['bend','house5','well']]){
   const book=blank(),go=(id:string)=>visit(book,stops.find(p=>p.id===id)!);
   go('house0');expect(has(book,'bound')).toBe(false);route.forEach(go);expect(matched(book)).toBe(true);
   expect(trace(book)).toBe(true);expect(trace(book)).toBe(false);go('house0');expect(has(book,'bound')).toBe(true);expect(households(book)).toBe(false);
   go('deed');go('names');expect(households(book)).toBe(true);
 }
});

it('makes the marginal histories independent of route and keeps the evidence local',()=>{
 const stops=fieldStops(w.places,ground);
 for(const ids of [['hinge','pass'],['pass','hinge'],['grove','beam'],['queen','house4'],['locks','measure']]){
   const book=blank();expect(trace(book)).toBe(false);
   for(const id of ids)visit(book,stops.find(q=>q.id===id)!);
   expect(reflections(book)).toHaveLength(1);expect(has(book,'bound')).toBe(false);
 }
});
