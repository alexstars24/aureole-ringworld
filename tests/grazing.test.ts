import { expect,it } from 'vitest';
import fs from 'node:fs'; import zlib from 'node:zlib';
import { grazing } from '../src/ring/grazing.ts';
import { parseWorld,sampleField } from '../src/ring/field.ts';
import { CIRC, HW } from '../src/ring/const.ts';
const world=parseWorld(zlib.inflateSync(fs.readFileSync('src/assets/world.bin')),JSON.parse(fs.readFileSync('src/assets/places.json','utf8')));
it('seeds repeatable, uneven grounds and respects habitat, rim and local exclusions',()=>{
  const allow=(s:number,z:number)=>world.towns.every(t=>Math.hypot(s-t.s,z-t.z)>t.r+20);
  const forest=(s:number,z:number)=>s>7000 && s<8700 && z>0?1:0;
  const {grounds,safe}=grazing(world,forest,allow);
  expect(grazing(world,forest,allow).grounds).toEqual(grounds);
  expect(new Set(grounds.map(g=>Math.floor(g.s/(CIRC/8)))).size).toBe(8);
  for(const g of grounds){expect(safe(g.s,g.z)).toBe(true);expect(sampleField(world.water,g.s,g.z)).toBeLessThan(sampleField(world.height,g.s,g.z));}
  expect(safe(7800,380)).toBe(false);expect(safe(0,HW-1)).toBe(false);expect(safe(5,25)).toBe(safe(CIRC+5,25));
  for(const t of world.towns)expect(safe(t.s,t.z)).toBe(false);
});
