import {it,expect} from 'vitest';
import {bedForms,contributingArea,rootDrainage} from '../tools/bake/watershed.ts';
import {coarseFraction} from '../src/ring/sediment.ts';
import {triangleSampler} from '../src/ring/field.ts';
import {caveCap} from '../src/ring/strata.ts';
import {turfGeometry} from '../src/render/ground-relief.ts';

it('splits runoff down both sides of the seam and conserves rain at a closed sink',()=>{
  const q=Uint16Array.of(5,3,1,2,3);
  const a=contributingArea(q,new Uint16Array(q.length),5,1);
  expect(Array.from(a)).toEqual([1,1.5,5,2.5,1.5]);
  const reverse=contributingArea(q.slice().reverse(),new Uint16Array(q.length),5,1);
  expect(Array.from(rootDrainage(reverse,5)).reverse()).toEqual(Array.from(rootDrainage(a,5)));
});

it('uses the lake head rather than the deep floor and does not drain a flat by visit order',()=>{
  const h=Uint16Array.of(4,6,1,4,4),wet=Uint16Array.of(0,0,5,0,0);
  const a=contributingArea(h,wet,5,1);
  expect(a[0]).toBeCloseTo(1.8);
  expect(a[2]).toBeCloseTo(1.2);
  expect(a[3]).toBe(1);
  expect(a[4]).toBe(1);
});

it('distinguishes the glass rims and weights diagonal paths by their longer distance',()=>{
  const h=new Uint16Array(9).fill(1);h[1]=4;
  const a=contributingArea(h,new Uint16Array(9),3,3);
  expect(a[4]-1).toBeCloseTo(2*(a[3]-1));
  expect(Array.from(a.slice(6))).toEqual([1,1,1]);
});

it('sorts coarse bedload away from sheltered deep shelves',()=>{
  const still=coarseFraction(.09,0,-1,8),run=coarseFraction(.09,.48,-1,8);
  expect(still).toBeLessThan(run);
  expect(coarseFraction(.24,.48,.6,1)).toBeGreaterThan(run);
});

it('caches neighbouring probes only for the lifetime of a triangle sampler batch',()=>{
  let n=0;
  const t=triangleSampler(1,(s,z)=>{n++;return s+z;});
  expect(t.at(.2,.3)).toBeCloseTo(.5);
  expect(t.at(.9,.8)).toBeCloseTo(1.7);
  expect(n).toBe(4);
  t.clear();t.at(.9,.8);expect(n).toBe(7);
});

it('emits one turf triangle per clipped cap triangle and leaves every opening unfilled',()=>{
  const bed=caveCap(),g=turfGeometry(bed);
  const tile=g.getAttribute('tile'),p=g.getAttribute('position'),index=g.index!.array;
  let count=0,err=0,edge=Infinity;
  bed.faces(poly=>{count+=poly.length-2;});
  expect(index.length).toBe(count*3);
  for(let i=0;i<index.length;i+=3){
    let s=0,z=0,h=0;
    for(let j=0;j<3;j++){
      const k=index[i+j];
      s+=tile.getX(k);z+=tile.getY(k);h+=p.getZ(k);
    }
    const sample=bed.at(s/3,z/3)!;
    edge=Math.min(edge,sample.edge);
    err=Math.max(err,Math.abs(h/3-sample.high));
  }
  expect(edge).toBeGreaterThan(-.001);
  expect(err).toBeLessThan(.002);
  g.dispose();
});

it('joins submerged tongues across survey cells and the ring cut without a line of sills',()=>{
  let lo=0,hi=0;
  for(const s of [0,40,4480,13500,13520,22520,24000]){
    for(let z=-173;z<173;z+=2){
      const at=(x:number)=>bedForms(x,z,.67,.16);
      const h=at(s);
      expect(at(s-.001)).toBeCloseTo(at(s+.001),2);
      if(!s)expect(h).toBeCloseTo(at(24000),8);
      lo=Math.min(lo,h);hi=Math.max(hi,h);
    }
  }
  expect(lo).toBeLessThan(-.5);
  expect(hi).toBeGreaterThan(.5);
});
