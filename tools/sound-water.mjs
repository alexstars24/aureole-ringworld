// The same call above/below water, and a fly-by during a single phrase.
// No audio hardware, server or game GPU required.
import { chromium } from 'playwright-core';
import { build } from 'vite';
import assert from 'node:assert/strict';
const v=await build({configFile:false,logLevel:'error',build:{write:false,lib:{entry:'src/audio/sound.ts',name:'Sound',formats:['iife']}}});
const b=await chromium.launch({channel:'chrome'});
try {
  const p=await b.newPage();
  await p.addScriptTag({content:v[0].output[0].code});
  const [air,under,up,pass]=await p.evaluate(async()=>{
    const out=[],rate=44100;
    for(const depths of [[0],[2],[2,0],[]]){
      const c=new OfflineAudioContext(2,rate*2.5,rate),s=Sound.createSound(()=>c);
      s.start();
      for(const depth of depths)s.listenerDepth(depth);
      let dist=14,pan=-.75;
      Math.random=()=>.8;
      s.play({kind:'driftwing',position:()=>({dist,pan}),pitch:1});
      if(!depths.length){
        for(let i=1;i<=45;i++)c.suspend(i/30).then(()=>{
          pan=Math.min(.75,-.75+i*.1);
          dist=14+Math.max(0,i-19)*16;
          s.update();
          return c.resume();
        });
      }
      const track=await c.startRendering();
      function energy(channel,from,to){
        const a=track.getChannelData(channel).slice(rate*from,rate*to);
        return Math.sqrt(a.reduce((sum,x)=>sum+x*x,0)/a.length);
      }
      out.push([0,1].map(ch=>[energy(ch,.08,.2),energy(ch,.56,.68),energy(ch,1.21,1.36)]));
    }
    return out;
  });
  console.log({air:air.flat(),flyby:pass.flat()});
  assert(air[0][1]>0&&under[0][1]>0&&under[0][1]<air[0][1]*.4);
  assert(Math.abs(up[0][1]/air[0][1]-1)<.03);
  assert(pass[0][0]>2*pass[1][0]&&pass[1][1]>2*pass[0][1]);
  assert(pass[0][2]+pass[1][2] < .05*(air[0][2]+air[1][2]));
}finally{await b.close();}
