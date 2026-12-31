import { describe, it, expect } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { NodeIO } from '@gltf-transform/core';
import { inPlaceHips } from '../tools/bake/hipMotion.ts';
import { kneeAt } from '../src/render/footing.ts';
import { alignedPhase, cycle, footPath, groundGait, strideLength } from '../src/render/heroMotion.ts';
import { createPlayer, P, idleInput } from '../src/game/player.ts';

const armature = new Matrix4().makeRotationX(Math.PI / 2).scale(new Vector3(0.01, 0.01, 0.01));
const raw = [0, 0, -100, 7, 15, -108, 2, 30, -100];
const rigPoints = (a: Float32Array, m: Matrix4) => Array.from({ length: a.length / 3 }, (_, i) => new Vector3().fromArray(a, 3 * i).applyMatrix4(m));
describe('traveller motion', () => {
  it('retains vertical weight and a little sway, removes forward travel in the rig frame', () => {
    const [a, b, c] = rigPoints(inPlaceHips(raw, armature.elements, 'Run'), armature);
    expect(b.y - a.y).toBeCloseTo(0.08); expect(b.x).toBeCloseTo(0.035); expect(b.z).toBeCloseTo(a.z); expect(c.distanceTo(a)).toBeLessThan(1e-6);
    const jump = rigPoints(inPlaceHips(raw, armature.elements, 'JumpUp'), armature); expect(jump[1].distanceTo(jump[0])).toBeLessThan(1e-6);
  });
  it('ships the corrected run, not just a corrected baker', async () => {
    const r = (await new NodeIO().read('src/assets/character/mx_anims.glb')).getRoot(), run = r.listAnimations().find(a => a.getName() === 'Run')!;
    const ch = run.listChannels().find(c => c.getTargetPath() === 'translation')!;
    const pts = rigPoints(ch.getSampler()!.getOutput()!.getArray()! as Float32Array, new Matrix4().fromArray(ch.getTargetNode()!.getParentNode()!.getWorldMatrix()));
    const range = (f: (p: Vector3) => number) => Math.max(...pts.map(f)) - Math.min(...pts.map(f));
    expect(range(p => p.y)).toBeGreaterThan(0.06); expect(range(p => p.z)).toBeLessThan(0.001);
  });
  it('lets small speed fluctuations pass without restarting a gait crossfade',()=>{
    let gait='Walk';
    for(const sp of [2.02,1.96,2.09]) { gait=groundGait(gait,sp); expect(gait).toBe('Walk'); }
    gait=groundGait(gait,2.3); expect(gait).toBe('Run'); expect(groundGait(gait,1.97)).toBe('Run');
    expect(groundGait('Sprint',5.15)).toBe('Sprint'); expect(groundGait('Run',5.15)).toBe('Run');
  });
  it('keeps the supporting leg when changing gait, including across the loop seam', () => {
    for (const x of [0.2, 0.63, 0.97]) expect(alignedPhase('Run', 'Walk', alignedPhase('Walk', 'Run', x))).toBeCloseTo(x);
    expect(alignedPhase('Walk', 'Run', 0.20)).toBeCloseTo(0.275); expect(cycle(-0.25)).toBe(0.75);
  });
  it('keeps both leg lengths and the captured knee bend when raising a boot', () => {
    const hip = new Vector3(0, .94, .03), knee = new Vector3(.02, .53, .085), foot = new Vector3(.03, .11, -.01);
    const target = foot.clone().add(new Vector3(0, .16, 0));
    const fitted = kneeAt(hip, knee, foot, target, new Vector3(), new Vector3(), new Vector3());
    expect(fitted.distanceTo(hip)).toBeCloseTo(knee.distanceTo(hip), 6);
    expect(fitted.distanceTo(target)).toBeCloseTo(knee.distanceTo(foot), 6);
    expect(fitted.z).toBeGreaterThan(knee.z);
  });
  it('keeps a straight leg finite at the reach limit', () => {
    const hip = new Vector3(0, 1, 0), knee = new Vector3(0, .55, 0), foot = new Vector3(0, .1, 0);
    const fitted = kneeAt(hip, knee, foot, new Vector3(0, -.25, 0), new Vector3(), new Vector3(), new Vector3());
    expect(fitted.distanceTo(hip)).toBeCloseTo(.45, 6); expect(fitted.z).toBeGreaterThan(0);
  });
  it('exposes the slope of the supporting deck, not the terrain underneath it', () => {
    const g = (s: number, z: number, h?: number) => h !== undefined && h > 7 ? 8 + .2*s - .3*z : -4;
    const pl = createPlayer({ ground: g, water: () => -20, circ: 30000, halfWidth: 1500 }, 15, 0);
    pl.st.h = 11; pl.update(1 / 60, idleInput);
    expect(pl.st.groundS).toBeCloseTo(.2); expect(pl.st.groundZ).toBeCloseTo(-.3);
  });
  it('climbs in surface metres, reverses when descending, and holds its pose when stopped', () => {
    const slope = 8, g = (s: number) => s * slope; const pl = createPlayer({ ground: g, water: () => -100, circ: 30000, halfWidth: 1500 }, 10, 0);
    const st = pl.st; st.mode = 'climb'; const start = st.h, ss = st.s;
    const input = {...idleInput,moveY:1};
    for (let i = 0; i < 60; i++)pl.update(1 / 60, input);
    expect(Math.hypot(st.h - start, st.s - ss)).toBeCloseTo(P.climb, 4); const phase = st.climbPhase;
    pl.update(1 / 60, { ...input, moveY: 0 }); expect(st.climbPhase).toBe(phase);
    for (let i = 0; i < 60; i++)pl.update(1 / 60, { ...input, moveY: -1 }); expect(st.climbPhase).toBeCloseTo(0); expect(st.h).toBeCloseTo(start);
  });
});

it('shortens the foot path and its clock together on ramps without an extreme cliff cadence',()=>{
  expect(strideLength(2,0)).toBeCloseTo(1.9);
  expect(strideLength(2,.4)).toBeLessThan(strideLength(2,0));
  expect(strideLength(2,-.4)).toBe(strideLength(2,.4));
  expect(strideLength(10,2)).toBe(strideLength(5,.64));
});

it('matches boot speed across heel strike and toe-off at walking and running pace',()=>{
  for(const [fast,speed] of [[0,1.7],[.5,3.1],[1,4.7],[1,6.5]]){
    const stride=strideLength(speed,0),hold=.405-.202*fast;
    const sample=(t:number)=>footPath(cycle(t),fast,stride,0);
    const eps=1e-6;
    for(const t of [0,hold]){
      const a=sample(t-eps),b=sample(t+eps);
      expect((b.forward-a.forward)/(2*eps)).toBeCloseTo(-stride,4);
      expect(b.raise).toBeCloseTo(a.raise,6);
      expect(b.roll).toBeCloseTo(a.roll,6);
    }
    expect(sample(0).roll).toBeLessThan(0);
    expect(sample(hold).roll).toBeGreaterThan(0);
    expect(sample(hold/2).raise).toBeCloseTo(0);
    expect(sample(hold/2).forward).toBeCloseTo(0);
    expect(sample((1+hold)/2).raise).toBeGreaterThan(.055+.2*fast);
  }
});
