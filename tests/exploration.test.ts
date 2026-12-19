import { circuitPoint,mapView,changeScale } from '../src/game/atlas.ts';
import { workday,walkLane } from '../src/ring/workday.ts';
import { blank,checkpoint,recordTravel,restorePosition,resume,settings } from '../src/game/shelf.ts';
import { it,expect,vi } from 'vitest';
import { Controls,defaults } from '../src/game/controls.ts';
import { createPlayer,idleInput } from '../src/game/player.ts';
const start={...idleInput,moveY:1,camYaw:-Math.PI/2};
it('requires a drop, steers with the eye and cannot climb even when re-opened',()=>{
 const pl=createPlayer({ground:()=>0,water:()=>-100,circ:24000,halfWidth:1200},1500,0);
 pl.update(1/60,{...start,wing:true});expect(pl.st.mode).toBe('ground');
 for(let i=0;i<55;i++)pl.update(1/60,{...start,jumpPressed:i===0||i===12,wing:i===12});
 expect(pl.st.mode).toBe('ground');
 Object.assign(pl.st,{mode:'air',h:72,vh:4});
 for(let i=0;i<120;i++){
   const h=pl.st.h;
   pl.update(1/60,{...start,moveY:0,camYaw:i*.01,wing:[0,25,26].includes(i),pitch:1,jump:true,sprint:true});
   expect(pl.st.h).toBeLessThan(h);
 }
 expect(pl.st.mode).toBe('glide');expect(pl.st.yaw).toBeCloseTo(1.19);
 const speed=pl.st.speed;for(let i=0;i<14;i++)pl.update(1/60,{...start,camYaw:1.19,pitch:-1.5});expect(pl.st.speed).toBeGreaterThan(speed);
});
it('recognises distinct fast presses of the bound jump or A, not repeats, slow presses or menu input',()=>{
 const c=new Controls(defaults());let now=10;
 const clock=vi.spyOn(performance,'now').mockImplementation(()=>now);
 try{
   c.keyboard('Space',true);c.keyboard('Space',true);expect(c.take('wing')).toBe(false);
   c.keyboard('Space',false);now+=500;c.keyboard('Space',true);expect(c.take('wing')).toBe(false);
   c.keyboard('Space',false);now+=180;c.keyboard('Space',true);expect(c.take('wing')).toBe(true);
   const pad=(pressed:boolean)=>c.poll({buttons:[{pressed,value:+pressed}],axes:[]});
   c.clear();pad(true);pad(false);now+=160;pad(true);expect(c.take('wing')).toBe(true);
   pad(false);pad(true);c.releaseHeld();pad(false);pad(true);expect(c.take('wing')).toBe(false);
 }finally{clock.mockRestore();}
});
it('keeps keyboard edges once, swaps conflicting bindings and releases a disconnected pad',()=>{
 const c=new Controls(defaults());c.keyboard('KeyE',true);c.keyboard('KeyE',false);expect(c.take('use')).toBe(true);expect(c.take('use')).toBe(false);
 c.capture='wing';c.keyboard('KeyE',true);expect(c.name('use')).toBe('V');expect(c.name('wing')).toBe('E');
 const pad={buttons:[{pressed:true,value:1}],axes:[.08,-.62,0,0]};
 c.poll(pad);expect(c.name('wing')).toBe('Y');expect(c.take('jump')).toBe(true);expect(c.movement().moveX).toBe(0);expect(c.movement().moveY).toBeCloseTo(.5555,2);
 c.poll(pad);expect(c.take('jump')).toBe(false);c.poll(null);expect(c.down('jump')).toBe(false);expect(c.movement().moveY).toBe(0);
});
it('keeps a still traveller planted within a step of a high narrow walkway edge',()=>{
 const platform=(s:number)=>s<20?115:-Infinity;
 const pl=createPlayer({ground:s=>Math.max(0,platform(s)),platform,water:()=>-3,circ:24000,halfWidth:1200},19.9,0);
 for(let i=0;i<100;i++)pl.update(1/60,{...start,moveY:0});
 expect(pl.st.mode).toBe('ground');expect(pl.st.s).toBeCloseTo(19.9);expect(pl.st.h).toBe(115);
 for(let i=0;i<8;i++)pl.update(1/60,{...start,camYaw:0});
 expect(pl.st.mode).toBe('air');pl.update(1/60,{...start,jumpPressed:true});expect(pl.st.vh).toBeGreaterThan(0);
});
it('stops in a quarter metre and reverses promptly at normal running pace',()=>{
 const pl=createPlayer({ground:()=>10,water:()=>0,circ:24000,halfWidth:1200},15,0);
 for(let i=0;i<60;i++)pl.update(1/60,start);
 const z=pl.st.z;for(let i=0;i<8;i++)pl.update(1/60,{...start,moveY:0});
 expect(z-pl.st.z).toBeLessThan(.25);expect(pl.st.speed).toBeCloseTo(0);
 for(let i=0;i<12;i++)pl.update(1/60,start);
 for(let i=0;i<7;i++)pl.update(1/60,{...start,moveY:-1});
 expect(pl.st.vz).toBeGreaterThan(1.4);
});
it('blocks climbing through a wall and releases while still pressing forward',()=>{
 const pl=createPlayer({ground:s=>s*2,water:()=>-100,circ:24000,halfWidth:1200,collide:(s,z)=>[Math.min(10.5,s),z]},10,0);
 for(let i=0;i<90;i++)pl.update(1/60,{...start,camYaw:0,grab:true});
 expect(pl.st.s).toBeCloseTo(10.5);expect(pl.st.h).toBeCloseTo(21);expect(pl.st.mode).toBe('climb');
 pl.update(1/60,{...start,camYaw:0,downPressed:true});expect(pl.st.mode).toBe('air');
 for(let i=0;i<15;i++){pl.update(1/60,{...start,camYaw:0,grab:true});expect(pl.st.mode).not.toBe('climb');}
});

