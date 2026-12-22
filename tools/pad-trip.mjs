// A standard-mapping controller, injected at the browser boundary. No writes to
// game internals, no teleport. Leave free flight and catch the fall with one press.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const out=process.argv[2]||'captures/pad';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text());if(e.text().startsWith('trip '))console.log(e.text());});
await p.addInitScript(()=>{
 const pad=window.pad={mapping:'standard',id:'Synthetic Xbox',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 // The idle pad occupies the first slot. Removing it mid-walk must not
 // interrupt the second one or replay a button pressed on the first.
 const spare=window.spare=structuredClone(pad);
 pad.index=1;
 Object.defineProperty(navigator,'getGamepads',{value:()=>[spare.connected?spare:null,pad,null,null]});
});
const wait=(fn,timeout=9000)=>p.waitForFunction(fn,null,{timeout});
const act=(n,hold=135)=>p.evaluate(async([n,hold])=>{
 const k=pad.buttons[n],eye={...__dbg.player().st};k.pressed=true;k.value=1;
 // Give the polling loop an actual down and up sample even during scene startup.
 const sampled=ms=>Promise.all([new Promise(r=>setTimeout(r,ms)),new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))]);
 await sampled(hold);k.pressed=false;k.value=0;
 await sampled(115);return eye;
},[n,hold]);
const photo=name=>p.screenshot({path:`${out}/${name}.png`});
try{
 await p.addInitScript(()=>{window.__quayStart=true;});
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);await wait(()=>window.__dbg?.ready,90000);
 await act(0);await wait(()=>document.body.classList.contains('playing'));assert.equal(await p.evaluate(()=>__dbg.menus.page),null);
 await p.evaluate(()=>{pad.axes[1]=-.85;});await wait(()=>__dbg.player().st.z< -479);
 await p.evaluate(()=>{spare.connected=false;});
 await wait(()=>__dbg.player().st.z< -492);await p.evaluate(()=>{pad.axes[1]=0;});
 await act(3);assert.equal(await p.evaluate(()=>__dbg.player().st.mode),'ground');
 await p.evaluate(()=>{pad.axes[1]=-.9;});
 await act(8);await wait(()=>__dbg.menus.page==='map');
 assert.equal(await p.locator('#range').textContent(),'0 m','Opening the map must park an already held stick');
 await p.evaluate(()=>{pad.axes[1]=0;});
 await act(5);await act(5);await act(4);
 await p.evaluate(()=>{pad.axes[0]=.36;});
 await wait(()=>parseFloat(document.querySelector('#range').textContent)>22);
 await p.evaluate(()=>{pad.axes[0]=0;});
 await act(2);await wait(()=>!__dbg.menus.active);
 assert(await p.evaluate(()=>__dbg.book.pin?.s>__dbg.player().st.s+20));
 await act(8);await wait(()=>__dbg.menus.page==='map');await act(1);
 await act(9);await wait(()=>__dbg.menus.page==='break');
 await act(13);await act(13);await act(0);await wait(()=>__dbg.menus.page==='settings');
 await act(13);await act(14);assert.equal(await p.evaluate(()=>__dbg.controls.opts.sensitivity),.8);
 await act(15);assert.equal(await p.evaluate(()=>__dbg.controls.opts.sensitivity),1);
 for(let i=0;i<10&&!/^Controls/.test(await p.locator('#page .selected').textContent());i++)await act(13,70);
 assert.match(await p.locator('#page .selected').textContent(),/^Controls/);
 await act(0);await wait(()=>__dbg.menus.page==='pad');
 await act(1);await wait(()=>__dbg.menus.page==='settings');
 await act(1);await wait(()=>!__dbg.menus.active);
 await act(15);await wait(()=>__dbg.surveying());
 await p.evaluate(()=>{pad.axes[0]=.56;pad.buttons[0].pressed=pad.buttons[7].pressed=true;});
 await wait(()=>__dbg.cam.h>116);await p.evaluate(()=>{pad.axes.fill(0);pad.buttons[0].pressed=pad.buttons[7].pressed=false;});
 await photo('flight');const eye=await act(15,60);await wait(()=>!__dbg.surveying());
 const here=await p.evaluate(()=>({...__dbg.player().st}));assert(Math.hypot(here.s-eye.s,here.z-eye.z)<.05);assert.equal(here.mode,'air');
 await act(0,55);await wait(()=>__dbg.player().st.mode==='glide');await photo('glide');
 await act(9);const mid=await p.evaluate(()=>({...__dbg.player().st}));assert(mid.h<here.h);
 await p.reload();await wait(()=>window.__dbg?.ready,90000);await act(0,50);
 const resumed=await p.evaluate(()=>({...__dbg.player().st}));assert.equal(resumed.mode,'glide');assert(Math.hypot(mid.s-resumed.s,mid.z-resumed.z)<18);
 await act(0);await wait(()=>__dbg.player().st.mode==='air');
 assert.deepEqual(errors,[]);console.log('Standard controller checks passed with an idle first slot and spare disconnect.');
} catch(e){await photo('failure');console.error(await p.evaluate(()=>[window.__dbg?.player().st,window.__dbg?.menus.page]),errors.slice(0,2));throw e;}
finally{await b.close();}
