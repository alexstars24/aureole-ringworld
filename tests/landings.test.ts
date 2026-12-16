import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {parseWorld,sampleField} from '../src/ring/field.ts';
import {layoutVillages} from '../src/ring/villages.ts';
import {craftAt,roomRoof,CEILING} from '../src/ring/rooms.ts';
import {valley} from '../src/ring/country.ts';
import {ss} from '../src/ring/noise.ts';
import {fishingGrounds,fishAt} from '../src/ring/shoals.ts';
import {skid,haul,reedBank,cleft,split} from '../src/ring/habitats.ts';
import {Neighbours} from '../src/game/neighbours.ts';

const w=parseWorld(inflateSync(readFileSync('src/assets/world.bin')));
const H=(s:number,z:number)=>sampleField(w.height,s,z);
const D=(s:number,z:number)=>sampleField(w.water,s,z)-H(s,z);
it('keeps two low walking lines through the slot, with a high divider and a transverse return',()=>{
  for(const k of [-.74,.76]){
    const path=(u:number)=>732+50*Math.sin(u/105)+21*Math.sin(u/51)+u*.115
      +k*ss(572,306,Math.abs(u))*(125+39*Math.cos(u/75));
    let grade=0;
    for(let u=-570;u<570;u+=2){
      const s=11945+u,z=path(u),t=path(u+2);
      grade=Math.max(grade,Math.abs(H(s,z)-H(s+2,t))/Math.hypot(2,t-z));
      expect(D(s,z)).toBeLessThan(0);
    }
    expect(grade).toBeLessThan(.2);
    expect(H(11945,732)-H(11945,path(0))).toBeGreaterThan(35);
  }
  for(let v=-139;v<8;v+=2)expect(H(11945-76-v*.29-9*Math.sin(v/23),732+v)).toBeLessThan(194);
});
it('lets a walker take the gravel bar while both flanks are deep enough for diving',()=>{
  for(let s=7170;s<7470;s+=2){
    const z=679+38*Math.sin((s-7092)/96);
    expect(H(s,z)).toBeGreaterThan(115);
    expect(H(s,z)).toBeLessThan(116);
    expect(D(s,z)).toBeLessThan(0);
  }
  for(const z of [655,777])expect(D(7250,z)).toBeGreaterThan(5);
});
it('alternates exposed ribs and deep cuts and leaves no hanging water edges on the new lakes',()=>{
  for(const [s,z,h,n] of [[1500,784,0,7],[20020,712,76,8],[7040,708,114,4]]){
    let last=0,crossings=0,lip=0;
    for(let x=s-540;x<s+540;x+=4){
      const d=D(x,z);if(Math.abs(d)<=1)continue;
      if(last&&Math.sign(d)!==last)crossings++;
      last=Math.sign(d);
    }
    expect(crossings).toBeGreaterThanOrEqual(n);
    for(let x=s-1062;x<s+1060;x+=4)for(let y=z-438;y<z+438;y+=4){
      if(D(x,y)<=0||Math.abs(H(x,y)+D(x,y)-h)>.1)continue;
      for(const [u,v] of [[x+4,y],[x-4,y],[x,y+4],[x,y-4]])if(D(u,v)<=0)lip=Math.min(lip,H(u,v)-h);
    }
    expect(lip).toBeGreaterThan(-.06);
  }
});
it('holds the five inland water surfaces behind real banks',()=>{
  for(const [s,z,h,depth] of [[10156,-894,439,20],[14680,746,271,7],[17222,764,188,22],[17743,-855,134,14],[20322,-838,53,3]]){
    let lip=Infinity,deep=0;
    for(let x=Math.floor((s-1000)/4)*4+2;x<s+1000;x+=4)
      for(let y=Math.max(-1198,Math.floor((z-440)/4)*4+2);y<Math.min(1198,z+440);y+=4){
        if(D(x,y)<=0||Math.abs(H(x,y)+D(x,y)-h)>.1)continue;
        deep=Math.max(deep,D(x,y));
        for(const [u,v] of [[x+4,y],[x-4,y],[x,y+4],[x,y-4]]){
          if(D(u,v)<=0)lip=Math.min(lip,H(u,v)-h);
        }
      }
    expect(lip).toBeGreaterThan(-.06);expect(deep).toBeGreaterThan(depth);
  }
});
it('leaves the timber run, reed spine and both stone lanes continuous and dry',()=>{
  const routes:[(x:number)=>number,number,number,boolean][]=[
    [skid,6100,7820,false],[haul,-670,-408,true],[reedBank,19900,20700,false],
    [cleft,17900,18520,false],[split,380,950,true],
  ];
  for(const [fn,start,end,across] of routes){
    const at=(t:number):[number,number]=>across?[fn(t),t]:[t,fn(t)];
    let wet=-Infinity,grade=0;
    for(let t=start;t<end;t+=2){
      const a=at(t),b=at(t+2);
      wet=Math.max(wet,D(...a));
      grade=Math.max(grade,Math.abs(H(...a)-H(...b))/Math.hypot(a[0]-b[0],a[1]-b[1]));
    }
    expect(wet).toBeLessThan(0);expect(grade).toBeLessThan(.19);
  }
  // A former blade of cliff ran straight across the low waterline here.
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    expect(Math.abs(H(2018,418)-H(2018+8*Math.cos(a),418+8*Math.sin(a)))).toBeLessThan(4);
  }
});
it('places entire shoal orbits under water and above the bed, including room to scatter',()=>{
  const sites=fishingGrounds(w);
  expect(sites.length).toBeGreaterThan(120);
  let min=Infinity;
  for(const q of sites)for(let i=0;i<q.count;i++)for(let t=0;t<=50;t+=5){
    const {s,z,h}=fishAt(q,i,t);
    min=Math.min(min,h-H(s,z)-1.1,H(s,z)+D(s,z)-h);
  }
  expect(min).toBeGreaterThan(.5);
});
it('matches the profile of both street and eave roofs, keeping local trades and roof cuts varied',()=>{
  for(const v of layoutVillages(w)){
    const lots=v.houses.filter(q=>q.room?.fit?.trade==='cottage');
    expect(new Set(lots.map(q=>craftAt(q))).size).toBeGreaterThan(1);
    const roofs=new Set<string>();
    for(const q of lots){
      const st=q.room!.fit!.style!,across=st.streetGable;
      roofs.add(st.roofKind+!!across);
      if(q.round)continue;
      const pitch=Math.tan(st.pitch*(q.loft?1.1:1));
      const y=roomRoof(q,0,0,Infinity);
      expect(y).toBeCloseTo(q.floor+CEILING+(across?q.w:q.d)*pitch*.5);
      expect(roomRoof(q,across?1:0,across?0:1,Infinity)).toBeCloseTo(y-pitch);
    }
    expect(roofs.size).toBeGreaterThan(1);
  }
});
it('blocks an inward step, allows tangential escape, and cannot push a still player through a wall',()=>{
  const bodies=new Neighbours();
  bodies.add(.1,20,17,1.68,.32);
  expect(bodies.slide(23999.55,20.1,.35,17,23999.39,20)[0]).toBeCloseTo(23999.43);
  expect(bodies.slide(23999.55,20.1,.35,17,23999.39,20)[1]).toBe(20.1);
  expect(bodies.slide(0,20,.35,17,0,20)).toEqual([0,20]);
  expect(bodies.slide(23999.93,20,.35,17,0,20)).toEqual([23999.93,20]);
  expect(bodies.slide(.05,20,.35,19,0,20)).toEqual([.05,20]);
  bodies.clear();expect(bodies.gap(0,20,18,.16)).toBe(Infinity);
});

