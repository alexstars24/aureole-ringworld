import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { marginDryness, rainShadow } from '../src/ring/rain-shadow.ts';
import { sandSea } from '../src/ring/dunes.ts';
import { acoustics } from '../src/audio/landscape.ts';
import { windDeposit, windSurvey, duneSection, sandstone } from '../src/ring/dunes.ts';

const n = 512;
async function plate(name:string) {
  const {data, info}=await sharp('src/assets/ground/'+name).raw().toBuffer({resolveWithObject:true});
  expect([info.width,info.height,info.channels]).toEqual([n,n,3]);
  return data;
}

describe('Ground seen across the ring',()=>{
  it('dries a high bank before a low shelf without cutting at the strip centre',()=>{
    for(const dry of [.1,.4,.65,.9]){
      const shelf=marginDryness(dry,12,.5,6);
      const bank=marginDryness(dry,12,18,1);
      expect(shelf).toBeLessThan(dry);
      expect(bank).toBeGreaterThan(dry);
      expect(shelf).toBeGreaterThanOrEqual(0);
      expect(bank).toBeLessThanOrEqual(1);
    }
    for(let s=12900;s<16200;s+=17)for(const sample of [rainShadow,sandSea]){
      expect(Math.abs(sample(s,-.01)-sample(s,.01))).toBeLessThan(.003);
    }
  });
  it('lets the shared water table change footfall at a drying margin, not on paving',()=>{
    const st={s:14680,z:836,h:278,mode:'ground',groundS:0,groundZ:0} as const;
    const hear=(dry:number,paved=false)=>acoustics(st,4,()=>({canopy:0,bank:30,ground:278,dry,paved})).surface;
    expect(hear(.1)).toBe('grass');
    expect(hear(.72)).toBe('sand');
    expect(hear(.72,true)).toBe('stone');
  });
  it('keeps the mean neutral, including after filtering, and has no bright texture border',async()=>{
    const layers=await Promise.all(['wind','firn','lea','shards'].map(k=>plate(k+'_bed.jpg')));
    for(const p of layers){
      const mean=[0,0,0],energy=[0,0,0];
      let side=0,inside=0;
      for(let i=0;i<p.length;i++){
        mean[i%3]+=p[i];energy[i%3]+=(p[i]-127.5)**2;
        const x=Math.floor(i/3)%n,y=Math.floor(i/3/n);
        if(!x)side+=Math.abs(p[i]-p[i+3*(n-1)]);
        else inside+=Math.abs(p[i]-p[i-3]);
        if(!y)side+=Math.abs(p[i]-p[i+3*n*(n-1)]);
        else inside+=Math.abs(p[i]-p[i-3*n]);
      }
      expect(Math.max(...mean.map(v=>Math.abs(v/(n*n)-127.5)))).toBeLessThan(1);
      expect(Math.min(...energy)/(n*n)).toBeGreaterThan(15**2);
      expect(side*(n-1)/inside).toBeLessThan(1.4);
      // The smallest grains still need colour, but a coarsened sample
      // must not turn into a dark cloud kilometres from the camera.
      const coarse=await sharp(p,{raw:{width:n,height:n,channels:3}})
        .resize(32,32,{kernel:'linear'}).raw().toBuffer();
      let variance=0;
      for(let i=2;i<coarse.length;i+=3)variance+=(coarse[i]-127.5)**2;
      expect(Math.sqrt(variance/(32*32))).toBeLessThan(5);
    }
    for(const [i,a] of layers.entries())for(const b of layers.slice(i+1)){
      let dot=0,aa=0,bb=0;
      for(let j=2;j<a.length;j+=3){
        const x=a[j]-127.5,y=b[j]-127.5;
        dot+=x*y;aa+=x*x;bb+=y*y;
      }
      expect(Math.abs(dot/Math.sqrt(aa*bb))).toBeLessThan(.25);
    }
  });

  it('covers buried ribs on both banks, including the sound underfoot',()=>{
    for(const [s,z,rock] of [[15104,964,false],[15072,988,true],[14500,-408,false],[14432,-380,true]] as const){
      // All four points have substantial sandstone below the surface.
      expect(sandstone(s,z)).toBeGreaterThan(10);
      const bed=duneSection(s,z,z<0?'road':'high');
      expect(bed.exposed>0).toBe(rock);
      const {mobile,bare}=windDeposit(s,z);
      expect(mobile).toBe(rock?0:1);
      expect(bare).toBe(rock?1:0);
      const heard=acoustics({s,z,h:bed.height+(z<0?12:280),mode:'ground',groundS:0,groundZ:0},4);
      expect(heard.surface).toBe(rock?'grit':'sand');
      expect(heard.drift).toBe(mobile);
    }
  });

  it('samples the same exposed beds as the scattered stone, including both banks',async()=>{
    const data=await plate('wind_survey.png');
    const {s,z,length,width}=windSurvey;
    let faces=0,ribs=0,aprons=0,error=0;
    for(let y=0;y<n;y+=5)for(let x=0;x<n;x+=3){
      const {wind,bare,mobile}=windDeposit(s+(x+.5)*length/n,z+(y+.5)*width/n);
      const k=3*(y*n+x);
      error=Math.max(error,Math.abs(data[k]-255*wind),Math.abs(data[k+1]-255*mobile),Math.abs(data[k+2]-255*bare*wind));
      if(mobile>.9)faces++;
      if(wind>.9&&bare>.81)ribs++;
      if(wind>.9&&bare===0&&mobile<.1)aprons++;
    }
    expect(error).toBeLessThanOrEqual(.501);
    expect(Math.min(faces,ribs,aprons)).toBeGreaterThan(40);
  });
});
