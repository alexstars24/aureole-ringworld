// Milestone A entry: load the baked world, render the ring, inspect it with a free camera.
// The character replaces the free camera in milestone B.
import * as THREE from 'three/webgpu';
import { CIRC, R, HW, WALL_T, DAY_LENGTH, stripToWorld, sunDir, skyFor } from './ring/const.ts';
import { loadWorld, sampleField, type WorldData } from './ring/data.ts';
import { regionAt } from './ring/regions.ts';
import { createScene, type RingScene } from './render/scene.ts';
import { createSound } from './audio/sound.ts';
import fontUrl from './claude-serif.woff2?inline';

const $ = (id: string) => document.getElementById(id)!;
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrap = (s: number) => ((s % CIRC) + CIRC) % CIRC;

/** CPU mirror of ringShadow in skyWgsl.ts: does world point P see the light? */
function sunVisible(P: number[], L: number[]) {
  let lit = 1;
  const a = L[0] * L[0] + L[1] * L[1], b = P[0] * L[0] + P[1] * L[1], c = P[0] * P[0] + P[1] * P[1] - R * R, disc = b * b - a * c;
  if (a > 1e-9 && disc > 0) { const t1 = (-b + Math.sqrt(disc)) / a; if (t1 > -1) { const pw = Math.max(t1, 0) * 0.012 + 2; lit = Math.min(lit, ss(-pw, pw, Math.abs(P[2] + t1 * L[2]) - (HW + WALL_T))); } }
  return lit;
}

const cam = { s: 900, z: -200, h: 120, yaw: 0, pitch: 0.05, speedMul: 1 };
const keys: Record<string, boolean> = {};
let phi = skyFor(cam.s, -0.6), simTime = 0, timeRate = 1, exposure = 1;
let world: WorldData, RS: RingScene;
const sound = createSound();

// animal voices: woolbacks within 150 m low now and then, driftwings within 700 m call
let voiceT = 0;
function animalVoices(dt: number) {
  voiceT += dt; if (voiceT < 0.25 || !sound.running) return;
  const step = voiceT; voiceT = 0;
  const rs = Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
  const at = (s: number, z: number, h: number) => {
    let ds = s - cam.s; if (ds > CIRC / 2) ds -= CIRC; if (ds < -CIRC / 2) ds += CIRC;
    const dz = z - cam.z, flat = Math.hypot(ds, dz) || 1;
    return { dist: Math.hypot(flat, h - cam.h), pan: (ds * -rz + dz * rs) / flat };
  };
  for (const hd of RS.fauna.herds.values()) for (const b of hd.beasts) {
    const v = at(b.s, b.z, RS.groundAt(b.s, b.z) + 1.2);
    if (v.dist < 150 && Math.random() < step / 35) sound.play({ kind: 'woolback', ...v, pitch: b.size < 0.7 ? 1.5 : 0.85 + 0.3 * ((b.coat * 7) % 1) });
  }
  for (let i = 0; i < RS.fauna.birds.length; i++) {
    const [s, z, h] = RS.fauna.birdAt(i, simTime), v = at(s, z, h);
    if (v.dist < 700 && Math.random() < step / 28) sound.play({ kind: 'driftwing', ...v, pitch: 0.85 + 0.3 * RS.fauna.birds[i][6] });
  }
}

function ground(s: number, z: number) { return Math.max(RS.groundAt(s, z), sampleField(world.water, s, z)); }

let override: { pos: number[]; tgt: number[]; up: number[] } | null = null;
function placeCamera() {
  if (override) { const c = RS.camera; c.position.fromArray(override.pos); c.up.fromArray(override.up); c.lookAt(override.tgt[0], override.tgt[1], override.tgt[2]); c.updateMatrixWorld(); return; }
  const p = stripToWorld(cam.s, cam.h, cam.z), th = cam.s / R;
  const t = new THREE.Vector3(Math.cos(th), Math.sin(th), 0), up = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0), zz = new THREE.Vector3(0, 0, 1);
  const f = t.clone().multiplyScalar(Math.cos(cam.pitch) * Math.cos(cam.yaw)).addScaledVector(zz, Math.cos(cam.pitch) * Math.sin(cam.yaw)).addScaledVector(up, Math.sin(cam.pitch));
  const c = RS.camera;
  c.position.set(p[0], p[1], p[2]); c.up.copy(up);
  c.lookAt(p[0] + f.x, p[1] + f.y, p[2] + f.z);
  c.updateMatrixWorld();
}

