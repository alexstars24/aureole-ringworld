import { expect, it } from 'vitest';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {parseWorld,sampleField} from '../src/ring/field.ts';
import {boatways,course,clearHull,launches,row,passenger,passing,rippleAtBlade,rocking} from '../src/ring/boatways.ts';
import {layoutVillages,localToStrip} from '../src/ring/villages.ts';
import {roomFloor,roomIndex,pushRoom,roomLocal,roomAt,blocksSight,CEILING} from '../src/ring/rooms.ts';
import {valley} from '../src/ring/country.ts';
import {dryWash,granite,rainShadow,savanna} from '../src/ring/rain-shadow.ts';
import {DX,HW,NX,NZ,stripToWorld} from '../src/ring/const.ts';
import {roots} from '../src/render/pondweed.ts';
import {Scene,Vector3} from 'three/webgpu';
import {createBoats} from '../src/render/boats.ts';
import {createPlayer,idleInput} from '../src/game/player.ts';
const world=parseWorld(inflateSync(readFileSync('src/assets/world.bin')),JSON.parse(readFileSync('src/assets/places.json','utf8')));

it('fits all five launch keels and frees a stranded bow by backing water',()=>{
  const depth=(s:number,z:number)=>sampleField(world.water,s,z)-sampleField(world.height,s,z);
  for(const b of launches()){
    for(const t of [-2.19,-1.26,0,1.26,2.19])
      expect(depth(b.s+t*Math.cos(b.yaw),b.z+t*Math.sin(b.yaw))).toBeGreaterThan(.54);
  }
  const b=launches()[0],limit=b.s+8;
  for(let i=0;i<120;i++)row(b,1/30,{moveX:0,moveY:1},(s,z,r)=>s+r<=limit);
  expect(b.s).toBeGreaterThan(limit-3);
  expect(b.s+2.19+.43).toBeLessThanOrEqual(limit);
  for(let i=0;i<60;i++)row(b,1/30,{moveX:0,moveY:-1},(s,z,r)=>s+r<=limit);
  expect(b.s).toBeLessThan(limit-5);
});
it('places an embarked passenger on the thwart and both exits clear through every turn',()=>{
  for(const b of boatways)for(let t=0;t<250;t+=2.43){
    const hull={...course(b,t),h:0};
    const p=passenger(b,t);
    expect(Math.hypot(p.s-hull.s,p.z-hull.z)).toBeCloseTo(1.35,5);
    for(const k of [-1,1]){
      const {s,z}=passenger(b,t,k);
      expect(clearHull(s,z,.43,.35,1.8,hull)).toEqual([s,z]);
    }
  }
});

