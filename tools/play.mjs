// Play the character for a few seconds on the real GPU and take screenshots: a smoke test
// for movement, animation and the camera. usage: node tools/play.mjs [outDir] [script]
// script: comma list of steps, each key:seconds (keys held together with +), e.g. KeyW:2,KeyW+ShiftLeft:2,Space:0.1
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const out = process.argv[2] || 'captures/play';
const script = (process.argv[3] || 'idle:1.5,KeyW:2,KeyW+ShiftLeft:2,Space:0.15,idle:1.2,KeyD:1.2').split(',');
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
p.on('pageerror', e => logs.push('PAGEERROR ' + e.message));
await p.goto('http://localhost:5173/' + (process.env.Q || ''));
await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 90000 });
if (process.env.SETUP) await p.evaluate(process.env.SETUP);
await p.click('#begin').catch(() => {});
await p.waitForTimeout(1500);
const state = () => p.evaluate(`(() => { const s = __dbg.player().st; return s.mode + ' s=' + s.s.toFixed(1) + ' z=' + s.z.toFixed(1) + ' h=' + s.h.toFixed(1) + ' v=' + s.speed.toFixed(1) + ' stam=' + s.stamina.toFixed(0); })()`);
let k = 0;
for (const step of script) {
  const [keysS, secS] = step.split(':'), keys = keysS === 'idle' ? [] : keysS.split('+'), sec = +secS;
  for (const key of keys) await p.keyboard.down(key);
  await p.waitForTimeout(sec * 1000 * 0.6);
  await p.screenshot({ path: `${out}/${String(k).padStart(2, '0')}-${keysS.replace(/\+/g, '_')}.png` });
  await p.waitForTimeout(sec * 1000 * 0.4);
  for (const key of keys) await p.keyboard.up(key);
  console.log(String(k).padStart(2, '0'), step.padEnd(22), await state());
  k++;
}
console.log(logs.slice(0, 8).join('\n') || 'no console errors');
await b.close();
