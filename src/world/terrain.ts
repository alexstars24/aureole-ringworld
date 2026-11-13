// CPU mirror of the GPU terrain (src/shaders/terrain.wgsl), in absolute ring
// coordinates and double precision. Bit-for-bit the v1 algorithm: collision,
// level of detail and the placement of towns and relics all depend on it.
import { CIRC, HW, L0, NC0, NOCT } from './const';

export function hash2(cx: number, cy: number, s: number): number {
  let x = (Math.imul(cx, 0x9E3779B1) + Math.imul(cy, 0x85EBCA77) + Math.imul(s, 0xC2B2AE3D)) | 0;
  x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 12; x = Math.imul(x, 0x297A2D39); x ^= x >>> 15;
  return x >>> 0;
}

/** Gradient noise at octave o: [value, d/ds, d/dz] (derivatives per metre). Returns a shared array. */
const _n = new Float64Array(3);
export function gn(o: number, seed: number, s: number, z: number): Float64Array {
  const fr = (1 << o) / L0;
  const qx = s * fr, qy = z * fr;
  const ix = Math.floor(qx), iy = Math.floor(qy);
  const fx = qx - ix, fy = qy - iy;
  const m = (NC0 << o) - 1;
  const sd = (Math.imul(seed, 7919) + o) >>> 0;
  const x0 = ix & m, x1 = (ix + 1) & m;
  const ha = hash2(x0, iy, sd), hb = hash2(x1, iy, sd), hc = hash2(x0, iy + 1, sd), hd = hash2(x1, iy + 1, sd);
  const k = 2 / 65535;
  const gax = (ha & 0xFFFF) * k - 1, gay = (ha >>> 16) * k - 1;
  const gbx = (hb & 0xFFFF) * k - 1, gby = (hb >>> 16) * k - 1;
  const gcx = (hc & 0xFFFF) * k - 1, gcy = (hc >>> 16) * k - 1;
  const gdx = (hd & 0xFFFF) * k - 1, gdy = (hd >>> 16) * k - 1;
  const va = gax * fx + gay * fy, vb = gbx * (fx - 1) + gby * fy, vc = gcx * fx + gcy * (fy - 1), vd = gdx * (fx - 1) + gdy * (fy - 1);
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const dux = 30 * fx * fx * (fx * (fx - 2) + 1), duy = 30 * fy * fy * (fy * (fy - 2) + 1);
  const kk = va - vb - vc + vd;
  _n[0] = va + ux * (vb - va) + uy * (vc - va) + ux * uy * kk;
  _n[1] = (gax + ux * (gbx - gax) + uy * (gcx - gax) + ux * uy * (gax - gbx - gcx + gdx) + dux * (uy * kk + vb - va)) * fr;
  _n[2] = (gay + ux * (gby - gay) + uy * (gcy - gay) + ux * uy * (gay - gby - gcy + gdy) + duy * (ux * kk + vc - va)) * fr;
  return _n;
}

export const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mixf = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrapS = (s: number) => ((s % CIRC) + CIRC) % CIRC;

export interface TerrainSample { h: number; gx: number; gz: number; c: number; M: number; land: number; riv: number; h0: number }
export const newSample = (): TerrainSample => ({ h: 0, gx: 0, gz: 0, c: 0, M: 0, land: 0, riv: 0, h0: 0 });

