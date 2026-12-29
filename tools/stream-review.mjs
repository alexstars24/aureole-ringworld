// CPU survey by default. UPLOADS=1 measures queue bytes instead.
// Neither mode is a frame timer. Run tools/fps.mjs separately.
// node tools/stream-review.mjs [current.html] [optional reference.html]
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {VANTAGES} from './vantages.mjs';
import {CIRC} from '../src/ring/const.ts';

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
async function uploads(file){
  const page=await browser.newPage({viewport:{width:1280,height:832},deviceScaleFactor:2});
  try{
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:120000});
    await page.evaluate(()=>{document.body.classList.add('playing');__dbg.fixScale(.75);});
    for(const name of ['waterline','thorn-fork']){
      const view=VANTAGES.find(v=>v.name===name);
      await page.evaluate('(()=>{'+view.code+'})()');
      await page.waitForTimeout(3500);
      const {bytes,calls}=await page.evaluate(async()=>{
        const queue=GPUQueue.prototype,write=queue.writeBuffer;
        const cam=__dbg.cam,start={...cam};
        let bytes=0,calls=0;
        await new Promise(requestAnimationFrame);
        try{
          queue.writeBuffer=function(buffer,pos,data,offset=0,size){
            const unit=data.BYTES_PER_ELEMENT||1;
            bytes+=size===undefined?data.byteLength-offset*unit:size*unit;
            calls++;
            return write.apply(this,arguments);
          };
          for(let i=0;i<90;i++){
            cam.s=start.s+i*.038;
            cam.yaw=start.yaw+.19*Math.sin(i*.06);
            await new Promise(requestAnimationFrame);
          }
          return {bytes,calls};
        }finally{queue.writeBuffer=write;}
      });
      assert.ok(bytes&&calls,'No WebGPU writes');
      console.log(file,name,Math.round(bytes/90),'bytes/frame',Math.round(calls/90),'writes/frame');
    }
  }finally{await page.close();}
}
async function sample(file){
  const page=await browser.newPage({viewport:{width:720,height:450}});
  try{
    await page.goto(pathToFileURL(file).href+'?manual');
    await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:120000});
    const routes=[];
    for(const [s,z] of [[10450,695],[16300,0],[7290,-300],[23800,260]]){
      const result=await page.evaluate(([s,z,period])=>{
        const r=window.__dbg.RS,ms=[],stops=[];
        // Exclude the teleport. Return through ten warm cells; the
        // last route crosses the longitude seam in both directions.
        for(let j=0;j<22;j++){
          const x=(s+50*Math.min(j,22-j))%period,h=r.groundAt(x,z);
          const start=performance.now();
          r.prepareScenery(x,z,h);
          if(j)ms.push(performance.now()-start);
          let hash=0;
          for(const b of r.boulders)for(const v of [b.s,b.z,b.h]){
            hash=Math.imul(hash^Math.round(1000*v),16777619);
          }
          stops.push([r.boulders.length,hash]);
        }
        ms.sort((a,b)=>a-b);
        return {stops,median:ms[10],p95:ms[19],total:ms.reduce((a,b)=>a+b,0)};
      },[s,z,CIRC]);
      const {stops,median,p95,total}=result;
      for(let i=1;i<=10;i++)assert.deepEqual(stops[i],stops[22-i],'Changed centres on return at '+[s+50*i,z]);
      const count=stops.reduce((n,[k])=>n+k,0);
      assert.ok(count,'No stones on route '+s);
      console.log(file,s,z,count,'observations; median/p95/sum ms',...[median,p95,total].map(x=>x.toFixed(1)));
      routes.push(stops);
    }
    return routes;
  }finally{await page.close();}
}
try{
  if(process.env.UPLOADS==='1'){
    await uploads(process.argv[2]||'Ringworld.html');
    if(process.argv[3])await uploads(process.argv[3]);
  }else{
    const current=await sample(process.argv[2]||'Ringworld.html');
    if(process.argv[3])assert.deepEqual(current,await sample(process.argv[3]),'Changed stone centres between builds');
  }
}finally{await browser.close();}
