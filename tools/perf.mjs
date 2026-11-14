// GPU frame time at the standard views on the real GPU.
// usage: node tools/perf.mjs [w=2560] [h=1600]
import { chromium } from 'playwright-core';
import { VANTAGES } from './vantages.mjs';
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const W = +(args.w || 2560), H = +(args.h || 1600);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 800, height: 500 } });
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto('http://localhost:5173/?manual');
await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 60000 });
console.log('world load', await p.evaluate('__dbg.tLoad.toFixed(0)'), 'ms');
const rows = [];
for (const v of VANTAGES) {
  const r = await p.evaluate(`(async () => { ${v.code}; return await __dbg.measure(40, ${W}, ${H}); })()`);
  rows.push(r.gpuMs); console.log(v.name.padEnd(24), String(r.gpuMs).padStart(6), 'ms gpu ', r.tiles, 'tiles');
}
rows.sort((a, b) => a - b);
console.log(`${W}x${H}: median ${rows[rows.length >> 1]} ms, worst ${rows[rows.length - 1]} ms`);
await b.close();
