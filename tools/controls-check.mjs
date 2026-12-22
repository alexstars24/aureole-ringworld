// Use separate, temporary Chromium profiles. Exercise the same file and events
// as a player; only the falling body and swimming start are staged.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
const [out='captures/controls',file='Ringworld.html',mode]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(['warning','error'].includes(e.type()))errors.push(e.text());});
const wait=()=>p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
const frames=n=>p.evaluate(n=>new Promise(done=>{function tick(){if(--n<=0)done();else requestAnimationFrame(tick);}requestAnimationFrame(tick);}),n);
const shot=async name=>{await frames(4);await p.screenshot({path:`${out}/${name}.png`});};
const button=re=>p.locator('#page button').filter({hasText:re});
const press=k=>p.keyboard.press(k);
const tap=(...keys)=>p.evaluate(keys=>{
  for(const code of keys)for(const type of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(type,{code}));
},keys);
const fits=()=>p.evaluate(()=>{
  const panel=document.querySelector('#panel'),rect=document.querySelector('#page .selected')?.getBoundingClientRect();
  return !!rect&&rect.top>=-1&&rect.bottom<=innerHeight+1&&panel.scrollWidth<=innerWidth+1;
});
try{
  await p.addInitScript(()=>{window.__quayStart=true;});
  await p.goto(pathToFileURL(file).href);await wait();await frames(10);
  assert.equal(await p.locator('link[rel=stylesheet],script[src]').count(),0);
  await p.click('#options');await shot('settings');
  if(mode!=='baseline'){
    assert(await fits());assert.equal(await button(/^Controls/).count(),1);
    await press('ArrowDown');await press('ArrowLeft');assert.equal(await p.evaluate(()=>__dbg.controls.opts.sensitivity),.8);
    await press('ArrowRight');assert.equal(await p.evaluate(()=>__dbg.controls.opts.sensitivity),1);
    await button(/^Controls/).click();await shot('keyboard');
    await button(/^Free flight/).click();await press('p');
    assert.match(await button(/^Free flight/).textContent(),/P$/);
    assert.match(await button(/^Switch camera/).textContent(),/F$/);
    await button(/^Jump/).click();await press('Escape');assert.match(await button(/^Jump/).textContent(),/Space$/);
    await button(/^Xbox/).click();await shot('xbox');assert.equal(await p.locator('.binding').count(),17);
    await p.setViewportSize({width:760,height:490});
    await press('ArrowDown');assert(await p.evaluate(()=>document.querySelector('#panel').scrollTop>0));
    await press('ArrowUp');await button(/^Keyboard/).click();
    for(let i=0;i<19;i++){await press('ArrowDown');assert(await fits(),`Selection ${i} out of sight`);}
    await shot('small');await press('Escape');assert(await fits());
    await p.setViewportSize({width:1280,height:800});await p.reload();await wait();
    assert.equal(await p.evaluate(()=>__dbg.controls.opts.bind.survey),'KeyP');
    await p.click('#options');await button(/^Restore defaults/).click();
    // Isolate stair lag from the intentional weight shift on landing.
    await button(/^Camera motion/).click();
    assert.equal(await p.evaluate(()=>__dbg.controls.opts.motion),false);
  }
  await press('Escape');await p.click('#begin');await frames(12);await press('Tab');
  await p.waitForFunction(()=>__dbg.menus.page==='break');await shot('pause');await press('Tab');await frames(8);
  // Drop straight down over the dry starting point. A stored stair offset
  // appears as extra eye height on the very first grounded frame.
  const fall=await p.evaluate(()=>new Promise(resolve=>{
    const d=__dbg,st=d.player().st;
    Object.assign(st,{mode:'air',vh:-15,h:st.h+13});
    function sample(){if(st.mode==='ground')resolve(d.cam.h-st.h);else requestAnimationFrame(sample);}requestAnimationFrame(sample);
  }));
  console.log('First grounded eye (m)',fall);
  if(mode!=='baseline'){
    assert(Math.abs(fall-1.59)<.005);
    // A short nudge must update both the actual cursor and its readout.
    await press('Tab');await p.waitForFunction(()=>__dbg.menus.page==='break');
    await press('m');await p.waitForFunction(()=>__dbg.menus.page==='map');
    await tap('KeyW');await frames(6);
    assert.notEqual(await p.locator('#range').textContent(),'0 m');
    await button(/^Whole ring/).click();await shot('whole');
    const canvas=p.locator('#field'),box=await canvas.boundingBox();
    const pick=(x,y)=>canvas.click({position:{x:box.width*x/1536,y:box.height*y/650}});
    await pick(768,320);assert.equal(await canvas.evaluate(c=>c.width),1536);
    await pick(768,224);await button(/^Pin centre/).click();await frames(3);
    const pin=await p.evaluate(()=>__dbg.book.pin);
    assert(Math.abs(pin.s-7500)<40&&Math.abs(pin.z-600)<40,JSON.stringify(pin));

    const before=await p.evaluate(()=>__dbg.player().st.h);
    await tap('KeyP','KeyF','Space');await frames(6);
    assert(await p.evaluate(h=>__dbg.surveying()&&!__dbg.controls.opts.firstPerson&&__dbg.player().st.h>h,before));
    assert.notEqual(await p.locator('#bearing').textContent(),'');
    await press('Tab');await p.waitForFunction(()=>__dbg.menus.page==='break');
    await press('f');await p.waitForFunction(()=>!__dbg.surveying()&&__dbg.player().st.mode==='ground');
    await tap('KeyF');await frames(3);
    await tap('KeyP','KeyF');await frames(4);
    assert(await p.evaluate(()=>!__dbg.surveying()&&__dbg.controls.opts.firstPerson));
    await p.evaluate(()=>{__dbg.orbit.pitch=.52;});
    await press('Tab');await button(/^Save & quit/).click();await p.click('#begin');await frames(3);
    assert.equal(await p.evaluate(()=>__dbg.orbit.pitch),.52);
    console.log('Map nudge, two-axis pick, same-frame switch, rise and restored pitch passed.');

    // Select the street in front of the landing. A drag must not also fire
    // a click on release. At 16x the full height is 150 metres.
    const start=await p.evaluate(()=>({...__dbg.player().st}));
    await press('m');await p.waitForFunction(()=>__dbg.menus.page==='map');
    await button(/^\+$/).click();await press('Equal');await press('Equal');
    const rect=await canvas.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    await p.mouse.move(x,y);await p.mouse.wheel(0,-105);await frames(5);
    await p.mouse.down();await p.mouse.move(x,y+rect.height/4,{steps:8});await p.mouse.up();await frames(3);
    assert(Math.abs(parseFloat(await p.locator('#range').textContent())-37.5)<1.5);
    assert.equal(await p.locator('#page .selected').textContent(),'Pin centre');
    await shot('street');await press('q');await frames(10);
    const target=await p.evaluate(()=>__dbg.book.pin);
    assert(Math.abs(start.z-target.z-37.5)<1&&Math.abs(start.s-target.s)<1,JSON.stringify(target));
    await press('m');await button(/^Show pin/).click();await press('f');await frames(6);
    assert(await p.evaluate(p=>__dbg.surveying()&&Math.hypot(__dbg.cam.s-p.s,__dbg.cam.z-p.z)<.1,target));
    await press('f');await frames(15);
    assert(await p.evaluate(()=>__dbg.player().st.mode==='air'&&!!__dbg.book.pin));
    await p.waitForFunction(()=>__dbg.player().st.mode==='ground'&&!__dbg.book.pin,null,{timeout:15000});
    console.log('Keyboard, button and wheel zoom, drag, re-centre, flight and ground arrival passed.');
    await p.evaluate(()=>Object.assign(__dbg.player().st,{s:1513.35,z:-376.53,h:-1.25,mode:'swim',vh:0}));
    await p.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('Dive'),null,{timeout:3000});
    await shot('water');await p.waitForFunction(()=>!document.querySelector('#prompt').textContent,null,{timeout:8000});
    assert.equal(await p.evaluate(()=>__dbg.player().st.mode),'swim');await shot('quiet');
  }
  assert.deepEqual(errors,[]);console.log('Disk controls checks passed.');
}finally{await browser.close();}
