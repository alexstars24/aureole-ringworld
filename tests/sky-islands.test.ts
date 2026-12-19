import { describe, it, expect } from 'vitest';
import { PILOT_ISLANDS, buildSkyIslands, court, courtSite, courtClearing, islandView, skyPoolAt } from '../src/ring/sky-islands.ts';
import { locality } from '../src/ring/atlas.ts';
import { Masonry } from '../src/ring/masonry.ts';
import { gap, seats } from '../src/ring/country.ts';
import { roadAt } from '../src/ring/trails.ts';
import { createPlayer, idleInput, type World } from '../src/game/player.ts';

describe('pilot sky islands', () => {
  it('keeps all islands floating with valid parentage and safe ground footprints', () => {
    const ids = new Set(PILOT_ISLANDS.map(q => q.id));
    for (const q of PILOT_ISLANDS) {
      expect(q.status).toBe('floating');
      expect(q.dropOffset).toBe(0);
      if (q.parentId) expect(ids.has(q.parentId)).toBe(true);
      if (q.core) {
        expect(q.core.intact).toBe(true);
        expect(q.impactTarget).toBeDefined();
        const t = q.impactTarget!;
        for (const town of seats) {
          expect(gap(t, town)).toBeGreaterThan(town.r + q.radius + 40);
        }
        expect(Math.abs(t.z - roadAt(t.s))).toBeGreaterThan(q.radius + 40);
      }
    }
  });

  it('keeps Oculus shaft completely open while hiding the core inside an enclosed reachable mountain chamber', () => {
    const masonry = new Masonry();
    const built = buildSkyIslands(masonry);
    const oculus = built.find(q => q.spec.id === 'I-01')!;
    const { s, z, h } = oculus.spec.anchorPose;
    const [cs, ch, cz] = oculus.spec.core!.localPos;

    // Entire central oculus wind shaft is open air (core is no longer exposed at centre)
    expect(masonry.support(s, z, h + 10)).toBe(-Infinity);
    expect(masonry.support(s + 14, z, h + 10)).toBe(-Infinity);

    // Upper approach meadow arm has broad walkable support
    const apronH = masonry.support(s - 64, z + 42, h + 30);
    expect(apronH).toBeGreaterThan(h - 2);
    expect(apronH).toBeLessThan(h + 20);

    // Narrow entry passage from hanging gallery into hidden chamber has floor + solid mountain roof
    const ps = s + 38, pz = z + 15;
    const passFloor = masonry.support(ps, pz, h - 18);
    const passCeil = masonry.soffit(ps, pz, passFloor + 1.5);
    expect(passFloor).toBeGreaterThan(h - 26);
    expect(passCeil - passFloor).toBeGreaterThanOrEqual(4.5);

    // Core sits enclosed inside the mountain belly: solid upper mountain rock directly overhead
    const roofOverCore = masonry.support(s + cs, z + cz, h + 50);
    expect(roofOverCore).toBeGreaterThan(h + 15);
    // Walkable chamber floor beside the core inside the enclosed vault
    const chamberFloor = masonry.support(s + cs - 8, z + cz - 3, h - 16);
    const chamberCeil = masonry.soffit(s + cs - 8, z + cz - 3, chamberFloor + 1.5);
    expect(chamberFloor).toBeGreaterThan(h - 25);
    expect(chamberCeil - chamberFloor).toBeGreaterThanOrEqual(8);
    // Core itself is solid inside the vault
    expect(masonry.support(s + cs, z + cz, h + ch + 6)).toBeCloseTo(h + ch + oculus.spec.core!.radius, 1);
  });

  it('grounds every tower and grades two clear paths around the wind shaft', () => {
    const masonry = new Masonry();
    const upper = buildSkyIslands(masonry).find(q => q.spec === court.island)!.worldStrata[0];
    const site = courtSite();
    const { s, z } = court.island.anchorPose;
    for (const side of [-1, 1]) {
      for (const [x, offset, radius] of court.towers) {
        const base = upper.at(site.s + x, z + side * offset)!;
        expect(base.edge).toBeGreaterThan(radius * 1.17);
        expect(base.high).toBeGreaterThan(site.h - 17);
      }
      const dz = side * court.stairZ;
      let last = masonry.support(s - 65, z + dz, site.h);
      for (let x = -64; x <= 18; x++) {
        const floor = masonry.support(s + x, z + dz, site.h);
        expect(Math.abs(floor - last)).toBeLessThan(.5);
        expect(courtClearing(x, dz)).toBe(true);
        last = floor;
      }
      expect(last).toBeCloseTo(site.h - court.rise, 0);
    }
  });

  it('separates the court, flying arrivals and the valley at the same coordinates', () => {
    const { s, z, h } = courtSite();
    const hall = { s: s + court.hallX, z };
    expect(locality({ ...hall, h }).name).toBe(court.name);
    expect(locality({ ...hall, h: 155 }).name).not.toBe(court.name);
    expect(islandView(hall.s, z)!.h).toBeGreaterThan(690);
    for (const island of PILOT_ISLANDS.filter(q => q.core)) {
      const p = island.anchorPose;
      expect(locality(p).name).toBe(island.name);
      expect(locality({ ...p, h: island.impactTarget!.restingH }).name).not.toBe(island.name);
      expect(islandView(p.s, p.z)!.h).toBeGreaterThan(p.h + 60);
    }
    expect(islandView(1500, -425)).toBeUndefined();
  });

  it('gives Needlewater Cascade a local hanging lake and an enclosed behind-the-falls core vault', () => {
    const masonry = new Masonry();
    buildSkyIslands(masonry);
    const cascade = PILOT_ISLANDS.find(q => q.id === 'I-02')!;
    const { s, z, h } = cascade.anchorPose;
    const [cs, , cz] = cascade.core!.localPos;

    const surface = skyPoolAt(s + cascade.pool!.localS, z + cascade.pool!.localZ, h);
    expect(surface).toBeCloseTo(h + cascade.pool!.localSurfaceH, 3);
    expect(skyPoolAt(s, z, 255)).toBeUndefined();
    expect(skyPoolAt(s+cs,z+cz,h-12)).toBeUndefined();
    const f=cascade.cascade!,pool=cascade.pool!;
    for(let u=0;u<=f.run;u++){
      const x=s+pool.localS+u*f.dirS,y=z+pool.localZ+u*f.dirZ;
      const top=skyPoolAt(x,y,h)!;
      expect(top).toBeGreaterThanOrEqual(h+f.localH-.001);
      expect(top).toBeLessThanOrEqual(surface!+.001);
      expect(masonry.support(x,y,h+6)).toBeLessThan(top);
    }

    // Core vault is roofed over by solid island rock & has walkable floor inside
    expect(masonry.support(s + cs, z + cz, h + 20)).toBeGreaterThan(h - 5);
    const vaultFloor = masonry.support(s + cs - 6, z + cz - 4, h - 12);
    const vaultCeil = masonry.soffit(s + cs - 6, z + cz - 4, vaultFloor + 1.5);
    expect(vaultFloor).toBeGreaterThan(h - 20);
    expect(vaultCeil - vaultFloor).toBeGreaterThanOrEqual(4.5);
  });

  it('rings High Downs Oculus with walkable floating rock shards clear of the island hull and palace', () => {
    const masonry = new Masonry();
    const built = buildSkyIslands(masonry);
    const oculus = built.find(q => q.spec.id === 'I-01')!;
    const upper = oculus.worldStrata[0];
    const skirt = built.filter(q => q.spec.archetype === 'fragment' && q.spec.parentId === 'I-01');
    expect(skirt.length).toBeGreaterThanOrEqual(15);

    for (const frag of skirt) {
      const { s, z, h } = frag.spec.anchorPose;
      expect(Math.abs(z)).toBeLessThan(1050);
      // Every shard has walkable support near its centre
      const top = masonry.support(s, z, h + 15);
      expect(top).toBeGreaterThan(h - 4);
      expect(top).toBeLessThan(h + 12);
      // Shards never overlap the main Oculus rock body or east palace shoulder
      const sample = upper.at(s, z);
      expect(!sample || sample.edge <= 0).toBe(true);
    }
  });

  it('keeps gliding energy-limited without artificial updraft lift and allows dive, fold, relaunch, and banking', () => {
    const { s, z, h } = court.island.anchorPose;
    const world: World = { ground: () => 0, water: () => -10, circ: 24000, halfWidth: 1200 };
    const wing = (w = world) => {
      const p = createPlayer(w, s, z);
      Object.assign(p.st, { h, mode: 'glide', vs: 20, vz: 0, vh: -1 });
      return p;
    };

    const dive = wing(), fold = wing();
    fold.update(1 / 60, { ...idleInput, wing: true });
    for (let i = 0; i < 60; i++) {
      dive.update(1 / 60, { ...idleInput, moveY: 1, pitch: -1.36 });
      fold.update(1 / 60, idleInput);
    }
    expect(dive.st.h).toBeLessThan(h - 4);
    expect(fold.st.mode).toBe('air');
    expect(fold.st.vh).toBeLessThan(0);
    fold.update(1 / 60, { ...idleInput, wing: true });
    expect(fold.st.mode).toBe('glide');

    // A hands-off glide over the oculus shaft spends altitude naturally rather than rising
    const level = wing();
    for (let i = 0; i < 90; i++) level.update(1 / 60, { ...idleInput, camYaw: 0 });
    expect(level.st.h).toBeLessThan(h);

    // Banking turns cleanly and costs altitude
    const pTurn = createPlayer(world, 12200, 290);
    pTurn.st.h = 520; pTurn.st.mode = 'glide'; pTurn.st.yaw = 0; pTurn.st.vs = 20; pTurn.st.vz = 0; pTurn.st.vh = -1;
    for (let i = 0; i < 90; i++) pTurn.update(1 / 60, { ...idleInput, camYaw: Math.PI / 2 });
    const diff = Math.abs(Math.atan2(Math.sin(Math.PI / 2 - pTurn.st.yaw), Math.cos(Math.PI / 2 - pTurn.st.yaw)));
    expect(diff).toBeLessThan(0.25);
    expect(pTurn.st.h).toBeLessThan(520);
  });
});
