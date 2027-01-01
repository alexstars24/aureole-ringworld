import { expect,it } from 'vitest';
import { createPlayer, P, idleInput as idle } from '../src/game/player.ts';
import { Neighbours } from '../src/game/neighbours.ts';
import { lensPadding } from '../src/game/camera.ts';
import { createFollow, DEFAULT_ORBIT } from '../src/game/follow.ts';
import { Controls,defaults } from '../src/game/controls.ts';
import { travelHints } from '../src/ui/hud.ts';
import { preferenceRows, type Direction } from '../src/ui/preferences.ts';

const world={ground:()=>0,water:()=>-10,halfWidth:1200,circ:24000};

it('responds to a short step between frames and does not repeat it on release',()=>{
  const c=new Controls(defaults());
  c.keyboard('KeyA',true);c.keyboard('KeyA',false);
  expect(c.movement().moveX).toBe(-1);expect(c.movement().moveX).toBe(0);
  c.keyboard('KeyW',true);expect(c.movement().moveY).toBe(1);
  c.keyboard('KeyW',false);expect(c.movement().moveY).toBe(0);
});

it('starts a jump immediately and does not carry the dash timer through landing',()=>{
  for(const hz of [30,60,120]){
    const pl=createPlayer(world,10,0);
    const run={...idle,sprint:true,moveY:1};
    for(let i=0;i<hz/10;i++)pl.update(1/hz,run);
    expect(pl.st.dash).toBeGreaterThan(0);
    pl.update(1/hz,{...run,jumpPressed:true});
    expect(pl.st.h).toBeGreaterThan(0);expect(pl.st.dash).toBe(0);
    for(let i=1;i<hz/3;i++)pl.update(1/hz,run);
    expect(pl.st.h).toBeCloseTo(P.jumpV/3-P.gravity/18,6);
    for(let i=0;i<hz/2;i++)pl.update(1/hz,run);
    expect(pl.st.mode).toBe('ground');expect(pl.st.speed).toBe(P.sprint);
  }
});

it('brakes to the same spot at different frame rates and corners without a speed discontinuity',()=>{
  const run=(hz:number)=>{
    const pl=createPlayer(world,10,0);
    for(let i=0;i<hz;i++)pl.update(1/hz,{...idle,moveY:1});
    return pl;
  };
  const dist=[30,60,120].map(hz=>{
    const pl=run(hz),s=pl.st.s;
    for(let i=0;i<hz/2;i++)pl.update(1/hz,idle);
    return pl.st.s-s;
  });
  expect(Math.max(...dist)).toBeLessThan(.2);
  expect(Math.max(...dist)-Math.min(...dist)).toBeLessThan(.00001);
  const turn=[-.001,.001].map(angle=>{
    const pl=run(60);pl.update(1/60,{...idle,camYaw:angle,moveX:1});
    return pl.st.vz;
  });
  expect(Math.abs(turn[0]-turn[1])).toBeLessThan(.005);
});

it('damps stair edges without adding an upward lens kick to a drop',()=>{
  const rig=createFollow({terrain:world.ground,water:world.water,rooms:()=>[],eyeGap:()=>Infinity,nearSpacing:1});
  const eye=(oldH:number,h:number,air:boolean,wasAir:boolean)=>rig.frame(1/60,
    {s:10,z:0,h,yaw:0,mode:air?'air':'ground',submerged:0},oldH,wasAir?'air':'ground',
    {dist:4.8,pitch:.1,yaw:.1},defaults(),[]).eye.h;
  rig.reset(4.8);
  for(let i=12;i>1;i--)eye(i/3,(i-1)/3,true,true);
  expect(eye(.33,0,false,true)).toBeCloseTo(1.59);
  const step=eye(0,.24,false,false);
  expect(step).toBeGreaterThan(1.59);expect(step).toBeLessThan(1.69);
  rig.reset(4.8);expect(eye(0,0,false,false)).toBeCloseTo(1.59);
});

