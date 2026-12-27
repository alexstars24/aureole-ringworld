// node tools/edge-motion.mjs Ringworld.html
// AXIS=x for horizontal, vertical by default. Sweep one pixel in eighths. A line can cross once: count strong
// reversals, not the ordinary change between two different locations.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {VANTAGES} from './vantages.mjs';
import {captureFrame} from './capture-frame.mjs';

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try{
  const width=960,height=624,vertical=process.env.AXIS!=='x';
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError/.test(m.text()))errors.push(m.text().slice(0,180));});
  await page.goto(pathToFileURL(process.argv[2]||'Ringworld.html').href+'?manual');
  await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  for(const id of ['court-axis','court-verge','court-shadow','cedar-shade','high-pasture','seed-bridge']){
    const view=VANTAGES.find(v=>v.name===id);
    await page.evaluate('(()=>{'+view.code+'})()');
    await page.evaluate(async ()=>{
      __dbg.fixScale(1);
      __dbg.RS.camera.clearViewOffset();
      await __dbg.renderShot(5,10);
    });
    const frames=[];
    for(const phase of [0,1,2,3,4,5,6,7,8,0]){
      await page.evaluate(({width,height,phase,vertical})=>{
        __dbg.RS.camera.setViewOffset(width,height,vertical?0:phase/8,vertical?phase/8:0,width,height);
      },{width,height,phase,vertical});
      const frame=await captureFrame(page,2,10);
      frames.push(await sharp(frame).greyscale().raw().toBuffer());
    }
    const start=frames[0],end=frames[8];
    assert.equal(start.length,width*height);
    let reversal=0,returned=0,travel=0;
    for(let i=width;i<start.length-width;i++){
      const net=Math.abs(end[i]-start[i]);
      travel+=net;
      let variation=0;
      for(let k=1;k<=8;k++)variation+=Math.abs(frames[k][i]-frames[k-1][i]);
      if(variation-net>=24)reversal++;
      if(Math.abs(frames[9][i]-start[i])>=8)returned++;
    }
    console.log(id,{reversal,returned,travel});
    assert(travel>width*height,'Missing image motion');
    assert(returned<width*height*.001,'Unstable camera return');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
