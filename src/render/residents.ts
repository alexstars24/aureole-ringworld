// Villagers: stylised figures (the world is realistic, people may be stylised) who walk the
// lanes of their village, pause, turn back, or stand about on the green. Positions are
// stepped on the CPU (a few hundred people); limbs swing in the vertex shader.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, positionGeometry, normalGeometry, select, dot, hash, abs } from 'three/tsl';
import { CIRC } from '../ring/const.ts';
import type { Village } from '../ring/villages.ts';
import { mulberry } from '../ring/noise.ts';

// colour slots per vertex: 0 tunic, 1 legs, 2 skin, 3 hair, 4 shoes; limb ids: 0 body, 1-2 legs, 3-4 arms
function figure() {
  const pos: number[] = [], nrm: number[] = [], slot: number[] = [], limb: number[] = [], idx: number[] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, sl: number, lb: number, taper = 1) => {
    const b = pos.length / 3, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const P = (x: number, y: number, z: number) => { const t = y === y1 ? taper : 1; return [cx + (x - cx) * t, y, cz + (z - cz) * t]; };
    const faces: [number[][], number[]][] = [
      [[P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], [0, 0, 1]], [[P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0)], [0, 0, -1]],
      [[P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1)], [1, 0, 0]], [[P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0)], [-1, 0, 0]],
      [[P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)], [0, 1, 0]], [[P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], [0, -1, 0]],
    ];
    for (const [q, n] of faces) {
      const i = pos.length / 3;
      for (const p of q) { pos.push(...p); nrm.push(...n); slot.push(sl); limb.push(lb); }
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    void b;
  };
  // legs and shoes
  for (const [lb, x] of [[1, -0.1], [2, 0.1]] as const) { box(x - 0.065, x + 0.065, 0.08, 0.86, -0.07, 0.07, 1, lb); box(x - 0.07, x + 0.07, 0, 0.09, -0.09, 0.12, 4, lb); }
  // tunic, flared below the belt, a belt line, shoulders
  box(-0.21, 0.21, 0.62, 0.98, -0.13, 0.13, 0, 0, 0.82);
  box(-0.19, 0.19, 0.98, 1.42, -0.11, 0.11, 0, 0);
  box(-0.195, 0.195, 0.95, 1.0, -0.115, 0.115, 1, 0);
  // arms with hands
  for (const [lb, x] of [[3, -0.25], [4, 0.25]] as const) { box(x - 0.055, x + 0.055, 0.86, 1.4, -0.06, 0.06, 0, lb); box(x - 0.045, x + 0.045, 0.76, 0.87, -0.045, 0.045, 2, lb); }
  // neck, head, hair
  box(-0.05, 0.05, 1.42, 1.5, -0.05, 0.05, 2, 0);
  const head = mergeVertices(new THREE.IcosahedronGeometry(0.115, 1).deleteAttribute('normal').deleteAttribute('uv')), hp = head.attributes.position;
  for (const [sl, dy, sc, cut] of [[2, 1.6, 1, -9], [3, 1.625, 1.07, 1.6]] as const) {
    const b = pos.length / 3;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), l = Math.hypot(x, y, z);
      // hair: a cap over the top and back of the head, pushed inside the face
      const yy = sl === 3 && (y < -0.01 || (z > 0.05 && y < 0.07)) ? Math.max(y, 0.0) * 0.2 - 0.02 : y;
      pos.push(x * sc, dy + yy * sc * 1.1, z * sc - (sl === 3 && z > 0.05 && y < 0.07 ? 0.04 : 0)); nrm.push(x / l, y / l, z / l); slot.push(sl); limb.push(0);
      void cut;
    }
    for (let i = 0; i < head.index!.count; i++) idx.push(b + head.index!.getX(i));
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('slot', new THREE.Float32BufferAttribute(slot, 1));
  g.setAttribute('limb', new THREE.Float32BufferAttribute(limb, 1));
  g.setIndex(idx);
  return g;
}

interface Walker {
  v: Village; path: [number, number][]; cum: number[]; a: number; b: number; t: number; dir: number;
  speed: number; pause: number; idle: boolean; s: number; z: number; f: number; phase: number; home: number; seed: number;
}

