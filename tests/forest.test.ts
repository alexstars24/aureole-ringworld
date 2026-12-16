import { expect, it } from 'vitest';
import { CIRC, HW, NX, NZ, stripToWorld } from '../src/ring/const.ts';
import { ALDER, BROAD, FIR, PLANTED, crownCount, forms, habit, range2, shadeRoot, treeForm } from '../src/ring/stands.ts';
import { FX, FZ, forestSampler } from '../src/ring/forest.ts';
it('allocates whole texture rows, including a complete far rim',()=>{
  expect(Number.isInteger(FX) && Number.isInteger(FZ)).toBe(true);
});
it('matches the texture cell centres, wraps the seam and clamps both rims',()=>{
  const a = new Uint8Array(FX*FZ), at=forestSampler(a);
  for(let y=0;y<FZ;y++) for(let x=0;x<FX;x++) a[y*FX+x]=(7*y+3*x)%256;
  const row=Math.ceil(FZ)-1;
  for(const x of [0,FX>>1,FX-1]) {
    const s=(x+.5)*CIRC/FX;
    for(const y of [0,1,row-1,row]) expect(at(s,-HW+(y+.5)*2*HW/FZ)).toBeCloseTo(((7*y+3*x)%256)/255,8);
    expect(at(s,HW+50)).toBeCloseTo(((7*row+3*x)%256)/255,8); expect(at(s,-HW-50)).toBeCloseTo(((3*x)%256)/255,8);
  }
  const seam=(((3*(FX-1))%256)+0)/510;
  for(const s of [-CIRC,0,CIRC]) expect(at(s,-HW)).toBeCloseTo(seam,8);
});

it('uses the actual chord even directly overhead and across the map cut',()=>{
  for(const [s,z,h] of [[2,30,8],[CIRC-1,0,11],[CIRC/2,-120,446],[9600,30,2800]]){
    const a=stripToWorld(s,h,z),b=stripToWorld(2,103,30);
    expect(Math.sqrt(range2(s,z,h,2,30,103))).toBeCloseTo(Math.hypot(...a.map((v,i)=>v-b[i])),7);
  }
});
it('lets light under actual crowns cross the seam but not the glass',()=>{
  const a=new Uint8Array(NX*NZ*4);
  shadeRoot(a,0,-HW+1,9);
  const edge=a[1];
  expect(edge).toBeGreaterThan(0);
  expect(a[(NX-1)*4+1]).toBe(edge);
  expect(a[(NZ-1)*NX*4+1]).toBe(0);
  expect([a[0],a[2],a[3],a[4*5+1]]).toEqual([0,0,0,0]);
  for(let i=0;i<12;i++)shadeRoot(a,0,-HW+1,9);
  expect(a[1]).toBe(255);
});
it('uses all growth habits without changing family across the three tree ranges',()=>{
  const used=new Set<number>();
  for(const fir of [true,false])for(const bank of ['dry','wet','spring']){
    for(const open of [.1,.9])for(const age of [.1,.75])for(const roll of [.05,.33,.54,.74,.96]){
      const form=habit(fir,bank==='wet',bank==='spring',open,age,roll);
      used.add(form);
      const family=treeForm(form);
      if(bank==='wet')expect(family).toBe(ALDER);
      if(bank==='dry')expect(family).toBe(fir?FIR:BROAD);
      expect(treeForm(form+PLANTED)).toBe(family);
    }
  }
  expect(used.size).toBe(forms.length);
});
it('keeps the tallest distant silhouettes and brings back smaller ones through the glass',()=>{
  const ranked=new Float32Array([31,18,13,9,4,2,1]);
  expect(crownCount(ranked,160,60)).toBe(ranked.length);
  const distant=crownCount(ranked,4100,60);
  expect(distant).toBe(2);
  expect(crownCount(ranked,4100,24)).toBeGreaterThan(distant);
  expect(crownCount(ranked,4700,60)).toBeLessThanOrEqual(distant);
  expect(crownCount(new Float32Array(0),40,60)).toBe(0);
});
