// Entry: load the baked world, render the ring, play the outsider (src/game/player.ts,
// src/render/hero.ts) with a third-person camera. Space twice is survey flight, for looking
// over the map (src/game/player.ts); the capture tools drive a separate free camera through __dbg.
import * as THREE from 'three/webgpu';
import { CIRC, R, HW, WALL_T, DAY_LENGTH, DX, NX, NZ, stripToWorld, sunDir, skyFor } from './ring/const.ts';
import { loadWorld, sampleField, type WorldData } from './ring/data.ts';
import { CEILING, nearRoom, roomLocal, roomFloor, roomRoof, pushRoom, hitBox } from './ring/rooms.ts';
import { localToStrip, type House } from './ring/villages.ts';
import { atlasLabel } from './ring/atlas.ts';
import { regionAt } from './ring/regions.ts';
import { createScene, type RingScene } from './render/scene.ts';
import { createSound } from './audio/sound.ts';
import { createPlayer, P as PLAYER, type Input } from './game/player.ts';
import { standOn, keepOnDeck } from './ring/places.ts';
import { createHero } from './render/hero.ts';
import { NEAR_CASTER } from './render/shadows.ts';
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
let rooms: House[] = [];
let world: WorldData, RS: RingScene;
let player: ReturnType<typeof createPlayer>, hero: Awaited<ReturnType<typeof createHero>>;
const heroes: Awaited<ReturnType<typeof createHero>>[] = [];
let freeCam = /[?&]manual/.test(location.search);
// third-person camera: orbit angles around the character, distance (wheel)
const orbit = { yaw: 0, pitch: -0.18, dist: 5.2 };
let jumpTap = false, flyTap = false, downTap = false;   // Preserve discrete actions even when press/release both fall between frames.
/** where "you" are: the character, or the free camera */
const focus = () => freeCam || !player ? { s: cam.s, z: cam.z, h: cam.h } : player.st;
const sound = createSound();

