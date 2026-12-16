// Attribute frame time to scene parts in the real game loop: each part is switched off between
// two measurements with everything on, so a machine that heats up and slows down mid-run
// does not bias the result. usage: node tools/cost.mjs [view1,view2] [seconds=2]   (PARTS=a,b to pick)
import { chromium } from 'playwright-core';
import { VANTAGES } from './vantages.mjs';
const views = (process.argv[2] || 'forest-floor-eye,village-green-eye').split(','), SEC = +(process.argv[3] || 2);
const parts = (process.env.PARTS || 'grass,flowers,reeds,natives,trees,rocks,houses,terrain,water,walls,shadows,post,sky').split(',');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 832 }, deviceScaleFactor: 2 });
await p.goto('http://localhost:5173/');
await p.waitForFunction('window.__dbg && window.__dbg.ready');
await p.evaluate(`document.body.classList.add('playing')`);
await p.evaluate('__dbg.fixScale(0.75)');
const measure = (off) => p.evaluate(`(async () => {
  const RS = __dbgRS, sc = RS.scene, meshes = sc.children.filter(o => o.isMesh);
  const A = (o) => o.geometry.attributes;
  const tag = (o) => !o.geometry.isInstancedBufferGeometry ? (A(o).bmeta ? 'houses' : A(o).abase ? 'anchors' : 'walls') : A(o).ti ? 'trees' : A(o).tile ? (o.material.opacityNode ? 'water' : 'terrain') : (A(o).organ || A(o).fq) ? 'flowers' : A(o).rq ? 'reeds' : (A(o).bi || A(o).wi || A(o).di) ? 'natives' : A(o).ri ? 'rocks' : A(o).pi ? 'people' : 'grass';
  if (!window.__vis) window.__vis = new Map(meshes.map(o => [o, o.visible]));
  for (const o of meshes) o.visible = window.__vis.get(o) && tag(o) !== '${off}';
  const sun = sc.children.find(o => o.isDirectionalLight);
  sun.castShadow = '${off}' !== 'shadows'; RS.noPost = '${off}' === 'post';
  if (!window.__bg) window.__bg = sc.backgroundNode; sc.backgroundNode = '${off}' === 'sky' ? null : window.__bg;
  await new Promise(r => setTimeout(r, 700));
  const f0 = __dbg.frames(), t0 = performance.now();
  await new Promise(r => setTimeout(r, ${SEC * 1000}));
  return (performance.now() - t0) / (__dbg.frames() - f0); })()`);
for (const name of views) {
  const v = VANTAGES.find(x => x.name === name);
  await p.evaluate(`(async () => { window.__vis = null; ${v.code}; })()`);
  await p.waitForTimeout(1500);
  const out = [];
  let full = await measure('none'); const full0 = full;
  for (const off of parts) {
    const ms = await measure(off), next = await measure('none');
    out.push(`${off} ${(((full + next) / 2) - ms).toFixed(1)}`); full = next;
  }
  console.log(name.padEnd(18), `full ${full0.toFixed(1)} ms | saved by removing:`, out.join('  '));
}
await b.close();
