// The places between the towns (src/ring/places.ts), built into the village mesh with the same
// material, and the embers: small motes of warm light, each with a faint column above it so it can
// be seen from a distance, bobbing; a collected one is hidden.
import * as THREE from 'three/webgpu';
import { attribute, vec3, float, sin, cos, varying, smoothstep, length, positionWorld, cameraPosition, positionGeometry, abs } from 'three/tsl';
import { Builder, WALL, WOOD, GLOW, STONE, LINEN } from './masonry-kit.ts';
import { deckY, DECK, TOWER, type Place, type Ember } from '../ring/places.ts';

// patterns (code = kind + 8 * pattern): walls 1 stone, 5 builders' panels, 6 mud
const PANEL = WALL + 8 * 5, MUD = WALL + 8 * 6, STONEW = WALL + 8 * 1, STONEK = STONE + 8;
const DARK = [0.13, 0.125, 0.12], BRONZE = [0.2, 0.16, 0.11], WOODC = [0.2, 0.14, 0.09], MUDC = [0.5, 0.32, 0.19], CLOTH = [0.55, 0.2, 0.1], LIGHT = [0.9, 0.75, 0.45], REDSTONE = [0.38, 0.22, 0.14];

/** a box sloped along local Z: bottom and top heights at each end (no end faces between segments) */
function slab(B: Builder, x0: number, x1: number, z0: number, z1: number, b0: number, t0: number, b1: number, t1: number, c: number[], code: number) {
  const L = z1 - z0, W = x1 - x0, ny = L / Math.hypot(L, t1 - t0), nz = -(t1 - t0) / Math.hypot(L, t1 - t0);
  B.quad([[x0, t0, z0], [x1, t0, z0], [x1, t1, z1], [x0, t1, z1]], [[0, 0], [W, 0], [W, L], [0, L]], [0, ny, nz], c, code);
  B.quad([[x0, b0, z0], [x0, b1, z1], [x1, b1, z1], [x1, b0, z0]], [[0, 0], [0, L], [W, L], [W, 0]], [0, -ny, -nz], c, code);
  B.quad([[x0, b0, z0], [x0, t0, z0], [x0, t1, z1], [x0, b1, z1]], [[0, 0], [0, t0 - b0], [L, t1 - b1], [L, 0]], [-1, 0, 0], c, code);
  B.quad([[x1, b0, z0], [x1, b1, z1], [x1, t1, z1], [x1, t0, z0]], [[0, 0], [L, 0], [L, t1 - b1], [0, t0 - b0]], [1, 0, 0], c, code);
}

/** A footprint the outsider bumps into (the same shape as a village house). */
export interface Solid { s: number; z: number; heading: number; w: number; d: number; ground: number; floor: number }