it('keeps moving palms on both handles through a complete stroke',()=>{
  const boats=createBoats(new Scene(),()=>2),boat=boats.fleet[0];
  for(let i=0;i<60;i++){
    const t=i*.04,{s,z}=course(boat.route,t);
    boats.update(new Vector3(...stripToWorld(s,2,z)),t);boat.root.updateMatrixWorld(true);
    for(const [i,{fore,upper}] of boat.arms.entries()){
      const palm=fore.localToWorld(new Vector3(0,-.312,0));
      const grip=boat.oars[i].localToWorld(new Vector3(i?-.54:.54,0,0));
      expect(palm.distanceTo(grip)).toBeLessThan(.001);
      expect(upper.localToWorld(new Vector3(0,-.235,0)).distanceTo(fore.getWorldPosition(new Vector3()))).toBeLessThan(.001);
    }
  }
});
it('diverts the crew and its passenger round a launch on a straight or in a turn',()=>{
  for(const b of boatways){
    const [,,a,r,v]=b,period=(4*a+2*Math.PI*r)/v;
    for(const at of [0,.25,.58,.84]){
      const launch={...launches()[0],...course(b,period*at)};
      const pilot=passing(b,[launch]);
      let last=pilot.at(0),nearest=Infinity,maxSpeed=0,error=0;
      for(let i=1;i<period*18;i++){
        const t=i/18,p=pilot.at(t),seat=passenger(b,t,0,p);
        nearest=Math.min(nearest,Math.hypot(p.s-launch.s,p.z-launch.z));
        maxSpeed=Math.max(maxSpeed,18*Math.hypot(p.s-last.s,p.z-last.z));
        error=Math.max(error,Math.abs(Math.hypot(seat.s-p.s,seat.z-p.z)-1.35));
        last=p;
      }
      expect(nearest).toBeGreaterThan(6);
      expect(maxSpeed).toBeLessThan(6);
      expect(error).toBeLessThan(1e-6);expect(pilot.late()).toBe(0);
    }
  }
});
it('uses the actual blade tip for a splash and the shared swell when stopped',()=>{
  const boats=createBoats(new Scene(),()=>2),q=boats.dinghies[0],b=q.route;
  b.yaw=.87;
  let count=0,error=0;
  for(let i=0;i<240;i++){
    const mask=row(b,1/60,{moveY:i<120?1:0,moveX:i>=120?1:0},()=>true);
    if(!mask)continue;
    boats.update(new Vector3(...stripToWorld(b.s,2,b.z)),i/60);
    for(const [j,k] of [-1,1].entries())if(mask&(j+1)){
      const p=rippleAtBlade(b,k),w=new Vector3(...stripToWorld(p.s,2,p.z));
      const tip=q.oars[j].localToWorld(new Vector3(k*2.057,0,0));
      error=Math.max(error,tip.distanceTo(w));count++;
    }
  }
  expect(count).toBeGreaterThanOrEqual(4);expect(error).toBeLessThan(.19);
  const p=rocking(1450,3,0,0,1,0),n=rocking(1450,3,0,1,1,0);
  expect(p.heave).not.toBe(n.heave);
  expect(rocking(1450+24000,3,0,0,1,0).heave).toBeCloseTo(p.heave,7);
});
it('keeps the last two terrain rows continuous at both glass edges and the dry belt off the town',()=>{
  let max=0;
  for(let i=0;i<NX;i++)for(const sign of [-1,1]){
    const edge=i+(sign>0?0:(NZ-1)*NX);
    max=Math.max(max,Math.abs(world.height[edge]-world.height[edge+sign*NX]));
  }
  expect(max).toBeLessThan(.025);expect(sampleField(world.height,0,HW)).toBeCloseTo(sampleField(world.height,NX*DX,HW));
  expect(rainShadow(12550,720)).toBeGreaterThan(.9);expect(rainShadow(12800,275)).toBe(0);
});
it('ripens once across each high pasture, leaving the river and the opposite bank green',()=>{
  for(let z=600;z<=HW;z+=40){
    let last=savanna(9500,z),jump=0,back=0;
    expect(last).toBe(0);
    for(let s=9504;s<=10700;s+=4){
      const next=savanna(s,z);
      jump=Math.max(jump,next-last);back=Math.max(back,last-next);
      last=next;
    }
    expect(last).toBe(1);
    expect(back).toBe(0);
    expect(jump).toBeLessThan(.015);
  }
  for(let s=9500;s<=12500;s+=16){
    const {centre,width}=valley(s);
    expect(savanna(s,centre+width)).toBe(0);
    expect(savanna(s,-750)).toBe(0);
  }
  expect(savanna(9930,870)).toBe(0);
  expect(savanna(10380,778)).toBeGreaterThan(.99);
  expect(savanna(10650,790)).toBe(1);
  expect(savanna(18906,778)).toBe(0);
});
it('uses the same floor outline, hearth and window posts for rooms in any orientation',()=>{
  const houses=layoutVillages(world).flatMap(v=>v.houses);
  for(const q of houses){
    const fit=q.room?.fit;if(!fit)continue;
    const [s,z]=localToStrip(q.s,q.z,q.heading,0,.23),sound=roomAt([q],s,z,q.floor);
    expect(sound?.rug).toBe(true);expect(!!sound?.hearth).toBe(!!fit.stove);
    expect(roomAt([q],s,z,q.floor+CEILING+.1)).toBeNull();
    if(q.round){
      const [x,t]=localToStrip(q.s,q.z,q.heading,q.w*.44,q.w*.44);
      expect(roomAt([q],x,t,q.floor)).toBeNull();
    }else{
      const t=fit.windows[0],x=q.w/2-.08;
      expect(blocksSight(q,x,t,1.52)).toBe(true);
      expect(blocksSight(q,x,t+.29,1.52)).toBe(false);
      expect(blocksSight(q,x,t+.29,2.04)).toBe(true);
    }
  }
});