// animal voices: woolbacks within 150 m low now and then, driftwings within 700 m call
let voiceT = 0;
function animalVoices(dt: number) {
  voiceT += dt; if (voiceT < 0.25 || !sound.running) return;
  const step = voiceT; voiceT = 0;
  const water = sampleField(world.water,cam.s,cam.z);
  sound.listenerDepth(water > RS.groundAt(cam.s,cam.z)+.05 ? water-cam.h : 0);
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
/** the third-person camera, in world space (set by stepPlayer) */
let follow: { pos: number[]; tgt: number[]; up: number[] } | null = null;
function placeCamera() {
  const o = override ?? (freeCam ? null : follow);
  if (o) { const c = RS.camera; c.position.fromArray(o.pos); c.up.fromArray(o.up); c.lookAt(o.tgt[0], o.tgt[1], o.tgt[2]); c.updateMatrixWorld(); return; }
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

// ---- what the outsider stands on and bumps into ----
const wrapD = (a: number) => { let d = ((a % CIRC) + CIRC) % CIRC; if (d > CIRC / 2) d -= CIRC; return d; };
/** the ground, plus the Pillars' plinths (8 m, an upper tier at 16 m) and the ramps down from their gates */
function solidGround(s: number, z: number, h?: number) {
  let g = RS.groundAt(s, z);
  for (const q of rooms) if (nearRoom(q,s,z)) {
    const [x,d] = roomLocal(q,s,z); g = Math.max(g, roomFloor(q,x,d,h), roomRoof(q,x,d,h ?? -Infinity));
  }
  if (h !== undefined) g = Math.max(g, standOn(RS.places, s, z, h));
  for (const a of RS.anchors) {
    const ds = wrapD(s - a.s), dz = z - a.z; if (Math.abs(ds) > 260 || Math.abs(dz) > 260) continue;
    const sf = Math.sin(a.heading), cf = Math.cos(a.heading), X = ds * sf - dz * cf, Zl = ds * cf + dz * sf, r = Math.hypot(X, Zl);
    if (r < 110) g = Math.max(g, a.h + 8);
    if (r < 86) g = Math.max(g, a.h + 16);
    if (Math.abs(X) < 14 && Zl > 84 && Zl < 234) g = Math.max(g, a.h + 16 - (Zl - 84) / 150 * 58);
  }
  return g;
}
/** out of the solid parts of the places between the towns (huts, steles, outpost posts) */
function pushOut(list: { s: number; z: number; heading: number; w: number; d: number; floor: number }[], s: number, z: number, r: number, h: number): [number, number] {
  for (const q of list) {
    const ds = wrapD(s - q.s), dz = z - q.z; if (Math.abs(ds) > 8 || Math.abs(dz) > 8 || h > q.floor) continue;
    const f = q.heading, sf = Math.sin(f), cf = Math.cos(f);
    const X = ds * sf - dz * cf, Z = ds * cf + dz * sf, hw = q.w / 2 + r, hd = q.d / 2 + r;
    if (Math.abs(X) >= hw || Math.abs(Z) >= hd) continue;
    let nX = X, nZ = Z;
    if (hw - Math.abs(X) < hd - Math.abs(Z)) nX = Math.sign(X || 1) * hw; else nZ = Math.sign(Z || 1) * hd;
    s = q.s + nX * sf + nZ * cf; z = q.z - nX * cf + nZ * sf;
  }
  return [s, z];
}
/** houses are solid: push out of each footprint (a rectangle in the house's own frame) */
function collideHouses(s: number, z: number, r: number, h: number, bodyHeight = 1.8): [number, number] {
  [s, z] = pushOut(RS.solids, s, z, r, h);
  [s, z] = keepOnDeck(RS.places, s, z, h, r);
  for (const v of RS.villages) {
    const dv = wrapD(s - v.site.s); if (Math.abs(dv) > v.half + 20 || Math.abs(z - v.site.z) > v.half + 20) continue;
    for (const q of v.houses) {
      const ds = wrapD(s - q.s), dz = z - q.z; if (Math.abs(ds) > 14 || Math.abs(dz) > 14) continue;
      if (q.room) {
        const [x,d] = roomLocal(q,s,z), [nx,nd] = pushRoom(q,x,d,r,h-q.floor,bodyHeight);
        if (nx!==x || nd!==d) [s,z] = localToStrip(q.s,q.z,q.heading,nx,nd);
        continue;
      }
      if (h > q.floor + 6) continue;   // above the roofs
      const f = q.heading, sf = Math.sin(f), cf = Math.cos(f);
      const X = ds * sf - dz * cf, Z = ds * cf + dz * sf, hw = q.w / 2 + r, hd = q.d / 2 + r;
      if (Math.abs(X) >= hw || Math.abs(Z) >= hd) continue;
      // out through the nearest side
      let nX = X, nZ = Z;
      if (hw - Math.abs(X) < hd - Math.abs(Z)) nX = Math.sign(X || 1) * hw; else nZ = Math.sign(Z || 1) * hd;
      s = q.s + nX * sf + nZ * cf; z = q.z - nX * cf + nZ * sf;
    }
  }
  return [s, z];
}

function stepPlayer(dt: number) {
  const playing = document.body.classList.contains('playing') && !travelOpen;
  const k = (c: string) => playing && !!keys[c];
  const inp: Input = {
    moveX: (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0), moveY: (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0),
    camYaw: orbit.yaw, sprint: k('ShiftLeft') || k('ShiftRight'), walk: k('AltLeft') || k('AltRight'),
    jump: k('Space'), jumpPressed: playing && jumpTap, down: k('KeyC') || k('ControlLeft'),
    toggleFly: playing && flyTap, downPressed: playing && downTap,
  };
  jumpTap = flyTap = downTap = false;
  const oldH = player.st.h;
  player.update(dt, inp);
  // A jump or thrust from the room meets the underside; a flyer above the roof is unaffected.
  for (const q of rooms) if (nearRoom(q,player.st.s,player.st.z) && oldH < q.floor+CEILING-1) {
    const [x,z] = roomLocal(q,player.st.s,player.st.z);
    if (Math.abs(x) < q.w/2 && Math.abs(z) < q.d/2 && player.st.h > q.floor+CEILING-1.9) {
      player.st.h = q.floor+CEILING-1.9; player.st.vh = Math.min(0,player.st.vh);
    }
  }
  const st = player.st;
  hero.update(dt, st, simTime);
  // The camera orbits a point at the shoulders, pulled in when the ground is in the way. The boom is
  // laid out in the world's own space, in the character's frame (along the ring, toward the axis,
  // across), not in strip coordinates: high up, a metre of s is far shorter than a metre, and near
  // the axis the frame turns within the boom's length, so a boom in the strip drifted off the body.
  const tH = st.mode === 'swim' ? st.h + 1.2 : st.h + 1.55;
  const th = st.s / R, cp = Math.cos(orbit.pitch), sp = Math.sin(orbit.pitch), ca = Math.cos(orbit.yaw), sa = Math.sin(orbit.yaw);
  const U = [-Math.sin(th), Math.cos(th), 0];
  const F = [Math.cos(th) * cp * ca + U[0] * sp, Math.sin(th) * cp * ca + U[1] * sp, cp * sa];
  const P = stripToWorld(st.s, tH, st.z);
  if (st.mode === 'climb') { // follow the body on the exposed face of the cliff
    const m = hero.group.matrix.elements;
    for (let i = 0; i < 3; i++) P[i] = m[12+i] + U[i]*1.45;
  }
  const at = (d: number) => { const x = P[0] - F[0] * d, y = P[1] - F[1] * d, z = P[2] - F[2] * d; return { w: [x, y, z], s: wrap(Math.atan2(x, -y) * R), h: R - Math.hypot(x, y), z }; };
  let d = orbit.dist * (st.mode === 'fly' ? 1.5 : st.mode === 'glide' ? 1.3 : 1), c = at(d);
  // Clip the entire boom against the room, even if its endpoint is outside on the far side.
  for (const q of rooms) if (nearRoom(q,st.s,st.z,d+8)) {
    const [x,z] = roomLocal(q,st.s,st.z), [ex,ez] = roomLocal(q,c.s,c.z);
    const a = [x,tH-q.floor,z], b = [ex,c.h-q.floor,ez]; let t = 1;
    for (const boxes of [q.room!.walls,q.room!.furniture]) for (const box of boxes) t = Math.min(t,hitBox(box,a,b,0.15));
    t = Math.min(t,hitBox([-q.w/2,q.w/2,CEILING-0.1,CEILING+0.1,-q.d/2,q.d/2],a,b,0.15),
      hitBox([-q.w/2,q.w/2,-0.35,0,-q.d/2,q.d/2],a,b,0.15));
    if (t<1) { d = Math.max(0.08,d*t-0.04); c = at(d); }
  }
  // Water is an optical surface, not a wall against the swimmer's camera.
  const cameraFloor = st.mode === 'swim' ? RS.groundAt : ground;
  const inside = (a: number, b: number, h: number) => { const q = collideHouses(a, b, 0.12, h, 0.12); return q[0] !== a || q[1] !== b; };
  for (let i = 0; i < 8; i++) {   // shorten the boom until the camera is above the ground and outside houses
    if (c.h >= cameraFloor(c.s, c.z) + 0.35 && !inside(c.s, c.z, c.h)) break;
    d *= 0.75; c = at(d);
  }
  const gc = cameraFloor(c.s, c.z) + 0.35;
  if (c.h < gc) { c.h = gc; c.w = stripToWorld(c.s, gc, c.z); }
  follow = { pos: c.w, tgt: P, up: U };
  cam.s = c.s; cam.z = c.z; cam.h = c.h; cam.yaw = orbit.yaw; cam.pitch = orbit.pitch;
  staminaUI(st.stamina / PLAYER.stamina * 100, st.exhausted);
}
let stamShown = 0;
function staminaUI(v: number, out: boolean) {
  const el = $('stamina'), arc = el.querySelector('circle.v') as SVGCircleElement;
  const show = v < 99.5 ? 1 : 0; stamShown += (show - stamShown) * 0.1;
  el.style.opacity = String(stamShown);
  arc.style.strokeDashoffset = String(100 - v);
  el.classList.toggle('out', out);
}

function hud(dt: number) {
  hudAcc += dt; if (hudAcc < 0.15) return; hudAcc = 0;
  const f = focus(); let place = '';
  for (const q of rooms) if (nearRoom(q,f.s,f.z) && f.h >= q.floor-0.3 && f.h < q.floor+CEILING) {
    const [x,z] = roomLocal(q,f.s,f.z);
    if (Math.abs(x)<q.w/2 && Math.abs(z)<q.d/2) { place = q.room!.name; break; }
  }
  $('place').textContent = place || (f.h-ground(f.s,f.z)<180 && atlasLabel(f.s,f.z)) || regionAt(f.s).name;
  const swimming = !freeCam && player?.st.mode === 'swim';
  $('heightLabel').textContent = swimming ? 'water depth' : 'above ground';
  const metres = swimming ? sampleField(world.water, f.s, f.z) - RS.groundAt(f.s, f.z) : f.h - ground(f.s, f.z);
  $('alt').textContent = Math.round(Math.max(0, metres)) + ' m';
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
  if (freeCam) fly(dt); else stepPlayer(dt);
  render(dt);
  hud(dt); checkGate(); explore(); animalVoices(dt);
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

// number keys: ten places to look at, each reached in survey flight (C lands, and walking goes on
// from there). Aimed at what the world data holds (the towns, the Span, the highest peak), so they
// follow the terrain when it is baked again.
function surveyAt(s: number, z: number, h: number, yaw: number, pitch: number) {
  freeCam = false; override = null;
  const st = player.st;
  st.s = wrap(s); st.z = z; st.h = h; st.vs = st.vz = st.vh = 0; st.yaw = yaw;
  if (!st.free) player.survey();
  st.mode = 'fly';
  orbit.yaw = yaw; orbit.pitch = Math.max(-1.2, Math.min(1.1, pitch));
}
/** look at a target from about `dist` metres off and `rise` above it, from the preferred bearing or
 *  the nearest one with a clear view (no ground in the line of sight) */
function aim(tS: number, tZ: number, tH: number, bearingDeg: number, dist: number, rise: number) {
  let best: number[] | null = null;
  for (const off of [0, 45, -45, 90, -90, 135, -135, 180]) {
    const b = (bearingDeg + off) * Math.PI / 180;
    const s = wrap(tS + Math.cos(b) * dist), z = Math.max(-HW + 40, Math.min(HW - 40, tZ + Math.sin(b) * dist));
    const h = Math.max(tH + rise, ground(s, z) + 15);
    let clear = h - (tH + rise) < 30;
    for (let i = 1; i < 10 && clear; i++) { const f = i / 10; if (ground(wrap(s + wrapD(tS - s) * f), z + (tZ - z) * f) > h + (tH - h) * f - 4) clear = false; }
    if (!best) best = [s, z, h];
    if (clear) { best = [s, z, h]; break; }
  }
  const [s, z, h] = best!, ds = wrapD(tS - s), dz = tZ - z;
  surveyAt(s, z, h, Math.atan2(dz, ds), Math.atan2(tH - h, Math.hypot(ds, dz)) - 0.06);
}
let peak: number[] | null = null;
/** the highest ground of the Highlands (s 11250..15000) */
function highest() {
  if (peak) return peak;
  let m = -1e9, at = 0;
  for (let x = Math.floor(11250 / DX); x < 15000 / DX; x++) for (let y = 20; y < NZ - 20; y++) { const v = world.height[y * NX + x]; if (v > m) { m = v; at = y * NX + x; } }
  return (peak = [(at % NX + 0.5) * DX, (Math.floor(at / NX) + 0.5) * DX - HW, m]);
}
const town = (name: string) => RS.villages.find(v => v.site.name === name)!.site;
const toTown = (name: string, bearing: number, sky: number) => () => { const t = town(name); aim(t.s, t.z, t.h + 8, bearing, t.r * 2.4, 70); phi = skyFor(t.s, sky); };
const VIEWS: { name: string; go: () => void }[] = [
  { name: 'Saltgate and the harbour, early morning', go: toTown('Saltgate', -150, -0.9) },
  { name: 'Wending on the river', go: toTown('Wending', -120, 0.35) },
  { name: 'Under-Bough in the old forest', go: toTown('Under-Bough', -150, -0.3) },
  { name: 'The highest peak of the Highlands', go: () => { const [s, z, h] = highest(); aim(s, z, h - 40, 200, 900, -20); phi = skyFor(s, -0.4); } },
  { name: 'Red Canyon from the air', go: () => { surveyAt(15700, -900, ground(15700, -900) + 400, 40 * Math.PI / 180, -24 * Math.PI / 180); phi = skyFor(15700, 0.7); } },
  { name: 'The Span between the mesas', go: () => {
    const b = RS.places.find(p => p.kind === 'bridge'); if (!b) return;
    const L = b.len ?? 0, ms = b.s + Math.cos(b.heading) * L / 2, mz = b.z + Math.sin(b.heading) * L / 2, mh = (b.h + (b.h2 ?? b.h)) / 2;
    aim(ms, mz, mh, b.heading * 180 / Math.PI + 65, L * 0.8, 18); phi = skyFor(ms, 0.9);
  } },
  { name: 'Mirrormere at sunset', go: toTown('Mirrormere', 160, 1.3) },
  { name: 'Hollowmark in the Machine Quarter', go: toTown('Hollowmark', -150, 0.4) },
  { name: 'Reedmoor at night', go: toTown('Reedmoor', -145, 2.6) },
  { name: 'Erebus through the glass', go: () => {
    phi = skyFor(3750, -1.3);
    const L = sunDir(phi), th = 3750 / R, t = [Math.cos(th), Math.sin(th), 0], up = [-Math.sin(th), Math.cos(th), 0];
    const lt = L[0] * t[0] + L[1] * t[1], lu = L[0] * up[0] + L[1] * up[1], lz = L[2];
    surveyAt(3750, -600, ground(3750, -600) + 40, Math.atan2(lz, lt), Math.atan2(lu, Math.hypot(lt, lz)));
  } },
];
let toastTimer = 0;
function toast(text: string) { const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove('show'), 2200); }


// ---- travel by the Spindle anchors: stand at a gate, press F, pick a pillar ----
const GATE_Z = 80;
let travelOpen = false, nearGate = -1;
function gateOf(i: number) { const a = RS.anchors[i]; return { s: wrap(a.s + GATE_Z * Math.cos(a.heading)), z: a.z + GATE_Z * Math.sin(a.heading), a }; }
function checkGate() {
  nearGate = -1;
  RS.anchors.forEach((_, i) => {
    const g = gateOf(i), f = focus(); let ds = Math.abs(g.s - f.s); ds = Math.min(ds, CIRC - ds);
    if (Math.hypot(ds, g.z - f.z) < 110 && Math.abs(f.h - g.a.h) < 120) nearGate = i;
  });
  promptFor();
}
// ---- exploring: places found, embers collected, attuned at the outposts (saved in this browser) ----
const SAVE = 'ringworld.progress.v1';
interface Progress { found: string[]; taken: string[]; held: number; attuned: number }
const prog: Progress = (() => { try { const p = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (p && Array.isArray(p.found)) return p; } catch { /* no storage */ } return { found: [], taken: [], held: 0, attuned: 0 }; })();
const saveProg = () => { try { localStorage.setItem(SAVE, JSON.stringify(prog)); } catch { /* no storage */ } };
const ATTUNE = 10, STAMINA_STEP = 10;
let nearOutpost: import('./ring/places.ts').Place | null = null;
function applyProgress() {
  PLAYER.stamina = 100 + prog.attuned * STAMINA_STEP;
  const ids = new Set(prog.taken);
  world.embers.forEach((e, i) => { if (ids.has(e.id)) RS.embers.hide(i); });
  embersUI();
}
function embersUI() { const el = $('embers'); el.textContent = prog.held ? `${prog.held} ${prog.held === 1 ? 'ember' : 'embers'}` : ''; }
function explore() {
  // survey flight only looks: nothing is found or collected from it
  if (freeCam || !player || player.st.free || !document.body.classList.contains('playing')) { nearOutpost = null; return; }
  const st = player.st;
  // embers: touch them (the body from the feet to the head)
  world.embers.forEach((e, i) => {
    if (prog.taken.includes(e.id)) return;
    const ds = wrapD(e.s - st.s), dz = e.z - st.z; if (Math.abs(ds) > 3 || Math.abs(dz) > 3) return;
    if (Math.hypot(ds, dz) < 1.3 && e.h > st.h - 0.6 && e.h < st.h + 2.2) {
      prog.taken.push(e.id); prog.held++; RS.embers.hide(i); saveProg(); embersUI();
      toast(prog.held >= ATTUNE ? `${prog.held} embers · attune them at an outpost` : `Ember · ${prog.held}`);
    }
  });
  // places: found on arrival
  nearOutpost = null;
  for (const p of RS.places) {
    const ds = wrapD(p.s - st.s), dz = p.z - st.z;
    let d = Math.hypot(ds, dz);
    if (p.kind === 'bridge') { const ux = Math.cos(p.heading), uz = Math.sin(p.heading), tt = Math.max(0, Math.min(p.len!, -ds * ux - dz * uz)); d = Math.hypot(-ds - ux * tt, -dz - uz * tt); }
    if (d < 40 && Math.abs(st.h - p.h) < 60 && !prog.found.includes(p.id)) { prog.found.push(p.id); saveProg(); toast(p.name); }
    if (p.kind === 'outpost' && d < 7 && Math.abs(st.h - p.h) < 4) nearOutpost = p;
  }
}
function attune() {
  if (!nearOutpost) return;
  if (prog.held < ATTUNE) { toast(`${prog.held} of ${ATTUNE} embers`); return; }
  const n = Math.floor(prog.held / ATTUNE);
  prog.held -= n * ATTUNE; prog.attuned += n; saveProg();
  PLAYER.stamina = 100 + prog.attuned * STAMINA_STEP; player.st.stamina = PLAYER.stamina;
  embersUI(); toast(`Attuned · stamina ${PLAYER.stamina}`);
}
function promptFor() {
  const el = $('prompt');
  if (travelOpen) { el.classList.remove('show'); return; }
  if (player?.st.free) { el.innerHTML = '<b>Space</b>twice to drop · Space / C rise and sink · Shift faster'; el.classList.add('show'); }
  else if (nearGate >= 0) { el.innerHTML = '<b>F</b>travel by the pillars'; el.classList.add('show'); }
  else if (nearOutpost) { el.innerHTML = prog.held >= ATTUNE ? `<b>E</b>attune ${Math.floor(prog.held / ATTUNE) * ATTUNE} embers` : `${nearOutpost.name} · ${prog.held} of ${ATTUNE} embers`; el.classList.add('show'); }
  else el.classList.remove('show');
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
    if (player) { const st = player.st; st.s = cam.s; st.z = cam.z; st.h = ground(st.s, st.z); st.vs = st.vz = st.vh = 0; st.mode = 'ground'; st.yaw = f + Math.PI; orbit.yaw = f + Math.PI; orbit.pitch = -0.05; }
    toast(a.name + ' · ' + a.place);
    setTimeout(() => fl.classList.remove('on'), 120);
  }, 380);
}

