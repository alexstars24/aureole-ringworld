// Checks for the ring's geometry, regions and the baked world file.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { CIRC, R, NX, NZ, stripToWorld, sunDir, skyFor } from '../src/ring/const';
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
      expect(L[0] * up[0] + L[1] * up[1]).toBeCloseTo(Math.cos(25 * Math.PI / 180), 6);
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
