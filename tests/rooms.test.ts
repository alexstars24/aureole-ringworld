import { createPlayer, idleInput as idle } from '../src/game/player.ts';
import { expect, it } from 'vitest';
import type { House } from '../src/ring/villages.ts';
import { furnished, rakeBox, makeRoom, roomFloor, roomRoof, roomSoffit, hitBox, pushRoom, roomLocal, CEILING, DOOR, clearBox, sweepWalls } from '../src/ring/rooms.ts';
const q = {s:23999,z:0,w:6,d:6,floor:55,heading:0,room:makeRoom(6,6,'Test',0.5)} as House;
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
it('leaves the space outside a corner open and deflects a grazing shoulder into the door',()=>{
  expect(clearBox(.7,.7,.35,1,2,1,2)).toBeUndefined();
  const [x,z]=pushRoom(q,DOOR-.2,3.2,.35,0,1.8);
  expect(x).toBeLessThan(DOOR-.2);
  expect(Math.hypot(DOOR-x,z-3)).toBeCloseTo(.35);
  expect(pushRoom(q,DOOR+.15,3.2,.35,0,1.8)).toEqual([DOOR+.15,3.35]);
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
  Object.assign(fall.st,{mode:'air',h:q.floor+height+.1,vh:-8});
  fall.update(.05,idle); expect(fall.st.mode).toBe('ground');
  expect(fall.st.h).toBeCloseTo(q.floor+height); expect(fall.st.z).toBeCloseTo(z); expect(fall.st.s).toBeCloseTo(x+offset);
});

it('supports a landing on a porch without blocking the route beneath it',()=>{
  const house={...q,room:makeRoom(6,6,'Porch')};
  house.room.trim.push([-2,2,2.61,3.05,3,4.6],[-1,1,2.84,3.71,3,4.6],[1.4,1.6,0,2.7,4.2,4.4]);
  expect(roomSoffit(house,0,4,q.floor)).toBeCloseTo(q.floor+2.61);
  expect(roomFloor(house,0,4,q.floor+4)).toBeCloseTo(q.floor+3.71);
  expect(roomFloor(house,0,4,q.floor)).toBeLessThan(q.floor);
  expect(pushRoom(house,0,4,.35,0,1.87)).toEqual([0,4]);
  expect(pushRoom(house,1.3,4.3,.35,0,1.87)).not.toEqual([1.3,4.3]);
  expect(pushRoom(house,0,4.5,.35,1,1.87)).not.toEqual([0,4.5]);
});

it('uses one inclined section for landing, rising, side contact and a following eye',()=>{
  const house={...q,room:makeRoom(6,6,'Porch')};
  const roof=rakeBox([-2,2,3.9,4,3,5],2,-1);
  house.room.trim.push(roof);
  for(const z of [3.25,4,4.75]){
    const h=4-(z-3)/2;
    expect(roomFloor(house,0,z,q.floor+5)).toBeCloseTo(q.floor+h);
    expect(roomSoffit(house,0,z,q.floor)).toBeCloseTo(q.floor+h-.1);
    expect(hitBox(roof,[0,5,z],[0,0,z],0)).toBeCloseTo((5-h)/5);
  }
  expect(pushRoom(house,0,3.4,.15,1.4,1.8)).toEqual([0,3.4]);
  expect(pushRoom(house,0,4.8,.15,1.4,1.8)).not.toEqual([0,4.8]);
});

it('stops a single long frame from crossing a thin wall from either side, without losing the tangent',()=>{
  const push=(x:number,z:number,r:number):[number,number]=>clearBox(x,z,r,10,10.06,-4,4)??[x,z];
  for(const side of [-1,1]){
    const [x,z]=sweepWalls(push,10-2*side,1,.35,0,10+2*side,-1);
    expect(x).toBeCloseTo(side>0?10.41:9.65);
    expect(z).toBeCloseTo(1);
  }
  expect(sweepWalls(push,12,5,.35,0,8,5)[0]).toBeCloseTo(12);
  expect(sweepWalls(push,12,5,0,0,8,5)[0]).toBeCloseTo(12);
});

it('recovers a shoulder already in a partition on its original side and keeps the slide',()=>{
  const push=(x:number,z:number,r:number):[number,number]=>clearBox(x,z,r,10,10.06,-4,4)??[x,z];
  for(const sign of [-1,1]){
    const start=10.03+sign*.09,side=10.03+sign*.38;
    const [x,z]=sweepWalls(push,start-sign*.22,.12,.35,0,start,0);
    expect(x).toBeCloseTo(side);
    expect(z).toBeCloseTo(.12);
    expect(sweepWalls(push,side+sign*.7,.12,.35,0,side,.12)[0]).toBeCloseTo(side+sign*.7);
  }
});

it('does not wedge a shoulder between a fixed dresser and the outer wall',()=>{
  const house={...q,w:10,d:8,room:furnished('corner',.5,false,true)};
  const push=(x:number,z:number,r:number)=>pushRoom(house,x,z,r,.01,1.8) as [number,number];
  const [x,z]=sweepWalls(push,4.83,-3.53,.35,0,5.06,-3.46);
  expect(x).toBeCloseTo(5.35);
  expect(z).toBeCloseTo(-3.53);
});

it('rejects a projection through the far side of a compound contact',()=>{
  const push=(x:number,z:number):[number,number]=>[x>=10?11:x,z];
  expect(sweepWalls(push,10.1,0,.35,0,9.9,0)).toEqual([9.9,0]);
});

it('blocks a rising body below a shop, inside it and under the lintel, without sealing the door',()=>{
  expect(roomSoffit(q,0,0,48)).toBeCloseTo(q.floor-.35);
  expect(roomSoffit(q,0,0,q.floor)).toBeCloseTo(q.floor+CEILING-.1);
  expect(roomSoffit(q,0,2.98,q.floor)).toBeCloseTo(q.floor+2.65);
  expect(pushRoom(q,0,2.98,.35,0,1.8)).toEqual([0,2.98]);
  const y=CEILING+.6;
  expect(pushRoom(q,3.0001,0,.35,y,1.8)[0]).toBeCloseTo(3.35);
});
