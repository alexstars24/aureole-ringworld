import {expect,it} from 'vitest';
import {createPlayer,idleInput as input} from '../src/game/player.ts';
import {advanceFlight,moveSurvey,type Pilot as View} from '../src/game/flight.ts';
import {Masonry} from '../src/ring/masonry.ts';
import {Controls,defaults} from '../src/game/controls.ts';

const world={ground:()=>0,water:()=>-100,circ:24000,halfWidth:1200};
const pad=(a:boolean,rt:boolean,x:number,z:number)=>({buttons:Array.from({length:8},(_,i)=>({value:0,pressed:i===0?a:i===7&&rt})),axes:[x,0,z,0]});

it('independently releases held pad controls on leaving a menu',()=>{
 const c=new Controls(defaults());c.poll(pad(true,true,.8,0));c.releaseHeld();
 c.poll(pad(false,true,.8,.91));expect(c.axes[2]).toBeGreaterThan(.7);expect(c.down('sprint')).toBe(false);
 c.poll(pad(true,true,-.8,0));expect(c.take('jump')).toBe(true);expect(c.axes[0]).toBeLessThan(-.5);
});
it('coasts without rotating momentum with the eye, braking to a finite stop',()=>{
 const distances:number[]=[];
 for(const hz of [30,60,120]){
   const v:View={s:10,z:0,h:150,yaw:0,pitch:.1};
   const step=(y:number)=>moveSurvey(v,1/hz,{moveX:0,moveY:y},0,false,false,world.ground);
   for(let n=0;n<hz;n++)step(1);
   const x=v.s;v.yaw=Math.PI/2;step(0);expect(v.s).toBeGreaterThan(x);expect(v.z).toBe(0);
   for(let n=1;n<hz;n++)step(0);
   expect(v.drift!.s).toBe(0);distances.push(v.s-x);
 }
 expect(Math.max(...distances)-Math.min(...distances)).toBeLessThan(.003);
});
it('keeps the launch vector through a look-back and a lateral air input',()=>{
 const pl=createPlayer(world,1500,0);
 Object.assign(pl.st,{mode:'air',h:75,vs:29,yaw:0});
 for(let n=0;n<6;n++)pl.update(1/60,{...input,camYaw:Math.PI/2,moveY:1});
 expect(pl.st.vs).toBeGreaterThan(27);expect(pl.st.vz).toBeLessThan(.3);
 const before=pl.st.speed;
 pl.update(1/60,{...input,jumpPressed:true,camYaw:Math.PI});
 expect(pl.st.vs).toBeGreaterThan(before*.97);expect(Math.abs(pl.st.vz)).toBeLessThan(1);
});
it('does not freeze input on a heavy landing and clears leftover dash speed on release',()=>{
 const pl=createPlayer(world,0,0);
 Object.assign(pl.st,{mode:'air',h:.12,vh:-23});pl.update(1/60,input);
 expect(pl.st.events).toContain('hard-landing');
 pl.update(1/60,{...input,moveY:1,sprint:true});expect(pl.st.vs).toBeGreaterThan(0);
 pl.update(1/60,{...input,jumpPressed:true});expect(pl.st.mode).toBe('air');expect(pl.st.dash).toBe(0);
});
it('glances along both walls without accumulating outward velocity',()=>{
 for(const sign of [-1,1]){
   const pl=createPlayer(world,5,1197.99*sign);
   Object.assign(pl.st,{mode:'air',h:60,vz:30*sign,vs:4});pl.update(1/60,input);
   expect(pl.st.vz).toBe(0);expect(pl.st.z).toBe(sign*1198);expect(pl.st.vs).toBeGreaterThan(3.8);
   pl.update(1/60,{...input,moveX:-sign});expect(Math.abs(pl.st.z)).toBeLessThan(1198);
 }
});

it('brakes a boosted ascent on counter-input while still coasting on release',()=>{
  for(const hz of [30,60,120]){
    const eye:View={s:100,z:100,h:1.59,yaw:.59,pitch:0};
    for(let n=0;n<hz*.4;n++)moveSurvey(eye,1/hz,{moveX:0,moveY:1},1,true,false,world.ground);
    const height=eye.h,coast={...eye,drift:{...eye.drift!}};
    for(let n=0;n<hz*2/15;n++){
      moveSurvey(eye,1/hz,{moveX:0,moveY:0},-1,false,false,world.ground);
      moveSurvey(coast,1/hz,{moveX:0,moveY:0},0,false,false,world.ground);
    }
    expect(eye.drift!.h).toBeLessThan(-10);expect(eye.h).toBeLessThan(height);expect(coast.h).toBeGreaterThan(height);
  }
});

