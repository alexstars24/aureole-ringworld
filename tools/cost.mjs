// Attribute frame time to scene parts in the real game loop by switching parts off one at a time.
// usage: node tools/cost.mjs [view1,view2] [seconds=3]
import { chromium } from 'playwright-core';
import { VANTAGES } from './vantages.mjs';
const views = (process.argv[2] || 'lake-sunset,harbour-night').split(','), SEC = +(process.argv[3] || 3);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 832 }, deviceScaleFactor: 2 });
await p.goto('http://localhost:5173/');
await p.waitForFunction('window.__dbg && window.__dbg.ready');
await p.evaluate(`document.body.classList.add('playing')`);
await p.evaluate('__dbg.fixScale(0.75)');
const configs = (process.env.PARTS || 'full,grass,flowers,reeds,natives,trees,rocks,terrain,water,walls,shadows,post,sky,full').split(',');
for (const name of views) {
  const v = VANTAGES.find(x => x.name === name), out = [];
  for (const off of configs) {
    const ms = await p.evaluate(`(async () => { ${v.code};
      const RS = __dbgRS, sc = RS.scene, meshes = sc.children.filter(o => o.isMesh);
      const A = (o) => o.geometry.attributes, tag = (o) => !o.geometry.isInstancedBufferGeometry ? 'walls' : A(o).ti ? 'trees' : A(o).tile ? (o.material.opacityNode ? 'water' : 'terrain') : A(o).fq ? 'flowers' : A(o).rq ? 'reeds' : (A(o).bi || A(o).wi || A(o).di) ? 'natives' : A(o).ri ? 'rocks' : 'grass';
      const sun = sc.children.find(o => o.isDirectionalLight);
      for (const o of meshes) o.visible = tag(o) !== '${off}' || (tag(o) === 'grass' && o.visible && '${off}' !== 'grass');
      if ('${off}' === 'grass') for (const o of meshes) if (tag(o) === 'grass') o.visible = false;
      sun.castShadow = '${off}' !== 'shadows'; RS.noPost = '${off}' === 'post';
      if (!window.__bg) window.__bg = sc.backgroundNode; sc.backgroundNode = '${off}' === 'sky' ? null : window.__bg;
      await new Promise(r => setTimeout(r, 1200));
      const f0 = __dbg.frames(), t0 = performance.now();
      await new Promise(r => setTimeout(r, ${SEC * 1000}));
      const ms = (performance.now() - t0) / (__dbg.frames() - f0);
      for (const o of meshes) o.visible = true; sun.castShadow = true; RS.noPost = false; sc.backgroundNode = window.__bg;
      return +ms.toFixed(1); })()`);
    out.push((off === 'full' ? 'full' : '-' + off) + ' ' + ms);
  }
  console.log(name.padEnd(16), out.join('  '));
}
await b.close();
