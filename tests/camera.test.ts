import {it,expect,vi} from 'vitest';
import {moveSurvey,aerialView} from '../src/game/flight.ts';
import {triangleHeight} from '../src/ring/field.ts';
import {armPitch,clearArm,followArm,MouseLook} from '../src/game/camera.ts';
import {Controls,defaults} from '../src/game/controls.ts';
import {settings} from '../src/game/shelf.ts';
import {Masonry} from '../src/ring/masonry.ts';
import {CIRC,HW,R} from '../src/ring/const.ts';

it('never swings the eye below its drop allowance even when looking straight up',()=>{
  for(const d of [1.7,4.8,13.5,19.98])for(const drop of [.13,.74]){
    for(let p=0;p<Math.PI/2;p+=.01)expect(Math.sin(armPitch(p,d,drop))*d).toBeLessThanOrEqual(drop+1e-8);
    expect(armPitch(-.72,d,drop)).toBe(-.72);
  }
});

it('holds a fixed clearance on a slope without a repeating collapse and recovery',()=>{
  for(const fps of [24,30,60,120]){
    let arm=4.8;
    const limit=clearArm(4.8,d=>5*(1.53-.4-d*.55));
    expect(limit).toBeCloseTo(1.13/.55,2);
    for(let i=0;i<fps;i++)arm=followArm(arm,limit,1/fps);
    expect(arm).toBe(limit);
    for(let i=0;i<fps;i++)arm=followArm(arm,4.8,1/fps);
    expect(arm).toBeCloseTo(4.8,2);
  }
  expect(clearArm(4.8,d=>4.79-d)).toBeLessThanOrEqual(4.79);
  expect(clearArm(4.8,d=>Math.abs(d-2.1)-.17)).toBeCloseTo(1.93,2);
  expect(clearArm(0,()=>-1)).toBe(0);
});

it('eases past a high-span pier when it enters the masonry search margin',()=>{
  const masonry=new Masonry();
  masonry.add(12805.5,112,3,3,272.12,289);
  let last=5,shortest=5,drop=0;
  for(let i=0;i<360;i++){
    const a=i*Math.PI/180;
    const arm=clearArm(5,d=>masonry.eyeGap(12802.76-d*Math.cos(a)*R/(R-273.68),
      118-d*Math.sin(a),273.68,.152));
    drop=Math.max(drop,last-arm);
    shortest=Math.min(shortest,arm);
    last=arm;
  }
  expect(shortest).toBeLessThan(4.5);
  expect(drop).toBeLessThan(.19);
});

it('checks both triangles, not an averaged height across a sharp diagonal',()=>{
  const ridge=(s:number,z:number)=>s+z===1?12:0;
  expect(triangleHeight(.5,.5,1,ridge)).toBe(12);
  expect(triangleHeight(.25,.25,1,ridge)).toBe(6);
  expect(triangleHeight(.875,.875,1,ridge)).toBe(3);
});

it('treats the top and underside of a bridge as solid for the lens only',()=>{
  const m=new Masonry();m.add(10,50,20,4,10,10.18,false,true);
  expect(m.eyeGap(10,50,10.17,.16)).toBeLessThan(0);
  expect(m.eyeGap(10,50,10.55,.16)).toBeGreaterThan(0);
  expect(m.eyeGap(10,50,9.44,.16)).toBeGreaterThan(0);
  expect(m.push(10,50,10.17,.35,1.8)).toEqual([10,50]);
  expect(m.eyeGap(4500,0,22,.16)).toBeGreaterThan(0);
  m.bridge=true;expect(m.eyeGap(4500,0,22,.16)).toBeLessThanOrEqual(0);
});

it('keeps ordinary relative mouse input exact and discards pending turns on reset',()=>{
  const mouse=new MouseLook(),eye={yaw:0,pitch:0};
  mouse.add(11,-5,1);mouse.add(-2,7,1);mouse.apply(eye,1/60,-1.34);
  expect(eye.yaw).toBeCloseTo(.00237*9);expect(eye.pitch).toBeCloseTo(-.00237*2);
  mouse.add(NaN,0,1);mouse.add(1200,450,1);mouse.apply(eye,1/60,-1.34);
  expect(Math.abs(eye.yaw)).toBeLessThan(.25);
  const stopped={...eye};mouse.reset();mouse.apply(eye,1/60,-1.34);expect(eye).toEqual(stopped);
});

it('surveys across the seam and limits altitude and lateral travel, without mutating an atlas point',()=>{
  const p={s:CIRC-20,z:0,h:0,yaw:0},ground=(s:number)=>s>100&&s<1600?500:0;
  const eye=aerialView(p,0,ground);expect(eye.s).toBe(p.s);
  for(let i=0;i<34;i++)moveSurvey(eye,1/60,{moveX:0,moveY:1},0,true,false,ground);
  expect(eye.s).toBeLessThan(1000);expect(eye.h).toBeGreaterThan(501);
  for(let i=0;i<900;i++)moveSurvey(eye,1/60,{moveX:1,moveY:0},1,true,false,ground);
  expect(eye.z).toBe(HW-2);expect(eye.h).toBe(R-240);
  expect(p).toEqual({s:CIRC-20,z:0,h:0,yaw:0});
});

it('keeps legacy F and P bindings and gives the new actions distinct free keys',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({bind:{grab:'KeyF',jump:'KeyP',use:'KeyZ'}})});
  try{
    const {bind,firstPerson}=settings();
    expect(firstPerson).toBe(true);
    expect(bind).toMatchObject({grab:'KeyF',jump:'KeyP',use:'KeyZ'});
    expect(new Set(Object.values(bind)).size).toEqual(Object.keys(defaults().bind).length);
  }finally{vi.unstubAllGlobals();}
});

it('defaults to first person and accepts an explicit third-person preference',()=>{
  expect(defaults().firstPerson).toBe(true);
  let pref:unknown='false';
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({firstPerson:pref})});
  try{expect(settings().firstPerson).toBe(true);pref=false;expect(settings().firstPerson).toBe(false);}
  finally{vi.unstubAllGlobals();}
});

it('does not pass a held stick or climb button through to the traveller on exit',()=>{
  const c=new Controls(defaults()),held={axes:[.9,0,0,0],buttons:[{pressed:true,value:1}]};
  c.poll(held);c.releaseHeld();c.poll(held);expect(c.down('jump')).toBe(false);
  expect(c.movement().moveX).toBe(0);expect(c.take('jump')).toBe(false);
  c.poll(null);c.poll(held);expect(c.take('jump')).toBe(true);
});

it('preserves a custom X from before rope payout was added',()=>{
  const {reel,...before}=defaults().bind;
  const saved={...before,use:reel};
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({bind:saved})});
  try{expect(settings().bind).toEqual({...saved,reel:'KeyE'});}
  finally{vi.unstubAllGlobals();}
});

it('migrates the old rope slot without retaining a separate wing key',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({bind:{slack:'KeyJ',wing:'KeyX',use:'KeyV'}})});
  try{
    const bind=settings().bind;
    expect(bind).toMatchObject({reel:'KeyJ',use:'KeyV',down:'KeyC'});
    expect(bind).not.toHaveProperty('wing');
    expect(bind).not.toHaveProperty('slack');
  }finally{vi.unstubAllGlobals();}
});
