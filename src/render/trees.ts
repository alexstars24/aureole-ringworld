// Trees: a forest map shared with the ground shader, two procedurally built species,
// and deterministic placement refreshed around the camera.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, smoothstep, length, positionGeometry, normalGeometry, mx_noise_float, vec2, dot, texture, select, positionWorld, cameraPosition } from 'three/tsl';
import { ambient } from './light.ts';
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

/** Bilinear forest density 0..1 at a strip position. */
export function forestSampler(forest: Uint8Array) {
  return (s: number, z: number) => {
    const u = (((s % CIRC) + CIRC) % CIRC) / FD - 0.5, v = Math.min(FZ - 1.001, Math.max(0, (z + HW) / FD - 0.5));
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, xa = ((x0 % FX) + FX) % FX, xb = (xa + 1) % FX;
    return ((forest[y0 * FX + xa] * (1 - fx) + forest[y0 * FX + xb] * fx) * (1 - fy) + (forest[(y0 + 1) * FX + xa] * (1 - fx) + forest[(y0 + 1) * FX + xb] * fx) * fy) / 255;
  };
}

// ---------- geometry ----------
// Every tree is built 1 unit tall and scaled per instance. Each vertex carries a colour with
// its ambient occlusion baked in and a normal blended toward the crown's overall shape, so
// a crown of many clumps lights like one soft mass (the way foliage reads from afar).
type Geo = { pos: number[]; nrm: number[]; col: number[]; uvc: number[]; idx: number[] };
const newGeo = (): Geo => ({ pos: [], nrm: [], col: [], uvc: [], idx: [] });
/** uvc: texture u, v and foliage layer + 1 (0 = solid, no texture). */
const pushV = (g: Geo, p: number[], n: number[], c: number[], uvc = [0, 0, 0]) => { g.pos.push(...p); g.nrm.push(...n); g.col.push(...c); g.uvc.push(...uvc); return g.pos.length / 3 - 1; };
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const BARK = [0.10, 0.08, 0.06];

/** Tapered tube along a straight segment (branches and trunks). */
function limb(g: Geo, a: number[], b: number[], r0: number, r1: number, sides: number, col = BARK) {
  const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm([d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]]);
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const base = g.pos.length / 3;
  for (let k = 0; k <= sides; k++) {
    const t = k / sides * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
    pushV(g, [a[0] + n[0] * r0, a[1] + n[1] * r0, a[2] + n[2] * r0], n, col.map(x => x * 0.8));
    pushV(g, [b[0] + n[0] * r1, b[1] + n[1] * r1, b[2] + n[2] * r1], n, col);
  }
  for (let k = 0; k < sides; k++) { const q = base + k * 2; g.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
}

const ico = (detail: number) => {
  const geo = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv'));
  const p = geo.attributes.position, pts: number[][] = [];
  for (let i = 0; i < p.count; i++) pts.push([p.getX(i), p.getY(i), p.getZ(i)]);
  return { pts, idx: Array.from(geo.index!.array) };
};
const ICO0 = ico(0), ICO1 = ico(1);   // 12 and 42 vertices

/** A clump of leaves: a lumpy ball whose normals lean toward the crown's centre-out direction. */
function clump(g: Geo, c: number[], r: number, col: number[], crownC: number[], crownR: number[], rnd: () => number, bend = 0.55, shape = ICO1) {
  const base = g.pos.length / 3, seed = rnd() * 100;
  for (const [x, y, z] of shape.pts) {
    const k = 1 + 0.32 * Math.sin(x * 4.1 + seed) * Math.sin(y * 3.7 + seed * 1.3) * Math.sin(z * 4.3 + seed * 0.7) + 0.16 * (rnd() - 0.5);
    const P = [c[0] + x * r * k, c[1] + y * r * k * 0.8, c[2] + z * r * k];
    // crown normal: from the crown ellipsoid's centre, scaled by its radii
    const cn = norm([(P[0] - crownC[0]) / (crownR[0] * crownR[0]), (P[1] - crownC[1]) / (crownR[1] * crownR[1]), (P[2] - crownC[2]) / (crownR[2] * crownR[2])]);
    const n = norm([x * (1 - bend) + cn[0] * bend, y * (1 - bend) + cn[1] * bend, z * (1 - bend) + cn[2] * bend]);
    // occlusion: deeper inside the crown and lower down is darker
    const e = Math.hypot((P[0] - crownC[0]) / crownR[0], (P[1] - crownC[1]) / crownR[1], (P[2] - crownC[2]) / crownR[2]);
    const ao = Math.min(1, 0.3 + 0.75 * Math.pow(Math.min(1, e), 1.6)) * (0.75 + 0.25 * Math.max(0, cn[1] * 0.5 + 0.5)) * (0.85 + 0.3 * Math.max(0, y));
    pushV(g, P, n, col.map(v => v * ao));
  }
  for (const i of shape.idx) g.idx.push(base + i);
}

