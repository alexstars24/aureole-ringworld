import { expect,it } from 'vitest';
import fs from 'node:fs'; import zlib from 'node:zlib';
import { grazing } from '../src/ring/grazing.ts';
import { parseWorld,sampleField } from '../src/ring/field.ts';
import { withinReach } from '../src/game/reach.ts';
import { createPlayer } from '../src/game/player.ts';
import type { RingScene } from '../src/render/scene.ts';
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

it('recognises the near shoulder on both sides of the seam without reaching through walls',()=>{
  const b={s:.8,z:30,size:1,hd:0,walk:0,calm:0};
  let wall=false;
  const scene={groundAt:()=>0,fauna:{herds:new Map([[0,{beasts:[b]}]])},wells:[],bellcaps:[],
    masonry:{benches:[],eyeGap:()=>wall?-1:1},boats:{all:[]},residents:{people:[]},mounts:{animals:[]}} as unknown as RingScene;
  const {st}=createPlayer({circ:CIRC,halfWidth:HW,ground:()=>0,water:()=>-10},CIRC-1.6,30);
  const reach=(yaw=0)=>withinReach(st,{pitch:-.23,yaw},scene,()=>[])?.label;
  expect(reach()).toBe('Stroke coat');
  expect(reach(Math.PI)).toBeUndefined();
  wall=true;expect(reach()).toBeUndefined();wall=false;
  st.s=3.19;expect(reach(Math.PI)).toBe('Stroke coat');
  b.walk=2;expect(reach(Math.PI)).toBeUndefined();
  b.walk=0;st.s=5;expect(reach(Math.PI)).toBeUndefined();
});
