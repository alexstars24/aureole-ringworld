// Animal voices, synthesised (no recordings): the first sounds of the Band. Woolbacks low
// now and then; driftwings call, a long falling whistle from high up. Each voice is placed by
// distance (gain and a little air: high frequencies fade with range) and direction (stereo).
// For laptop speakers the woolback's voice keeps its energy above 150 Hz in the formants.

export interface Voice { kind: 'woolback' | 'driftwing'; dist: number; pan: number; pitch: number }

/** make: for tests, an OfflineAudioContext to render into */
export function createSound(make?: () => BaseAudioContext) {
  let ctx: any = null, master: GainNode, wet: GainNode, surface: BiquadFilterNode;
  let immersed = false,volume=1;
  const start = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = make ? make() : new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.7;
    surface = ctx.createBiquadFilter(); surface.type = 'lowpass'; surface.Q.value = .6;
    surface.frequency.value = Math.min(20000,ctx.sampleRate*.47); master.connect(surface); surface.connect(ctx.destination);
    // a short feedback echo for open country: a hint of space without a reverb impulse
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.23;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    wet = ctx.createGain(); wet.gain.value = 0.35;
    wet.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
  };

  /** route a source through distance and direction */
  const place = (src: AudioNode, v: Voice, level: number, t: number) => {
    const c: BaseAudioContext = ctx;
    const g = c.createGain(); g.gain.value = level / (1 + v.dist / 18);
    const air = c.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = Math.max(900, 9000 / (1 + v.dist / 120));
    const pan = c.createStereoPanner(); pan.pan.value = Math.max(-1, Math.min(1, v.pan));
    src.connect(air); air.connect(g); g.connect(pan); pan.connect(master);
    const send = c.createGain(); send.gain.value = Math.min(1, 0.3 + v.dist / 300); g.connect(send); send.connect(wet);
    void t;
  };

  const woolback = (v: Voice) => {
    const c: BaseAudioContext = ctx, t = c.currentTime + 0.02, dur = 1.1 + Math.random() * 0.9;
    const f0 = 118 * v.pitch;
    const osc = c.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0 * 0.92, t);
    osc.frequency.linearRampToValueAtTime(f0 * 1.06, t + dur * 0.3);
    osc.frequency.linearRampToValueAtTime(f0 * 0.82, t + dur);
    const vib = c.createOscillator(); vib.frequency.value = 5.5; const vg = c.createGain(); vg.gain.value = f0 * 0.015; vib.connect(vg); vg.connect(osc.frequency);
    // a nasal "mmmooh": formants that open and close
    const sum = c.createGain(); sum.gain.value = 1;
    for (const [f, q, k] of [[380, 6, 1], [720, 7, 0.6], [2400, 9, 0.12]] as const) {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
      bp.frequency.setValueAtTime(f * 0.7, t); bp.frequency.linearRampToValueAtTime(f, t + dur * 0.35); bp.frequency.linearRampToValueAtTime(f * 0.8, t + dur);
      const gk = c.createGain(); gk.gain.value = k; osc.connect(bp); bp.connect(gk); gk.connect(sum);
    }
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 140; sum.connect(hp);
    const env = c.createGain(); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + 0.12);
    env.gain.setValueAtTime(1, t + dur * 0.7); env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    hp.connect(env); place(env, v, 1.6, t);
    osc.start(t); vib.start(t); osc.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  };

  const driftwing = (v: Voice) => {
    const c: BaseAudioContext = ctx, t = c.currentTime + 0.02;
    // two or three falling notes with a warble, the last one long
    const n = 2 + (Math.random() < 0.5 ? 1 : 0);
    let at = t;
    for (let k = 0; k < n; k++) {
      const last = k === n - 1, dur = last ? 1.4 : 0.35, f = (1250 - k * 90) * v.pitch;
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * (last ? 0.62 : 0.85), at + dur);
      const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(f * 2.01, at); o2.frequency.exponentialRampToValueAtTime(f * 2.01 * (last ? 0.62 : 0.85), at + dur);
      const w = c.createOscillator(); w.frequency.value = 23; const wg = c.createGain(); wg.gain.value = f * 0.02; w.connect(wg); wg.connect(o.frequency);
      const g2 = c.createGain(); g2.gain.value = 0.25; o2.connect(g2);
      const env = c.createGain(); env.gain.setValueAtTime(0, at); env.gain.linearRampToValueAtTime(1, at + 0.04);
      env.gain.setValueAtTime(1, at + dur * 0.5); env.gain.exponentialRampToValueAtTime(0.001, at + dur);
      o.connect(env); g2.connect(env); place(env, v, 0.5, at);
      for (const x of [o, o2, w]) { x.start(at); x.stop(at + dur + 0.05); }
      at += dur + 0.12;
    }
  };

  return {
    start,
    // These sources and their hillside echoes are in the air. Ease them together
    // across the interface, with a little hysteresis for a bobbing listener.
    volume(value:number){
      if(!ctx||volume===value)return;volume=value;
      master.gain.setTargetAtTime(volume*(immersed?.22:.7),ctx.currentTime,.09);
    },
    visibility(hidden:boolean){if(ctx&&!make){if(hidden)void ctx.suspend();else void ctx.resume();}},
    listenerDepth(metres: number) {
      if (!ctx) return;
      const next = metres > (immersed ? .025 : .12);
      if (next === immersed) return;
      immersed = next;
      surface.frequency.setTargetAtTime(next ? 530 : Math.min(20000,ctx.sampleRate*.47),ctx.currentTime,.07);
      master.gain.setTargetAtTime(volume*(next ? .22 : .7),ctx.currentTime,.09);
    },
    context: () => ctx as BaseAudioContext,
    get running() { return !!ctx && ctx.state === 'running'; },
    play(v: Voice) { if (!ctx || (!make && ctx.state !== 'running')) return; (v.kind === 'woolback' ? woolback : driftwing)(v); },
  };
}