function fly(dt: number) {
  const gh = ground(cam.s, cam.z), agl = Math.max(1, cam.h - gh);
  const v = Math.min(900, Math.max(6, agl * 0.6)) * (keys.ShiftLeft || keys.ShiftRight ? 5 : 1) * cam.speedMul;
  const fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), vert = (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0);
  const cp = Math.cos(cam.pitch);
  cam.s += (Math.cos(cam.yaw) * cp * fwd - Math.sin(cam.yaw) * side) * v * dt;
  cam.z += (Math.sin(cam.yaw) * cp * fwd + Math.cos(cam.yaw) * side) * v * dt;
  cam.h += (Math.sin(cam.pitch) * fwd + vert) * v * dt;
  cam.s = wrap(cam.s);
  cam.z = Math.max(-HW + 5, Math.min(HW - 5, cam.z));
  cam.h = Math.max(RS.groundAt(cam.s, cam.z) + 1.2, Math.min(R - 50, cam.h));
}

function hud(dt: number) {
  hudAcc += dt; if (hudAcc < 0.15) return; hudAcc = 0;
  $('place').textContent = regionAt(cam.s).name;
  $('alt').textContent = Math.round(cam.h - ground(cam.s, cam.z)) + ' m';
  const d = ((phi - skyFor(cam.s, 0)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;   // 0 at local noon
  const hour = ((12 + d / (2 * Math.PI) * 24) % 24 + 24) % 24, hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
  $('clock').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + (timeRate !== 1 ? ' · ×' + timeRate : '');
  $('perf').textContent = `${fps.toFixed(0)} fps · ${Math.round(renderScale * 100)}% resolution`;
}
let hudAcc = 0, fps = 60;

function updateExposure(dt: number, instant = false) {
  const L = sunDir(phi), P = stripToWorld(cam.s, cam.h + 2, cam.z), th = cam.s / R;
  const up = [-Math.sin(th), Math.cos(th), 0];
  const lit = sunVisible(P, L) * ss(-0.05, 0.25, up[0] * L[0] + up[1] * L[1] + up[2] * L[2]);
  const target = 1.0 + 1.8 * (1 - lit);
  exposure = instant ? target : exposure + (target - exposure) * (1 - Math.exp(-dt * 1.5));
  RS.renderer.toneMappingExposure = exposure * 1.15;
}

let last = 0;
let frameCount = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  frameCount++;
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
  fps += (1 / dt - fps) * 0.05;
  simTime += dt;
  phi += dt * 2 * Math.PI / DAY_LENGTH * timeRate;
  const tj = performance.now();
  adaptResolution(dt);
  fly(dt);
  render(dt);
  hud(dt); checkGate(); animalVoices(dt);
  jsAcc += performance.now() - tj;
}
let jsAcc = 0;
function render(dt: number) {
  placeCamera();
  RS.update(phi, simTime);
  updateExposure(dt);
  RS.render();
}

// dynamic resolution: the render scale follows the frame rate, so a warm, throttled
// MacBook Air keeps its smoothness and a cool one gets the sharper picture
let renderScale = 0.75, perfT = 0, perfFrames = 0, calm = 0, slow = 0, failedAt = 9, failedT = 0;
// with hysteresis: every change resamples the whole picture, so flipping up and down every few
// seconds read as the image shimmering even when standing still. Lower quickly when slow; raise
// only after 6 calm seconds, and not back to a scale that was too slow within the last minute.
function adaptResolution(dt: number) {
  if ((window as any).__noAdapt) return;
  perfT += dt; perfFrames++; failedT += dt;
  if (perfT < 1.0) return;
  const fpsNow = perfFrames / perfT; perfT = 0; perfFrames = 0;
  if (failedT > 60) failedAt = 9;
  let next = renderScale;
  if (fpsNow < 45) { slow++; calm = 0; } else if (fpsNow >= 57) { calm++; slow = 0; } else { calm = 0; slow = 0; }
  if (slow >= 2 || fpsNow < 30) { failedAt = renderScale; failedT = 0; next = renderScale * (fpsNow < 30 ? 0.85 : 0.92); slow = 0; }
  else if (calm >= 6 && renderScale * 1.06 < failedAt - 0.01) { next = renderScale * 1.06; calm = 0; }
  next = Math.min(0.9, Math.max(0.5, next));
  if (Math.abs(next - renderScale) > 0.01) { renderScale = next; resize(); }
}
function resize() {
  const c = $('gl') as HTMLCanvasElement;
  RS.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * renderScale);
  RS.renderer.setSize(innerWidth, innerHeight, false);
  RS.camera.aspect = innerWidth / innerHeight; RS.camera.updateProjectionMatrix();
  void c;
}