it('keeps prompts brief even when the shore repeatedly changes movement mode',()=>{
  const hint=travelHints();
  expect(hint(0,'swim')).toBe('swim');hint(.5,null);
  expect(hint(1,'swim')).toBe('swim');expect(hint(3.3,'swim')).toBeNull();
  expect(hint(5,'slope')).toBe('slope');expect(hint(6,'swim')).toBeNull();
  expect(hint(50,'swim')).toBeNull();hint(51,null);expect(hint(52,'swim')).toBe('swim');
});

it('shows the saved music level and clamps held directional changes at the limits',()=>{
  const o=defaults(),buttons=new Map<string,(dir:Direction)=>void>();
  const rows=()=>preferenceRows(o,(label,fn,value)=>{buttons.set(label,fn);return label+value;},rows,true);
  expect(rows()).toContain('Music65%');
  expect(rows()).toContain('Footsteps50%');
  for(let i=0;i<6;i++)buttons.get('Footsteps')!(-1);
  expect(o).toEqual({...defaults(),footsteps:0});
  buttons.get('Music')!(-1);expect(o.music).toBe(.6);
  for(let i=0;i<15;i++)buttons.get('Music')!(1);
  expect(o.music).toBe(1);
  buttons.get('Music')!(0);expect(o.music).toBe(0);
});

it('consumes a wing edge once across substeps, keeps its cue and never edits the caller input',()=>{
  const pl=createPlayer(world,7,0);
  Object.assign(pl.st,{mode:'air',h:75,vs:26,speed:26,vh:-2});
  const press=Object.freeze({...idle,jumpPressed:true});
  pl.update(.1,press);
  expect(pl.st.mode).toBe('glide');
  expect(pl.st.events.filter(e=>e==='open-wing')).toHaveLength(1);
  expect(pl.st.events).not.toContain('jump');
  pl.update(.1,idle);
  expect(pl.st.events).toEqual([]);
});

it('applies the same glide and turn over one long frame as six short frames',()=>{
  const run=(frames:number)=>{
    const pl=createPlayer(world,10,0);
    Object.assign(pl.st,{mode:'air',h:70,vs:4.7,speed:4.7});
    for(let i=0;i<frames;i++)pl.update(.1/frames,{...idle,camYaw:.8,jumpPressed:i===0});
    return pl.st;
  };
  const slow=run(1),fast=run(6);
  for(const k of ['s','z','h','vs','vz','vh','bank'] as const)expect(slow[k]).toBeCloseTo(fast[k],8);
});

it('keeps the direction of a wall correction even when it crosses the seam',()=>{
  const pl=createPlayer({...world,collide:(_,z)=>[.01,z]},world.circ-.02,0);
  Object.assign(pl.st,{mode:'air',h:5,vs:-2,vz:1});
  pl.update(1/60,idle);
  expect(pl.st.vs).toBe(0);
  expect(pl.st.vz).toBeGreaterThan(.9);
  expect(pl.st.s).toBeCloseTo(.01);
});

it('keeps a walking neighbour solid without operating the camera',()=>{
  const bodies=new Neighbours(),st=createPlayer(world,10,0).st;
  const rig=createFollow({terrain:world.ground,water:world.water,rooms:()=>[],nearSpacing:1,
    eyeGap:(...args)=>bodies.cameraGap(...args)});
  rig.reset(4.8);
  for(let i=-60;i<=60;i++){
    bodies.clear();bodies.add(3,0,0,3,.4);bodies.sealScenery();bodies.add(9,i/30,0,1.9,.34);
    expect(bodies.cameraGap(3,0,1,.16)).toBeLessThan(0);
    if(!i)expect(bodies.slide(9.3,0,.35,0,10,0)[0]).toBeCloseTo(9.69);
    const v=rig.frame(1/60,st,0,'ground',{dist:4.8,pitch:0,yaw:0},{motion:true,firstPerson:false},[]);
    expect(v.visible).toBe(true);expect(rig.arm()).toBeCloseTo(4.8,5);
  }
});

