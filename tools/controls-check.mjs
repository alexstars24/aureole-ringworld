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
const fits=()=>p.evaluate(()=>{
  const panel=document.querySelector('#panel'),rect=document.querySelector('#page .selected')?.getBoundingClientRect();
  return !!rect&&rect.top>=-1&&rect.bottom<=innerHeight+1&&panel.scrollWidth<=innerWidth+1;
});
try{
  await p.goto(pathToFileURL(file).href);await wait();await frames(10);
  assert.equal(await p.locator('link[rel=stylesheet],script[src]').count(),0);
  await p.click('#options');await shot('settings');
  if(mode!=='baseline'){
    assert(await fits());assert.equal(await p.locator('#page button').count(),10);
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
    await p.evaluate(()=>Object.assign(__dbg.player().st,{s:1513.35,z:-376.53,h:-1.25,mode:'swim',vh:0}));
    await p.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('Dive'),null,{timeout:3000});
    await shot('water');await p.waitForFunction(()=>!document.querySelector('#prompt').textContent,null,{timeout:8000});
    assert.equal(await p.evaluate(()=>__dbg.player().st.mode),'swim');await shot('quiet');
  }
  assert.deepEqual(errors,[]);console.log('Disk controls checks passed.');
}finally{await browser.close();}
