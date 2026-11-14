// Trees: a forest map shared with the ground shader, two procedurally built species,
// and deterministic placement refreshed around the camera.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, smoothstep, length, positionGeometry, normalGeometry, mx_noise_float, vec2, dot } from 'three/tsl';
import { CIRC, HW, DX, NX, NZ } from '../ring/const.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { regionAt } from '../ring/regions.ts';
import { fbm, hash, mulberry } from '../ring/noise.ts';

export const FX = NX / 4, FZ = NZ / 4, FD = DX * 4;   // forest map: 1500 x 187, 16 m cells

/** Forest density 0..1 on a 16 m grid: moderate slopes in moist country, broken into stands. */
export function forestMap(world: WorldData) {
  const f = new Uint8Array(FX * FZ);
  for (let y = 0; y < FZ; y++) for (let x = 0; x < FX; x++) {
    const s = (x + 0.5) * FD, z = -HW + (y + 0.5) * FD;
    const h = sampleField(world.height, s, z), w = sampleField(world.water, s, z);
    if (w > h - 0.3 || h < 2.5) continue;
    const gx = (sampleField(world.height, s + 8, z) - sampleField(world.height, s - 8, z)) / 16;
    const gz = (sampleField(world.height, s, z + 8) - sampleField(world.height, s, z - 8)) / 16;
    const slope = Math.hypot(gx, gz);
    const R = regionAt(s + 420 * fbm(s, z, 24, 3, 7));
    const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
    const wet = Math.min(1, Math.max(0, (flow - 4) / 7));
    const stands = fbm(s, z, 160, 4, 301) + 0.35 * wet - 0.25 * R.arid + (R.name === 'Old Forest' ? 0.35 : 0);
    const sl = Math.min(1, Math.max(0, (slope - 0.02) / 0.1)) * Math.min(1, Math.max(0, (0.85 - slope) / 0.3));
    const snowLine = 400 - R.cold * 150;
    let d = sl * (1 - R.arid) * Math.min(1, Math.max(0, (stands + 0.05) / 0.25)) * Math.min(1, Math.max(0, (snowLine - 40 - h) / 60));
    if (R.name === 'Wetland' || R.name === 'Red Canyon') d *= 0.25;
    f[y * FX + x] = Math.round(Math.min(1, d) * 255);
  }
  return f;
}

// ---------- geometry ----------
type Geo = { pos: number[]; nrm: number[]; col: number[]; idx: number[] };
const pushV = (g: Geo, p: number[], n: number[], c: number[]) => { g.pos.push(...p); g.nrm.push(...n); g.col.push(...c); return g.pos.length / 3 - 1; };

