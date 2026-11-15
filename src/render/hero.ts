// The player character, drawn as a cloaked traveller: the outsider of docs/WORLD.md, fallen into
// the Band with no memory. What makes the figure is the silhouette and the cloth, not a face:
// a deep hood, a scarf over the lower face, a short shoulder mantle and a long cape that streams,
// sways and glows at the edges when the light is behind it. Two bodies (Quaternius base
// characters, CC0; see ASSETS.md), one look: 'f' and 'm'.
// The models stand in a T-pose facing +Z, feet at the origin, metres. Clothes are built here from
// measurements of each body, skinned to its skeleton.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { texture, uv, vec3, float, mix, abs, select, positionGeometry, positionLocal, positionWorld, cameraPosition, normalMap, normalView, uniform, sin, max, step, fract, dot, normalWorld, frontFacing, normalize } from 'three/tsl';
import { ambient } from './light.ts';
import heroFUrl from '../assets/character/hero_f.glb?inline';
import heroMUrl from '../assets/character/hero_m.glb?inline';
import animsUrl from '../assets/character/anims.glb?inline';
import type { Mode } from '../game/player.ts';

export interface HeroState { s: number; z: number; h: number; yaw: number; mode: Mode; speed: number; vh: number; landed: number; stagger: number; climbPhase: number }
export type Variant = 'f' | 'm';

// deep-dyed wool with rustmoss and ochre trim (docs/WORLD.md), a scarf of undyed woolback wool;
// the inner garment is the one thing on the ring nobody can place: a finely seamed grey cloth
const LOOK = {
  f: { cloak: [0.045, 0.07, 0.095], lining: [0.30, 0.095, 0.04], trim: [0.42, 0.25, 0.08], scarf: [0.40, 0.35, 0.27], hem: 0.17, hair: [0.42, 0.25, 0.15], tunic: [0.15, 0.058, 0.032] },
  m: { cloak: [0.085, 0.062, 0.042], lining: [0.05, 0.085, 0.095], trim: [0.36, 0.12, 0.05], scarf: [0.30, 0.27, 0.21], hem: 0.19, hair: [0.10, 0.075, 0.06], tunic: [0.055, 0.075, 0.08] },
};
const INNER = { garment: vec3(0.105, 0.1, 0.092), seam: vec3(0.30, 0.31, 0.32), trousers: vec3(0.06, 0.064, 0.075), boots: vec3(0.035, 0.03, 0.026), belt: vec3(0.09, 0.055, 0.03), brass: vec3(0.55, 0.38, 0.14) };
const v3 = (c: number[]) => vec3(c[0], c[1], c[2]);

async function load(url: string) {
  const buf = await (await fetch(url)).arrayBuffer();
  return new GLTFLoader().parseAsync(buf, '');
}

