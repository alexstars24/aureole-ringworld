// Per-frame camera-derived state shared by every pass, computed in double
// precision. Positions reach the GPU only relative to the camera, in the
// camera-local ring frame (tangent, up, axial).
import { R, HW, TH, NOCT, L0, SUN_ELEV, TILE0, MAXLEVEL, CIRC } from '../world/const';
import { height, heightLow, sstep, wrapS } from '../world/terrain';
import { ringFrame, ringShadow } from '../world/ring';
import { v3, quat, type V3, type Q } from '../math/vec';

export interface Camera { pos: V3; q: Q; fov: number }

export interface FrameState {
  theta: number; alt: number; z: number; s: number; time: number;
  fr: ReturnType<typeof ringFrame>;
  V2L: number[]; L2V: number[]; L2Sky: number[];
  rl: V3; ul: V3; fl: V3;
  tanF: [number, number]; projS: [number, number]; pixAng: number;
  camL: V3; sunW: V3; sunL: V3; sunCol: V3;
  planes: V3[]; ground: number; altE: number; lit: number; expMax: number;
  cell: Int32Array; frac: Float64Array;
  w: number; h: number;
}

// mat3 from three column vectors, column-major
const cols = (a: V3, b: V3, c: V3) => [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]];

export function frameSetup(cam: Camera, skyAngle: number, time: number, w: number, h: number): FrameState {
  const [x, y, z] = cam.pos;
  const rho = Math.max(Math.hypot(x, y), 1e-3);
  const theta = Math.atan2(y, x), alt = R - rho, s = wrapS(theta * R);
  const fr = ringFrame(theta);
  const right = quat.rot(cam.q, [1, 0, 0]), up = quat.rot(cam.q, [0, 1, 0]), back = quat.rot(cam.q, [0, 0, 1]);
  const loc = (v: V3): V3 => [v3.dot(v, fr.t), v3.dot(v, fr.u), v3.dot(v, fr.z)];
  const rl = loc(right), ul = loc(up), bl = loc(back);
  const aspect = w / h, ty = Math.tan(cam.fov / 2), tx = ty * aspect;
  const Lw: V3 = [Math.cos(SUN_ELEV) * Math.cos(skyAngle), Math.cos(SUN_ELEV) * Math.sin(skyAngle), Math.sin(SUN_ELEV)];
  // local -> sky: rotate world about z by -skyAngle
  const cs = Math.cos(skyAngle), sn = Math.sin(skyAngle);
  const rz = (v: V3): V3 => [cs * v[0] + sn * v[1], -sn * v[0] + cs * v[1], v[2]];
  const cell = new Int32Array(NOCT * 2), frac = new Float64Array(NOCT * 2);
  for (let i = 0; i < NOCT; i++) {
    const f = (1 << i) / L0, u = s * f, v = z * f, cu = Math.floor(u), cv = Math.floor(v);
    cell[i * 2] = cu; cell[i * 2 + 1] = cv; frac[i * 2] = u - cu; frac[i * 2 + 1] = v - cv;
  }
  const fl: V3 = [-bl[0], -bl[1], -bl[2]];
  const nx = Math.hypot(tx, 1), ny = Math.hypot(ty, 1);
  const planes: V3[] = [
    v3.mul(v3.sub(v3.mul(fl, tx), rl), 1 / nx), v3.mul(v3.add(v3.mul(fl, tx), rl), 1 / nx),
    v3.mul(v3.sub(v3.mul(fl, ty), ul), 1 / ny), v3.mul(v3.add(v3.mul(fl, ty), ul), 1 / ny)];
  // effective clearance for level of detail: height above the ground below and distance to nearby slopes
  let altE = Math.abs(alt), ground = 0;
  if (Math.abs(z) < HW && alt > -TH * 0.5) {
    ground = Math.max(0, height(s, z));
    altE = Math.abs(alt - ground);
    for (let ring = 0; ring < 2; ring++) {
      const d = Math.max(20, altE * (ring ? 1.6 : 0.6));
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + ring * 0.39, zz = z + d * Math.sin(a);
        if (Math.abs(zz) > HW) continue;
        const hh = Math.max(0, height(wrapS(s + d * Math.cos(a)), zz));
        altE = Math.min(altE, Math.hypot(d, alt - hh));
      }
    }
  }
  // daylight at the camera caps the exposure, the way a photographer would set it by the sun
  const sunL = loc(Lw);
  const inAir = Math.abs(z) < HW && alt > -10 ? Math.exp(-Math.max(0, alt) / 16000) : 0;
  const lit0 = ringShadow(cam.pos, Lw);
  const lit = lit0 * sstep(-0.02, 0.2, sunL[1]);
  return {
    theta, alt, z, s, time, fr,
    V2L: cols(rl, ul, bl),
    L2V: [rl[0], ul[0], bl[0], rl[1], ul[1], bl[1], rl[2], ul[2], bl[2]],
    L2Sky: cols(rz(fr.t), rz(fr.u), rz(fr.z)),
    rl, ul, fl, tanF: [tx, ty], projS: [1 / tx, 1 / ty], pixAng: 2 * ty / h,
    camL: [0, -(R - alt), z], sunW: Lw, sunL, sunCol: [10.0, 8.8, 7.3],
    planes, ground, altE: Math.max(altE, 1.5), lit,
    expMax: 1.3 + (0.9 - 1.3) * lit0 + (0.36 - 0.9) * lit * Math.sqrt(inAir),
    cell, frac, w, h,
  };
}

