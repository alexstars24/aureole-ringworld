import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 320, height: 200 } });
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto('file:///home/claude/ring/dist/index.html?manual');
await p.waitForTimeout(400);
const r = await p.evaluate(`(async()=>{
  const out = {};
  const scenes = {
    space: { air:0, space:1, day:1, speedN:0.2, thrust:0.3, water:0, life:0, bh:0.2, cold:0 },
    bhFacing: { air:0, space:1, day:1, speedN:0.0, thrust:0, water:0, life:0, bh:1, cold:0 },
    dayForest: { air:1, space:0, day:1, speedN:0.15, thrust:0.3, water:0, life:1, bh:0, cold:0 },
    fastLow: { air:1, space:0, day:1, speedN:0.9, thrust:1, water:0, life:0, bh:0, cold:0 },
    nightCoast: { air:1, space:0, day:0, speedN:0.05, thrust:0, water:1, life:0.6, bh:0, cold:0 },
  };
  for (const [name, prm] of Object.entries(scenes)) {
    const dur = 36, sr = 44100;
    const ctx = new OfflineAudioContext(2, sr*dur, sr);
    const A = __dbg.audioBuild(ctx);
    A.master.gain.setValueAtTime(0.85, 0);
    A.nextChord = 0.1; A.nextBell = 2;
    for (let t = 0; t < dur; t += 0.1) __dbg.audioTick(A, t, prm);
    if (name === 'space') __dbg.sfxDiscover(A, 20, true);
    const buf = await ctx.startRendering();
    const L = buf.getChannelData(0), Rr = buf.getChannelData(1);
    const win = [];
    for (let w = 0; w < dur; w += 6) { let s = 0, pk = 0; for (let i = w*sr; i < (w+6)*sr; i++) { const v = (L[i]+Rr[i])/2; s += v*v; pk = Math.max(pk, Math.abs(L[i]), Math.abs(Rr[i])); } win.push((20*Math.log10(Math.sqrt(s/(6*sr))+1e-9)).toFixed(1) + '/' + (20*Math.log10(pk+1e-9)).toFixed(1)); }
    // crude spectral balance: energy below 150 Hz vs above 2 kHz via one-pole filters
    let lp = 0, lo = 0, hi = 0, hp = 0, prev = 0, tot = 0; const a1 = 1 - Math.exp(-2*Math.PI*150/sr), a2 = 1 - Math.exp(-2*Math.PI*2000/sr);
    let lp2 = 0;
    for (let i = 12*sr; i < 30*sr; i++) { const v = L[i]; lp += a1*(v - lp); lo += lp*lp; lp2 += a2*(v - lp2); const h = v - lp2; hi += h*h; tot += v*v; }
    out[name] = { 'rms/peak dB per 6s': win.join('  '), lowFrac: (lo/tot).toFixed(2), highFrac: (hi/tot).toFixed(3), nan: L.some(v => !isFinite(v)) };
  }
  return out;
})()`).catch(e => 'ERR ' + e.message);
console.log(JSON.stringify(r, null, 1));
await b.close();