// number keys jump to the standard views (the same ones tools/vantages.mjs captures)
const VIEWS: { name: string; go: () => void }[] = [
  { name: 'The arch from the harbour at dawn', go: () => { setView(1300, -350, 35, 0, 24); phi = skyFor(1300, -1.15); } },
  { name: 'Wending, on the village green', go: () => { setView(6172, 40, 1.7, 22, -3); phi = skyFor(6172, 0.35); } },
  { name: 'The far side overhead at noon', go: () => { setView(5625, 0, 2, 0, 82); phi = skyFor(5625, 0); } },
  { name: 'Under-Bough, the stilt village in the forest', go: () => { setView(8935, 190, 1.7, 30, 2); phi = skyFor(8935, -0.3); } },
  { name: 'The lake district at sunset', go: () => { setView(20000, -100, 25, 0, -3); phi = skyFor(20000, 1.3); } },
  { name: 'A meadow at eye level', go: () => { setView(8810, -480, 1.7, 30, 4); phi = skyFor(8810, 0.3); } },
  { name: 'The snow peak', go: () => { setView(12750, 500, 160, 45, 4); phi = skyFor(12750, -0.4); } },
  { name: 'Reedmoor at night', go: () => { setView(28780, -470, 40, 35, -12); phi = skyFor(28780, 2.6); } },
  { name: 'Erebus through the glass', go: () => { setView(3750, -600, 40, 0, 0); phi = skyFor(3750, -1.3); lookAtSun(); } },
  { name: 'The red canyon', go: () => { setView(16625, -300, 120, 60, -12); phi = skyFor(16625, 0.6); } },
];
function setView(s: number, z: number, agl: number, yawDeg: number, pitchDeg: number) { cam.s = wrap(s); cam.z = z; cam.h = ground(cam.s, z) + agl; cam.yaw = yawDeg * Math.PI / 180; cam.pitch = pitchDeg * Math.PI / 180; }
function lookAtSun() {
  const L = sunDir(phi), th = cam.s / R, t = [Math.cos(th), Math.sin(th), 0], up = [-Math.sin(th), Math.cos(th), 0];
  const lt = L[0] * t[0] + L[1] * t[1], lu = L[0] * up[0] + L[1] * up[1], lz = L[2];
  cam.yaw = Math.atan2(lz, lt); cam.pitch = Math.atan2(lu, Math.hypot(lt, lz));
}
let toastTimer = 0;
function toast(text: string) { const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove('show'), 2200); }


// ---- travel by the Spindle anchors: stand at a gate, press F, pick a pillar ----
const GATE_Z = 80;
let travelOpen = false, nearGate = -1;
function gateOf(i: number) { const a = RS.anchors[i]; return { s: wrap(a.s + GATE_Z * Math.cos(a.heading)), z: a.z + GATE_Z * Math.sin(a.heading), a }; }
function checkGate() {
  nearGate = -1;
  RS.anchors.forEach((_, i) => {
    const g = gateOf(i); let ds = Math.abs(g.s - cam.s); ds = Math.min(ds, CIRC - ds);
    if (Math.hypot(ds, g.z - cam.z) < 110 && Math.abs(cam.h - g.a.h) < 120) nearGate = i;
  });
  $('prompt').classList.toggle('show', nearGate >= 0 && !travelOpen);
}
function openTravel() {
  travelOpen = true;
  $('travel-list').innerHTML = RS.anchors.map((a, i) => `<li class="${i === nearGate ? 'here' : ''}"><i>${i + 1}</i><span>${a.name}</span><span>${i === nearGate ? 'you are here' : a.place}</span></li>`).join('');
  $('travel').classList.add('show'); $('prompt').classList.remove('show');
}
function closeTravel() { travelOpen = false; $('travel').classList.remove('show'); }
function travelTo(i: number) {
  closeTravel();
  const fl = $('flash'); fl.classList.add('on');
  setTimeout(() => {
    // step out of the far gate, down its ramp, facing the land
    const a = RS.anchors[i], f = a.heading, d = GATE_Z + 175;
    cam.s = wrap(a.s + d * Math.cos(f)); cam.z = a.z + d * Math.sin(f); cam.h = ground(cam.s, cam.z) + 1.7;
    cam.yaw = f + Math.PI; cam.pitch = 0.22;   // turned back toward the pillar
    toast(a.name + ' · ' + a.place);
    setTimeout(() => fl.classList.remove('on'), 120);
  }, 380);
}

