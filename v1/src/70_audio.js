// ---------------------------------------------------------------------------
// Sound: a generative score (slow pads, glass bells, sub drone) in one key,
// re-voiced for deep space, daylight and night, plus flight and world layers
// (wind, thrust, surf, birds, crickets, the voice of the black hole).
// All synthesised; nothing is loaded.
// ---------------------------------------------------------------------------
const AU = { on: false, muted: false, vol: 1.15 };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// chords in D minor / F major (MIDI). Low notes first.
const CHORDS = {
  space: [[26, 38, 45, 52, 53, 57], [22, 34, 41, 50, 52, 57], [31, 38, 46, 53, 57, 62], [33, 40, 50, 55, 59, 64], [29, 41, 48, 52, 57, 60]],
  day: [[29, 41, 48, 57, 64, 67], [33, 45, 52, 55, 60, 64], [24, 36, 43, 52, 59, 62], [31, 43, 50, 57, 62, 69], [26, 38, 45, 53, 60, 64], [34, 46, 53, 57, 62, 65]],
  night: [[26, 38, 45, 53, 60, 64], [22, 34, 41, 50, 57, 60], [33, 45, 53, 57, 60, 65], [31, 43, 50, 58, 62, 65], [29, 36, 45, 52, 57, 64]],
};
const PENTA = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86];

