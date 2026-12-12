// Real game-loop frame rate per view: the normal requestAnimationFrame loop at the owner's
// display density (2x) and the game's own render scale, counted over a few seconds.
// usage: node tools/fps.mjs [seconds=4]
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { VANTAGES } from './vantages.mjs';
const SEC = +(process.argv[2] || 4);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 832 }, deviceScaleFactor: 2 });
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 60000 });
await p.evaluate(`document.body.classList.add('playing')`);
const ADAPT = process.env.ADAPT === '1';
if (!ADAPT) await p.evaluate('__dbg.fixScale(0.75)');   // fixed scale unless ADAPT=1, so runs are comparable
const out = [];
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const v of VANTAGES) {
  if (ONLY && !ONLY.includes(v.name)) continue;
  await p.evaluate(`(() => { ${v.code}; })()`);
  await p.waitForTimeout(1500);
  const f0 = await p.evaluate('__dbg.frames()'), j0 = await p.evaluate('__dbg.jsMs()'); const t0 = Date.now();
  await p.waitForTimeout(SEC * 1000);
  const f1 = await p.evaluate('__dbg.frames()'), j1 = await p.evaluate('__dbg.jsMs()'); const fps = (f1 - f0) / ((Date.now() - t0) / 1000);
  out.push(fps); console.log(v.name.padEnd(24), fps.toFixed(1).padStart(6), 'fps', (1000 / fps).toFixed(1).padStart(6), 'ms   js', ((j1 - j0) / (f1 - f0)).toFixed(1), 'ms/frame');
}
const canvas = await p.evaluate(`[document.getElementById('gl').width, document.getElementById('gl').height]`);
console.log('canvas', canvas.join('x'), ADAPT ? 'adaptive' : 'fixed 75%', ' median', out.sort((a, b) => a - b)[out.length >> 1].toFixed(1), 'fps');
await b.close();
