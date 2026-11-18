import { expect, it } from 'vitest';
import type { House } from '../src/ring/villages.ts';
import { makeRoom, roomFloor, roomRoof, hitBox, pushRoom, roomLocal, CEILING } from '../src/ring/rooms.ts';
const q = {s:29999,z:0,w:6,d:6,floor:55,heading:0,room:makeRoom(6,6,'Test',0.5)} as House;
it('leaves the aisle walkable and keeps the lintel, back wall and worktable solid',()=>{
  expect(roomLocal(q,1,0)).toEqual([0,2]); expect(roomFloor(q,0,3.3)).toBeCloseTo(54.9);
  expect(pushRoom(q,0,3,.35,0,1.8)).toEqual([0,3]);
  expect(pushRoom(q,0,3,.35,1.3,1.8)).not.toEqual([0,3]);
  expect(pushRoom(q,0,-2.9,.35,0,1.8)).not.toEqual([0,-2.9]);
  expect(pushRoom(q,0,-2.35,.35,0,1.8)).not.toEqual([0,-2.35]);
  expect(roomRoof(q,0,0,55)).toBe(-Infinity);expect(roomRoof(q,0,0,70)).toBeGreaterThan(55+CEILING);
});
it('clips an orbit whose endpoint is beyond the far wall, but can see through the door',()=>{
  const fraction=(end:number[])=>Math.min(...q.room!.walls.map(box=>hitBox(box,[0,1.55,0],end,.15)));
  expect(fraction([6,1.55,0])).toBeCloseTo((3-.16-.15)/6);expect(fraction([0,1.55,6])).toBe(1);
});
