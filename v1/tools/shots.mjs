// usage: node shots.mjs out.png W H  code1 code2 ...   (renders each, montages 2 columns)
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import sharp from '/opt/npm-tools/node_modules/sharp/dist/index.mjs';
const [out, w, h, ...codes] = process.argv.slice(2);
const W = +w, H = +h;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
const logs = [];
p.on('console', m => { if (m.type() === 'error') logs.push(m.text().slice(0, 1200)); });
p.on('pageerror', e => logs.push('PAGEERROR ' + e.message + (e.stack || '').slice(0, 600)));
await p.goto('file:///home/claude/ring/dist/index.html' + (process.env.Q ?? '?manual'));
await p.waitForTimeout(400);
const errs = await p.evaluate('window.__dbg ? __dbg.ERR.slice(0,3) : ["no __dbg"]');
if (errs.length) { console.log('ERRORS\n' + errs.join('\n') + '\n' + logs.slice(0, 5).join('\n')); await b.close(); process.exit(1); }
const imgs = [];
for (const code of codes) {
  const t0 = Date.now();
  const r = await p.evaluate(`(async()=>{ const __r = await (async()=>{ ${code}; })(); const g=__dbg.E.gl; g.bindFramebuffer(g.FRAMEBUFFER,null); g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4)); return __r; })()`).catch(e => 'EVAL ERR ' + e.message);
  console.log(JSON.stringify(r), (Date.now() - t0) + 'ms');
  imgs.push(await p.screenshot({ timeout: 240000 }));
}
const cols = imgs.length > 1 ? 2 : 1, rows = Math.ceil(imgs.length / cols);
await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: '#000' } })
  .composite(imgs.map((im, i) => ({ input: im, left: (i % cols) * W, top: Math.floor(i / cols) * H }))).png().toFile(out);
if (logs.length) console.log([...new Set(logs)].slice(0, 8).join('\n'));
await b.close();