export function buildPlaces(B: Builder, places: Place[], groundAt: (s: number, z: number) => number): Solid[] {
  const solids: Solid[] = [];
  const solid = (s: number, z: number, f: number, w: number, d: number, top: number) => solids.push({ s, z, heading: f, w, d, ground: groundAt(s, z), floor: top });
  for (const p of places) {
    const f = p.heading, g = groundAt(p.s, p.z);
    const at = (X: number, Z: number) => { const s = p.s + X * Math.sin(f) + Z * Math.cos(f), z = p.z - X * Math.cos(f) + Z * Math.sin(f); return [s, z, groundAt(s, z)]; };
    B.at(p.s, p.z, f);
    if (p.kind === 'bridge') {
      // a builders' span: a dark deck with parapets on an arch that springs from the canyon walls
      const L = p.len!, n = Math.ceil((L + 8) / 6), hw = DECK / 2;
      const depth = Math.min(p.h, p.h2!) - Math.min(...Array.from({ length: 9 }, (_, k) => at(0, L * (k + 1) / 10)[2]));
      const spring = Math.min(40, depth * 0.55);
      const archY = (t: number) => { const u = Math.max(0, Math.min(1, t / L)); return deckY(p, t) - 2.2 - spring * (2 * u - 1) ** 2; };
      for (let k = 0; k < n; k++) {
        const t0 = -4 + k * (L + 8) / n, t1 = -4 + (k + 1) * (L + 8) / n, y = deckY(p, (t0 + t1) / 2), y0 = deckY(p, t0), y1 = deckY(p, t1);
        // the deck and its parapets follow the span's curve without steps
        slab(B, -hw, hw, t0, t1, y0 - 1.4, y0, y1 - 1.4, y1, DARK, PANEL);
        slab(B, -hw, -hw + 0.4, t0, t1, y0, y0 + 1.1, y1, y1 + 1.1, DARK, PANEL); slab(B, hw - 0.4, hw, t0, t1, y0, y0 + 1.1, y1, y1 + 1.1, DARK, PANEL);
        slab(B, -hw + 0.05, -hw + 0.35, t0, t1, y0 + 1.1, y0 + 1.18, y1 + 1.1, y1 + 1.18, LIGHT, GLOW); slab(B, hw - 0.35, hw - 0.05, t0, t1, y0 + 1.1, y0 + 1.18, y1 + 1.1, y1 + 1.18, LIGHT, GLOW);
        // two arch ribs below, and posts up to the deck every other segment
        for (const x of [-hw + 1, hw - 2]) {
          const a0 = archY(t0), a1 = archY(t1), lo = Math.min(a0, a1);
          B.box(x, x + 1, lo - 1.6, Math.max(a0, a1), t0, t1 + 0.05, BRONZE, PANEL);
          if (k % 2 === 0 && lo + 1 < y - 1.4) B.box(x + 0.2, x + 0.8, lo, y - 1.4, (t0 + t1) / 2 - 0.3, (t0 + t1) / 2 + 0.3, BRONZE, PANEL);
        }
      }
      // abutments: blocks set into each rim
      for (const [t, hh] of [[-6, p.h], [L + 6, p.h2!]] as const) B.box(-hw - 1, hw + 1, hh - 6, hh + 1.0, t - 4, t + 4, DARK, PANEL);
    } else if (p.kind === 'outpost') {
      // a builders' station: a six-sided plinth, a canopy on four posts, a mast with a light
      B.cyl(0, 0, 3.4, g - 0.8, g + 0.6, 6, DARK, PANEL);
      for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]) B.box(x - 0.15, x + 0.15, g + 0.6, g + 3.3, z - 0.15, z + 0.15, BRONZE, PANEL);
      B.box(-3, 3, g + 3.3, g + 3.6, -3, 3, DARK, PANEL);
      B.box(-0.25, 0.25, g + 3.6, g + 10, -0.25, 0.25, DARK, PANEL);
      B.box(-0.45, 0.45, g + 10, g + 10.8, -0.45, 0.45, LIGHT, GLOW);
      B.box(-0.6, 0.6, g + 0.6, g + 1.5, -0.6, 0.6, BRONZE, PANEL);           // the attuning post
      B.box(-0.35, 0.35, g + 1.5, g + 1.62, -0.35, 0.35, LIGHT, GLOW);
      solid(p.s, p.z, f, 1.4, 1.4, g + 1.6);
    } else if (p.kind === 'lookout') {
      // a timber watchtower: four legs, a platform with a rail, a cloth roof, a ladder
      const y = p.h + TOWER;
      for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]]) { const gg = at(x, z)[2]; B.box(x - 0.14, x + 0.14, gg - 0.5, y + 2.6, z - 0.14, z + 0.14, WOODC, WOOD); }
      for (const yy of [p.h + 3, p.h + 6]) { B.box(-1.7, 1.7, yy, yy + 0.12, -1.75, -1.65, WOODC, WOOD); B.box(-1.7, 1.7, yy, yy + 0.12, 1.65, 1.75, WOODC, WOOD); }
      B.box(-2.3, 2.3, y - 0.3, y, -2.3, 2.3, WOODC, WOOD);
      for (const [x0, x1, z0, z1] of [[-2.3, 2.3, -2.3, -2.2], [-2.3, 2.3, 2.2, 2.3], [-2.3, -2.2, -2.3, 2.3], [2.2, 2.3, -2.3, 2.3]]) B.box(x0, x1, y + 0.9, y + 1.0, z0, z1, WOODC, WOOD);
      B.box(-2.5, 2.5, y + 2.6, y + 2.75, -2.5, 2.5, CLOTH, LINEN);
      for (let yy = p.h + 0.4; yy < y; yy += 0.4) B.box(-0.4, 0.4, yy, yy + 0.06, -2.05, -1.95, WOODC, WOOD);
    } else if (p.kind === 'camp') {
      // miners' camp: two or three mud huts in an arc facing out from the wall, an awning, crates, a fire
      const huts = [[-6, 2], [0, 4], [6, 2]];
      for (const [x, z] of huts) {
        const [hs, hz, hg] = at(x, z);
        B.at(hs, hz, f); B.box(-1.6, 1.6, hg - 0.6, hg + 2.5, -1.4, 1.4, MUDC.map(v => v * (0.9 + 0.1 * Math.sin(x))), MUD);
        B.box(-1.8, 1.8, hg + 2.5, hg + 2.7, -1.6, 1.6, WOODC, WOOD);
        solid(hs, hz, f, 3.2, 2.8, hg + 2.7);
      }
      B.at(p.s, p.z, f);
      const [, , ag] = at(0, -1);
      for (const [x, z] of [[-2.2, -3], [2.2, -3]]) B.box(x - 0.08, x + 0.08, ag - 0.3, ag + 2.3, z - 0.08, z + 0.08, WOODC, WOOD);
      B.quad([[-2.6, ag + 2.3, -3.2], [2.6, ag + 2.3, -3.2], [2.6, ag + 2.8, 1.5], [-2.6, ag + 2.8, 1.5]], [[0, 0], [5.2, 0], [5.2, 4.7], [0, 4.7]], [0, 0.99, -0.1], CLOTH, LINEN);
      for (const [x, z, sz] of [[3.2, -1, 0.7], [3.9, -1.6, 0.55], [-3.4, -1.2, 0.6]]) { const gg = at(x, z)[2]; B.box(x - sz / 2, x + sz / 2, gg - 0.1, gg + sz, z - sz / 2, z + sz / 2, WOODC, WOOD); }
      const [, , fg] = at(0, -5);
      B.cyl(0, -5, 0.6, fg - 0.2, fg + 0.25, 8, [0.2, 0.19, 0.18], STONEK);
      B.box(-0.25, 0.25, fg + 0.1, fg + 0.55, -5.25, -4.75, LIGHT, GLOW);
    } else if (p.kind === 'ruin') {
      // cliff dwellings gone to ruin along the slot: broken walls of mud brick, no roofs
      for (let k = -3; k <= 3; k++) {
        const Z = k * 5.5, side = k % 2 ? 1 : -1, X = side * 3.2;
        const [rs, rz, rg] = at(X, Z), hgt = 1 + 2.2 * Math.abs(Math.sin(k * 2.3 + p.s));
        B.at(rs, rz, f); B.box(-0.3, 0.3, rg - 0.5, rg + hgt, -2, 2, MUDC, MUD);
        B.box(-0.3 - side * 2.2, 0.3 - side * 0.0, rg - 0.5, rg + hgt * 0.6, 1.7, 2.2, MUDC, MUD);
        solid(rs, rz, f, 0.6, 4, rg + hgt);
      }
    } else if (p.kind === 'shrine') {
      // a pilgrims' stone: a carved stele, a cairn, a small flame
      B.box(-0.45, 0.45, g - 0.3, g + 2.8, -0.16, 0.16, REDSTONE, STONEW);
      B.box(-0.6, 0.6, g - 0.3, g + 0.25, -0.35, 0.35, REDSTONE, STONEW);
      for (let k = 0; k < 4; k++) { const sz = 0.8 - k * 0.17; B.box(1.4 - sz / 2, 1.4 + sz / 2, g - 0.1 + k * 0.45, g + 0.35 + k * 0.45, 0.6 - sz / 2, 0.6 + sz / 2, [0.3, 0.27, 0.24], STONEK); }
      B.box(-0.12, 0.12, g + 0.25, g + 0.5, 0.36, 0.6, LIGHT, GLOW);
      solid(p.s, p.z, f, 1.2, 0.7, g + 2.8);
    }
  }
  return solids;
}