/** A grid skinned to the skeleton: columns u in [0, 1], rows t from top (0) to bottom (1). */
function skinnedGrid(cols: number, rows: number, at: (u: number, t: number) => number[], weights: (u: number, t: number, p: number[]) => [string, number][], bones: string[]) {
  const pos: number[] = [], uvs: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const u = c / cols, t = r / rows, p = at(u, t);
    pos.push(...p); uvs.push(u, t);
    const ws = weights(u, t, p).filter(w => w[1] > 0 && bones.includes(w[0])).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = ws.reduce((a, w) => a + w[1], 0) || 1;
    for (let k = 0; k < 4; k++) { si.push(ws[k] ? bones.indexOf(ws[k][0]) : 0); sw.push(ws[k] ? ws[k][1] / tot : 0); }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Where things are on a body, in its bind space: bones, the top of the head, and cross-sections
 *  of the head (with or without hair) and the chest. */
function measure(B: THREE.SkinnedMesh, hair: THREE.Mesh | null) {
  const bonePos = (n: string) => {
    const i = B.skeleton.bones.findIndex(b => b.name === n);
    const m = B.skeleton.boneInverses[i].clone().invert().premultiply(B.bindMatrixInverse);
    return new THREE.Vector3().setFromMatrixPosition(m);
  };
  const P = B.geometry.attributes.position as THREE.BufferAttribute;
  let top = 0;
  for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i));
  const neck = bonePos('neck_01'), head = bonePos('Head'), sp3 = bonePos('spine_03'), arm = bonePos('upperarm_l');
  const y0 = 0.55, D = 0.01, N = Math.ceil((top + 0.15 - y0) / D) + 1;
  const mk = () => ({ x0: new Float32Array(N).fill(1), x1: new Float32Array(N).fill(-1), z0: new Float32Array(N).fill(1), z1: new Float32Array(N).fill(-1) });
  const bodyS = mk(), allS = mk();
  const add = (S: ReturnType<typeof mk>, x: number, y: number, z: number) => {
    const k = Math.round((y - y0) / D); if (k < 0 || k >= N) return;
    S.x0[k] = Math.min(S.x0[k], x); S.x1[k] = Math.max(S.x1[k], x); S.z0[k] = Math.min(S.z0[k], z); S.z1[k] = Math.max(S.z1[k], z);
  };
  // chest: the torso without the arms, at the height of the upper chest
  let cz0 = 1, cz1 = -1;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (Math.abs(x) < 0.16) { add(bodyS, x, y, z); add(allS, x, y, z); }
    if (Math.abs(y - sp3.y) < 0.03 && Math.abs(x) < 0.12) { cz0 = Math.min(cz0, z); cz1 = Math.max(cz1, z); }
  }
  let hairTop = top;
  if (hair) {
    const HP = hair.geometry.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
    const toBody = new THREE.Matrix4().copy(B.bindMatrixInverse).multiply(hair.matrixWorld);
    for (let i = 0; i < HP.count; i++) {
      v.fromBufferAttribute(HP, i).applyMatrix4(toBody);
      if (v.y > head.y) { add(allS, v.x, v.y, v.z); hairTop = Math.max(hairTop, v.y); }
    }
  }
  // fill empty bands from their neighbours, then read a section at any height
  for (const S of [bodyS, allS]) for (let pass = 0; pass < 2; pass++) for (let k = 0; k < N; k++) if (S.x0[k] > S.x1[k]) {
    const j = pass ? k + 1 : k - 1; if (j >= 0 && j < N && S.x0[j] <= S.x1[j]) { S.x0[k] = S.x0[j]; S.x1[k] = S.x1[j]; S.z0[k] = S.z0[j]; S.z1[k] = S.z1[j]; }
  }
  const sec = (S: ReturnType<typeof mk>, y: number) => {
    const k = Math.max(0, Math.min(N - 1, Math.round((y - y0) / D)));
    return { x0: S.x0[k], x1: S.x1[k], z0: S.z0[k], z1: S.z1[k] };
  };
  return { top, hairTop, neck, head, sp3, arm, cz0, cz1, body: (y: number) => sec(bodyS, y), all: (y: number) => sec(allS, y), bonePos };
}

