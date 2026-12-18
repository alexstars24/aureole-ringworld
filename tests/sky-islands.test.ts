import { describe, it, expect } from 'vitest';
import { PILOT_ISLANDS, buildSkyIslands, court, courtSite, courtClearing, islandView, skyPoolAt, updraftAt, fullWindAt, updraftColumnAt } from '../src/ring/sky-islands.ts';
import { locality } from '../src/ring/atlas.ts';
import { ringWindAt } from '../src/ring/wind.ts';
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
    const { s, z, h } = court.island.anchorPose;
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
        expect(updraftAt(s + x, z + dz, h)).toBe(0);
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
      expect(islandView(p.s, p.z)!.h).toBeGreaterThan(p.h + island.updraft!.maxLocalH);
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

  it('allows a deliberate dive, fold and relaunch inside a shaft without pulling a wing through masonry',()=>{
    const {s,z,h}=court.island.anchorPose;
    const world:World={ground:()=>0,water:()=>-10,circ:24000,halfWidth:1200,
      wind:(x,d,y)=>fullWindAt(x,d,y,0),updraftColumn:updraftColumnAt};
    const wing=(w=world)=>{
      const p=createPlayer(w,s,z);
      Object.assign(p.st,{h,mode:'glide',vh:0});
      return p;
    };
    const dive=wing(),fold=wing(),roof=wing({...world,soffit:()=>h+4});
    fold.update(1/60,{...idleInput,wing:true});
    for(let i=0;i<40;i++){
      dive.update(1/60,{...idleInput,down:true});
      fold.update(1/60,idleInput);
      roof.update(1/60,idleInput);
    }
    expect(dive.st.h).toBeLessThan(h-4);
    expect(fold.st.mode).toBe('air');
    expect(fold.st.vh).toBeLessThan(0);
    fold.update(1/60,{...idleInput,wing:true});
    expect(fold.st.mode).toBe('glide');
    expect(roof.st.h).toBeCloseTo(h+4-1.87,3);
    const speed=(moveX:number,moveY:number)=>{
      const p=wing();
      for(let i=0;i<28;i++)p.update(1/60,{...idleInput,moveX,moveY});
      return Math.hypot(p.st.vs,p.st.vz);
    };
    expect(speed(1,1)).toBeCloseTo(speed(0,1),4);
    expect(speed(0,.5)).toBeCloseTo(speed(0,1)*.5,4);
  });

  it('lifts a gliding wing inside the oculus updraft and carries it in the 3D ring wind field', () => {
    const oculus = PILOT_ISLANDS.find(q => q.id === 'I-01')!;
    const { s, z, h } = oculus.anchorPose;
    expect(updraftAt(s, z, h)).toBeGreaterThan(7);
    expect(updraftAt(1500, -470, 50)).toBe(0);

    // Rim-wall rebound ridge-lift & glass-face downdraft
    const rebound = ringWindAt(11500, 900, 450, 0);
    expect(rebound.wh).toBeGreaterThan(1.5);
    expect(rebound.wz).toBeLessThan(-0.5);
    const glassCascade = ringWindAt(11500, 1170, 450, 0);
    expect(glassCascade.wh).toBeLessThan(-0.5);
    expect(fullWindAt(11500,1170,450,0).wh).toBe(glassCascade.wh);
    expect(fullWindAt(11500,-1170,450,0).wh).toBe(ringWindAt(11500,-1170,450,0).wh);

    // High-altitude tailwind corridor between I-01 and I-02 stays gentle and controllable (2-6 m/s)
    const jet = fullWindAt(12200, 290, 520, 0);
    expect(jet.ws).toBeGreaterThan(2);
    expect(jet.ws).toBeLessThan(6.5);
    expect(jet.wh).toBeGreaterThan(0.5);

    const w: World = {
      ground: () => 0, water: () => -10, circ: 24000, halfWidth: 1200,
      wind: (ps, pz, ph) => fullWindAt(ps, pz, ph, 0),
      updraftColumn: updraftColumnAt,
    };
    // Enter the oculus updraft column at 20 m/s: arrests horizontal drift, shoots straight to topH, and locks altitude
    const topH = h + oculus.updraft!.maxLocalH;
    const p = createPlayer(w, s + 12, z);
    p.st.h = h - 40; p.st.mode = 'glide'; p.st.vs = 20; p.st.vh = -1.2;
    for (let i = 0; i < 420; i++) p.update(1 / 60, { ...idleInput, camYaw: 0 });
    expect(Math.abs(p.st.h - topH)).toBeLessThan(0.5);
    expect(Math.abs(p.st.vh)).toBeLessThan(0.15);
    expect(Math.hypot(p.st.vs, p.st.vz)).toBeLessThan(0.5);

    // Steering forward from the locked hover ceiling cleanly exits the updraft column into normal glide
    for (let i = 0; i < 180; i++) p.update(1 / 60, { ...idleInput, moveY: 1, camYaw: 0 });
    expect(Math.abs(p.st.s - s)).toBeGreaterThan(oculus.updraft!.radius);
    expect(p.st.mode).toBe('glide');

    // Steering authority check: gliding inside the strong horizontal jet stream must still turn 90 deg cleanly
    const pTurn = createPlayer(w, 12200, 290);
    pTurn.st.h = 520; pTurn.st.mode = 'glide'; pTurn.st.yaw = 0; pTurn.st.vs = 20; pTurn.st.vz = 0; pTurn.st.vh = -1;
    for (let i = 0; i < 90; i++) pTurn.update(1 / 60, { ...idleInput, camYaw: Math.PI / 2 });
    const diff = Math.abs(Math.atan2(Math.sin(Math.PI / 2 - pTurn.st.yaw), Math.cos(Math.PI / 2 - pTurn.st.yaw)));
    expect(diff).toBeLessThan(0.25);
  });
});