it('keeps whole boat circuits in deep water, without jumps at a turn or the seam',()=>{
  for(const route of boatways){
    const [,,a,r,speed]=route,period=(4*a+2*Math.PI*r)/speed;
    let depth=Infinity,error=0;
    for(let i=0;i<720;i++){
      const p=course(route,i*period/720),next=course(route,(i+1)*period/720);
      error=Math.max(error,Math.abs(Math.hypot(next.s-p.s,next.z-p.z)-period*speed/720));
      for(const x of [-3,0,3])for(const z of [-3,0,3])depth=Math.min(depth,
        sampleField(world.water,p.s+x,p.z+z)-sampleField(world.height,p.s+x,p.z+z));
    }
    expect(depth).toBeGreaterThan(1.5);expect(error).toBeLessThan(.001);
  }
});
it('pushes a surface swimmer aside but leaves a diver below the hull',()=>{
  const boat={s:20,z:-10,h:0,yaw:Math.PI/2};
  expect(clearHull(20,-10,-1.25,.35,1.8,boat)[0]).toBeCloseTo(18.76);
  expect(clearHull(20,-10,-2,.35,1.8,boat)).toEqual([20,-10]);
});
it('gives every village lot fittings and a continuous clear threshold in the local frame',()=>{
  const houses=layoutVillages(world).flatMap(v=>v.houses),find=roomIndex(houses);
  for(const q of houses){
    const room=q.room!;expect(room.furniture.length).toBeGreaterThanOrEqual(3);
    const edge=room.fit?.front??q.d/2;
    for(const z of [edge+.12,edge,edge-.52,.28]){
      const [s,t]=localToStrip(q.s,q.z,q.heading,0,z);
      expect(find(s,t).includes(q)).toBe(true);
      const [x,d]=roomLocal(q,s,t);expect(Math.abs(x)).toBeLessThan(.001);
      expect(Math.abs(roomFloor(q,x,d,q.floor)-q.floor)).toBeLessThan(.24);
      expect(pushRoom(q,x,d,.35,0,1.8)).toEqual([x,d]);
    }
  }
});
it('catches an early airborne press just before clearing a ledge, but never adds altitude',()=>{
  const p=createPlayer({ground:s=>s<1?20:0,water:()=>-4,circ:24000,halfWidth:1200},0,0);
  for(let j=0;j<80;j++){
    const y=p.st.h;
    p.update(1/60,{...idleInput,moveY:1,jumpPressed:j===0||j===8});
    if(p.st.mode==='glide')expect(p.st.h).toBeLessThan(y);
  }
  expect(p.st.mode).toBe('glide');
});

const jump={...idleInput,moveY:1,jump:true,jumpPressed:true};
function atEdge(rise:number,depth:number,wet=false,roof=false){
  const lip=(s:number)=>s>=10&&s<10+depth;
  const ground=(s:number,_:number,h=0)=>lip(s)&&h>=rise-.2?rise:wet?-6:0;
  const p=createPlayer({ground,platform:(s,_,h)=>lip(s)&&h>=rise-.2?rise:-Infinity,circ:24000,halfWidth:1200,water:()=>wet?0:-6,
    collide:(s,z,r,h)=>roof&&h>.42&&h<.96?[s-1,z]:h<rise&&s>10-r&&s<10+depth+r?[s<10+depth/2?10-r:10+depth+r,z]:[s,z]},9.6,0);
  if(wet)Object.assign(p.st,{mode:'swim',h:-1.25});
  return p;
}
it('pulls out of the water onto a low wharf, without passing through its edge',()=>{
  const p=atEdge(1.35,4,true);p.update(1/60,jump);expect(p.st.mode).toBe('mantle');
  for(let i=0;i<64;i++){
    p.update(1/60,{...jump,jumpPressed:false,moveY:0});
    if(p.st.s>10)expect(p.st.h).toBeGreaterThanOrEqual(1.35-1e-5);
  }
  expect(p.st.mode).toBe('ground');expect(p.st.s).toBeGreaterThan(10.35);expect(p.st.h).toBeCloseTo(1.35);
});
it('crosses a narrow parapet but refuses a high step, a low overhead beam or a submerged start',()=>{
  for(const width of [.31,.9]){
    const p=atEdge(1.12,width);p.update(1/60,jump);expect(p.st.mode).toBe('mantle');
    for(let i=0;i<60;i++)p.update(1/60,{...jump,jumpPressed:false,moveY:0});
    expect(p.st.s).toBeGreaterThan(10.34+width);expect(p.st.h).toBe(0);
  }
  const submerged=atEdge(1.35,4,true);Object.assign(submerged.st,{submerged:1,h:-2.25});
  for(const q of [atEdge(1.82,3),atEdge(1,4,false,true),submerged]){
    q.update(1/60,jump);expect(q.st.mode).not.toBe('mantle');
  }
});


