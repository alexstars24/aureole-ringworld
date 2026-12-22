// Play the delivered file, through browser input. Optional third argument stages
// approaches for visual comparisons; stage transitions are not a playthrough.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import sharp from 'sharp';
const out=process.argv[2]||'captures/inspection',route=process.argv[3]||'start';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1360,height:820}});
const errors=[];
page.on('pageerror',e=>{if(errors.length<5)console.error(e.message,e.stack?.slice(0,400));errors.push(e.message);});
page.on('console',m=>{if(['error','warning'].includes(m.type())&&errors.length<6){errors.push(m.text());console.error(m.type(),m.text().slice(0,400));}});
const frames=async(n=6)=>page.evaluate(n=>new Promise(resolve=>{const start=__dbg.frames();const step=()=>__dbg.frames()>=start+n?resolve():requestAnimationFrame(step);step();}),n);
const shots=[];
async function snap(tag){await frames(5);const file=path.join(out,tag+'.png');await page.screenshot({path:file});shots.push([tag,file]);console.log(tag,await page.evaluate(()=>[document.getElementById('prompt').innerText,__dbg.player().st.mode,Math.round(__dbg.player().st.z),document.getElementById('perf').innerText].join(' ')));}
const press=async(k)=>{await page.keyboard.press(k);await frames(3);};
try{
 await page.addInitScript(()=>{window.__quayStart=true;});
 await page.goto(pathToFileURL(path.resolve(process.argv[4]||'Ringworld.html')).href);
 await page.waitForFunction(()=>window.__dbg?.ready||document.querySelector('#sub')?.textContent.startsWith('Unable'),null,{timeout:70000});
 if(!await page.evaluate(()=>!!window.__dbg?.ready))throw Error(await page.locator('#sub').innerText());
 await frames(16);if(route==='start')await snap('title');
 await page.locator('#begin').click();await frames();assert.equal(await page.evaluate(()=>__dbg.menus.page),null);
 if(route==='start'){
   await snap('landing');await press('e');await press('j');
   assert.equal(await page.evaluate(()=>__dbg.menus.page),null);
   await page.keyboard.down('w');await page.waitForFunction(()=>__dbg.player().st.z<-492,null,{timeout:11000});await page.keyboard.up('w');
   await snap('path');await press('v');await frames(10);
   assert.equal(await page.evaluate(()=>__dbg.player().st.mode),'ground');
   assert.deepEqual(await page.evaluate(()=>__dbg.book.ink),[]);
   await press('f');await page.keyboard.down('Space');await page.keyboard.down('ShiftLeft');
   await page.waitForFunction(()=>__dbg.cam.h>100);await page.keyboard.up('ShiftLeft');await page.keyboard.up('Space');
   // Sample the real exit event, not a previous frame of fast ascent.
   await page.evaluate(()=>window.addEventListener('keydown',e=>{
     if(e.code==='KeyF')window.exitAltitude=__dbg.cam.h;
   },{capture:true,once:true}));
   await press('f');await page.keyboard.press('Space');await frames(4);
   assert.equal(await page.evaluate(()=>__dbg.player().st.mode),'glide');
   const [h,exit]=await page.evaluate(()=>[__dbg.player().st.h,window.exitAltitude]);assert(h<exit&&h>exit-14);
   await frames(28);assert(await page.evaluate(()=>__dbg.player().st.h)<h);await snap('glide');
   for(const [key,tag,sheet] of [['m','map','map'],['Tab','pause','break']]){
     await press(key);await snap(tag);assert.equal(await page.evaluate(()=>__dbg.menus.page),sheet);
     await press(key);assert.equal(await page.evaluate(()=>__dbg.menus.page),null);
   }
 }else{
   for(const [name,s,z,h,yaw,pitch,sky] of [['harbour',1214,-331,165,-.61,-.33,-.5],['green',1499,-568,0,-1.54,-.05,-.65],['bridge',12477,-82,230,.26,.145,-.58],['arc',12710,-57,157,.56,.47,.45],['court',12800,-141,272.2,1.571,-.01,.24],['linden',13500,-396,260,1.57,-.12,.39],['cedars',7472,-221,90,-.67,-.12,-.43],['falls',16489,0,174,3.12,.23,.85],['overhead',1500,-540,30,-1.5,1.48,-1.85],['lake',13511,-317,251,4.1,-.11,0],['green-night',1501,-568,27,-1.57,.05,2.88]]){
     await page.evaluate(([s,z,h,yaw,pitch,sky])=>{const d=__dbg,p=d.player().st;d.setFree(false);Object.assign(p,{s,z,h:h||d.ground(s,z),vs:0,vz:0,vh:0,yaw,mode:'ground'});Object.assign(d.orbit,{pitch,yaw});d.setSky(d.skyFor(s,sky));if(h>d.ground(s,z)+12&&d.solidGround(s,z,h)<h-3)d.setView(s,z,h-d.ground(s,z),yaw*180/Math.PI,pitch*180/Math.PI);},[s,z,h,yaw,pitch,sky]);
     await frames(16);await snap(name);
   }
 }
}finally{
 await browser.close();
 if(shots.length){const frames=await Promise.all(shots.map(async([tag,f],i)=>({input:await sharp(f).resize(510,308).png().toBuffer(),left:i%3*510,top:Math.floor(i/3)*308})));await sharp({create:{width:1530,height:Math.ceil(shots.length/3)*308,channels:3,background:'#1c201e'}}).composite(frames).jpeg({quality:89}).toFile(path.join(out,'inspection.jpg'));}
 console.log(errors.length,'warnings or errors');if(errors.length)process.exitCode=1;
}
