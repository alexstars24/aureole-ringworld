// Exercise both travellers in the disk build's normal flight. Only the starting position is staged.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';
const out=process.argv[2]; if(out) mkdirSync(out,{recursive:true});
const lake = JSON.parse(readFileSync(new URL('../src/assets/atlas.json',import.meta.url))).lake;
const chrome = await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try {
  const page = await chrome.newPage(); const errors=[];
  page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.goto('file://'+path.resolve('Ringworld.html'));
  await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000}); await page.click('#begin');
  for (let i=0;i<2;i++) {
    if (i) await page.keyboard.press('KeyH');
    const surface = await page.evaluate(({s,z})=>{
      const d=__dbg, w=__dbgWorld, st=d.player().st;
      for(let ds=-100;ds<=100;ds+=4) for(let dz=-100;dz<=100;dz+=4) {
        const x=s+ds,y=z+dz,h=w.sampleField(w.world.water,x,y);
        if(h-__dbgRS.groundAt(x,y)<7) continue;
        Object.assign(st,{s:x,z:y,h:h+3,vs:0,vz:0,vh:0,stamina:85,mode:'fly',free:false,sinceJumpKey:9});
        Object.assign(d.orbit,{pitch:-.10,dist:3,yaw:0}); d.setFree(false); d.sky(-.35); return h;
      }
      throw Error('No deep water near the surveyed lake mark');
    },lake.mark);
    await page.keyboard.down('KeyC');
    await page.waitForFunction(h=>__dbg.player().st.mode==='swim' || __dbg.player().st.h<h-1.4,surface,{timeout:12000});
    await page.keyboard.up('KeyC');
    const state=await page.evaluate(()=>{const {mode,h}=__dbg.player().st; return {mode,h};});
    console.log('At the waterline:',state,'surface:',surface); assert.equal(state.mode,'swim');
    assert(Math.abs(state.h-(surface-1.25))<0.04);
    await page.waitForFunction(()=>document.querySelector('#heightLabel').textContent==='water depth');
    // Repress C, swim a stroke, brake in the water, then ascend without jumping or surveying.
    await page.keyboard.down('KeyC'); await page.keyboard.down('KeyW');
    await page.waitForFunction(h=>__dbg.player().st.submerged>2 && __dbg.cam.h<h-.7,surface,{timeout:12000});
    await page.keyboard.up('KeyC'); await page.keyboard.up('KeyW');
    if(out) await page.screenshot({path:path.join(out,`traveller-${i+1}-dive.png`)});
    await page.keyboard.press('KeyV');
    await page.waitForFunction(()=>Math.abs(__dbg.player().st.vh)<.03,null,{timeout:4000});
    const held=await page.evaluate(()=>__dbg.player().st.submerged); await page.waitForTimeout(250);
    assert(Math.abs(await page.evaluate(()=>__dbg.player().st.submerged)-held)<.02 && held>2);
    await page.keyboard.down('Space'); await page.waitForFunction(()=>__dbg.player().st.mode==='swim' && __dbg.player().st.submerged===0,null,{timeout:10000});
    await page.keyboard.up('Space');
    // One normal keyboard tap; one deterministic same-task press/release, with no possible simulation tick between.
    if (!i) await page.keyboard.press('KeyV');
    else await page.evaluate(()=>{for(const type of ['keydown','keyup']) dispatchEvent(new KeyboardEvent(type,{code:'KeyV'}));});
    await page.keyboard.down('Space');
    await page.waitForFunction(h=>__dbg.player().st.mode==='fly' && !__dbg.player().st.free && __dbg.player().st.h>h+1,surface,{timeout:10000});
    await page.keyboard.up('Space'); console.log(`Traveller ${i+1}: normal flight → surface → submerged orbit → hold → surface → normal flight`);
  }
  assert.deepEqual(errors,[]);
} finally { await chrome.close(); }
