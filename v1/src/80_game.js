// ---------------------------------------------------------------------------
// Game: flight, discoveries, HUD
// ---------------------------------------------------------------------------
const GAME = {
  cam: { pos: [0, 0, 2.4e6], q: [0, 0, 0, 1], fov: 60 * Math.PI / 180 },
  vel: [0, 0, 0], angVel: [0, 0, 0], skyAngle: 0, simTime: 0, timeRate: 1, speedMult: 1,
  started: false, complete: false, fade: 0, fadeTarget: 1, keys: {}, mdx: 0, mdy: 0, zoom: 0, rollHold: 0,
  hudOn: true, codexOpen: false, attractT: 0, scale: 1, frameMs: 16, cut: null, turnTo: null,
};
const $ = (id) => document.getElementById(id);
const fmtDist = (d) => d < 1000 ? d.toFixed(0) + ' m' : (d < 100000 ? (d / 1000).toFixed(1) + ' km' : (d / 1000).toFixed(0) + ' km');
const fmtSpeed = (v) => v < 1000 ? v.toFixed(0) + ' m/s' : (v / 1000).toFixed(v < 20000 ? 1 : 0) + ' km/s';

function saveGame() { try { localStorage.setItem('aureole.v1', JSON.stringify({ found: [...WORLD.sites, ...WORLD.towns].filter(s => s.found).map(s => s.id), muted: AU.muted })); } catch (e) { /* storage may be unavailable */ } }
function loadGame() {
  try {
    const d = JSON.parse(localStorage.getItem('aureole.v1') || 'null'); if (!d) return;
    const set = new Set(d.found || []);
    for (const s of [...WORLD.sites, ...WORLD.towns]) if (set.has(s.id)) s.found = true;
    AU.muted = !!d.muted;
    GAME.complete = WORLD.sites.every(s => s.found);
  } catch (e) { /* ignore */ }
}

// pose helpers --------------------------------------------------------------
function poseRing(s, z, h, yawDeg, pitchDeg) {
  const pos = ringToWorld(s, z, h), fr = ringFrame(s / R), yaw = yawDeg * Math.PI / 180, pitch = pitchDeg * Math.PI / 180;
  const fwd = v3.add(v3.add(v3.mul(fr.t, Math.cos(yaw) * Math.cos(pitch)), v3.mul(fr.z, Math.sin(yaw) * Math.cos(pitch))), v3.mul(fr.u, Math.sin(pitch)));
  return { pos, q: quat.look(fwd, fr.u) };
}
function poseLook(pos, target, up) { return { pos, q: quat.look(v3.sub(target, pos), up) }; }
// sky angle that puts the light `delta` radians past local noon at ring position s
const skyFor = (s, delta) => s / R - Math.PI - delta;
function cutTo(pose, sky) { GAME.cut = { pose, sky }; GAME.fadeTarget = 0; }
function siteVantage(st) {
  if (st.kind === 'hub') return poseLook([42000, 9000, 26000], [0, 0, 0], [0, 0, 1]);
  const fr = ringFrame(st.s / R);
  if (st.kind === 'town') { const p = v3.add(v3.add(st.world, v3.mul(fr.u, 900 + st.r * 0.25)), v3.mul(fr.t, -st.r * 1.3)); return poseLook(p, v3.add(st.world, v3.mul(fr.u, 60)), fr.u); }
  if (st.kind === 'keel') { const p = v3.add(v3.add(st.world, v3.mul(fr.u, -4000)), v3.mul(fr.t, -14000)); return poseLook(p, v3.add(st.world, v3.mul(fr.u, -3000)), v3.mul(fr.u, -1)); }
  const d = st.kind === 'obs' ? 6000 : (st.kind === 'wreck' ? 700 : 2200);
  const p = v3.add(v3.add(v3.add(st.world, v3.mul(fr.u, d * 0.3)), v3.mul(fr.t, -d)), v3.mul(fr.z, st.kind === 'obs' ? -d * 0.6 : d * 0.4));
  return poseLook(p, v3.add(st.world, v3.mul(fr.u, st.kind === 'gate' ? 0 : d * 0.1)), fr.u);
}
const VANTAGE = [
  { name: 'High orbit', go: () => { const a = GAME.skyAngle + 2.2; return poseLook([Math.cos(a) * R * 2.3, Math.sin(a) * R * 2.3, -R * 1.15], [0, 0, 0], [0, 0, 1]); } },
  { name: 'Facing Erebus', go: () => { const L = E.F.sunW; return poseLook(v3.add(v3.mul(L, -R * 1.5), [0, 0, R * 0.3]), v3.mul(L, R), [0, 0, 1]); } },
  { name: 'The terminator', go: () => poseRing(wrapS((GAME.skyAngle + Math.PI + 1.36) * R), -20000, 2600, 12, 9) },
  { name: 'Midnight meridian', go: () => poseRing(wrapS(GAME.skyAngle * R), 0, 1800, 0, 35) },
  { name: 'Top of the rim wall', go: () => poseRing(wrapS((GAME.skyAngle + Math.PI + 0.5) * R), HW + TWALL * 0.5, HWALL + 40, -155, -4) },
];

