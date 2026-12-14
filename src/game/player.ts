// The player's body and movement, in strip coordinates (s along the ring, z across, h up).
// Spin gravity points straight down in the unrolled strip, so movement here is ordinary
// platformer physics; the renderer bends the result onto the ring. No drawing in this file.
//
// Ordinary travel has no powered flight. The live free camera is in camera.ts;
// the old 'fly' body mode is only exercised by development probes.
import {findLedge,overLedge,type Ledge} from './ledge.ts';

export type Mode = 'ground' | 'air' | 'glide' | 'fly' | 'swim' | 'climb' | 'mantle';

export interface World {
  /** ground height under (s, z), including the fine relief; with the body's height h, also what it
   *  stands on above the ground (a bridge deck) when it is at or above it */
  ground(s: number, z: number, h?: number): number;
  platform?(s:number,z:number,h:number):number;
  /** water surface height at (s, z) (below the ground where there is no water) */
  water(s: number, z: number): number;
  circ: number;
  halfWidth: number;
  /** highest the body may fly (survey flight) */
  ceiling?: number;
  /** push a body of radius r at (s, z) out of solid things (houses); returns the new (s, z) */
  collide?(s: number, z: number, r: number, h: number): [number, number];
}

export interface Input {
  /** movement wanted, relative to the camera: x right, y forward, each -1..1 */
  moveX: number; moveY: number;
  /** camera heading (radians, 0 = +s, toward +z positive) */
  camYaw: number;
  sprint: boolean; walk: boolean;
  jump: boolean;          // held
  jumpPressed: boolean;   // this frame
  down: boolean;          // descend (fly, swim)
  downPressed?: boolean;  // a fresh descent can follow key-up between simulation frames
  wing?: boolean; grab?: boolean; pitch?: number;
  toggleFly: boolean;     // this frame
}