function cone(g: Geo, y0: number, y1: number, r: number, sides: number, col: number[], rnd: () => number, droop = 0) {
  const base = g.pos.length / 3, slope = r / (y1 - y0);
  for (let k = 0; k <= sides; k++) {
    const a = k / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const jr = r * (k % 2 ? 0.72 + 0.15 * rnd() : 1.0 + 0.2 * rnd());          // ragged branch tips
    const n = [c, slope + 0.4, s], l = Math.hypot(n[0], n[1], n[2]);
    pushV(g, [c * jr, y0 - droop * (k % 2 ? 0.3 : 1) * (0.5 + rnd()), s * jr], [n[0] / l, n[1] / l, n[2] / l], col.map(v => v * (k % 2 ? 0.7 : 1.15) * (0.8 + 0.25 * rnd())));
  }
  const tip = pushV(g, [0, y1, 0], [0, 1, 0], col.map(v => v * 1.15));
  for (let k = 0; k < sides; k++) g.idx.push(base + k, tip, base + k + 1);
  // underside so the crown is closed from below
  const ctr = pushV(g, [0, y0 + (y1 - y0) * 0.15, 0], [0, -1, 0], col.map(v => v * 0.35));
  for (let k = 0; k < sides; k++) g.idx.push(base + k + 1, ctr, base + k);
}
function cylinder(g: Geo, y0: number, y1: number, r0: number, r1: number, sides: number, col: number[], x = 0, z = 0) {
  const base = g.pos.length / 3;
  for (let k = 0; k <= sides; k++) {
    const a = k / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pushV(g, [x + c * r0, y0, z + s * r0], [c, 0, s], col); pushV(g, [x + c * r1, y1, z + s * r1], [c, 0, s], col);
  }
  for (let k = 0; k < sides; k++) { const a = base + k * 2; g.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
}
function blob(g: Geo, cx: number, cy: number, cz: number, r: number, col: number[], rnd: () => number) {
  // an indexed low-poly sphere (42 vertices) instead of a non-indexed one (960)
  const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv'));
  const p = geo.attributes.position, base = g.pos.length / 3, seed = rnd() * 100;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.28 * Math.sin(x * 5.1 + seed) * Math.sin(y * 4.3 + seed * 1.3) * Math.sin(z * 4.7 + seed * 0.7) + 0.12 * (rnd() - 0.5);
    const shade = 0.55 + 0.45 * Math.max(0, (y + 1) / 2);   // darker inside and underneath
    pushV(g, [cx + x * r * k, cy + y * r * k * 0.85, cz + z * r * k], [x, y, z], col.map(v => v * shade * (0.85 + 0.3 * rnd())));
  }
  // polyhedron geometries are non-indexed: every three vertices form a triangle
  const ix = geo.index;
  if (ix) for (let i = 0; i < ix.count; i++) g.idx.push(base + ix.getX(i));
  else for (let i = 0; i < p.count; i++) g.idx.push(base + i);
  geo.dispose();
}
function build(g: Geo) {
  const b = new THREE.InstancedBufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  b.setAttribute('vcol', new THREE.Float32BufferAttribute(g.col, 3));
  b.setIndex(g.idx);
  return b;
}
/** Spruce-like conifer, 1 unit tall (scaled per instance). */
function conifer() {
  const g: Geo = { pos: [], nrm: [], col: [], idx: [] }, r = mulberry(11);
  cylinder(g, -0.05, 0.35, 0.025, 0.012, 7, [0.10, 0.07, 0.05]);
  const tiers = 10;
  for (let t = 0; t < tiers; t++) {
    const y0 = 0.1 + t * 0.088, y1 = y0 + 0.24 - t * 0.008, rad = 0.27 * Math.pow(1 - t / tiers, 0.9) + 0.03;
    cone(g, y0, Math.min(1, y1), rad, 16, [0.035, 0.065, 0.035], r, 0.045);
  }
  return build(g);
}
/** Broadleaf with a forked trunk and a crown of lumpy clusters, 1 unit tall. */
function broadleaf() {
  const g: Geo = { pos: [], nrm: [], col: [], idx: [] }, r = mulberry(23);
  cylinder(g, -0.05, 0.45, 0.04, 0.026, 7, [0.11, 0.085, 0.06]);
  cylinder(g, 0.4, 0.62, 0.022, 0.012, 6, [0.11, 0.085, 0.06], 0.06, 0.02);
  cylinder(g, 0.4, 0.6, 0.02, 0.011, 6, [0.11, 0.085, 0.06], -0.05, -0.03);
  const crown: [number, number, number, number][] = [[0, 0.68, 0, 0.24], [0.15, 0.6, 0.06, 0.17], [-0.13, 0.62, -0.08, 0.17], [0.04, 0.82, -0.06, 0.16], [-0.06, 0.56, 0.14, 0.14], [0.08, 0.55, -0.15, 0.14]];
  for (const [x, y, z, rad] of crown) blob(g, x, y, z, rad, [0.06, 0.095, 0.035], r);
  return build(g);
}

export interface TreeCtx {
  bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any };
  shadowFn: any; uSun: any; uSunE: any; uTime: any; layer: number;
}

