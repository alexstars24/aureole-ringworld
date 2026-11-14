// The Spindle anchors, drawn: an octagonal plinth with a gate, three dark blades leaning in
// (their height set by towerHeight: tall, but below the wall tops), banded by rings, and a few
// pieces that float and turn just above the tips. Each stands alone. Built in each anchor's local frame and bent
// onto the ring in the vertex shader (the floating pieces turn there too).
import * as THREE from 'three/webgpu';
import { attribute, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, smoothstep, positionGeometry, normalGeometry, fract, abs, max, min, dot, step, mx_noise_float, vec2, uniform } from 'three/tsl';
import { PLINTH, towerHeight, type Anchor } from '../ring/anchors.ts';
import { ambient } from './light.ts';

export const GATE_Z = 80;           // gate distance from the centre, toward the heading
const DECK = 8;

class B {
  pos: number[] = []; nrm: number[] = []; base: number[] = []; spin: number[] = []; aux: number[] = []; idx: number[] = [];
  a!: Anchor; rate = 0; phase = 0;
  /** local X right, Y up from the deck, Z forward (toward the gate) */
  v(x: number, y: number, z: number, n: number[], glow: number, edge = 0) {
    const f = this.a.heading, sf = Math.sin(f), cf = Math.cos(f);
    this.pos.push(x * sf + z * cf, y, -x * cf + z * sf);
    this.nrm.push(n[0] * sf + n[2] * cf, n[1], -n[0] * cf + n[2] * sf);
    this.base.push(this.a.s, this.a.h + DECK, this.a.z); this.spin.push(this.rate, this.phase); this.aux.push(glow, edge);
    return this.pos.length / 3 - 1;
  }
  quad(p: number[][], n: number[], glow = 0, edges = [0, 0, 0, 0]) { const i = p.map((q, k) => this.v(q[0], q[1], q[2], n, glow, edges[k])); this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
  /** a prism between two polygons (same vertex count), sides only, flat normals */
  prism(lo: number[][], hi: number[][], glow = 0, edgeAt: number[] = []) {
    const n = lo.length;
    for (let k = 0; k < n; k++) {
      const a = lo[k], b = lo[(k + 1) % n], c = hi[(k + 1) % n], d = hi[k];
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      let nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const l = Math.hypot(nn[0], nn[1], nn[2]) || 1; nn = nn.map(x => x / l);
      // outward: away from the polygon's centre
      const cx = lo.reduce((s, p) => s + p[0], 0) / n, cz = lo.reduce((s, p) => s + p[2], 0) / n;
      if (nn[0] * (a[0] - cx) + nn[2] * (a[2] - cz) < 0) nn = nn.map(x => -x);
      const ek = (i: number) => edgeAt.includes(i % n) ? 1 : 0;
      this.quad([a, b, c, d], nn, glow, [ek(k), ek(k + 1), ek(k + 1), ek(k)]);
    }
  }
  cap(poly: number[][], up: boolean, glow = 0) {
    const c = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length, s[2] + p[2] / poly.length], [0, 0, 0]);
    const ci = this.v(c[0], c[1], c[2], [0, up ? 1 : -1, 0], glow);
    const ii = poly.map(p => this.v(p[0], p[1], p[2], [0, up ? 1 : -1, 0], glow));
    for (let k = 0; k < poly.length; k++) up ? this.idx.push(ci, ii[(k + 1) % poly.length], ii[k]) : this.idx.push(ci, ii[k], ii[(k + 1) % poly.length]);
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, glow = 0) {
    const lo = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], hi = lo.map(p => [p[0], y1, p[2]]);
    this.prism(lo, hi, glow); this.cap(hi, true, glow);
  }
}
const oct = (r: number, y: number, n = 8, rot = Math.PI / 8) => Array.from({ length: n }, (_, k) => [Math.cos(rot + k / n * Math.PI * 2) * r, y, Math.sin(rot + k / n * Math.PI * 2) * r]);

