import { expect, it } from 'vitest';
import { CIRC, HW } from '../src/ring/const.ts';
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
