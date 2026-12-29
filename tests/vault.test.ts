import {expect,it} from 'vitest';
import {Builder} from '../src/render/masonry-kit.ts';
import {vault} from '../src/render/vault.ts';
import {sweepWalls} from '../src/ring/rooms.ts';
import {Masonry} from '../src/ring/masonry.ts';

it('leaves the eye of a dome open to the same extent for the body, floor, ceiling and lens',()=>{
  const m=new Masonry();
  m.add(100,30,12,12,10,11,true).bore=3;
  expect(m.support(100,30,12)).toBe(-Infinity);
  expect(m.soffit(100,30,9)).toBe(Infinity);
  expect(m.eyeGap(100,30,10.5,.2)).toBeGreaterThan(0);
  expect(m.push(102.9,30,9,.25,1.7)).toEqual([102.75,30]);
  expect(m.push(105.9,30,9,.25,1.7)).toEqual([106.25,30]);
  expect(m.support(104,30,12)).toBe(11);
  expect(m.soffit(104,30,9)).toBe(10);
  expect(m.eyeGap(104,30,10.5,.2)).toBeLessThan(0);
});

it('leaves the empty corners of an angled wall open across spatial cells',()=>{
  const m=new Masonry();
  m.beam(63,31,16,.4,2,7,Math.PI/4);
  expect(m.support(68,36,8)).toBe(7);
  expect(m.soffit(68,36,1)).toBe(2);
  const [x,z]=m.push(68,36.1,3,.3,1.8);
  expect((z-x+32)/Math.SQRT2).toBeCloseTo(.5);
  expect(m.eyeGap(68,26,3,.1)).toBeGreaterThan(0);
  expect(m.push(68,26,3,.3,1.8)).toEqual([68,26]);
  expect(m.support(68,26,8)).toBe(-Infinity);
});

it('smooths support without exposing the front or underside of any tread',()=>{
  const m=new Masonry();
  m.stairs(false,100,30,25,2,10,13,15,9.75,.25);
  let last=10;
  for(let i=0;i<=500;i++){
    const z=30-i/100,h=m.support(100,z,last);
    expect(h-last).toBeGreaterThanOrEqual(0);
    expect(h-last).toBeLessThan(.01);
    expect(m.stairAt(100,z,h)?.grade).toBeCloseTo(-.6);
    if(i<500){
      const top=10+.2*(1+Math.floor(i*15/500));
      const gap=m.eyeGap(100,z,top-.001,0);
      if(i===0)expect(gap).toBe(0); // ray on the outer edge
      else expect(gap).toBeLessThan(0);
      expect(m.soffit(100,z,8)).toBeLessThanOrEqual(top-.25+1e-6);
    }
    last=h;
  }
  expect(last).toBe(13);
});

it('returns the projecting arch to both banks of the stone face without reversed edges or stretched courses',()=>{
  const b=new Builder();
  let wall=0,lip=0,left=0,right=0,worst=1,courseError=0;
  // Inspect the local frame before bending the mesh onto the ring.
  b.quad=(p,uv,n)=>{
    const [a,c,d]=p,u=c.map((q,i)=>q-a[i]),v=d.map((q,i)=>q-a[i]);
    const cross=u.map((_,i)=>u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3]);
    worst=Math.min(worst,cross.reduce((sum,k,i)=>sum+k*n[i],0)/Math.hypot(...cross));
    if(p.every(([x])=>Math.abs(x)===16)&&Math.abs(n[0])===1){
      wall++;
      for(const [i,[,,z]] of p.entries()){
        courseError=Math.max(courseError,Math.abs(uv[i][0]-z),Math.abs(uv[i][1]+164-p[i][1]));
      }
    }
    if(p.some(([x])=>Math.abs(x)>17.5))lip++;
    if(p.every(([x])=>x<=-16)&&p.some(([x])=>x===-16))left++;
    if(p.every(([x])=>x>=16)&&p.some(([x])=>x===16))right++;
  };
  let span=0;
  vault(b,0,0,170,32,164,97,270.2,44,(_,width)=>{span+=width;});
  expect(span).toBeCloseTo(170,6);
  expect(worst).toBeGreaterThan(.98);
  expect(wall).toBe(88);
  expect(courseError).toBeLessThan(1e-6);
  expect(lip).toBeGreaterThan(0);
  expect(left).toBeGreaterThan(wall/2);
  expect(left).toBe(right);
});