it('places the walking body beside the reticle and inside both vertical margins',()=>{
  const rig=createFollow({terrain:world.ground,water:world.water,rooms:()=>[],nearSpacing:1,eyeGap:()=>Infinity});
  const st=createPlayer(world,0,0).st;
  rig.reset(DEFAULT_ORBIT);
  for(const pitch of [-.155,0,.13]){
    const orbit={dist:DEFAULT_ORBIT,pitch,yaw:0};
    const {pos,up,tgt}=rig.frame(1/60,st,0,'ground',orbit,{motion:true,firstPerson:false},[]).transform!;
    const screen=(h:number)=>{
      const v=[-pos[0],h-24000/(2*Math.PI)-pos[1],-pos[2]];
      const depth=v.reduce((s,a,i)=>s+a*(tgt[i]-pos[i]),0);
      return .5-v.reduce((s,a,i)=>s+a*up[i],0)/(2*depth*Math.tan(31*Math.PI/180));
    };
    expect(pos[2]).toBeGreaterThan(.3);
    expect(screen(0)).toBeLessThan(.96);
    expect(screen(1.67)).toBeGreaterThan(.2);
    expect(screen(0)-screen(1.67)).toBeGreaterThan(.43);
  }
});

it('keeps the steep rear view at waist height but still hides beside the arm',()=>{
  const rig=createFollow({terrain:world.ground,water:world.water,rooms:()=>[],nearSpacing:1,
    // Soft avoidance leaves a 0.50 m arm for a ledge 0.30 m behind us.
    eyeGap:(_s,z)=>z+.30});
  const st=createPlayer(world,0,0).st;
  st.yaw=Math.PI/2;
  const orbit={dist:DEFAULT_ORBIT,pitch:1.42,yaw:st.yaw};
  const frame=()=>rig.frame(1/60,st,0,'ground',orbit,{motion:true,firstPerson:false},[]);
  rig.reset(DEFAULT_ORBIT);
  for(let i=0;i<16;i++)expect(frame().visible).toBe(true);
  expect(rig.arm()).toBeCloseTo(.5,2);
  st.yaw=0;
  expect(frame().visible).toBe(false);
});

it('allows gentle weight only in the moving eye, never changing aim or the reduced-motion view',()=>{
  const rig=createFollow({terrain:world.ground,water:world.water,rooms:()=>[],nearSpacing:1,eyeGap:()=>Infinity});
  const st=createPlayer(world,10,0).st,orbit={dist:4.8,yaw:.53,pitch:.38};
  for(const motion of [true,false]){
    const v=rig.frame(1/60,st,0,'ground',orbit,{motion,firstPerson:true},[],false,-.013);
    expect(v.eye.h).toBeCloseTo(P.eye-(motion?.013:0),6);
    expect(v.eye.pitch).toBe(orbit.pitch);expect(v.eye.yaw).toBe(orbit.yaw);
  }
});

it('maps the same rope actions on keys and pad without stealing walking or diving',()=>{
  const c=new Controls(defaults()),look={yaw:0,pitch:0};
  c.keyboard('KeyW',true);c.keyboard('KeyX',true);
  expect(c.travel(look,true)).toMatchObject({moveY:1,reel:true,slack:false});
  expect(c.travel(look,false).reel).toBe(false);
  c.keyboard('KeyC',true);
  expect(c.travel(look,true)).toMatchObject({reel:false,slack:false});
  c.keyboard('KeyX',false);
  expect(c.travel(look,true)).toMatchObject({moveY:1,reel:false,slack:true});
  expect(c.travel(look,false)).toMatchObject({slack:false,down:true});
  c.clear();
  const pad=(code:number)=>c.poll({axes:[],buttons:Array.from({length:6},(_,i)=>({pressed:i===code,value:+(i===code)}))});
  pad(4);expect(c.take('grab')).toBe(true);
  pad(3);expect(c.travel(look,true).reel).toBe(true);
  pad(1);expect(c.travel(look,true).slack).toBe(true);
  c.poll(null);expect(c.travel(look,true).slack).toBe(false);
});

