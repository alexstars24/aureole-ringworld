import {expect,it} from 'vitest';
import {CIRC} from '../src/ring/const.ts';
import {valley} from '../src/ring/country.ts';
import {rippleBands,currentAt,swells,waveAt,impactWaves} from '../src/ring/water.ts';
import {crosswind} from '../src/ring/wind.ts';
import {launches,rocking,row} from '../src/ring/boatways.ts';
import {createPlayer,idleInput,P} from '../src/game/player.ts';

it('joins river grades without false pools and keeps both engineered lips',()=>{
  const h=(s:number)=>valley(s).level;
  for(const s of [17200,17500,18800,20120]){
    const a=h(s)-h(s-1),b=h(s+1)-h(s);
    expect(a).toBeLessThan(-.01);
    expect(Math.abs(a-b)).toBeLessThan(.002);
  }
  for(let s=14370;s<23120;s++)expect(h(s+1)).toBeLessThanOrEqual(h(s)+1e-10);
  expect([12994,13014,13500,16350,16366,19200,19500,19700].map(h)).toEqual([152,255,255,200,146,54,54,54]);
});

it('carries an idle swimmer and a released boat along the same level mill reach',()=>{
  const boat=Object.assign(launches()[0],{s:4500,z:0});
  const swimmer=createPlayer({circ:CIRC,halfWidth:1200,water:()=>16,ground:()=>5,
    current:(s,z)=>currentAt(s,z,time)},4500,0);
  Object.assign(swimmer.st,{mode:'swim',h:16-P.swimDepth});
  let time=0;
  for(let i=0;i<600;i++){
    row(boat,1/60,{moveX:0,moveY:0},()=>true,currentAt(boat.s,boat.z,time));
    swimmer.update(1/60,idleInput);time+=1/60;
  }
  expect(boat.s).toBeLessThan(4496.5);
  expect(boat.s).toBeGreaterThan(4495);
  expect(boat.speed).toBe(0);
  expect(Math.abs(swimmer.st.s-boat.s)).toBeLessThan(.09);
  expect(swimmer.st.speed).toBeLessThan(.02);
  expect(swimmer.st.h).toBeCloseTo(16-P.swimDepth);
});

it('slows by the bank, runs out of both ends of the reservoir and crosses the join',()=>{
  for(const s of [4500,16340]){
    const {centre,width}=valley(s);
    const mid=currentAt(s,centre,3,12),edge=currentAt(s,centre+width,3,12);
    expect(Math.sign(mid.s)).toBe(s===4500?-1:1);
    expect(Math.abs(mid.s)).toBeGreaterThan(Math.abs(edge.s)+.15);
  }
  for(const t of [0,13,105]){
    expect(currentAt(0,16,t).z).toBeCloseTo(currentAt(CIRC,16,t).z,8);
    expect(crosswind(0,16,t)).toBeCloseTo(crosswind(CIRC,16,t),8);
    expect(waveAt(0,16,t).h).toBeCloseTo(waveAt(CIRC,16,t).h,8);
  }
});

it('moves a moored hull with centimetre waves, not with a separate rocking clock',()=>{
  expect(swells.reduce((s,w)=>s+w.amplitude,0)).toBeLessThan(.03);
  const heights=[];
  for(let i=0;i<180;i++){
    const t=i/15,w=waveAt(4500,0,t),boat=rocking(4500,0,0,t,0,0);
    expect(boat.heave).toBeCloseTo(.91*w.h,8);
    expect(boat.pitch).toBeCloseTo(-.82*w.ds,8);
    heights.push(w.h);
  }
  expect(Math.max(...heights)-Math.min(...heights)).toBeGreaterThan(.018);
});

it('does not let the current pin a boat to a straight quay or push it through',()=>{
  const b=Object.assign(launches()[0],{s:4500,z:0});
  for(let i=0;i<150;i++)row(b,1/60,{moveX:0,moveY:1},(_,z,r)=>z+r<=.95,{s:0,z:.5});
  expect(b.s).toBeGreaterThan(4506);expect(b.z).toBe(0);
});

it('keeps wind slopes continuous at the cut and free of a dominant short repeat',()=>{
  for(const {u,v,period,waves} of rippleBands){
    expect(CIRC/period).toBeCloseTo(Math.hypot(u,v),9);
    // A dominant band can tile even if the other three hide its peak
    // in the combined spectrum. Test each on the old grid axes.
    const power=waves.map(w=>(w.k*w.amplitude)**2);
    for(const axis of ['s','z'] as const){
      const peak=waves.reduce((sum,w,i)=>sum+power[i]*Math.cos(w[axis]*period),0);
      expect(Math.abs(peak)/power.reduce((sum,w)=>sum+w,0)).toBeLessThan(.36);
    }
    for(const w of waves){
      for(const k of [w.a,w.b]){
        expect(Number.isInteger(k)).toBe(true);
        expect(Math.abs(k)).toBeLessThan(64);
      }
      expect(w.s*CIRC/(2*Math.PI)).toBeCloseTo(w.a*u-w.b*v,8);
      expect(w.z*CIRC/(2*Math.PI)).toBeCloseTo(w.a*v+w.b*u,8);
    }
  }
  // Phase-averaged spatial autocorrelation of the slope vector.
  // Search every bearing, not just along and across the wind.
  const waves=rippleBands.flatMap(b=>b.waves);
  const power=waves.map(w=>(w.k*w.amplitude)**2);
  const total=power.reduce((a,b)=>a+b,0);
  expect(Math.sqrt(total/2)).toBeCloseTo(.049,2);
  let peak=0;
  for(let r=.75;r<6;r+=.1)for(let i=0;i<64;i++){
    const x=r*Math.cos(i*Math.PI/64),z=r*Math.sin(i*Math.PI/64);
    const corr=waves.reduce((sum,w,j)=>sum+power[j]*Math.cos(w.s*x+w.z*z),0);
    peak=Math.max(peak,Math.abs(corr)/total);
  }
  expect(peak).toBeLessThan(.5);
});

it('does not replay either short-wave train at the old or new patch spacing',()=>{
  const waves=rippleBands.flatMap(b=>b.waves);
  const power=waves.map(w=>(w.k*w.amplitude)**2),total=power.reduce((a,b)=>a+b);
  for(const d of [12.8,50,64,100,...rippleBands.map(b=>b.period)]){
    for(const axis of ['s','z'] as const){
      const corr=waves.reduce((sum,w,i)=>sum+power[i]*Math.cos(w[axis]*d),0)/total;
      expect(Math.abs(corr)).toBeLessThan(.62);
    }
  }
});

it('slows short waves in the shallows and separates crests from the packet offshore',()=>{
  const shallow=impactWaves(.04,.8),deep=impactWaves(6,.8);
  expect(shallow.phase).toBeLessThan(deep.phase);
  expect(shallow.group/shallow.phase).toBeGreaterThan(.9);
  expect(deep.group/deep.phase).toBeCloseTo(.5);
  expect(deep.broad).toBeGreaterThan(deep.phase);
  expect(impactWaves(6,1.4).k).toBeLessThan(impactWaves(6,.45).k);
});
