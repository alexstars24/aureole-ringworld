// Both banks, repeated lifts and the working boat lane in the disk build.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {crossing} from '../src/ring/masonry.ts';

const out=process.argv[2],file=pathToFileURL(process.argv[3]||'Ringworld.html').href;
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
try{
  const p=await browser.newPage({viewport:{width:1000,height:620}}),errors=[];
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const ready=()=>p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  await p.goto(file+'?manual');await ready();
  const checks=await p.evaluate(({s,h,leaf,winches})=>{
    const d=__dbg,pl=d.player(),st=pl.st,m=d.RS.masonry,results=[];
    const place=z=>{pl.resetMotion();Object.assign(st,{s,z,h,mode:'ground',yaw:-Math.sign(z)*Math.PI/2});};
    const use=label=>{
      if(d.action()?.label!==label)throw Error('No '+label+' at '+st.z);
      d.interact();for(let i=0;i<130;i++)m.advance(1/60);
    };
    for(const k of [-1,1]){
      for(const z of [...winches,leaf+.4]){
        place(k*z);if(d.action()?.label!=='Lower bridge')throw Error('Stranded at '+st.z);
      }
      use('Lower bridge');
      place(k*55);
      st.h=d.solidGround(s,st.z,h);
      for(let i=0;i<2200&&k*st.z> -55;i++){
        pl.update(1/60,{moveX:0,moveY:1,camYaw:-k*Math.PI/2});
        if(st.mode!=='ground')throw Error('Lost deck '+[st.s,st.z,st.h]);
      }
      if(k*st.z> -55)throw Error('Blocked at '+[st.s,st.z,st.h]);
      results.push(st.z);
      place(-k*winches[0]);use('Raise bridge');
      if(m.bridge||m.moving)throw Error('Did not clear both leaves');
    }
    const boat=d.RS.boats.fleet.find(v=>Math.abs(v.route[0]-s)<100);
    const under=[];
    for(const down of [false,true]){
      m.bridge=down;
      const lanes=new Set();
      for(let i=0;i<3000;i++){
        const at=d.RS.boats.seat(boat.route,i/20);
        if(Math.abs(at.s-s)>2.7)continue;
        const water=__dbgWorld.sampleField(d.world.water,at.s,at.z);
        const [x,y]=m.push(at.s,at.z,water,.98,2.35);
        if(x!==at.s||y!==at.z||m.soffit(x,y,water)<water+2.35)throw Error('Boat fouls the deck');
        lanes.add(Math.sign(at.z));
      }
      under.push(lanes.size);
    }
    return {results,under,entries:d.book.ink.filter(x=>x==='mill').length};
  },crossing);
  console.log('Walk ends, clear boat lanes, saved marks:',checks);
  assert.deepEqual(checks.under,[2,2]);assert.equal(checks.entries,1);
  if(out){
    await p.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
    await p.evaluate(()=>{
      const d=__dbg;d.setSky(d.skyFor(4500,-.58));d.setView(4542,-20,0,154,5);d.setHeight(28);
      d.RS.masonry.bridge=false;d.RS.masonry.release();
    });
    for(let i=0;i<80;i++){
      await p.evaluate(async i=>{
        const d=__dbg,m=d.RS.masonry;
        if(i===40)m.requestLift();
        m.advance(.05);await d.renderShot(2,i*.05);
      },i);
      await p.screenshot({path:out+'/'+String(i).padStart(3,'0')+'.png'});
    }
  }
  // Use the ordinary loop and key, including persistence across reload.
  await p.goto(file);await ready();await p.click('#begin');
  for(const k of [-1,1]){
    await p.evaluate(k=>{
      const d=__dbg,pl=d.player();pl.resetMotion();
      Object.assign(pl.st,{s:4500,z:k*47,h:22.1,mode:'ground'});
      d.orbit.yaw=-k*Math.PI/2;
    },k);
    await p.keyboard.press('e');
    await p.waitForFunction(down=>__dbg.RS.masonry.bridge===down&&!__dbg.RS.masonry.moving,k<0,{timeout:60000});
    await p.evaluate(()=>__dbg.save());
    await p.reload();await ready();
    assert.equal(await p.evaluate(()=>__dbg.RS.masonry.bridge),k<0);
    if(k<0)await p.click('#begin');
  }
  console.log('Live lower, reload, raise from the other bank, reload passed.');
  // Start a fresh pass of the mill skiff a few seconds upstream.
  // After boarding, let the game carry the traveller through the span.
  await p.evaluate(()=>{
    const d=__dbg;d.RS.masonry.bridge=true;d.book.duration=11;
  });
  await p.click('#begin');
  await p.waitForFunction(()=>__dbg.RS.boats.fleet.some(v=>v.s>4504&&v.s<4515));
  const boarded=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),v=d.RS.boats.fleet.find(v=>v.s>4504&&v.s<4515);
    pl.resetMotion();
    Object.assign(pl.st,{s:v.s-Math.sin(v.yaw)*1.47,z:v.z+Math.cos(v.yaw)*1.47,h:v.h-1.25,mode:'swim'});
    Object.assign(d.orbit,{yaw:v.yaw-Math.PI/2,pitch:0});
    if(d.action()?.label!=='Board skiff')return false;
    d.interact();return d.aboard();
  });
  assert(boarded);
  await p.waitForFunction(()=>Math.abs(__dbg.player().st.s-4500)<1);
  const passenger=await p.evaluate(()=>{
    const d=__dbg,q=d.player().st;
    return {aboard:d.aboard(),clearance:d.RS.masonry.soffit(q.s,q.z,q.h)-q.h};
  });
  assert(passenger.aboard&&passenger.clearance>1.9&&Number.isFinite(passenger.clearance));
  await p.waitForFunction(()=>__dbg.aboard()&&__dbg.player().st.s<4494);
  console.log('Passed beneath the lowered span:',passenger);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
