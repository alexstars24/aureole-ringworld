import { blank } from '../src/game/shelf.ts';
import {expect,it} from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {layoutPlaces} from '../src/ring/places';
import {parseWorld,sampleField} from '../src/ring/field';
import {layoutVillages} from '../src/ring/villages';
import {CIRC,NX,NZ} from '../src/ring/const';
import {roadAt} from '../src/ring/trails';
import {Masonry} from '../src/ring/masonry';
import {reservoir,upperBend,seats,valley} from '../src/ring/country';
import {fieldStops,matched,households,visit,has,trace,reflections,recollection} from '../src/game/journey';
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
 for(const t of v){const q=t.houses.find(h=>h.room&&!h.room.fit)!;expect(q.floor-ground(q.s,q.z+5)).toBeLessThan(.51); expect(t.houses.length).toBeGreaterThan(4);}
});
it('allows a traveller below a bridge and catches one approaching from above',()=>{
 const m=new Masonry();m.add(12800,-140,34,170,269,272,false,true);
 expect(m.support(12800,-170,271.7)).toBe(272);expect(m.support(12800,-170,159)).toBe(-Infinity);
 expect(m.push(12800,-170,160,.32,1.8)).toEqual([12800,-170]);expect(m.support(4500,0,23)).toBe(-Infinity);
 m.bridge=true;expect(m.support(4500,0,23)).toBe(22.1);
});
it('supports both mill approaches before release and only opens the centre after the leaves meet',()=>{
 const m=new Masonry();
 for(const side of [1,-1]){
   expect(m.support(4500,side*32,22)).toBe(22.1);
   expect(m.support(4500,side*32,19)).toBe(-Infinity);
   expect(Math.abs(m.push(4500,side*26.1,22.1,.3,1.7)[1])).toBeGreaterThan(26.3);
   expect(m.push(4500,side*26,17,.3,1.7)[1]).toBe(side*26);
 }
 m.release();expect(m.advance(0)).toBe(false);expect(m.advance(1)).toBe(true);
 expect(m.support(4500,0,22)).toBe(-Infinity);
 m.release();expect(m.advance(1)).toBe(false);expect(m.advance(.016)).toBe(false);expect(m.support(4500,0,22)).toBe(22.1);
 expect(m.push(4500,26,22.1,.3,1.7)[1]).toBe(26);
});
it('keeps the space above both hinges and the boat lane clear during repeated lifts',()=>{
 const m=new Masonry();
 for(let cycle=0;cycle<2;cycle++){
   for(const side of [-1,1]){
     expect(m.push(4500,26*side,38,.3,1.8)).toEqual([4500,26*side]);
     expect(m.eyeGap(4500,26*side,38,.2)).toBeGreaterThan(0);
     expect(m.push(4500,21*side,22.1,.3,1.8)).toEqual([4500,21*side]);
     const y=22.1+Math.tan(m.leafAngle)*5;
     expect(m.eyeGap(4500,21*side,y,.2)).toBeLessThan(0);
     expect(m.push(4500,21*side,y-.7,.3,1.8)[1]).not.toBe(21*side);
   }
   m.release();
   for(let frame=0;frame<125;frame++){
     m.advance(1/60);
     for(const z of [-8,8]){
       expect(m.soffit(4500,z,17)).toBeGreaterThan(20);
       expect(m.push(4500,z,17,.4,1.9)).toEqual([4500,z]);
     }
   }
   expect(m.bridge).toBe(true);
   expect(m.support(4500,0,22.1)).toBeCloseTo(22.1);
   m.requestLift();expect(m.admitting).toBe(false);
   expect(m.advance(2,true)).toBe(false);expect(m.bridge).toBe(true);
   m.requestLift();expect(m.admitting).toBe(true);
   m.requestLift();expect(m.advance(2)).toBe(true);
   expect(m.bridge).toBe(false);
   expect(m.support(4500,0,22.1)).toBe(-Infinity);
 }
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

it('keeps the baked road profile dry and graded through all town edges and the seam',()=>{
 let z=roadAt(0),h=ground(0,z),maxGrade=0,maxDepth=-Infinity;
 for(let s=2;s<=CIRC;s+=2){
   const next=roadAt(s),y=ground(s,next);
   maxGrade=Math.max(maxGrade,Math.abs(y-h)/Math.hypot(2,next-z));
   maxDepth=Math.max(maxDepth,sampleField(w.water,s,next)-y);
   z=next;h=y;
 }
 expect(maxGrade).toBeLessThan(.45);expect(maxDepth).toBeLessThan(.3);
});
it('connects all road boards to local evidence from either direction without advancing the survey',()=>{
 const stops=fieldStops(w.places,ground),boards=stops.filter(p=>p.id.startsWith('way'));
 expect(new Set(boards.map(q=>q.story.title)).size).toBe(11);
 for(const stop of stops)for(const lead of stop.leads??[])expect(stops.some(q=>q.id===lead)).toBe(true);
 for(const board of boards){
   // The first lead can be a nearby landmark. Only one of the suggested
   // destinations has to complete this particular pair of observations.
   const peer=stops.find(q=>board.leads!.includes(q.id)&&reflections({...blank(),ink:[q.id,board.id]}).length===1);
   expect(peer,board.id).toBeDefined();
   const read=(order:typeof stops)=>{
     const b=blank();for(const stop of order)visit(b,stop);visit(b,board);
     expect(b.ink).toHaveLength(2);expect(matched(b)).toBe(false);
     const notes=reflections(b);expect(notes).toHaveLength(1);return notes[0].title;
   };
   expect(read([peer!,board])).toBe(read([board,peer!]));
 }
});

it('records a reply only when the traveller actually goes back to speak',()=>{
 const stops=fieldStops(w.places,ground),book=blank();
 const stop=(id:string)=>stops.find(q=>q.id===id)!;
 const miller=stop('talk1'),first=visit(book,miller);
 visit(book,stop('mill'));expect(recollection(book,miller)).toEqual(first);
 const reply=visit(book,miller);expect(reply.body).not.toBe(first.body);
 expect(recollection(book,miller)).toMatchObject({body:first.body,aside:reply.body});
 expect(visit(book,miller)).toEqual(reply);
 const other=blank();visit(other,stop('mill'));expect(visit(other,miller)).toEqual(reply);
 expect(recollection(other,miller)).toEqual(reply);
});

it('joins both estuary banks across the entire wrap, not just the graded road',()=>{
  let worst=0;
  for(let y=0;y<NZ;y++){
    const i=y*NX;
    worst=Math.max(worst,Math.abs(w.height[i]-w.height[i+NX-1]));
  }
  expect(worst).toBeLessThan(1.5);
});
it('reserves long low banks for walking and real high relief at the divide',()=>{
  // Measure relief over the surrounding 200 m, not height above sea level:
  // the nearly flat reservoir shore is over 250 m above the sea.
  const regions=Array.from({length:8},()=>({dry:0,low:0,steep:0,water:0}));
  for(let s=0;s<CIRC;s+=40)for(let z=-1100;z<=1100;z+=40){
    const r=regions[Math.floor(s/3000)];
    if(sampleField(w.water,s,z)>ground(s,z)){r.water++;continue;}
    r.dry++;
    let a=Infinity,b=-Infinity;
    for(let u=-100;u<=100;u+=20)for(let v=-100;v<=100;v+=20){
      const h=ground(s+u,z+v);a=Math.min(a,h);b=Math.max(b,h);
    }
    if(b-a<25)r.low++;
    if(b-a>100)r.steep++;
  }
  const fraction=(key:'steep'|'low')=>regions.reduce((n,r)=>n+r[key],0)/regions.reduce((n,r)=>n+r.dry,0);
  expect(fraction('low')).toBeGreaterThan(.54);
  expect(fraction('steep')).toBeLessThan(.115);
  // A white summit above the pasture, not a quota for mountain slopes.
  expect(ground(10858,-1162)).toBeGreaterThan(450);
  expect(ground(10858,-1162)).toBeLessThan(660);
  expect(ground(10500,-440)).toBeLessThan(210);
  expect(regions[3].steep/regions[3].dry).toBeLessThan(.29);
  for(const i of [1,7])expect(regions[i].low/regions[i].dry).toBeGreaterThan(.65);
  expect(regions[7].water).toBeGreaterThan(regions[7].dry*.24);
});

it('keeps a continuous deep channel below the two shoulders of the Narrows',()=>{
  let shallowest=Infinity;
  for(let s=7660;s<=8210;s+=2){
    const {centre}=valley(s);
    for(let dz=-6;dz<=6;dz+=2){
      const z=centre+dz;
      shallowest=Math.min(shallowest,sampleField(w.water,s,z)-ground(s,z));
    }
  }
  expect(shallowest).toBeGreaterThan(2);
  const shoulder=(s:number)=>{
    const {centre,level}=valley(s);
    // Measure the skyline along a transect. The ridge bends across
    // the strip and each summit sits a different distance inland.
    let high=0;
    for(let z=300;z<=580;z+=4)high=Math.max(high,ground(s,centre+z)-level);
    return high;
  };
  const saddle=shoulder(7940);
  expect(saddle).toBeGreaterThan(120);
  expect(Math.min(shoulder(7800),shoulder(8050))-saddle).toBeGreaterThan(100);
});
