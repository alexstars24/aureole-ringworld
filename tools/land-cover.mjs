// A survey of the visible strip, not the area of triangles. Keep the samples
// independent of camera and LOD. A canopy score is potential cover, not a tree
// count; ground materials overlap, so report an exclusive order explicitly.
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { parseWorld, sampleField } from '../src/ring/field.ts';
import { CIRC, HW } from '../src/ring/const.ts';
import { forestMap, forestSampler } from '../src/ring/forest.ts';
import { rainShadow, waterMeadow } from '../src/ring/rain-shadow.ts';
import { regionAt } from '../src/ring/regions.ts';

const file=process.argv[2]||'src/assets/world.bin';
const world=parseWorld(inflateSync(readFileSync(file)));
const canopy=forestSampler(forestMap(world));
const step=16, nx=CIRC/step,nz=2*HW/step;
const ground=Float32Array.from({length:nx*nz},(_,i)=>{
  const s=(i%nx+.5)*step,z=(Math.floor(i/nx)+.5)*step-HW;
  const h=sampleField(world.height,s,z);
  return h<sampleField(world.water,s,z)?NaN:h;
});
const names=['water','snow','drylands','wetland','woods','plain','hills','steep'];
const test=[[12,65],[10,55],[14,75]];
const rows=test.map(()=>new Uint32Array(names.length));
const byRegion=Array.from({length:8},()=>new Uint32Array(names.length));
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const s=(i+.5)*step,z=(j+.5)*step-HW,h=ground[j*nx+i],r=regionAt(s);
  let k=!isFinite(h)?0:h>468-r.cold*122?1:rainShadow(s,z)>.5?2:waterMeadow(s,z)>.5?3:canopy(s,z)>.4?4:-1;
  // 192 m window, including the centre. The last class includes steep
  // scarps, canyon walls and embankments; not every rise is a mountain.
  let lo=h,hi=h;
  if(k<0)for(let y=Math.max(0,j-6);y<=Math.min(j+6,nz-1);y++)for(let x=i-6;x<=i+6;x++){
    const a=ground[y*nx+(x+nx)%nx];
    if(a<lo)lo=a;
    if(a>hi)hi=a;
  }
  for(let t=0;t<test.length;t++){
    const [low,high]=test[t];
    const key=k>=0?k:hi-lo<low?5:hi-lo<high?6:7;
    rows[t][key]++;
    if(!t)byRegion[r.index][key]++;
  }
}
const fmt=counts=>Object.fromEntries(names.map((n,i)=>[n,+(counts[i]*100/counts.reduce((a,b)=>a+b)).toFixed(2)]));
console.log(file, nx*nz,'centres at',step,'m; dry max − min over ±96 m in metres');
console.table(Object.fromEntries(rows.map((row,i)=>[test[i].join('/'),fmt(row)])));
console.table(Object.fromEntries(byRegion.map((row,i)=>[regionAt(1500+3000*i).name,fmt(row)])));
