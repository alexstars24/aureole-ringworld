// Flight model, collision and camera poses. Speed scales with distance to the
// nearest surface (0.25 x distance per second, boost x6), so one control scheme
// works from orbit to street level. Port of v1 with the same feel.
import { R, HW, HWALL, TWALL, TH, SUN_ELEV } from '../world/const';
import { height, sstep, wrapS } from '../world/terrain';
import { ringToWorld, worldToRing, ringFrame } from '../world/ring';
import { v3, quat, type V3, type Q } from '../math/vec';
import type { Camera, FrameState } from '../gpu/frame';

export interface Flight {
  cam: Camera; vel: V3; angVel: V3; zoom: number; rollHold: number;
  speed: number; dSurf: number; thrust: number; vmaxRef: number; speedMult: number;
  turnTo: { q: Q; t: number } | null;
}
export const newFlight = (): Flight => ({
  cam: { pos: [0, 0, 2.4e6], q: [0, 0, 0, 1], fov: 60 * Math.PI / 180 },
  vel: [0, 0, 0], angVel: [0, 0, 0], zoom: 0, rollHold: 0, speed: 0, dSurf: 0, thrust: 0, vmaxRef: 100, speedMult: 1, turnTo: null,
});

export function poseRing(s: number, z: number, h: number, yawDeg: number, pitchDeg: number) {
  const pos = ringToWorld(s, z, h), fr = ringFrame(s / R), yaw = yawDeg * Math.PI / 180, pitch = pitchDeg * Math.PI / 180;
  const fwd = v3.add(v3.add(v3.mul(fr.t, Math.cos(yaw) * Math.cos(pitch)), v3.mul(fr.z, Math.sin(yaw) * Math.cos(pitch))), v3.mul(fr.u, Math.sin(pitch)));
  return { pos, q: quat.look(fwd, fr.u) };
}
export const poseLook = (pos: V3, target: V3, up: V3) => ({ pos, q: quat.look(v3.sub(target, pos), up) });
/** Sky angle that puts the light `delta` radians past local noon at ring position s. */
export const skyFor = (s: number, delta: number) => s / R - Math.PI - delta;
export const sunWorld = (sky: number): V3 => [Math.cos(SUN_ELEV) * Math.cos(sky), Math.cos(SUN_ELEV) * Math.sin(sky), Math.sin(SUN_ELEV)];

export function surfaceDistance(F: FrameState) {
  const az = Math.abs(F.z);
  if (az < HW) {
    if (F.alt > -TH * 0.5) return Math.max(0, Math.min(F.alt - F.ground, F.alt < HWALL ? HW - az + 5 : 1e9));
    return Math.max(0, -F.alt - TH);
  }
  const dz = Math.max(0, az - (HW + TWALL)), dh = F.alt > HWALL ? F.alt - HWALL : (F.alt < -TH ? -TH - F.alt : 0);
  return Math.hypot(dz, dh);
}

export interface Input { keys: Record<string, boolean>; mdx: number; mdy: number }

export function flightUpdate(G: Flight, inp: Input, F: FrameState, dt: number) {
  const cam = G.cam, k = inp.keys;
  // look
  const zoomT = k.Zoom || k.KeyZ ? 1 : 0; G.zoom += (zoomT - G.zoom) * (1 - Math.exp(-dt * 7));
  cam.fov = (60 - 42 * G.zoom) * Math.PI / 180;
  const sens = 0.0021 * (cam.fov / 1.047);
  const sm = 1 - Math.exp(-dt * 18);
  G.angVel[0] += (-inp.mdx * sens / Math.max(dt, 1e-3) - G.angVel[0]) * sm;
  G.angVel[1] += (-inp.mdy * sens / Math.max(dt, 1e-3) - G.angVel[1]) * sm;
  inp.mdx = 0; inp.mdy = 0;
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
  const dir: V3 = [(k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), (k.Space ? 1 : 0) - (k.KeyC || k.ControlLeft ? 1 : 0), (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0)];
  const il = Math.hypot(dir[0], dir[1], dir[2]);
  const dS = surfaceDistance(F);
  const boost = k.ShiftLeft || k.ShiftRight ? 6 : 1;
  const vmax = Math.min(4.5e5, Math.max(22, dS * 0.25)) * G.speedMult * boost;
  let tv: V3 = [0, 0, 0];
  if (il > 0) tv = v3.mul(quat.rot(cam.q, v3.mul(dir, 1 / il)), vmax);
  const resp = 1 - Math.exp(-dt * (il > 0 ? 2.0 : 2.8));
  G.vel = v3.add(G.vel, v3.mul(v3.sub(tv, G.vel), resp));
  // never outrun the level of detail: cap speed by distance to the ground
  const sp = v3.len(G.vel), cap = Math.max(22, dS * 0.25) * 8 * 6 * 1.3;
  if (sp > cap) G.vel = v3.mul(G.vel, cap / sp);
  cam.pos = v3.add(cam.pos, v3.mul(G.vel, dt));
  collide(G);
  G.speed = v3.len(G.vel); G.dSurf = dS; G.thrust = il > 0 ? (boost > 1 ? 1 : 0.6) : 0; G.vmaxRef = Math.max(22, dS * 0.25) * 6;
}

/** Push the craft out of the ground, the hull and the rim walls. */
export function collide(G: Flight) {
  const cam = G.cam;
  const rc = worldToRing(cam.pos), fr = ringFrame(rc.s / R);
  const az = Math.abs(rc.z);
  let push: [number, number, number, V3] | null = null;
  if (az < HW) {
    if (rc.h > -TH * 0.5) { const g = Math.max(0, height(rc.s, rc.z)) + 2.2; if (rc.h < g) push = [rc.s, rc.z, g, fr.u]; }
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
}

/** Slow drift on the night side of the ring, looking back through it at the black hole. */
export function attractPose(G: Flight, t: number, sky: number) {
  const a = 0.9 + t * 0.012, L = sunWorld(sky);
  const side = v3.norm(v3.cross(L, [0, 0, 1])), upv = v3.cross(side, L);
  const pos = v3.add(v3.add(v3.mul(L, -R * 2.7), v3.mul(side, Math.sin(a) * R * 0.6)), v3.mul(upv, R * (0.56 + Math.cos(a * 0.7) * 0.14)));
  const p = poseLook(pos, v3.add(v3.mul(L, R * 0.4), v3.mul(upv, -R * 0.18)), [0, 0, 1]);
  G.cam.pos = p.pos; G.cam.q = p.q; G.cam.fov = 50 * Math.PI / 180;
}
export { wrapS };