/** Position of a ring-surface point relative to the camera, in the local frame. */
export function localPos(ds: number, dz: number, h: number, F: FrameState): V3 {
  const dth = ds / R, r = R - h, sh = Math.sin(dth / 2);
  return [r * Math.sin(dth), (h - F.alt) + r * 2 * sh * sh, dz];
}
export function toLocal(v: V3, F: FrameState): V3 { return [v3.dot(v, F.fr.t), v3.dot(v, F.fr.u), v3.dot(v, F.fr.z)]; }
function sphereVisible(p: V3, rad: number, F: FrameState) {
  for (let i = 0; i < 4; i++) if (v3.dot(p, F.planes[i]) < -rad) return false;
  return true;
}

// --- terrain quadtree selection (CDLOD) ---
const nodeH = new Map<number, number>();
function nodeHeight(level: number, ix: number, iz: number, size: number) {
  const key = level * 2147483648 + iz * 262144 + ix;
  let h = nodeH.get(key);
  if (h === undefined) {
    if (nodeH.size > 300000) nodeH.clear();
    h = Math.max(0, heightLow((ix + 0.5) * size, -HW + (iz + 0.5) * size));
    nodeH.set(key, h);
  }
  return h;
}
export const MAX_TILES = 2048;
/** Fills out (4 floats per tile: ds0, dz0, size, level), nearest first. Returns the tile count. */
export function selectTiles(F: FrameState, out: Float32Array): number {
  const sel: number[][] = [];
  const visit = (level: number, ix: number, iz: number) => {
    const size = TILE0 / (1 << level);
    let ds0 = ix * size - F.s; ds0 -= CIRC * Math.round((ds0 + size * 0.5) / CIRC);
    const dz0 = -HW + iz * size - F.z;
    const nds = ds0 > 0 ? ds0 : (ds0 + size < 0 ? -(ds0 + size) : 0);
    const ndz = dz0 > 0 ? dz0 : (dz0 + size < 0 ? -(dz0 + size) : 0);
    const hE = nodeHeight(level, ix, iz, size), margin = size * 0.3 + 500;
    const chord = 2 * R * Math.sin(Math.min(nds / (2 * R), Math.PI / 2));
    const dist = Math.sqrt(chord * chord + ndz * ndz + F.altE * F.altE);
    const dsc = ds0 + size * 0.5, p = localPos(dsc, dz0 + size * 0.5, hE, F);
    const rad = size * 0.75 + margin + size * size / (8 * R);
    if (!sphereVisible(p, rad, F)) return;
    // facing: skip tiles seen from underneath (camera outside the ring)
    const dth = dsc / R;
    if (-(p[0] * -Math.sin(dth) + p[1] * Math.cos(dth)) < -(size * 0.6 + 3000)) return;
    if (level < MAXLEVEL && dist < 2 * size) {
      const l = level + 1, x = ix * 2, zz = iz * 2;
      visit(l, x, zz); visit(l, x + 1, zz); visit(l, x, zz + 1); visit(l, x + 1, zz + 1);
    } else sel.push([ds0, dz0, size, level, dist]);
  };
  const nx = CIRC / TILE0, nz = 2 * HW / TILE0;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) visit(0, ix, iz);
  sel.sort((a, b) => a[4] - b[4]);
  const n = Math.min(sel.length, MAX_TILES);
  for (let i = 0; i < n; i++) { const t = sel[i]; out[i * 4] = t[0]; out[i * 4 + 1] = t[1]; out[i * 4 + 2] = t[2]; out[i * 4 + 3] = t[3]; }
  return n;
}
