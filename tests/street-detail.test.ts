import { expect,it } from 'vitest';
import { Builder, nearKey, WOOD, JOINERY, ENDGRAIN, WALL } from '../src/render/masonry-kit.ts';
import { charterFront } from '../src/render/charter-front.ts';
import { Masonry } from '../src/ring/masonry.ts';
import { R } from '../src/ring/const.ts';
import { shop } from '../src/render/household.ts';
import { household,roomAt,roomSoffit,pushRoom,CEILING } from '../src/ring/rooms.ts';
import { market,marketWear,workday } from '../src/ring/workday.ts';
import type { House } from '../src/ring/villages.ts';

it('packs each vertex stream across several page boundaries without a stray tail',()=>{
  const b=new Builder(),n=32769;
  for(let i=0;i<n;i++)b.v(0,12,0,[0,1,0],[.25,.75,0],i,-i,4,i+7,i+1);
  const data=b.finish();
  expect(data.indoor).toHaveLength(n*4);expect(data.col).toHaveLength(n*4);
  expect(data.meta2).toHaveLength(n*2);
  for(const i of [0,16383,16384,16385,32767,32768]){
    expect(data.pos[i*3+1]).toBeCloseTo(12-R,3);
    expect(data.nrm[i*4+1]).toBe(32767);expect(data.col[i*4+1]/32767.5).toBeCloseTo(.75,4);
    expect(data.col[i*4+3]).toBe(4);
    expect(data.meta[i*2]).toBe(i);expect(data.meta2[i*2]).toBe(i+7);
  }
  expect(nearKey(40,-1200)).not.toBe(nearKey(0,1199));
});

it('keeps a revisited static batch separate from a moving fitting',()=>{
  const b=new Builder();
  b.at(20,30,0);b.idx.push(0,1,2);
  b.at(20,30,0,-4);b.idx.push(3,4,5);
  b.at(20,30,0);b.idx.push(6,7,8);
  expect([...b.batches.values()]).toEqual([[0,1,2,6,7,8],[3,4,5]]);
});

it('cuts the grain along the whole beam and across its end, in all three axes',()=>{
  const b=new Builder(),oak=[.24,.18,.08];
  b.at(0,0,Math.PI/2);
  const axes=[[4,.189,.121],[.17,3,.19],[.117,.165,3.5]];
  for(const [w,h,d] of axes)b.box(0,w,3,3+h,0,d,oak,JOINERY,true);
  b.box(.418,4.418,3,3.189,0,.121,oak,JOINERY,true);
  b.rake(-2,3,1,7,-.11,.11,.21,oak);
  const {col,meta,meta2}=b.finish();
  const marks=new Set<number>();
  for(let i=0;i<5;i++){
    const key=meta2[i*48];marks.add(key);
    let bars=0,ends=0;
    for(let j=i*24;j<(i+1)*24;j+=4){
      const code=col[j*4+3],v:number[]=[];
      for(let k=0;k<4;k++){
        expect(meta2[2*(k+j)]).toBe(key);
        v.push(meta[(k+j)*2+1]);
      }
      if(code===ENDGRAIN)ends++;
      else{
        expect(code).toBe(WOOD);
        expect(Math.max(...v)-Math.min(...v)).toBeCloseTo(i===4?5:i===3?4:axes[i][i],4);
        bars++;
      }
    }
    expect([bars,ends]).toEqual([4,2]);
  }
  // The first three test members deliberately share the same origin.
  expect(marks.size).toBe(3);
});

