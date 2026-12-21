// node tools/shadow-motion.mjs [Ringworld.html] [captures/shadows]
// Repeat a frozen frame, then advance only sunlight for 14 steps at 30 Hz.
// Count strong changes separately from backtracking (total minus net motion).
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import sharp from 'sharp';
import {pathToFileURL} from 'node:url';
// HOLD=12 samples a longer interval (including shadow-map handoffs).
// LIVE=1 additionally advances the people, water, cloth and vegetation;
// those differences include real motion, so inspect the saved heatmaps.
const hold=Number(process.env.HOLD||0),live=!!process.env.LIVE;
const frames=hold?Math.ceil(hold*8):14;
const out=process.argv[3]||"captures/shadows";
mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try {
 const p=await b.newPage({viewport:{width:800,height:500}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'||/GPUValidationError/.test(m.text()))errors.push(m.text().slice(0,256));});
 await p.goto(pathToFileURL(process.argv[2]||'Ringworld.html').href+'?manual');
 await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 await p.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
 // The court at walking height, from the western approach, and across
 // the valley. Include a village, a wooded shore and the starting stairs.
 const views=[
   [11006,420,573.93,0,-24,-1.28],[10995,498,573.91,0,-18,-.37],[11064,394,574,79,-19,-.52],
   [10789,399,605,5,-6,-.62],[1500,-176,103,-90,-11,-.56],
   [12660,-33.8,174.6,90,23,-.65],[10030,420,790,0,-15,-.76],
   [8350,-825,430,0,-22,-.54],
 ];
 for (const [s,z,h,yaw,pitch,angle] of views){
   const shots=[];
   // Warm the first presentation separately from the frozen pair.
   await p.evaluate(async ([s,z,h,yaw,pitch,angle])=>{
     const d=window.__dbg;
     d.setView(s,z,2,yaw,pitch);d.setHeight(h);d.setSky(d.skyFor(s,angle));
     await d.renderShot(3,10);
   },[s,z,h,yaw,pitch,angle]);
   for(let i=0;i<frames+2;i++){
    await p.evaluate(async([s,z,h,yaw,pitch,angle,i,dt,live])=>{
      const d=window.__dbg;
      const elapsed=Math.max(i-1,0)*dt,phi=d.skyFor(s,angle+elapsed*2*Math.PI/1440);
      d.setView(s,z,2,yaw,pitch); d.setHeight(h); d.setSky(phi);
      if(live&&i!==1)d.RS.advance(i?dt:0,phi,10+elapsed,s,z);
      await d.renderShot(i?1:5,10+(live?elapsed:0));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    },[s,z,h,yaw,pitch,angle,i,hold?hold/frames:1/30,live]);
    const shot=await p.screenshot();
    if(!i)await sharp(shot).toFile(`${out}/${s}.png`);
    shots.push(await sharp(shot).greyscale().raw().toBuffer());
   }
   const first=shots[1],last=shots.at(-1);
   let fixed=0,net=0,variation=0,jumps=0;
   const diff=Buffer.alloc(first.length);
   for(let j=0;j<first.length;j++){
     fixed+=Math.abs(first[j]-shots[0][j]);
     net+=Math.abs(first[j]-last[j]);
     let path=0;
     for(let k=2;k<shots.length;k++){
       const delta=Math.abs(shots[k][j]-shots[k-1][j]); path+=delta;
       if(delta>=8)jumps++;
     }
     variation+=path;
     diff[j]=Math.min(255,(path-Math.abs(first[j]-last[j]))*6);
   }
   // Move the eye past a snap boundary with the sun locked. On return
   // compare the same view, not different pictures of the paving.
   await p.evaluate(async([s,z,h,yaw,pitch,end])=>{
     const d=window.__dbg;
     for(const dx of [2.5,5,2.5,0]){
       d.setView(s+dx,z,2,yaw+dx*3,pitch);d.setHeight(h);
       await d.renderShot(2,end);
       await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
     }
   },[s,z,h,yaw,pitch,live?10+(hold||14/30):10]);
   // Do not read back the preceding pose from the browser compositor.
   await p.evaluate(end=>window.__dbg.renderShot(2,end),live?10+(hold||14/30):10);
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const back=await sharp(await p.screenshot({path:`${out}/${s}-return.png`})).greyscale().raw().toBuffer();
   let returned=0;
   for(let j=0;j<last.length;j++)if(Math.abs(last[j]-back[j])>=8)returned++;
   assert(returned<first.length*.01,'Did not return to the same projected view');
   assert(fixed<first.length*.02,'Frozen view changed');
   assert(net>1000,'Missing sunlight motion');
   console.log(s,{fixed,variation,net,reversals:variation-net,jumps,returned});
   await sharp(diff,{raw:{width:800,height:500,channels:1}}).png().toFile(`${out}/${s}-reverse.png`);
 }
 assert.deepEqual(errors,[]);
}finally{await b.close()}
