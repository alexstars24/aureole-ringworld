import {expect,it} from 'vitest';
import {Stratum} from '../src/ring/strata.ts';
import {Masonry} from '../src/ring/masonry.ts';

it('keeps the same body and camera clearance when a cliff mask is rescaled',()=>{
  for(const factor of [.125,1,8]){
    const bed=new Stratum({s:0,z:0},6,6,1,x=>({edge:factor*x,low:0,high:5}));
    const m=new Masonry();
    m.strata.push(bed);
    expect(m.eyeGap(-.23,0,1,.3)).toBeCloseTo(-.07);
    expect(bed.avoid(-.23,0,1,.3,1.8)[0]).toBeCloseTo(-.302);
    expect(bed.avoid(-.38,0,1,.3,1.8)).toEqual([-.38,0]);
    bed.faces((p,wall)=>{
      if(wall)expect(wall[0]).not.toEqual(wall[1]);
      expect(new Set(p.map(v=>v.x+":"+v.z)).size).toBe(p.length);
    });
  }
});

it('backs out of a steep step even when the adjacent sample is walkable',()=>{
  const bed=new Stratum({s:0,z:0},6,6,1,x=>({edge:2,low:-12,high:3*x}));
  const [x]=bed.avoid(.15,0,0,.3,1.8);
  expect(x).toBeLessThan(.14);
  expect(bed.avoid(x,0,0,.3,1.8)).toEqual([x,0]);
});

it('keeps a grazing camera continuous across different edge slopes',()=>{
  const m=new Masonry();
  m.strata.push(new Stratum({s:0,z:0},6,6,1,(x,z)=>({
    edge:x*(1+2*Math.max(0,z))-.75,low:-2,high:5
  })));
  const gap=(x:number)=>m.eyeGap(x,.5,1,.16);
  expect(Math.abs(gap(.5-1e-6)-gap(.5+1e-6))).toBeLessThan(.00001);
});