it('keeps the seaward walk low and the mill causeway above two flooded banks',()=>{
  for(const [start,end,low,high] of [[425,1160,6,11],[1870,2490,6,11],[3150,3950,3,4.5],[5000,5510,3,4.5],[17800,18250,8,13],[20080,20900,8,14]]){
    let left=0,right=0;
    for(let s=start;s<end;s+=4){
      const {road,level}=valley(s);
      expect(H(s,road)-level).toBeGreaterThan(low);
      expect(H(s,road)-level).toBeLessThan(high);
      left+=+(D(s,road-75)>0);right+=+(D(s,road+108)>0);
    }
    if(low===3)expect(Math.min(left,right)).toBeGreaterThan(33);
  }
});
it('leaves the western salt floor and the twisting saddle dry, with no broken lip on the wet pans',()=>{
  expect(D(14450,-845)).toBeLessThan(0);
  expect(D(14860,-850)).toBeGreaterThan(1);
  expect(D(15320,-850)).toBeGreaterThan(.45);
  for(let z=-961;z<-690;z+=2){
    const q=z+846+33*Math.sin(185/156),s=14910+185-62*Math.sin(q/48)-27*Math.sin(q/28);
    expect(D(s,z)).toBeLessThan(0);
  }
  let wet=0,lip=Infinity;
  for(let z=-1122;z<-580;z+=4)for(let x=13950;x<15800;x+=4){
    if(D(x,z)<=0)continue;
    wet++;
    for(const [s,y] of [[x+4,z],[x-4,z],[x,z-4],[x,z+4]])if(D(s,y)<0)lip=Math.min(lip,H(s,y)-280);
  }
  expect(wet).toBeGreaterThan(8500);
  expect(lip).toBeGreaterThan(-.06);
});