function tower(b: B) {
  b.rate = 0; b.phase = 0;
  // plinth: a deep octagon with a lit rim, an upper tier
  b.prism(oct(PLINTH, -90), oct(PLINTH, 0)); b.cap(oct(PLINTH, 0), true);
  b.prism(oct(PLINTH + 0.6, -1.6), oct(PLINTH + 0.6, -0.4), 1);
  b.prism(oct(86, 0), oct(86, DECK)); b.cap(oct(86, DECK), true);
  b.prism(oct(86.4, DECK - 1.2), oct(86.4, DECK - 0.4), 1);
  // the gate on the upper tier, facing the heading
  const gz = GATE_Z;
  b.box(-20, -12, DECK, DECK + 72, gz - 4, gz + 4); b.box(12, 20, DECK, DECK + 72, gz - 4, gz + 4);
  b.box(-24, 24, DECK + 72, DECK + 82, gz - 5, gz + 5);
  b.box(-12.4, -12, DECK, DECK + 72, gz - 0.8, gz + 0.8, 1); b.box(12, 12.4, DECK, DECK + 72, gz - 0.8, gz + 0.8, 1);
  // a broad ramp down from the gate to the ground in front
  b.quad([[-14, DECK, gz + 4], [14, DECK, gz + 4], [14, -50, gz + 4 + 150], [-14, -50, gz + 4 + 150]], [0, 0.93, 0.36]);
  // three blades leaning in, diamond sections, a lit line along each outer edge; everything
  // above the deck scales with the tower's height (k = 1 for the tallest, 640 m)
  const T = towerHeight(b.a), BH = T * 0.86, k = T / 640, hk = 0.6 + 0.4 * k;
  for (const phi of [Math.PI / 6, Math.PI * 5 / 6, Math.PI * 3 / 2]) {
    const ca = Math.cos(phi), sa = Math.sin(phi), tx = -sa, tz = ca, N = 10;
    const sec = (t: number) => {
      const y = DECK + t * BH, rc = (50 - 34 * Math.pow(t, 0.7)) * hk, dr = (32 - 22 * Math.pow(t, 0.8)) * hk, wt = (26 - 18 * Math.pow(t, 0.8)) * hk;
      return [[ca * (rc + dr), y, sa * (rc + dr)], [ca * rc + tx * wt, y, sa * rc + tz * wt], [ca * (rc - dr * 0.6), y, sa * (rc - dr * 0.6)], [ca * rc - tx * wt, y, sa * rc - tz * wt]];
    };
    for (let i = 0; i < N; i++) b.prism(sec(i / N), sec((i + 1) / N), 2, [0]);
    // the tip: four faces to a point
    const top = sec(1), tip = [ca * 12 * hk, DECK + BH + 60 * k, sa * 12 * hk];
    for (let q = 0; q < 4; q++) b.prism([top[q], top[(q + 1) % 4]], [tip, tip], 2, q === 0 ? [0] : []);
  }
  // a core between the blades, so the foot reads as one mass that splits as it climbs
  const CH = BH * 0.85;
  for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, r0 = (30 - 22 * t0) * hk, r1 = (30 - 22 * t1) * hk; b.prism(oct(r0, DECK + t0 * CH), oct(r1, DECK + t1 * CH)); }
  b.cap(oct(8 * hk, DECK + CH), true);
  // rings that band the blades
  for (const [f, r] of [[0.26, 58], [0.55, 46], [0.84, 33]]) {
    const y = DECK + f * BH, rr = r * hk, th = 20 * hk;
    const o = oct(rr + 14 * hk, y), oh = oct(rr + 14 * hk, y + th), i0 = oct(rr - 6 * hk, y), ih = oct(rr - 6 * hk, y + th);
    b.prism(o, oh); b.prism(ih, i0); b.cap(oh, true); b.cap(o, false);
    b.prism(oct(rr + 14.5 * hk, y + 1), oct(rr + 14.5 * hk, y + 2.5), 1);
  }
  // a few pieces float just above the tips, each turning on its own (the builders' sign that
  // the tower once reached higher); always below the wall tops
  const pieces: [number, string, number][] = [[BH + 95 * k, 'ring', 26], [BH + 135 * k, 'shards', 10], [BH + 170 * k, 'ring', 15]];
  pieces.forEach(([y, kind, r], q) => {
    b.rate = (q % 2 ? -1 : 1) * (0.02 + 0.012 * q); b.phase = q * 1.7;
    const rr = r * hk, th = 12 * hk;
    if (kind === 'ring') {
      const o = oct(rr + 8 * hk, y), oh = oct(rr + 8 * hk, y + th), i0 = oct(rr, y), ih = oct(rr, y + th);
      b.prism(o, oh); b.prism(ih, i0); b.cap(oh, true); b.cap(o, false);
      b.prism(oct(rr + 8.5 * hk, y + th * 0.45), oct(rr + 8.5 * hk, y + th * 0.6), 1);
    } else {
      for (const phi of [0, 2.09, 4.19]) {
        const ca = Math.cos(phi), sa = Math.sin(phi), L = (40 + r * 3) * hk;
        const sec = (t: number) => { const w = (3 + r * 0.25 * (1 - Math.abs(t - 0.5) * 1.6)) * hk, rc = rr * 1.4; return [[ca * (rc + w), y + t * L, sa * (rc + w)], [ca * rc - sa * w, y + t * L, sa * rc + ca * w], [ca * (rc - w), y + t * L, sa * (rc - w)], [ca * rc + sa * w, y + t * L, sa * rc - ca * w]]; };
        for (let i = 0; i < 3; i++) b.prism(sec(i / 3), sec((i + 1) / 3), 2, [0]);
      }
    }
  });
}

