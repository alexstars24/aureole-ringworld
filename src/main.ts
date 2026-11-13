// Boot, main loop, input and debug hooks.
import { createEngine, type Engine } from './gpu/engine';
import { worldInit, WORLD } from './world/sites';
import { height, terrain, newSample, wrapS } from './world/terrain';
import { DAY_SECONDS, L0 } from './world/const';
import { quat, type V3 } from './math/vec';
import { newFlight, flightUpdate, poseRing, attractPose, skyFor, type Input } from './game/flight';
import { hudUpdate, toast } from './game/hud';
import fontUrl from './claude-serif.woff2?inline';

const $ = (id: string) => document.getElementById(id)!;
const G = {
  flight: newFlight(), input: { keys: {}, mdx: 0, mdy: 0 } as Input,
  skyAngle: 0.6, simTime: 0, timeRate: 1, started: false, fade: 0, fadeTarget: 1, attractT: 0,
  scale: 1, frameMs: 16, cut: null as null | { pose: { pos: V3; q: [number, number, number, number] }; sky?: number },
  manual: /[?&]manual/.test(location.search),
};
let E: Engine;

function loadFont() {
  // the owner's serif for body text; Times New Roman is the fallback
  const ff = new FontFace('Anthropic Serif Web Text', `url(${fontUrl})`);
  ff.load().then(f => document.fonts.add(f)).catch(() => { /* fallback stays */ });
}

function cutTo(pose: { pos: V3; q: [number, number, number, number] }, sky?: number) { G.cut = { pose, sky }; G.fadeTarget = 0; }

function beginGame() {
  if (G.started) return;
  G.started = true;
  document.body.classList.add('playing');
  const t = WORLD.towns[0];
  cutTo(poseRing(wrapS(t.s - 52000), t.z - 9000, 7800, 16, -3), skyFor(t.s, 1.02));
}

function inputInit(cv: HTMLCanvasElement) {
  const k = G.input.keys;
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    k[e.code] = true;
    if (!G.started) { if (e.code === 'Enter' || e.code === 'Space') beginGame(); return; }
    if (e.code === 'KeyT') { G.timeRate = G.timeRate === 1 ? 20 : (G.timeRate === 20 ? 0 : 1); toast(G.timeRate === 0 ? 'Sky held still' : 'Sky turning at ' + G.timeRate + '×'); }
    else if (e.code === 'KeyP') document.body.classList.toggle('nohud');
    else if (e.code === 'KeyH') $('help').classList.toggle('show');
  });
  addEventListener('keyup', (e) => { k[e.code] = false; });
  addEventListener('blur', () => { for (const key in k) k[key] = false; });
  let drag = false;
  cv.addEventListener('mousedown', (e) => {
    if (!G.started) return;
    if (e.button === 2) { k.Zoom = true; return; }
    drag = true;
    if (document.pointerLockElement !== cv) { try { const p = cv.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* drag-look fallback */ } }
  });
  addEventListener('mouseup', (e) => { if (e.button === 2) k.Zoom = false; else drag = false; });
  addEventListener('mousemove', (e) => { if (document.pointerLockElement === cv || drag) { G.input.mdx += e.movementX || 0; G.input.mdy += e.movementY || 0; } });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const f = G.flight; f.speedMult = Math.min(8, Math.max(0.125, f.speedMult * (e.deltaY < 0 ? 1.25 : 0.8))); toast('Throttle ' + (f.speedMult * 100).toFixed(0) + '%'); }, { passive: false });
  $('begin').addEventListener('click', beginGame);
}

function resize() {
  const cv = $('gl') as HTMLCanvasElement, dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(innerWidth * dpr * G.scale), h = Math.round(innerHeight * dpr * G.scale);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  E.resize(w, h);
}

let lastT = 0, perfAcc = 0, perfN = 0, perfClock = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastT) / 1000 || 0.016); lastT = now;
  // adapt resolution to hold a smooth frame rate (GPU time when available)
  perfAcc += dt; perfN++; perfClock += dt;
  if (perfClock > 1.2) {
    const avg = perfAcc / perfN * 1000; G.frameMs = avg; perfAcc = 0; perfN = 0; perfClock = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), lo = 0.5 / dpr;
    const load = E.gpuMs > 0 ? Math.max(E.gpuMs, avg - 4) : avg;
    let s = G.scale;
    if (load > 22) s = Math.max(lo, s * (load > 34 ? 0.75 : 0.9)); else if (load < 12.5) s = Math.min(1, s * 1.08);
    if (Math.abs(s - G.scale) > 0.02) G.scale = s;
  }
  resize();
  tick(dt);
}

function tick(dt: number) {
  G.simTime += dt;
  G.skyAngle += dt * 2 * Math.PI / DAY_SECONDS * (G.started ? G.timeRate : 0.35);
  const k = G.input.keys;
  if ((k.BracketLeft || k.BracketRight) && G.started) G.skyAngle += dt * 0.5 * (k.BracketRight ? 1 : -1);
  G.fade += (G.fadeTarget - G.fade) * (1 - Math.exp(-dt * (G.fadeTarget ? 2.2 : 7)));
  const f = G.flight;
  if (G.cut && G.fade < 0.02) {
    f.cam.pos = G.cut.pose.pos; f.cam.q = G.cut.pose.q; if (G.cut.sky !== undefined) G.skyAngle = G.cut.sky;
    f.vel = [0, 0, 0]; G.cut = null; G.fadeTarget = 1; E.resetExposure();
  }
  if (!G.started) { G.attractT += dt; attractPose(f, G.attractT, G.skyAngle); }
  else if (!G.cut && E.F) flightUpdate(f, G.input, E.F, dt);
  const F = E.render(f.cam, G.skyAngle, G.simTime, dt, G.fade);
  if (G.started) {
    const perf = E.gpuMs > 0 ? `gpu ${E.gpuMs.toFixed(1)} ms · ${E.w}×${E.h}` : `${G.frameMs.toFixed(1)} ms · ${E.w}×${E.h}`;
    hudUpdate(F, dt, f.speed, f.dSurf, G.skyAngle, G.timeRate, perf);
  }
}

