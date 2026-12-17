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
  for(const name of ['waterline','sluice-eye','sluice-dusk','drowned-well','river-arches','long-lakes','arch-from-harbour-dawn','far-side-overhead-noon']) {
    const view=VANTAGES.find(v=>v.name===name);
    await p.evaluate(`(async()=>{${view.code}; await d.renderShot(1);})()`);
    const r=await p.evaluate(R=>{
      let terrain,water;
      // The eye and the local shadow map each use a *subset*. Inspect
      // all selected terrain tiles, not whichever subset was attached last.
      __dbgRS.scene.traverse(o=>{
        if(!o.geometry?.isInstancedBufferGeometry||!o.geometry.attributes.tile)return;
        if(o.material.transparent)water=o.geometry;
        else if(o.geometry.instanceCount===__dbgRS.tiles)terrain=o.geometry;
      });
      if(!terrain||!terrain.instanceCount||!water)throw new Error('Missing full terrain or water pass');
      const present=new Set(), keys=g=>g.attributes.tile;
      const key=(a,i)=>[a.getX(i),a.getY(i),a.getZ(i)].join('/');
      const channels=new Set();
      for(let i=0;i<water.instanceCount;i++){
        const t=keys(water);
        if(t.getW(i)<0)channels.add(t.getY(i));
        else present.add(key(t,i));
      }
      let visible=0,far=0,missing=0; const {world,sampleField}=__dbgWorld,{camera}=__dbgRS,vec=camera.position.clone(), a=keys(terrain);
      for(let i=0;i<terrain.instanceCount;i++){
        const retained=present.has(key(a,i));
        for(let j=0;j<8;j++)for(let k=0;k<8;k++){
          const s=a.getX(i)+(j+.5)*a.getZ(i)/8,z=a.getY(i)+(k+.5)*a.getZ(i)/8,wl=sampleField(world.water,s,z);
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
