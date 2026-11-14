// Deterministic noise, periodic along the ring. Shared by the offline bake and the game.
import { CIRC } from './const.ts';

export function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hash(x: number, y: number, s: number) {
  let h = (Math.imul(x, 0x9E3779B1) + Math.imul(y, 0x85EBCA77) + Math.imul(s, 0xC2B2AE3D)) | 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
  return h >>> 0;
}
export const GR = new Float64Array(64); for (let k = 0; k < 32; k++) { GR[k * 2] = Math.cos(k * Math.PI / 16 + 0.1); GR[k * 2 + 1] = Math.sin(k * Math.PI / 16 + 0.1); }
/** Gradient noise in [-1,1]-ish; x has an integer period px (cells), y is unbounded. */
export function gnoise(x: number, y: number, px: number, seed: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const x0 = ((ix % px) + px) % px, x1 = (x0 + 1) % px;
  const g = (cx: number, cy: number, dx: number, dy: number) => { const k = (hash(cx, cy, seed) & 31) * 2; return GR[k] * dx + GR[k + 1] * dy; };
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = g(x0, iy, fx, fy), b = g(x1, iy, fx - 1, fy), c = g(x0, iy + 1, fx, fy - 1), d = g(x1, iy + 1, fx - 1, fy - 1);
  return 1.41 * (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy);
}
/** fBm whose base period is `cells` around the whole ring (s, z in metres). */
export function fbm(s: number, z: number, cells: number, oct: number, seed: number, gain = 0.5) {
  let sum = 0, amp = 1, norm = 0, c = cells;
  for (let i = 0; i < oct; i++) { sum += amp * gnoise(s / CIRC * c, z / CIRC * c, c, seed + i * 101); norm += amp; amp *= gain; c *= 2; }
  return sum / norm;
}
export function ridged(s: number, z: number, cells: number, oct: number, seed: number) {
  let sum = 0, amp = 1, norm = 0, c = cells, prev = 1;
  for (let i = 0; i < oct; i++) {
    const n = gnoise(s / CIRC * c, z / CIRC * c, c, seed + i * 131);
    let r = 1 - Math.sqrt(n * n + 0.002);          // smooth |n| keeps crests continuous
    r *= r; sum += amp * r * prev; prev = Math.min(1, r * 1.8); norm += amp; amp *= 0.5; c *= 2;
  }
  return sum / norm;
}
export const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

