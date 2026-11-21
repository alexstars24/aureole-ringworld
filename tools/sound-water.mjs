// Same airborne call, rendered offline (no loudspeaker or game GPU). Start Vite first.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try {
  const p=await b.newPage(); await p.goto('http://localhost:5173/src/audio/sound.ts');
  const levels=await p.evaluate(async()=>{
    const {createSound}=await import('/src/audio/sound.ts'); const out=[];
    for(const depths of [[0],[2],[2,0]]) {
      const c=new OfflineAudioContext(1,110250,44100), s=createSound(()=>c); s.start();
      for(const depth of depths)s.listenerDepth(depth);
      const random=Math.random;try { Math.random=()=>.8; s.play({kind:'driftwing',dist:14,pan:0,pitch:1}); } finally { Math.random=random; }
      const samples=(await c.startRendering()).getChannelData(0).slice(22050,66150);
      out.push(Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length));
    } return out;
  });
  console.log('air / submerged / resurfaced call RMS:',levels);
  assert(levels[0]>0 && levels[1]>0 && levels[1]<levels[0]*.4); assert(Math.abs(levels[2]/levels[0]-1)<.03);
} finally { await b.close(); }