function audioBuild(ctx) {
  const A = { ctx };
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  A.master = G(0, null);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.4;
  A.master.connect(comp); comp.connect(ctx.destination);
  // reverb: long dark synthetic hall
  const len = Math.floor(ctx.sampleRate * 6.5), ir = ctx.createBuffer(2, len, ctx.sampleRate), r = rng(4242);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate, k = 0.05 + 0.6 * Math.exp(-t * 0.9);        // filter closes as the tail decays
      lp += k * ((r() * 2 - 1) - lp);
      d[i] = lp * Math.exp(-t * 0.95) * (t < 0.02 ? t / 0.02 : 1) * 1.6;
    }
  }
  A.rev = ctx.createConvolver(); A.rev.buffer = ir;
  A.revOut = G(0.55, A.master); A.rev.connect(A.revOut);
  A.send = G(1, A.rev);
  // noise sources
  const nb = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = nb.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = r() * 2 - 1; b0 = 0.997 * b0 + 0.029591 * w; b1 = 0.985 * b1 + 0.032534 * w; b2 = 0.95 * b2 + 0.048056 * w; d[i] = (b0 + b1 + b2 + w * 0.05) * 1.6; } }
  A.noiseBuf = nb;
  const noise = (rate) => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = rate || 1; s.start(0, r() * 3); return s; };
  // --- pad ---
  A.padFilter = ctx.createBiquadFilter(); A.padFilter.type = 'lowpass'; A.padFilter.frequency.value = 700; A.padFilter.Q.value = 0.6;
  A.padGain = G(0.9, A.master); A.padFilter.connect(A.padGain); A.padSend = G(0.6, A.send); A.padFilter.connect(A.padSend);
  A.drift = ctx.createOscillator(); A.drift.frequency.value = 0.09; A.driftG = G(5, null); A.drift.connect(A.driftG); A.drift.start();
  A.trem = ctx.createOscillator(); A.trem.frequency.value = 0.21; A.trem.start();
  // --- choir: upper chord tones through vowel formants ---
  A.choirIn = G(1, null); A.choirG = G(0, A.master); A.choirSend = G(0, A.send);
  for (const [f, q, v] of [[640, 5, 1.0], [1120, 7, 0.6], [2650, 9, 0.35]]) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    A.choirIn.connect(bp); const g = G(v, A.choirG); bp.connect(g); g.connect(A.choirSend);
  }
  { const l = ctx.createOscillator(); l.frequency.value = 0.07; const lg = G(0.12, A.choirG.gain); l.connect(lg); l.start(); }
  // --- bells ---
  A.bellBus = G(0.7, A.master); A.bellSend = G(0.9, A.send);
  // --- sub drone ---
  A.subG = G(0, A.master);
  for (const [f, v] of [[36.71, 0.36], [55.0, 0.3], [73.6, 0.2], [110.2, 0.14]]) { const o = ctx.createOscillator(); o.frequency.value = f; const g = G(v, A.subG); o.connect(g); o.start(); }
  // --- black hole voice: beating low partials through a slow filter ---
  A.bhG = G(0, A.master); A.bhSend = G(0, A.send);
  A.bhF = ctx.createBiquadFilter(); A.bhF.type = 'lowpass'; A.bhF.frequency.value = 260; A.bhF.Q.value = 2; A.bhF.connect(A.bhG); A.bhF.connect(A.bhSend);
  for (const [f, v] of [[36.71, 0.34], [36.98, 0.34], [73.1, 0.34], [110.4, 0.26], [146.2, 0.2], [183.9, 0.16], [220.6, 0.12], [293.2, 0.08]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = G(v * 0.5, A.bhF); o.connect(g); o.start(); }
  // --- wind (two decorrelated bands) ---
  A.windG = G(0, A.master);
  A.windF = [];
  for (const pan of [-0.7, 0.7]) {
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.5;
    const p = ctx.createStereoPanner(); p.pan.value = pan; noise(0.8 + 0.3 * r()).connect(f); f.connect(p); p.connect(A.windG); A.windF.push(f);
  }
  A.gust = ctx.createOscillator(); A.gust.frequency.value = 0.13; A.gustG = G(0, A.windG.gain); A.gust.connect(A.gustG); A.gust.start();
  // --- thrust / speed rush ---
  A.rushG = G(0, A.master); A.rushF = ctx.createBiquadFilter(); A.rushF.type = 'lowpass'; A.rushF.frequency.value = 200; A.rushF.Q.value = 1.2;
  noise(0.5).connect(A.rushF); A.rushF.connect(A.rushG);
  A.humO = ctx.createOscillator(); A.humO.type = 'triangle'; A.humO.frequency.value = 55; A.humG = G(0, A.master); A.humO.connect(A.humG); A.humO.start();
  // --- surf ---
  A.surfG = G(0, A.master); const sf = ctx.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 650; noise(0.6).connect(sf);
  const swell = G(0.5, A.surfG); sf.connect(swell);
  const sl = ctx.createOscillator(); sl.frequency.value = 0.11; const slg = G(0.45, swell.gain); sl.connect(slg); sl.start();
  // --- crickets: pulsed high partials ---
  A.crkG = G(0, A.master);
  { const o = ctx.createOscillator(); o.frequency.value = 4300; const o2 = ctx.createOscillator(); o2.frequency.value = 4720;
    const am = G(0.5, A.crkG); o.connect(am); o2.connect(am);
    const p = ctx.createOscillator(); p.type = 'square'; p.frequency.value = 27; const pg = G(0.5, am.gain); p.connect(pg);
    const p2 = ctx.createOscillator(); p2.type = 'sine'; p2.frequency.value = 0.9; const pg2 = G(0.3, am.gain); p2.connect(pg2);
    o.start(); o2.start(); p.start(); p2.start(); }
  A.birdBus = G(0, A.master); A.birdSend = G(0.35, A.send); A.birdBus.connect(A.birdSend);
  A.fxBus = G(0.8, A.master); A.fxSend = G(0.7, A.send);
  A.voices = []; A.nextChord = 0; A.nextBell = 3; A.nextBird = 2; A.chordI = 0; A.mood = 'space'; A.r = r;
  return A;
}