it('sees the same wall, roof and floor from both sides of the ring seam',()=>{
  const m=new Masonry();
  m.add(0,0,.2,8,1,4);
  const push=(x:number,z:number,r:number,h:number)=>m.push(x,z,h,r,1.8);
  expect(sweepWalls(push,2,0,.35,1,23998,0)[0]).toBeCloseTo(23999.55);
  expect(sweepWalls(push,23998,0,.35,1,2,0)[0]).toBeCloseTo(.45);
  expect(sweepWalls(push,2,0,.35,5,23998,0)[0]).toBeCloseTo(2);
  for(const x of [.05,23999.95]){
    expect(m.support(x,0,5)).toBe(4);
    expect(m.soffit(x,0,0)).toBe(1);
    expect(m.eyeGap(x,0,2,.1)).toBeLessThan(0);
  }
});

it('projects the lower edge of an inclined arch onto the shoulder, including its short reveal',()=>{
  for(const across of [false,true])for(const side of [-1,1]){
    const m=new Masonry();
    m.arch(50,0,across,2,1,4,2*side,7,-side*.3);
    const point=(t:number):[number,number]=>across?[50+side*t,0]:[50,side*t];
    expect(m.soffit(...point(-.5),0)).toBeCloseTo(3);
    expect(m.soffit(...point(.5),0)).toBeCloseTo(5);
    expect(m.push(...point(-.5),1,.2,1.8)).not.toEqual(point(-.5));
    expect(m.push(...point(.5),1,.2,1.8)).toEqual(point(.5));
    expect(m.push(...point(-1.2),0,.3,1.8)).toEqual(point(-1.2));
    expect(m.eyeGap(...point(-1.2),1.65,.3)).toBeGreaterThan(0);
  }
});

it('uses the oriented bore, not the outer envelope, for a radial gallery',()=>{
  const m=new Masonry(),b=new Builder(m);
  const a=.61,point=(z:number)=>[450+z*Math.cos(a),-91+z*Math.sin(a)] as const;
  b.at(450,-91,a);
  vault(b,0,0,8,2,4,3,9,16);
  expect(m.soffit(...point(0),0)).toBeCloseTo(7);
  expect(m.eyeGap(...point(0),6,.05)).toBeGreaterThan(0);
  expect(m.eyeGap(...point(3.85),6,.05)).toBeLessThan(0);
  expect(m.eyeGap(...point(-3.85),6,.05)).toBeLessThan(0);
  expect(m.support(...point(0),10)).toBe(9);
});

it('closes both ends of solid shafts but leaves intentional annuli open',()=>{
  const b=new Builder();b.at(120,0,Math.PI/2);
  b.shaft(0,0,1,10,20,16,[1,1,1],0);
  const n=b.idx.length;
  const bands=3,capStart=(bands+1)*17;
  expect(n).toBe((16*2*bands+14*2)*3);
  b.cyl(0,0,2,30,31,16,[1,1,1],0);
  expect(b.idx.length-n).toBe(16*6);
  const data=b.finish();
  for(const start of [capStart,capStart+16]){
    const end=start+16;
    const faces=b.idx.slice(16*6*bands,n).filter(i=>i>=start&&i<end);
    expect(new Set(faces).size).toBe(16);
    expect(faces.length).toBe(42);
    for(const i of faces)expect(Math.sign(data.nrm[i*4+1])).toBe(start===capStart?-1:1);
  }
});
