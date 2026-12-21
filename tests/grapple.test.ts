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
  it('captures Q+R chord as grapple launch while preserving standalone R grab and X slack', () => {
    const ctl = new Controls(defaults());
    ctl.keyboard('KeyQ', true);
    ctl.keyboard('KeyR', true);
    expect(ctl.take('grapple')).toBe(true);
    expect(ctl.down('grab')).toBe(true);
    ctl.keyboard('KeyX', true);
    expect(ctl.down('slack')).toBe(true);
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

  it('swings like a pendulum without pulling immediately, and reels/pays out with R and X', () => {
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
    for (let i = 0; i < 30; i++) p.update(1 / 60, { ...idleInput, grab: true });
    expect(p.st.grapple!.length).toBeLessThan(beforeReel - 5);

    // Holding X pays out and lengthens the rope
    const beforeSlack = p.st.grapple!.length;
    for (let i = 0; i < 30; i++) p.update(1 / 60, { ...idleInput, slack: true });
    expect(p.st.grapple!.length).toBeGreaterThan(beforeSlack + 4);
  });

  it('keeps grapple attached on Space while cancelling cleanly on V (open wing) and C (release)', () => {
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

    // Space does NOT detach the grapple
    const pJump = setupSwinger();
    pJump.update(1 / 60, { ...idleInput, jumpPressed: true, jump: true });
    expect(pJump.st.grapple?.phase).toBe('attached');

    // V detaches and opens the wing into glide
    const pWing = setupSwinger();
    pWing.update(1 / 60, { ...idleInput, wing: true });
    expect(pWing.st.grapple).toBeNull();
    expect(pWing.st.mode).toBe('glide');

    // C detaches cleanly without jump impulse
    const pDrop = setupSwinger();
    const vhBefore = pDrop.st.vh;
    pDrop.update(1 / 60, { ...idleInput, downPressed: true, down: true });
    expect(pDrop.st.grapple).toBeNull();
    expect(pDrop.st.mode).toBe('air');
    expect(pDrop.st.vh).toBeLessThanOrEqual(vhBefore);
  });
});