export function createResidents(scene: THREE.Scene, villages: Village[], groundAt: (s: number, z: number) => number, C: { bend: any; frame: any; shadowFn: any; uSun: any; uSunE: any; layer: number }) {
  const r = mulberry(4242), people: Walker[] = [];
  for (const v of villages) {
    const n = Math.min(34, Math.round(v.houses.length * 0.4) + 6);
    const lanes = v.lanes.filter(p => p.length > 2);
    for (let k = 0; k < n; k++) {
      const idle = r() < 0.3 || !lanes.length;
      let path: [number, number][] = [[v.site.s, v.site.z], [v.site.s + 1, v.site.z]];
      if (!idle) path = lanes[Math.floor(r() * lanes.length)];
      const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
      const total = cum[cum.length - 1], reach = Math.min(total, v.site.r * 0.95);
      const a = r() * reach * 0.6, b = a + (reach - a) * (0.4 + 0.6 * r());
      const ang = r() * Math.PI * 2, gr = 6 + 8 * r();
      people.push({ v, path, cum, a, b, t: a + (b - a) * r(), dir: r() < 0.5 ? 1 : -1, speed: 1.0 + 0.5 * r(), pause: 0, idle,
        s: v.site.s + Math.cos(ang) * gr, z: v.site.z + Math.sin(ang) * gr, f: ang + Math.PI + (r() - 0.5), phase: r() * 6, home: r(), seed: r() });
    }
  }
  const N = people.length, geo = figure();
  const pa = new Float32Array(N * 4), pb = new Float32Array(N * 4);
  const A1 = new THREE.InstancedBufferAttribute(pa, 4), A2 = new THREE.InstancedBufferAttribute(pb, 4);
  A1.setUsage(THREE.DynamicDrawUsage); A2.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('pi', A1); geo.setAttribute('pj', A2); geo.instanceCount = N;

  const m = new THREE.MeshLambertNodeMaterial();
  const pi = attribute('pi', 'vec4'), pj = attribute('pj', 'vec4');   // pi: s, z, h, heading | pj: phase, moving, seed, scale
  const p = positionGeometry, n = normalGeometry, limb = attribute('limb', 'float'), slot = attribute('slot', 'float');
  // limbs swing about the hip (0.86 m) and shoulder (1.4 m); arms against legs
  const isLeg = limb.greaterThan(0.5).and(limb.lessThan(2.5)), isArm = limb.greaterThan(2.5);
  const side = select(limb.equal(1).or(limb.equal(4)), float(1), float(-1));
  const ang = sin(pj.x).mul(pj.y).mul(select(isLeg, float(0.55), float(0.4))).mul(side).mul(select(isLeg.or(isArm), float(1), float(0)));
  const pivot = select(isLeg, float(0.86), float(1.4));
  const ca = cos(ang), sa = sin(ang), dy = p.y.sub(pivot);
  const ly = pivot.add(dy.mul(ca)).sub(p.z.mul(sa)), lz = dy.mul(sa).add(p.z.mul(ca));
  const bob = abs(sin(pj.x)).mul(pj.y).mul(0.035);
  const X = p.x.mul(pj.w), Y = ly.add(bob).mul(pj.w), Z = lz.mul(pj.w);
  const sf = sin(pi.w), cf = cos(pi.w);
  const sS = pi.x.add(X.mul(sf)).add(Z.mul(cf)), zS = pi.y.sub(X.mul(cf)).add(Z.mul(sf)), hS = pi.z.add(Y);
  m.positionNode = C.bend(sS, hS, zS);
  (m as any).receivedShadowPositionNode = varying(C.bend(sS, hS, zS), 'vWorldPp');
  const nz2 = n.y.mul(sa).add(n.z.mul(ca)), ny2 = n.y.mul(ca).sub(n.z.mul(sa));
  const nS = vec3(n.x.mul(sf).add(nz2.mul(cf)), ny2, n.x.mul(cf).negate().add(nz2.mul(sf)));
  const fr = C.frame(pi.x);
  const nW = normalize(fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z)));
  m.normalNode = transformNormalToView(nW);
  // clothes from a village palette of plant dyes, skin and hair varied per person
  const h1 = hash(pj.z.mul(97.0)), h2 = hash(pj.z.mul(57.0).add(3.0)), h3 = hash(pj.z.mul(31.0).add(7.0)), h4 = hash(pj.z.mul(13.0).add(11.0));
  const dyes = [vec3(0.42, 0.10, 0.07), vec3(0.10, 0.14, 0.30), vec3(0.45, 0.33, 0.10), vec3(0.50, 0.46, 0.38), vec3(0.17, 0.24, 0.10), vec3(0.30, 0.20, 0.14)];
  let tunic: any = dyes[0];
  for (let i = 1; i < dyes.length; i++) tunic = select(h1.greaterThan(i / dyes.length), dyes[i], tunic);
  const legs = mix(vec3(0.16, 0.12, 0.09), vec3(0.28, 0.27, 0.25), h2);
  const skin = mix(vec3(0.62, 0.42, 0.30), vec3(0.24, 0.14, 0.09), h3);
  const hair = mix(mix(vec3(0.05, 0.035, 0.025), vec3(0.32, 0.20, 0.10), h4), vec3(0.5, 0.48, 0.45), select(h4.greaterThan(0.85), float(1), float(0)));
  let col: any = tunic;
  col = select(slot.equal(1), legs, col); col = select(slot.equal(2), skin, col); col = select(slot.equal(3), hair, col); col = select(slot.equal(4), vec3(0.08, 0.06, 0.05), col);
  m.colorNode = col;
  const day: any = varying(C.shadowFn({ P: C.bend(pi.x, pi.z.add(1.5), pi.y), L: C.uSun }), 'vDayPp');
  const up = dot(nW, fr.up).mul(0.5).add(0.5);
  m.emissiveNode = col.mul(vec3(0.32, 0.45, 0.75).mul(C.uSunE).mul(day.mul(0.08).add(0.042)).mul(up.mul(0.75).add(0.25)));
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.layers.set(C.layer);
  scene.add(mesh);

  const at = (w: Walker, d: number): [number, number, number] => {
    let i = 1; while (i < w.cum.length - 1 && w.cum[i] < d) i++;
    const t = (d - w.cum[i - 1]) / Math.max(1e-6, w.cum[i] - w.cum[i - 1]);
    const [ax, az] = w.path[i - 1], [bx, bz] = w.path[i];
    return [ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(bz - az, bx - ax)];
  };
  return {
    /** night: 0 by day, 1 at night (most people are indoors then) */
    update(dt: number, camS: number, night: number) {
      dt = Math.min(dt, 0.1);
      for (let k = 0; k < N; k++) {
        const w = people[k], o = k * 4;
        let ds = Math.abs(w.v.site.s - camS); ds = Math.min(ds, CIRC - ds);
        const out = w.home > night * 0.75;
        if (!out) { pb[o + 3] = 0; continue; }   // indoors: scale 0
        if (ds > 1500) continue;
        let moving = 0;
        if (!w.idle) {
          if (w.pause > 0) w.pause -= dt;
          else {
            w.t += w.dir * w.speed * dt; moving = 1;
            if (w.t > w.b || w.t < w.a) { w.t = Math.max(w.a, Math.min(w.b, w.t)); w.dir *= -1; w.pause = 2 + 6 * Math.random(); }
            w.phase += dt * w.speed * Math.PI * 2 / 1.35;
          }
          const [s, z, a] = at(w, w.t);
          // keep to the right of the lane
          const side = 0.6 * w.dir;
          w.s = s + Math.sin(a) * side; w.z = z - Math.cos(a) * side;
          const target = a + (w.dir < 0 ? Math.PI : 0);
          let df = ((target - w.f) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
          w.f += df * Math.min(1, dt * 6);
        } else if (Math.random() < dt * 0.05) w.f += (Math.random() - 0.5) * 1.5;
        pa[o] = w.s; pa[o + 1] = w.z; pa[o + 2] = groundAt(w.s, w.z); pa[o + 3] = w.f;
        pb[o] = w.phase; pb[o + 1] = moving; pb[o + 2] = w.seed; pb[o + 3] = 0.92 + 0.16 * w.seed;
      }
      A1.needsUpdate = true; A2.needsUpdate = true;
    },
    count: N,
  };
}
