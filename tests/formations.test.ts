import {it,expect} from 'vitest';
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {parseWorld,sampleField} from '../src/ring/field.ts';
import {CIRC,NX,NZ} from '../src/ring/const.ts';
import {vault,gallery,stream,garden,vents,discharge,ice,keels,orchard,flowLine} from '../src/ring/formations.ts';
import {caveCap,footbridge,seedBed} from '../src/ring/strata.ts';
import {Masonry} from '../src/ring/masonry.ts';
import {airAt} from '../src/ring/wind.ts';
import {createPlayer,idleInput} from '../src/game/player.ts';
import {atlasLabel} from '../src/ring/atlas.ts';

const world=parseWorld(inflateSync(readFileSync('src/assets/world.bin')));
const h=(s:number,z:number)=>sampleField(world.height,s,z);
const d=(s:number,z:number)=>sampleField(world.water,s,z)-h(s,z);

it('keeps ponds, stream, orchard, reservoir and rim against a bank at their own level',()=>{
  // The cut behind the seven pouring curtains is dry on purpose.
  let drop=0;
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){
    const k=j*NX+i;
    if(!world.wet[k]||i*4+2===16350&&Math.abs(j*4-1198)<64)continue;
    for(const q of [j*NX+(i+1)%NX,j*NX+(i+NX-1)%NX,k+NX,k-NX]){
      if(q>=0&&q<world.height.length&&!world.wet[q])drop=Math.max(drop,world.water[k]-world.height[q]);
    }
  }
  // An unfed 13 m water face beside Needlewater and a 4 m cliff by
  // the glass both escaped tests on selected lakes alone.
  expect(drop).toBeLessThan(.61);
  for(const v of vents){
    expect(d(v.s,v.z)).toBeGreaterThan(4);
    expect(h(v.s,v.z)+d(v.s,v.z)).toBeCloseTo(v.h,1);
  }
  expect(d(garden.s,garden.z)).toBeGreaterThan(4);
  let wet=0,land=0;
  for(let x=-195;x<195;x+=2){
    const depth=d(orchard.s+x,orchard.z);
    if(depth>1.7)wet++;
    if(depth<0)land++;
  }
  expect(wet).toBeGreaterThan(51);expect(land).toBeGreaterThan(21);
});

it('provides a roof, cliff sides, open light wells and a through swim entirely below the upper walk',()=>{
  const body=new Masonry(),cap=caveCap();body.strata.push(cap);
  let covered=0,clear=100;
  for(let x=-154;x<=154;x++){
    const s=vault.s+x,z=vault.z+gallery(x),a=vault.z+stream(x);
    expect(d(s,z)).toBeLessThan(.05);
    expect(d(s,a)).toBeGreaterThan(2);
    const section=cap.at(s,z)!;
    if(section.edge<0)continue;
    covered++;
    clear=Math.min(clear,section.low-h(s,z));
    expect(body.support(s,z,h(s,z))).toBe(-Infinity);
    expect(body.support(s,z,90)).toBeCloseTo(section.high,6);
    expect(body.eyeGap(s,z,section.low+.25,0)).toBeLessThan(0);
    expect(body.eyeGap(s,z,section.low-.25,.05)).toBeGreaterThan(0);
  }
  expect(covered).toBeGreaterThan(239);expect(clear).toBeGreaterThan(11);
  for(const [x,z] of [[-90,-24],[20,27],[111,-4]]){
    expect(cap.at(vault.s+x,vault.z+z)!.edge).toBeLessThan(-4);
    expect(body.support(vault.s+x,vault.z+z,70)).toBe(-Infinity);
  }
  const roof=seedBed();body.strata.push(roof,footbridge());
  expect(body.support(garden.s+18,garden.z-5,190)).toBe(-Infinity);
  expect(body.eyeGap(garden.s,garden.z,70,.19)).toBeGreaterThan(0);
  const [x]=body.push(garden.s+7.15,garden.z-5,109,.38,1.8);
  expect(x).toBeGreaterThan(garden.s+7.15);
  let last=54;
  for(let i=-300;i<1;i++){
    const a=body.support(garden.s+i,garden.z,last);
    expect(Math.abs(a-last)).toBeLessThan(.42);
    last=a;
  }
  expect(last).toBeCloseTo(110,2);
});

it('pins the clock to the pressure sequence and wraps wind across the seam',()=>{
  for(const t of [0,3.14,42.27,816.6])expect(airAt(0,400,t)).toBeCloseTo(airAt(CIRC,400,t),8);
  for(const v of vents){
    expect(discharge(v.delay+3,v.delay)).toBeGreaterThan(.78);
    expect(discharge(v.delay+18,v.delay)).toBe(0);
    expect(discharge(39*230+v.delay+3,v.delay)).toBeCloseTo(discharge(v.delay+3,v.delay),7);
  }
});
it('cuts staggered transverse fissures and parallel fins; firm snow still permits deliberate braking',()=>{
  const grooves=(f:(i:number)=>number,r:number,depth:number)=>{
    let pits=0;
    for(let i=-r;i<r;i+=2)if(Math.min(f(i-12),f(i+12))-f(i)>depth)pits++;
    return pits;
  };
  expect(grooves(x=>h(ice.s+x,ice.z+flowLine(x)),228,4)).toBeGreaterThan(4);
  const profile=Array.from({length:102},(_,i)=>h(keels.s+136,keels.z-185+4*i));
  expect(Math.max(...profile)-Math.min(...profile)).toBeGreaterThan(30);
  expect(atlasLabel(ice.s,ice.z)).toBe('The Blue Stair');
  const coast=(s:number,walk:boolean)=>{
    const player=createPlayer({circ:CIRC,halfWidth:1200,ground:()=>441,water:()=>300},s,ice.z);
    player.st.speed=player.st.vs=4;
    for(let i=0;i<60;i++)player.update(1/60,{...idleInput,walk});
    return player.st.s-s;
  };
  expect(coast(ice.s,false)).toBeGreaterThan(1.6);
  expect(coast(ice.s,true)).toBeLessThan(.68);
  expect(coast(vault.s,false)).toBeLessThan(.22);
});