it('retains fresh movement and a quick tap ordered after the flight exit key in one frame',()=>{
  const c=new Controls(defaults());
  c.keyboard('KeyW',true,true);c.keyboard('Space',true,true);c.keyboard('KeyF',true,true);
  c.keyboard('KeyF',false);c.keyboard('KeyD',true,true);c.keyboard('Space',false);c.keyboard('Space',true);c.keyboard('Space',false);
  expect(c.take('survey')).toBe(true);c.endFlight();
  expect(c.movement()).toEqual({moveX:1,moveY:1});
  expect(c.take('jump')).toBe(true);expect(c.take('jump')).toBe(false);
});

it('continues held remapped movement and stick input without transferring thrust',()=>{
  const opt=defaults();opt.bind.north='KeyZ';
  const c=new Controls(opt);
  c.keyboard('KeyZ',true,true);c.keyboard('KeyF',true,true);
  c.poll(pad(true,true,.8,0));c.endFlight();
  for(let i=0;i<12;i++){
    c.poll(pad(true,true,.8,0));const travel=c.travel({yaw:0,pitch:0});
    expect(travel.moveY).toBe(1);expect(travel.moveX).toBeGreaterThan(.6);
    expect(travel.sprint).toBe(true);expect(travel.jump||travel.jumpPressed).toBe(false);
  }
  c.keyboard('KeyZ',false);expect(c.movement().moveY).toBe(0);
});

it('spreads a climbing reach over the stroke, collides mid-pull and cancels on release',()=>{
  const slope={...world,ground:(s:number)=>s*2};
  const pl=createPlayer(slope,10,0);pl.st.mode='climb';
  for(let i=0;i<18;i++){
    const h=pl.st.h;pl.update(1/60,{...input,jumpPressed:i===0});expect(pl.st.h-h).toBeLessThan(.11);
  }
  expect(Math.hypot(pl.st.h-20,pl.st.s-10)).toBeCloseTo(1.2,5);
  const blocked=createPlayer({...slope,collide:(s,z)=>[s>10.18&&s<10.31?10.18:s,z]},10,0);
  blocked.st.mode='climb';
  for(let i=0;i<13;i++)blocked.update(1/60,{...input,jumpPressed:i===0});
  expect(blocked.st.s).toBeCloseTo(10.18);expect(blocked.st.h).toBeCloseTo(20.36);
  blocked.update(1/60,{...input,downPressed:true});expect(blocked.st.mode).toBe('air');
  blocked.resetMotion();Object.assign(blocked.st,{s:10,h:20,mode:'climb'});
  blocked.update(1/60,input);expect(blocked.st.h).toBe(20);
});

it('stops the flying body at a thin wall and under a low deck even during boosted frames',()=>{
  const st=createPlayer(world,50,0).st;
  Object.assign(st,{mode:'flight',h:2,vs:132,vh:0});
  const solid={...world,collide:(s:number,z:number,r:number):[number,number]=>
    [Math.abs(53-s)<r?53-r:s,z]};
  const ceiling={eyeGap:(_s:number,_z:number,h:number)=>5-h};
  for(let i=0;i<5;i++)advanceFlight(st,.04,{...input,sprint:true,moveY:1,jump:true},world.ground,solid,()=>[],ceiling);
  expect(st.s).toBeCloseTo(52.65);expect(st.h).toBeGreaterThan(2.4);
  expect(st.h+1.83).toBeLessThanOrEqual(5);expect(st.vh).toBe(0);
});

it('cannot boost through a sloping canvas thinner than one flight substep',()=>{
  const m=new Masonry(),st=createPlayer(world,50,0).st;
  m.stairs(true,0,49,51,4,3,3.4,0,2.94,.06);
  const scene={...world,soffit:m.soffit.bind(m),ground:m.support.bind(m)};
  Object.assign(st,{mode:'flight',h:1.18,vh:130});
  advanceFlight(st,.08,{...input,sprint:true,jump:true},world.ground,scene,()=>[],m);
  expect(st.h+1.87).toBeCloseTo(3.14);
  expect(st.vh).toBe(0);
  expect(m.support(50,0,3)).toBe(-Infinity);
  expect(m.support(50,0,3.22)).toBeCloseTo(3.2);
});

it('prepares hard scenery for the actual boost including drift and the follow arm',()=>{
  const st=createPlayer(world,50,0).st;
  Object.assign(st,{mode:'flight',h:340,vs:850,vh:0});
  const radii:number[]=[];
  advanceFlight(st,.1,{...input,sprint:true,moveY:1},world.ground,world,()=>[],
    {eyeGap:()=>Infinity},range=>radii.push(range));
  expect(st.s-50).toBeGreaterThan(36);
  expect(radii).toHaveLength(1);
  expect(radii[0]).toBeGreaterThan(st.s-50+11);
});
