// Stage only the survey position. Use the shipped controls for all transitions.
import {PILOT_ISLANDS,poolSection} from '../src/ring/sky-islands.ts';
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
    // Send descent immediately after the flight exit edge. Waiting on a
    // browser round trip first can deliver C after splashdown on a busy GPU.
    await key.press('f');await key.down('c');
    await wait(()=>!__dbg.surveying());
    assert.equal(await p.evaluate(()=>__dbg.player().st.mode),'air',view+' descent must start in air');
    await wait(()=>__dbg.player().st.mode==='swim');
    await p.waitForTimeout(240);
    const landing=await p.evaluate(()=>{const {h,submerged,mode}=__dbg.player().st;return {h,submerged,mode};});
    assert(Math.abs(landing.h-(surface-1.25))<.04,JSON.stringify({view,surface,landing}));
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
  // Release above the fast lane. Only the local current may carry the
  // idle swimmer over the edge; test the real lower lake, not a stub.
  const island=PILOT_ISLANDS.find(q=>q.cascade),f=island.cascade;
  const u=f.run-5,v=poolSection(island,u).centre;
  const lip={s:island.anchorPose.s+island.pool.localS+u*f.dirS-v*f.dirZ,
    z:island.anchorPose.z+island.pool.localZ+u*f.dirZ+v*f.dirS,
    h:island.anchorPose.h+5,yaw:Math.atan2(f.dirZ,f.dirS),pitch:-.28};
  const ford=poolSection(island,-42);
  const start={...lip,s:island.anchorPose.s+island.pool.localS-42*f.dirS-ford.centre*f.dirZ,
    z:island.anchorPose.z+island.pool.localZ-42*f.dirZ+ford.centre*f.dirS,h:island.anchorPose.h+ford.h+.88};
  await key.press('f');await wait(()=>__dbg.surveying());
  await p.evaluate(q=>__dbg.placePilot(q),start);
  await key.press('f');await wait(()=>!__dbg.surveying()&&__dbg.player().st.mode==='ground');
  await p.evaluate(()=>__dbg.RS.traces.reset());
  await key.down('w');
  await wait(()=>__dbg.RS.traces.rings.some(q=>q.z<0&&q.w>=0),4000);
  await key.up('w');
  const boot=await p.evaluate(()=>{const {mode,h}=__dbg.player().st;return {mode,h};});
  assert(boot.mode==='ground'&&boot.h>514,JSON.stringify(boot));
  console.log('Needlewater: wet footfall on upper bed',boot);
  for(const wing of [false,true]){
    await key.press('f');await wait(()=>__dbg.surveying());
    await p.evaluate(q=>__dbg.placePilot(q),lip);
    await key.press('f');await wait(()=>!__dbg.surveying()&&__dbg.player().st.mode==='swim');
    await wait(()=>__dbg.player().st.mode==='air');
    const start=await p.evaluate(()=>{const {h,vs,vz}=__dbg.player().st;return {h,speed:Math.hypot(vs,vz)};});
    assert(start.h>513&&start.speed>1.8,JSON.stringify(start));
    if(wing){
      await key.press('Space');
      await wait(()=>__dbg.player().st.mode==='glide');
    }else{
      await wait(()=>__dbg.player().st.mode==='swim',18000);
      assert(Math.abs(await p.evaluate(()=>__dbg.player().st.h)-253.75)<.1);
    }
    console.log('Needlewater: drift → air → '+(wing?'wing':'reservoir'),start);
  }
  assert.deepEqual(errors,[]);
}finally{await chrome.close();}