function input() {
  const cv = $('gl');
  addEventListener('keydown', e => {
    if (travelOpen) {
      const n = /^Digit([1-9])$/.exec(e.code);
      if (n && +n[1] <= RS.anchors.length) { if (+n[1] - 1 !== nearGate) travelTo(+n[1] - 1); else closeTravel(); }
      else if (e.code === 'Escape' || e.code === 'KeyF') closeTravel();
      e.preventDefault(); return;
    }
    if (e.code === 'KeyF' && nearGate >= 0 && document.body.classList.contains('playing')) { openTravel(); return; }
    keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyT') { timeRate = timeRate === 1 ? 30 : (timeRate === 30 ? 0 : 1); toast(timeRate === 0 ? 'Time held' : 'Time ×' + timeRate); }
    if (e.code === 'KeyP') document.body.classList.toggle('nohud');
    const dm = /^Digit(\d)$/.exec(e.code);
    if (dm && document.body.classList.contains('playing')) { const v = VIEWS[(+dm[1] + 9) % 10]; v.go(); toast(dm[1] + ' · ' + v.name); }
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  cv.addEventListener('click', () => { if (document.pointerLockElement !== cv) cv.requestPointerLock(); });
  addEventListener('mousemove', e => {
    if (document.pointerLockElement !== cv) return;
    cam.yaw += e.movementX * 0.0022; cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch - e.movementY * 0.0022));
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); cam.speedMul = Math.min(8, Math.max(0.125, cam.speedMul * (e.deltaY < 0 ? 1.25 : 0.8))); }, { passive: false });
}

async function boot() {
  new FontFace('Anthropic Serif Web Text', `url(${fontUrl})`).load().then(f => document.fonts.add(f)).catch(() => {});
  if (!navigator.gpu) { $('sub').textContent = 'This needs WebGPU: a current Chrome, Edge or Safari.'; return; }
  $('sub').textContent = 'Loading the ring…';
  const t0 = performance.now();
  world = await loadWorld();
  const tLoad = performance.now() - t0;
  RS = await createScene($('gl') as HTMLCanvasElement, world);
  (window as any).__dbgRS = RS; (window as any).__dbgWorld = { world, sampleField, sunDir, getPhi: () => phi };
  resize(); addEventListener('resize', resize);
  input();
  // compile every material's shaders now, behind the title, instead of in the first frames
  // (that froze the page for seconds)
  $('sub').textContent = 'Preparing the light…';
  placeCamera(); RS.update(phi, simTime);
  await RS.renderer.compileAsync(RS.scene, RS.camera).catch(() => {});
  $('sub').textContent = 'A ring thirty kilometres around, turning in the light of the black hole Erebus. This build shows the world itself: fly with the mouse and W A S D.';
  $('begin').style.display = '';
  $('begin').addEventListener('click', () => { sound.start(); document.body.classList.add('playing'); ($('gl') as HTMLCanvasElement).requestPointerLock(); });
  // debug hooks for tools/shots.mjs and tools/perf.mjs
  (window as any).__dbg = {
    ready: true, tLoad, world, RS, cam, frames: () => frameCount, jsMs: () => jsAcc, scale: () => renderScale, fixScale(v: number) { renderScale = v; resize(); (window as any).__noAdapt = true; },
    /** s along the ring, z across, height above ground, yaw/pitch in degrees */
    setView(s: number, z: number, agl: number, yawDeg: number, pitchDeg: number) { cam.s = wrap(s); cam.z = z; cam.h = ground(cam.s, z) + agl; cam.yaw = yawDeg * Math.PI / 180; cam.pitch = pitchDeg * Math.PI / 180; },
    setSky(p: number) { phi = p; override = null; }, skyFor, ground,
    /** absolute height above sea level (after setView) */
    setHeight(h: number) { cam.h = h; },
    /** turn the free camera toward Erebus */
    lookAtSun() {
      const L = sunDir(phi), th = cam.s / R, t = [Math.cos(th), Math.sin(th), 0], up = [-Math.sin(th), Math.cos(th), 0];
      const lt = L[0] * t[0] + L[1] * t[1], lu = L[0] * up[0] + L[1] * up[1], lz = L[2];
      cam.yaw = Math.atan2(lz, lt); cam.pitch = Math.atan2(lu, Math.hypot(lt, lz));
    },
    /** a camera outside the strip frame (world coordinates) */
    setWorldCam(pos: number[], tgt: number[], up: number[]) { override = { pos, tgt, up }; },
    async renderShot(n = 6) {
      document.body.classList.add('playing');
      for (let i = 0; i < n; i++) { placeCamera(); RS.update(phi, simTime); updateExposure(0.016, true); RS.render(); }
      await (RS.renderer.backend as any).device.queue.onSubmittedWorkDone();
      return { tiles: RS.tiles, trees: RS.trees() };
    },
  };
  if (!/[?&]manual/.test(location.search)) requestAnimationFrame(frame);
}
boot();
