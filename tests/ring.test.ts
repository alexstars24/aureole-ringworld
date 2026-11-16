// Checks for the ring's geometry, regions and the baked world file.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { CIRC, R, NX, NZ, SUN_TILT, stripToWorld, sunDir, skyFor } from '../src/ring/const';
import { regionAt, regionBlend, REGIONS } from '../src/ring/regions';

describe('ring geometry', () => {
  it('bends the strip onto a cylinder of radius R about the Z axis', () => {
    for (const s of [0, 1234, 12000, 23999]) {
      const [x, y, z] = stripToWorld(s, 0, 321);
      expect(Math.hypot(x, y)).toBeCloseTo(R, 6); expect(z).toBe(321);
      const [x2, y2] = stripToWorld(s, 100, 0);
      expect(Math.hypot(x2, y2)).toBeCloseTo(R - 100, 6);
    }
    const a = stripToWorld(0, 0, 0), b = stripToWorld(CIRC, 0, 0);
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1e-6);
  });
  it('puts the light at its highest at local noon', () => {
    for (const s of [0, 5000, 17000]) {
      const L = sunDir(skyFor(s, 0)), th = s / R, up = [-Math.sin(th), Math.cos(th), 0];
      expect(L[0] * up[0] + L[1] * up[1]).toBeCloseTo(Math.cos(SUN_TILT), 6);
    }
  });
});

describe('regions', () => {
  it('blend continuously all the way round', () => {
    let prev = regionAt(0).base;
    for (let s = 1; s <= CIRC; s += 7) { const b = regionAt(s).base; expect(Math.abs(b - prev)).toBeLessThan(2); prev = b; }
  });
  it('are pure in their middles', () => {
    REGIONS.forEach((r, i) => {
      const t = regionBlend((i + 0.5) * CIRC / REGIONS.length);
      expect(t.b === i ? t.t : 1 - t.t).toBeGreaterThan(0.99);
      expect(regionAt((i + 0.5) * CIRC / REGIONS.length).name).toBe(r.name);
    });
  });
});

describe('baked world', () => {
  const f = 'src/assets/world.bin';
  it.skipIf(!fs.existsSync(f))('matches the grid', () => {
    const raw = zlib.inflateSync(fs.readFileSync(f));
    const hl = raw.readUInt32LE(0), head = JSON.parse(raw.subarray(4, 4 + hl).toString());
    expect([head.NX, head.NZ]).toEqual([NX, NZ]);
    expect(raw.length).toBe(4 + hl + NX * NZ * 5);
  });
});

import { shoreField } from '../src/ring/shore.ts';
describe('shore field', () => {
  it('measures to the waterline and carries the nearest water level', () => {
    // a 20 x 5 strip: water (level 3) in columns 0..4, land rising beyond
    const NX = 20, NZ = 5, h = new Float32Array(NX * NZ), w = new Float32Array(NX * NZ);
    for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) { const i = y * NX + x; h[i] = x < 5 ? 1 : 3 + (x - 4) * 0.5; w[i] = x < 5 ? 3 : -10; }
    const { dist, level } = shoreField(h, w, NX, NZ, 4);
    expect(dist[2 * NX + 5]).toBeCloseTo(2, 5);      // first land column: half a texel from the line
    expect(dist[2 * NX + 9]).toBeCloseTo(18, 5);
    expect(dist[2 * NX + 4]).toBeCloseTo(-2, 5);
    expect(level[2 * NX + 9]).toBe(3);
    // the strip wraps: column 19 is next to the water in column 0
    expect(dist[2 * NX + 19]).toBeCloseTo(2, 5);
  });
});
