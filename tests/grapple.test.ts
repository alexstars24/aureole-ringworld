import { describe, it, expect } from 'vitest';
import { createPlayer, GRAPPLE, idleInput, type World } from '../src/game/player.ts';
import { Controls, defaults } from '../src/game/controls.ts';

const flatWorld: World = {
  ground: () => 0,
  water: () => -10,
  circ: 24000,
  halfWidth: 1200,
};

describe('grapple hook and pendulum swing', () => {
  it('toggles once per standalone R press, never on hold',()=>{
    const c=new Controls(defaults());
    c.keyboard('KeyR',true);expect(c.take('grab')).toBe(true);
    c.keyboard('KeyR',true);expect(c.take('grab')).toBe(false);
    c.keyboard('KeyR',false);c.keyboard('KeyR',true);expect(c.take('grab')).toBe(true);
  });

  it('launches fast, latches within max length, and retracts cleanly on a miss', () => {
    const p = createPlayer(flatWorld, 1000, 0);
    p.st.h = 40;
    p.st.mode = 'air';

    // Hit at 60 m away: 240 m/s reaches in ~0.25 s (16 frames at 60 Hz)
    p.launchGrapple({ s: 1030, z: 0, h: 90 }, true);
    expect(p.st.grapple?.phase).toBe('flying');
    for (let i = 0; i < 20; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple?.phase).toBe('attached');
    expect(p.st.grapple!.length).toBeLessThanOrEqual(GRAPPLE.maxLength);

    // Miss shot: flies out to maxLength and retracts back to null
    p.releaseGrapple();
    p.launchGrapple({ s: 1000 + GRAPPLE.maxLength, z: 0, h: 40 }, false);
    for (let i = 0; i < 90; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple).toBeNull();
  });

  it('swings like a pendulum without pulling immediately, and reels/pays out with X and C', () => {
    const p = createPlayer(flatWorld, 1000, 0);
    p.st.h = 80;
    p.st.mode = 'air';
    p.st.vs = 10;
    p.st.vh = 0;

    // Anchor 30 m ahead and 30 m above
    const anchor = { s: 1030, z: 0, h: 110 };
    p.launchGrapple(anchor, true);
    for (let i = 0; i < 20; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple?.phase).toBe('attached');
    const initialLen = p.st.grapple!.length;

    // Hands-off swing: rope holds length and constrains player to the pendulum sphere
    for (let i = 0; i < 90; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple!.length).toBeCloseTo(initialLen, 3);
    const span = Math.hypot(p.st.s - anchor.s, p.st.z - anchor.z, (p.st.h + GRAPPLE.handHeight) - anchor.h);
    expect(span).toBeLessThanOrEqual(initialLen + 0.15);
    expect(p.st.s).toBeGreaterThan(1015); // actually swung forward past start

    // Holding R reels in and shortens the rope
    const beforeReel = p.st.grapple!.length;
    for (let i = 0; i < 30; i++) p.update(1 / 60, { ...idleInput, reel: true });
    expect(p.st.grapple!.length).toBeLessThan(beforeReel - 5);

    // Holding X pays out and lengthens the rope
    const beforeSlack = p.st.grapple!.length;
    for (let i = 0; i < 30; i++) p.update(1 / 60, { ...idleInput, slack: true });
    expect(p.st.grapple!.length).toBeGreaterThan(beforeSlack + 4);
  });

  it('pays out on C while suspended, releases only on opening the wing or dropping the rope', () => {
    expect(GRAPPLE.maxLength).toBe(150);
    const setupSwinger = () => {
      const p = createPlayer(flatWorld, 1000, 0);
      p.st.h = 80;
      p.st.mode = 'air';
      p.st.vs = 14;
      p.launchGrapple({ s: 1020, z: 0, h: 105 }, true);
      for (let i = 0; i < 15; i++) p.update(1 / 60, idleInput);
      expect(p.st.grapple?.phase).toBe('attached');
      return p;
    };

    const p=setupSwinger(),len=p.st.grapple!.length;
    p.update(1/60,{...idleInput,downPressed:true,down:true,slack:true});
    expect(p.st.grapple!.length).toBeGreaterThan(len);
    p.update(1/60,{...idleInput,jumpPressed:true});
    expect(p.st.grapple).toBeNull();expect(p.st.mode).toBe('glide');
    const drop=setupSwinger(),vh=drop.st.vh;
    drop.releaseGrapple();
    expect(drop.st.grapple).toBeNull();expect(drop.st.vh).toBe(vh);
  });

  function tether(world=flatWorld,s=1000){
    const p=createPlayer(world,s,0);
    p.launchGrapple({s:s-10,z:0,h:p.st.h+GRAPPLE.handHeight},true);
    for(let i=0;i<8;i++)p.update(1/60,idleInput);
    expect(p.st.grapple?.phase).toBe('attached');
    return p;
  }
  it('feeds the actual ground stride, respects obstacles, max line and manual reel',()=>{
    const p=tether({...flatWorld,collide:(s,z)=>[Math.min(s,1002),z]});
    const step=(moveY:number,reel=false)=>p.update(1/60,{...idleInput,moveY,reel});
    for(let i=0;i<90;i++)step(1);
    expect(p.st.grapple!.length).toBeCloseTo(12,5);
    for(let i=0;i<20;i++)step(-1);
    expect(p.st.grapple!.length).toBeCloseTo(12,5);
    for(let i=0;i<25;i++)step(1,true);
    expect(p.st.grapple!.length).toBeLessThan(10);
    const q=tether();
    q.st.grapple!.maxLength=13;
    for(let i=0;i<90;i++)q.update(1/60,{...idleInput,moveY:1});
    expect(q.st.grapple!.length).toBe(13);expect(q.st.s).toBeCloseTo(1003,5);
  });
  it('does not feed while idle or approaching, including across the ring seam',()=>{
    const p=tether(flatWorld,3);
    for(let i=0;i<30;i++)p.update(1/60,{...idleInput,moveY:1});
    const len=p.st.grapple!.length;
    expect(len).toBeGreaterThan(11);
    for(let i=0;i<30;i++)p.update(1/60,idleInput);
    expect(p.st.grapple!.length).toBe(len);
    for(let i=0;i<30;i++)p.update(1/60,{...idleInput,moveY:-1});
    expect(p.st.grapple!.length).toBe(len);
  });
  it('stops automatic feed on leaving a cliff and holds until an explicit glide',()=>{
    const p=tether({...flatWorld,ground:s=>s<1002?20:0});
    for(let i=0;i<60&&p.st.mode==='ground';i++)p.update(1/60,{...idleInput,moveY:1});
    const len=p.st.grapple!.length;
    expect(len).toBeGreaterThan(11);expect(p.st.mode).toBe('air');
    for(let i=0;i<30;i++)p.update(1/60,{...idleInput,moveY:1});
    expect(p.st.grapple!.length).toBe(len);
    p.update(1/60,{...idleInput,jumpPressed:true});
    expect(p.st.mode).toBe('glide');expect(p.st.grapple).toBeNull();
  });
  it('keeps the rope on a grounded jump and an opening too low to glide',()=>{
    const p=tether();
    for(let i=0;i<28;i++)p.update(1/60,{...idleInput,jumpPressed:i===0||i===6});
    expect(p.st.mode).toBe('air');expect(p.st.grapple?.phase).toBe('attached');
  });

  it('drapes the PBD rope chain cleanly outside solid walls and cliff edges without clipping', () => {
    // A thin solid parapet wall sitting at s = 1012..1013, h = 50..82
    const wallGap = (s: number, z: number, h: number) => {
      const ds = Math.max(0, 1012 - s, s - 1013);
      const dz = Math.max(0, Math.abs(z) - 20);
      const dh = Math.max(0, 50 - h, h - 82);
      if (ds > 0 || dz > 0 || dh > 0) return Math.hypot(ds, dz, dh);
      return -Math.min(s - 1012, 1013 - s, 20 - Math.abs(z), h - 50, 82 - h);
    };
    const wallWorld: World = {
      ...flatWorld,
      solidGap: wallGap,
    };

    const p = createPlayer(wallWorld, 1004, 0);
    p.st.h = 84;
    p.st.mode = 'air';
    p.st.vs = 0;
    p.st.vh = 0;

    // Anchor on the far side of the wall at (1022, 0, 82.5)
    p.launchGrapple({ s: 1022, z: 0, h: 82.5 }, true);
    for (let i = 0; i < 15; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple?.phase).toBe('attached');
    expect(p.st.grapple!.chain.length).toBe(GRAPPLE.chainSegs + 1);

    // Drop below the parapet wall crest -> straight line cuts straight through the 1 m thin wall
    p.st.h = 74;
    p.st.vh = 0;
    for (let i = 0; i < 10; i++) p.update(1 / 60, idleInput);

    // Every interior rope particle stays outside the solid wall (zero clipping!)
    for (let i = 1; i < p.st.grapple!.chain.length - 1; i++) {
      const pt = p.st.grapple!.chain[i];
      expect(wallGap(pt.s, pt.z, pt.h)).toBeGreaterThanOrEqual(0.05);
    }
    // Rope arches over the parapet crest (h >= 82) rather than passing through it
    const peakH = Math.max(...p.st.grapple!.chain.map(pt => pt.h));
    expect(peakH).toBeGreaterThanOrEqual(82);
  });

  it('lifts a rope segment UP and OVER an 18 cm thin staircase parapet wall instead of piercing through', () => {
    // 18 cm thin vertical parapet wall at s = 1005.00..1005.18, h = 0..1.4
    const thinWallGap = (s: number, z: number, h: number) => {
      const ds = Math.max(0, 1005 - s, s - 1005.18);
      const dz = Math.max(0, Math.abs(z) - 20);
      const dh = Math.max(0, -h, h - 1.4);
      if (ds > 0 || dz > 0 || dh > 0) return Math.hypot(ds, dz, dh);
      return -Math.min(s - 1005, 1005.18 - s, 20 - Math.abs(z), h, 1.4 - h);
    };
    const world: World = { ...flatWorld, solidGap: thinWallGap };
    const p = createPlayer(world, 1002, 0);
    p.st.h = 0; p.st.mode = 'ground';

    // Anchor on the opposite side of the 18 cm wall at height 0.8 (below the 1.4 m wall top)
    p.launchGrapple({ s: 1008, z: 0, h: 0.8 }, true);
    for (let i = 0; i < 15; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple?.phase).toBe('attached');

    // Let PBD rope settle for 20 frames -> must climb OVER the 1.4 m crest rather than piercing at h = 0.8..1.35
    for (let i = 0; i < 20; i++) p.update(1 / 60, idleInput);
    const chain = p.st.grapple!.chain;
    const peakNearWall = Math.max(...chain.filter(pt => pt.s > 1004.5 && pt.s < 1005.7).map(pt => pt.h));
    expect(peakNearWall).toBeGreaterThanOrEqual(1.38);
  });

  it('never pulls the player or rope through a solid roof/ceiling when reeling in underneath a spire', () => {
    const roofH = 12;
    const roofWorld: World = {
      ...flatWorld,
      soffit: () => roofH,
      solidGap: (_s, _z, h) => (h < roofH ? roofH - h : h > roofH + 2 ? h - (roofH + 2) : -Math.min(h - roofH, roofH + 2 - h)),
    };
    const p = createPlayer(roofWorld, 1000, 0);
    p.st.h = 6; p.st.mode = 'air';
    p.launchGrapple({ s: 1000, z: 0, h: 25 }, true);
    for (let i = 0; i < 15; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple?.phase).toBe('attached');

    // Hold R aggressively while directly under the solid ceiling at h = 12
    for (let i = 0; i < 90; i++) p.update(1 / 60, { ...idleInput, reel: true });
    expect(p.st.h).toBeLessThanOrEqual(roofH - 1.8);
  });

  it('transitions cleanly to air swinging instead of teleporting to the valley floor when tethered past a cliff lip', () => {
    // High palace ledge at s <= 1010 (h = 560), sheer cliff drop to valley (h = 155) for s > 1010
    const cliffWorld: World = {
      ...flatWorld,
      ground: (s) => (s <= 1010 ? 560 : 155),
    };
    const p = createPlayer(cliffWorld, 1009.8, 0);
    p.st.h = 560; p.st.mode = 'ground';
    p.launchGrapple({ s: 1018, z: 0, h: 565 }, true);
    for (let i = 0; i < 15; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple?.phase).toBe('attached');

    // Reel in slightly so tether pulls player past s = 1010 cliff edge -> must enter 'air' at ~560 m, NEVER snap to 155 m!
    for (let i = 0; i < 10; i++) p.update(1 / 60, { ...idleInput, reel: true });
    expect(p.st.h).toBeGreaterThan(555);
    expect(p.st.mode).toBe('air');
  });

  it('prevents rope particles from tunneling through a 0.5 m thin hollow dome shell into its interior', () => {
    // Hollow spherical dome shell centred at (1010, 0, 40), outer R = 10, inner R = 9.5 (open air inside!)
    const domeGap = (s: number, z: number, h: number) => {
      const r = Math.hypot(s - 1010, z, h - 40);
      if (r > 10) return r - 10;
      if (r < 9.5) return 9.5 - r; // hollow interior
      return -Math.min(10 - r, r - 9.5);
    };
    const domeWorld: World = { ...flatWorld, solidGap: domeGap };
    const p = createPlayer(domeWorld, 998, 0);
    p.st.h = 52; p.st.mode = 'air';
    // Hook on the top-exterior crown of the dome (clear line of sight from player)
    p.launchGrapple({ s: 1010, z: 0, h: 50.1 }, true);
    for (let i = 0; i < 15; i++) p.update(1 / 60, idleInput);
    expect(p.st.grapple?.phase).toBe('attached');

    // Swing downward along the outside of the curved dome -> NO particle may tunnel inside r < 9.5!
    for (let i = 0; i < 45; i++) p.update(1 / 60, idleInput);
    for (const pt of p.st.grapple!.chain) {
      const r = Math.hypot(pt.s - 1010, pt.z, pt.h - 40);
      expect(r).toBeGreaterThanOrEqual(9.85);
    }
  });
});
