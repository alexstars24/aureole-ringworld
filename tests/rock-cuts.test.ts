import {it,expect} from 'vitest';
import {rockCuts} from '../src/render/fracture.ts';

// Each child grid subdivides a triangle three ways on each axis. At
// the switch distance every sample must fall back onto its actual parent,
// including the seam between the two projections at a corner.
it('seals all six sides, refines in place and preserves stain at changes of distance',()=>{
  for(const seed of [3,17,29,35,157,777]){
    const cuts=rockCuts(seed);
    let i=0;
    for(const g of cuts){
      const points=g.getAttribute('position'),ids=g.index!.array;
      const edge=new Map<number,number>();
      let min=Infinity,error=0;
      for(let k=0;k<ids.length;k+=3){
        for(let j=0;j<3;j++){
          const a=ids[k+j],b=ids[k+(j+1)%3],id=Math.min(a,b)*points.count+Math.max(a,b);
          const d=(points.getX(a)-points.getX(b))**2+(points.getY(a)-points.getY(b))**2+(points.getZ(a)-points.getZ(b))**2;
          min=Math.min(min,d);
          edge.set(id,(edge.get(id)??0)+(a<b?1:-1));
        }
      }
      expect(ids.length/3).toBe(108*9**i);
      expect(edge.size*2).toBe(ids.length);
      expect([...edge.values()].every(n=>n===0)).toBe(true);
      expect(min).toBeGreaterThan(1e-8);
      expect(Object.values(g.attributes).every(p=>Array.from(p.array).every(Number.isFinite))).toBe(true);
      if(i>0){
        const parent=cuts[i-1],coarse=parent.index!.array;
        const width=3**i;
        for(let face=0;face<6;face++)for(let z=0;z<width;z++)for(let x=0;x<width;x++){
          const child=ids[((face*width*3+z*3)*width*3+x*3)*6];
          const id=coarse[((face*width+z)*width+x)*6];
          error=Math.max(error,Math.abs(parent.getAttribute('parentN').getW(id)-g.getAttribute('parentP').getW(child)));
          for(let j=0;j<3;j++){
            const pos=parent.getAttribute('position').getComponent(id,j);
            error=Math.max(error,Math.abs(points.getComponent(child,j)-pos),Math.abs(g.getAttribute('parentP').getComponent(child,j)-pos));
          }
        }
        expect(error).toBeLessThan(1e-5);
      }
      i++;
    }
  }
});
