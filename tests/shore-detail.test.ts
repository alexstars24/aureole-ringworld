import {bedWindow,wetCell} from '../src/render/bed-window.ts';
import {survey} from '../src/render/survey.ts';
import {expect,it} from 'vitest';
import {Vector3} from 'three/webgpu';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {parseWorld,sampleField} from '../src/ring/field.ts';
import {groundRelief} from '../src/render/ground-relief.ts';
import {stripToWorld,NX,NZ,CIRC} from '../src/ring/const.ts';
import {shoreField} from '../src/ring/shore.ts';
import {bedload} from '../src/render/bed-stones.ts';
import {roots} from '../src/render/pondweed.ts';
import {contactSet} from '../src/render/shadows.ts';

it('seeds uneven shores from actual intersections, including the closing edge',()=>{
  const h=Float32Array.of(2.9,3.9,5,6,3.4);
  const {dist,level}=shoreField(h,new Float32Array(h.length).fill(3),5,1,4);
  expect(dist[0]).toBeCloseTo(-.4,4);
  expect(dist[1]).toBeCloseTo(3.6,4);
  expect(dist[4]).toBeCloseTo(3.2,4);
  expect([...level]).toEqual([3,3,3,3,3]);
});

it('keeps distinct heads behind a dry divide',()=>{
  const h=Float32Array.of(8,1,3,6,9,10,7,8,9);
  const w=Float32Array.of(2,2,2,2,8,8,8,8,8);
  const {level,dist}=shoreField(h,w,9,1,4);
  expect(level[2]).toBe(2);
  expect(level[5]).toBe(8);
  expect(dist[7]).toBe(0);
  expect(dist[6]).toBeLessThan(0);
});

it('sorts contacts by 3D reach, fades at capacity and ignores another floor',()=>{
  const q=contactSet(2),eye=new Vector3(...stripToWorld(0,.05,0));
  function run(order:number[]){
    q.clear(eye);
    q.add(0,0,34,1);
    for(const z of order)q.add(0,z,0,.5);
    const n=q.finish();
    return q.data.slice(0,n).map(p=>[p.z,p.w]);
  }
  expect(run([12,6,1])).toEqual([[1,4],[6,4]]);
  expect(run([6,1,12])).toEqual(run([1,12,6]));
  expect(run([6,6.1,1])[1][1]).toBeGreaterThan(40);
  expect(run([22])).toEqual([]);
});

// This test surveys the complete baked ring before sampling shore cells.
// Allow the shared CI worker time for the survey, not a global timeout.
it('wraps shingle, grades clusters and never culls a wet cell with live roots',{timeout:30000},()=>{
  const w=parseWorld(inflateSync(readFileSync('src/assets/world.bin')));
  const {grain}=survey(w);
  const surface=new Uint8Array(grain.length*2);
  for(let i=0;i<grain.length;i++)surface[i*2]=grain[i];
  const collect=(x:number,y:number)=>{
    const points:number[][]=[];
    bedload(w,x,y,(...p)=>points.push(p),surface);
    return points;
  };
  let stones=0,bank=0,leaves=0;
  for(const [s,z] of [[4560,-24],[10204,105],[13500,0],[19122,-172],[0,0]]){
    for(let x=Math.floor(s/4)-6;x<=Math.floor(s/4)+6;x++)for(let y=Math.floor(z/4)-6;y<=Math.floor(z/4)+6;y++){
      const wet=wetCell(w,x,y);
      roots(w,x,y,()=>{if(!wet)throw Error('culled root');leaves++;},surface);
      if(!wet)continue;
      const patch=collect(x,y);
      expect(patch).toEqual(collect(x+NX,y));
      expect(patch.length).toBeLessThanOrEqual(12);
      for(const [u,h,v,r,,width,rise] of patch){
        const bed=sampleField(w.height,u,v);
        if(h>bed||bed-h>=rise||width>r||rise>.17)throw Error('unseated stone');
        if(bed>sampleField(w.water,u,v))bank++;
        stones++;
      }
    }
  }
  expect(leaves).toBeGreaterThan(30);
  expect(stones).toBeGreaterThan(100);
  expect(bank).toBeGreaterThan(0);
});

it('reuses fitted cells on steps, turns and jumps without stale or reordered instances',()=>{
  let fits=0;
  const gather=bedWindow(8,2,(x,y,q)=>{
    fits++;
    if((x+y)%3===0)return 0;
    q[0]=x;q[1]=y;
    return 2;
  });
  const out=new Float32Array(17*17*2);
  for(const [cx,cy,count] of [[0,-9,289],[0,-9,0],[0,-8,17],[-1,-9,33],[5999,202,289]]){
    const expected=[];
    for(let y=cy-8;y<=cy+8;y++)for(let x=cx-8;x<=cx+8;x++)if((x+y)%3)expected.push(x,y);
    fits=0;
    const n=gather(cx,cy,out);
    expect(Array.from(out.subarray(0,n))).toEqual(expected);
    expect(fits).toBe(count);
  }
});

it('closes physical ground at the cut without the old short tiles on either axis',()=>{
  const {detailAt,noiseTex}=groundRelief({
    height:new Float32Array(NX*NZ).fill(24),water:new Float32Array(NX*NZ),
    wet:new Uint8Array(0),flow:new Uint8Array(0),towns:[],places:[],embers:[]
  },[]);
  for(const z of [-765,-40,0,83,417])expect(detailAt(CIRC,z)).toBeCloseTo(detailAt(0,z),8);
  for(const d of [17,48])for(const [x,y] of [[0,d],[d,0]]){
    let a=0,b=0,c=0;
    for(let i=0;i<1024;i++){
      const s=i*23.27,z=i*79.91%1900-950;
      const u=detailAt(s,z),v=detailAt(s+x,z+y);
      a+=u*u;b+=v*v;c+=u*v;
    }
    expect(Math.abs(c)/Math.sqrt(a*b)).toBeLessThan(.18);
  }
  noiseTex.dispose();
});
