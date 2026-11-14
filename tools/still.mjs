// How much the picture changes while the camera stands still: mean absolute difference between
// two screenshots 0.1 s apart (0-255 per channel), per view. Grass in the wind moves legitimately;
// compare builds, not absolute numbers. usage: node tools/still.mjs a.html [b.html ...]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import path from 'node:path';
import { VANTAGES } from './vantages.mjs';
const views = (process.env.VIEWS || 'ground-meadow-eye,village-green-eye,lake-sunset,across-ring-45').split(',');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
for (const f of process.argv.slice(2)) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto(f.startsWith('http') ? f : 'file://' + path.resolve(f)); await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 120000 });
  await p.evaluate(`document.body.classList.add('playing'); document.querySelectorAll('#hud,#keys,#title').forEach(e => e.style.display = 'none')`);
  const out = [];
  for (const name of views) {
    const v = VANTAGES.find(x => x.name === name);
    await p.evaluate(`(async () => { ${v.code}; })()`); await p.waitForTimeout(6000);
    let tot = 0; const N = 4;
    for (let k = 0; k < N; k++) {
      const a = await sharp(await p.screenshot()).raw().toBuffer(); await p.waitForTimeout(100); const c = await sharp(await p.screenshot()).raw().toBuffer();
      let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - c[i]); tot += d / a.length;
      if (process.env.HEAT && k === 0) {   // where it changes: a heat map (brighter = more change)
        const ch = a.length / (1280 * 800), hm = Buffer.alloc(1280 * 800); for (let i = 0; i < hm.length; i++) hm[i] = Math.min(255, (Math.abs(a[i * ch] - c[i * ch]) + Math.abs(a[i * ch + 1] - c[i * ch + 1]) + Math.abs(a[i * ch + 2] - c[i * ch + 2])) * 4);
        await sharp(hm, { raw: { width: 1280, height: 800, channels: 1 } }).png().toFile(`${process.env.HEAT}/${name}-heat.png`);
      }
    }
    out.push(name + ' ' + (tot / N).toFixed(2));
  }
  console.log(path.basename(f).padEnd(10), out.join('   '));
  await p.close();
}
await b.close();
