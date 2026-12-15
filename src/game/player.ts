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
  walk: 1.7, run: 4.7, sprint: 6.5, dash: 8.6, dashTime: 0.21, accel: 39, airAccel: 9.6, landKeep: 0.91,
  jumpV: 4.8, gravity: 13, waterJumpV: 5.0,
  swim: 1.7, swimFast: 2.7, swimDepth: 1.25, diveSpeed: 1.7, bedClearance: .30,
  climb: 2.08, climbSlope: 1.0, climbExit: 0.65,
  glideFwd: 20.5, glideSink: 1.24,
  fly: 22, flyFast: 48,
  stamina: 100, regen: 14, regenDelay: 1.6,
  cost: { dash: 2, sprint: 2.6, climb: 2.2, climbJump: 5, glide: 0, fly: 4, flyFast: 14, swimFast: 9 },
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
  const setMode = (m: Mode) => {
    if(st.mode===m)return;
    // The impulse survives take-off, not the ground-only burst timer.
    if(m!=='ground')st.dash=0;
    st.events.push(st.mode+'>'+m);st.mode=m;
  };
  function ballisticStep(dt:number){
    const initial=st.vh;
    st.vh=Math.max(-40,initial-P.gravity*dt);
    st.h+=(initial+st.vh)*.5*dt;
  }

  let descentHeldOnArrival = false;
  const enterWater = (surface: number, down: boolean) => {
    descentHeldOnArrival = down; st.submerged = 0;
    st.h = surface - P.swimDepth; st.vh = 0; st.free = false;
    const drag = Math.min(1, P.swimFast / (Math.hypot(st.vs, st.vz) || 1));
    st.vs *= drag; st.vz *= drag; setMode('swim');
  };

  let sprintWas = false,jumpBuffer=0,coyote=0,gripDelay=0,deploy=0,reachTime=0;
  let ledge:Ledge|null=null;
  function resetMotion(){
    ledge=null;st.pull=0;
    jumpBuffer=coyote=gripDelay=deploy=reachTime=0;sprintWas=descentHeldOnArrival=false;
    Object.assign(st,{speed:0,vs:0,vz:0,vh:0,mode:'ground',submerged:0,bank:0,stagger:0,dash:0,
      free:false,groundS:0,groundZ:0,climbSlope:0,landed:1});st.events.length=0;
  }
  function update(dt: number, inp: Input) {
    dt = Math.min(dt, 0.05);
    // A descending step can cross a tabletop or a bridge deck in one frame. Query
    // support from the incoming side rather than from already inside the object.
    const incomingH = st.h;
    gripDelay=Math.max(0,gripDelay-dt);
    if(st.mode!=='climb')reachTime=0;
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
      ledge=findLedge(w,st,surface,ws,wz);
      if(ledge){
        setMode('mantle');st.pull=0;st.yaw=Math.atan2(wz,ws);
        st.vs=st.vz=st.vh=st.speed=st.submerged=st.dash=0;
        st.groundS=st.groundZ=0;
      }
    }
    if(st.mode==='mantle'&&ledge){
      // Consume the vault press, but carry a fresh jump over the last step.
      if(st.pull===0)jumpBuffer=0;
      coyote=deploy=0;
      st.pull=Math.min(1,st.pull+dt/ledge.duration);
      const p=overLedge(ledge,st.pull);st.s=wrap(p.s);st.z=p.z;st.h=p.h;
      if(st.pull===1){
        ledge=null;st.landed=0;st.pull=0;setMode('ground');
        st.vs=ws*mag*P.walk;st.vz=wz*mag*P.walk;st.speed=mag*P.walk;
      }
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
        if(mag<.1||inp.walk||!inp.sprint)st.dash=0;
        if (inp.sprint && !inp.walk && !sprintWas && mag > 0.3 && !st.exhausted && st.stamina > P.cost.dash) { spend(P.cost.dash); st.dash = P.dashTime; st.events.push('dash'); }
        st.dash = Math.max(0, st.dash - dt);
        let target = (inp.walk ? P.walk : inp.sprint && !st.exhausted ? P.sprint : P.run) * mag;
        if (inp.sprint && mag > 0.1 && target > P.run) { if (!spend(P.cost.sprint * dt)) target = P.run * mag; }
        if (st.dash > 0) target = Math.max(target, P.dash * mag);
        // walking into a wall of rock: climb it
        const into = ws * slope.gs + wz * slope.gz;
        if (!inp.jumpPressed && inp.grab && !inp.down && gripDelay<=0 && mag > 0.3 && slope.m > P.climbSlope && into > 0.6 && !st.exhausted) { setMode('climb'); st.vs = st.vz = 0; break; }
        // steep ground you are not climbing slides you down
        let ts = ws * target, tz = wz * target;
        if (slope.m > P.climbSlope * 1.05) { ts -= slope.gs * 5 / slope.m; tz -= slope.gz * 5 / slope.m; }
        // Pressing across the current stride plants the outside foot. Ease
        // continuously through a right angle instead of flipping rates there.
        const cosine=(st.vs*ts+st.vz*tz)/Math.max(.001,st.speed*Math.hypot(ts,tz));
        const turn=Math.min(1,Math.max(0,(1-cosine)*.5));
        const brake=mag<.05?Math.max(1.65,Math.min(2.45,st.speed*.35)):1+.92*turn;
        const travel=stride(st,ts,tz,P.accel*(st.dash>0?3:brake),dt);
        if(mag>.015)turnToward(Math.atan2(wz,ws),st.speed<.9?21:14+7*turn,dt);
        st.s=wrap(st.s+travel.s);st.z+=travel.z;
        const g2 = w.ground(st.s, st.z, st.h);
        const surface = w.water(st.s, st.z);
        if (surface - g2 > P.swimDepth + 0.2 && st.h <= surface - P.swimDepth + 0.3) { enterWater(surface, inp.down); break; }
        if(jumpBuffer>0){
          jumpBuffer=coyote=0;st.vh=P.jumpV;setMode('air');st.events.push('jump');
          ballisticStep(dt);break;
        }
        // walked off an edge?
        if (st.h - g2 > 0.6 && st.h > g2) { setMode('air'); st.vh = 0; break; }
        st.h = g2;
        recover(dt, P.regen);
        break;
      }
      case 'air': {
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
        st.s = wrap(st.s + st.vs * dt); st.z += st.vz * dt;
        land();
        break;
      }
      case 'glide': {
        const yaw=st.yaw,brake=inp.walk||my<-.3;
        const speed=Math.hypot(st.vs,st.vz);
        // Heading follows the airframe, not the eye. Fast banks have a
        // larger radius and bleed speed. The same limit applies after a fold.
        if(speed>.4)st.yaw+=Math.atan2(st.vz*Math.cos(yaw)-st.vs*Math.sin(yaw),st.vs*Math.cos(yaw)+st.vz*Math.sin(yaw));
        const before=st.yaw;
        turnToward(inp.camYaw+mx*.91,Math.min(2.55,(brake?25:19)/Math.max(speed,1)),dt);
        const rate=(st.yaw-before)/Math.max(.0001,dt);
        st.bank+=(rate*.32-st.bank)*(1-Math.exp(-5*dt));
        const dive=inp.down?1:Math.max(0,Math.min(1,(-(inp.pitch??0)-.18)/1.18));
        const target=brake?8.5:P.glideFwd+dive*14.5;
        // Stall first, then build lift. Only gravity and the fall already
        // in progress can pay for horizontal acceleration; never create
        // kinetic energy by repeatedly opening and closing the wing.
        const sink=P.glideSink+dive*dive*11+(brake?.68:0)+Math.abs(st.bank)*1.12;
        const stall=Math.max(0,1-speed/16);
        const down=Math.min(-st.vh+P.gravity*dt*.85,Math.max(.65,-st.vh+(sink+stall*8+3.6*dive+st.vh)*(1-Math.exp(-dt*3.3))));
        const drop=dt*(down-st.vh)*.5;
        const work=Math.max(0,speed*speed+st.vh*st.vh+2*P.gravity*drop-down*down);
        const want=speed+(target-speed)*(1-Math.exp(-dt*(brake?3.8:1.6)));
        const next=Math.min(want,speed+dt*14,Math.sqrt(work))*Math.exp(-dt*Math.abs(st.bank)*.11);
        st.vs=Math.cos(st.yaw)*next;st.vz=Math.sin(st.yaw)*next;st.vh=-down;
        st.s=wrap(st.s+st.vs*dt);st.z+=st.vz*dt;st.h-=drop;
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
        jumpBuffer=coyote=deploy=0;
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
        // A climbing press belongs to the handhold, not to the ground
        // jump buffer at the lip. Releasing the rock cancels the reach.
        jumpBuffer=coyote=deploy=0;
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
        if (inp.down || inp.downPressed) { gripDelay=.28;setMode('air'); st.vs = -us * 2; st.vz = -uz * 2; break; }
        // Integrate a 1.2 m pull rather than teleporting across a thin
        // obstruction. Each part of the stroke gets the usual collision test.
        const duration=.26;
        if(!reachTime&&inp.jumpPressed&&spend(P.cost.climbJump)){
          reachTime=duration;st.events.push('climb-jump');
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
    if (w.collide) {
      const [ns, nz] = w.collide(st.s, st.z, 0.35, st.h);
      if (ns !== st.s || nz !== st.z) {
        // lose the velocity into the wall, keep the part along it
        const ds = ns - st.s, dz = nz - st.z, l = Math.hypot(ds, dz) || 1, nx = ds / l, ny = dz / l, into = st.vs * nx + st.vz * ny;
        if (into < 0) { st.vs -= into * nx; st.vz -= into * ny; }
        if(st.mode==='glide'&&into< -3&&Math.hypot(st.vs,st.vz)<2){setMode('air');st.bank=0;}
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
        if (st.vh < -P.hardLanding) { st.stagger = .21; st.events.push('hard-landing'); }
        st.h = g; st.vh = 0; st.landed = 0; deploy=0;setMode('ground');
        const keep=Math.min(P.landKeep, (P.dash+2)/(Math.hypot(st.vs,st.vz)||1)); st.vs *= keep; st.vz *= keep;   // the legs take the landing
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
