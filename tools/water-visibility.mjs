// Check culling against independent, visible wet samples of the baked world, including
// water overhead. No timing measurement; an occluded sample may still count as visible.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { R } from '../src/ring/const.ts';
import { VANTAGES } from './vantages.mjs';
const chrome=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try {
  const p=await chrome.newPage(), url=pathToFileURL(path.resolve(process.argv[2] || 'Ringworld.html'));
  url.searchParams.set('manual',''); await p.goto(url.href); await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  let total=0,distant=0;
  for(const name of ['quay-night','reed-shelf','waterline','sluice-eye','sluice-dusk','drowned-well','river-arches','long-lakes','fen-night','delta-water','arch-from-harbour-dawn','far-side-overhead-noon']) {
    const view=VANTAGES.find(v=>v.name===name);
    await p.evaluate(`(async()=>{${view.code}; await d.renderShot(1);})()`);
    const r=await p.evaluate(R=>{
      // A cached sun pass need not have been uploaded on this frame.
      // Probe all current terrain cuts, independently of the water bounds.
      const terrain=__dbgRS.patches;
      const water=__dbgRS.scene.children.find(o=>o.geometry?.attributes.tile&&o.material.transparent)?.geometry;
      if(!terrain.length||!water)throw new Error('Missing terrain survey or water pass');
      const present=new Set();
      const channels=new Set();
      for(let i=0;i<water.instanceCount;i++){
        const t=water.attributes.tile;
        if(t.getW(i)<0)channels.add(t.getY(i));
        // Negative span selects the lower stratum, not a negative footprint.
        else present.add([t.getX(i),t.getY(i),Math.abs(t.getZ(i))].join('/'));
      }
      let visible=0,far=0,missing=0; const {world,sampleField}=__dbgWorld,{camera}=__dbgRS,vec=camera.position.clone();
      for(const patch of terrain){
        const retained=present.has([patch.s,patch.z,patch.size].join('/'));
        for(let j=0;j<8;j++)for(let k=0;k<8;k++){
          const s=patch.s+(j+.5)*patch.size/8,z=patch.z+(k+.5)*patch.size/8,wl=sampleField(world.water,s,z);
          if(wl-sampleField(world.height,s,z)<.2)continue;
          vec.set((R-wl)*Math.sin(s/R),-(R-wl)*Math.cos(s/R),z); const dist=vec.distanceTo(camera.position); vec.project(camera);
          if(Math.abs(vec.x)>1 || Math.abs(vec.y)>1 || vec.z<0 || vec.z>1)continue;
          visible++; if(dist>6000)far++; if(!retained)missing++;
        }
      }
      return {visible,far,missing,channels:channels.size};
    },R);
    if(name.startsWith('sluice'))assert.equal(r.channels,7);
    console.log(name,r); assert.equal(r.missing,0); total+=r.visible; distant+=r.far;
  }
  assert(total>100 && distant>0,'Expected wet samples both near the camera and across the ring');
} finally {await chrome.close();}