/** Full terrain sample. maxOct limits the detail octaves (exclusive upper bound). */
export function terrain(s: number, z: number, maxOct: number = NOCT, out: TerrainSample = newSample()): TerrainSample {
  let c = 0, dcx = 0, dcz = 0, amp = 1;
  for (let i = 0; i < 4; i++) { const n = gn(i, 1, s, z); c += amp * n[0]; dcx += amp * n[1]; dcz += amp * n[2]; amp *= 0.5; }
  c = c * 1.7 + 0.06; dcx *= 1.7; dcz *= 1.7;
  const x = Math.min(1, Math.max(0, (Math.abs(z) - (HW - 16000)) / 16000));
  const rr = x * x * (3 - 2 * x);
  c += rr * 0.8; dcz += 0.8 * 6 * x * (1 - x) / 16000 * Math.sign(z);
  let mm = gn(1, 2, s, z)[0]; mm += 0.5 * gn(2, 2, s, z)[0]; mm += rr * 0.35;
  const M = sstep(-0.10, 0.30, mm);
  const land = sstep(-0.05, 0.2, c);
  const B = mixf(120, mixf(380, 4200, M), land);
  const gain = mixf(0.45, 0.5, M);
  let sum = 0, dsx = 0, dsz = 0, Dx = 0, Dz = 0, a = 1;
  for (let i = 3; i < maxOct; i++) {
    const n = gn(i, 3, s, z);
    const cs = L0 / (1 << i);
    const Mi = M * Math.max(0, 1 - (i - 3) * 0.14);
    const sa = Math.sqrt(n[0] * n[0] + 0.0009);   // smooth |n| keeps the erosion term continuous across crests
    const r = Math.max(1 - 2.4 * sa, 0);
    const sg = n[0] / sa;
    const drx = r > 0 ? -2.4 * sg * n[1] : 0, drz = r > 0 ? -2.4 * sg * n[2] : 0;
    const t = mixf(n[0] * 1.3, r * r - 0.3, Mi);
    const dtx = mixf(n[1] * 1.3, 2 * r * drx, Mi), dtz = mixf(n[2] * 1.3, 2 * r * drz, Mi);
    Dx += dtx * cs * 0.3; Dz += dtz * cs * 0.3;
    const e = 1 / (1 + 0.5 * (Dx * Dx + Dz * Dz));
    sum += a * t * e; dsx += a * dtx * e; dsz += a * dtz * e;
    a *= gain;
  }
  const r3 = gn(3, 8, s, z); let nr = r3[0], dnx = r3[1], dnz = r3[2];
  const r4 = gn(4, 8, s, z); nr += 0.5 * r4[0]; dnx += 0.5 * r4[1]; dnz += 0.5 * r4[2];
  const an = Math.sqrt(nr * nr + 4e-6), xr = Math.min(1, Math.max(0, 1 - an / 0.045));
  const riv = xr * xr * (3 - 2 * xr) * (1 - 0.6 * M), dk = -6 * xr * (1 - xr) / 0.045 * (nr / an) * (1 - 0.6 * M);
  const h0 = 1900 * c + B * sum, g0x = 1900 * dcx + B * dsx, g0z = 1900 * dcz + B * dsz;
  const dA = h0 + 3, dB = 26 + 0.10 * h0, depth = Math.max(Math.min(dA, dB), 0), dd = dA <= 0 ? 0 : (dA < dB ? 1 : 0.10);
  out.h = h0 - depth * riv; out.gx = g0x * (1 - riv * dd) - depth * dk * dnx; out.gz = g0z * (1 - riv * dd) - depth * dk * dnz;
  out.c = c; out.M = M; out.land = land; out.riv = riv; out.h0 = h0;
  return out;
}
const _t = newSample();
export const height = (s: number, z: number) => terrain(s, z, NOCT, _t).h;
export const heightLow = (s: number, z: number) => terrain(s, z, 7, _t).h;

/** [temperature 0..1 (cold toward +z rim), moisture 0..1] before the altitude lapse. */
export function climate(s: number, z: number, c: number): [number, number] {
  let t = gn(1, 6, s, z)[0]; t += 0.5 * gn(2, 6, s, z)[0];
  const T = 0.5 - 0.40 * (z / HW) + 0.55 * t;
  let m = gn(1, 7, s, z)[0]; m += 0.5 * gn(2, 7, s, z)[0]; m += 0.25 * gn(3, 7, s, z)[0];
  const Mo = 0.5 + 0.9 * m + 0.12 * (1 - sstep(0, 0.5, c));
  return [T, Mo];
}