/** One foliage card: a quad of the given size, its normals taken from the crown (soft mass). */
function card(g: Geo, c: number[], ax: number[], ay: number[], col: number[], layer: number, normalAt: (p: number[]) => number[], aoAt: (p: number[]) => number) {
  const base = g.pos.length / 3;
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const P = [c[0] + ax[0] * (u - 0.5) + ay[0] * (v - 0.5), c[1] + ax[1] * (u - 0.5) + ay[1] * (v - 0.5), c[2] + ax[2] * (u - 0.5) + ay[2] * (v - 0.5)];
    pushV(g, P, normalAt(P), col.map(x => x * aoAt(P)), [u, v, layer + 1]);
  }
  g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
const randDir = (r: () => number) => { const z = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), z, q * Math.sin(a)]; };
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * Foliage textures, drawn here rather than downloaded: layer 0 a spray of broad leaves,
 * layer 1 a spruce twig. Red holds the shade (multiplies the vertex colour), alpha the cut-out.
 */
export function foliageTextures() {
  const S = 256, layers = 2, data = new Uint8Array(S * S * 4 * layers);
  const cv = new OffscreenCanvas(S, S), cx = cv.getContext('2d', { willReadFrequently: true })!;
  const r = mulberry(5);
  const gray = (v: number) => { const k = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${k},${k},${k})`; };
  const leaf = (x: number, y: number, ang: number, len: number, wid: number, shade: number) => {
    cx.save(); cx.translate(x, y); cx.rotate(ang);
    cx.beginPath(); cx.moveTo(0, 0);
    cx.quadraticCurveTo(len * 0.45, -wid, len, 0); cx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    cx.fillStyle = gray(shade); cx.fill();
    cx.strokeStyle = gray(shade * 0.7); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(1, 0); cx.lineTo(len * 0.85, 0); cx.stroke();
    cx.restore();
  };
  for (let L = 0; L < layers; L++) {
    cx.clearRect(0, 0, S, S);
    if (L === 0) {
      // twigs from the middle outward, leaves alternating along them; denser toward the centre
      for (let t = 0; t < 9; t++) {
        const a0 = t / 9 * Math.PI * 2 + r() * 0.5, len = 75 + 35 * r();
        cx.strokeStyle = gray(0.25); cx.lineWidth = 2.2;
        cx.beginPath(); cx.moveTo(S / 2, S / 2); cx.lineTo(S / 2 + Math.cos(a0) * len, S / 2 + Math.sin(a0) * len); cx.stroke();
        for (let k = 0; k < 11; k++) {
          const f = 0.1 + k / 11 * 0.92, x = S / 2 + Math.cos(a0) * len * f, y = S / 2 + Math.sin(a0) * len * f;
          const side = k % 2 ? 1 : -1, ang = a0 + side * (0.6 + 0.4 * r());
          leaf(x, y, ang, 28 + 12 * r(), 10 + 4 * r(), 0.5 + 0.5 * r());
        }
      }
    } else {
      // a drooping spruce twig: a stem along x with needles both sides, two side shoots
      const stem = (x0: number, y0: number, x1: number, y1: number, w: number) => {
        cx.strokeStyle = gray(0.2); cx.lineWidth = w; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke();
        const n = Math.hypot(x1 - x0, y1 - y0) / 2.6, a = Math.atan2(y1 - y0, x1 - x0);
        for (let k = 0; k < n; k++) {
          const f = k / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, nl = (14 + 8 * r()) * (1 - 0.5 * f);
          for (const sd of [1, -1]) {
            const an = a + sd * (0.75 + 0.3 * r());
            cx.strokeStyle = gray(0.45 + 0.55 * r()); cx.lineWidth = 1.6;
            cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + Math.cos(an) * nl, y + Math.sin(an) * nl); cx.stroke();
          }
        }
      };
      stem(4, S / 2, S - 10, S / 2 + 6, 3);
      stem(70, S / 2 + 1, 150, S / 2 - 55, 2); stem(110, S / 2 + 2, 190, S / 2 + 60, 2);
      stem(160, S / 2 + 3, 220, S / 2 - 35, 1.5);
    }
    const px = cx.getImageData(0, 0, S, S).data, o = L * S * S * 4;
    for (let i = 0; i < S * S; i++) { data[o + i * 4] = px[i * 4]; data[o + i * 4 + 3] = px[i * 4 + 3]; }
  }
  const t = new THREE.DataArrayTexture(data, S, S, layers);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function build(g: Geo) {
  const b = new THREE.InstancedBufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  b.setAttribute('vcol', new THREE.Float32BufferAttribute(g.col, 3));
  b.setAttribute('uvc', new THREE.Float32BufferAttribute(g.uvc, 3));
  b.setIndex(g.idx);
  (b as any).cards = g.uvc.some((v, i) => i % 3 === 2 && v > 0);
  return b;
}

/**
 * Broadleaf: a trunk that forks into limbs, each limb forking again, with leaf clumps along
 * the outer half of every twig. detail 1 for near trees, 0 for the distance.
 */
function broadleaf(seed: number, detail: number) {
  const g = newGeo(), r = mulberry(seed);
  const lean = [(r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06];
  const forkY = 0.32 + 0.1 * r();
  const top = [lean[0], forkY, lean[2]];
  limb(g, [0, -0.05, 0], top, 0.04, 0.03, detail ? 8 : 5);
  const crownC = [lean[0], 0.66, lean[2]], crownR = [0.36, 0.3, 0.36];
  const leaf = [0.055, 0.09, 0.032];
  const tips: [number[], number][] = [];
  const nLimbs = detail ? 5 : 4;
  for (let i = 0; i < nLimbs; i++) {
    const az = (i / nLimbs + 0.15 * r()) * Math.PI * 2, el = 0.55 + 0.45 * r();
    const len = 0.22 + 0.1 * r();
    const d = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
    const m = [top[0] + d[0] * len, top[1] + d[1] * len, top[2] + d[2] * len];
    if (detail) limb(g, top, m, 0.022, 0.013, 6);   // the distance model has no visible limbs
    for (let j = 0; j < 2; j++) {
      const az2 = az + (j ? 0.6 : -0.6) + 0.3 * (r() - 0.5), el2 = el * 0.7 + 0.25 * r();
      const l2 = 0.13 + 0.08 * r();
      const e = [m[0] + Math.cos(az2) * Math.cos(el2) * l2, m[1] + Math.sin(el2) * l2, m[2] + Math.sin(az2) * Math.cos(el2) * l2];
      if (detail) limb(g, m, e, 0.012, 0.006, 4);
      tips.push([e, 1], [[(m[0] + e[0]) / 2, (m[1] + e[1]) / 2, (m[2] + e[2]) / 2], 0.8]);
    }
  }
  const crownN = (P: number[]) => norm([(P[0] - crownC[0]) / (crownR[0] * crownR[0]), (P[1] - crownC[1]) / (crownR[1] * crownR[1]) * 0.8 + 0.15, (P[2] - crownC[2]) / (crownR[2] * crownR[2])]);
  const crownAO = (P: number[]) => {
    const e = Math.hypot((P[0] - crownC[0]) / crownR[0], (P[1] - crownC[1]) / crownR[1], (P[2] - crownC[2]) / crownR[2]);
    return Math.min(1.1, 0.35 + 0.75 * Math.pow(Math.min(1.2, e), 1.5)) * (0.8 + 0.25 * Math.max(-1, Math.min(1, (P[1] - crownC[1]) / crownR[1])));
  };
  if (!detail) {
    // distance model (about 150 vertices): one coarse clump per limb end and a few to fill
    let j = 0;
    for (const [p, w] of tips) if (w === 1 && j++ % 2 === 0) {
      const tint = 0.8 + 0.4 * r(), c = [leaf[0] * tint, leaf[1] * tint * (0.95 + 0.1 * r()), leaf[2] * tint];
      clump(g, p, 0.22 * (0.85 + 0.3 * r()), c, crownC, crownR, r, 0.7, ICO0);
    }
    clump(g, crownC, 0.24, leaf.map(v => v * 0.8), crownC, crownR, r, 0.7, ICO0);
    return build(g);
  }
  // near: each twig ends in a dark core (so the crown is never see-through) wrapped in leaf
  // cards; more cards fill the crown's outer shell
  const spray = (p: number[], size: number) => {
    const tint = 0.8 + 0.4 * r(), c = [leaf[0] * tint, leaf[1] * tint * (0.95 + 0.1 * r()), leaf[2] * tint];
    clump(g, p, size * 0.17, c.map(v => v * 0.7), crownC, crownR, r, 0.9, ICO0);
    for (let k = 0; k < 4; k++) {
      const n = randDir(r), ax0 = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), ay0 = cross(n, ax0);
      const sz = size * (0.9 + 0.3 * r());
      card(g, p, ax0.map(v => v * sz), ay0.map(v => v * sz), c, 0, crownN, crownAO);
    }
  };
  for (const [p, w] of tips) spray(p, 0.26 * w);
  for (let i = 0; i < 16; i++) {
    const az = r() * Math.PI * 2, el = Math.asin(r() * 1.6 - 0.6), k = 0.7 + 0.25 * r();
    spray([crownC[0] + Math.cos(az) * Math.cos(el) * crownR[0] * k, crownC[1] + Math.sin(el) * crownR[1] * k, crownC[2] + Math.sin(az) * Math.cos(el) * crownR[2] * k], 0.22 + 0.06 * r());
  }
  return build(g);
}

/**
 * Spruce: a straight trunk with whorls of drooping, saw-edged skirts, each whorl two offset
 * layers so light falls between the branches. Narrows to a spire.
 */
function conifer(seed: number, detail: number) {
  const g = newGeo(), r = mulberry(seed);
  limb(g, [0, -0.05, 0], [0, 0.95, 0], 0.024, 0.006, detail ? 7 : 5);
  const whorls = detail ? 16 : 5, pts = detail ? 9 : 5;
  const needle = [0.03, 0.06, 0.035];
  for (let t = 0; t < whorls; t++) {
    const f = t / whorls;                                        // 0 at the bottom
    const y = 0.14 + f * 0.8, rad = 0.29 * Math.pow(1 - f, 1.05) + 0.025;
    const shade = 0.55 + 0.5 * f;                                 // lower whorls sit in shade
    // a saw-edged skirt: on near trees only a dark inner one, the branches are cards
    {
      const base = g.pos.length / 3, rot = r() * 6.28, rr = rad * (detail ? 0.55 : 1), yy = y;
      const ctr = pushV(g, [0, yy + rr * 0.35, 0], [0, 1, 0], needle.map(v => v * shade * 0.6));
      for (let k = 0; k <= pts * 2; k++) {
        const tip = k % 2 === 0, a = rot + k / (pts * 2) * Math.PI * 2;
        const rk = tip ? rr * (0.85 + 0.3 * r()) : rr * (0.45 + 0.1 * r());
        const droop = tip ? rr * (0.35 + 0.25 * r()) : rr * 0.12;
        const n = norm([Math.cos(a) * 0.8, 0.75, Math.sin(a) * 0.8]);
        const c = needle.map(v => v * shade * (tip ? 1.15 : 0.75) * (0.85 + 0.3 * r()) * (detail ? 0.6 : 1));
        pushV(g, [Math.cos(a) * rk, yy - droop, Math.sin(a) * rk], n, c);
      }
      for (let k = 0; k < pts * 2; k++) g.idx.push(base + 1 + k, ctr, base + 2 + k);
      const under = pushV(g, [0, yy - rr * 0.25, 0], [0, -1, 0], needle.map(v => v * 0.25));
      for (let k = 0; k < pts * 2; k++) g.idx.push(base + 2 + k, under, base + 1 + k);
    }
    if (!detail) continue;
    // branches: two crossed twig cards each, drooping from the trunk to the whorl's edge
    const nb = 7, rot = r() * 6.28;
    for (let b = 0; b < nb; b++) {
      const a = rot + (b + 0.3 * r()) / nb * Math.PI * 2, len = rad * (1.0 + 0.25 * r()), droop = len * (0.25 + 0.2 * r());
      const d = norm([Math.cos(a) * len, -droop, Math.sin(a) * len]);
      const side = norm(cross([0, 1, 0], d)), upv = cross(d, side);
      const c0 = [Math.cos(a) * len * 0.5, y - droop * 0.5, Math.sin(a) * len * 0.5];
      const L = Math.hypot(len, droop), W = len * 0.75;
      const nrm = (P: number[]) => norm([P[0] * 3, 0.9, P[2] * 3]);
      const ao = (P: number[]) => shade * (0.6 + 0.6 * Math.min(1, Math.hypot(P[0], P[2]) / Math.max(0.05, rad)));
      for (const tilt of [-0.45, 0.45]) {
        const ay = [side[0] * Math.cos(tilt) + upv[0] * Math.sin(tilt), side[1] * Math.cos(tilt) + upv[1] * Math.sin(tilt), side[2] * Math.cos(tilt) + upv[2] * Math.sin(tilt)];
        card(g, c0, d.map(v => v * L), ay.map(v => v * W), needle.map(v => v * (0.85 + 0.3 * r())), 1, nrm, ao);
      }
    }
  }
  // the spire
  const base = g.pos.length / 3;
  for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI * 2; pushV(g, [Math.cos(a) * 0.03, 0.9, Math.sin(a) * 0.03], norm([Math.cos(a), 0.5, Math.sin(a)]), needle.map(v => v * 1.1)); }
  const tipV = pushV(g, [0, 1.02, 0], [0, 1, 0], needle.map(v => v * 1.2));
  for (let k = 0; k < 6; k++) g.idx.push(base + k, tipV, base + k + 1);
  return build(g);
}

/**
 * Bush: a few stems out of the ground under a low, wide crown of leaf sprays (or twigs, for
 * the juniper-like scrub of cold and dry country). 1 unit tall like the trees.
 */
function bush(seed: number, detail: number, twig = false) {
  const g = newGeo(), r = mulberry(seed);
  const crownC = [0, 0.5, 0], crownR = [0.56, 0.46, 0.56];
  const leaf = twig ? [0.034, 0.062, 0.034] : [0.058, 0.1, 0.034];
  const crownN = (P: number[]) => norm([(P[0] - crownC[0]) / (crownR[0] * crownR[0]), (P[1] - crownC[1]) / (crownR[1] * crownR[1]) * 0.8 + 0.25, (P[2] - crownC[2]) / (crownR[2] * crownR[2])]);
  const crownAO = (P: number[]) => {
    const e = Math.hypot((P[0] - crownC[0]) / crownR[0], (P[1] - crownC[1]) / crownR[1], (P[2] - crownC[2]) / crownR[2]);
    return Math.min(1.1, 0.3 + 0.8 * Math.pow(Math.min(1.2, e), 1.4)) * (0.7 + 0.35 * Math.max(-1, Math.min(1, (P[1] - crownC[1]) / crownR[1])));
  };
  if (!detail) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3 + 0.1 * r()) * Math.PI * 2, tint = 0.8 + 0.4 * r();
      clump(g, [Math.cos(a) * 0.26, 0.42 + 0.14 * r(), Math.sin(a) * 0.26], 0.34, leaf.map(v => v * tint), crownC, crownR, r, 0.75, ICO0);
    }
    clump(g, [0, 0.6, 0], 0.34, leaf, crownC, crownR, r, 0.75, ICO0);
    return build(g);
  }
  for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.2 * r()) * Math.PI * 2; limb(g, [0, -0.05, 0], [Math.cos(a) * 0.26, 0.4, Math.sin(a) * 0.26], 0.028, 0.012, 4); }
  const spray = (p: number[], size: number) => {
    const tint = 0.8 + 0.4 * r(), c = [leaf[0] * tint, leaf[1] * tint * (0.95 + 0.1 * r()), leaf[2] * tint];
    clump(g, p, size * 0.2, c.map(v => v * 0.65), crownC, crownR, r, 0.9, ICO0);
    for (let k = 0; k < 3; k++) {
      const n = randDir(r), ax0 = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), ay0 = cross(n, ax0);
      const sz = size * (0.9 + 0.3 * r());
      card(g, p, ax0.map(v => v * sz * (twig ? 1.3 : 1)), ay0.map(v => v * sz), c, twig ? 1 : 0, crownN, crownAO);
    }
  };
  // a dark core so the bush is never see-through, then sprays over its shell
  clump(g, [0, 0.45, 0], 0.36, leaf.map(v => v * 0.5), crownC, crownR, r, 0.8, ICO1);
  for (let i = 0; i < 26; i++) {
    const az = r() * Math.PI * 2, el = Math.asin(r() * 1.5 - 0.5), k = 0.6 + 0.4 * r();
    spray([crownC[0] + Math.cos(az) * Math.cos(el) * crownR[0] * k, crownC[1] + Math.sin(el) * crownR[1] * k, crownC[2] + Math.sin(az) * Math.cos(el) * crownR[2] * k], 0.36 + 0.1 * r());
  }
  return build(g);
}

export interface TreeCtx {
  bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any };
  shadowFn: any; uSun: any; uSunE: any; uTime: any;
  /** render layers: detailed near models, cheap distance models (see shadows.ts) */
  layers: { near: number; far: number };
}

const MAXT = 24000;
/** Colour of a stand of trees at strip (s, z): k how strongly it shows (conifers less) */
export function standTint(s: any, z: any, k: number) {
  const q = vec2(s, z);
  const a = mx_noise_float(q.div(170)).mul(0.5).add(0.5), b = mx_noise_float(q.div(260).add(vec2(41, 17))).mul(0.5).add(0.5);
  const fresh = smoothstep(0.62, 0.78, a), dark = smoothstep(0.38, 0.22, a), copper = smoothstep(0.72, 0.84, b).mul(float(1).sub(fresh));
  let t: any = mix(vec3(1), vec3(1.3, 1.22, 0.62), fresh.mul(0.8));
  t = mix(t, vec3(0.72, 0.82, 0.92), dark.mul(0.7));
  t = mix(t, vec3(2.0, 0.95, 0.5), copper.mul(0.75));
  return mix(vec3(1), t, k);
}
export function createTrees(scene: THREE.Scene, world: WorldData, forest: Uint8Array, detailAt: (s: number, z: number) => number, allow: (s: number, z: number, rnd: number) => boolean, C: TreeCtx) {
  const fol = foliageTextures();
  const kinds = [conifer(11, 1), conifer(37, 1), conifer(11, 0), broadleaf(23, 1), broadleaf(71, 1), broadleaf(23, 0), bush(5, 1), bush(43, 1, true), bush(5, 0)].map((geo, kind) => {
    const inst = new Float32Array(MAXT * 4), inst2 = new Float32Array(MAXT * 4);
    const a1 = new THREE.InstancedBufferAttribute(inst, 4), a2 = new THREE.InstancedBufferAttribute(inst2, 4);
    a1.setUsage(THREE.DynamicDrawUsage); a2.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('ti', a1); geo.setAttribute('tj', a2); geo.instanceCount = 0;
    const cards = (geo as any).cards as boolean;
    // Lambert: leaves and bark are diffuse; a specular lobe turns sun-facing cards white at grazing angles
    const m = new THREE.MeshLambertNodeMaterial({ side: cards ? THREE.DoubleSide : THREE.FrontSide });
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
    const tint0 = mix(vec3(0.85, 1.0, 0.8), vec3(1.2, 1.1, 0.85), tj.z);
    // stands of a kind grow together: across a hundred metres or so the broadleaf crowns turn
    // fresh yellow-green, dark and bluish, or the copper of beeches; conifers stay darker
    // (per tree, but only from where it stands: the same in every vertex)
    const standT = (varying as any)(standTint(ti.x, ti.y, kind < 3 ? 0.4 : 1), 'vStand' + kind);
    const tint = tint0.mul(standT);
    const col = varying(vc.mul(tint), 'vColTr' + kind);
    // leaf-scale shading noise so crowns are not smooth blobs up close
    const leafN = (varying as any)(mx_noise_float(vec2(ti.x, ti.y).add(vec2(p.x.add(p.y), p.z.add(p.y)).mul(ti.w).mul(2.6))).mul(0.4).add(0.95), 'vLeafN' + kind)
      .mul(cards ? float(1) : mx_noise_float(vec2(p.x.mul(31).add(ti.x), p.y.mul(37).add(p.z.mul(29)))).mul(0.25).add(1));
    let shadeT: any = float(1);
    if (cards) {
      // cut-out foliage: sampled for every fragment (uniform control flow), used on cards only;
      // the threshold drops with distance because mipmaps thin the alpha
      const uvc = attribute('uvc', 'vec3'), isCard = uvc.z.greaterThan(0.5);
      const ft = texture(fol, uvc.xy).depth(uvc.z.sub(1).max(0).round().toInt());
      const dCam = length(positionWorld.sub(cameraPosition));
      (m as any).maskNode = isCard.not().or(ft.a.greaterThan(mix(float(0.5), float(0.18), smoothstep(30.0, 170.0, dCam))));
      shadeT = select(isCard, ft.r.mul(1.35), float(1));
    }
    m.colorNode = col.mul(leafN).mul(shadeT);
    const day: any = varying(C.shadowFn({ P: C.bend(ti.x, ti.z.add(3), ti.y), L: C.uSun }), 'vDayTr' + kind);   // per vertex: constant over a tree
    const up = dot(nW, fr.up).mul(0.5).add(0.5);
    m.emissiveNode = col.mul(ambient(day, up.mul(0.8).add(0.2), C.uSunE));   // a crown is lit from all round
    const mesh = new THREE.Mesh(geo, m);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.layers.set(kind % 3 === 2 ? C.layers.far : C.layers.near);
    scene.add(mesh);
    return { geo, inst, inst2, a1, a2, n: 0 };
  });
  void smoothstep; void length;

  // deterministic candidates on a 9 m grid; refreshed when the camera has moved 60 m
  const CELL = 9, RAD = 720, NEAR_T = 170, CB = 4, RB = 150, NEAR_B = 55;
  let lastS = 1e9, lastZ = 1e9;
  const fAt = forestSampler(forest);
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
        if (!allow(s, z, (h3 >>> 20) / 4096)) continue;
        const R = regionAt(s);
        const coldness = R.cold + Math.max(0, (h - 200) / 250);
        const kind = (h3 & 0xFF) / 255 < 0.25 + 0.6 * Math.min(1, coldness) ? 0 : 1;
        // detailed models near the camera (two shapes each), a cheaper one beyond NEAR_T
        const K = kinds[kind * 3 + (d < NEAR_T ? (h2 >>> 31) : 2)]; if (K.n >= MAXT) continue;
        const r4 = ((h3 >>> 8) & 0xFFFF) / 65536, r5 = (h3 >>> 24) / 255;
        const height = (kind === 0 ? 14 : 11) * (0.65 + 0.7 * r4) * (0.75 + 0.35 * f);
        const fade = Math.min(1, Math.max(0, (RAD - d) / 120));
        const o = K.n * 4;
        // the ground carries fine relief only within about 230 m (full-detail terrain tiles);
        // beyond, sink trees into would-be dips rather than float them over smoothed ground
        const dh = detailAt(s, z), base = h + (d < 230 ? dh : Math.min(0, dh)) - 0.35;
        K.inst[o] = s; K.inst[o + 1] = z; K.inst[o + 2] = base; K.inst[o + 3] = height;
        K.inst2[o] = r5 * 6.283; K.inst2[o + 1] = kind === 0 ? 0.85 + 0.3 * r4 : 0.9 + 0.5 * r5; K.inst2[o + 2] = (h2 >>> 16) / 65536; K.inst2[o + 3] = fade;
        K.n++;
      }
      // bushes: forest edges, understory, stream banks, scattered thickets on open ground
      const NCB = CIRC / CB;
      const b0 = Math.floor((camS - RB) / CB), b1 = Math.floor((camS + RB) / CB);
      const q0 = Math.max(0, Math.floor((camZ - RB + HW) / CB)), q1 = Math.min(Math.floor(2 * HW / CB) - 1, Math.floor((camZ + RB + HW) / CB));
      for (let cy = q0; cy <= q1; cy++) for (let cx = b0; cx <= b1; cx++) {
        const wcx = ((cx % NCB) + NCB) % NCB;
        const h1 = hash(wcx, cy, 521), h2 = hash(wcx, cy, 522), h3 = hash(wcx, cy, 523);
        const s = (wcx + (h1 & 0xFFFF) / 65536) * CB, z = -HW + (cy + (h1 >>> 16) / 65536) * CB;
        let dS = Math.abs(s - camS); dS = Math.min(dS, CIRC - dS);
        const d = Math.hypot(dS, z - camZ); if (d > RB) continue;
        const f = fAt(s, z);
        const edge = f > 0.02 && f < 0.65 ? 1 - Math.abs(f - 0.3) / 0.35 : 0;
        const thicket = Math.max(0, fbm(s, z, 480, 2, 531) * 2.2 - 0.25);
        let p = 0.012 + 0.3 * edge + 0.1 * f + 0.22 * thicket;
        if ((h2 & 0xFFFF) / 65536 > p) continue;
        const h = sampleField(world.height, s, z), wl = sampleField(world.water, s, z);
        if (wl > h - 0.25 || h < 1.5) continue;
        const sl = Math.abs(sampleField(world.height, s + 4, z) - sampleField(world.height, s - 4, z)) / 8 + Math.abs(sampleField(world.height, s, z + 4) - sampleField(world.height, s, z - 4)) / 8;
        if (sl > 0.9) continue;
        const R = regionAt(s);
        if (h > 380 - R.cold * 150) continue;
        const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
        p *= (1 - 0.65 * R.arid) * (flow > 6 && h - wl < 4 ? 2.2 : 1);
        if ((h2 & 0xFFFF) / 65536 > p) continue;
        if (!allow(s, z, (h3 >>> 20) / 4096)) continue;
        const scrub = (h3 & 0xFF) / 255 < 0.15 + 0.5 * Math.min(1, R.cold + R.arid);
        const K = kinds[d < NEAR_B ? (scrub ? 7 : 6) : 8]; if (K.n >= MAXT) continue;
        const r4 = ((h3 >>> 8) & 0xFFFF) / 65536, r5 = (h3 >>> 24) / 255;
        const height = (0.9 + 1.7 * r4 * r4) * (1 + 0.4 * f) * (scrub ? 0.8 : 1);
        const o = K.n * 4;
        K.inst[o] = s; K.inst[o + 1] = z; K.inst[o + 2] = h + detailAt(s, z) - 0.12 - sl * height * 0.3; K.inst[o + 3] = height;
        K.inst2[o] = r5 * 6.283; K.inst2[o + 1] = 1.0 + 0.5 * r5; K.inst2[o + 2] = Math.min(1, (h2 >>> 16) / 65536 * 0.7 + R.arid * 0.6); K.inst2[o + 3] = Math.min(1, Math.max(0, (RB - d) / 40));
        K.n++;
      }
      for (const k of kinds) {
        k.a1.needsUpdate = true; k.a2.needsUpdate = true;
        k.a1.clearUpdateRanges(); k.a1.addUpdateRange(0, k.n * 4); k.a2.clearUpdateRanges(); k.a2.addUpdateRange(0, k.n * 4);
        k.geo.instanceCount = k.n;
      }
    },
    count: () => kinds.reduce((a, k) => a + k.n, 0),
  };
}