function input() {
  const cv = $('gl');
  addEventListener('keydown', e => {
    if (e.repeat) { if (e.code === 'Space' || travelOpen) e.preventDefault(); return; }
    if (travelOpen) {
      const n = /^Digit([1-9])$/.exec(e.code);
      if (n && +n[1] <= RS.anchors.length) { if (+n[1] - 1 !== nearGate) travelTo(+n[1] - 1); else closeTravel(); }
      else if (e.code === 'Escape' || e.code === 'KeyF') closeTravel();
      e.preventDefault(); return;
    }
    if (e.code === 'KeyF' && nearGate >= 0 && document.body.classList.contains('playing')) { openTravel(); return; }
    if (e.code === 'KeyE' && nearOutpost && document.body.classList.contains('playing')) { attune(); return; }
    keys[e.code] = true;
    if (e.code === 'Space') { e.preventDefault(); jumpTap = !freeCam; }
    if (e.code === 'KeyV') flyTap = !freeCam;
    if (e.code === 'KeyC' || e.code === 'ControlLeft') downTap = !freeCam;
    if (e.code === 'KeyT') { timeRate = timeRate === 1 ? 30 : (timeRate === 30 ? 0 : 1); toast(timeRate === 0 ? 'Time held' : 'Time ×' + timeRate); }
    if (e.code === 'KeyP') document.body.classList.toggle('nohud');
    if (e.code === 'KeyH') {
      hero.group.visible = false; hero = heroes[(heroes.indexOf(hero) + 1) % heroes.length];
      hero.group.visible = true; hero.update(0, player.st, simTime);
    }
    const dm = /^Digit(\d)$/.exec(e.code);
    if (dm && document.body.classList.contains('playing')) { const v = VIEWS[(+dm[1] + 9) % 10]; v.go(); toast(dm[1] + ' · ' + v.name); }
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { jumpTap = flyTap = downTap = false; for (const k in keys) keys[k] = false; });
  cv.addEventListener('click', () => { if (document.pointerLockElement !== cv) cv.requestPointerLock(); });
  addEventListener('mousemove', e => {
    if (document.pointerLockElement !== cv) return;
    if (freeCam) { cam.yaw += e.movementX * 0.0022; cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch - e.movementY * 0.0022)); }
    else { orbit.yaw += e.movementX * 0.0022; orbit.pitch = Math.max(-1.2, Math.min(1.1, orbit.pitch - e.movementY * 0.0022)); }
  });
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    if (freeCam) cam.speedMul = Math.min(8, Math.max(0.125, cam.speedMul * (e.deltaY < 0 ? 1.25 : 0.8)));
    else orbit.dist = Math.min(player?.st.free ? 40 : 14, Math.max(2, orbit.dist * (e.deltaY < 0 ? 0.88 : 1.14)));
  }, { passive: false });
}