export function createEmbers(scene: THREE.Scene, embers: Ember[], C: { bend: (s: any, h: any, z: any) => any; uTime: any }) {
  const n = embers.length;
  const ea = new Float32Array(n * 4);
  embers.forEach((e, i) => { ea.set([e.s, e.h, e.z, 1], i * 4); });
  const attr = new THREE.InstancedBufferAttribute(ea, 4); attr.setUsage(THREE.DynamicDrawUsage);
  // the mote: an octahedron; the column: two crossed quads, 0.9 m wide and 9 m tall
  const oct = new THREE.OctahedronGeometry(0.2, 0), mote = new THREE.InstancedBufferGeometry();
  mote.setAttribute('position', oct.attributes.position); mote.setAttribute('normal', oct.attributes.normal); if (oct.index) mote.setIndex(oct.index);
  mote.setAttribute('ep', attr); mote.instanceCount = n;
  const colG = new THREE.InstancedBufferGeometry();
  colG.setAttribute('position', new THREE.Float32BufferAttribute([-0.45, 0, 0, 0.45, 0, 0, 0.45, 9, 0, -0.45, 9, 0, 0, 0, -0.45, 0, 0, 0.45, 0, 9, 0.45, 0, 9, -0.45], 3));
  colG.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); colG.setAttribute('ep', attr); colG.instanceCount = n;
  const ep = attribute('ep', 'vec4'), t = C.uTime, p = positionGeometry;
  const phase = ep.x.mul(0.37).add(ep.z.mul(0.11));
  const bob = sin(t.mul(1.8).add(phase)).mul(0.15);
  const spin = t.mul(1.3).add(phase), cs = cos(spin), sn = sin(spin);
  const moteM = new THREE.MeshBasicNodeMaterial();
  moteM.positionNode = C.bend(ep.x.add(p.x.mul(cs).sub(p.z.mul(sn)).mul(ep.w)), ep.y.add(bob).add(p.y.mul(ep.w).mul(1.5)), ep.z.add(p.x.mul(sn).add(p.z.mul(cs)).mul(ep.w)));
  moteM.colorNode = vec3(1.0, 0.55, 0.2).mul(float(4.5).add(sin(t.mul(4.0).add(phase)).mul(1.2)));
  const moteMesh = new THREE.Mesh(mote, moteM); moteMesh.frustumCulled = false;
  const colM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  colM.positionNode = C.bend(ep.x.add(p.x.mul(ep.w)), ep.y.sub(0.3).add(p.y.mul(ep.w)), ep.z.add(p.z.mul(ep.w)));
  const vy = varying(p.y.div(9), 'vColY'), vx = abs(varying(p.x.add(p.z).div(0.45), 'vColX'));   // (one of x, z is zero on each quad; |.| per pixel, not per vertex)
  const dist = length(positionWorld.sub(cameraPosition));
  // faint up close, clearer at a distance where the mote itself is too small to see
  const seen = smoothstep(6.0, 40.0, dist).mul(smoothstep(320.0, 160.0, dist));
  colM.colorNode = vec3(1.0, 0.55, 0.22).mul(float(1).sub(vy).mul(float(1).sub(vx)).mul(seen).mul(1.6));
  const colMesh = new THREE.Mesh(colG, colM); colMesh.frustumCulled = false; colMesh.renderOrder = 3;
  scene.add(moteMesh, colMesh);
  return {
    /** hide ember i (collected) */
    hide(i: number) { ea[i * 4 + 3] = 0; attr.needsUpdate = true; },
  };
}