const MAXT = 24000;
export function createTrees(scene: THREE.Scene, world: WorldData, forest: Uint8Array, C: TreeCtx) {
  const kinds = [conifer(), broadleaf()].map((geo, kind) => {
    const inst = new Float32Array(MAXT * 4), inst2 = new Float32Array(MAXT * 4);
    const a1 = new THREE.InstancedBufferAttribute(inst, 4), a2 = new THREE.InstancedBufferAttribute(inst2, 4);
    a1.setUsage(THREE.DynamicDrawUsage); a2.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('ti', a1); geo.setAttribute('tj', a2); geo.instanceCount = 0;
    const m = new THREE.MeshStandardNodeMaterial();
    const ti = attribute('ti', 'vec4'), tj = attribute('tj', 'vec4');   // ti: s, z, h, height | tj: heading, width, tint, fade
    const p = positionGeometry, n = normalGeometry;
    const ca = cos(tj.x), sa = sin(tj.x);
    // sway: the crown moves, the base stays
    const sway = sin(C.uTime.mul(0.9).add(ti.x.mul(0.05)).add(ti.y.mul(0.07))).mul(p.y.mul(p.y)).mul(0.012);
    const lx = p.x.mul(tj.y).add(sway), lz = p.z.mul(tj.y), ly = p.y;
    const dS = ca.mul(lx).sub(sa.mul(lz)).mul(ti.w), dZ = sa.mul(lx).add(ca.mul(lz)).mul(ti.w), dH = ly.mul(ti.w).mul(tj.w);
    m.positionNode = C.bend(ti.x.add(dS), ti.z.add(dH), ti.y.add(dZ));
    (m as any).receivedShadowPositionNode = varying(C.bend(ti.x.add(dS), ti.z.add(dH), ti.y.add(dZ)), 'vWorldTr' + kind);
    const fr = C.frame(ti.x);
    const nS = normalize(vec3(ca.mul(n.x).sub(sa.mul(n.z)), n.y, sa.mul(n.x).add(ca.mul(n.z))));
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    m.normalNode = transformNormalToView(varying(nW, 'vNTr' + kind));
    const vc = attribute('vcol', 'vec3');
    const tint = mix(vec3(0.85, 1.0, 0.8), vec3(1.2, 1.1, 0.85), tj.z);
    const col = varying(vc.mul(tint), 'vColTr' + kind);
    // leaf-scale shading noise so crowns are not smooth blobs up close
    const leafN = mx_noise_float(vec2(ti.x, ti.y).add(vec2(p.x.add(p.y), p.z.add(p.y)).mul(ti.w).mul(2.6))).mul(0.4).add(0.95)
      .mul(mx_noise_float(vec2(p.x.mul(31).add(ti.x), p.y.mul(37).add(p.z.mul(29)))).mul(0.25).add(1));
    m.colorNode = col.mul(leafN);
    m.roughnessNode = float(0.85); m.metalnessNode = float(0);
    const day = C.shadowFn({ P: C.bend(ti.x, ti.z.add(3), ti.y), L: C.uSun });
    const up = dot(nW, fr.up).mul(0.5).add(0.5);
    m.emissiveNode = col.mul(vec3(0.32, 0.45, 0.75).mul(C.uSunE).mul(day.mul(0.07).add(0.042)).mul(up.mul(0.7).add(0.3)));
    const mesh = new THREE.Mesh(geo, m);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.layers.set(C.layer);
    scene.add(mesh);
    return { geo, inst, inst2, a1, a2, n: 0 };
  });
  void smoothstep; void length;

  // deterministic candidates on a 9 m grid; refreshed when the camera has moved 60 m
  const CELL = 9, RAD = 720;
  let lastS = 1e9, lastZ = 1e9;
  const fAt = (s: number, z: number) => {
    const u = (((s % CIRC) + CIRC) % CIRC) / FD - 0.5, v = Math.min(FZ - 1.001, Math.max(0, (z + HW) / FD - 0.5));
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, xa = ((x0 % FX) + FX) % FX, xb = (xa + 1) % FX;
    return ((forest[y0 * FX + xa] * (1 - fx) + forest[y0 * FX + xb] * fx) * (1 - fy) + (forest[(y0 + 1) * FX + xa] * (1 - fx) + forest[(y0 + 1) * FX + xb] * fx) * fy) / 255;
  };
  return {
    update(camS: number, camZ: number) {
      let ds = Math.abs(camS - lastS); ds = Math.min(ds, CIRC - ds);
      if (ds < 60 && Math.abs(camZ - lastZ) < 60) return;
      lastS = camS; lastZ = camZ;
      for (const k of kinds) k.n = 0;
      const c0 = Math.floor((camS - RAD) / CELL), c1 = Math.floor((camS + RAD) / CELL);
      const r0 = Math.max(0, Math.floor((camZ - RAD + HW) / CELL)), r1 = Math.min(Math.floor(2 * HW / CELL) - 1, Math.floor((camZ + RAD + HW) / CELL));
      for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
        const wcx = ((cx % (CIRC / CELL)) + CIRC / CELL) % (CIRC / CELL);
        const h1 = hash(wcx, cy, 501), h2 = hash(wcx, cy, 502), h3 = hash(wcx, cy, 503);
        const s = (wcx + (h1 & 0xFFFF) / 65536) * CELL, z = -HW + (cy + (h1 >>> 16) / 65536) * CELL;
        let dS = Math.abs(s - camS); dS = Math.min(dS, CIRC - dS);
        const d = Math.hypot(dS, z - camZ); if (d > RAD) continue;
        const f = fAt(s, z);
        // forests where the map says so, a scatter of single trees elsewhere
        const p = f * 0.85 + 0.012;
        if ((h2 & 0xFFFF) / 65536 > p) continue;
        const h = sampleField(world.height, s, z);
        if (sampleField(world.water, s, z) > h - 0.3 || h < 2) continue;
        if (f < 0.05 && sampleField(world.height, s + 6, z) - h > 3) continue;   // lone trees avoid steep ground
        const R = regionAt(s);
        const coldness = R.cold + Math.max(0, (h - 200) / 250);
        const kind = (h3 & 0xFF) / 255 < 0.25 + 0.6 * Math.min(1, coldness) ? 0 : 1;
        const K = kinds[kind]; if (K.n >= MAXT) continue;
        const r4 = ((h3 >>> 8) & 0xFFFF) / 65536, r5 = (h3 >>> 24) / 255;
        const height = (kind === 0 ? 14 : 11) * (0.65 + 0.7 * r4) * (0.75 + 0.35 * f);
        const fade = Math.min(1, Math.max(0, (RAD - d) / 120));
        const o = K.n * 4;
        K.inst[o] = s; K.inst[o + 1] = z; K.inst[o + 2] = h - 0.3; K.inst[o + 3] = height;
        K.inst2[o] = r5 * 6.283; K.inst2[o + 1] = kind === 0 ? 0.85 + 0.3 * r4 : 0.9 + 0.5 * r5; K.inst2[o + 2] = (h2 >>> 16) / 65536; K.inst2[o + 3] = fade;
        K.n++;
      }
      for (const k of kinds) {
        k.a1.needsUpdate = true; k.a2.needsUpdate = true;
        k.a1.clearUpdateRanges(); k.a1.addUpdateRange(0, k.n * 4); k.a2.clearUpdateRanges(); k.a2.addUpdateRange(0, k.n * 4);
        k.geo.instanceCount = k.n;
      }
    },
    count: () => kinds[0].n + kinds[1].n,
  };
}