it('preserves circular stick travel and fine look diagonals without idle drift',()=>{
 const c=new Controls(defaults());c.poll({buttons:[],axes:[.1,.1,.1,.1]});expect(c.axes).toEqual([0,0,0,0]);
 c.poll({buttons:[],axes:[.6,-.8,.09,.71]});expect(c.movement().moveX).toBeCloseTo(.6);expect(c.movement().moveY).toBeCloseTo(.8);expect(c.axes[2]).toBeGreaterThan(0);
 c.poll({buttons:[],axes:[1,-1,NaN,0]});expect(Math.hypot(...c.axes)).toBeCloseTo(1);
});
it('keeps the wheel and mallet in phase across silence and paused time',()=>{
 expect(workday(.35).raise).toBeCloseTo(1);expect(workday(.54).raise).toBeCloseTo(0);
 expect(workday(4.99).strike).toBe(3);expect(workday(6.2).strike).toBe(6);
 expect(workday(24).paddle).toBe(20);expect(workday(48).paddle).toBe(40);
});
it('recovers readable progress and usable controls from partial local data',()=>{
 const book={...blank(),ink:['mill',null],paths:[[0,0],false],pin:{s:4},rest:null,towns:[2,-4,10],sightings:[null]};
 vi.stubGlobal('localStorage',{getItem:(key:string)=>JSON.stringify(key.includes('settings')?{sensitivity:'fast',bind:{wing:'KeyE'},music:-2,volume:4,guided:false}:book)});
 try{expect(settings()).toEqual({...defaults(),music:0,volume:1,guided:false});expect(resume()).toEqual({...blank(),ink:['mill'],towns:[2],paths:[[0,0]]});}finally{vi.unstubAllGlobals();}
});

it('limits unsupported acceleration and carries dive momentum through folding',()=>{
 const pl=createPlayer({ground:()=>0,water:()=>-20,circ:24000,halfWidth:1200},1500,0);
 Object.assign(pl.st,{mode:'air',h:180,yaw:-Math.PI/2});
 for(let i=0;i<85;i++)pl.update(1/60,start);
 expect(pl.st.mode).toBe('air');expect(pl.st.speed).toBeCloseTo(4.7);
 // Reaching 28 m/s in 0.75 s from this fall would require a motor.
 // Check the energy bound on every step, then the eventual dive speed.
 const energy=()=>13*pl.st.h+.5*(pl.st.vh**2+pl.st.speed**2);
 for(let i=0;i<135;i++){
   const before=energy();pl.update(1/60,{...start,wing:i===0,pitch:-1.36});
   expect(energy()).toBeLessThanOrEqual(before+.00001);
   if(i===44)expect(pl.st.speed).toBeGreaterThan(14);
 }
 const v=pl.st.speed;expect(v).toBeGreaterThan(28);
 pl.update(1/60,{...start,wing:true});expect(pl.st.mode).toBe('air');
 expect(pl.st.speed).toBeGreaterThan(.98*v);expect(pl.st.speed).toBeLessThan(v);
});
it('lets a swimmer brake to inspect submerged objects without rising',()=>{
 const pl=createPlayer({ground:()=>0,water:()=>12,circ:24000,halfWidth:1200},510,0);
 Object.assign(pl.st,{mode:'swim',submerged:2,h:8.75});
 for(let i=0;i<75;i++)pl.update(1/60,start);
 const z=pl.st.z;for(let i=0;i<30;i++)pl.update(1/60,{...start,moveY:0});
 expect(z-pl.st.z).toBeLessThan(.24);expect(pl.st.speed).toBeLessThan(.04);
 expect(pl.st.h).toBeCloseTo(8.75);expect(pl.st.mode).toBe('swim');
});
it('detours past the common well and keeps the onward lane intact',()=>{
 const path=walkLane([[1500,-580],[1484,-576],[1470,-575]],1500,-580);
 expect(path.length).toBeGreaterThan(3);expect(path.slice(-2)).toEqual([[1484,-576],[1470,-575]]);
 for(let i=1;i<path.length;i++)for(let j=0;j<20;j++){
   const [x,z]=path[i].map((v,k)=>v+(path[i-1][k]-v)*j/20);
   expect(Math.hypot(x-1494.2,z+578)).toBeGreaterThan(2.4);
 }
});