export const P = {
  // A short push off, followed by an even stride. Release brakes faster than acceleration.
  walk: 1.7, run: 4.7, sprint: 6.5, dash: 8.6, dashTime: 0.21, accel: 39, airAccel: 8.8, airTurn: 4.5, landKeep: 0.91,
  jumpV: 4.8, gravity: 13, waterJumpV: 5.0,
  swim: 1.7, swimFast: 2.7, swimDepth: 1.25, diveSpeed: 1.7, bedClearance: .30,
  climb: 2.08, climbSlope: 1.0, climbExit: 0.65,
  glideFwd: 20.5, glideSink: 1.24,
  fly: 22, flyFast: 48,
  stamina: 100, regen: 14, regenDelay: 1.6,
  cost: { dash: 2, sprint: 2.6, climb: 2.2, climbJump: 5, glide: 0, fly: 4, flyFast: 14, swimFast: 9 },
  hardLanding: 17,
};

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
    bank:0, pull:0,
    dash: 0,              // seconds left of the sprint's opening burst
    free: false,          // survey flight (see the top of the file)
    events: [] as string[],
  };
  const wrap = (s: number) => ((s % w.circ) + w.circ) % w.circ;
  const slopeAt = (s: number, z: number, h?: number) => {
    // A height probe beyond the edge of a walkway sees the valley below,
    // not a grade that should slide the traveller off a perfectly flat deck.
    if(h!==undefined && Math.abs(h-(w.platform?.(s,z,h)??-Infinity))<.033)return {gs:0,gz:0,m:0};
    const e = 0.8;
    const gs = (w.ground(s + e, z, h) - w.ground(s - e, z, h)) / (2 * e), gz = (w.ground(s, z + e, h) - w.ground(s, z - e, h)) / (2 * e);
    return { gs, gz, m: Math.hypot(gs, gz) };
  };
  const spend = (amount: number) => {
    if (st.exhausted) return false;
    st.stamina = Math.max(0, st.stamina - amount); st.sinceSpend = 0;
    if (st.stamina <= 0) { st.exhausted = true; st.events.push('exhausted'); }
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
  const setMode = (m: Mode) => { if (st.mode !== m) { st.events.push(st.mode + '>' + m); st.mode = m; } };

  let descentHeldOnArrival = false;
  const enterWater = (surface: number, down: boolean) => {
    descentHeldOnArrival = down; st.submerged = 0;
    st.h = surface - P.swimDepth; st.vh = 0; st.free = false;
    const drag = Math.min(1, P.swimFast / (Math.hypot(st.vs, st.vz) || 1));
    st.vs *= drag; st.vz *= drag; setMode('swim');
  };

  let sprintWas = false,jumpBuffer=0,coyote=0,gripDelay=0,deploy=0;
  let ledge:Ledge|null=null;
  function resetMotion(){
    ledge=null;st.pull=0;
    jumpBuffer=coyote=gripDelay=deploy=0;sprintWas=descentHeldOnArrival=false;
    Object.assign(st,{speed:0,vs:0,vz:0,vh:0,mode:'ground',submerged:0,bank:0,stagger:0,dash:0,
      free:false,groundS:0,groundZ:0,climbSlope:0,landed:1});st.events.length=0;
  }
  function update(dt: number, inp: Input) {
    dt = Math.min(dt, 0.05);
    // A descending step can cross a tabletop or a bridge deck in one frame. Query
    // support from the incoming side rather than from already inside the object.
    const incomingH = st.h;
    gripDelay=Math.max(0,gripDelay-dt);
    st.events.length = 0;
    // A wing is available from the start but never supplies take-off energy.
    // The second tap must not also be a coyote jump or a buffered landing jump.
    const wing=inp.wing&&(st.mode==='air'||st.mode==='glide')&&!st.free;
    jumpBuffer=wing?0:inp.jumpPressed?.126:Math.max(0,jumpBuffer-dt);
    coyote=st.mode==='ground'?.114:Math.max(0,coyote-dt);
    if(st.mode!=='glide')st.bank*=Math.exp(-dt*8);
    deploy=Math.max(0,deploy-dt);
    if(wing&&st.mode==='glide'){
      coyote=deploy=0;setMode('air');
    }else if(wing||inp.wing&&inp.jumpPressed&&st.mode==='ground'){
      // A quick second tap at a lip can precede the actual drop. Keep the
      // request for a fraction of a second, never a vertical impulse.
      coyote=0;deploy=.32;
    }
    if(deploy&&st.mode==='air'&&st.h-Math.max(w.ground(st.s,st.z,st.h),w.water(st.s,st.z))>1.15){
      st.yaw=inp.camYaw;st.vh=Math.min(-.65,Math.max(-8,st.vh));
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
    if(mag>.35&&st.stagger<=0&&(st.mode==='ground'&&inp.jumpPressed||surface&&(inp.jumpPressed||inp.jump))){
      ledge=findLedge(w,st,surface,ws,wz);
      if(ledge){
        setMode('mantle');st.pull=0;st.yaw=Math.atan2(wz,ws);
        st.vs=st.vz=st.vh=st.speed=st.submerged=st.dash=0;
        st.groundS=st.groundZ=0;
      }
    }
    if(st.mode==='mantle'&&ledge){
      jumpBuffer=coyote=deploy=0;
      st.pull=Math.min(1,st.pull+dt/ledge.duration);
      const p=overLedge(ledge,st.pull);st.s=wrap(p.s);st.z=p.z;st.h=p.h;
      if(st.pull===1){ledge=null;st.landed=0;st.pull=0;setMode('ground');}
      return;
    }

    if (inp.toggleFly && !(st.mode === 'swim' && st.submerged > .1)) {
      if (st.free) { st.free = false; }   // on in ordinary flight
      else if (st.mode === 'fly') setMode('air');
      else if (st.stamina > 5) { setMode('fly'); st.vh = Math.max(st.vh, 7); st.h += 0.4; st.events.push('take-off'); }
    }

    switch (st.mode) {
      case 'ground': {
        const slope = slopeAt(st.s, st.z, st.h);
        st.groundS = slope.gs; st.groundZ = slope.gz; // same support (including decks) for both physics and posing
        // the sprint opens with a burst when the key goes down while moving
        if (inp.sprint && !sprintWas && mag > 0.3 && !st.exhausted && st.stamina > P.cost.dash && st.stagger <= 0) { spend(P.cost.dash); st.dash = P.dashTime; st.events.push('dash'); }
        st.dash = Math.max(0, st.dash - dt);
        let target = st.stagger > 0 ? 0 : (inp.walk ? P.walk : inp.sprint && !st.exhausted ? P.sprint : P.run) * mag;
        if (inp.sprint && mag > 0.1 && target > P.run) { if (!spend(P.cost.sprint * dt)) target = P.run * mag; }
        if (st.dash > 0) target = Math.max(target, P.dash * mag);
        // walking into a wall of rock: climb it
        const into = ws * slope.gs + wz * slope.gz;
        if (inp.grab && !inp.down && gripDelay<=0 && mag > 0.3 && slope.m > P.climbSlope && into > 0.6 && !st.exhausted) { setMode('climb'); st.vs = st.vz = 0; break; }
        // steep ground you are not climbing slides you down
        let ts = ws * target, tz = wz * target;
        if (slope.m > P.climbSlope * 1.05) { ts -= slope.gs * 5 / slope.m; tz -= slope.gz * 5 / slope.m; }
        const opposing=st.vs*ts+st.vz*tz<0;
        const brake=mag<.05?1.65:opposing?1.8:1;
        const k = Math.min(1, (st.dash > 0 ? P.accel * 3 : P.accel*brake) * dt / Math.max(0.01, Math.hypot(ts - st.vs, tz - st.vz)));
        st.vs += (ts - st.vs) * k; st.vz += (tz - st.vz) * k;
        if (mag > 0.1) turnToward(Math.atan2(wz, ws), opposing||st.speed<.9?19:14, dt);
        st.s = wrap(st.s + st.vs * dt); st.z += st.vz * dt;
        const g2 = w.ground(st.s, st.z, st.h);
        const surface = w.water(st.s, st.z);
        if (surface - g2 > P.swimDepth + 0.2 && st.h <= surface - P.swimDepth + 0.3) { enterWater(surface, inp.down); break; }
        if (jumpBuffer>0 && st.stagger <= 0) { jumpBuffer=coyote=0; st.vh = P.jumpV; setMode('air'); st.events.push('jump'); break; }
        // walked off an edge?
        if (st.h - g2 > 0.6 && st.h > g2) { setMode('air'); st.vh = 0; break; }
        st.h = g2;
        recover(dt, P.regen);
        break;
      }
      case 'air': {
        // Air control may redirect take-off momentum, but cannot create a
        // faster sprint just because a drop is long. Preserve a folded dive.
        const launchSpeed=Math.hypot(st.vs,st.vz);
        st.vs += ws * mag * P.airAccel * dt; st.vz += wz * mag * P.airAccel * dt;
        const hv = Math.hypot(st.vs, st.vz), cap = Math.max(inp.sprint&&!st.exhausted?P.sprint:P.run,launchSpeed*Math.exp(-dt*.31));
        if (hv > cap) { st.vs *= cap / hv; st.vz *= cap / hv; }
        st.vh = Math.max(-40, st.vh-P.gravity*dt);
        // a little steering: the velocity itself turns slowly toward the wanted direction
        if (mag > 0.1) {
          turnToward(Math.atan2(wz, ws), 5, dt);
          const hv2 = Math.hypot(st.vs, st.vz);
          if (hv2 > 0.5) {
            const a0 = Math.atan2(st.vz, st.vs); let da = Math.atan2(wz, ws) - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
            const a1 = a0 + Math.max(-P.airTurn * dt, Math.min(P.airTurn * dt, da)) * mag;
            st.vs = Math.cos(a1) * hv2; st.vz = Math.sin(a1) * hv2;
          }
        }
        st.s = wrap(st.s + st.vs * dt); st.z += st.vz * dt; st.h += st.vh * dt;
        land();
        break;
      }
      case 'glide': {
        const yaw=st.yaw,brake=inp.walk||my<-.3;
        turnToward(inp.camYaw+mx*.91,brake?3.15:2.38,dt);
        const rate=(st.yaw-yaw)/Math.max(.0001,dt);
        st.bank+=(rate*.22-st.bank)*(1-Math.exp(-5*dt));
        // Pitch trades altitude for speed. A flare arrests a dive, never a climb.
        const dive=inp.down?1:Math.max(0,Math.min(1,(-(inp.pitch??0)-.18)/1.18));
        const target=brake?8.5:P.glideFwd+dive*14.5;
        const k=1-Math.exp(-dt*4.65);
        st.vs+=(Math.cos(st.yaw)*target-st.vs)*k;st.vz+=(Math.sin(st.yaw)*target-st.vz)*k;
        const sink=-P.glideSink-dive*dive*11-(brake?.68:0)-Math.abs(st.bank)*1.12;
        st.vh=Math.min(-.65,st.vh+(sink-st.vh)*(1-Math.exp(-dt*3.3)));
        st.s=wrap(st.s+st.vs*dt);st.z+=st.vz*dt;st.h+=st.vh*dt;
        recover(dt,P.regen*.5);land();
        break;
      }
      case 'fly': {
        if (st.free) { soar(dt, inp, ws, wz, mag); break; }
        const fast = inp.sprint && !st.exhausted;
        if (!spend((fast ? P.cost.flyFast : P.cost.fly) * dt)) { setMode('glide'); break; }
        const v = fast ? P.flyFast : P.fly;
        const up = (inp.jump ? 1 : 0) - (inp.down ? 1 : 0);
        const ts = ws * mag * v, tz = wz * mag * v, th = up * v * 0.5;
        const k = Math.min(1, dt * 1.8);
        st.vs += (ts - st.vs) * k; st.vz += (tz - st.vz) * k; st.vh += (th - st.vh) * k;
        if (mag > 0.1) turnToward(Math.atan2(wz, ws), 3, dt);
        st.s = wrap(st.s + st.vs * dt); st.z += st.vz * dt; st.h += st.vh * dt;
        const g = w.ground(st.s, st.z, Math.max(incomingH,st.h)), surface = w.water(st.s, st.z);
        if (surface - g > P.swimDepth + 0.2 && st.h <= surface - P.swimDepth && st.vh <= 0) {
          enterWater(surface, inp.down); break;
        }
        // landing: only when coming down on purpose (C) or fast
        if (st.h < g + 0.3) { st.h = Math.max(st.h, g); if (inp.down || st.vh < -3) { st.h = g; setMode('ground'); st.landed = 0; } else st.vh = Math.max(st.vh, 0); }
        break;
      }
      case 'swim': {
        const fast = inp.sprint && !st.exhausted && mag > 0.1 && spend(P.cost.swimFast * dt);
        const v = (fast ? P.swimFast : P.swim) * mag;
        const braking=mag<.05||st.vs*ws+st.vz*wz<0;
        const k = 1-Math.exp(-dt*(braking?7.9:4.81));
        st.vs += (ws * v - st.vs) * k; st.vz += (wz * v - st.vz) * k;
        if (mag > 0.1) turnToward(Math.atan2(wz, ws), 5.8, dt);
        st.s = wrap(st.s + st.vs * dt); st.z += st.vz * dt;
        const g = w.ground(st.s, st.z, st.h), surf = w.water(st.s, st.z);
        // Landing flight and diving share C. A held landing key stops at the surface;
        // release it and press again to dive. Neutral input brakes and holds depth.
        if (!inp.down || inp.downPressed) descentHeldOnArrival = false;
        const wasBelow = st.submerged > .1;
        const vertical = Number(inp.jump) - Number(inp.down && !descentHeldOnArrival);
        st.vh += (vertical * P.diveSpeed - st.vh) * (1 - Math.exp(-6 * dt));
        const room = Math.max(0, surf - P.swimDepth - g - P.bedClearance);
        st.submerged = Math.max(0, Math.min(room, st.submerged - st.vh * dt));
        if ((st.submerged === 0 && st.vh > 0) || (st.submerged === room && st.vh < 0)) st.vh = 0;
        st.h = Math.max(g, surf - P.swimDepth - st.submerged);
        if (surf - g < P.swimDepth) { st.h = g; st.submerged = 0; st.vh = 0; setMode('ground'); }
        else if (inp.jumpPressed && !wasBelow && st.stamina > 5) { st.vh = P.waterJumpV; setMode('air'); }
        recover(dt, P.regen * 0.5);
        break;
      }
      case 'climb': {
        const slope = slopeAt(st.s, st.z, st.h);
        if (slope.m < P.climbExit) { setMode('ground'); st.events.push('climb-top'); break; }
        // up the face is uphill; sideways along it; the body faces the rock
        const us = slope.gs / slope.m, uz = slope.gz / slope.m, ls = -uz, lz = us;
        // P.climb is speed along the face, not on the map: a steep cliff must not
        // multiply vertical speed (or a 1.2 m climbing reach) by its gradient.
        const norm = Math.max(1, Math.hypot(my, mx)), up = my / norm, side = mx / norm;
        st.climbSlope = slope.m;
        const along = Math.hypot(1, slope.m), moving = Math.hypot(up, side) > 0.1;
        if (moving && !spend(P.cost.climb * dt)) { setMode('air'); st.vh = 0; st.vs = -us * 1.5; st.vz = -uz * 1.5; break; }
        if(!moving)recover(dt,P.regen);
        const reach = inp.jumpPressed && spend(P.cost.climbJump) ? 1.2 : 0;
        if (reach) st.events.push('climb-jump');
        const forward = (P.climb * dt * up + reach) / along, lateral = P.climb * dt * side;
        st.s = wrap(st.s + us * forward + ls * lateral); st.z += uz * forward + lz * lateral;
        st.h = w.ground(st.s, st.z, st.h);
        st.vs = st.vz = st.vh = 0;
        st.yaw = Math.atan2(uz, us);
        if (moving) st.climbPhase += P.climb * dt * Math.hypot(up, side) * Math.sign(Math.abs(up) >= Math.abs(side) ? up : side) * 1.28;
        if (inp.down || inp.downPressed) { gripDelay=.28;setMode('air'); st.vs = -us * 2; st.vz = -uz * 2; }
        break;
      }
    }
    sprintWas = inp.sprint;
    st.z = Math.max(-w.halfWidth + 2, Math.min(w.halfWidth - 2, st.z));
    if (w.collide) {
      const [ns, nz] = w.collide(st.s, st.z, 0.35, st.h);
      if (ns !== st.s || nz !== st.z) {
        // lose the velocity into the wall, keep the part along it
        const ds = ns - st.s, dz = nz - st.z, l = Math.hypot(ds, dz) || 1, nx = ds / l, ny = dz / l, into = st.vs * nx + st.vz * ny;
        if (into < 0) { st.vs -= into * nx; st.vz -= into * ny; }
        st.s = wrap(ns); st.z = nz;
        if(st.mode==='climb'||st.mode==='ground')st.h=w.ground(st.s,st.z,st.h);
      }
    }
    st.speed = Math.hypot(st.vs, st.vz);

    function soar(dt: number, inp: Input, ws: number, wz: number, mag: number) {
      st.stamina = P.stamina; st.exhausted = false;
      const g = w.ground(st.s, st.z, st.h), surf = w.water(st.s, st.z), floor = Math.max(g, surf), agl = Math.max(0, st.h - floor);
      // fast where it is safe to be fast: 0.8 m/s per metre above the ground, Shift four times that
      const v = Math.min(1500, Math.min(700, Math.max(10, agl * 0.8)) * (inp.sprint ? 4 : 1));
      let th = ((inp.jump ? 1 : 0) - (inp.down ? 1 : 0)) * Math.max(8, v * 0.6);
      const k = Math.min(1, dt * 4);
      st.vs += (ws * mag * v - st.vs) * k; st.vz += (wz * mag * v - st.vz) * k; st.vh += (th - st.vh) * k;
      if (mag > 0.1) turnToward(Math.atan2(wz, ws), 4, dt);
      st.s = wrap(st.s + st.vs * dt); st.z += st.vz * dt; st.h = Math.min(w.ceiling ?? Infinity, st.h + st.vh * dt);
      const g2 = w.ground(st.s, st.z, Math.max(incomingH,st.h)), s2 = w.water(st.s, st.z);
      // down onto open water: swim; onto ground: walk (only when coming down, not skimming along)
      const down = inp.down || st.vh < -3;
      if (s2 - g2 > P.swimDepth + 0.2 && st.h < s2 - P.swimDepth + 0.5) {
        if (down) { enterWater(s2, inp.down); } else { st.h = s2 - P.swimDepth + 0.5; st.vh = Math.max(st.vh, 0); }
      } else if (st.h < g2 + 0.3) {
        if (down) { st.free = false; st.h = g2; st.vs *= 0.2; st.vz *= 0.2; st.vh = 0; st.landed = 0; setMode('ground'); } else { st.h = Math.max(st.h, g2); st.vh = Math.max(st.vh, 0); }
      }
    }

    function land() {
      const g = w.ground(st.s, st.z, Math.max(incomingH,st.h)), surf = w.water(st.s, st.z);
      if (surf - g > P.swimDepth + 0.2 && st.h < surf - P.swimDepth) { enterWater(surf, inp.down); return; }
      if (st.h <= g) {
        if (st.vh < -P.hardLanding) { st.stagger = 0.9; st.events.push('hard-landing'); }
        st.h = g; st.vh = 0; st.landed = 0; deploy=0;setMode('ground');
        const keep=Math.min(P.landKeep, (mag<.1?2.2:P.sprint)/(Math.hypot(st.vs,st.vz)||1)); st.vs *= keep; st.vz *= keep;   // the legs take the landing
      }
    }
  }

  /** survey flight on (rising a little off the ground) */
  function survey() {
    if (st.free) return;
    st.free = true; st.events.push('take-off');
    if (st.mode !== 'fly') { setMode('fly'); st.vh = 6; st.h += 0.4; }
  }

  return { st, update, survey, resetMotion };
}