function padChord(A, t, notes, hold) {
  const ctx = A.ctx;
  const vg = ctx.createGain(); vg.gain.value = 0; vg.connect(A.padFilter);
  vg.gain.setValueAtTime(0.0001, t); vg.gain.linearRampToValueAtTime(1, t + 6); vg.gain.setTargetAtTime(0, t + hold, 3.2);
  const stop = t + hold + 18;
  const cg = ctx.createGain(); cg.gain.value = 0; cg.connect(A.choirIn);
  cg.gain.setValueAtTime(0.0001, t); cg.gain.linearRampToValueAtTime(1, t + 8); cg.gain.setTargetAtTime(0, t + hold, 3.6);
  notes.forEach((m, i) => {
    const f = mtof(m), lvl = (i === 0 ? 0.06 : 0.058) * (m > 60 ? 0.8 : 1);
    if (i >= notes.length - 3) {
      for (const det of [-9, 8]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; A.driftG.connect(o.detune);
        const g = ctx.createGain(); g.gain.value = 0.045; o.connect(g); g.connect(cg); o.start(t); o.stop(stop);
      }
    }
    for (const det of [-7, 6]) {
      const o = ctx.createOscillator(); o.type = i === 0 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = det + (A.r() - 0.5) * 4;
      A.driftG.connect(o.detune);
      const g = ctx.createGain(); g.gain.value = lvl; const p = ctx.createStereoPanner(); p.pan.value = (det < 0 ? -1 : 1) * (0.2 + 0.1 * i);
      o.connect(g); g.connect(p); p.connect(vg); o.start(t); o.stop(stop);
    }
    if (i >= notes.length - 2) {
      // airy octave shimmer on the top notes
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * 2; const g = ctx.createGain(); g.gain.value = 0.014;
      const tg = ctx.createGain(); tg.gain.value = 0.012; A.trem.connect(tg); tg.connect(g.gain);
      o.connect(g); g.connect(vg); o.start(t); o.stop(stop);
    }
  });
}
function bell(A, t, midi, vel, pan, bus) {
  const ctx = A.ctx, f = mtof(midi);
  const car = ctx.createOscillator(); car.frequency.value = f;
  const mod = ctx.createOscillator(); mod.frequency.value = f * 3.01;
  const mg = ctx.createGain(); mg.gain.setValueAtTime(f * 1.6 * vel, t); mg.gain.exponentialRampToValueAtTime(f * 0.02, t + 1.4);
  mod.connect(mg); mg.connect(car.frequency);
  const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.16 * vel, t + 0.012); env.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  car.connect(env); env.connect(p); p.connect(bus || A.bellBus); p.connect(bus ? A.fxSend : A.bellSend);
  car.start(t); mod.start(t); car.stop(t + 5.8); mod.stop(t + 5.8);
}
function chirp(A, t) {
  // a short bird phrase: two to five quick swept sine notes
  const ctx = A.ctx, r = A.r, n = 2 + ((r() * 4) | 0), base = 2400 + r() * 2600, pan = r() * 1.6 - 0.8;
  const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(A.birdBus);
  for (let i = 0; i < n; i++) {
    const t0 = t + i * (0.09 + r() * 0.08), o = ctx.createOscillator(), g = ctx.createGain();
    const f0 = base * (0.85 + r() * 0.4);
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * (r() < 0.5 ? 1.35 : 0.72), t0 + 0.07);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
    o.connect(g); g.connect(p); o.start(t0); o.stop(t0 + 0.1);
  }
}
// one-shot cues
function sfxDiscover(A, t, major) {
  const notes = major ? [50, 62, 69, 74, 77, 81, 86] : [62, 69, 74, 81];
  notes.forEach((m, i) => bell(A, t + i * (major ? 0.11 : 0.09), m, major ? 0.9 : 0.6, (i % 2 ? 0.4 : -0.4), A.fxBus));
  if (major) {
    const ctx = A.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(73.4, t); o.frequency.exponentialRampToValueAtTime(36.7, t + 2.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    o.connect(g); g.connect(A.fxBus); g.connect(A.fxSend); o.start(t); o.stop(t + 4.2);
  }
}
function sfxSweep(A, t) {
  const ctx = A.ctx, s = ctx.createBufferSource(); s.buffer = A.noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(7000, t + 1.1);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  s.connect(f); f.connect(g); g.connect(A.fxBus); g.connect(A.fxSend); s.start(t); s.stop(t + 1.6);
}
function sfxTick(A, t) {
  const ctx = A.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 1320;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g); g.connect(A.fxBus); o.start(t); o.stop(t + 0.08);
}