function fail(msg: string) {
  document.body.classList.add('fail');
  $('sub').innerHTML = msg;
  $('begin').style.display = 'none';
}

async function boot() {
  loadFont();
  const cv = $('gl') as HTMLCanvasElement;
  if (!navigator.gpu) { fail('This version needs WebGPU, which this browser does not provide. Use a current Chrome, Edge or Safari, or <a href="v1/dist/index.html">play version 1</a>.'); return; }
  let worldMs = 0;
  try { E = await createEngine(cv, (maxTex) => { const t0 = performance.now(); worldInit(maxTex); worldMs = performance.now() - t0; }); }
  catch (e) { fail('WebGPU could not start on this device (' + (e as Error).message + '). <a href="v1/dist/index.html">Play version 1</a> instead.'); return; }
  G.scale = Math.min(1, 1.25 / Math.min(window.devicePixelRatio || 1, 2));
  resize();
  inputInit(cv);
  addEventListener('resize', resize);
  const dbg = {
    E, G, WORLD, height, heightJS: height, terrain, worldMs, ready: false,
    skyFor, cam: G.flight.cam,
    setCamRing(s: number, z: number, h: number, yaw: number, pitch: number) { const p = poseRing(s, z, h, yaw, pitch); G.flight.cam.pos = p.pos; G.flight.cam.q = p.q; G.flight.cam.fov = 60 * Math.PI / 180; },
    setSky(a: number) { G.skyAngle = a; },
    setPos(p: V3, fw: V3, u: V3) { G.flight.cam.pos = p; G.flight.cam.q = quat.look(fw, u); G.flight.cam.fov = 60 * Math.PI / 180; },
    /** render n frames at a fixed step and wait for the GPU; used by tools/shots.mjs */
    async renderShot(n = 12) {
      document.body.classList.add('playing'); G.fade = 1; G.fadeTarget = 1; E.resetExposure();
      for (let i = 0; i < n; i++) E.render(G.flight.cam, G.skyAngle, G.simTime, 0.5, 1);
      await E.device.queue.onSubmittedWorkDone();
      return { tiles: E.tileCount, errors: E.errors.slice(0, 3) };
    },
    /** GPU frame time (timestamp queries) over n frames at a given render size */
    async measure(n = 60, w = E.w, h = E.h) {
      E.resize(w, h); E.gpuMs = 0;
      for (let i = 0; i < n; i++) { E.render(G.flight.cam, G.skyAngle, G.simTime, 0.016, 1); await E.device.queue.onSubmittedWorkDone(); await new Promise(r => setTimeout(r, 0)); }
      const r2 = (x: number) => +x.toFixed(2);
      return { gpuMs: r2(E.gpuMs), scene: r2(E.gpuPass.scene), composite: r2(E.gpuPass.composite), bloom: r2(E.gpuPass.bloom), tone: r2(E.gpuPass.tone), w, h, tiles: E.tileCount };
    },
    /** GPU-vs-CPU terrain comparison at random camera-relative points, at whole-octave cuts so both sides are exact */
    async terrainSelfTest(N = 4096) {
      const out: { cam: number[]; maxErr: number; maxErrPerKm: number; meanErr: number }[] = [];
      let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
      for (const cam of [[0.3, 2000, 40000], [0.71, -35000, 300], [0.05, 60000, 8], [0.52, 0, 2]]) {
        const s0 = cam[0] * 10240000, z0 = cam[1], pc = poseRing(s0, z0, Math.max(0, height(s0, z0)) + cam[2], 0, 0);
        const dps = new Float32Array(N * 2), ocs = new Float32Array(N);
        for (let i = 0; i < N; i++) {
          const r = Math.pow(10, rnd() * 5.3);   // 1 m .. 200 km from the camera
          const a = rnd() * 2 * Math.PI; let dz = r * Math.sin(a);
          if (Math.abs(z0 + dz) > 79000) dz = -dz * 0.5;
          dps[i * 2] = r * Math.cos(a); dps[i * 2 + 1] = dz;
          ocs[i] = Math.max(7, Math.min(19, Math.floor(Math.log2(L0 / (r * 0.0025)))));
        }
        const g = await E.probeTerrain(dps, ocs, { pos: pc.pos, q: pc.q, fov: 1 });
        const o = newSample(); let maxErr = 0, maxErrPerKm = 0, sum = 0;
        for (let i = 0; i < N; i++) {
          // dp is exact in f32 here, so the CPU evaluates the same absolute point
          const h = terrain(wrapS(s0 + dps[i * 2]), z0 + dps[i * 2 + 1], ocs[i] + 1, o).h;
          const err = Math.abs(g[i * 4] - h), dist = Math.hypot(dps[i * 2], dps[i * 2 + 1]);
          maxErr = Math.max(maxErr, err); maxErrPerKm = Math.max(maxErrPerKm, err / Math.max(dist / 1000, 0.001)); sum += err;
        }
        out.push({ cam, maxErr, maxErrPerKm, meanErr: sum / N });
      }
      return out;
    },
  };
  (window as any).__dbg = dbg;
  if (E.errors.length) { fail('The renderer failed to start: ' + E.errors[0].replace(/</g, '&lt;')); dbg.ready = true; return; }
  dbg.ready = true;
  if (!G.manual) requestAnimationFrame(frame);
}
boot();