export async function createHero(scene: THREE.Scene, C: { uSunE: any; layer: number; sunLit: (P: number[]) => number; sunDir: () => number[]; stripToWorld: (s: number, h: number, z: number) => number[]; R: number }, variant: Variant = 'f') {
  const L = LOOK[variant];
  const [heroG, animG] = await Promise.all([load(variant === 'm' ? heroMUrl : heroFUrl), load(animsUrl)]);
  const root = heroG.scene;
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  group.add(root); scene.add(group);
  const uDay = uniform(1), uUp = uniform(new THREE.Vector3(0, 1, 0)), uFlow = uniform(0), uTime = uniform(0), uGlow = uniform(1);
  const uLag = uniform(new THREE.Vector3()), uGlide = uniform(0), uSun = uniform(new THREE.Vector3(0, 1, 0)), uSway = uniform(0);
  const bone = (n: string) => root.getObjectByName(n) as THREE.Bone;
  root.updateMatrixWorld(true);
  let body: THREE.SkinnedMesh | null = null;
  root.traverse((o: any) => { if (!body && o.isSkinnedMesh && o.geometry.attributes.position.count > 5000) body = o; });
  if (!body) throw new Error('hero: no body mesh');
  const B = body as THREE.SkinnedMesh;
  const hairMesh = (root.getObjectByName('Hair') as THREE.Mesh) || null;
  const M = measure(B, hairMesh);
  const k = 1.77 / M.top;   // the region thresholds below were measured on a 1.77 m body
  const boneNames = B.skeleton.bones.map(b => b.name);

  // ---- materials on the body: the inner garment, trousers and boots painted by region; the
  //      face keeps its texture but sits in the hood's shadow ----
  const lit = (alb: any, up = dot(normalWorld, uUp).mul(0.5).add(0.5)) => alb.mul(ambient(uDay, up, C.uSunE));
  root.traverse((o: any) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.layers.set(C.layer); o.frustumCulled = false;
    const src = o.material as THREE.MeshStandardMaterial;
    const m = new THREE.MeshStandardNodeMaterial();
    m.roughness = 0.8; m.metalness = 0;
    if (o === B) {
      const p = positionGeometry.mul(k), ax = abs(p.x), y = p.y;
      const skin = texture(src.map!, uv()).rgb.pow(vec3(2.2)).mul(0.92);
      const head = step(1.47, y).mul(step(ax, 0.16));
      const hand = step(0.655, ax);
      const arm = step(0.2, ax).mul(float(1).sub(hand));
      const boots = step(y, 0.5), trousers = step(y, 0.95).mul(float(1).sub(boots));
      const belt = step(0.915, y).mul(step(y, 0.975)).mul(step(ax, 0.3));
      const torso = float(1).sub(head).sub(hand).sub(arm).max(0).mul(step(0.95, y));
      const weave = sin(p.x.mul(900)).mul(sin(p.y.mul(900))).mul(0.04).add(1);
      const grain = fract(sin(p.x.mul(311).add(p.y.mul(173)).add(p.z.mul(97))).mul(4373.5)).mul(0.08).add(0.96);
      // the unplaceable cloth: thin seams in a pattern like the builders' panels
      const seams = max(step(0.985, fract(p.y.mul(9.0))), step(0.985, fract(ax.mul(7.0).add(p.y.mul(2.0))))).mul(max(torso, arm));
      let alb: any = skin;
      alb = mix(alb, INNER.garment.mul(weave), max(torso, arm));
      alb = mix(alb, INNER.seam, seams.mul(0.6));
      // a leather bracer on the left forearm, wrappings on the right
      alb = mix(alb, INNER.boots.mul(grain).mul(1.3), arm.mul(step(0.5, p.x)).mul(step(p.x, 0.64)));
      alb = mix(alb, INNER.garment.mul(0.55), arm.mul(step(p.x, -0.5)).mul(step(-0.64, p.x)).mul(step(0.5, fract(ax.mul(60)))));
      alb = mix(alb, INNER.trousers.mul(weave), trousers);
      alb = mix(alb, INNER.boots.mul(grain).mul(mix(float(1), float(1.5), step(0.47, y))), boots);
      alb = mix(alb, INNER.belt.mul(grain), belt);
      alb = mix(alb, INNER.brass, belt.mul(step(ax, 0.03)).mul(step(0.0, p.z)));
      const isSkin = head.add(hand).min(1);
      m.colorNode = alb;
      if (src.normalMap) m.normalNode = mix(normalView, normalMap(texture(src.normalMap, uv())), isSkin);
      m.roughnessNode = mix(float(0.85), float(0.55), isSkin);
      // under the hood the face gets little of the sky
      m.emissiveNode = lit(alb).mul(mix(float(1), float(0.3), head));
    } else {
      // eyes, brows, hair: their own textures; the hair is tucked into the hood below the jaw
      const tex = src.map ? texture(src.map, uv()).rgb.pow(vec3(2.2)) : vec3(src.color.r, src.color.g, src.color.b);
      const isHair = o.name === 'Hair';
      const alb = isHair ? tex.mul(v3(L.hair).mul(1.6)) : tex;
      m.colorNode = alb; m.emissiveNode = lit(alb).mul(0.5);
      if (src.alphaTest) { m.alphaTest = src.alphaTest; m.transparent = false; }
      if (src.map && src.transparent) { m.opacityNode = texture(src.map, uv()).a; m.alphaTest = 0.5; }
      if (isHair) {
        // below the jaw the hair is inside the hood and cape
        const toHair = new THREE.Matrix4().copy(o.matrixWorld).invert().multiply(B.bindMatrix);
        const cutP = new THREE.Vector3(0, M.head.y - 0.01, 0).applyMatrix4(toHair), upH = new THREE.Vector3(0, 1, 0).transformDirection(toHair);
        const keep = step(cutP.dot(upH), dot(positionGeometry, vec3(upH.x, upH.y, upH.z)));
        m.opacityNode = src.map ? texture(src.map, uv()).a.mul(keep) : keep; m.alphaTest = 0.5; m.transparent = false;
      }
      m.side = src.side;
    }
    o.material = m;
  });
  if (hairMesh) bone('Head').attach(hairMesh);

  // ---- the clothes ----
  const sunCol = vec3(1.0, 0.78, 0.55);
  /** wool: twill, folds that deepen toward the hem, a trim band on chosen edges, the lining
   *  inside; light from behind shines through the thin parts */
  const wool = (outer: number[], lining: number[], trim: number[], o: { flow?: number; trimHem?: boolean; trimEdges?: boolean; folds?: number; inner?: number; thin?: number; belt?: number[] }) => {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
    const u = uv().x, t = uv().y;
    if (o.flow) {
      const f = float(o.flow), tt = t.mul(t);
      // stream back with speed and when gliding; lag behind turns; ripple down the length
      const wave = sin(uTime.mul(4.2).sub(t.mul(6.5)).add(u.mul(9.0))).mul(0.018).add(sin(uTime.mul(2.3).sub(t.mul(3.0)).add(u.mul(4.0))).mul(0.012));
      const side = u.sub(0.5).mul(2);
      const disp = vec3(
        uLag.x.mul(tt).add(side.mul(uGlide).mul(t).mul(0.22)),
        uLag.y.mul(tt).add(uFlow.mul(tt).mul(0.35)),
        uLag.z.mul(tt).sub(uFlow.mul(tt).mul(0.6)).add(wave.mul(t).mul(uSway.add(0.25))),
      ).mul(f);
      m.positionNode = positionLocal.add(disp);
    }
    const folds = sin(u.mul(6.283 * (o.folds ?? 9)).add(sin(t.mul(5.0).add(u.mul(13.0))).mul(0.8))).mul(0.5).add(0.5);
    const foldShade = mix(float(1), folds.mul(0.3).add(0.75), t.mul(0.8).add(0.2));
    const twill = sin(u.mul(1400).add(t.mul(900))).mul(0.035).add(1);
    let out: any = v3(outer).mul(twill).mul(foldShade);
    const trimBand = float(0).add(o.trimHem ? step(0.955, t) : 0).add(o.trimEdges ? step(u, 0.022).add(step(0.978, u)) : 0).min(1);
    out = mix(out, v3(trim).mul(twill), trimBand);
    if (o.belt) out = mix(out, INNER.belt.mul(twill.mul(0.5).add(0.5)), step(o.belt[0], t).mul(step(t, o.belt[1])));
    const inn = v3(lining).mul(twill).mul(o.inner ?? 0.8).mul(foldShade);
    const alb = select(frontFacing, inn, out);
    m.colorNode = alb; m.roughness = 0.92;
    // translucency: sun behind the cloth, toward the camera
    const V = normalize(positionWorld.sub(cameraPosition));
    const through = max(dot(V, uSun), 0).pow(3.0).mul(uDay).mul(float(o.thin ?? 0.5).mul(t.mul(0.6).add(0.4)).add(trimBand.mul(0.15)));
    m.emissiveNode = lit(alb).add(alb.mul(sunCol).mul(through).mul(2.4));
    return m;
  };
  const addCloth = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const sm = new THREE.SkinnedMesh(g, m);
    sm.bind(B.skeleton, B.bindMatrix);
    sm.castShadow = true; sm.receiveShadow = true; sm.layers.set(C.layer); sm.frustumCulled = false;
    B.parent!.add(sm);
    return sm;
  };
  const side = (x: number) => (x >= 0 ? '_l' : '_r');
  const cloth: Record<string, THREE.SkinnedMesh> = {};
  const neckY = M.neck.y, headY = M.head.y, shY = M.arm.y, shX = Math.abs(M.arm.x);
  const chestC = (M.cz0 + M.cz1) / 2, chestD = (M.cz1 - M.cz0) / 2;

  // the mantle's shape (the hood's rim is laid over it)
  const mTop = neckY - 0.03, mBot = shY - 0.16 / k, nS = M.body(neckY - 0.02);
  const mantleAt = (t: number) => {
    const sh = ss(0, 0.4, t);
    return {
      rx: ((nS.x1 - nS.x0) / 2 + 0.04) * (1 - sh) + (shX + 0.05 + 0.02 * t) * sh,
      rz: ((nS.z1 - nS.z0) / 2 + 0.04) * (1 - sh) + (chestD + 0.05 + 0.02 * t) * sh,
      cz: ((nS.z0 + nS.z1) / 2) * (1 - sh) + chestC * sh, sh,
    };
  };
  const skirtT = 0.32, skirtY = mTop + (mBot - mTop) * skirtT, skirtM = mantleAt(skirtT);

  // hood: an ellipsoid round the head and hair, open at the face, its rim draped onto the
  // shoulders under the mantle
  {
    const a0 = M.all(headY + 0.02), a1 = M.all((headY + M.hairTop) / 2), a2 = M.all(M.hairTop - 0.04);
    const X0 = Math.min(a0.x0, a1.x0, a2.x0), X1 = Math.max(a0.x1, a1.x1, a2.x1), Z0 = Math.min(a0.z0, a1.z0, a2.z0), Z1 = Math.max(a0.z1, a1.z1, a2.z1);
    const c = [(X0 + X1) / 2, (headY + M.hairTop) / 2 + 0.015, (Z0 + Z1) / 2 - 0.01];
    const rx = (X1 - X0) / 2 + 0.04, ry = (M.hairTop - headY) / 2 + 0.055, rz = (Z1 - Z0) / 2 + 0.045;
    const PH = 0.74 * Math.PI, ROWS = 20, R1 = 14;
    const g = skinnedGrid(28, ROWS, (u, t) => {
      const r = t * ROWS;
      if (r <= R1) {
        const ph = 0.03 + (PH - 0.03) * (r / R1);
        const gap = 0.36 + 0.3 * ss(0.3, 1, r / R1);
        const a = (u - 0.5) * 2 * (Math.PI - gap);
        const edge = ss(Math.PI - gap - 0.5, Math.PI - gap, Math.abs(a));
        // the front edge is drawn forward a little into a soft peak over the brow
        const z = c[2] - Math.sin(ph) * Math.cos(a) * rz + edge * 0.05 * Math.sin(ph) * (1 - 0.5 * r / R1);
        return [c[0] + Math.sin(ph) * Math.sin(a) * rx, c[1] + Math.cos(ph) * ry, z];
      }
      // skirt: from the rim down onto the shoulders
      const q = (r - R1) / (ROWS - R1);
      const gap = 0.66 + 0.55 * q;                    // opens over the collarbones
      const a = (u - 0.5) * 2 * (Math.PI - gap);
      const yR = c[1] + Math.cos(PH) * ry, y = yR + (skirtY - yR) * q;
      const sx = Math.sin(PH) * rx * (1 - q) + (skirtM.rx + 0.018) * q, sz = Math.sin(PH) * rz * (1 - q) + (skirtM.rz + 0.018) * q;
      const cz = c[2] * (1 - q) + skirtM.cz * q;
      return [c[0] * (1 - q) + Math.sin(a) * sx, y, cz - Math.cos(a) * sz];
    }, (u, t, p) => {
      // the head carries the hood; its rim moves with the mantle beneath it
      const wh = ss(neckY + 0.01, headY + 0.05, p[1]), wm = ss(neckY, skirtY, p[1]);
      const sd = Math.min(1, Math.abs(p[0]) / (shX + 0.05));
      return [['Head', wh], ['neck_01', (1 - wh) * (1 - wm) + wm * (1 - skirtT) * 0.5], ['spine_03', wm * (1 - 0.4 * sd)], ['clavicle' + side(p[0]), wm * sd * 0.35 * (1 - skirtT)], ['spine_02', wm * skirtT * 0.3]];
    }, boneNames);
    cloth.hood = addCloth(g, wool(L.cloak, L.lining, L.trim, { trimEdges: true, inner: 0.12, thin: 0.25, folds: 5 }));
  }
  // scarf: wrapped round the jaw and over the nose, up to just below the eyes
  {
    const yTop = M.top - 0.142 / k, yJaw = headY - 0.005, yBot = neckY - 0.035;
    const g = skinnedGrid(30, 9, (u, t) => {
      const y = yTop + (yBot - yTop) * t;
      const s = M.body(Math.max(y, neckY - 0.02));
      const pad = 0.013 + 0.012 * t + (y < yJaw ? 0.01 : 0);
      const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, rx = (s.x1 - s.x0) / 2 + pad, rz = (s.z1 - s.z0) / 2 + pad;
      const a = (u - 0.5) * 2 * Math.PI;
      return [cx + Math.sin(a) * rx, y, cz - Math.cos(a) * rz];
    }, (u, t, p) => {
      const wh = ss(neckY, headY + 0.02, p[1]);
      return [['Head', wh], ['neck_01', 1 - wh]];
    }, boneNames);
    cloth.scarf = addCloth(g, wool(L.scarf, L.scarf, L.trim, { inner: 0.5, thin: 0.15, folds: 4 }));
  }
  // mantle: a short cape over the shoulders and upper arms, open at the chest
  {
    const g = skinnedGrid(32, 9, (u, t) => {
      const gap = 1.05 + 0.25 * t;                   // open in front: it caps the shoulders and back
      const a = (u - 0.5) * 2 * (Math.PI - gap);
      const { rx, rz, cz, sh } = mantleAt(t);
      const y = mTop + (mBot - mTop) * t - 0.05 * sh * Math.abs(Math.sin(a)) * t;   // falls a little at the sides
      return [Math.sin(a) * rx, y, cz - Math.cos(a) * rz];
    }, (u, t, p) => {
      const sd = Math.min(1, Math.abs(p[0]) / (shX + 0.05));
      return [['neck_01', (1 - t) * 0.5], ['spine_03', 1 - 0.4 * sd], ['clavicle' + side(p[0]), sd * 0.35 * (1 - t)], ['spine_02', t * 0.3]];
    }, boneNames);
    cloth.mantle = addCloth(g, wool(L.cloak, L.lining, L.trim, { trimHem: true, trimEdges: true, flow: 0.25, inner: 0.7, thin: 0.35, folds: 7 }));
  }
  // cape: hangs from under the mantle at the back and sides down to the calves
  {
    const yTop = shY - 0.04 / k, yHem = M.top * L.hem;
    const g = skinnedGrid(30, 24, (u, t) => {
      const cover = 1.72 + 0.35 * t;                  // half-angle round the body from the back
      const a = (u - 0.5) * 2 * cover;
      const rx = shX + 0.06 + 0.1 * t * t, rz = chestD + 0.06 + 0.14 * t;
      const y = yTop + (yHem - yTop) * t;
      return [Math.sin(a) * rx, y, chestC - 0.015 - Math.cos(a) * rz];
    }, (u, t, p) => {
      const front = Math.max(0, -Math.cos((u - 0.5) * 2 * (1.72 + 0.35 * t)));   // how far round to the front
      const sd = side(p[0]);
      return [['spine_03', (1 - t) ** 2 * 1.4], ['spine_02', 2 * t * (1 - t) * 0.7],
        ['pelvis', t * t * 0.7 + 2 * t * (1 - t) * 0.3], ['thigh' + sd, t * t * 0.6 * front], ['calf' + sd, t ** 4 * 0.4 * front]];
    }, boneNames);
    cloth.cape = addCloth(g, wool(L.cloak, L.lining, L.trim, { trimHem: true, trimEdges: true, flow: 1, inner: 0.75, thin: 0.6 }));
  }
  // tunic: loose over the inner garment from the chest to mid-thigh, belted, split at the sides
  {
    const yTop = neckY - 0.045, yHem = M.top * 0.4, ROWS = 16;
    const beltT = (yTop - 1.0 / k) / (yTop - yHem);
    // cloth hangs from the widest part above it: running extremes of the body's sections, from the top down
    const prof: { cx: number; cz: number; rx: number; rz: number }[] = [];
    let x0 = 1, x1 = -1, z0 = 1, z1 = -1;
    for (let r = 0; r <= ROWS; r++) {
      const y = yTop + (yHem - yTop) * r / ROWS;
      for (let yy = r ? y - (yHem - yTop) / ROWS : y; yy >= y; yy -= 0.01) {   // every band since the row above
        const sct = M.body(yy);
        x0 = Math.min(x0, sct.x0, -0.14 / k); x1 = Math.max(x1, sct.x1, 0.14 / k); z0 = Math.min(z0, sct.z0); z1 = Math.max(z1, sct.z1);
      }
      const flare = 0.02 + 0.05 * ss(0.45, 1, r / ROWS);
      prof.push({ cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, rx: (x1 - x0) / 2 + flare, rz: (z1 - z0) / 2 + flare });
    }
    const g = skinnedGrid(32, ROWS, (u, t) => {
      const P = prof[Math.round(t * ROWS)], y = yTop + (yHem - yTop) * t;
      // a squarish ellipse, so the corners of the chest stay inside
      const a = (u - 0.5) * 2 * Math.PI, sa = Math.sin(a), ca = Math.cos(a), e = 0.75;
      return [P.cx + Math.sign(sa) * Math.abs(sa) ** e * P.rx, y, P.cz - Math.sign(ca) * Math.abs(ca) ** e * P.rz];
    }, (u, t, p) => {
      const leg = ss(0.5, 1, t), sd = side(p[0]), center = Math.abs(p[0]) < 0.03 ? 0.5 : 1;
      return [['spine_03', (1 - t) ** 3], ['spine_02', 3 * t * (1 - t) ** 2], ['spine_01', 3 * t * t * (1 - t)], ['pelvis', t * t * (1 - leg * 0.5)],
        ['thigh' + sd, leg * 0.55 * center], ['thigh' + (sd === '_l' ? '_r' : '_l'), center < 1 ? leg * 0.55 * 0.5 : 0]];
    }, boneNames);
    cloth.tunic = addCloth(g, wool(L.tunic, L.tunic.map(c => c * 0.6), L.trim, { trimHem: true, inner: 0.6, thin: 0.2, folds: 11, belt: [beltT - 0.035, beltT + 0.035] }));
  }
  // ---- the relic at the hip: a small faceted stone that answers the machines ----
  {
    const g = new THREE.OctahedronGeometry(0.028, 0); g.scale(1, 1.6, 1);
    const m = new THREE.MeshStandardNodeMaterial();
    m.colorNode = vec3(0.1, 0.08, 0.06);
    m.emissiveNode = vec3(1.0, 0.62, 0.3).mul(uGlow).mul(sin(uTime.mul(1.3)).mul(0.25).add(0.75)).mul(0.7);
    const relic = new THREE.Mesh(g, m);
    relic.position.set(0.0, 1.0 / k, 0.16 / k); relic.layers.set(C.layer);
    root.updateMatrixWorld(true);
    group.add(relic); bone('pelvis').attach(relic);
  }

  // ---- animation ----
  const mixer = new THREE.AnimationMixer(root);
  const clips = new Map(animG.animations.map(c => [c.name, c]));
  const actions = new Map<string, THREE.AnimationAction>();
  const act = (name: string) => {
    let a = actions.get(name);
    if (!a) { const c = clips.get(name); if (!c) throw new Error('hero: no clip ' + name); a = mixer.clipAction(c); actions.set(name, a); }
    return a;
  };
  let current = '';
  const play = (name: string, fade = 0.2, once = false, speed = 1) => {
    const a = act(name); a.timeScale = speed;
    if (name === current) return a;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (current) a.crossFadeFrom(act(current), fade, false);
    current = name;
    return a;
  };
  play('Idle_Loop', 0);
  // the rest pose (a T-pose: arms out) is the glide pose for the arms
  const armBones = ['clavicle_l', 'upperarm_l', 'lowerarm_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r'].map(bone);
  const restQ = armBones.map(b => b.quaternion.clone());

  // ---- per frame ----
  const m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  let tilt = 0, glideW = 0, prevMode: Mode = 'ground', prevYaw = 0, prevSpeed = 0;
  // the cape's lag: a damped spring toward where speed, turning and falling push it
  const lag = new THREE.Vector3(), lagV = new THREE.Vector3(), want = new THREE.Vector3();
  return {
    group, mixer, variant, cloth, measure: { top: M.top, hairTop: M.hairTop, neck: M.neck.toArray(), head: M.head.toArray(), arm: M.arm.toArray(), chest: [M.cz0, M.cz1], face: M.body(M.top - 0.15) },
    update(dt: number, s: HeroState, time: number) {
      uTime.value = time;
      const sp = s.speed;
      if (s.mode === 'ground') {
        if (s.stagger > 0) play('Jump_Land', 0.1, true, 0.6);
        else if (s.landed < 0.25 && prevMode !== 'ground' && prevMode !== 'climb') play('Jump_Land', 0.08, true, 1.4);
        else if (sp < 0.3) play('Idle_Loop', 0.25);
        else if (sp < 3.2) play('Walk_Loop', 0.2, false, Math.max(0.6, sp / 1.6));
        else if (sp < 6.8) play('Jog_Fwd_Loop', 0.2, false, sp / 4.6);
        else play('Sprint_Loop', 0.2, false, sp / 7.6);
      } else if (s.mode === 'air') play(s.vh > 1 ? 'Jump_Start' : 'Jump_Loop', 0.15, s.vh > 1);
      else if (s.mode === 'glide' || s.mode === 'fly') play('NinjaJump_Idle_Loop', 0.3);
      else if (s.mode === 'swim') play(sp > 0.5 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop', 0.3, false, sp > 0.5 ? Math.max(0.7, sp / 2.6) : 1);
      else if (s.mode === 'climb') { const a = play('ClimbUp_1m', 0.2); a.paused = true; a.time = (Math.abs(s.climbPhase) % 1) * a.getClip().duration * 0.45 + 0.1; }
      prevMode = s.mode;
      mixer.update(dt);
      glideW += ((s.mode === 'glide' ? 1 : 0) - glideW) * Math.min(1, dt * 6);
      if (glideW > 0.01) armBones.forEach((b, i) => b.quaternion.slerp(restQ[i], glideW));
      uGlide.value = glideW;
      const wantTilt = s.mode === 'fly' ? (sp > 3 ? 1.25 : 0.3) : s.mode === 'glide' ? 0.45 : 0;
      tilt += (wantTilt - tilt) * Math.min(1, dt * 4);
      uFlow.value += ((s.mode === 'glide' || s.mode === 'fly' ? 1 : 0) - uFlow.value) * Math.min(1, dt * 3);
      // cape: back with speed, out against turns, up when falling, a breath of wind always
      if (dt > 0) {
        let dy = s.yaw - prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const turn = Math.max(-3, Math.min(3, dy / dt)), acc = (sp - prevSpeed) / dt;
        const ground = s.mode === 'ground' || s.mode === 'climb';
        const gust = Math.sin(time * 0.71) * 0.6 + Math.sin(time * 1.93 + 1.3) * 0.4;
        want.set(-turn * 0.06 * Math.min(1, sp / 3) + gust * 0.03,
          (s.mode === 'air' && s.vh < 0 ? Math.min(0.45, -s.vh * 0.05) : 0) + (ground ? Math.min(0.12, sp * 0.012) : 0),
          -Math.min(0.42, sp * 0.05) - Math.max(-0.15, Math.min(0.15, acc * 0.02)) - 0.03 * Math.abs(gust));
        lagV.addScaledVector(want.clone().sub(lag), 40 * dt).multiplyScalar(Math.max(0, 1 - 7 * dt));
        lag.addScaledVector(lagV, dt);
        uLag.value.copy(lag);
        uSway.value += (Math.min(1, sp / 5) - uSway.value) * Math.min(1, dt * 2);
      }
      prevYaw = s.yaw; prevSpeed = sp;
      // place on the ring: up toward the axis, forward along the heading
      const th = s.s / C.R, f = [Math.cos(th) * Math.cos(s.yaw), Math.sin(th) * Math.cos(s.yaw), Math.sin(s.yaw)];
      Y.set(-Math.sin(th), Math.cos(th), 0); Z.set(f[0], f[1], f[2]); X.crossVectors(Y, Z).normalize();
      const cy = Math.cos(tilt), sy = Math.sin(tilt);
      const Y2 = Y.clone().multiplyScalar(cy).addScaledVector(Z, sy), Z2 = Z.clone().multiplyScalar(cy).addScaledVector(Y, -sy);
      const lift = s.mode === 'swim' ? 0.25 : s.mode === 'fly' ? 0.8 * Math.sin(tilt) : 0;
      const p = C.stripToWorld(s.s, s.h + lift, s.z);
      m4.makeBasis(X, Y2, Z2).setPosition(p[0], p[1], p[2]);
      group.matrix.copy(m4); group.matrixWorldNeedsUpdate = true;
      uUp.value.copy(Y);
      const Ls = C.sunDir(); uSun.value.set(Ls[0], Ls[1], Ls[2]);
      uDay.value = C.sunLit([p[0] + Y.x * 1.5, p[1] + Y.y * 1.5, p[2]]);
    },
  };
}
