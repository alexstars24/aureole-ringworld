// Compare two builds fairly on a machine that heats up: both pages stay loaded and take turns
// (A, B, A, B, ...) on each view, the waiting one frozen, so throttling hits both alike; reports median frame time.
// usage: node tools/ab.mjs old.html new.html [view1,view2] [rounds=4] [seconds=2.5]
import { chromium } from 'playwright-core';
import path from 'node:path';
import { VANTAGES } from './vantages.mjs';
const [A, B] = process.argv.slice(2, 4).map(f => f.startsWith('http') ? f : 'file://' + path.resolve(f));
const views = (process.argv[4] || 'forest-floor-eye,ground-meadow-eye,village-green-eye').split(',');
const ROUNDS = +(process.argv[5] || 4), SEC = +(process.argv[6] || 2.5);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const pages = [];
for (const url of [A, B]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 832 }, deviceScaleFactor: 2 });
  for (let tries = 0; ; tries++) {   // a second page sometimes misses its first load
    try { await p.goto(url); await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 60000 }); break; }
    catch (e) { if (tries >= 2) throw e; }
  }
  await p.evaluate(`document.body.classList.add('playing'); __dbg.fixScale(0.75)`);
  p.cdp = await p.context().newCDPSession(p);
  pages.push(p);
}
for (const p of pages) await p.cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
for (const name of views) {
  const v = VANTAGES.find(x => x.name === name), ms = [[], []];
  for (const p of pages) { await p.cdp.send('Page.setWebLifecycleState', { state: 'active' }); await p.evaluate(`(async () => { ${v.code}; })()`); await p.cdp.send('Page.setWebLifecycleState', { state: 'frozen' }); }
  for (let r = 0; r < ROUNDS; r++) for (let k = 0; k < 2; k++) {
    const p = pages[k]; await pages[1 - k].cdp.send('Page.setWebLifecycleState', { state: 'frozen' }); await p.cdp.send('Page.setWebLifecycleState', { state: 'active' });
    ms[k].push(await p.evaluate(`(async () => { await new Promise(r => setTimeout(r, 600));
      const f0 = __dbg.frames(), t0 = performance.now(); await new Promise(r => setTimeout(r, ${SEC * 1000}));
      return (performance.now() - t0) / (__dbg.frames() - f0); })()`));
  }
  const a = med(ms[0]), c = med(ms[1]);
  console.log(name.padEnd(20), `A ${a.toFixed(1)} ms (${(1000 / a).toFixed(0)} fps)   B ${c.toFixed(1)} ms (${(1000 / c).toFixed(0)} fps)   ${(c - a >= 0 ? '+' : '') + (c - a).toFixed(1)} ms`);
}
await b.close();
