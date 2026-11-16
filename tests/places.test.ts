// The places between the towns: chosen from the baked terrain, kept apart and off the towns.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { NX, NZ, H_MIN, H_SCALE, CIRC } from '../src/ring/const';
import { layoutVillages } from '../src/ring/villages';
import { layoutPlaces, standOn, deckY } from '../src/ring/places';

function loadWorldSync() {
  const r = zlib.inflateSync(fs.readFileSync('src/assets/world.bin')); const n = r.readUInt32LE(0);
  const head = JSON.parse(r.subarray(4, 4 + n).toString()); let o = 4 + n; const N = NX * NZ;
  const dec = () => { const lo = r.subarray(o, o + N), hi = r.subarray(o + N, o + 2 * N); o += 2 * N; const q = new Uint16Array(N); for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) { const i = y * NX + x; const l = x ? q[i - 1] : 0, u = y ? q[i - NX] : 0, ul = x && y ? q[i - NX - 1] : 0; q[i] = ((lo[i] | (hi[i] << 8)) + l + u - ul) & 0xFFFF; } return q; };
  const qH = dec(), qW = dec();
  const height = new Float32Array(N), water = new Float32Array(N), wet = new Uint8Array(N);
  for (let i = 0; i < N; i++) { height[i] = H_MIN + qH[i] * H_SCALE; if (qW[i]) { water[i] = H_MIN + qW[i] * H_SCALE; wet[i] = 1; } else water[i] = height[i] - 3; }
  return { height, water, wet, flow: new Uint8Array(N), towns: head.towns };
}

describe('places', () => {
  const world = loadWorldSync() as any;
  const villages = layoutVillages(world);
  const t0 = Date.now();
  const P = layoutPlaces(world, villages);
  const ms = Date.now() - t0;
  it('lays out a landmark, outposts, smaller places and embers in the canyon', () => {
    console.log('places in', ms, 'ms'); for (const p of P.places) console.log(p.kind.padEnd(8), p.name.padEnd(28), p.s.toFixed(0), p.z.toFixed(0), p.h.toFixed(0), p.len ? `span ${p.len} to ${p.h2!.toFixed(0)}` : ''); console.log('embers', P.embers.length);
    const kinds = new Set(P.places.map(p => p.kind));
    for (const k of ['bridge', 'outpost', 'lookout', 'camp']) expect(kinds.has(k as any)).toBe(true);
    expect(P.embers.length).toBeGreaterThan(40);
    expect(new Set(P.places.map(p => p.id)).size).toBe(P.places.length);
  }, 120000);
  it('keeps places apart and off the towns', () => {
    const d = (a: any, b: any) => { let ds = Math.abs(a.s - b.s); ds = Math.min(ds, CIRC - ds); return Math.hypot(ds, a.z - b.z); };
    for (const a of P.places) for (const b of P.places) if (a !== b && a.kind !== 'bridge' && b.kind !== 'bridge') expect(d(a, b)).toBeGreaterThan(150);
    for (const p of P.places) for (const v of villages) expect(d(p, v.site)).toBeGreaterThan(v.site.r);
  });
  it('carries the outsider on the bridge deck only from above', () => {
    const b = P.places.find(p => p.kind === 'bridge')!;
    const t = b.len! / 2, s = b.s + Math.cos(b.heading) * t, z = b.z + Math.sin(b.heading) * t, y = deckY(b, t);
    expect(standOn(P.places, s, z, y + 0.5)).toBeCloseTo(y, 5);
    expect(standOn(P.places, s, z, y - 20)).toBe(-Infinity);
  });
});
