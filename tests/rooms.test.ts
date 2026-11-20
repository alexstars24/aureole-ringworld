import { createPlayer, type Input } from '../src/game/player.ts';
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
it('can drop onto the bench, table and chest and walk on them without a sideways kick',()=>{
  for(const [x0,x1,,height,z0,z1] of q.room!.furniture) {
    const x=(x0+x1)/2,z=(z0+z1)/2;
    expect(roomFloor(q,x,z,q.floor)).toBe(q.floor);
    expect(roomFloor(q,x,z,q.floor+height+.4)).toBeCloseTo(q.floor+height);
    expect(pushRoom(q,x,z,.35,height,1.8)).toEqual([x,z]);
  }
});

it('catches a falling foot on a bench when a long frame overshoots its top',()=>{
  const [l,r,,height,a,b]=q.room!.furniture[0], x=(l+r)/2,z=(a+b)/2;
  // The player wraps s, so project the test bench's negative local x into its own strip.
  const offset=10;
  const fall=createPlayer({ground:(s,d,h)=>roomFloor(q,s-offset,d,h),water:()=>0,circ:30000,halfWidth:1500,
    collide:(s,d,r,h)=>{const [xx,zz]=pushRoom(q,s-offset,d,r,h-q.floor,1.8);return [xx+offset,zz];}},x+offset,z);
  const idle:Input={moveX:0,moveY:0,camYaw:0,sprint:false,walk:false,jump:false,jumpPressed:false,down:false,toggleFly:false};
  Object.assign(fall.st,{mode:'air',h:q.floor+height+.1,vh:-8});
  fall.update(.05,idle); expect(fall.st.mode).toBe('ground');
  expect(fall.st.h).toBeCloseTo(q.floor+height); expect(fall.st.z).toBeCloseTo(z); expect(fall.st.s).toBeCloseTo(x+offset);
});
