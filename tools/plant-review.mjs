// Real disk build. Tilt away above the transition, return to the same
// viewpoint and verify the planted instances, not a count of loaded files.
import sharp from 'sharp';
import {captureFrame} from './capture-frame.mjs';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {VANTAGES} from './vantages.mjs';
const out=process.argv[2];
if(out)await mkdir(out,{recursive:true});
const url=pathToFileURL(process.argv[3]||'Ringworld.html');
url.searchParams.set('manual','');
const errors=[],seen=new Set();
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu']});
try{
  const page=await browser.newPage({viewport:{width:1120,height:700}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/GPUValidationError|Invalid CommandBuffer/.test(m.text()))errors.push(m.text())});
  await page.goto(url.href);
  await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  await page.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
  for(const name of ['wood-hollow','thorn-fork','forest-floor-eye','ground-meadow-eye','wet-meadow','cedar-vale']){
    const setup=VANTAGES.find(v=>v.name===name).code;
    await page.evaluate('(()=>{'+setup+'})()');
    const start=await page.evaluate(()=>({...__dbg.cam}));
    let first;
    for(const step of [0,1,2,3,4,5,6,5,4,3,2,1,0]){
      const stats=await page.evaluate(async ({start,step})=>{
        const d=__dbg,r=step/6;
        Object.assign(d.cam,start,{s:start.s+r*13,z:start.z-r*4,h:start.h+130*r*r,
          yaw:start.yaw+.33*Math.sin(Math.PI*r),pitch:start.pitch*(1-r)-r*1.17});
        await d.renderShot(3,10);
        const counts={},roots=[],tri=[0,0];
        d.RS.scene.traverse(o=>{
          if(!o.visible||!o.geometry?.attributes.ti||!o.name)return;
          const g=o.geometry,a=g.attributes.ti,b=g.attributes.tj,eye=o.layers.test(d.RS.camera.layers);
          const cost=g.instanceCount*g.index.count/3;
          tri[eye?0:1]+=cost;
          if(!eye)return;
          counts[o.name]=(counts[o.name]||0)+g.instanceCount;
          for(let i=0;i<g.instanceCount;i++)roots.push([a.getX(i),a.getY(i),a.getZ(i),a.getW(i),b.getW(i)].join(':'));
        });
        return {counts,tri,roots:roots.sort()};
      },{start,step});
      for(const k of Object.keys(stats.counts))seen.add(k.split('_')[0]);
      assert.equal(stats.roots.length,new Set(stats.roots).size,'Duplicate root in '+name);
      if(!step){
        if(first)assert.deepEqual(stats.roots,first,name+' did not return');
        else{
          first=stats.roots;
          console.log(name,stats.tri.join('/'),JSON.stringify(stats.counts));
        }
      }
      if(out&&[0,3,6].includes(step))
        await page.screenshot({path:out+'/'+name+'-'+step+'.png'});
    }
  }
  // The two open slopes beside the wall are the same pasture.
  // Test low-frequency colour separately from tuft relief in distance.mjs.
  // Recheck these windows if the road, camera or vegetation moves.
  const hill=VANTAGES.find(v=>v.name==='high-pasture');
  await page.evaluate('(()=>{'+hill.code+'d.fixScale(1);})()');
  const frame=await captureFrame(page,6,10);
  if(out)await sharp(frame).png().toFile(out+'/high-pasture.png');
  for(const [left,top,width,height] of [[475,481,123,122],[899,467,120,50]]){
    const tiles=await sharp(frame).extract({left,top,width,height}).resize(10,10,{fit:'fill'}).removeAlpha().raw().toBuffer();
    const green=Array.from({length:100},(_,i)=>tiles[3*i+1]-tiles[3*i]).sort((a,b)=>a-b);
    console.log('Road pasture',left,green[5],green[50],green[94]);
    assert(green[5]>12&&green[94]-green[5]<14,'Check for coloured islands beside the road at '+left);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual([...seen].sort(),['Bower','Briar','Canopy','Hart','Spire','Tuft']);
}finally{await browser.close()}
