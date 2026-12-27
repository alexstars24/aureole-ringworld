import {expect,it} from 'vitest';
import {garden} from '../src/ring/formations.ts';
import {Masonry} from '../src/ring/masonry.ts';
import {gardenHalfPath,bridgeTop,nurseryWalk,seedBed} from '../src/ring/strata.ts';
import {Builder} from '../src/render/masonry-kit.ts';
import {nurseryDeck} from '../src/render/overhangs.ts';

it('joins one board skin to the garden without a step, overlap or invisible corners',()=>{
  const body=new Masonry(),b=new Builder(),bed=seedBed();
  const {start,end,half,board,thickness}=nurseryWalk;
  // Inspect generated faces before transformation to the curved ring.
  const quad=b.quad.bind(b);
  let area=0,maxGap=0;
  b.quad=(p,uv,n,...args)=>{
    if(n[1]>0&&p[1][2]-p[0][2]===2*half){
      area+=(p[2][0]-p[0][0])*2*half;
      for(const [x,y] of p)maxGap=Math.max(maxGap,Math.abs(bridgeTop(x)-y));
    }
    quad(p,uv,n,...args);
  };
  nurseryDeck(b,body);
  const ramp=body.strata[0];
  body.strata.push(bed);
  expect(area).toBeCloseTo((end-start)*2*half,6);
  expect(maxGap).toBeLessThan(.00001);
  for(const d of [-half,-1.8,0,1.8,half]){
    const s=garden.s+end,z=garden.z+d;
    expect(bed.at(s-.01,z)!.edge).toBeLessThan(0);
    expect(bed.at(s,z)!.high).toBe(bridgeTop(end));
    expect(bed.at(s+.01,z)!.edge).toBeGreaterThan(0);
    expect(ramp.at(s+.01,z)!.edge).toBeLessThan(0);
    for(const x of [start,start+.001,end-.001,end])
      expect(ramp.at(garden.s+x,garden.z+half+.01)!.edge).toBeLessThan(0);
  }
  let err=0;
  for(let x=start;x<=end;x+=board/2){
    const h=bridgeTop(x),s=garden.s+x;
    const ceiling=x===end?bed.at(s,garden.z)!.low:h-thickness;
    err=Math.max(err,Math.abs(body.support(s,garden.z,h)-h),
      Math.abs(body.soffit(s,garden.z,h-2)-ceiling));
  }
  expect(err).toBeLessThan(.0001);
  for(let x=start+2;x<end;x+=4){
    const h=(bridgeTop(x-2)+bridgeTop(x+2))/2;
    for(const d of [-2.29,2.29]){
      expect(body.eyeGap(garden.s+x,garden.z+d,h+1.13,.04)).toBeLessThan(0);
      expect(body.eyeGap(garden.s+x,garden.z+d,h+.87,.04)).toBeGreaterThan(0);
    }
  }
});

it('keeps both edges of the paving on mesh rows even at the clipped skylight',()=>{
  let crossings=0,inside=0,outside=0;
  seedBed().faces(points=>{
    const z=points.map(p=>p.z);
    for(const line of [-gardenHalfPath,gardenHalfPath])
      if(Math.min(...z)<line && Math.max(...z)>line)crossings++;
    if(z.every(v=>Math.abs(v)<=gardenHalfPath))inside++;else outside++;
  });
  expect(crossings).toBe(0);
  expect(Math.min(inside,outside)).toBeGreaterThan(100);
});