async function boot() {
  new FontFace('Anthropic Serif Web Text', `url(${fontUrl})`).load().then(f => document.fonts.add(f)).catch(() => {});
  if (!navigator.gpu) { $('sub').textContent = 'This needs WebGPU: a current Chrome, Edge or Safari.'; return; }
  $('sub').textContent = 'Loading the ring…';
  const t0 = performance.now();
  world = await loadWorld();
  const tLoad = performance.now() - t0;
  RS = await createScene($('gl') as HTMLCanvasElement, world);
  rooms = RS.villages.flatMap(v => v.houses.filter(q => q.room));
  (window as any).__dbgRS = RS; (window as any).__dbgWorld = { world, sampleField, sunDir, getPhi: () => phi };
  resize(); addEventListener('resize', resize);
  // the outsider: at the seaward edge of Saltgate, facing into the village
  player = createPlayer({ ground: solidGround, water: (s, z) => sampleField(world.water, s, z), circ: CIRC, halfWidth: HW, ceiling: R - 50, collide: collideHouses }, 2955, 300);
  applyProgress();
  $('sub').textContent = 'Dressing the outsider…';
  // both travellers are loaded; H switches between them (the other is hidden and not updated)
  const heroC = { groundAt: RS.groundAt, uSunE: RS.uSunE, layer: NEAR_CASTER, sunLit: (P: number[]) => sunVisible(P, sunDir(phi)), sunDir: () => sunDir(phi), stripToWorld, R };
  heroes.push(...await Promise.all([createHero(RS.scene, heroC, 'f'), createHero(RS.scene, heroC, 'm')]));
  hero = heroes[/[?&]hero=m/.test(location.search) ? 1 : 0];
  for (const h of heroes) h.update(0, player.st, 0);
  orbit.yaw = player.st.yaw;
  input();
  // compile every material's shaders now, behind the title, instead of in the first frames
  // (that froze the page for seconds)
  $('sub').textContent = 'Preparing the light…';
  placeCamera(); RS.update(phi, simTime);
  await RS.renderer.compileAsync(RS.scene, RS.camera).catch(() => {});
  for (const h of heroes) h.group.visible = h === hero;
  $('sub').textContent = 'A ring thirty kilometres around, turning in the light of the black hole Erebus. Walk, climb, swim and glide; V to fly; H to change traveller.';
  $('begin').style.display = '';
  $('begin').addEventListener('click', () => { sound.start(); document.body.classList.add('playing'); ($('gl') as HTMLCanvasElement).requestPointerLock(); });
  // debug hooks for tools/shots.mjs and tools/perf.mjs
  (window as any).__dbg = {
    ready: true, tLoad, world, RS, cam, frames: () => frameCount, jsMs: () => jsAcc, scale: () => renderScale, fixScale(v: number) { renderScale = v; resize(); (window as any).__noAdapt = true; },
    /** s along the ring, z across, height above ground, yaw/pitch in degrees */
    setView(s: number, z: number, agl: number, yawDeg: number, pitchDeg: number) { freeCam = true; cam.s = wrap(s); cam.z = z; cam.h = ground(cam.s, z) + agl; cam.yaw = yawDeg * Math.PI / 180; cam.pitch = pitchDeg * Math.PI / 180; },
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
    setWorldCam(pos: number[], tgt: number[], up: number[]) { freeCam = true; override = { pos, tgt, up }; },
    /** light as `d` radians past local noon where the player stands */
    sky(d: number) { phi = skyFor(player ? player.st.s : cam.s, d); },
    player: () => player, hero: () => hero, orbit, setFree(v: boolean) { freeCam = v; override = null; },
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