// input ---------------------------------------------------------------------
function inputInit() {
  const cv = E.canvas;
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    GAME.keys[e.code] = true;
    if (!GAME.started) { if (e.code === 'Enter' || e.code === 'Space') beginGame(); return; }
    if (e.code === 'Tab') toggleCodex();
    else if (e.code === 'KeyT') { GAME.timeRate = GAME.timeRate === 1 ? 20 : (GAME.timeRate === 20 ? 0 : 1); toast(GAME.timeRate === 0 ? 'Sky held still' : 'Sky turning at ' + GAME.timeRate + '×'); audioCue('tick'); }
    else if (e.code === 'KeyM') { audioMute(!AU.muted); toast(AU.muted ? 'Sound off' : 'Sound on'); saveGame(); }
    else if (e.code === 'KeyP') { GAME.hudOn = !GAME.hudOn; document.body.classList.toggle('nohud', !GAME.hudOn); }
    else if (e.code === 'KeyH') { $('help').classList.toggle('show'); audioCue('tick'); }
    else if (e.code === 'KeyG') turnToSignal();
    else if (e.code === 'Escape' && GAME.codexOpen) toggleCodex();
  });
  addEventListener('keyup', (e) => { GAME.keys[e.code] = false; });
  addEventListener('blur', () => { GAME.keys = {}; });
  let drag = false;
  cv.addEventListener('mousedown', (e) => {
    if (!GAME.started || GAME.codexOpen) return;
    if (e.button === 2) { GAME.keys.Zoom = true; return; }
    drag = true;
    if (document.pointerLockElement !== cv && cv.requestPointerLock) { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* drag-look fallback */ } }
  });
  addEventListener('mouseup', (e) => { if (e.button === 2) GAME.keys.Zoom = false; else drag = false; });
  addEventListener('mousemove', (e) => { if (document.pointerLockElement === cv || drag) { GAME.mdx += e.movementX || 0; GAME.mdy += e.movementY || 0; } });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); GAME.speedMult = Math.min(8, Math.max(0.125, GAME.speedMult * (e.deltaY < 0 ? 1.25 : 0.8))); toast('Throttle ' + (GAME.speedMult * 100).toFixed(0) + '%'); }, { passive: false });
  // touch: one finger looks, two fingers fly forward
  let tp = null;
  cv.addEventListener('touchstart', (e) => { tp = [e.touches[0].clientX, e.touches[0].clientY]; GAME.keys.KeyW = e.touches.length > 1; e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (tp) { GAME.mdx += (t.clientX - tp[0]) * 1.5; GAME.mdy += (t.clientY - tp[1]) * 1.5; } tp = [t.clientX, t.clientY]; e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchend', (e) => { GAME.keys.KeyW = e.touches.length > 1; if (!e.touches.length) tp = null; });
  $('begin').addEventListener('click', beginGame);
  $('codexBtn').addEventListener('click', toggleCodex);
}
function beginGame() {
  if (GAME.started) return;
  audioStart(); audioCue('tick');
  GAME.started = true;
  document.body.classList.add('playing');
  const t = WORLD.towns[0];
  cutTo(poseRing(wrapS(t.s - 52000), t.z - 9000, 7800, 16, -3), skyFor(t.s, 1.02));
}
function turnToSignal() {
  const c = WORLD.sites.filter(s => !s.found && s.dist !== undefined).sort((a, b) => a.dist - b.dist)[0];
  if (!c) { toast('No signals left to follow'); return; }
  const fr = ringFrame(E.F.theta);
  GAME.turnTo = { q: quat.look(v3.sub(c.world, GAME.cam.pos), Math.abs(E.F.alt) < 60000 ? fr.u : quat.rot(GAME.cam.q, [0, 1, 0])), t: 0 };
  toast('Turning toward the nearest signal, ' + fmtDist(c.dist)); audioCue('tick');
}

// flight --------------------------------------------------------------------
function surfaceDistance(F) {
  const az = Math.abs(F.z);
  if (az < HW) {
    if (F.alt > -TH * 0.5) return Math.max(0, Math.min(F.alt - F.ground, F.alt < HWALL ? HW - az + 5 : 1e9));
    return Math.max(0, -F.alt - TH);
  }
  const dz = Math.max(0, az - (HW + TWALL)), dh = F.alt > HWALL ? F.alt - HWALL : (F.alt < -TH ? -TH - F.alt : 0);
  return Math.hypot(dz, dh);
}
function flightUpdate(dt) {
  const G = GAME, cam = G.cam, k = G.keys, F = E.F;
  // look
  const zoomT = k.Zoom || k.KeyZ ? 1 : 0; G.zoom += (zoomT - G.zoom) * (1 - Math.exp(-dt * 7));
  cam.fov = (60 - 42 * G.zoom) * Math.PI / 180;
  const sens = 0.0021 * (cam.fov / 1.047);
  const sm = 1 - Math.exp(-dt * 18);
  G.angVel[0] += (-G.mdx * sens / Math.max(dt, 1e-3) - G.angVel[0]) * sm;
  G.angVel[1] += (-G.mdy * sens / Math.max(dt, 1e-3) - G.angVel[1]) * sm;
  G.mdx = 0; G.mdy = 0;
  const rollIn = (k.KeyQ ? 1 : 0) - (k.KeyE ? 1 : 0);
  G.angVel[2] += (rollIn * 1.1 - G.angVel[2]) * (1 - Math.exp(-dt * 5));
  if (rollIn) G.rollHold = 4; else G.rollHold = Math.max(0, G.rollHold - dt);
  let q = cam.q;
  q = quat.mul(q, quat.axis([0, 1, 0], G.angVel[0] * dt)); q = quat.mul(q, quat.axis([1, 0, 0], G.angVel[1] * dt)); q = quat.mul(q, quat.axis([0, 0, 1], G.angVel[2] * dt));
  if (G.turnTo) { G.turnTo.t += dt; q = quat.slerp(q, G.turnTo.q, 1 - Math.exp(-dt * 3.5)); if (G.turnTo.t > 1.6) G.turnTo = null; }
  // keep the horizon level when flying low
  const inside = Math.abs(F.z) < HW + TWALL && F.alt > -100;
  const lvl = inside && G.rollHold <= 0 ? 1 - sstep(25000, 70000, F.alt) : 0;
  if (lvl > 0) {
    const right = quat.rot(q, [1, 0, 0]), upc = quat.rot(q, [0, 1, 0]), fwd = quat.rot(q, [0, 0, -1]);
    const a = v3.dot(right, F.fr.u), b = v3.dot(upc, F.fr.u), horiz = 1 - Math.abs(v3.dot(fwd, F.fr.u));
    if (Math.abs(b) > 0.05) q = quat.mul(q, quat.axis([0, 0, 1], -a * Math.sign(b) * Math.min(1, dt * 2.6) * lvl * sstep(0.02, 0.3, horiz)));
  }
  cam.q = quat.norm(q);
  // thrust
  const inp = [(k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), (k.Space ? 1 : 0) - (k.KeyC || k.ControlLeft ? 1 : 0), (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0)];
  const il = Math.hypot(inp[0], inp[1], inp[2]);
  const dS = surfaceDistance(F);
  const boost = k.ShiftLeft || k.ShiftRight ? 6 : 1;
  const vmax = Math.min(4.5e5, Math.max(22, dS * 0.25)) * G.speedMult * boost;
  let tv = [0, 0, 0];
  if (il > 0) tv = v3.mul(quat.rot(cam.q, v3.mul(inp, 1 / il)), vmax);
  const resp = 1 - Math.exp(-dt * (il > 0 ? 2.0 : 2.8));
  G.vel = v3.add(G.vel, v3.mul(v3.sub(tv, G.vel), resp));
  // never outrun the level of detail: cap speed by distance to the ground
  const sp = v3.len(G.vel), cap = Math.max(22, dS * 0.25) * 8 * 6 * 1.3;
  if (sp > cap) G.vel = v3.mul(G.vel, cap / sp);
  cam.pos = v3.add(cam.pos, v3.mul(G.vel, dt));
  // collision with the ground, the hull and the rim walls
  const rc = worldToRing(cam.pos), fr = ringFrame(rc.s / R);
  const az = Math.abs(rc.z);
  let push = null;
  if (az < HW) {
    if (rc.h > -TH * 0.5) { const g = Math.max(0, heightJS(rc.s, rc.z)) + 2.2; if (rc.h < g) push = [rc.s, rc.z, g, fr.u]; }
    else if (rc.h > -TH - 4) push = [rc.s, rc.z, -TH - 4, v3.mul(fr.u, -1)];
  } else if (az < HW + TWALL && rc.h > -TH - 4 && rc.h < HWALL + 3) {
    const sg = Math.sign(rc.z), dIn = az - HW, dOut = HW + TWALL - az, dTop = HWALL + 3 - rc.h, dBot = rc.h + TH + 4;
    const m = Math.min(dIn, dOut, dTop, dBot);
    if (m === dTop) push = [rc.s, rc.z, HWALL + 3, fr.u];
    else if (m === dBot) push = [rc.s, rc.z, -TH - 4, v3.mul(fr.u, -1)];
    else if (m === dIn) push = [rc.s, sg * (HW - 3), rc.h, v3.mul(fr.z, -sg)];
    else push = [rc.s, sg * (HW + TWALL + 3), rc.h, v3.mul(fr.z, sg)];
  }
  if (push) {
    cam.pos = ringToWorld(push[0], push[1], push[2]);
    const vn = v3.dot(G.vel, push[3]); if (vn < 0) G.vel = v3.sub(G.vel, v3.mul(push[3], vn));
  }
  G.speed = v3.len(G.vel); G.dSurf = dS; G.thrust = il > 0 ? (boost > 1 ? 1 : 0.6) : 0; G.vmaxRef = Math.max(22, dS * 0.25) * 6;
}
function attractUpdate(dt) {
  const G = GAME; G.attractT += dt;
  const a = 0.9 + G.attractT * 0.012, L = [Math.cos(SUN_ELEV) * Math.cos(G.skyAngle), Math.cos(SUN_ELEV) * Math.sin(G.skyAngle), Math.sin(SUN_ELEV)];
  // slow drift on the night side of the ring, looking back through it at the black hole
  const side = v3.norm(v3.cross(L, [0, 0, 1])), upv = v3.cross(side, L);
  const pos = v3.add(v3.add(v3.mul(L, -R * 2.7), v3.mul(side, Math.sin(a) * R * 0.6)), v3.mul(upv, R * (0.56 + Math.cos(a * 0.7) * 0.14)));
  const p = poseLook(pos, v3.add(v3.mul(L, R * 0.4), v3.mul(upv, -R * 0.18)), [0, 0, 1]);
  G.cam.pos = p.pos; G.cam.q = p.q; G.cam.fov = 50 * Math.PI / 180;
}

// discoveries ---------------------------------------------------------------
function discover(st, kind) {
  st.found = true; st.flash = 2.5;
  const relics = WORLD.sites.filter(s => s.found).length, towns = WORLD.towns.filter(s => s.found).length;
  banner(kind === 'town' ? 'Settlement' : 'Relic', st.name, st.lore);
  audioCue(kind === 'town' ? 'town' : (st.kind === 'gate' ? 'gate' : 'relic'));
  saveGame(); codexRender();
  $('count').textContent = relics + ' / ' + WORLD.sites.length + ' relics · ' + towns + ' / ' + WORLD.towns.length + ' settlements';
  if (!GAME.complete && relics === WORLD.sites.length) {
    GAME.complete = true;
    setTimeout(() => { banner('Aureole', 'The ring answers', 'Every relic is awake. At the Still Point a column of light now runs the length of the axis, and from anywhere on the ring you can look up and find it.'); audioCue('gate'); }, 11000);
  }
}
function discoveryUpdate(dt) {
  const G = GAME, F = E.F;
  for (const st of WORLD.sites) {
    if (st.flash) st.flash = Math.max(0, st.flash - dt);
    if (st.found || st.dist === undefined) continue;
    let hit = false;
    if (st.kind === 'gate') {
      const fr = siteFrame(st, 0), rel = v3.sub(G.cam.pos, st.world), ax = v3.dot(rel, fr[2]);
      const rad = Math.hypot(v3.dot(rel, fr[0]), v3.dot(rel, fr[1]));
      if (st.prevAx !== undefined && st.prevAx * ax < 0 && rad < 240 && Math.abs(ax) < 400) hit = true;
      st.prevAx = ax;
    } else hit = st.dist < ({ spire: 700, wreck: 420, obs: 2600, keel: 6000, hub: 16000 })[st.kind];
    if (hit) discover(st, 'relic');
  }
  if (Math.abs(F.z) < HW && F.alt > 0 && F.alt - F.ground < 3000) {
    for (const t of WORLD.towns) if (!t.found && ringDist(t.s, t.z, F.s, F.z) < t.r * 0.8) discover(t, 'town');
  }
}

// HUD -----------------------------------------------------------------------
let bannerTimer = 0, toastTimer = 0;
function banner(kicker, title, text) {
  $('bKick').textContent = kicker; $('bTitle').textContent = title; $('bText').textContent = text;
  $('banner').classList.add('show'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('show'), 10500);
}
function toast(text) { $('toast').textContent = text; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1800); }
function placeName(F) {
  if (F.alt < -TH - 5) return Math.abs(F.z) < HW + TWALL && F.alt > -80000 ? 'Beneath the hull' : 'Deep space';
  if (Math.abs(F.z) > HW) return F.alt < HWALL + 3000 && Math.abs(F.z) < HW + TWALL + 3000 ? 'The rim wall' : 'Deep space';
  if (F.alt > 300000) return 'Inside the ring';
  const o = terrainJS(F.s, F.z, 12, {}), cl = climateJS(F.s, F.z, o.c), T = cl[0] - Math.max(o.h, 0) / 8000, Mo = cl[1];
  let n;
  for (const t of WORLD.towns) if (ringDist(t.s, t.z, F.s, F.z) < t.r) return t.found ? t.name : 'An unvisited settlement';
  if (o.h < 0) n = T < 0.07 ? 'Sea ice' : (o.h < -400 ? 'The open sea' : 'Coastal waters');
  else if (T < 0.085) n = o.h > 1800 ? 'High snowfields' : 'The frozen rim';
  else if (o.h > 2400) n = 'Bare highlands';
  else if (T < 0.3) n = Mo > 0.5 ? 'Boreal forest' : 'Tundra';
  else if (T < 0.62) n = Mo > 0.55 ? 'Temperate forest' : (Mo > 0.3 ? 'Grassland' : 'Dry steppe');
  else n = Mo > 0.56 ? 'Rainforest' : (Mo > 0.34 ? 'Savanna' : 'Desert');
  if (o.M > 0.6 && o.h > 900 && o.h <= 2400) n = 'Mountain country';
  return F.alt - Math.max(o.h, 0) > 40000 ? 'High above ' + n.toLowerCase().replace(/^the /, 'the ') : n;
}
const markers = [];
function hudInit() {
  const host = $('markers');
  for (let i = 0; i < 14; i++) { const d = document.createElement('div'); d.className = 'mk'; d.innerHTML = '<i></i><b></b><span></span>'; host.appendChild(d); markers.push(d); }
  const relics = WORLD.sites.filter(s => s.found).length, towns = WORLD.towns.filter(s => s.found).length;
  $('count').textContent = relics + ' / ' + WORLD.sites.length + ' relics · ' + towns + ' / ' + WORLD.towns.length + ' settlements';
  codexRender();
}
let hudAcc = 0;
function hudUpdate(dt) {
  const G = GAME, F = E.F;
  hudAcc += dt;
  if (hudAcc > 0.12) {
    hudAcc = 0;
    $('place').textContent = placeName(F);
    const inside = Math.abs(F.z) < HW && F.alt > -TH * 0.5;
    $('alt').textContent = inside ? fmtDist(Math.max(0, F.alt - F.ground)) : fmtDist(G.dSurf || 0);
    $('altL').textContent = inside ? 'above ground' : 'to the ring';
    $('spd').textContent = fmtSpeed(G.speed || 0);
    let d = ((F.theta - G.skyAngle - Math.PI) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    const hour = ((12 - d / (2 * Math.PI) * 24) % 24 + 24) % 24, hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
    const phase = Math.abs(d) < 1.25 ? 'day' : (Math.abs(d) < 1.6 ? (d > 0 ? 'dawn' : 'dusk') : 'night');
    $('clock').textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + ' ' + phase + (G.timeRate !== 1 ? (G.timeRate ? ' · ×' + G.timeRate : ' · held') : '');
  }
  // markers: nearest unfound relic signals, plus settlements close by
  const list = [];
  const sig = WORLD.sites.filter(s => !s.found && s.rel).sort((a, b) => a.dist - b.dist).slice(0, 3);
  for (const s of sig) list.push({ rel: s.rel, label: 'Signal', dist: s.dist, cls: 'sig', edge: true });
  for (const s of WORLD.sites) if (s.found && s.rel && s.dist < 400000) list.push({ rel: s.rel, label: s.name, dist: s.dist, cls: 'known' });
  if (Math.abs(F.z) < HW + 30000 && F.alt > -100) {
    for (const t of WORLD.towns) {
      const dd = ringDist(t.s, t.z, F.s, F.z); if (dd > 160000) continue;
      const rel = toLocal(v3.sub(t.world, G.cam.pos), F);
      list.push({ rel, label: t.found ? t.name : 'Settlement', dist: v3.len(rel), cls: t.found ? 'known' : 'town' });
    }
  }
  list.sort((a, b) => (a.cls === 'sig' ? 0 : 1) - (b.cls === 'sig' ? 0 : 1) || a.dist - b.dist);
  const W = innerWidth, H = innerHeight, m = F.L2V;
  for (let i = 0; i < markers.length; i++) {
    const el = markers[i], it = list[i];
    if (!it || !G.started) { el.style.display = 'none'; continue; }
    const r = it.rel, vx = m[0] * r[0] + m[3] * r[1] + m[6] * r[2], vy = m[1] * r[0] + m[4] * r[1] + m[7] * r[2], vz = m[2] * r[0] + m[5] * r[1] + m[8] * r[2];
    let x = vx * F.projS[0] / Math.max(-vz, 1e-6), y = vy * F.projS[1] / Math.max(-vz, 1e-6), off = vz > 0 || Math.abs(x) > 0.94 || Math.abs(y) > 0.9;
    if (off) {
      if (!it.edge) { el.style.display = 'none'; continue; }
      if (vz > 0) { x = vx; y = vy; }
      const l = Math.max(Math.abs(x) / 0.94, Math.abs(y) / 0.88, 1e-6); x /= l; y /= l;
    }
    el.style.display = 'block'; el.className = 'mk ' + it.cls + (off ? ' off' : '');
    el.style.transform = 'translate(' + ((x * 0.5 + 0.5) * W).toFixed(1) + 'px,' + ((0.5 - y * 0.5) * H).toFixed(1) + 'px)';
    el.children[1].textContent = it.label; el.children[2].textContent = fmtDist(it.dist);
  }
}
function toggleCodex() {
  GAME.codexOpen = !GAME.codexOpen; $('codex').classList.toggle('show', GAME.codexOpen);
  if (GAME.codexOpen && document.exitPointerLock) document.exitPointerLock();
  audioCue('tick');
}
function codexRender() {
  const mk = (title, items) => '<h3>' + title + '</h3>' + items.join('');
  const row = (name, text, idx, cls) => '<div class="row ' + (cls || '') + '"' + (idx !== null ? ' data-go="' + idx + '"' : '') + '><b>' + name + '</b><span>' + text + '</span></div>';
  const relics = WORLD.sites.map((s, i) => s.found ? row(s.name, s.lore, 'r' + i, 'go') : row('Unidentified signal', 'Follow the amber beams. Press G to turn toward the nearest.', null, 'dim'));
  const found = WORLD.towns.map((t, i) => [t, i]).filter(x => x[0].found);
  const towns = found.length ? found.map(([t, i]) => row(t.name, t.lore, 't' + i, 'go')) : [row('None visited yet', 'Settlements show as lights on the night side and pale grids by day. Fly low over one to record it.', null, 'dim')];
  const vant = VANTAGE.map((v, i) => row(v.name, 'Vantage point', 'v' + i, 'go'));
  $('codexBody').innerHTML = mk('Vantage points', vant) + mk('Relics', relics) + mk('Settlements · ' + found.length + ' of ' + WORLD.towns.length, towns);
  $('codexBody').querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => {
    const id = el.getAttribute('data-go'), i = +id.slice(1);
    if (id[0] === 'v') cutTo(VANTAGE[i].go());
    else { const st = id[0] === 'r' ? WORLD.sites[i] : WORLD.towns[i]; cutTo(siteVantage(st), st.s !== undefined && id[0] === 't' ? undefined : undefined); }
    toggleCodex();
  }));
}

