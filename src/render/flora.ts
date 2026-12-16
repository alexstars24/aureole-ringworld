import { visibleInstances } from './visible.ts';
import { rainShadow } from '../ring/rain-shadow.ts';
// Native plants of the Band (docs/WORLD.md, "Living things"). Bellcaps: fungi the size of
// houses in the Old Forest and wet hollows, pale stems under broad bell caps whose gills glow
// green at night. Placed once for the whole ring (they are landmarks, seen from far away).
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, vec3, float, sin, cos, varying, uniform, normalize, transformNormalToView, mix, smoothstep, positionGeometry, normalGeometry, dot, select, abs, fract, uv, max } from 'three/tsl';
import { ambient } from './light.ts';
import { CIRC, HW, DX, NX, NZ } from '../ring/const.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { regionAt } from '../ring/regions.ts';
import { hash, fbm } from '../ring/noise.ts';

export interface FloraCtx { bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any }; shadowFn: any; uSun: any; uSunE: any; uTime: any; layer: number }

/** One bellcap 1 unit tall: a flared stem, a bell cap with a lip, and the gilled underside. */
function bellcapGeometry() {
  const SEG = 20;
  const lathe = (pts: number[][], part: number) => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), SEG);
    g.setAttribute('part', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(part), 1));
    return g;
  };
  const stem = lathe([[0.0, -0.06], [0.16, -0.06], [0.11, 0.03], [0.075, 0.18], [0.07, 0.42], [0.085, 0.62], [0.11, 0.7], [0.0, 0.71]], 0);
  // the cap, from the lip up to the crown (the lathe winds outward-facing for rising points)
  const cap = lathe([[0.5, 0.5], [0.53, 0.52], [0.52, 0.58], [0.47, 0.7], [0.39, 0.82], [0.27, 0.92], [0.13, 0.98], [0.0, 1.0]], 1);
  // underside: from the stem out to the lip, facing down
  const gills = lathe([[0.05, 0.68], [0.1, 0.67], [0.25, 0.62], [0.4, 0.55], [0.5, 0.5]], 2);
  const g = mergeGeometries([stem, cap, gills])!;
  const b = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'part']) b.setAttribute(k, g.attributes[k]);
  b.setIndex(g.index);
  return b;
}

