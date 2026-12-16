import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { windDeposit, windSurvey } from '../src/ring/dunes.ts';

const n = 512;
async function plate(name:string) {
  const {data, info}=await sharp('src/assets/ground/'+name).raw().toBuffer({resolveWithObject:true});
  expect([info.width,info.height,info.channels]).toEqual([n,n,3]);
  return data;
}

describe('Ground seen across the ring',()=>{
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
