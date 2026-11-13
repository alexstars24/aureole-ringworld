import { chromium } from 'playwright-core';
import { VANTAGES } from './vantages.mjs';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 800, height: 500 } });
await p.goto('http://localhost:5173/?manual');
await p.waitForFunction('window.__dbg && window.__dbg.ready');
const W = +(process.argv[2] || 1280), H = +(process.argv[3] || 800);
for (const name of ['town-edge-25m', 'start-coast-7.8km', 'midnight-meridian']) {
  const v = VANTAGES.find(x => x.name === name);
  const out = [];
  for (const sk of [{}, { terrain: true }, { comp: true }, { terrain: true, comp: true }, { post: true }]) {
    const r = await p.evaluate(`(async () => { ${v.code}; __dbg.E.skip = ${JSON.stringify(sk)}; return await __dbg.measure(60, ${W}, ${H}); })()`);
    out.push((Object.keys(sk).join('+') || 'all') + '=' + r.gpuMs);
  }
  console.log(name.padEnd(20), out.join('  '));
}
await b.close();