it('reads both whole-ring transects and ignores the paper between them',()=>{
  expect(circuitPoint(768,224)).toEqual({s:7500,z:600});
  expect(circuitPoint(768,429)).toEqual({s:19500,z:-600});
  expect(circuitPoint(768,320)).toBeNull();
  expect(circuitPoint(14,224)).toBeNull();
  expect(mapView({s:23999,z:0,level:0}).at(902,400)).toEqual({s:5,z:0});
});
it('selects the same street across the seam and stays on the map at both rims',()=>{
  for(let level=0;level<=5;level++)for(const z of [-1200,-230,1199,1200]){
    const view=mapView({s:23998,z,level});
    const point=view.at(view.X(3),view.Y(z));
    expect(point.s).toBeCloseTo(3,9);expect(point.z).toBeCloseTo(z,9);
    expect(view.at(0,0).z).toBeGreaterThanOrEqual(-1200);
    expect(view.at(1800,800).z).toBeLessThanOrEqual(1200);
  }
});
it('keeps a wheel target under the pointer and a keyboard target on the same door',()=>{
  const c={s:23990,z:-320,level:0},anchor:[number,number]=[1200,290];
  const p=mapView(c).at(...anchor);
  for(let i=0;i<9;i++){
    changeScale(c,1,anchor);
    expect(mapView(c).at(...anchor)).toEqual(p);
  }
  const {s,z}=c;
  for(let i=0;i<9;i++)changeScale(c,-1);
  expect(c).toEqual({s,z,level:0});
});

it('rejects a corrupt boat list and ticket without discarding the walking save',()=>{
  const rest={s:1650,z:511,h:12,yaw:1};
  const book={...blank(),rest,boats:[{...rest,z:1300}],passage:{index:-1,yaw:.8,pitch:2}};
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify(book)});
  try{
    expect(resume()).toEqual({...blank(),rest});
    Object.assign(book,{boats:[rest],passage:{index:11,yaw:1.7,pitch:-.18}});
    expect(resume()).toEqual(book);
  }finally{vi.unstubAllGlobals();}
});

it('restores the view separately from glide momentum, leaving the safe position intact',()=>{
  const world={ground:()=>12,water:()=>0,circ:24000,halfWidth:1200};
  const book=blank(),player=createPlayer(world,8,4),look={yaw:1,pitch:.31};
  checkpoint(book,player.st,look,0);
  Object.assign(player.st,{s:120,h:68,yaw:2,mode:'glide',vs:3,vz:4,vh:-2});
  checkpoint(book,player.st,{yaw:-.9,pitch:-.53},0);
  restorePosition(book,player,world,look);
  expect(player.st).toMatchObject({s:120,h:68,yaw:2,mode:'glide',speed:5,vh:-2});
  expect(look).toEqual({yaw:-.9,pitch:-.53});
  restorePosition(book,player,world,look,true);
  expect(player.st).toMatchObject({s:8,h:12,mode:'ground',speed:0});
  expect(look).toEqual({yaw:1,pitch:.31});
  expect(book.wingSave).toBeUndefined();
});

it('reads edition 3 glides without mode or pitch and ignores invalid saved camera angles',()=>{
  const world={ground:()=>0,water:()=>-1,circ:24000,halfWidth:1200};
  const book={...blank(),wingSave:{s:20,z:0,h:18,yaw:.3,vs:1,vz:2,vh:-3,cam:.8,pitch:10}};
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify(book)});
  try{
    const player=createPlayer(world,5,0),look={yaw:0,pitch:-.1};
    restorePosition(resume(),player,world,look);
    expect(player.st.mode).toBe('glide');expect(look).toEqual({yaw:.8,pitch:-.1});
  }finally{vi.unstubAllGlobals();}
});

it('records one arrival across the seam and spaces the next trail point in metres',()=>{
  const world={ground:()=>12,water:()=>0,circ:24000,halfWidth:1200};
  const book=blank(),{st}=createPlayer(world,23999,0),look={yaw:0,pitch:0};
  book.pin={s:1,z:0,name:'Map mark'};
  expect(recordTravel(book,st,look,0,-1)).toBe(true);
  st.s=1;expect(recordTravel(book,st,look,0,-1)).toBe(false);
  expect(book.paths).toEqual([[23999,0]]);
  expect(book.pin).toBeNull();
  st.s=15;recordTravel(book,st,look,0,-1);
  expect(book.paths.at(-1)).toEqual([15,0]);
});

