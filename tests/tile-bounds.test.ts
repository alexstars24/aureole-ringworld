import { expect, it } from 'vitest';
import { patchBounds } from '../src/ring/tile-bounds.ts';
import { CIRC, stripToWorld } from '../src/ring/const.ts';
it('contains curved water near both rims, across the seam and overhead, for every tile size',()=>{
  for (const size of [46.875,93.75,187.5,375,750,1500,3000]) for(const s of [0,CIRC/2,CIRC-size]) {
    const {centre,radius}=patchBounds(s,-1500,size,-83,535);
    for(const x of [0,.24,.5,.76,1]) for(const y of [0,.5,1]) for(const h of [-83,0,535]) {
      const q=stripToWorld(s+x*size,h,-1500+y*size);
      expect(Math.hypot(q[0]-centre[0],q[1]-centre[1],q[2]-centre[2])).toBeLessThan(radius);
    }
  }
});
