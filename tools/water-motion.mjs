// Keep the sky and camera fixed. Compare the foreground water, not the
// moving trees, the banks or the sun. Optional output: frames for review.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import sharp from 'sharp';
import {VANTAGES} from './vantages.mjs';

const out=process.argv[3];
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const errors=[];
const delta=(a,b)=>a.reduce((total,v,i)=>total+Math.abs(v-b[i]),0)/a.length;
try{
  const p=await b.newPage({viewport:{width:800,height:500}});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GPUValidationError/.test(m.text()))errors.push(m.text());});
  await p.goto(pathToFileURL(process.argv[2]||'Ringworld.html').href+'?manual');
  await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  await p.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
  // Queue completion is not presentation. Wait for the compositor
  // after a jump; manual mode does not advance the simulation here.
  const presented=async()=>{
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    return p.screenshot();
  };
  const sample=async time=>{
    await p.evaluate(t=>__dbg.renderShot(3,t),time);
    const frame=await presented();
    return sharp(frame).extract({left:235,top:320,width:330,height:135}).greyscale().raw().toBuffer();
  };
  for(const name of ['quay-night','reed-shelf','mill-stream','lake-glint','lake-channel','sky-pool','sky-outlet','sky-riffle','sky-brook','sky-pool-night']){
    const v=VANTAGES.find(v=>v.name===name);
    await p.evaluate('(()=>{'+v.code+'})()');
    const start=await sample(0),repeat=await sample(0),moving=await sample(.38);
    const still=delta(start,repeat),motion=delta(repeat,moving);
    console.log(name,{still,motion});
    assert(still<.1,name+' changed at fixed simulation time');
    assert(motion>still+.28,name+' has no legible motion');
    if(name==='quay-night'){
      // The central reach lies wholly between the two banks. A broad
      // stripe survives averaging across it; individual ripples do not.
      const width=32,height=80;
      const lane=await sharp(await presented()).extract({left:386,top:167,width,height}).greyscale().raw().toBuffer();
      const rows=Array.from({length:height},(_,i)=>lane.subarray(i*width,(i+1)*width).reduce((a,b)=>a+b,0)/width);
      const contrast=Math.max(...rows)-Math.min(...rows);
      console.log('upstream row range',contrast);
      assert(contrast<20,'striped upstream reflection');
    }
    if(name==='lake-glint'){
      for(const t of [0,.7,1.2,2.1]){
        const frame=await sample(t),white=frame.filter(v=>v>240).length/frame.length;
        const shadow=frame.filter(v=>v<120).length/frame.length;
        const p99=frame.sort()[Math.floor(frame.length*.99)];
        console.log('glare',t,{white,shadow,p99});
        assert(p99<205,'solar reflection lost its midtones');
        assert(white<.13&&shadow>.24,'the sun erased the shaded water');
      }
    }
    if(name==='mill-stream'){
      // Measure advection of an actual disturbance, not just a change
      // in brightness. Drawing the same time twice must leave it still.
      const drift=await p.evaluate(async()=>{
        const d=__dbg,r=d.RS.traces;
        r.splash(4500,0,10,1);
        const ring=r.rings.find(v=>v.w===10);
        await d.renderShot(2,11);
        const x=ring.x;
        await d.renderShot(2,11);
        return {distance:4500-x,repeat:ring.x-x};
      });
      console.log('impact transport',drift);
      assert(drift.distance>.35&&drift.distance<.51&&drift.repeat===0);
      await p.evaluate(()=>__dbg.RS.traces.reset());
    }
    if(out&&['sky-outlet','sky-riffle','sky-brook','lake-glint','mill-stream'].includes(name)){
      mkdirSync(out+'/'+name,{recursive:true});
      for(let i=0;i<60;i++){
        await p.evaluate(t=>__dbg.renderShot(2,t),i/20);
        await p.screenshot({path:out+'/'+name+'/'+String(i).padStart(3,'0')+'.png'});
      }
    }
  }
  // Suppress only the non-shadow-casting jets above the waterline.
  // A painted curtain or a sky-only reflection would not change here.
  const dam=VANTAGES.find(v=>v.name==='waterline');
  await p.evaluate('(()=>{'+dam.code+'})()');
  const reflected=async visible=>{
    await p.evaluate(async show=>{
      const falls=__dbgRS.scene.children.find(o=>o.geometry?.attributes.jetPhase);
      falls.visible=show;
      await __dbg.renderShot(3,1.2);
    },visible);
    return sharp(await presented()).extract({left:145,top:387,width:490,height:80}).greyscale().raw().toBuffer();
  };
  const on=await reflected(true),off=await reflected(false),again=await reflected(true);
  console.log('reflected jets',{changed:delta(on,off),restored:delta(on,again)});
  assert(delta(on,off)>delta(on,again)+1,'the reflected pool did not follow the visible jets');
  assert.deepEqual(errors,[]);
}finally{await b.close();}