it('keeps a surface mark during the descent and counts the landing once',()=>{
  const world={ground:()=>27,water:()=>0,circ:24000,halfWidth:1200};
  const book=blank(),{st}=createPlayer(world,1500,-580),look={yaw:0,pitch:0};
  book.pin={s:1500,z:-580,name:'Bellhaven'};
  for(const mode of ['glide','air','mantle'] as const){
    st.mode=mode;st.h=114;
    expect(recordTravel(book,st,look,0,0)).toBe(false);
  }
  expect(book.pin).not.toBeNull();
  expect(book.paths).toHaveLength(0);expect(book.towns).toHaveLength(0);
  st.mode='ground';st.h=27;
  expect(recordTravel(book,st,look,0,0)).toBe(true);
  expect(book.towns).toEqual([0]);expect(book.paths).toHaveLength(1);
  expect(recordTravel(book,st,look,0,0)).toBe(false);
});

it('keeps a sighted height above a lower path, including after reload',()=>{
  const world={ground:()=>12,water:()=>0,circ:24000,halfWidth:1200};
  const book=blank(),{st}=createPlayer(world,23999,0),look={yaw:0,pitch:0};
  book.pin={s:1,z:0,h:531,name:'Landing'};
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify(book)});
  try{
    const saved=resume();
    expect(recordTravel(saved,st,look,0,-1)).toBe(false);
    st.h=532;
    expect(recordTravel(saved,st,look,0,-1)).toBe(true);
    expect(saved.pin).toBeNull();
  }finally{vi.unstubAllGlobals();}
});

it('trades manoeuvrability for range without adding thrust or altitude',()=>{
  const flight=(moveY:number)=>{
    const p=createPlayer({ground:()=>0,water:()=>-1,circ:24000,halfWidth:1200},20,0);
    const q=p.st;
    Object.assign(q,{mode:'glide',h:200,vs:20.5,vh:-1.24,yaw:0});
    const energy=()=>13*q.h+.5*(q.vs*q.vs+q.vz*q.vz+q.vh*q.vh);
    let gain=-Infinity;
    for(let i=0;i<660;i++){
      const e=energy();
      p.update(1/60,{...idleInput,moveY,camYaw:i<600?0:1.6});
      gain=Math.max(gain,energy()-e);
    }
    expect(gain).toBeLessThan(.00001);
    expect(q.h).toBeLessThan(200);
    const result={h:q.h,yaw:q.yaw};
    p.update(.1,{...idleInput,moveY:-1});
    expect(q.trim).toBeLessThan(.6);
    p.resetMotion();expect(q.trim).toBe(0);
    return result;
  };
  const free=flight(0),trim=flight(1);
  expect(trim.h-free.h).toBeGreaterThan(3);
  expect(trim.yaw).toBeLessThan(free.yaw*.7);
});

it('keeps a deliberate sight separate from use even between frames',()=>{
 const c=new Controls(defaults());
 for(const k of ['KeyQ','KeyE'])c.keyboard(k,true);
 for(const k of ['KeyE','KeyQ'])c.keyboard(k,false);
 expect(c.take('sight')).toBe(true);
 expect(c.take('use')).toBe(false);
 c.keyboard('KeyQ',true);c.keyboard('KeyQ',false);
 expect(c.take('sight')).toBe(false);
});

it('uses one glide axis; modifiers and looking down while coasting do not move it',()=>{
 const fly=(moveY:number,extra={})=>{
   const p=createPlayer({ground:()=>0,water:()=>-1,circ:24000,halfWidth:1200},20,0);
   Object.assign(p.st,{mode:'glide',h:200,vs:18,vh:-1.2,yaw:0});
   for(let i=0;i<180;i++)p.update(1/60,{...idleInput,moveY,...extra});
   return [p.st.vs,p.st.h];
 };
 expect(fly(1,{walk:true,sprint:true,down:true})).toEqual(fly(1));
 expect(fly(0,{pitch:-1.4})).toEqual(fly(0));
 const speeds=[-1,-.5,0,.5,1].map(y=>fly(y)[0]);
 expect(speeds[0]).toBeGreaterThan(0);
 for(let i=1;i<speeds.length;i++)expect(speeds[i]).toBeGreaterThan(speeds[i-1]);
});

it('recognises a simultaneous field glass and interact on the pad',()=>{
 const c=new Controls(defaults());
 c.poll({buttons:Array.from({length:8},(_,i)=>({pressed:i===2||i===5,value:i===2||i===5?1:0})),axes:[]});
 expect(c.take('sight')).toBe(true);
 expect(c.take('use')).toBe(false);
});
