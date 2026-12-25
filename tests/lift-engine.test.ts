import {it,expect} from 'vitest';
import {Masonry} from '../src/ring/masonry.ts';
import {buildSkyIslands,vaultSection} from '../src/ring/sky-islands.ts';
import {fieldSkin} from '../src/render/field-core.ts';
import {fieldBodies,liftEngine} from '../src/ring/lift-engine.ts';
import {buildLift} from '../src/render/lift-engine.ts';

const m=new Masonry(),islands=buildSkyIslands(m);

it('closes every cut inside its grid, including tilted relay stones',()=>{
  let n=0;
  for(const island of islands)for(const {stratum:b} of island.localStrata){
    const open=b.vertices.some((v,i)=>v.edge>=0&&
      (i%b.cols===0||i%b.cols===b.cols-1||i<b.cols||i>=b.vertices.length-b.cols));
    expect(open,island.spec.id).toBe(false);
    n++;
  }
  expect(n).toBeGreaterThan(20);
});

it('grades both approaches continuously up to the field',()=>{
  const {s,z,h}=islands[0].spec.anchorPose;
  for(const side of [-1,0,1]){
    let previous=h+4.1;
    for(let x=-110;x<=0;x++){
      const Z=z+side*(x+110)*.4;
      const y=m.support(s+x,Z,previous);
      expect(Math.abs(y-previous)).toBeLessThan(.4);
      expect(m.eyeGap(s+x,Z,y+1.65,.32)).toBeGreaterThan(0);
      previous=y;
    }
    expect(previous-h).toBeCloseTo(side?19.87:16.8,1);
  }
});

it('keeps a clear floor, roof and rotating envelope in each vault',()=>{
  for(const {spec,localStrata} of islands){
    if(!spec.core)continue;
    const {localPos:[x,h,z],chamberRadius:r,floorY}=spec.core;
    const {roofY}=vaultSection(spec.core);
    let clear=Infinity;
    for(let i=-r;i<r;i+=.5)for(let j=-r;j<r;j+=.5){
      if(Math.hypot(i,j)>r)continue;
      const a=localStrata[0].stratum.at(x+i,z+j)!;
      const b=localStrata[1].stratum.at(x+i,z+j)!;
      clear=Math.min(clear,a.low-h-roofY-.24,h+floorY-b.high);
    }
    expect(clear).toBeGreaterThan(.05);
    const {races,shoes}=liftEngine(spec);
    for(const a of [...races,...shoes])expect(a.high).toBeGreaterThan(a.low);
    for(const a of races)if(a.rate){
      for(const b of races){
        if(a.rate===b.rate||a.high<=b.low||b.high<=a.low)continue;
        expect(a.outer<b.bore||b.outer<a.bore).toBe(true);
      }
      for(const b of shoes){
        if(a.high<=b.low||b.high<=a.low)continue;
        const radius=Math.hypot(Math.max(0,Math.abs(b.distance)-b.length/2),
          Math.max(0,Math.abs(b.offset)-b.width/2));
        expect(radius).toBeGreaterThan(a.outer);
      }
    }
    let min=Infinity;
    buildLift(spec,pts=>{
      for(let j=2;j<pts.length;j++){
        const [a,b]=[pts[j-1],pts[j]].map(p=>p.map((x,i)=>x-pts[0][i]));
        min=Math.min(min,Math.hypot(...a.map((v,i)=>v*b[(i+1)%3]-b[i]*a[(i+1)%3])));
      }
    });
    expect(min).toBeGreaterThan(1e-7);
  }
});

it('keeps real air between the null, its return path and the island',()=>{
  const {spec}=islands[0],{radius,strand,centre}=fieldBodies(spec)[1];
  const {s,z,h}=spec.anchorPose;
  const X=s+centre[0],Z=z+centre[2],y=h+spec.dropOffset+centre[1];
  expect([X,Z]).toEqual([s,z]);
  expect(y-radius).toBeGreaterThan(h+30);
  expect(m.eyeGap(11006,442,414.5,1)).toBeLessThan(0);
  // The approach is open under the field. The service bearing stays
  // in its original chamber and no arm reaches the two stair flights.
  for(let dx=-14;dx<=14;dx++)expect(m.eyeGap(s+dx,z,h+18,1)).toBeGreaterThan(0);
  const [u,v,w]=spec.core!.localPos;
  expect(m.eyeGap(s+u,z+w,h+v,0)).toBeLessThan(0);
  expect(m.support(X,Z,y+radius+.1)).toBeCloseTo(y+radius);
  expect(m.soffit(X,Z,y-radius-.1)).toBeCloseTo(y-radius);
  expect(m.eyeGap(X,Z,y+radius+1,.3)).toBeGreaterThan(0);
  let clearance=Infinity;
  for(const [i,a] of strand.entries()){
    expect(Math.hypot(a.x,a.z)+a.r).toBeLessThan(25);
    expect(a.y+centre[1]-a.r-islands[0].localStrata[0].stratum.at(a.x,a.z)!.high).toBeGreaterThan(3);
    const s=X+a.x,d=Z+a.z,t=y+a.y;
    expect(m.eyeGap(s,d,t,0)).toBeLessThan(-1);
    expect(m.soffit(s,d,t-a.r-.55)).toBeLessThanOrEqual(t-a.r+.001);
    expect(m.support(s,d,t+a.r+.25)).toBeGreaterThanOrEqual(t+a.r-.001);
    clearance=Math.min(clearance,Math.hypot(a.x,a.y,a.z)-radius-a.r);
    for(const [j,b] of strand.entries()){
      const k=Math.abs(i-j);
      if(Math.min(k,strand.length-k)<=15)continue; // neighbours on one arc
      clearance=Math.min(clearance,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-a.r-b.r);
    }
  }
  expect(clearance).toBeGreaterThan(1.9);
  const g=fieldSkin(fieldBodies(spec)[1]);
  const p=g.attributes.position,n=g.attributes.normal;
  let largest=-Infinity;
  for(let i=0;i<p.count;i++){
    expect(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))).toBeCloseTo(1,4);
    largest=Math.max(largest,m.eyeGap(X+p.getX(i),Z+p.getZ(i),y+p.getY(i),0));
  }
  expect(largest).toBeLessThan(.02);
});

it('walks the west descent into the service gallery in both directions',()=>{
  const {s,z,h}=islands[0].spec.anchorPose;
  for(const drift of [-1.25,0,1.25])for(const sign of [1,-1]){
    const path=[[-115,-82],[-143,-82],[-143,0],[0,0],[35,13.755]];
    if(sign<0)path.reverse();
    let y=h+(sign>0?4.1:-21.6),step=0,gap=Infinity,driftMax=0;
    for(let k=1;k<path.length;k++){
      const [a,b]=path[k-1],[c,d]=path[k],n=Math.ceil(Math.hypot(c-a,d-b)/.15);
      for(let j=0;j<=n;j++){
        const X=s+a+(c-a)*j/n+drift,Z=z+b+(d-b)*j/n+drift;
        const next=m.support(X,Z,y);
        step=Math.max(step,Math.abs(next-y));
        const [x,w]=m.push(X,Z,y,.32,1.82);
        driftMax=Math.max(driftMax,Math.hypot(x-X,w-Z));
        y=next;
        gap=Math.min(gap,m.eyeGap(X,Z,y+1.59,.25));
      }
    }
    expect(step).toBeLessThan(.23);
    expect(gap).toBeGreaterThan(.4);
    expect(driftMax).toBeLessThan(.001);
    expect(y-h).toBeCloseTo(sign>0?-21.6:4.1,1);
  }
});