it('keeps one metre frame across a long floor and the house lamp inside the walls',()=>{
  const q:House={s:100,z:0,heading:0,floor:7,w:39,d:45,round:false,loft:false,ground:6,stilts:0,seed:.1};
  q.room=household(q,'council',6);
  const b=new Builder(),oak=[.37,.236,.14];
  b.at(q.s,q.z,q.heading);b.room=q;
  b.box(-19.5,19.5,6.77,7,-22.5,22.5,oak,JOINERY,true);
  b.box(-19.5,19.5,7,10,-22.5,-22.34,oak,WALL+8,true);
  const {col,meta,meta2,indoor,pos}=b.finish();
  const cuts=new Set<number>(),uv=[new Set<string>(),new Set<string>()];
  let inner=0,outer=0;
  // Identify faces geometrically, not by offsets into a particular mesh.
  for(let i=0;i<col.length/4;i+=4){
    if(col[i*4+3]===WALL+8){
      const state=indoor[4*i+3];
      if(state)inner++;else outer++;
      for(let j=i;j<i+4;j++){
        expect(meta2[j*2]).toBe(0);
        expect(meta2[j*2+1]).toBe(meta2[i*2+1]);
        expect(indoor[4*j+3]).toBe(state);
      }
      continue;
    }
    const y=(j:number)=>R-Math.hypot(pos[3*j],pos[3*j+1]);
    if([1,2,3].some(j=>Math.abs(y(i+j)-y(i))>.001))continue;
    for(let j=i;j<i+4;j++){
      expect(col[4*j+3]).toBe(JOINERY);
      cuts.add(meta2[j*2]);uv[Number(y(i)>6.9)].add(meta[j*2]+','+meta[j*2+1]);
      expect(meta2[j*2+1]).toBe(-1);
    }
  }
  expect(inner).toBeGreaterThan(0);expect(outer).toBeGreaterThan(0);
  expect(cuts.size).toBe(1);
  for(const face of uv){
    expect(face.size).toBe(9*10);expect(face.has('39,45')).toBe(true);
  }
});

it('keeps the full width of the long carpet soft underfoot',()=>{
  const q:House={s:100,z:0,heading:0,floor:7,w:39,d:45,round:false,loft:false,ground:6,stilts:0,seed:.1};
  q.room=household(q,'council',6);
  expect(roomAt([q],100,1.4,7)?.rug).toBe(true);
  expect(roomAt([q],100,1.5,7)?.rug).toBe(false);
  expect(roomAt([q],120,0,7)?.rug).toBe(false);
  q.room=household(q,'warehouse',6);
  expect(roomAt([q],100,1.4,7)?.rug).toBe(false);
});

it('wears down turf where people browse, and centres the worker at every strike',()=>{
  for(const sign of [-1,1]){
    expect(marketWear(sign*market.customer,market.z)).toBeLessThan(0);
    expect(marketWear(sign*market.worker,market.z)).toBeLessThan(0);
    expect(marketWear(sign*market.customer,2)).toBeGreaterThan(0);
  }
  for(let i=0;i<20;i++){
    for(const swing of [.35,.54,.92,1.3])expect(workday(i*4.8+swing).rest).toBe(0);
    expect(workday(i*4.8+2.8).rest).toBe(1);
  }
});

it('keeps the council door clear but stops the traveller and lens at the new piers',()=>{
  const body=new Masonry();
  charterFront(new Builder(),body,12800,0);
  for(const side of [-1,1]){
    const x=12739+side*2.62;
    expect(body.push(x,-24,272.21,.35,1.8)[1]).toBeLessThan(-24.2);
    expect(body.eyeGap(x,-23.9,273.8,.16)).toBeLessThan(0);
    for(let z=-25;z<-22;z+=.1){
      const edge=12739+side*.675;
      expect(body.push(edge,z,272.21,.35,1.8)).toEqual([edge,z]);
      expect(body.eyeGap(edge,z,273.8,.16)).toBeGreaterThan(0);
    }
  }
});

it('carries ceiling joists and lamp rims in the shop plan without closing the aisle',()=>{
  const q=shop(new Builder(),new Masonry(),100,0,0,12,16,7,6,.7,'council',[.5,.4,.3],WALL+8);
  expect(roomSoffit(q,1,-7,7)).toBeCloseTo(7+CEILING-.23);
  expect(roomSoffit(q,0,-6,7)).toBeCloseTo(7+2.36);
  expect(pushRoom(q,0,-6,.32,0,1.8)).toEqual([0,-6]);
  expect(pushRoom(q,0,-6,.32,1,1.8)).not.toEqual([0,-6]);
});

it('keeps a single stone free of wall joints without breaking the adjoining course',()=>{
  const b=new Builder(),lime=[.51,.47,.35];
  b.at(118,27,Math.PI/2);
  b.box(0,1,0,.24,0,.56,lime,WALL+8,true);
  b.box(1,2,0,.24,0,.56,lime,WALL+8,true);
  b.box(0,11,0,3,0,.4,lime,WALL+8);
  const {meta2}=b.finish();
  expect(meta2[0]).toBeLessThan(0);
  expect(meta2[0]).not.toEqual(meta2[48]);
  for(let i=0;i<48;i+=2)expect(meta2[i]).toBe(meta2[0]);
  expect(meta2[96]).toBe(0);
});