export function createAnchors(scene: THREE.Scene, anchors: Anchor[], C: { bend: any; frame: any; shadowFn: any; uSun: any; uSunE: any; uTime: any; uPx: any }) {
  const b = new B();
  for (const a of anchors) { b.a = a; tower(b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
  g.setAttribute('abase', new THREE.Float32BufferAttribute(b.base, 3));
  g.setAttribute('aspin', new THREE.Float32BufferAttribute(b.spin, 2));
  g.setAttribute('aaux', new THREE.Float32BufferAttribute(b.aux, 2));
  g.setIndex(b.idx);
  const base = attribute('abase', 'vec3'), spin = attribute('aspin', 'vec2'), aux = attribute('aaux', 'vec2');
  const p = positionGeometry, n = normalGeometry;
  const ang = spin.x.mul(C.uTime), ca = cos(ang), sa = sin(ang);
  const floating = step(1e-4, abs(spin.x));
  const bob = sin(C.uTime.mul(0.12).add(spin.y)).mul(5).mul(floating);
  const ds = p.x.mul(ca).sub(p.z.mul(sa)), dz = p.x.mul(sa).add(p.z.mul(ca));
  const sS = base.x.add(ds), hS = base.y.add(p.y).add(bob), zS = base.z.add(dz);
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  m.positionNode = C.bend(sS, hS, zS);
  (m as any).receivedShadowPositionNode = varying(C.bend(sS, hS, zS), 'vWorldAn');
  const ns = n.x.mul(ca).sub(n.z.mul(sa)), nz = n.x.mul(sa).add(n.z.mul(ca));
  const fr = C.frame(sS);
  const nW = normalize(fr.t.mul(ns).add(fr.up.mul(n.y)).add(vec3(0, 0, 1).mul(nz)));
  m.normalNode = transformNormalToView(nW);
  // dark builders' ceramic, faintly banded; a soft sheen
  const ly = varying(p.y, 'vLyAn');
  const band = smoothstep(0.0, 0.04, abs(fract(ly.div(24.0)).sub(0.5)).sub(0.46)).mul(0.25);
  const tone = mx_noise_float(vec2(ly.mul(0.01), base.x.mul(0.01))).mul(0.08).add(1);
  const alb = vec3(0.075, 0.078, 0.088).mul(tone).mul(float(1).sub(band));
  m.colorNode = alb;
  m.roughnessNode = float(0.38); m.metalnessNode = float(0.35);
  // light: glow 1 = lit seams; glow 2 = blade faces, lit along the outer edge and by fine
  // rings that climb slowly
  const glow = aux.x, edge = varying(aux.y, 'vEdgeAn');
  const seam = step(0.5, glow).mul(step(glow, 1.5));
  const bladeLine = step(1.5, glow).mul(smoothstep(0.86, 0.97, edge));
  const climb = step(1.5, glow).mul(smoothstep(0.985, 1.0, fract(ly.div(90.0).sub(C.uTime.mul(0.05))))).mul(0.6);
  const day: any = varying(C.shadowFn({ P: C.bend(base.x, base.y.add(20), base.z), L: C.uSun }), 'vDayAn');
  const night = float(1).sub(day.mul(0.75));
  const lightCol = vec3(1.0, 0.84, 0.58);
  const up = dot(nW, fr.up).mul(0.5).add(0.5);
  m.emissiveNode = alb.mul(ambient(day, up, C.uSunE)).add(lightCol.mul(max(seam, max(bladeLine, climb)).mul(night).mul(4.5)));
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);

  // ---- the gate's surface: moving light between the inner jambs ----
  {
    const pos: number[] = [], uv: number[] = [];
    for (const a of anchors) {
      const f = a.heading, sf = Math.sin(f), cf = Math.cos(f);
      for (const [x, y] of [[-12, 0], [12, 0], [12, 72], [-12, 72]]) { pos.push(a.s + x * sf + GATE_Z * cf, a.h + DECK + y, a.z - x * cf + GATE_Z * sf); uv.push((x + 12) / 24, y / 72); }
    }
    const idx: number[] = []; for (let k = 0; k < anchors.length; k++) idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pg.setAttribute('guv', new THREE.Float32BufferAttribute(uv, 2));
    pg.setIndex(idx);
    const pm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const gp = positionGeometry, guv = attribute('guv', 'vec2');
    pm.positionNode = C.bend(gp.x, gp.y, gp.z);
    const w1 = mx_noise_float(vec2(guv.x.mul(3.0), guv.y.mul(6.0).sub(C.uTime.mul(0.35)))).mul(0.5).add(0.5);
    const w2 = mx_noise_float(vec2(guv.x.mul(9.0).add(C.uTime.mul(0.1)), guv.y.mul(18.0).sub(C.uTime.mul(0.9)))).mul(0.5).add(0.5);
    const edgeF = smoothstep(0.0, 0.12, min(guv.x, guv.x.oneMinus())).mul(smoothstep(0.0, 0.06, guv.y.oneMinus()));
    pm.colorNode = vec3(1.0, 0.86, 0.62).mul(w1.mul(0.7).add(w2.mul(0.5)).mul(0.9)).mul(edgeF).add(vec3(1.0, 0.86, 0.62).mul(float(1).sub(edgeF).mul(0.15)));
    const pmesh = new THREE.Mesh(pg, pm);
    pmesh.frustumCulled = false; pmesh.renderOrder = 3;
    scene.add(pmesh);
  }
  void mix; void uniform;
  return { mesh };
}
