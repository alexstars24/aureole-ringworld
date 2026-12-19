// Capture the standard vantage points on the real GPU and build a montage.
// usage: node tools/shots.mjs <label> [outDir] [only=name1,name2] [w=1280] [h=800]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import fs from 'fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { VANTAGES } from './vantages.mjs';
const args = Object.fromEntries(process.argv.slice(4).map(a => a.split('=')));
const which = process.argv[2] || 'v2';
const out = process.argv[3] || `captures/${which}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}`;
const W = +(args.w || 1280), H = +(args.h || 800);
const only = args.only ? args.only.split(',') : null;
const url = new URL(args.build ? pathToFileURL(path.resolve(args.build)) : 'http://localhost:5173/'); url.searchParams.set('manual','');
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
const logs = [];
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 800)); });
p.on('pageerror', e => logs.push('PAGEERROR ' + e.message));
await p.goto(url.href);
await p.waitForFunction(()=>window.__dbg?.ready || document.querySelector('#sub')?.textContent?.startsWith('Unable to start'), null, { timeout: 60000 });
if (!await p.evaluate(()=>window.__dbg?.ready)) {
  console.error(...logs);
  await b.close();
  throw Error('The disk build could not start.');
}
if (!args.ui) await p.addStyleTag({ content: '#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}' });
const files = [];
for (const v of VANTAGES) {
  if (only && !only.includes(v.name)) continue;
  const t0 = Date.now();
  const r = await p.evaluate(`(async () => { ${v.code}; const dd = __dbg;
    if (dd.renderFull) { const x = dd.renderFull(10); return x; }
    return await dd.renderShot(6,${v.seconds??'undefined'}); })()`).catch(e => 'EVAL ERR ' + e.message);
  if (typeof r === 'string' && r.startsWith('EVAL ERR')) throw Error(r);
  if(args.meshes) { // A single staged frame: geometry counts, not a timing benchmark.
    const sample = await p.evaluate(()=>{ let waterTiles=0,waterTris=0,rocks=0,zeroSized=0;
      __dbgRS.scene.traverse(o=>{const g=o.geometry;if(!g?.isInstancedBufferGeometry) return;
        if(g.attributes.tile && o.material.transparent){waterTiles=g.instanceCount;waterTris=waterTiles*g.index.count/3;}
        const a=g.attributes.ri;if(a&&o.layers.test(__dbgRS.camera.layers)) { rocks+=g.instanceCount;for(let i=0;i<g.instanceCount;i++)if(!(a.getW(i)>0))zeroSized++; }
      });return {waterTiles,waterTris,rocks,zeroSized};});
    console.log(v.name,JSON.stringify(sample)); if(args.meshes==='check' && sample.zeroSized)throw Error('Collapsed rock instance');
  }
  const f = `${out}/${v.name}.png`;
  await p.screenshot({ path: f });
  files.push([v.name, f]);
  console.log(v.name.padEnd(22), JSON.stringify(r), (Date.now() - t0) + ' ms');
}
if (logs.length) console.log([...new Set(logs)].slice(0, 12).join('\n'));
await b.close();
if(logs.some(message=>/^(error|PAGEERROR)|GPUValidationError|Invalid CommandBuffer/.test(message)))process.exitCode=1;
// montage: 3 columns of half-size frames with a caption strip
const tw = Math.ceil(W / 2), th = Math.ceil(H / 2), cols = 3, rows = Math.ceil(files.length / cols);
const tiles = await Promise.all(files.map(async ([name, f], i) => {
  const svg = Buffer.from(`<svg width="${tw}" height="24"><rect width="100%" height="100%" fill="#141413"/><text x="8" y="17" font-family="Times New Roman" font-size="15" fill="#F0EEE6">${name}</text></svg>`);
  const img = await sharp(f).resize(tw, th).toBuffer();
  return [{ input: img, left: (i % cols) * tw, top: Math.floor(i / cols) * (th + 24) + 24 }, { input: svg, left: (i % cols) * tw, top: Math.floor(i / cols) * (th + 24) }];
}));
await sharp({ create: { width: tw * cols, height: (th + 24) * rows, channels: 3, background: '#141413' } }).composite(tiles.flat()).jpeg({ quality: 88 }).toFile(`${out}/montage.jpg`);
console.log('wrote', out + '/montage.jpg');
