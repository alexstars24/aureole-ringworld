// The player's body and movement, in strip coordinates (s along the ring, z across, h up).
// Spin gravity points straight down in the unrolled strip, so movement here is ordinary
// platformer physics; the renderer bends the result onto the ring. No drawing in this file.
//
// Free flight supplies a separate force law; gravity and gliding use update().
import { blueIce } from '../ring/formations.ts';
import {findLedge,overLedge,type Ledge} from './ledge.ts';

export type Mode = 'ground' | 'air' | 'glide' | 'swim' | 'climb' | 'mantle' | 'flight' | 'ride';

export interface World {
  /** ground height under (s, z), including the fine relief; with the body's height h, also what it
   *  stands on above the ground (a bridge deck) when it is at or above it */
  ground(s: number, z: number, h?: number): number;
  current?(s:number,z:number,h:number,depth:number):{s:number;z:number};
  platform?(s:number,z:number,h:number):number;
  soffit?(s:number,z:number,h:number):number;
  /** signed clearance to nearest solid surface (terrain, sky islands, masonry, buildings); <= 0 inside solid */
  solidGap?(s:number,z:number,h:number):number;
  /** water surface height at (s, z) (below the ground where there is no water) */
  water(s: number, z: number): number;
  circ: number;
  halfWidth: number;
  /** push a body of radius r at (s, z) out of solid things (houses); returns the new (s, z) */
  collide?(s: number, z: number, r: number, h: number, fromS:number, fromZ:number): [number, number];
}

export interface Input {
  /** movement wanted, relative to the camera: x right, y forward, each -1..1 */
  moveX: number; moveY: number;
  /** camera heading (radians, 0 = +s, toward +z positive) */
  camYaw: number;
  sprint: boolean; walk: boolean;
  jump: boolean;          // held
  jumpPressed: boolean;   // this frame
  down: boolean;          // dive or let go
  downPressed?: boolean;  // a fresh descent can follow key-up between simulation frames
  reel?: boolean; slack?: boolean; pitch?: number;
}

export interface RopePoint {
  s: number; z: number; h: number;
  /** Previous position for Verlet integration */
  ps: number; pz: number; ph: number;
}

export interface GrappleState {
  phase: 'flying' | 'attached' | 'retracting';
  /** Anchor point in strip coordinates */
  as: number; az: number; ah: number;
  /** Current hook tip position in strip coordinates */
  ts: number; tz: number; th: number;
  /** PBD rope particle chain from anchor (index 0) to player hand (last index) */
  chain: RopePoint[];
  /** Total rope length (m) */
  length: number;
  /** Maximum rope length (m) */
  maxLength: number;
  /** Whether the cast hit a solid anchor */
  willAttach: boolean;
}

export const GRAPPLE = {
  maxLength: 150,
  minLength: 2.5,
  launchSpeed: 240,
  retractSpeed: 260,
  reelSpeed: 15,
  slackSpeed: 12,
  swingAccel: 11.5,
  maxSwingSpeed: 38,
  handHeight: 1.35,
  chainSegs: 14,
  ropeRadius: 0.08,
} as const;

export const idleInput:Readonly<Input>={
  moveX:0, moveY:0, camYaw:0, sprint:false, walk:false, jump:false, jumpPressed:false, down:false,
};

type TravelEvent = 'jump' | 'open-wing' | 'enter-water' | 'hard-landing' | 'grapple-latch';

export const P = {
  // A short push off, followed by an even stride. Release brakes faster than acceleration.
  walk: 1.7, run: 4.7, sprint: 6.5, dash: 8.6, dashTime: 0.21, accel: 39, airAccel: 9.6, landKeep: 0.91,
  jumpV: 4.8, gravity: 13, waterJumpV: 5.0,
  swim: 1.7, swimFast: 2.7, swimDepth: 1.25, diveSpeed: 1.7, bedClearance: .30,
  climb: 2.08, climbSlope: 1.0, climbExit: 0.65,
  glideFwd: 20.5, glideSink: 1.24, trimSink: .78,
  eye: 1.59,
  stamina: 100, regen: 14, regenDelay: 1.6,
  cost: { dash: 2, sprint: 2.6, climb: 2.2, climbJump: 5, swimFast: 9 },
  hardLanding: 17,
};

// Integrate a constant push up to the target speed, then coast for the rest
// of the step. Braking distance must not depend on display refresh rate.
function stride(body:{vs:number;vz:number},s:number,z:number,rate:number,dt:number){
  const ds=s-body.vs,dz=z-body.vz,seconds=Math.hypot(ds,dz)/rate;
  const fraction=seconds>dt?dt/seconds:1;
  const ramp=.5*Math.min(dt,seconds);
  body.vs+=ds*fraction;body.vz+=dz*fraction;
  return {s:body.vs*dt-ds*fraction*ramp,z:body.vz*dt-dz*fraction*ramp};
}

