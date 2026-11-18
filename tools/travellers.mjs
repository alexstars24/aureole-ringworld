// Matched, deterministic pose samples in the actual game renderer. Poses are driven here;
// use play.mjs separately for controller/input coverage. Supports archived file builds too.
// node tools/travellers.mjs <output directory> [Ringworld.html | http://localhost:5173/]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const [out, target = 'http://localhost:5173/'] = process.argv.slice(2);
if (!out) throw new Error('Supply a scratch output directory');
await fs.mkdir(out, { recursive: true });
const url = new URL(/^https?:/.test(target) ? target : pathToFileURL(path.resolve(target))); url.searchParams.set('manual', '');
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-webgpu'] });
const cases = [ // label, controller mode, speed, vertical speed, elapsed frames, camera angle
  ['standing', 'ground', 0, 0, 60, 0.45], ['back', 'ground', 0, 0, 20, 2.7], ['walk', 'ground', 1.7, 0, 70, 1.0], ['run', 'ground', 4.7, 0, 75, 1.2], ['sprint', 'ground', 6.5, 0, 80, 1.1], ['jump', 'air', 5, 1.5, 16, 1.2], ['fall', 'air', 4, -9, 54, 1.2], ['land', 'ground', 1, 0, 8, 1.2], ['hover', 'fly', 0, 0, 95, 0.8], ['flight', 'fly', 22, 2, 80, 1.25], ['glide', 'glide', 9, -2, 70, 1.25], ['tread', 'swim', 0, 0, 80, 0.6], ['swim', 'swim', 2.4, 0, 80, 1], ['climb', 'climb', 0, 0, 60, 2.2],
];
try {
  for (const variant of ['f', 'm']) {
    const page = await browser.newPage({ viewport: { width: 420, height: 420 } }); const errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    url.searchParams.set('hero', variant); await page.goto(url.href); await page.waitForFunction(() => window.__dbg?.ready, null, { timeout: 90000 });
    await page.addStyleTag({ content: 'body > :not(canvas){visibility:hidden!important}' });
    const tiles = [];
    for (const [label, mode, speed, vh, frames, angle] of cases) {
      const r = await page.evaluate(async ({ mode, speed, vh, frames, angle, label }) => {
        const d = window.__dbg, hero = d.hero(), st = { ...d.player().st, mode, speed, vh, yaw: 0, stagger: 0, landed: 5 };
        // Stage the actor clear of the grass so both shoes and the whole underwater stroke can be seen.
        st.h = d.ground(st.s, st.z) + 4; if (mode === 'climb') st.climbSlope = 3;
        for (let j = 0; j < frames; j++) { st.climbPhase = (j + 1) * 3.2 / 60; if (label === 'land') st.landed = j / 60; hero.update(1 / 60, st, j / 60); }
        const R = 30000 / (2 * Math.PI), th = st.s / R, W = (s, h, z) => [(R - h) * Math.sin(s / R), -(R - h) * Math.cos(s / R), z];
        const y = label === 'glide' || label === 'swim' ? 1.25 : 0.92;
        const pos = W(st.s + Math.cos(angle) * 2.6, st.h + y + 0.06, st.z + Math.sin(angle) * 2.6);
        d.setView(st.s, st.z, 4, 0, 0); d.setSky(d.skyFor(st.s, -0.45)); d.setWorldCam(pos, W(st.s, st.h + y, st.z), [-Math.sin(th), Math.cos(th), 0]);
        await d.renderShot(2); let tris = 0;
        hero.group.traverse(o => { if (o.isMesh) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
        return Math.round(tris);
      }, { mode, speed, vh, frames, angle, label });
      const frame = await page.screenshot(); const i = tiles.length / 2, x = (i % 7) * 180, y = Math.floor(i / 7) * 202;
      tiles.push({ input: await sharp(frame).resize(180, 180).toBuffer(), left: x, top: y }, { input: Buffer.from(`<svg width="180" height="22"><text x="5" y="16" fill="white" font-size="14">${variant} · ${label}</text></svg>`), left: x, top: y + 180 });
      if (label === 'back') console.log(variant, 'visible actor geometry triangles (one pass, excludes shadow repeats)', r);
      if (['standing', 'back', 'run', 'flight', 'swim'].includes(label)) await fs.writeFile(path.join(out, `${variant}-${label}.png`), frame);
    }
    await sharp({ create: { width: 1260, height: 404, channels: 3, background: '#252528' } }).composite(tiles).png().toFile(path.join(out, `${variant}-poses.png`));
    // Optional contact sheets sample a whole stride, take-off and a full nautical stroke.
    if (process.argv.includes('--cycles')) {
      const cells = [];
      for (const [row, [mode, speed, seconds]] of [['ground', 4.7, 0.55], ['fly', 22, 1.1], ['swim', 1.7, 4.12]].entries()) {
        for (let col = 0; col < 6; col++) {
          await page.evaluate(async ({ mode, speed, seconds, col }) => {
            const d = __dbg, h = d.hero(), s = { ...d.player().st, mode, speed, yaw: 0, landed: 2, vh: mode === 'fly' ? 4 : 0 };
            s.h = d.ground(s.s, s.z) + 4; const R = 30000 / (2 * Math.PI), t = s.s / R, W = (ss, hh, zz) => [(R - hh) * Math.sin(ss / R), -(R - hh) * Math.cos(ss / R), zz];
            if (col === 0 && mode === 'fly') for (let i = 0; i < 40; i++)h.update(1 / 60, { ...s, mode: 'ground', speed: 0, vh: 0 }, i / 60);
            const frames = col === 0 ? (mode === 'fly' ? 1 : 100) : Math.round(seconds * 60 / 6);
            for (let i = 0; i < frames; i++)h.update(1 / 60, s, i / 60);
            d.setWorldCam(W(s.s + 1.0, s.h + 1.05, s.z + 2.48), W(s.s, s.h + 0.95, s.z), [-Math.sin(t), Math.cos(t), 0]); await d.renderShot(2);
          }, { mode, speed, seconds, col });
          cells.push({ input: await sharp(await page.screenshot()).resize(160, 160).toBuffer(), left: col * 160, top: row * 160 });
        }
      }
      await sharp({ create: { width: 960, height: 480, channels: 3, background: '#252528' } }).composite(cells).png().toFile(path.join(out, `${variant}-cycles.png`));
    }
    if (errors.length) throw Error(errors.join('\n').slice(0, 2400)); await page.close();
  }
} finally { await browser.close(); }