it('holds a continuous eye frame at both poles, even on an instant full-zoom turn',()=>{
  const rig=createFollow({terrain:world.ground,water:world.water,rooms:()=>[],nearSpacing:1,eyeGap:()=>Infinity});
  const st=createPlayer(world,10,0).st;
  for(const dist of [1.7,4.8,13.5])for(const pitch of [-Math.PI/2,Math.PI/2]){
    rig.reset(dist);
    const view=rig.frame(1/60,st,0,'ground',{dist,yaw:1.28,pitch},{motion:false,firstPerson:false},[]);
    const {up,tgt,pos}=view.transform!;
    expect(tgt.reduce((d,x,i)=>d+(x-pos[i])*up[i],0)).toBeCloseTo(0,6);
    expect(view.eye.pitch).toBe(pitch);
    expect(view.visible).toBe(true);
    if(pitch<0)expect(view.eye.h).toBeLessThan(P.eye+1);
    else expect(view.eye.h).toBeGreaterThan(.6);
    const eye=rig.frame(1/60,st,0,'ground',{dist,yaw:0,pitch},{motion:true,firstPerson:true},[]);
    expect(eye.eye.h).toBeCloseTo(P.eye);
    expect(eye.visible).toBe(false);
  }
});

it('includes distant rock in the requested glide orbit even after a camera cut',()=>{
  const n=new Neighbours(),st=createPlayer(world,50,0).st;
  const lens={near:.04,fov:62,aspect:2};
  const rig=createFollow({terrain:world.ground,water:world.water,rooms:()=>[],nearSpacing:1,
    lens,eyeGap:(...args)=>n.cameraGap(...args)});
  const rock={s:33,z:0,h:1,r:.4,top:2,at:(s:number,z:number)=>
    Math.hypot(s-33,z)<.4?{low:0,high:3}:undefined};
  st.mode='glide';
  const orbit={dist:13.5,yaw:0,pitch:0};
  rig.reset(orbit.dist);
  for(let i=0;i<60;i++){
    n.clear();n.scenery(st.s,st.z,st.h,[],[rock],rig.range(st.h,orbit.dist));n.sealScenery();
    const view=rig.frame(1/60,st,0,'glide',orbit,{motion:true,firstPerson:false},[]);
    expect(view.eye.s).toBeGreaterThan(33.45);
    expect(view.eye.yaw).toBe(orbit.yaw);
  }
  expect(rig.arm()).toBeGreaterThan(16);
  expect(rig.arm()).toBeLessThan(16.6);
  expect(st.s).toBe(50);
});

it('keeps the full near rectangle in front of a wall without changing aim or user zoom',()=>{
  const lens={near:.04,fov:62,aspect:1};
  const st=createPlayer(world,50,0).st,orbit={dist:4.8,yaw:0,pitch:0};
  const rig=createFollow({terrain:world.ground,water:world.water,rooms:()=>[],nearSpacing:1,
    lens,eyeGap:(s,z,h,r)=>s-48-r});
  let previous=Infinity;
  for(const aspect of [1,2,4,7]){
    lens.aspect=aspect;rig.reset(orbit.dist);
    const v=rig.frame(1/60,st,0,'ground',orbit,{motion:false,firstPerson:false},[]);
    const y=lens.near*Math.tan(lens.fov*Math.PI/360);
    expect(v.eye.s-48).toBeGreaterThan(Math.hypot(lens.near,y,y*aspect));
    expect(rig.arm()).toBeLessThan(previous);
    expect(v.eye.pitch).toBe(0);
    previous=rig.arm();
  }
  expect(orbit.dist).toBe(4.8);
  expect(lensPadding(.04,23,2)).toBeLessThan(lensPadding(.04,62,2));
});
