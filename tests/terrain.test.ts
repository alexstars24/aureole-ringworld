// The v2 world must be the v1 world: same terrain to the last bit, same towns,
// same relics. v1's sources are loaded as-is and compared against the port.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { terrain, climate, newSample } from '../src/world/terrain';
import { worldInit, WORLD } from '../src/world/sites';
import { ringShadow } from '../src/world/ring';

const src = ['10_const', '30_terrain', '50_gl', '55_world', '60_engine'].map(f => fs.readFileSync(`v1/src/${f}.js`, 'utf8')).join('\n');
const V1 = new Function(src + '\nreturn { terrainJS, climateJS, worldInit, WORLD, ringShadowJS };')();

describe('terrain mirror', () => {
  it('matches v1 exactly at 20 000 points across the band, at every octave cut', () => {
    let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    const a = newSample();
    for (let i = 0; i < 20000; i++) {
      const s = rnd() * 10240000, z = (rnd() * 2 - 1) * 80000, oct = 4 + (i % 17);
      terrain(s, z, oct, a); const b = V1.terrainJS(s, z, oct, {});
      for (const k of ['h', 'gx', 'gz', 'c', 'M', 'land', 'riv', 'h0'] as const) expect(a[k]).toBe(b[k]);
      expect(climate(s, z, a.c)).toEqual(V1.climateJS(s, z, a.c));
    }
  });
  it('matches the analytic ring shadow', () => {
    const L: [number, number, number] = [Math.cos(0.61) * 0.819, Math.sin(0.61) * 0.819, 0.5736];
    for (let i = 0; i < 2000; i++) {
      const P: [number, number, number] = [Math.cos(i) * 1.63e6 * (0.8 + (i % 7) * 0.05), Math.sin(i) * 1.63e6, ((i % 13) - 6) * 15000];
      expect(ringShadow(P, L)).toBe(V1.ringShadowJS(P, L));
    }
  });
});

describe('world placement', () => {
  it('places the same 84 towns, 14 relics and density map as v1', () => {
    V1.worldInit(8192); worldInit(8192);
    expect(WORLD.towns.length).toBe(84);
    expect(WORLD.sites.length).toBe(14);
    expect(WORLD.towns.map(t => [t.name, t.s, t.z, t.r, t.pop, t.lore])).toEqual(V1.WORLD.towns.map((t: any) => [t.name, t.s, t.z, t.r, t.pop, t.lore]));
    // the hub has no ring coordinates; v1 left them undefined, v2 sets 0
    const key = (t: any) => t.kind === 'hub' ? [t.kind, t.name, t.world] : [t.kind, t.name, t.s, t.z, t.h, t.world];
    expect(WORLD.sites.map(key)).toEqual(V1.WORLD.sites.map(key));
    expect(Buffer.from(WORLD.townTex).equals(Buffer.from(V1.WORLD.townTex))).toBe(true);
  }, 60000);
});
