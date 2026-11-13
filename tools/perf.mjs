// GPU frame times at the standard vantage points, plus the GPU-vs-CPU terrain self-test.
// usage: node tools/perf.mjs [w=2560] [h=1600] [selftest=1]
import { chromium } from 'playwright-core';
import { VANTAGES } from './vantages.mjs';
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const W = +(args.w || 2560), H = +(args.h || 1600);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 800, height: 500 } });
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto('http://localhost:5173/?manual');
await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 60000 });
console.log('world build', await p.evaluate('__dbg.worldMs.toFixed(0)'), 'ms');
if (args.selftest !== '0') console.log('terrain GPU vs CPU', JSON.stringify(await p.evaluate('__dbg.terrainSelfTest(4096)'), null, 0));
const rows = [];
for (const v of VANTAGES) {
  const r = await p.evaluate(`(async () => { ${v.code}; return await __dbg.measure(80, ${W}, ${H}); })()`);
  rows.push(r.gpuMs); console.log(v.name.padEnd(22), String(r.gpuMs).padStart(6), 'ms gpu  scene', r.scene, ' atmo', r.composite, ' bloom', r.bloom, ' tone', r.tone, ' ', r.tiles, 'tiles');
}
rows.sort((a, b) => a - b);
console.log(`${W}x${H}: median ${rows[rows.length >> 1]} ms, worst ${rows[rows.length - 1]} ms`);
await b.close();
