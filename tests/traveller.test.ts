import { describe, it, expect } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { NodeIO } from '@gltf-transform/core';
import { inPlaceHips } from '../tools/bake/hipMotion.ts';
import { alignedPhase, cycle } from '../src/render/heroMotion.ts';
import { createPlayer, P, type Input } from '../src/game/player.ts';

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
  it('keeps the supporting leg when changing gait, including across the loop seam', () => {
    for (const x of [0.2, 0.63, 0.97]) expect(alignedPhase('Run', 'Walk', alignedPhase('Walk', 'Run', x))).toBeCloseTo(x);
    expect(alignedPhase('Walk', 'Run', 0.20)).toBeCloseTo(0.275); expect(cycle(-0.25)).toBe(0.75);
  });
  it('climbs in surface metres, reverses when descending, and holds its pose when stopped', () => {
    const slope = 8, g = (s: number) => s * slope; const pl = createPlayer({ ground: g, water: () => -100, circ: 30000, halfWidth: 1500 }, 10, 0);
    const st = pl.st; st.mode = 'climb'; const start = st.h, ss = st.s;
    const input: Input = { moveX: 0, moveY: 1, camYaw: 0, sprint: false, walk: false, jump: false, jumpPressed: false, down: false, toggleFly: false };
    for (let i = 0; i < 60; i++)pl.update(1 / 60, input);
    expect(Math.hypot(st.h - start, st.s - ss)).toBeCloseTo(P.climb, 4); const phase = st.climbPhase;
    pl.update(1 / 60, { ...input, moveY: 0 }); expect(st.climbPhase).toBe(phase);
    for (let i = 0; i < 60; i++)pl.update(1 / 60, { ...input, moveY: -1 }); expect(st.climbPhase).toBeCloseTo(0); expect(st.h).toBeCloseTo(start);
  });
});
