// Capture the standard vantage points on the real GPU and build a montage.
// usage: node tools/shots.mjs <v1|v2> [outDir] [only=name1,name2] [w=1280] [h=800]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import fs from 'fs';
import { VANTAGES } from './vantages.mjs';
const args = Object.fromEntries(process.argv.slice(4).map(a => a.split('=')));
const which = process.argv[2] || 'v2';
const out = process.argv[3] || `captures/${which}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}`;
const W = +(args.w || 1280), H = +(args.h || 800);
const only = args.only ? args.only.split(',') : null;
const url = which === 'v1' ? 'http://localhost:5173/v1/dist/index.html?manual' : 'http://localhost:5173/?manual';
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
const logs = [];
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 800)); });
p.on('pageerror', e => logs.push('PAGEERROR ' + e.message));
await p.goto(url);
await p.waitForFunction('window.__dbg && (window.__dbg.ready === undefined || window.__dbg.ready)', null, { timeout: 60000 });
if (!args.ui) await p.addStyleTag({ content: '#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}' });
const files = [];
for (const v of VANTAGES) {
  if (only && !only.includes(v.name)) continue;
  const t0 = Date.now();
  const r = await p.evaluate(`(async () => { ${v.code}; const dd = __dbg;
    if (dd.renderFull) { const x = dd.renderFull(10); return x; }
    return await dd.renderShot(); })()`).catch(e => 'EVAL ERR ' + e.message);
  const f = `${out}/${v.name}.png`;
  await p.screenshot({ path: f });
  files.push([v.name, f]);
  console.log(v.name.padEnd(22), JSON.stringify(r), (Date.now() - t0) + ' ms');
}
if (logs.length) console.log([...new Set(logs)].slice(0, 12).join('\n'));
await b.close();
// montage: 3 columns of half-size frames with a caption strip
const tw = W / 2, th = H / 2, cols = 3, rows = Math.ceil(files.length / cols);
const tiles = await Promise.all(files.map(async ([name, f], i) => {
  const svg = Buffer.from(`<svg width="${tw}" height="24"><rect width="100%" height="100%" fill="#141413"/><text x="8" y="17" font-family="Times New Roman" font-size="15" fill="#F0EEE6">${name}</text></svg>`);
  const img = await sharp(f).resize(tw, th).toBuffer();
  return [{ input: img, left: (i % cols) * tw, top: Math.floor(i / cols) * (th + 24) + 24 }, { input: svg, left: (i % cols) * tw, top: Math.floor(i / cols) * (th + 24) }];
}));
await sharp({ create: { width: tw * cols, height: (th + 24) * rows, channels: 3, background: '#141413' } }).composite(tiles.flat()).jpeg({ quality: 88 }).toFile(`${out}/montage.jpg`);
console.log('wrote', out + '/montage.jpg');
