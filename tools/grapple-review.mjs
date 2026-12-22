// Drive the actual keyboard bindings, not launchGrapple() or synthetic input.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const url=process.argv[2]||'Ringworld.html';
const proxy=url.startsWith('https:')&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined;
const browser=await chromium.launch({proxy,channel:'chrome',args:['--enable-unsafe-webgpu']});
try{
  const p=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/GPUValidationError|Error while parsing/.test(m.text()))errors.push(m.text());});
  const response=await p.goto(url.startsWith('https:')?url:pathToFileURL(url).href);
  assert(response.ok());
  await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  await p.locator('#begin').press('Enter',{timeout:8000});
  await p.waitForFunction(()=>__dbg.frames()>25);
  assert(await p.evaluate(()=>typeof __dbg.sweepWalls==='function'));
  // Aim down the starting road to get an anchor with room to reel.
  await p.evaluate(()=>{__dbg.orbit.pitch=-.14;});
  await p.keyboard.down('q');
  await p.waitForFunction(()=>__dbg.RS.camera.fov<25);
  await p.keyboard.press('r');
  await p.waitForFunction(()=>__dbg.player().st.grapple?.phase==='attached',null,{timeout:5000});
  await p.keyboard.up('q');
  const length=()=>p.evaluate(()=>__dbg.player().st.grapple.length);
  const start=await length();
  await p.keyboard.down('x');
  await p.waitForFunction(n=>__dbg.player().st.grapple?.length>n+1,start,{timeout:3000});
  await p.keyboard.up('x');
  const out=await length();
  await p.keyboard.down('r');
  await p.waitForFunction(n=>__dbg.player().st.grapple?.length<n-1,out,{timeout:3000});
  await p.keyboard.up('r');
  const reeled=await length();
  await p.keyboard.press('c');
  await p.waitForFunction(()=>__dbg.player().st.grapple===null,null,{timeout:3000});
  const pos=()=>p.evaluate(()=>{const {s,z}=__dbg.player().st;return [s,z];});
  const from=await pos();
  await p.keyboard.down('w');
  await p.waitForFunction(([x,y])=>{const {s,z}=__dbg.player().st;return Math.hypot(s-x,z-y)>1;},from,{timeout:4000});
  await p.keyboard.up('w');
  console.log({start,out,reeled,released:true,from,to:await pos()});
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