it('joins the west kettles under water but leaves the winding divide dry',()=>{
  const depth=(x:number,z:number)=>sampleField(world.water,8670+x,-860+z)-sampleField(world.height,8670+x,-860+z);
  for(const [x,z] of [[-226,-77],[-109,-53],[63,-101],[208,-63],[-149,91],[65,92],[240,117]])
    expect(depth(x,z)).toBeGreaterThan(2);
  for(let x=-205;x<=-122;x+=2)
    expect(depth(x,-61+.27*(x+167)-6*Math.sin(x/13))).toBeGreaterThan(.5);
  for(let x=-300;x<=300;x+=3)
    expect(depth(x,6+23*Math.sin(x/85)+9*Math.sin(x/31))).toBeLessThan(-.5);
});

it('regrows the same submerged patches after a circuit without floating roots or exposed tips',()=>{
  const silt=new Uint8Array(world.height.length*2);
  const patch=(x:number)=>{
    const leaves:number[][]=[];
    for(let i=x-17;i<=x+17;i++)for(let j=-17;j<=17;j++)
      roots(world,i,j,(...row)=>leaves.push(row),silt);
    return leaves;
  };
  const leaves=patch(4500/4);
  expect(leaves.length).toBeGreaterThan(40);
  expect(patch((4500+NX*DX)/4)).toEqual(leaves);
  for(const [s,h,z,size] of leaves){
    expect(h).toBe(sampleField(world.height,s,z));
    expect(h+size).toBeLessThan(sampleField(world.water,s,z));
  }
});

it('accepts an early press on approach, not a slope or a low step',()=>{
  for(const hz of [30,60,120]){
    const p=atEdge(1.12,.31);
    p.st.s=8.95;p.update(1/hz,jump);expect(p.st.mode).toBe('mantle');
    for(let i=0;i<hz&&p.st.mode==='mantle';i++){
      const {s,h}=p.st;
      p.update(1/hz,{...jump,jumpPressed:false});
      expect(Math.hypot(p.st.s-s,p.st.h-h)*hz).toBeLessThan(9);
      if(p.st.s>10&&p.st.s<10.31)expect(p.st.h).toBeGreaterThanOrEqual(1.12);
    }
    expect(p.st.s).toBeGreaterThan(10.65);
  }
  const step=atEdge(.29,2);
  const slope=createPlayer({circ:24000,halfWidth:1200,water:()=>-5,ground:s=>.64*s},0,0);
  for(const p of [step,slope]){
    p.update(1/60,jump);expect(p.st.mode).toBe('air');
  }
});

it('cuts actual pools and sills along the mill bank and under the lake, before shading',()=>{
  const depth=(s:number,z:number)=>sampleField(world.water,s,z)-sampleField(world.height,s,z);
  // A single tilted plane may have a large range. Require a hollow
  // below both neighbours along the bank and a convex lake shoulder.
  const bar=depth(4528,-14);
  expect(bar-Math.max(depth(4520,-14),depth(4536,-14))).toBeGreaterThan(.75);
  expect(Math.min(depth(13516,-180),depth(13516,-156))-depth(13516,-172)).toBeGreaterThan(.53);
  for(let s=4520;s<=4600;s+=2)expect(depth(s,-14)).toBeGreaterThan(2.17);
});

it('cuts the seasonal wash below both shoulders of the dry pasture',()=>{
  let channels=0;
  for(let z=445;z<1030;z+=7){
    let run=0,near=0;
    for(let s=10400;s<10900;s+=4){
      const w=dryWash(s,z);
      if(w.run>run){near=s;run=w.run;}
    }
    const h=(d:number)=>sampleField(world.height,near+d,z);
    if(run>.8&&h(0)<(h(-72)+h(72))*.5-1)channels++;
  }
  expect(channels).toBeGreaterThan(44);
});

it('exposes walkable granite in the height field, not just a colour mask',()=>{
  const ground=(s:number,z:number)=>sampleField(world.height,s,z);
  for(const [s,z] of [[10449,704],[10536,897],[10791,569],[10983,786],[11226,441]]){
    expect(granite(s,z)).toBeGreaterThan(3);
    expect(ground(s,z)-(ground(s,z-35)+ground(s,z+35))/2).toBeGreaterThan(2);
  }
  expect(granite(10449,-704)).toBe(0);
  let steps=0,steep=0;
  for(let z=500;z<1010;z+=4)for(let s=10400;s<11120;s+=4){
    const h=ground(s,z);
    if(Math.max(Math.abs(ground(s+4,z)-h),Math.abs(ground(s,z+4)-h))>1.8)steep++;
    steps++;
  }
  expect(steep/steps).toBeLessThan(.03);
});
