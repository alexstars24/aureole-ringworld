// Offline render of the actual game score. No web server, sound device, or
// dependency on the frame rate. Roll off each rendered track before measuring.
import { chromium } from 'playwright-core';
import { build } from 'vite';
import assert from 'node:assert/strict';
const v=await build({configFile:false,assetsInclude:['**/*.bin'],logLevel:'error',build:{write:false,lib:{entry:'src/audio/valleys.ts',name:'AudioTest',formats:['iife']}}});
const b=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await b.newPage();await p.addScriptTag({content:v[0].output[0].code});
 const result=await p.evaluate(async()=>{
   const results=[];
   for(const answer of ['quay','upland','water','crossing'])for(const area of [0,4,5,1,2,3,6,7]){
     const rate=44100,c=new OfflineAudioContext(2,rate*28,rate),orchestra=AudioTest.soundscape(c);
     if(!await orchestra.ready)throw Error('Score bank unavailable');
     orchestra.mix(false,.8,.65);let end=.1;
     // The second section exposes the regional tune after the prelude.
     for(let n=8;n<16;n++)end=orchestra.barAt(end,n,area,answer);
     const track=await c.startRendering();const a=track.getChannelData(0),b=track.getChannelData(1);
     let power=0,lo=0,peak=0,diff=0,m=0;
     for(let i=0;i<a.length;i++){
       const x=.5*(a[i]+b[i]);m+=(x-m)*(1-Math.exp(-2*Math.PI*150/rate));
       power+=x*x;lo+=m*m;peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]));diff+=(a[i]-b[i])**2;
     }
     results.push({area,answer,seconds:+end.toFixed(3),peak:+peak.toFixed(4),dB:+(10*Math.log10(power/(end*rate))).toFixed(2),lowRatio:+(lo/power).toFixed(3),stereo:+(diff/power).toFixed(3)});
   }
   return results;
 });
 console.table(result);for(const q of result){assert(q.peak<.95&&q.dB>-40&&q.lowRatio<.6&&q.stereo>.001);}
 assert(result[0].seconds>result[1].seconds*1.25);
}finally{await b.close();}
