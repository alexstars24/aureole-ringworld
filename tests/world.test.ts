// Regression guard for the world: terrain, climate, towns, relics and the
// settlement density map must not change by accident, or every saved game,
// screenshot and quest location moves. The reference values in
// fixtures/world.json were generated on 2026-11-13 from code verified
// bit-exact against version 1 (see git history before commit "Remove v1").
// Regenerate deliberately with: UPDATE_FIXTURE=1 npx vitest run
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { terrain, climate, newSample } from '../src/world/terrain';
import { worldInit, WORLD } from '../src/world/sites';
import { ringShadow } from '../src/world/ring';

const FIX = 'tests/fixtures/world.json';

function snapshot() {
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const terr: number[][] = [];
  const o = newSample();
  for (let i = 0; i < 600; i++) {
    const s = rnd() * 10240000, z = (rnd() * 2 - 1) * 80000, oct = 4 + (i % 17);
    terrain(s, z, oct, o);
    terr.push([s, z, oct, o.h, o.gx, o.gz, o.c, o.M, o.riv, ...climate(s, z, o.c)]);
  }
  const shadow: number[] = [];
  const L: [number, number, number] = [Math.cos(0.61) * 0.819, Math.sin(0.61) * 0.819, 0.5736];
  for (let i = 0; i < 200; i++) shadow.push(ringShadow([Math.cos(i) * 1.63e6 * (0.8 + (i % 7) * 0.05), Math.sin(i) * 1.63e6, ((i % 13) - 6) * 15000], L));
  worldInit(8192);
  return {
    terr, shadow,
    towns: WORLD.towns.map(t => [t.name, t.s, t.z, t.r, t.pop, t.lore]),
    sites: WORLD.sites.map(t => [t.kind, t.name, t.s, t.z, t.h, t.world]),
    townTexSha256: crypto.createHash('sha256').update(WORLD.townTex).digest('hex'),
  };
}

describe('world', () => {
  it('matches the reference snapshot exactly', () => {
    const now = snapshot();
    if (process.env.UPDATE_FIXTURE) fs.writeFileSync(FIX, JSON.stringify(now));
    const ref = JSON.parse(fs.readFileSync(FIX, 'utf8'));
    expect(now.terr).toEqual(ref.terr);
    expect(now.shadow).toEqual(ref.shadow);
    expect(now.towns).toEqual(ref.towns);
    expect(now.sites).toEqual(ref.sites);
    expect(now.townTexSha256).toBe(ref.townTexSha256);
    expect(now.towns.length).toBe(84);
    expect(now.sites.length).toBe(14);
  }, 60000);
});