export function createPlayer(w: World, s0: number, z0: number) {
  const st = {
    s: s0, z: z0, h: w.ground(s0, z0),
    vs: 0, vz: 0, vh: 0,
    yaw: 0,               // facing
    mode: 'ground' as Mode,
    stamina: P.stamina, sinceSpend: 0, exhausted: false,
    speed: 0,             // horizontal speed, for animation
    stagger: 0,           // seconds left of a hard landing
    landed: 0,            // seconds since touching down (for the landing pose)
    climbPhase: 0, climbSlope: 0, groundS: 0, groundZ: 0,
    submerged: 0,         // metres below the ordinary surface-swim position
    bank:0, pull:0, tuck:0, handHeight:0, handReach:0, trim:0,
    dash: 0,              // seconds left of the sprint's opening burst
    grapple: null as GrappleState | null,
    events: [] as TravelEvent[],
  };
  const wrap = (s: number) => ((s % w.circ) + w.circ) % w.circ;
  const ringDelta = (ds: number) => ds - Math.round(ds / w.circ) * w.circ;
  const slopeAt = (s: number, z: number, h?: number) => {
    // A height probe beyond the edge of a walkway sees the valley below,
    // not a grade that should slide the traveller off a perfectly flat deck.
    if(h!==undefined && Math.abs(h-(w.platform?.(s,z,h)??-Infinity))<.033)return {gs:0,gz:0,m:0};
    const e = 0.8;
    // A missing neighbour is the edge of a support, not an infinite slope.
    const gradient=(a:number,b:number)=>Number.isFinite(a-b)?(a-b)/(2*e):0;
    const gs=gradient(w.ground(s+e,z,h),w.ground(s-e,z,h));
    const gz=gradient(w.ground(s,z+e,h),w.ground(s,z-e,h));
    return { gs, gz, m: Math.hypot(gs, gz) };
  };
  const spend = (amount: number) => {
    if (st.exhausted) return false;
    st.stamina = Math.max(0, st.stamina - amount); st.sinceSpend = 0;
    if (st.stamina <= 0) st.exhausted = true;
    return true;
  };
  const recover = (dt: number, rate: number) => {
    if (st.sinceSpend <= P.regenDelay) return;
    st.stamina = Math.min(P.stamina, st.stamina + rate * dt);
    if (st.stamina > 25) st.exhausted = false;
  };
  const turnToward = (target: number, rate: number, dt: number) => {
    let d = target - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    st.yaw += Math.max(-rate * dt, Math.min(rate * dt, d));
  };
  const setMode = (m: Mode) => {
    if(st.mode===m)return;
    // The impulse survives take-off, not the ground-only burst timer.
    if(m!=='ground')st.dash=0;
    // Only mode changes that conflict with holding a rope detach it; vaulting (mantle) keeps the rope attached.
    if(st.grapple&&(m==='swim'||m==='climb'||m==='flight'||m==='ride'||m==='glide')){
      if(m!=='glide'||st.grapple.phase==='attached')st.grapple=null;
    }
    st.mode=m;
  };
  function ballisticStep(dt:number){
    const initial=st.vh;
    st.vh=Math.max(-40,initial-P.gravity*dt);
    st.h+=(initial+st.vh)*.5*dt;
  }

  let descentHeldOnArrival = false;
  const enterWater = (surface: number, down: boolean) => {
    descentHeldOnArrival = down; st.submerged = 0;
    st.h = surface - P.swimDepth; st.vh = 0;
    const drag = Math.min(1, P.swimFast / (Math.hypot(st.vs, st.vz) || 1));
    st.vs *= drag; st.vz *= drag; setMode('swim');st.events.push('enter-water');
  };

  let sprintWas = false,jumpBuffer=0,coyote=0,gripDelay=0,deploy=0,reachTime=0;
  let ledge:Ledge|null=null;
  function initRopeChain(as: number, az: number, ah: number, hs: number, hz: number, hh: number): RopePoint[] {
    const N = GRAPPLE.chainSegs;
    const pts: RopePoint[] = [];
    const ds = ringDelta(hs - as), dz = hz - az, dh = hh - ah;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const s = wrap(as + ds * u), z = az + dz * u, h = ah + dh * u;
      pts.push({ s, z, h, ps: s, pz: z, ph: h });
    }
    return pts;
  }
  function launchGrapple(target: { s: number; z: number; h: number }, willAttach: boolean) {
    const ph = st.h + GRAPPLE.handHeight;
    const as = wrap(target.s);
    st.grapple = {
      phase: 'flying',
      as, az: target.z, ah: target.h,
      ts: st.s, tz: st.z, th: ph,
      chain: [],
      length: GRAPPLE.maxLength,
      maxLength: GRAPPLE.maxLength,
      willAttach,
    };
  }
  // Forward finite difference uses 3 queries instead of 6 (2x faster with same surface normal accuracy)
  function solidNormal(s: number, z: number, h: number, d0: number): [number, number, number] {
    const gap = w.solidGap!;
    const e = 0.14;
    const gs = gap(wrap(s + e), z, h) - d0;
    const gz = gap(s, z + e, h) - d0;
    const gh = gap(s, z, h + e) - d0;
    const len = Math.hypot(gs, gz, gh);
    if (len < 1e-4) return [0, 0, 1];
    return [gs / len, gz / len, gh / len];
  }
  function pushOutOfSolid(p: RopePoint, clearance: number) {
    const gap = w.solidGap!;
    const d = gap(p.s, p.z, p.h);
    if (d >= clearance) return;
    const [ns, nz, nh] = solidNormal(p.s, p.z, p.h, d);
    const push = Math.min(0.85, clearance - d + 0.02);
    p.s = wrap(p.s + ns * push);
    p.z += nz * push;
    p.h += nh * push;
    // Surface friction kills Verlet bounce/jitter when resting against solid rock or stairs
    p.ps = wrap(p.s - ringDelta(p.s - p.ps) * 0.25);
    p.pz = p.z - (p.z - p.pz) * 0.25;
    p.ph = p.h - (p.h - p.ph) * 0.25;
  }
  /** Advance the PBD Verlet rope chain once per frame (fast: ~100 SDF queries total). */
  function solveRopeChain(g: GrappleState, dt: number, handS: number, handZ: number, handH: number): number {
    const chain = g.chain;
    const N = chain.length - 1;
    if (N < 1) return 0;

    // 1. Snapshot safe pre-step positions BEFORE Verlet & distance relaxation for CCD anti-tunneling
    const prevS = chain.map(p => p.s);
    const prevZ = chain.map(p => p.z);
    const prevH = chain.map(p => p.h);

    // Pin endpoints: anchor at 0, player hand at N
    chain[0].s = chain[0].ps = g.as;
    chain[0].z = chain[0].pz = g.az;
    chain[0].h = chain[0].ph = g.ah;
    chain[N].s = chain[N].ps = handS;
    chain[N].z = chain[N].pz = handZ;
    chain[N].h = chain[N].ph = handH;

    // 2. Verlet integration with heavy-rope damping and displacement clamp
    const damp = 0.84;
    const grav = P.gravity * 0.55 * dt * dt;
    const maxStep = 0.35;
    for (let i = 1; i < N; i++) {
      const p = chain[i];
      let vs = ringDelta(p.s - p.ps) * damp;
      let vz = (p.z - p.pz) * damp;
      let vh = (p.h - p.ph) * damp - grav;
      const magV = Math.hypot(vs, vz, vh);
      if (magV > maxStep) {
        const k = maxStep / magV;
        vs *= k; vz *= k; vh *= k;
      }
      p.ps = p.s; p.pz = p.z; p.ph = p.h;
      p.s = wrap(p.s + vs);
      p.z += vz;
      p.h += vh;
    }

    // 3. Lightweight 4-iteration PBD distance + solid surface + CCD anti-tunneling solver
    const restSeg = g.length / N;
    const rad = GRAPPLE.ropeRadius;
    const hasSolid = !!w.solidGap;
    const iters = 4;
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < N; i++) {
        const a = chain[i], b = chain[i + 1];
        const ds = ringDelta(b.s - a.s), dz = b.z - a.z, dh = b.h - a.h;
        const d = Math.hypot(ds, dz, dh);
        if (d > restSeg && d > 1e-5) {
          const diff = (d - restSeg) / d;
          const wa = i === 0 ? 0 : 0.5;
          const wb = i + 1 === N ? 0 : 0.5;
          const wsum = wa + wb;
          if (wsum > 0) {
            const ka = (wa / wsum) * diff, kb = (wb / wsum) * diff;
            a.s = wrap(a.s + ds * ka); a.z += dz * ka; a.h += dh * ka;
            b.s = wrap(b.s - ds * kb); b.z -= dz * kb; b.h -= dh * kb;
          }
        }
      }
      if (hasSolid) {
        const gap = w.solidGap!;
        // Particle CCD: if a particle crossed a thin shell (like a hollow copper dome) from prev -> cur,
        // clamp it back to the outside face instead of letting it tunnel into the hollow interior.
        for (let i = 1; i < N; i++) {
          const p = chain[i];
          const mds = ringDelta(p.s - prevS[i]), mdz = p.z - prevZ[i], mdh = p.h - prevH[i];
          const moveL = Math.hypot(mds, mdz, mdh);
          if (moveL > 0.08) {
            const steps = Math.min(8, Math.ceil(moveL / 0.14));
            for (let k = 1; k <= steps; k++) {
              const u = k / steps;
              const qs = wrap(prevS[i] + mds * u), qz = prevZ[i] + mdz * u, qh = prevH[i] + mdh * u;
              if (gap(qs, qz, qh) < rad) {
                const uSafe = (k - 1) / steps;
                p.s = wrap(prevS[i] + mds * uSafe);
                p.z = prevZ[i] + mdz * uSafe;
                p.h = prevH[i] + mdh * uSafe;
                p.ps = p.s; p.pz = p.z; p.ph = p.h;
                break;
              }
            }
          }
          pushOutOfSolid(p, rad);
        }

        // Single-pass sub-segment wall check on iteration 1 (leaves 2 distance passes to smooth out kinks)
        if (it === 1) {
          for (let i = 0; i < N; i++) {
            const a = chain[i], b = chain[i + 1];
            const sds = ringDelta(b.s - a.s), sdz = b.z - a.z, sdh = b.h - a.h;
            const segL = Math.hypot(sds, sdz, sdh);
            if (segL < 0.16) continue;
            const subN = segL > 1.2 ? 4 : 2;
            for (let k = 1; k < subN; k++) {
              const f = k / subN;
              const ms = wrap(a.s + sds * f);
              const mz = a.z + sdz * f;
              const mh = a.h + sdh * f;
              const md = gap(ms, mz, mh);
              if (md >= rad * 0.85) continue;

              const [ns, nz, nh] = solidNormal(ms, mz, mh, md);
              const crossDot = Math.abs((sds * ns + sdz * nz + sdh * nh) / segL);
              if (Math.abs(nh) < 0.55 && crossDot > 0.3) {
                let crestH = -Infinity;
                for (let lift = 0.35; lift <= 2.8; lift += 0.35) {
                  if (gap(ms, mz, mh + lift) >= rad) {
                    crestH = mh + lift + 0.05;
                    break;
                  }
                }
                if (crestH > -Infinity) {
                  const dy = Math.min(0.6, (crestH - mh) * 0.75);
                  if (i > 0) { a.h += dy * (1 - f * 0.35); a.ph = a.h; }
                  if (i + 1 < N) { b.h += dy * (0.65 + f * 0.35); b.ph = b.h; }
                  break;
                }
              }

              const push = Math.min(0.55, rad - md + 0.02);
              if (i > 0) {
                const wa = 1 - f;
                a.s = wrap(a.s + ns * push * wa); a.z += nz * push * wa; a.h += nh * push * wa;
                a.ps = a.s; a.pz = a.z; a.ph = a.h;
              }
              if (i + 1 < N) {
                const wb = f;
                b.s = wrap(b.s + ns * push * wb); b.z += nz * push * wb; b.h += nh * push * wb;
                b.ps = b.s; b.pz = b.z; b.ph = b.h;
              }
              break;
            }
          }
        }
      }
    }

    // Final light surface projection guarantees interior particles stay clear of solid geometry
    if (hasSolid) {
      for (let i = 1; i < N; i++) pushOutOfSolid(chain[i], rad);
    }

    chain[0].s = g.as; chain[0].z = g.az; chain[0].h = g.ah;
    chain[N].s = handS; chain[N].z = handZ; chain[N].h = handH;
    let total = 0;
    for (let i = 0; i < N; i++) {
      const a = chain[i], b = chain[i + 1];
      total += Math.hypot(ringDelta(b.s - a.s), b.z - a.z, b.h - a.h);
    }
    return total;
  }
  /** Find the effective swing pivot (nearest solid-contacting chain particle, or the anchor itself)
   *  and the locked rope length upstream of it so pendulum tension is crisp and undamped. */
  function effectivePivot(g: GrappleState) {
    const chain = g.chain;
    const N = chain.length - 1;
    let pivotIdx = 0;
    if (w.solidGap && N >= 2) {
      const thresh = GRAPPLE.ropeRadius + 0.08;
      for (let i = N - 1; i >= 1; i--) {
        const p = chain[i];
        if (w.solidGap(p.s, p.z, p.h) <= thresh) {
          pivotIdx = i;
          break;
        }
      }
    }
    let locked = 0;
    for (let i = 0; i < pivotIdx; i++) {
      const a = chain[i], b = chain[i + 1];
      locked += Math.hypot(ringDelta(b.s - a.s), b.z - a.z, b.h - a.h);
    }
    const pv = chain[pivotIdx] ?? { s: g.as, z: g.az, h: g.ah };
    return { s: pv.s, z: pv.z, h: pv.h, locked };
  }
  function releaseGrapple() {
    st.grapple = null;
  }
  function resetMotion(){
    ledge=null;st.pull=st.tuck=0;st.grapple=null;
    jumpBuffer=coyote=gripDelay=deploy=reachTime=0;sprintWas=descentHeldOnArrival=false;
    Object.assign(st,{speed:0,vs:0,vz:0,vh:0,mode:'ground',submerged:0,bank:0,trim:0,stagger:0,dash:0,
      climbPhase:0,groundS:0,groundZ:0,climbSlope:0,landed:1});st.events.length=0;
  }
  function glide(dt:number,inp:Input){
    const yaw=st.yaw,forward=Math.max(0,inp.moveY),brake=Math.max(0,-inp.moveY);
    const relS=st.vs, relZ=st.vz;
    const speed=Math.hypot(relS,relZ);
    // Heading follows the airframe, not the eye. Fast banks have a
    // larger radius and bleed speed. The same limit applies after a fold.
    if(speed>.4)st.yaw+=Math.atan2(relZ*Math.cos(yaw)-relS*Math.sin(yaw),relS*Math.cos(yaw)+relZ*Math.sin(yaw));
    // The same axis as walking. Forward settles the wing into a long
    // glide, back cups it for a short approach. Looking down on its own
    // never dives. A steep forward aim spends height for speed.
    const dive=forward*Math.max(0,Math.min(1,(-(inp.pitch??0)-.54)/.82));
    const stretch=forward*Math.max(0,Math.min(1,(speed-13)/4))*
      Math.max(0,1-4*dive)*(1-Math.abs(inp.moveX));
    st.trim+=(stretch-st.trim)*(1-Math.exp(-dt*(stretch>st.trim?1.7:6)));
    const before=st.yaw;
    turnToward(inp.camYaw+inp.moveX*.91,Math.min(3.1,(23+7*brake-13*st.trim)/Math.max(speed,1)),dt);
    const rate=(st.yaw-before)/Math.max(.0001,dt);
    st.bank+=(rate*.32-st.bank)*(1-Math.exp(-5*dt));
    const target=17+(P.glideFwd-17)*forward-8.5*brake+dive*14.5;
    // Stall first, then build lift. Only gravity and the fall already
    // in progress can pay for horizontal acceleration; never create
    // kinetic energy by repeatedly opening and closing the wing.
    const sink=P.glideSink+(P.trimSink-P.glideSink)*st.trim+dive*dive*11+brake*1.25+Math.abs(st.bank)*1.12;
    const stall=Math.max(0,1-speed/16);
    const down=Math.min(-st.vh+P.gravity*dt*.85,Math.max(.65,-st.vh+(sink+stall*8+3.6*dive+st.vh)*(1-Math.exp(-dt*3.3))));
    const drop=dt*(down-st.vh)*.5;
    const work=Math.max(0,speed*speed+st.vh*st.vh+2*P.gravity*drop-down*down);
    const want=speed+(target-speed)*(1-Math.exp(-dt*(1.6+2.2*brake)));
    const next=Math.min(want,speed+dt*14,Math.sqrt(work))*Math.exp(-dt*Math.abs(st.bank)*.11);
    st.vs=Math.cos(st.yaw)*next;st.vz=Math.sin(st.yaw)*next;st.vh=-down;
    st.h-=drop;
  }

  // Both folded and open wings cross the same ground, decks and water.
  function advanceAndLand(dt:number,incomingH:number,down:boolean) {
    st.s=wrap(st.s+st.vs*dt);st.z+=st.vz*dt;
    const g = w.ground(st.s, st.z, Math.max(incomingH,st.h)), surf = w.water(st.s, st.z);
    if (surf - g > P.swimDepth + 0.2 && st.h < surf - P.swimDepth) { enterWater(surf, down); return; }
    if (st.h <= g) {
      if (st.vh < -P.hardLanding) { st.stagger = .21; st.events.push('hard-landing'); }
      st.h = g; st.vh = 0; st.landed = 0; deploy=0;setMode('ground');
      const keep=Math.min(P.landKeep, (P.dash+2)/(Math.hypot(st.vs,st.vz)||1)); st.vs *= keep; st.vz *= keep;   // the legs take the landing
    }
  }

  // Simulation probes and live controls use the same step size. A press belongs
  // to the first step only; a landing or wing cue survives the whole frame.
  function update(dt:number,input:Input){
    st.events.length=0;
    const totalDt=Math.min(dt,.1);
    let remaining=totalDt, held=input;
    while(remaining>1e-8){
      const step=Math.min(remaining,1/60,Math.max(1/180,.28/Math.max(1,st.speed)));
      advance(step,held);
      remaining-=step;
      if(remaining>1e-8 && (held.jumpPressed||held.downPressed)){
        held={...input,jumpPressed:false,downPressed:false};
      }
    }
    // Solve the PBD rope chain ONCE per frame (not per 1/180 s substep) for zero FPS drop
    if(st.grapple?.phase==='attached'){
      solveRopeChain(st.grapple,totalDt,st.s,st.z,st.h+GRAPPLE.handHeight);
    }
  }
  function advance(dt:number,inp:Input){
    // A descending step can cross a tabletop or a bridge deck in one frame. Query
    // support from the incoming side rather than from already inside the object.
    const incomingH = st.h,fromS=st.s,fromZ=st.z;
    let feed:ReturnType<typeof effectivePivot>|undefined;
    gripDelay=Math.max(0,gripDelay-dt);
    if(st.mode!=='climb')reachTime=0;

    // Resolve the hook before interpreting the same frame’s movement.
    if(st.grapple){
      const g=st.grapple;
      const handH=st.h+GRAPPLE.handHeight;
      if(g.phase==='flying'){
        const ds=ringDelta(g.as-g.ts),dz=g.az-g.tz,dh=g.ah-g.th;
        const rem=Math.hypot(ds,dz,dh),step=GRAPPLE.launchSpeed*dt;
        if(rem<=step+.05){
          g.ts=g.as;g.tz=g.az;g.th=g.ah;
          const span=Math.hypot(ringDelta(st.s-g.as),st.z-g.az,handH-g.ah);
          if(g.willAttach&&span<=g.maxLength+4){
            g.phase='attached';
            g.length=Math.max(GRAPPLE.minLength,Math.min(g.maxLength,span));
            g.chain=initRopeChain(g.as,g.az,g.ah,st.s,st.z,handH);
            if(st.mode==='glide')st.mode='air';
            st.events.push('grapple-latch');
          }else{
            g.phase='retracting';
          }
        }else{
          g.ts=wrap(g.ts+ds/rem*step);g.tz+=dz/rem*step;g.th+=dh/rem*step;
        }
      }else if(g.phase==='retracting'){
        const ds=ringDelta(st.s-g.ts),dz=st.z-g.tz,dh=handH-g.th;
        const rem=Math.hypot(ds,dz,dh),step=GRAPPLE.retractSpeed*dt;
        if(rem<=Math.max(2.5,step)){
          st.grapple=null;
        }else{
          g.ts=wrap(g.ts+ds/rem*step);g.tz+=dz/rem*step;g.th+=dh/rem*step;
        }
      }else if(g.phase==='attached'){
        if(inp.slack)g.length=Math.min(g.maxLength,g.length+GRAPPLE.slackSpeed*dt);
        if(inp.reel&&!(w.soffit&&st.h>=w.soffit(st.s,st.z,st.h)-1.95)){
          const pv=effectivePivot(g);
          // A new bend may lock more line than expected. Reeling must never add line.
          const minAllowed=pv.locked+GRAPPLE.minLength;
          if(g.length>minAllowed)g.length=Math.max(minAllowed,g.length-GRAPPLE.reelSpeed*dt);
          if(st.mode==='ground'&&pv.h>handH+.3){
            const freeLen=Math.max(GRAPPLE.minLength,g.length-pv.locked);
            const span=Math.hypot(ringDelta(st.s-pv.s),st.z-pv.z,handH-pv.h);
            if(span>=freeLen-.25){
              setMode('air');
              st.vh=Math.max(st.vh,2.5);
            }
          }
        }
      }
    }

    // A fresh jump press changes the wing only in air. Keep short-step
    // coyote jumps and buffered landings; never detach on a failed opening.
    const canOpen=st.mode==='air'&&(inp.jumpPressed||deploy>0)&&
      st.h-Math.max(w.ground(st.s,st.z,st.h),w.water(st.s,st.z))>1.15;
    const wing=inp.jumpPressed&&(st.mode==='glide'||canOpen||st.mode==='air'&&st.vh>0);
    jumpBuffer=wing?0:inp.jumpPressed?.126:Math.max(0,jumpBuffer-dt);
    coyote=st.mode==='ground'?.114:Math.max(0,coyote-dt);
    if(st.mode!=='glide'){st.bank*=Math.exp(-dt*8);st.trim=0;}
    deploy=Math.max(0,deploy-dt);
    if(wing&&st.mode==='glide'){
      coyote=deploy=0;setMode('air');
    }else if(wing){
      // Allow a rising jumper to clear the lip before the wing opens.
      coyote=0;deploy=.32;
    }
    if(deploy&&canOpen){
      st.yaw=Math.hypot(st.vs,st.vz)>.65?Math.atan2(st.vz,st.vs):inp.camYaw;
      st.vh=Math.min(-.65,st.vh);
      setMode('glide');st.events.push('open-wing');jumpBuffer=coyote=deploy=0;
    }
    if(st.mode==='air' && coyote>0 && jumpBuffer>0){
      st.vh=P.jumpV;st.events.push('jump');coyote=jumpBuffer=0;
    }
    st.sinceSpend += dt; st.landed += dt;
    if (st.stagger > 0) st.stagger -= dt;
    // wanted direction on the strip, from the camera's heading
    const mx = inp.moveX, my = inp.moveY, mag = Math.min(1, Math.hypot(mx, my));
    const cy = Math.cos(inp.camYaw), sy = Math.sin(inp.camYaw);
    // forward = (cos, sin) in (s, z); right = (-sin, cos)
    let ws = (cy * my - sy * mx), wz = (sy * my + cy * mx);
    const wl = Math.hypot(ws, wz) || 1; ws /= wl; wz /= wl;

    const surface=st.mode==='swim'&&st.submerged<.06&&!inp.down;
    if(mag>.35&&(st.mode==='ground'&&inp.jumpPressed||surface&&(inp.jumpPressed||inp.jump))){
      ledge=findLedge(w,st,surface,ws,wz,Math.max(0,st.vs*ws+st.vz*wz));
      if(ledge){
        setMode('mantle');st.pull=0;st.yaw=Math.atan2(wz,ws);
        st.submerged=st.dash=0;
        st.groundS=st.groundZ=0;
      }
    }
    if(st.mode==='mantle'&&ledge){
      // Consume the vault press, but carry a fresh jump over the last step.
      if(st.pull===0)jumpBuffer=0;
      coyote=deploy=0;
      st.pull=Math.min(1,st.pull+dt/ledge.duration);
      const p=overLedge(ledge,st.pull);
      const ds=p.s-st.s;
      st.vs=(ds-Math.round(ds/w.circ)*w.circ)/dt;st.vz=(p.z-st.z)/dt;st.vh=(p.h-st.h)/dt;
      st.s=wrap(p.s);st.z=p.z;st.h=p.h;st.speed=Math.hypot(st.vs,st.vz);
      st.tuck=p.tuck;st.handHeight=p.handHeight;st.handReach=p.handReach;
      if(st.pull===1){
        const along=Math.max(0,ws*Math.cos(st.yaw)+wz*Math.sin(st.yaw));
        const exit=mag*along*Math.max(P.walk,Math.min(ledge.speed*.73,inp.walk?P.walk:P.run));
        ledge=null;st.landed=0;st.pull=st.tuck=0;setMode('ground');
        st.vh=0;st.vs=ws*exit;st.vz=wz*exit;st.speed=exit;
      }
      return;
    }

    switch (st.mode) {
      case 'ground': {
        const slope = slopeAt(st.s, st.z, st.h);
        st.groundS = slope.gs; st.groundZ = slope.gz; // same support (including decks) for both physics and posing
        // the sprint opens with a burst when the key goes down while moving
        if(mag<.1||inp.walk||!inp.sprint)st.dash=0;
        if (inp.sprint && !inp.walk && !sprintWas && mag > 0.3 && !st.exhausted && st.stamina > P.cost.dash) { spend(P.cost.dash); st.dash = P.dashTime; }
        st.dash = Math.max(0, st.dash - dt);
        let target = (inp.walk ? P.walk : inp.sprint && !st.exhausted ? P.sprint : P.run) * mag;
        if (inp.sprint && mag > 0.1 && target > P.run) { if (!spend(P.cost.sprint * dt)) target = P.run * mag; }
        if (st.dash > 0) target = Math.max(target, P.dash * mag);
        // A low vault has already taken priority over a steep climb.
        const into = ws * slope.gs + wz * slope.gz;
        if (!st.grapple && inp.jumpPressed && !inp.down && gripDelay<=0 && mag > 0.3 && slope.m > P.climbSlope && into > 0.6 && !st.exhausted) { jumpBuffer=coyote=0;setMode('climb'); st.vs = st.vz = 0; break; }
        // steep ground you are not climbing slides you down
        let ts = ws * target, tz = wz * target;
        // A planted boot holds. During a stride, shin-deep water
        // resists motion relative to the flow rather than the bank.
        const depth=w.water(st.s,st.z)-st.h;
        if(depth>.055&&mag>.05){
          const flow=w.current?.(st.s,st.z,st.h,depth*.5);
          const wet=Math.min(1,(depth-.055)/P.swimDepth);
          const drag=wet*(.38+.26*wet);
          ts+=(Math.min(1,mag*2)*(flow?.s??0)-ts)*drag;
          tz+=(Math.min(1,mag*2)*(flow?.z??0)-tz)*drag;
        }
        if (slope.m > P.climbSlope * 1.05) { ts -= slope.gs * 5 / slope.m; tz -= slope.gz * 5 / slope.m; }
        // Pressing across the current stride plants the outside foot. Ease
        // continuously through a right angle instead of flipping rates there.
        const cosine=(st.vs*ts+st.vz*tz)/Math.max(.001,st.speed*Math.hypot(ts,tz));
        const turn=Math.min(1,Math.max(0,(1-cosine)*.5));
        const brake=mag<.05?Math.max(1.65,Math.min(2.45,st.speed*.35)):1+.92*turn;
        // A foot slides over blue ice until the next edge bites. Walking
        // deliberately gives more purchase than attempting a sprint turn.
        const ice=blueIce(st.s,st.z);
        const grip=P.accel*(st.dash>0?3:brake);
        const travel=stride(st,ts,tz,grip*(1-ice)+ice*(inp.walk?14:mag<.05?3.68:6.45),dt);
        if(mag>.015)turnToward(Math.atan2(wz,ws),st.speed<.9?21:14+7*turn,dt);
        st.s=wrap(st.s+travel.s);st.z+=travel.z;
        const g2 = w.ground(st.s, st.z, st.h);
        const surface = w.water(st.s, st.z);
        if (surface - g2 > P.swimDepth + 0.2 && st.h <= surface - P.swimDepth + 0.3) { enterWater(surface, inp.down); break; }
        if(jumpBuffer>0){
          jumpBuffer=coyote=0;st.vh=P.jumpV;setMode('air');st.events.push('jump');
          ballisticStep(dt);break;
        }
        const leaving=st.h-g2>.6;
        if(leaving){setMode('air');st.vh=0;}else st.h=g2;
        if (st.grapple?.phase === 'attached') {
          const g = st.grapple;
          const handH = st.h + GRAPPLE.handHeight;
          const pv = effectivePivot(g);
          const ds = ringDelta(st.s - pv.s), dz = st.z - pv.z, dh = handH - pv.h;
          const dist = Math.hypot(ds, dz, dh);
          // Only an outward stride may borrow the remaining line. The hard
          // stop still applies, including the part wrapped around a corner.
          if(!inp.reel&&!inp.slack&&mag>.015&&ds*travel.s+dz*travel.z>0)feed=pv;
          // Complete the last supported stride before the pendulum takes over.
          if(leaving)break;
          const freeLen = Math.max(GRAPPLE.minLength, (feed?g.maxLength:g.length) - pv.locked);
          if (dist > freeLen && dist > 1e-4) {
            const corr = Math.min(dist - freeLen, 4);
            st.s = wrap(st.s - (ds / dist) * corr);
            st.z -= (dz / dist) * corr;
            const g3 = w.ground(st.s, st.z, st.h);
            // If the tether pulls the player past a cliff/parapet lip, transition cleanly to air swinging
            // instead of snapping st.h down to the valley floor below!
            if (st.h - g3 > 0.6 && st.h > g3) {
              setMode('air');
              st.vh = 0;
            } else {
              st.h = g3;
            }
            const vr = (st.vs * ds + st.vz * dz) / dist;
            if (vr > 0) { st.vs -= vr * (ds / dist); st.vz -= vr * (dz / dist); }
          }
        }
        recover(dt, P.regen);
        break;
      }
      case 'air': {
        if (st.grapple?.phase === 'attached') {
          const g = st.grapple;
          const handH0 = st.h + GRAPPLE.handHeight;
          const pv = effectivePivot(g);
          const freeLen = Math.max(GRAPPLE.minLength, g.length - pv.locked);
          const ds0 = ringDelta(st.s - pv.s), dz0 = st.z - pv.z, dh0 = handH0 - pv.h;
          const d0 = Math.hypot(ds0, dz0, dh0) || 1;
          const nx0 = ds0 / d0, ny0 = dz0 / d0, nz0 = dh0 / d0;

          // Gravity + tangential WASD swing pumping
          st.vh = Math.max(-42, st.vh - P.gravity * dt);
          if (mag > 0.05) {
            let ts = ws * mag, tz = wz * mag, th = 0;
            if (d0 >= freeLen - 0.5) {
              const dot = ts * nx0 + tz * ny0;
              ts -= dot * nx0; tz -= dot * ny0; th -= dot * nz0;
            }
            st.vs += ts * GRAPPLE.swingAccel * dt;
            st.vz += tz * GRAPPLE.swingAccel * dt;
            st.vh += th * GRAPPLE.swingAccel * dt;
          }
          // Active reel-in pull toward the effective pivot when holding R
          if (inp.reel && d0 >= freeLen - 0.5) {
            const inward = -(st.vs * nx0 + st.vz * ny0 + st.vh * nz0);
            const want = Math.max(0, GRAPPLE.reelSpeed * 0.85 - inward);
            const pull = want * (1 - Math.exp(-dt * 10));
            st.vs -= nx0 * pull; st.vz -= ny0 * pull; st.vh -= nz0 * pull;
          }
          const drag = Math.exp(-dt * 0.06);
          st.vs *= drag; st.vz *= drag; st.vh *= drag;
          const spd3 = Math.hypot(st.vs, st.vz, st.vh);
          if (spd3 > GRAPPLE.maxSwingSpeed) {
            const k = GRAPPLE.maxSwingSpeed / spd3;
            st.vs *= k; st.vz *= k; st.vh *= k;
          }

          st.s = wrap(st.s + st.vs * dt);
          st.z += st.vz * dt;
          st.h += st.vh * dt;

          // Enforce taut pendulum sphere constraint around the effective pivot
          // without pulling the player up through an overhead ceiling (soffit).
          const ds = ringDelta(st.s - pv.s), dz = st.z - pv.z, dh = (st.h + GRAPPLE.handHeight) - pv.h;
          const dist = Math.hypot(ds, dz, dh);
          if (dist > freeLen && dist > 1e-4) {
            const nx = ds / dist, ny = dz / dist, nz = dh / dist;
            const corr = Math.min(dist - freeLen, 8);
            st.s = wrap(st.s - nx * corr);
            st.z -= ny * corr;
            let candH = st.h - nz * corr;
            if (w.soffit && candH > incomingH) {
              const lim = w.soffit(fromS, fromZ, incomingH) - 1.87;
              if (candH > lim && incomingH <= lim + 0.15) {
                candH = Math.max(incomingH, lim);
                if (st.vh > 0) st.vh = 0;
              }
            }
            // Never let a downward rope pull push the player's feet below a raised house floor or deck
            const deckFloor = w.ground(st.s, st.z, Math.max(incomingH, st.h));
            if (candH < deckFloor) {
              candH = deckFloor;
              if (st.vh < 0) st.vh = 0;
            }
            st.h = candH;
            const vr = st.vs * nx + st.vz * ny + st.vh * nz;
            if (vr > 0) {
              st.vs -= vr * nx;
              st.vz -= vr * ny;
              st.vh -= vr * nz;
            }
          }
          const hSpd = Math.hypot(st.vs, st.vz);
          if (hSpd > 0.4) turnToward(Math.atan2(st.vz, st.vs), 7, dt);

          // Ground and water contact while swinging
          const gFloor = w.ground(st.s, st.z, Math.max(incomingH, st.h)), surf = w.water(st.s, st.z);
          if (surf - gFloor > P.swimDepth + 0.2 && st.h < surf - P.swimDepth) {
            st.grapple = null;
            enterWater(surf, inp.down);
            break;
          }
          if (st.h <= gFloor) {
            if (st.vh < -P.hardLanding) { st.stagger = .21; st.events.push('hard-landing'); }
            st.h = gFloor; st.vh = 0; st.landed = 0; deploy = 0; setMode('ground');
            const keep = Math.min(P.landKeep, (P.dash + 2) / (Math.hypot(st.vs, st.vz) || 1));
            st.vs *= keep; st.vz *= keep;
          }
          break;
        }
        // Limited thrust in the input direction, not an angular servo on
        // the entire velocity. A folded dive has very little steering authority.
        const launch=Math.hypot(st.vs,st.vz),limit=inp.sprint&&!st.exhausted?P.sprint:P.run;
        const drag=Math.exp(-dt*(launch>limit+.02?.31:.086));
        const impulse=mag*dt*P.airAccel*Math.min(1,limit/Math.max(1,launch));
        st.vs=st.vs*drag+ws*impulse;st.vz=st.vz*drag+wz*impulse;
        const speed=Math.hypot(st.vs,st.vz),cap=Math.max(limit,launch*drag);
        if(speed>cap){st.vs*=cap/speed;st.vz*=cap/speed;}
        if(speed>.33)turnToward(Math.atan2(st.vz,st.vs),6,dt);
        ballisticStep(dt);
        advanceAndLand(dt,incomingH,inp.down);
        break;
      }
      case 'glide': {
        glide(dt,inp);
        recover(dt,P.regen*.5);
        advanceAndLand(dt,incomingH,inp.down);
        break;
      }
      case 'swim': {
        jumpBuffer=coyote=deploy=0;
        const fast = inp.sprint && !st.exhausted && mag > 0.1 && spend(P.cost.swimFast * dt);
        const v = (fast ? P.swimFast : P.swim) * mag;
        const braking=mag<.05||st.vs*ws+st.vz*wz<0;
        const k = 1-Math.exp(-dt*(braking?7.9:4.81));
        const flow=w.current?.(st.s,st.z,st.h,st.submerged);
        st.vs += (ws*v+(flow?.s??0)-st.vs)*k; st.vz += (wz*v+(flow?.z??0)-st.vz)*k;
        if (mag > 0.1) turnToward(Math.atan2(wz, ws), 5.8, dt);
        st.s = wrap(st.s + st.vs * dt); st.z += st.vz * dt;
        const g = w.ground(st.s, st.z, st.h), surf = w.water(st.s, st.z);
        // The water query can switch to a different lake below a lip.
        // Leave the upstream surface with the current, never snap to the bed below.
        if (g < incomingH - .45 && surf < incomingH + P.swimDepth + st.submerged - .45) {
          st.submerged = 0;
          st.vh = Math.min(0, st.vh);
          setMode('air');
          ballisticStep(dt);
          break;
        }
        // Gliding and diving share C. A held landing key stops at the surface;
        // release it and press again to dive. Neutral input brakes and holds depth.
        if (!inp.down || inp.downPressed) descentHeldOnArrival = false;
        const wasBelow = st.submerged > .1;
        const vertical = Number(inp.jump) - Number(inp.down && !descentHeldOnArrival);
        st.vh += (vertical * P.diveSpeed - st.vh) * (1 - Math.exp(-6 * dt));
        const room = Math.max(0, surf - P.swimDepth - g - P.bedClearance);
        // A submerged arch stops an ascent just as it stops a jump.
        // Probe the last clear position: horizontal collision owns a
        // narrowing ahead and must not pull a surface swimmer underwater.
        const limit = w.soffit?.(fromS,fromZ,incomingH) ?? Infinity;
        const shallow = Math.min(room,Math.max(0,surf - P.swimDepth + 1.87 - limit));
        st.submerged = Math.max(shallow, Math.min(room, st.submerged - st.vh * dt));
        if ((st.submerged === shallow && st.vh > 0) || (st.submerged === room && st.vh < 0)) st.vh = 0;
        st.h = Math.max(g, surf - P.swimDepth - st.submerged);
        if (surf - g < P.swimDepth) { st.h = g; st.submerged = 0; st.vh = 0; setMode('ground'); }
        else if (inp.jumpPressed && !wasBelow && !shallow && st.stamina > 5) { st.vh = P.waterJumpV; setMode('air'); }
        recover(dt, P.regen * 0.5);
        break;
      }
      case 'climb': {
        // A climbing press belongs to the handhold, not to the ground
        // jump buffer at the lip. Releasing the rock cancels the reach.
        jumpBuffer=coyote=deploy=0;
        const slope = slopeAt(st.s, st.z, st.h);
        if (slope.m < P.climbExit) { setMode('ground'); break; }
        // up the face is uphill; sideways along it; the body faces the rock
        const us = slope.gs / slope.m, uz = slope.gz / slope.m, ls = -uz, lz = us;
        // P.climb is speed along the face, not on the map: a steep cliff must not
        // multiply vertical speed (or a 1.2 m climbing reach) by its gradient.
        const norm = Math.max(1, Math.hypot(my, mx)), up = my / norm, side = mx / norm;
        st.climbSlope = slope.m;
        const along = Math.hypot(1, slope.m), moving = Math.hypot(up, side) > 0.1;
        if (moving && !spend(P.cost.climb * dt)) { setMode('air'); st.vh = 0; st.vs = -us * 1.5; st.vz = -uz * 1.5; break; }
        if(!moving)recover(dt,P.regen);
        if (inp.down || inp.downPressed) { gripDelay=.28;setMode('air'); st.vs = -us * 2; st.vz = -uz * 2; break; }
        // Integrate a 1.2 m pull rather than teleporting across a thin
        // obstruction. Each part of the stroke gets the usual collision test.
        const duration=.26;
        if(!reachTime&&inp.jumpPressed&&spend(P.cost.climbJump)){
          reachTime=duration;
        }
        const remaining=(t:number)=>t*t*(3-2*t);
        const before=reachTime;reachTime=Math.max(0,reachTime-dt);
        const reach=1.2*(remaining(before/duration)-remaining(reachTime/duration));
        const forward = (P.climb * dt * up + reach) / along, lateral = P.climb * dt * side;
        st.s = wrap(st.s + us * forward + ls * lateral); st.z += uz * forward + lz * lateral;
        st.h = w.ground(st.s, st.z, st.h);
        st.vs = st.vz = st.vh = 0;
        st.yaw = Math.atan2(uz, us);
        if (moving) st.climbPhase += P.climb * dt * Math.hypot(up, side) * Math.sign(Math.abs(up) >= Math.abs(side) ? up : side) * 1.28;
        st.climbPhase+=reach*1.28;
        break;
      }
    }
    sprintWas = inp.sprint;
    // A glancing hit keeps its tangential momentum. Discard the outward
    // component or reversing at the glass can take half a second.
    if(Math.abs(st.z)>=w.halfWidth-2){
      st.z=Math.sign(st.z)*(w.halfWidth-2);
      if(st.z*st.vz>0)st.vz=0;
      if(st.mode==='ground'||st.mode==='climb')st.h=w.ground(st.s,st.z,st.h);
      if(st.mode==='glide'&&Math.abs(st.vs)<2){setMode('air');st.bank=0;}
    }
    if((st.mode==='air'||st.mode==='glide')&&st.vh>0&&w.soffit){
      // A diagonal jump can cross the underside of a lip in this tick.
      const limit=Math.min(w.soffit(fromS,fromZ,incomingH),w.soffit(st.s,st.z,incomingH))-1.87;
      if(st.h>limit&&incomingH<=limit+.06){
        st.h=Math.max(incomingH,limit);st.vh=0;
      }
    }
    if (w.collide) {
      const [ns, nz] = w.collide(st.s, st.z, 0.35, st.h,fromS,fromZ);
      if (ns !== st.s || nz !== st.z) {
        // lose the velocity into the wall, keep the part along it
        const raw=ns-st.s, dz=nz-st.z;
        const ds=raw-Math.round(raw/w.circ)*w.circ;
        const length=Math.hypot(ds,dz)||1, nx=ds/length, ny=dz/length;
        const into=st.vs*nx+st.vz*ny;
        if (into < 0) { st.vs -= into * nx; st.vz -= into * ny; }
        if(st.mode==='glide'&&into< -3&&Math.hypot(st.vs,st.vz)<2){setMode('air');st.bank=0;}
        st.s = wrap(ns); st.z = nz;
        if(st.mode==='climb'||st.mode==='ground')st.h=w.ground(st.s,st.z,st.h);
      }
    }
    // Measure the accepted step after wall contact, not the requested speed.
    if(feed&&st.grapple){
      const g=st.grapple,ds=ringDelta(st.s-feed.s),dz=st.z-feed.z;
      if(ds*ringDelta(st.s-fromS)+dz*(st.z-fromZ)>0){
        const span=Math.hypot(ds,dz,st.h+GRAPPLE.handHeight-feed.h);
        // Leave a body radius to clear the lip instead of snapping back onto it.
        const lip=st.mode==='air'?.35:0;
        g.length=Math.min(g.maxLength,Math.max(g.length,feed.locked+span+lip));
      }
    }
    // Strokes and splashes measure effort relative to the water.
    const carry=st.mode==='swim'&&w.current?.(st.s,st.z,st.h,st.submerged);
    st.speed = carry?Math.hypot(st.vs-carry.s,st.vz-carry.z):Math.hypot(st.vs,st.vz);
  }

  return { st, update, resetMotion, launchGrapple, releaseGrapple };
}

export type Player = ReturnType<typeof createPlayer>;
export type Body = Player['st'];
