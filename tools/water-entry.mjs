// Stage only the survey position. Use the shipped controls for all transitions.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {readFileSync,mkdirSync} from 'node:fs';

const out=process.argv[2];
if(out)mkdirSync(out,{recursive:true});
const lake=JSON.parse(readFileSync(new URL('../src/assets/atlas.json',import.meta.url))).lake.mark;
const chrome=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
try{
  const p=await chrome.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const wait=(fn,timeout=10000)=>p.waitForFunction(fn,null,{timeout});
  const key=p.keyboard;
  await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
  await wait(()=>window.__dbg?.ready,90000);
  await p.click('#begin');
  for(const view of ['first','third']){
    if(view==='third')await key.press('p');
    await key.press('f');await wait(()=>__dbg.surveying());
    const surface=await p.evaluate(({s,z})=>{
      const {RS}=__dbg,{world,sampleField}=__dbgWorld;
      const h=sampleField(world.water,s,z);
      if(h-RS.groundAt(s,z)<7)throw Error('Expected deep water at the lake mark');
      __dbg.placePilot({s,z,h:h+9,yaw:0,pitch:-.1,drift:undefined});
      return h;
    },lake);
    await key.press('f');await wait(()=>!__dbg.surveying());
    await key.down('c');
    await wait(()=>__dbg.player().st.mode==='swim');
    await p.waitForTimeout(240);
    assert(Math.abs(await p.evaluate(()=>__dbg.player().st.h)-(surface-1.25))<.04);
    await key.up('c');await key.down('c');await key.down('w');
    await p.waitForFunction(h=>__dbg.player().st.submerged>2&&__dbg.cam.h<h-.6,surface,{timeout:12000});
    // Verify the rig rather than inferring a swimming pose from depth.
    const pitch=()=>p.evaluate(()=>__dbg.hero().root.rotation.x);
    const diving=await pitch();
    await key.up('c');
    await p.waitForFunction(()=>Math.abs(__dbg.player().st.vh)<.07);
    const level=await pitch();
    assert(diving>1.95&&level>1.42&&level<1.74,JSON.stringify({diving,level}));
    if(out)await p.screenshot({path:out+'/'+view+'-stroke.png'});
    await key.up('w');await key.press('v');
    await wait(()=>Math.abs(__dbg.player().st.vh)<.03);
    const depth=await p.evaluate(()=>__dbg.player().st.submerged);
    await p.waitForTimeout(250);
    assert(Math.abs(await p.evaluate(()=>__dbg.player().st.submerged)-depth)<.02&&depth>2);
    if(out)await p.screenshot({path:out+'/'+view+'-dive.png'});
    await p.waitForFunction(()=>__dbg.hero().root.rotation.x<.36);
    await key.down('Space');
    await wait(()=>__dbg.player().st.mode==='swim'&&__dbg.player().st.submerged===0);
    await key.up('Space');
    await key.press('f');await wait(()=>__dbg.surveying());
    await key.down('Space');
    await p.waitForFunction(h=>__dbg.cam.h>h+5,surface,{timeout:5000});
    await key.up('Space');await key.press('f');await wait(()=>!__dbg.surveying()&&__dbg.player().st.mode==='swim');
    assert.equal(await p.evaluate(()=>__dbg.controls.opts.firstPerson),view==='first');
    console.log(view,'survey → fall → swim → dive → hold → surface → survey → swim');
  }
  assert.deepEqual(errors,[]);
}finally{await chrome.close();}