export function createBellcaps(scene: THREE.Scene, world: WorldData, forest: (s: number, z: number) => number, detailAt: (s: number, z: number) => number, allow: (s: number, z: number, rnd: number) => boolean, C: FloraCtx) {
  // groups in the Old Forest, a few in wet hollows elsewhere: a parent and its smaller ring
  const list: number[][] = [];
  const CELL = 60, NC = CIRC / CELL, NR = Math.floor(2 * HW / CELL);
  for (let cy = 1; cy < NR - 1; cy++) for (let cx = 0; cx < NC; cx++) {
    const h1 = hash(cx, cy, 901), h2 = hash(cx, cy, 902);
    const s = (cx + (h1 & 0xFFFF) / 65536) * CELL, z = -HW + (cy + (h1 >>> 16) / 65536) * CELL;
    if(rainShadow(s,z)>.52)continue;
    const R = regionAt(s + 420 * fbm(s, z, 24, 3, 7));
    const f = forest(s, z), h = sampleField(world.height, s, z), w = sampleField(world.water, s, z);
    if (w > h - 0.5 || h < 3) continue;
    const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
    const p = (R.name === 'Cedar Vale' ? 0.27 * Math.max(0, f - 0.31) : 0) + (flow > 7 && f > 0.3 ? 0.012 : 0);   // under the forest, not on open ground
    if ((h2 & 0xFFFF) / 65536 > p) continue;
    const sl = Math.abs(sampleField(world.height, s + 8, z) - sampleField(world.height, s - 8, z)) / 16 + Math.abs(sampleField(world.height, s, z + 8) - sampleField(world.height, s, z - 8)) / 16;
    if (sl > 0.45 || !allow(s, z, 0.5)) continue;
    const r = (k: number) => (hash(cx, cy, 910 + k) & 0xFFFF) / 65536;
    const big = 15 + 15 * r(0) * r(1);
    list.push([s, z, big, r(2), r(3)]);
    const kids = 2 + Math.floor(r(4) * 4);
    for (let k = 0; k < kids; k++) {
      const a = r(5 + k) * 6.283, d = big * (0.45 + 0.4 * r(10 + k));
      const ks = s + Math.cos(a) * d, kz = z + Math.sin(a) * d;
      if (Math.abs(kz) > HW - 30 || sampleField(world.water, ks, kz) > sampleField(world.height, ks, kz) - 0.3 || !allow(ks, kz, 0.5)) continue;
      list.push([ks, kz, 2.5 + 5 * r(20 + k), r(2), r(30 + k)]);
    }
  }
  // all bellcaps are placed once; those within 900 m are drawn (the trees around them end at 720 m) (refreshed as the camera moves)
  const n = list.length;
  const geo = bellcapGeometry();
  const all = new Float32Array(n * 4), all2 = new Float32Array(n * 4);
  list.forEach(([s, z, size, tint, rr], i) => {
    const h = sampleField(world.height, s, z) + detailAt(s, z);
    const sl = Math.hypot(sampleField(world.height, s + 4, z) - sampleField(world.height, s - 4, z), sampleField(world.height, s, z + 4) - sampleField(world.height, s, z - 4)) / 8;
    all.set([((s % CIRC) + CIRC) % CIRC, z, h - 0.3 - sl * size * 0.15, size], i * 4);
    // heading, cap width, colour, lean
    all2.set([rr * 6.283, 0.85 + 0.45 * ((rr * 7.3) % 1), tint, (rr * 13.7) % 1], i * 4);
  });
  const inst = new Float32Array(n * 4), inst2 = new Float32Array(n * 4);
  const A1 = new THREE.InstancedBufferAttribute(inst, 4), A2 = new THREE.InstancedBufferAttribute(inst2, 4);
  geo.setAttribute('bi', A1); geo.setAttribute('bj', A2);
  geo.instanceCount = 0;
  let lastS = 1e9, lastZ = 1e9;
  const refresh = (camS: number, camZ: number) => {
    let d0 = Math.abs(camS - lastS); d0 = Math.min(d0, CIRC - d0);
    if (d0 < 40 && Math.abs(camZ - lastZ) < 40) return;
    lastS = camS; lastZ = camZ;
    let k = 0;
    for (let i = 0; i < n; i++) {
      let d = Math.abs(all[i * 4] - camS); d = Math.min(d, CIRC - d);
      const dd = Math.hypot(d, all[i * 4 + 1] - camZ);
      if (dd > 900) continue;
      inst.set(all.subarray(i * 4, i * 4 + 4), k * 4); inst2.set(all2.subarray(i * 4, i * 4 + 4), k * 4);
      inst[k * 4 + 3] *= Math.min(1, (900 - dd) / 150);   // grow in at the edge of the range
      k++;
    }
    A1.needsUpdate = true; A2.needsUpdate = true; geo.instanceCount = k;visible.populate();
  };

  const m = new THREE.MeshStandardNodeMaterial();
  const bi = attribute('bi', 'vec4'), bj = attribute('bj', 'vec4');
  const p = positionGeometry, nrm = normalGeometry, part = attribute('part', 'float');
  const ca = cos(bj.x), sa = sin(bj.x);
  // the cap widens per instance; the whole thing leans a little, more toward the top
  const capW = select(part.greaterThan(0.5), bj.y, float(1));
  const lean = p.y.mul(p.y).mul(bj.w.sub(0.5).mul(0.25));
  const lx = p.x.mul(capW).add(lean), lz = p.z.mul(capW);
  const dS = ca.mul(lx).sub(sa.mul(lz)).mul(bi.w), dZ = sa.mul(lx).add(ca.mul(lz)).mul(bi.w), dH = p.y.mul(bi.w);
  m.positionNode = C.bend(bi.x.add(dS), bi.z.add(dH), bi.y.add(dZ));
  (m as any).receivedShadowPositionNode = varying(C.bend(bi.x.add(dS), bi.z.add(dH), bi.y.add(dZ)), 'vWorldBc');
  const fr = C.frame(bi.x);
  const nL = normalize(vec3(nrm.x.div(capW), nrm.y, nrm.z.div(capW)));
  const nS = vec3(ca.mul(nL.x).sub(sa.mul(nL.z)), nL.y, sa.mul(nL.x).add(ca.mul(nL.z)));
  const nW = normalize(fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z)));
  m.normalNode = transformNormalToView(nW);
  const u = uv().x, v = uv().y, partF: any = varying(part, 'vPartBc');
  // stem: cream with long fibres; cap: ochre, rust or a pale grey-violet, flecked with scales;
  // gills: fine radial plates
  const fib = sin(u.mul(6.283 * 40).add(sin(v.mul(17)).mul(2))).mul(0.5).add(0.5);
  const stemCol = vec3(0.46, 0.43, 0.36).mul(fib.mul(0.15).add(0.85)).mul(smoothstep(0.0, 0.12, p.y).mul(0.35).add(0.65));
  const capBase = mix(mix(vec3(0.34, 0.25, 0.15), vec3(0.29, 0.14, 0.085), smoothstep(0.3, 0.6, bj.z)), vec3(0.29, 0.26, 0.30), smoothstep(0.7, 0.9, bj.z));
  const fleck = smoothstep(0.82, 0.9, fract(sin(u.mul(173).floor().mul(12.9898).add(v.mul(41).floor().mul(78.233))).mul(43758.5453)));
  const capCol = mix(capBase.mul(v.mul(0.35).add(0.75)), vec3(0.62, 0.58, 0.5), fleck.mul(smoothstep(0.3, 0.9, v)).mul(0.6));
  const plates = abs(sin(u.mul(6.283 * 72))).pow(1.5);
  const gillCol = vec3(0.3, 0.27, 0.22).mul(plates.mul(0.5).add(0.5));
  const col = select(partF.lessThan(0.5), stemCol, select(partF.lessThan(1.5), capCol, gillCol));
  m.colorNode = col;
  m.roughnessNode = select(partF.lessThan(1.5).and(partF.greaterThan(0.5)), float(0.55), float(0.85));
  m.metalnessNode = float(0);
  const day: any = varying(C.shadowFn({ P: C.bend(bi.x, bi.z.add(bi.w), bi.y), L: C.uSun }), 'vDayBc');
  const up = dot(nW, fr.up).mul(0.5).add(0.5);
  // the gills glow a cold green once the Eye's light is gone, brightest near the stem, breathing slowly
  const night = float(1).sub(day);
  const breathe = sin(C.uTime.mul(0.4).add(bi.x.mul(0.01))).mul(0.15).add(0.85);
  const glow = vec3(0.22, 1.0, 0.55).mul(plates.mul(0.8).add(0.2)).mul(smoothstep(1.0, 0.0, v).mul(0.7).add(0.3)).mul(night).mul(breathe).mul(0.07);
  // The struck stem pulses first, then the fruiting bodies on the same
  // patch. Attenuate by distance so the next grove stays asleep.
  const tapped=uniform(new THREE.Vector3(0,0,-100));
  const radius=bi.xy.sub(tapped.xy).length(),age=C.uTime.sub(tapped.z).sub(radius.mul(.145)).sub(p.y.mul(.72));
  const flash=smoothstep(0,.34,age).mul(smoothstep(.5,3.7,age).oneMinus()).mul(smoothstep(12,36,radius).oneMinus());
  m.emissiveNode = col.mul(ambient(day, up, C.uSunE))
    .add(vec3(.027,.328,.162).mul(flash).mul(plates.mul(.65).add(.35))
      .mul(select(partF.lessThan(.5),fib.mul(.33).add(.13),float(1)))).add(select(partF.greaterThan(1.5), glow, vec3(0)))
    // a faint green spill on the stem under the cap
    .add(select(partF.lessThan(0.5), vec3(0.1, 0.45, 0.25).mul(smoothstep(0.35, 0.68, p.y)).mul(night).mul(0.03), vec3(0)));
  void max;
  const visible=visibleInstances(scene,geo,m,C.layer,'bi','bj');
  function update(s:number,z:number,eye:THREE.Frustum,column:THREE.Frustum){
    refresh(s,z);visible.trim(eye,column);
  }
  return { count: n, list, update, tap(s:number,z:number){tapped.value.set(s,z,C.uTime.value);} };
}
