// Drive the live controller over the baked ground. Measure the skinned sole rather than
// the fitting markers (or the shader's boot shell). node tools/footing.mjs build.html
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

function measure() {
  const { RS } = __dbg, hero = __dbg.hero(), player = __dbg.player(), st = player.st, ground = RS.groundAt;
  const group = hero.group, v = group.position.clone(); let body;
  group.traverse(o => {
    if (body || !o.isSkinnedMesh || !o.name) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (v.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix).y < .035) { body = o; break; }
    }
  });
  if (!body) throw Error('No skinned body with shoe vertices');
  const pos = body.geometry.attributes.position, vertices = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(body.bindMatrix);
    if (v.y < .035) vertices.push([i, +(v.x > 0)]);
  }
  if (vertices.length < 8) throw Error('No sole samples');
  const baseInput = { moveX: 0, sprint: false, jump: false, jumpPressed: false, down: false, toggleFly: false };
  const R = 30000 / (2*Math.PI), results = [];
  // Find the same *kind* of dry land after a rebake, without hard-coding a flat test floor.
  function drySite(lo, hi) {
    for (let s = 3050; s < 3250; s += 3) for (let z = 340; z < 530; z += 3) {
      const gs = (ground(s+.8, z) - ground(s-.8, z)) / 1.6, gz = (ground(s, z+.8) - ground(s, z-.8)) / 1.6;
      const slope = Math.hypot(gs, gz), h = ground(s, z);
      if (slope >= lo && slope <= hi && h > __dbgWorld.sampleField(__dbgWorld.world.water, s, z) + 1) return { s, z, h, uphill: Math.atan2(gz, gs) };
    }
    throw Error(`No dry site for slope interval ${lo}–${hi}`);
  }
  for (const [label, lo, hi, gait, angle] of [
    ['flat stand', 0, .04, 'idle', 0], ['cross stand', .43, .55, 'idle', Math.PI/2],
    ['up walk', .43, .55, 'walk', 0], ['down run', .43, .55, 'run', Math.PI],
  ]) {
    const { s, z, h, uphill } = drySite(lo, hi), yaw = uphill + angle;
    Object.assign(st, { s, z, h, mode: 'ground', yaw, vs: 0, vz: 0, vh: 0, stagger: 0, free: false });
    const lows = [], highs = [];
    for (let frame = 0; frame < 150; frame++) {
      player.update(1/60, { ...baseInput, camYaw: yaw, moveY: +(frame >= 60 && gait !== 'idle'), walk: gait === 'walk' });
      hero.update(1/60, st, frame/60); if (frame < 60) continue;
      if (st.mode !== 'ground') throw Error(`Unexpected mode: ${st.mode}`);
      group.updateMatrixWorld(true); const soles = [Infinity, Infinity];
      for (const [i, side] of vertices) {
        body.getVertexPosition(i, v); v.applyMatrix4(body.matrixWorld);
        const s = Math.atan2(v.x, -v.y)*R, h = R - Math.hypot(v.x, v.y);
        soles[side] = Math.min(soles[side], h - ground(s, v.z));
      }
      lows.push(Math.min(...soles)); highs.push(Math.max(...soles));
    }
    const cm = (values, p) => +(100*values.sort((a, b) => a-b)[Math.floor((values.length-1)*p)]).toFixed(1);
    results.push({ label, s, z, lowerP10cm: cm(lows, .1), lowerMedianCm: cm(lows, .5), higherMedianCm: cm(highs, .5) });
  }
  return results;
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-webgpu'] });
try {
  for (const variant of ['f', 'm']) {
    const page = await browser.newPage(), url = pathToFileURL(path.resolve(process.argv[2] || 'Ringworld.html'));
    url.searchParams.set('manual', ''); url.searchParams.set('hero', variant);
    await page.goto(url.href); await page.waitForFunction(() => window.__dbg?.ready, null, { timeout: 60000 });
    console.log(variant, await page.evaluate(measure)); await page.close();
  }
} finally { await browser.close(); }