// Advance the score and move the mix toward the state of the flight.
// p: { air, space, day, speedN, thrust, water, life, bh, cold }  (all 0..1)
function audioTick(A, t, p) {
  const tc = 0.6, set = (param, v, k) => param.setTargetAtTime(v, t, k || tc);
  const mood = p.space > 0.6 ? 'space' : (p.day > 0.45 ? 'day' : 'night');
  if (t >= A.nextChord) {
    if (mood !== A.mood) { A.mood = mood; A.chordI = 0; }
    const set_ = CHORDS[A.mood], notes = set_[A.chordI % set_.length];
    A.chordI += 1 + ((A.r() * 2) | 0);
    const hold = 15 + A.r() * 9;
    padChord(A, t, notes, hold); A.nextChord = t + hold - 2; A.root = notes[0];
  }
  if (t >= A.nextBell) {
    const n = PENTA[(A.r() * (mood === 'space' ? 7 : PENTA.length)) | 0];
    bell(A, t, n, 0.35 + A.r() * 0.35, A.r() * 1.6 - 0.8);
    if (A.r() < 0.45) bell(A, t + 0.35 + A.r() * 0.5, PENTA[(A.r() * PENTA.length) | 0], 0.3, A.r() * 1.6 - 0.8);
    if (A.r() < 0.2) bell(A, t + 1.1 + A.r() * 0.6, PENTA[(A.r() * 6) | 0] - 12, 0.4, A.r() * 1.2 - 0.6);
    A.nextBell = t + (mood === 'space' ? 5 + A.r() * 9 : 3.5 + A.r() * 7);
  }
  if (t >= A.nextBird) { if (p.life > 0.05 && p.day > 0.4) chirp(A, t + 0.02); A.nextBird = t + 0.5 + A.r() * 3.5 / (0.3 + p.life); }
  set(A.padFilter.frequency, mood === 'space' ? 850 : (mood === 'day' ? 1900 : 1050), 3);
  set(A.choirG.gain, 0.5 + 0.5 * p.space + 0.5 * p.bh, 2.5); set(A.choirSend.gain, 0.5 + 0.4 * p.space, 2.5);
  set(A.padGain.gain, 0.95 - 0.25 * p.speedN, 1.5);
  set(A.subG.gain, 0.045 + 0.06 * p.space, 2);
  set(A.revOut.gain, 0.5 + 0.2 * p.space, 2);
  const bh = p.bh * p.bh;
  set(A.bhG.gain, 0.02 + 0.2 * bh, 1.2); set(A.bhSend.gain, 0.16 * bh, 1.2); set(A.bhF.frequency, 180 + 900 * bh, 1.5);
  const wind = p.air * (0.05 + 0.38 * Math.pow(p.speedN, 0.8));
  set(A.windG.gain, wind, 0.4); set(A.gustG.gain, wind * 0.35, 0.8);
  A.windF.forEach((f, i) => set(f.frequency, (320 + 2400 * p.speedN) * (i ? 1.25 : 1), 0.5));
  set(A.rushG.gain, 0.04 * p.thrust + 0.14 * p.speedN * (0.35 + 0.65 * p.thrust), 0.25);
  set(A.rushF.frequency, 120 + 900 * p.speedN, 0.3);
  set(A.humG.gain, 0.02 * p.thrust + 0.035 * p.speedN, 0.3); set(A.humO.frequency, 55 * (1 + 0.5 * p.speedN), 0.4);
  set(A.surfG.gain, 0.28 * p.water, 1.2);
  set(A.crkG.gain, 0.016 * p.life * (1 - p.day) * (1 - p.cold), 1.5);
  set(A.birdBus.gain, 0.9 * p.life * p.day, 1.0);
}

function audioStart() {
  if (AU.A) { AU.A.ctx.resume && AU.A.ctx.resume(); return; }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    const ctx = new Ctx(); AU.A = audioBuild(ctx); AU.on = true;
    AU.A.nextChord = ctx.currentTime + 0.1; AU.A.nextBell = ctx.currentTime + 4;
    AU.A.master.gain.setTargetAtTime(AU.muted ? 0 : AU.vol, ctx.currentTime, 1.5);
  } catch (e) { console.warn('audio unavailable', e); }
}
function audioMute(m) { AU.muted = m; if (AU.A) AU.A.master.gain.setTargetAtTime(m ? 0 : AU.vol, AU.A.ctx.currentTime, 0.15); }
function audioFrame(p) { if (AU.on && AU.A.ctx.state === 'running') audioTick(AU.A, AU.A.ctx.currentTime, p); }
function audioCue(kind) {
  if (!AU.on) return; const A = AU.A, t = A.ctx.currentTime + 0.02;
  if (kind === 'relic') sfxDiscover(A, t, true); else if (kind === 'town') sfxDiscover(A, t, false);
  else if (kind === 'gate') { sfxSweep(A, t); sfxDiscover(A, t + 0.5, true); } else if (kind === 'tick') sfxTick(A, t);
}
