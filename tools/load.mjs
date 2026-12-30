// Geometry audit, not a timing test. Triangles and draws per part averaged
// over the frames of 2.5 s in the real loop (shadow maps refresh on some frames only). usage: node tools/load.mjs build.html [views]
import { chromium } from 'playwright-core';
import path from 'node:path';
import { VANTAGES } from './vantages.mjs';
const url = process.argv[2].startsWith('http') ? process.argv[2] : 'file://' + path.resolve(process.argv[2]);
const views = (process.argv[3] || 'forest-floor-eye,ground-meadow-eye,village-green-eye').split(',');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 832 }, deviceScaleFactor: 2 });
await p.goto(url); await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 120000 });
await p.evaluate(()=>{document.body.classList.add('playing');__dbg.fixScale(.75);});
for (const name of views) {
  const v = VANTAGES.find(x => x.name === name);
  const r = await p.evaluate(`(async () => { ${v.code}; const info = __dbgRS.renderer.info;
    await new Promise(r => setTimeout(r, 1500));
    const A = (o) => o.geometry.attributes;
    const tag = (o) => o.name==='Grass understorey'?'turf':o.name==='Distant crowns'||o.name==='Woodland shade'?'crowns':!o.geometry.isInstancedBufferGeometry ? (A(o).bmeta ? 'houses' : A(o).abase ? 'anchors' : 'other') : A(o).ti ? 'trees' + o.geometry.index.count : A(o).tile ? (o.material.opacityNode ? 'water' : 'terrain') : (A(o).organ || A(o).fq) ? 'flowers' : A(o).rq ? 'reeds' : A(o).bi ? 'bellcaps' : A(o).wi ? 'woolbacks' : A(o).di ? 'driftwings' : A(o).ri ? 'rocks' : A(o).pi ? 'people' : A(o).blade ? 'grass' : 'other';
    // Three reports capacity for indirect meshes. Keep readbacks out of
    // the measured loop; a stationary eye uses the same visibility list.
    const renderer=__dbgRS.renderer, backend=renderer.backend, draw=backend.draw;
    const by={}, indirect=new Map();
    const add=(k,n)=>{by[k]=(by[k]||0)+n;};
    backend.draw=function(...args){
      const {object:o,geometry:g}=args[0],k=tag(o);
      if(g.getIndirect()){
        const command=indirect.get(g)??{k,count:0};
        command.count++;indirect.set(g,command);
      }else{
        const n=g.isInstancedBufferGeometry?g.instanceCount:o.isInstancedMesh?o.count:1;
        add(k,Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)*n/3);
      }
      return draw.apply(this,args);
    };
    info.autoReset = false; info.reset(); const f0 = __dbg.frames();
    await new Promise(r => setTimeout(r, 2500));
    const N = __dbg.frames() - f0, calls=info.render.drawCalls;
    backend.draw=draw;
    for(const [g,{k,count}] of indirect){
      const [indices,instances]=new Uint32Array(await renderer.getArrayBufferAsync(g.getIndirect()));
      add(k,indices*instances*count/3);
    }
    const triangles=Object.values(by).reduce((total,n)=>total+n,0);
    const o = { mtri: (triangles/N/1e6).toFixed(2), calls: (calls/N).toFixed(0), frames: N, parts: Object.fromEntries(Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,+(v/N/1e6).toFixed(3)])) };
    info.autoReset = true; return JSON.stringify(o); })()`);
  console.log(name.padEnd(20), r);
}
await b.close();
