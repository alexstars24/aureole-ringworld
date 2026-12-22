import { describe, it, expect } from 'vitest';
import { vaultSection, PILOT_ISLANDS, buildSkyIslands, court, courtSite, courtClearing, islandView, skyPoolAt, poolCurrent, poolSection, fallPath, cascadeAt } from '../src/ring/sky-islands.ts';
import { locality } from '../src/ring/atlas.ts';
import { islandGroves } from '../src/ring/groves.ts';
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

  it('shares both vaults with the camera and body without closing the entrance',()=>{
    const m=new Masonry();
    buildSkyIslands(m);
    for(const {core,anchorPose:p} of PILOT_ISLANDS){
      if(!core)continue;
      const [s,h,z]=core.localPos,X=p.s+s,Z=p.z+z,Y=p.h+h;
      const {radius,angle,lintelY,stations,halfW,frame}=vaultSection(core);
      const at=(d:number,a=angle,side=0):[number,number]=>[
        X+Math.cos(a)*d-Math.sin(a)*side,Z+Math.sin(a)*d+Math.cos(a)*side];
      expect(m.support(...at(radius*.72),Y+core.floorY+.1)).toBeCloseTo(Y+core.floorY);
      const wall=(radius+1)*Math.cos(Math.PI/8),feet=Y-4;
      for(let i=1;i<8;i++){
        const point=at(wall,angle+i*Math.PI/4);
        expect(m.eyeGap(...point,feet,.02)).toBeLessThan(0);
        expect(m.push(...point,feet,.32,1.8)).not.toEqual(point);
      }
      expect(m.eyeGap(...at(wall),feet,.02)).toBeGreaterThan(0);
      expect(m.soffit(...at(wall),feet)).toBeCloseTo(Y+lintelY);
      expect(m.eyeGap(...at(core.radius*1.44),Y,.02)).toBeLessThan(0);
      for(const d of stations){
        expect(m.eyeGap(...at(d+.5,angle,halfW+frame/2),feet,.02)).toBeLessThan(0);
        expect(m.push(...at(d+.5),feet,.32,1.8)).toEqual(at(d+.5));
      }
    }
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

  it('has a continuous ford from the four steps into the pool with dry margins',()=>{
    const island=buildSkyIslands().find(q=>q.spec.cascade)!;
    const {spec}=island,p=spec.anchorPose,f=spec.cascade!,bed=island.worldStrata[0];
    let previous=Infinity;
    for(let u=-63.8;u<=-30;u+=.125){
      const cut=poolSection(spec,u);
      expect(cut.h).toBeLessThanOrEqual(previous);
      previous=cut.h;
      for(const side of [-1,0,1]){
        const v=cut.centre+side*cut.halfWidth;
        const s=p.s+spec.pool!.localS+u*f.dirS-v*f.dirZ,z=p.z+spec.pool!.localZ+u*f.dirZ+v*f.dirS;
        const depth=p.h+cut.h-bed.at(s,z)!.high;
        if(side===0){
          expect(depth).toBeGreaterThan(.13);
          expect(depth).toBeLessThan(1.25);
          expect(skyPoolAt(s,z,p.h+cut.h)).toBeCloseTo(p.h+cut.h);
        }else expect(depth).toBeLessThan(0);
      }
    }
  });

  it('slows a wading stride against the flow while a stationary traveller holds position',()=>{
    const walk=(depth:number,s:number,moveY=1)=>{
      const pl=createPlayer({circ:24000,halfWidth:1200,water:()=>depth,ground:()=>0,current:()=>({s,z:0})},1400,0);
      for(let i=0;i<90;i++)pl.update(1/60,{...idleInput,moveY});
      expect(pl.st.mode).toBe('ground');
      return pl.st.s-1400;
    };
    expect(walk(.82,1.3,0)).toBe(0);
    expect(walk(.82,1.3)).toBeLessThan(walk(0,0));
    expect(walk(.82,-1.3)).toBeLessThan(walk(.82,1.3));
  });

  it('roots the upland stands on their own shelf, outside the royal approaches and wet bed',()=>{
    const m=new Masonry();
    const islands=buildSkyIslands(m);
    const all=islandGroves(m.strata);
    for(const {spec,worldStrata} of islands.filter(q=>q.spec.core)){
      const p=spec.anchorPose;
      const trees=all.filter(t=>t.kind===0&&Math.hypot(t.s-p.s,t.z-p.z)<spec.radius);
      expect(trees.length).toBeGreaterThan(35);
      for(const t of trees){
        const q=worldStrata[0].at(t.s,t.z)!;
        expect(q.high).toBeCloseTo(t.h+.29);
        if(spec.pool)expect(t.h).toBeGreaterThan(p.h+spec.pool.localSurfaceH);
        if(spec===court.island)expect(courtClearing(t.s-p.s,t.z-p.z)).toBe(false);
      }
    }
  });

  it('carries a swimmer through the bend into free fall without snapping to the reservoir',()=>{
    const m=new Masonry();
    const {spec}=buildSkyIslands(m).find(q=>q.spec.cascade)!;
    const f=spec.cascade!,p=spec.anchorPose;
    const point=(u:number,v=0)=>{
      const x=poolSection(spec,u).centre+v;
      return [p.s+spec.pool!.localS+u*f.dirS-x*f.dirZ,p.z+spec.pool!.localZ+u*f.dirZ+x*f.dirS] as const;
    };
    const speed=(u:number,v=0)=>{
      const q=poolCurrent(...point(u,v));return q.s*f.dirS+q.z*f.dirZ;
    };
    expect(speed(41)).toBeGreaterThan(speed(49));
    expect(speed(58)).toBeGreaterThan(speed(51));
    expect(speed(45,6)).toBeLessThan(speed(45)*.65);
    expect(speed(72)).toBeGreaterThan(speed(33)*2);
    expect(m.support(...point(46,7),520)).toBeGreaterThan(515.65);
    const water=(s:number,z:number)=>skyPoolAt(s,z,p.h)??255;
    for(const rate of [30,60]){
      const start=point(19);
      const player=createPlayer({circ:24000,halfWidth:1200,current:poolCurrent,water,
        ground:(s,z,h=520)=>Math.max(231,m.support(s,z,h)),
        collide:(s,z,r,h)=>m.push(s,z,h,r,1.78)},...start);
      const st=player.st;
      Object.assign(st,{mode:'swim',h:water(...start)-1.25});
      for(let i=0;i<90*rate&&st.mode==='swim';i++)player.update(1/rate,idleInput);
      expect(st.mode).toBe('air');
      expect(st.h).toBeGreaterThan(514);
      expect(st.vs*f.dirS+st.vz*f.dirZ).toBeGreaterThan(1.85);
      const [x,y]=point(f.run);
      expect(Math.hypot(x-st.s,y-st.z)).toBeLessThan(.32);
      if(rate===30){
        player.update(1/rate,{...idleInput,jumpPressed:true});
        expect(st.mode).toBe('glide');
      }else{
        for(let i=0;i<12*rate&&st.mode==='air';i++)player.update(1/rate,idleInput);
        expect(st.mode).toBe('swim');
        expect(st.h).toBeCloseTo(253.75);
      }
    }
    const lip=cascadeAt(0,520),foot=cascadeAt(0),path=fallPath(spec);
    expect([lip.s,lip.z]).toEqual(point(f.run));
    expect(foot.h).toBeCloseTo(lip.h-4.905*path.duration**2);
    expect(foot.s).toBeCloseTo(lip.s+speed(f.run)*path.duration*f.dirS+foot.ds);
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
    fold.update(1 / 60, { ...idleInput, jumpPressed: true });
    for (let i = 0; i < 60; i++) {
      dive.update(1 / 60, { ...idleInput, moveY: 1, pitch: -1.36 });
      fold.update(1 / 60, idleInput);
    }
    expect(dive.st.h).toBeLessThan(h - 4);
    expect(fold.st.mode).toBe('air');
    expect(fold.st.vh).toBeLessThan(0);
    fold.update(1 / 60, { ...idleInput, jumpPressed: true });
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