// main loop -----------------------------------------------------------------
function audioParams() {
  const G = GAME, F = E.F;
  const inside = Math.abs(F.z) < HW && F.alt > 0;
  const air = inside ? Math.exp(-Math.max(0, F.alt) / 9000) : 0;
  const d = ((F.theta - G.skyAngle - Math.PI) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  const day = 1 - sstep(1.2, 1.6, Math.abs(d));
  const low = inside ? 1 - sstep(60, 420, F.alt - F.ground) : 0;
  let water = 0, life = 0, cold = 0;
  if (low > 0) {
    const h = heightJS(F.s, F.z);
    if (h < 2) water = low; else {
      const o = terrainJS(F.s, F.z, 10, {}), cl = climateJS(F.s, F.z, o.c), T = cl[0] - Math.max(o.h, 0) / 8000;
      cold = T < 0.2 ? 1 : 0; life = low * sstep(0.12, 0.3, T) * sstep(0.25, 0.5, cl[1]);
    }
    if (!water && heightJS(wrapS(F.s + 250), F.z) < 0) water = low * 0.6;
  }
  const fwd = quat.rot(G.cam.q, [0, 0, -1]);
  const bh = sstep(0.55, 0.98, v3.dot(fwd, F.sunW)) * (inside ? 0.45 + 0.55 * (1 - air) : 1);
  return { air, space: 1 - sstep(0.02, 0.5, air), day, speedN: Math.min(1, (G.speed || 0) / (G.vmaxRef || 100)), thrust: G.thrust || 0, water, life, bh, cold };
}
let lastT = 0, perfAcc = 0, perfN = 0, perfClock = 0;
function resize() {
  const cv = E.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(innerWidth * dpr * GAME.scale), h = Math.round(innerHeight * dpr * GAME.scale);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  engineResize(w, h);
}
function frame(now) {
  requestAnimationFrame(frame);
  const G = GAME; const dt = Math.min(0.1, (now - lastT) / 1000 || 0.016); lastT = now;
  // adapt resolution to hold a smooth frame rate
  perfAcc += dt; perfN++; perfClock += dt;
  if (perfClock > 1.2) {
    const avg = perfAcc / perfN * 1000; G.frameMs = avg; perfAcc = 0; perfN = 0; perfClock = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), lo = 0.5 / dpr, hi = 1;
    let s = G.scale;
    if (avg > 24) s = Math.max(lo, s * (avg > 40 ? 0.72 : 0.88)); else if (avg < 14.5) s = Math.min(hi, s * 1.1);
    if (Math.abs(s - G.scale) > 0.02) G.scale = s;
  }
  resize();
  tick(dt);
}
function tick(dt) {
  const G = GAME;
  G.simTime += dt;
  G.skyAngle += dt * 2 * Math.PI / DAY_SECONDS * (G.started ? G.timeRate : 0.35);
  if ((G.keys.BracketLeft || G.keys.BracketRight) && G.started) G.skyAngle += dt * 0.5 * (G.keys.BracketRight ? 1 : -1);
  G.fade += (G.fadeTarget - G.fade) * (1 - Math.exp(-dt * (G.fadeTarget ? 2.2 : 7)));
  if (G.cut && G.fade < 0.02) {
    G.cam.pos = G.cut.pose.pos; G.cam.q = G.cut.pose.q; if (G.cut.sky !== undefined) G.skyAngle = G.cut.sky;
    G.vel = [0, 0, 0]; G.cut = null; G.fadeTarget = 1; E.expInit = false;
    frameSetup(G.cam, G.skyAngle, G.simTime);
  }
  if (!E.F) frameSetup(G.cam, G.skyAngle, G.simTime);
  if (G.started && !G.cut) flightUpdate(dt); else if (!G.started) attractUpdate(dt);
  if (G.dbgNoRender) { frameSetup(G.cam, G.skyAngle, G.simTime); for (const st of WORLD.sites) { st.rel = toLocal(v3.sub(st.world, G.cam.pos), E.F); st.dist = v3.len(st.rel); } }
  else engineRender(G.cam, G.skyAngle, G.simTime, dt, G.fade);
  if (G.started) { discoveryUpdate(dt); hudUpdate(dt); audioFrame(audioParams()); }
}
function boot() {
  const cv = $('gl');
  const gl = engineInit(cv);
  if (gl) loadGame();
  if (!gl || ERR.length) { $('title').classList.add('fail'); $('sub').textContent = 'This needs WebGL 2 with float render targets, which this browser or device does not provide.'; $('begin').style.display = 'none'; window.__dbg = { ERR }; return; }
  scatterInit(); propsInit();
  GAME.scale = Math.min(1, 1.25 / Math.min(window.devicePixelRatio || 1, 2));
  resize();
  GAME.skyAngle = 0.6;
  inputInit(); hudInit();
  addEventListener('resize', resize);
  window.__dbg = {
    cam: GAME.cam, E, ERR, GAME, WORLD, heightJS, terrainJS, SC, AU, audioBuild, audioTick, sfxDiscover,
    setCamRing(s, z, h, yaw, pitch) { const p = poseRing(s, z, h, yaw, pitch); GAME.cam.pos = p.pos; GAME.cam.q = p.q; },
    setSky(a) { GAME.skyAngle = a; }, setPos(p, f, u) { GAME.cam.pos = p; GAME.cam.q = quat.look(f, u); },
    pose(p) { GAME.cam.pos = p.pos; GAME.cam.q = p.q; }, siteVantage, VANTAGE, skyFor,
    tick, audioParams, flightUpdate,
    renderFull(n) { SC.budget = 1e6; const t0 = performance.now(); const r = this.render(n); SC.budget = 1; return [r, Math.round(performance.now() - t0)]; },
    render(n) { for (let i = 0; i < (n || 1); i++) engineRender(GAME.cam, GAME.skyAngle, GAME.simTime, 0.5, 1); E.gl.finish(); return E.tileCount; },
  };
  if (ERR.length) return;
  if (!/[?&]manual/.test(location.search)) requestAnimationFrame(frame);
  GAME.fadeTarget = 1;
}
boot();
