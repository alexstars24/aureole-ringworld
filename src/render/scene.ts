// Scene for milestone A: terrain (quadtree LOD in strip space, bent onto the cylinder on
// the GPU), water, rim walls, the sky with Erebus, the ring's air, sun and shadows.
import * as THREE from 'three/webgpu';
import {
  Fn, attribute, texture, vec2, vec3, vec4, float, sin, cos, varying, uniform, mix, max, positionWorld,
  normalize, dot, length, abs, select, transformNormalToView, wgslFn, wgsl, pass, screenUV, getViewPosition,
  cameraPosition, positionWorldDirection, reflectVector, normalWorld as normalWorldGeo,
  mx_noise_float, smoothstep, fract, pow, int, instanceIndex, hash, step, positionGeometry,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { R, HW, CIRC, DX, NX, NZ, WALL_H, WALL_T, sunDir } from '../ring/const.ts';
import { regionAt } from '../ring/regions.ts';
import { fbm } from '../ring/noise.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { COMMON, SKY, ATMO } from './skyWgsl.ts';
import { loadGround, L } from './ground.ts';
import { forestMap, createTrees, FX, FZ } from './trees.ts';

const GRID = 32;              // quads per tile edge
const MAX_TILES = 1024;
const ROOT = 3000;            // root tile size: the band is one root tile wide

export interface RingScene {
  renderer: THREE.WebGPURenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  pipeline: THREE.RenderPipeline;
  trees: () => number;
  update(phi: number, time: number): void;
  render(): void;
  tiles: number;
}

export async function createScene(canvas: HTMLCanvasElement, world: WorldData): Promise<RingScene> {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, reversedDepthBuffer: true, trackTimestamp: /[?&](manual|perf)/.test(location.search) });
  await renderer.init();
  renderer.toneMapping = THREE.NeutralToneMapping;   // keeps hue and saturation better than AgX for foliage
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let frameNo = 0;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 20000);

  // ---- uniforms shared by every material ----
  const uSun = uniform(new THREE.Vector3(1, 0, 0));
  const uPhi = uniform(0), uTime = uniform(0), uPx = uniform(0.001), uSunE = uniform(5.0);

  // ---- world textures ----
  const tex = (data: Float32Array | Uint8Array, w: number, h: number, fmt: THREE.PixelFormat, type: THREE.TextureDataType, repeatS = true) => {
    const t = new THREE.DataTexture(data, w, h, fmt, type);
    t.wrapS = repeatS ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  };
  const hTex = tex(world.height, NX, NZ, THREE.RedFormat, THREE.FloatType);
  const wTex = tex(world.water, NX, NZ, THREE.RedFormat, THREE.FloatType);
  const fTex = tex(world.flow, NX, NZ, THREE.RedFormat, THREE.UnsignedByteType);
  // region character, with the same meandering borders the bake used
  const RW = 1024, RH = 32, reg = new Uint8Array(RW * RH * 4);
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const s = (x + 0.5) / RW * CIRC, z = -HW + (y + 0.5) / RH * 2 * HW;
    const r = regionAt(s + 420 * fbm(s, z, 24, 3, 7)), o = (y * RW + x) * 4;
    reg[o] = r.arid * 255; reg[o + 1] = r.cold * 255; reg[o + 2] = r.terrace * 255; reg[o + 3] = r.basins * 255;
  }
  const rTex = tex(reg, RW, RH, THREE.RGBAFormat, THREE.UnsignedByteType);
  const { color: gC, normal: gN, means: gMean } = await loadGround();
  const forest = forestMap(world);
  const forTex = tex(forest, FX, FZ, THREE.RedFormat, THREE.UnsignedByteType);

  // ---- WGSL helpers ----
  const common = wgsl(COMMON);
  const skyFn: any = wgslFn(SKY.slice(SKY.indexOf('fn skyRadiance')), [common, wgsl(SKY.slice(0, SKY.indexOf('fn skyRadiance')))]);
  const atmoFn: any = wgslFn(ATMO, [common]);
  // cheap sky for reflections: deep blue space with the glow around Erebus (no lensing)
  const skyCheapFn: any = wgslFn(`fn skyCheap(dir: vec3f, sun: vec3f, sunE: f32) -> vec3f {
    let mu = max(dot(dir, sun), 0.0);
    return vec3f(0.006, 0.010, 0.022) + vec3f(1.0, 0.75, 0.5) * sunE * (0.02 * pow(mu, 8.0) + 0.6 * pow(mu, 400.0));
  }`);
  const shadowFn: any = wgslFn(`fn sunVis(P: vec3f, L: vec3f) -> f32 { return ringShadow(P, L); }`, [common]);

  // ---- strip helpers in TSL ----
  const stripUV = (s: any, z: any) => vec2(s.div(CIRC), z.add(HW).div(2 * HW));
  const bend = (s: any, h: any, z: any) => { const th = s.div(R), r = float(R).sub(h); return vec3(sin(th).mul(r), cos(th).mul(r).negate(), z); };
  const frame = (s: any) => { const th = s.div(R); return { t: vec3(cos(th), sin(th), 0), up: vec3(sin(th).negate(), cos(th), 0) }; };
  // strip-frame vector (tangent, up, across) to world
  const fr2 = (fr: { t: any; up: any }, v: any) => fr.t.mul(v.x).add(fr.up.mul(v.y)).add(vec3(0, 0, v.z));

  // ---- terrain ----
  const tileData = new Float32Array(MAX_TILES * 4);
  const tileAttr = new THREE.InstancedBufferAttribute(tileData, 4); tileAttr.setUsage(THREE.DynamicDrawUsage);
  const makeTileGeom = () => {
    const V = GRID + 1, gp: number[] = [], idx: number[] = [];
    for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) gp.push(x / GRID, y / GRID, 0);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) { const a = y * V + x; idx.push(a, a + V, a + 1, a + 1, a + V, a + V + 1); }
    const edge = (fn: (i: number) => [number, number], flip: boolean) => {
      const base = gp.length / 3;
      for (let i = 0; i < V; i++) { const [x, y] = fn(i); gp.push(x / GRID, y / GRID, 1); }
      for (let i = 0; i < GRID; i++) {
        const [x0, y0] = fn(i), [x1, y1] = fn(i + 1), a = y0 * V + x0, b = y1 * V + x1;
        if (flip) idx.push(a, b, base + i, b, base + i + 1, base + i); else idx.push(a, base + i, b, b, base + i, base + i + 1);
      }
    };
    edge(i => [i, 0], true); edge(i => [i, GRID], false); edge(i => [0, i], false); edge(i => [GRID, i], true);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(gp.length), 3));
    g.setAttribute('gp', new THREE.Float32BufferAttribute(gp, 3));
    g.setAttribute('tile', tileAttr);
    g.setIndex(idx); g.instanceCount = 0;
    return g;
  };
  const tGeom = makeTileGeom();
  const tile = attribute('tile', 'vec4'), gp = attribute('gp', 'vec3');
  const sV = tile.x.add(gp.x.mul(tile.z)), zV = tile.y.add(gp.y.mul(tile.z));
  const hV = texture(hTex, stripUV(sV, zV)).level(float(0)).r.sub(gp.z.mul(tile.z.mul(0.04).add(3)));
  const vStrip = varying(vec3(sV, hV, zV), 'vStrip');

  const terrainMat = new THREE.MeshStandardNodeMaterial();
  terrainMat.positionNode = bend(sV, hV, zV);
  // shadow lookups must use the bent position too (the default path reads the raw geometry)
  (terrainMat as any).receivedShadowPositionNode = varying(bend(sV, hV, zV), 'vWorldT');
  {
    const s = vStrip.x, h = vStrip.y, z = vStrip.z;
    const e = DX * 1.0;
    const hs0 = texture(hTex, stripUV(s.sub(e), z)).r, hs1 = texture(hTex, stripUV(s.add(e), z)).r;
    const hz0 = texture(hTex, stripUV(s, z.sub(e))).r, hz1 = texture(hTex, stripUV(s, z.add(e))).r;
    const gx = hs1.sub(hs0).div(2 * e), gz = hz1.sub(hz0).div(2 * e);
    const slope = length(vec2(gx, gz));
    const pN = vec2(s, z);
    const dist = length(positionWorld.sub(cameraPosition));
    const rg = texture(rTex, stripUV(s, z));
    const arid = rg.r, cold = rg.g, terr = rg.b;
    const flow = texture(fTex, stripUV(s, z)).r.mul(255 / 12);          // log2 of drainage cells
    const wet = smoothstep(4.0, 11.0, flow);
    const n1 = mx_noise_float(pN.mul(0.013)), n2 = mx_noise_float(pN.mul(0.07)), n3 = mx_noise_float(pN.mul(0.45));
    const vari = n1.mul(0.5).add(n2.mul(0.3)).add(n3.mul(0.2));
    // ---- photographed materials: two scales, the second rotated, hide the repetition ----
    const rot = (q: any) => vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8)));
    // photographs are stored sRGB-encoded; decode to linear here (data textures are not converted)
    const lin = (c: any) => pow(c, vec3(2.2));
    // detail only: each photograph divided by its mean colour; the albedo is set per biome below
    const colOf = (k: number, q: any, scale: number) => lin(texture(gC, q.div(scale)).depth(int(k)).rgb).mul(0.62)
      .add(lin(texture(gC, rot(q).div(scale * 3.3).add(0.37)).depth(int(k)).rgb).mul(0.38))
      .div(vec3(gMean[k][0], gMean[k][1], gMean[k][2]));
    // far away a photograph only repeats; let its detail fade out with distance
    const farFade = smoothstep(450.0, 120.0, dist);
    const detail = (c: any, amount: number) => mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.35).sub(1).mul(farFade.mul(amount)).add(1);
    const nrmOf = (k: number, q: any, scale: number) => texture(gN, q.div(scale)).depth(int(k)).xyz.mul(2).sub(1);
    // terrain shape and the region decide the weights
    const rockW = smoothstep(0.5, 0.9, slope.add(vari.mul(0.18)));
    const snowLine = float(400).sub(cold.mul(150)).add(n1.mul(30));
    const snowW = smoothstep(snowLine, snowLine.add(25), h).mul(smoothstep(1.3, 0.9, slope));
    const shoreW = smoothstep(2.5, 0.6, h.add(n3.mul(0.6))).mul(float(1).sub(smoothstep(0.5, 0.9, slope)));
    const woodW = smoothstep(0.08, 0.5, texture(forTex, stripUV(s, z)).r);   // forest floor where the trees stand
    const dryW = smoothstep(0.45, 0.8, arid.add(vari.mul(0.3)).sub(wet.mul(0.5)));
    const gravelW = max(terr, smoothstep(0.75, 0.95, arid)).mul(smoothstep(0.15, 0.45, slope.add(n2.mul(0.3))));
    // colours, tinted per biome so one photograph serves several landscapes
    // calibrated linear albedos (measured ground values), modulated by the photographs' detail
    const grassAlb = mix(mix(vec3(0.085, 0.115, 0.035), vec3(0.045, 0.090, 0.022), wet.add(n2.mul(0.4)).clamp(0, 1)), vec3(0.24, 0.19, 0.09), arid.mul(0.85).add(n2.mul(0.2)).clamp(0, 1));
    const cGrass = grassAlb.mul(detail(colOf(L.grass, pN, 4.0), 1.3));
    const cForest = vec3(0.055, 0.05, 0.028).mul(detail(colOf(L.forest, pN, 3.0), 1.2));
    const cSand = vec3(0.42, 0.37, 0.27).mul(detail(colOf(L.sand, pN, 3.0), 1.0));
    const cSnow = vec3(0.78, 0.81, 0.86).mul(detail(colOf(L.snow, pN, 5.0), 0.6));
    const cGravel = vec3(0.24, 0.14, 0.09).mul(detail(colOf(L.gravel, pN, 2.5), 1.2));
    const cDry = vec3(0.34, 0.28, 0.20).mul(detail(colOf(L.dry, pN, 4.0), 1.1));
    // rock: triplanar, grey in temperate country, red and banded in the canyons
    const nMacro = normalize(vec3(gx.negate(), 1, gz.negate()));
    const tw = vec3(pow(abs(nMacro.x), 4), pow(abs(nMacro.y), 4), pow(abs(nMacro.z), 4)); const tws = tw.x.add(tw.y).add(tw.z);
    const qSide1 = vec2(z, h), qSide2 = vec2(s, h);
    const rockRaw = colOf(L.rock, qSide1, 8.0).mul(tw.x).add(colOf(L.rock, pN, 8.0).mul(tw.y)).add(colOf(L.rock, qSide2, 8.0).mul(tw.z)).div(tws);
    const band = sin(h.mul(0.9).add(n2.mul(6))).mul(0.12).add(1);
    const rockD = detail(rockRaw, 1.4);
    const cRock = mix(vec3(0.17, 0.165, 0.155), vec3(0.34, 0.17, 0.09).mul(band), max(arid.sub(0.3).mul(1.4), terr).clamp(0, 1)).mul(rockD);
    let alb: any = cGrass;
    alb = mix(alb, cDry, dryW);
    alb = mix(alb, cForest, woodW.mul(0.85));
    alb = mix(alb, cGravel, gravelW.mul(0.8));
    alb = mix(alb, cRock, rockW);
    alb = mix(alb, cSand, shoreW);
    alb = mix(alb, alb.mul(0.55), smoothstep(10.0, 13.0, flow).mul(0.5));     // damp river banks
    alb = mix(alb, cSnow, snowW);
    alb = alb.mul(vari.mul(0.28).add(1));
    terrainMat.colorNode = alb;
    // ---- normals: the material relief laid over the landform ----
    const mix2 = (a: any, b: any, t: any) => mix(a, b, t);
    let nd: any = nrmOf(L.grass, pN, 4.0);
    nd = mix2(nd, nrmOf(L.dry, pN, 4.0), dryW);
    nd = mix2(nd, nrmOf(L.forest, pN, 3.0), woodW.mul(0.85));
    nd = mix2(nd, nrmOf(L.gravel, pN, 2.5), gravelW.mul(0.8));
    const ndRock = nrmOf(L.rock, qSide1, 8.0).mul(tw.x).add(nrmOf(L.rock, pN, 8.0).mul(tw.y)).add(nrmOf(L.rock, qSide2, 8.0).mul(tw.z)).div(tws);
    nd = mix2(nd, ndRock, rockW);
    nd = mix2(nd, nrmOf(L.sand, pN, 3.0), shoreW);
    nd = mix2(nd, nrmOf(L.snow, pN, 5.0), snowW);
    const kd = smoothstep(700.0, 40.0, dist).mul(1.1);
    const mid = vec2(mx_noise_float(pN.mul(0.12)), mx_noise_float(pN.mul(0.12).add(17.3))).mul(0.12);   // relief between 4 m and the photos
    const nS = normalize(vec3(gx.negate().add(nd.x.div(nd.z.max(0.2)).mul(kd)).add(mid.x), 1, gz.negate().add(nd.y.div(nd.z.max(0.2)).mul(kd)).add(mid.y)));
    const fr = frame(s);
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    terrainMat.normalNode = transformNormalToView(nW);
    terrainMat.roughnessNode = mix(float(0.92), float(0.5), snowW).mul(mix(float(1), float(0.75), smoothstep(10.0, 13.0, flow)));
    terrainMat.metalnessNode = float(0);
    // ambient: sky above (blue by day, the lit arch at night) and ground bounce; the analytic
    // ring shadow says whether this point sees the day
    const P = bend(s, h.add(2), z);
    const day = shadowFn({ P, L: uSun });
    const upness = dot(nW, fr.up).mul(0.5).add(0.5);
    const skyAmb = vec3(0.32, 0.45, 0.75).mul(uSunE).mul(day.mul(0.08)).add(vec3(0.42, 0.45, 0.5).mul(uSunE).mul(0.03));
    const bounce = vec3(0.25, 0.22, 0.15).mul(uSunE).mul(day.mul(0.025).add(0.004));
    terrainMat.emissiveNode = alb.mul(skyAmb.mul(upness).add(bounce.mul(float(1).sub(upness))));
  }
  const terrain = new THREE.Mesh(tGeom, terrainMat);
  terrain.frustumCulled = false; terrain.castShadow = true; terrain.receiveShadow = true;
  scene.add(terrain);

  // ---- grass: instanced blades on a grid that follows the camera ----
  const GN = 360, GSP = 0.3;                        // 360 x 360 tufts, 0.3 m apart: about 54 m across
  const uGrassCell = uniform(new THREE.Vector2()), uGrassFade = uniform(1);
  let grassMesh: THREE.Mesh;
  {
    // one tuft: six tapered blades fanned outward, each 3 segments; metres for a tuft 1 m tall
    const bp: number[] = [], bi: number[] = [];
    const SEG = 2, BL = 6;
    for (let b = 0; b < BL; b++) {
      const base = bp.length / 3, ang = b / BL * Math.PI * 2 + (b % 2) * 0.4, ca = Math.cos(ang), sa = Math.sin(ang);
      const ox = ca * 0.06, oz = sa * 0.06, lean = 0.12 + 0.07 * (b % 3), w0 = 0.04 + 0.015 * (b % 2), hb = 0.6 + 0.4 * ((b * 7) % 6) / 5;
      for (let k = 0; k <= SEG; k++) {
        const y = k / SEG, w = w0 * (1 - y * 0.85), l = lean * y * y;
        // blade plane faces sideways to its lean direction
        bp.push(ox + ca * l - sa * w / 2, y * hb, oz + sa * l + ca * w / 2, ox + ca * l + sa * w / 2, y * hb, oz + sa * l - ca * w / 2);
      }
      bp.push(ox + ca * lean * 1.1, hb * 1.04, oz + sa * lean * 1.1);
      for (let k = 0; k < SEG; k++) { const a2 = base + k * 2; bi.push(a2, a2 + 1, a2 + 2, a2 + 1, a2 + 3, a2 + 2); }
      bi.push(base + SEG * 2, base + SEG * 2 + 1, base + SEG * 2 + 2);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    g.setIndex(bi); g.instanceCount = GN * GN;
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
    const i = float(instanceIndex);
    const ix = i.mod(GN), iz = i.div(GN).floor();
    const cell = vec2(ix, iz).sub(GN / 2).add(uGrassCell);              // absolute grid cell
    const r1 = hash(cell.x.mul(127.1).add(cell.y.mul(311.7))), r2 = hash(cell.x.mul(269.5).add(cell.y.mul(183.3)));
    const r3 = hash(cell.x.mul(419.2).add(cell.y.mul(371.9)));
    const gs = cell.add(vec2(r1, r2)).mul(GSP), gS = gs.x, gZ = gs.y;
    const hG = texture(hTex, stripUV(gS, gZ)).level(float(0)).r;
    const wG = texture(wTex, stripUV(gS, gZ)).level(float(0)).r;
    const e2 = DX;
    const gxG = texture(hTex, stripUV(gS.add(e2), gZ)).level(float(0)).r.sub(texture(hTex, stripUV(gS.sub(e2), gZ)).level(float(0)).r).div(2 * e2);
    const gzG = texture(hTex, stripUV(gS, gZ.add(e2))).level(float(0)).r.sub(texture(hTex, stripUV(gS, gZ.sub(e2))).level(float(0)).r).div(2 * e2);
    const slopeG = length(vec2(gxG, gzG));
    const rgG = texture(rTex, stripUV(gS, gZ)).level(float(0));
    const flowG = texture(fTex, stripUV(gS, gZ)).level(float(0)).r.mul(255 / 12);
    const nG = mx_noise_float(gs.mul(0.05)), nG2 = mx_noise_float(gs.mul(0.4));
    // the same rules as the ground materials: no grass on rock, sand, snow, water or bare dry ground
    const snowLineG = float(400).sub(rgG.g.mul(150));
    let dens: any = float(1)
      .mul(smoothstep(0.75, 0.45, slopeG)).mul(smoothstep(1.2, 3.0, hG)).mul(smoothstep(snowLineG, snowLineG.sub(30), hG))
      .mul(smoothstep(0.85, 0.55, rgG.r.add(nG.mul(0.3)))).mul(step(wG, hG.sub(0.2)))
      .mul(smoothstep(-0.75, -0.1, nG.add(nG2.mul(0.35))))
      .mul(float(1).sub(texture(forTex, stripUV(gS, gZ)).level(float(0)).r.mul(0.75)));
    const wetG = smoothstep(4.0, 11.0, flowG);
    const dCam = length(cell.sub(uGrassCell).mul(GSP));
    dens = dens.mul(smoothstep(GN * GSP * 0.5, GN * GSP * 0.36, dCam)).mul(uGrassFade);
    const height = dens.mul(float(0.3).add(r3.mul(0.3)).add(wetG.mul(0.35))).mul(float(0.75).add(nG2.mul(0.45)));
    const width = dens.mul(float(0.9).add(r1.mul(0.5)));
    // blade frame in strip space: facing a random direction, bent by a gentle gust field
    const ang = r2.mul(6.2832);
    const ca = cos(ang), sa = sin(ang);
    const pl = positionGeometry;
    const gust = sin(uTime.mul(1.7).add(gS.mul(0.21)).add(gZ.mul(0.13))).mul(0.5).add(sin(uTime.mul(3.1).add(gS.mul(0.9))).mul(0.2)).add(0.35);
    const bend2 = pl.y.mul(pl.y).mul(gust.mul(0.3).add(0.05)).mul(height);
    const lx = pl.x.mul(width), lz = pl.z.mul(width), ly = pl.y.mul(height);
    // the tuft turned to a random heading, all of it pushed down-wind (along +s) by the gusts
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(bend2), dZ = sa.mul(lx).add(ca.mul(lz)).add(bend2.mul(0.3));
    const sP = gS.add(dS), zP = gZ.add(dZ), hP = hG.add(ly).sub(0.03);
    m.positionNode = bend(sP, hP, zP);
    (m as any).receivedShadowPositionNode = varying(bend(sP, hP, zP), 'vWorldG');
    // lit as if facing up (a blade field reads as a soft surface), darker at the root
    const frG = frame(gS);
    const nUp = normalize(fr2(frG, vec3(gxG.negate().mul(0.5).add(ca.mul(0.25)), 1, gzG.negate().mul(0.5).add(sa.mul(0.25)))));
    m.normalNode = transformNormalToView(varying(nUp, 'vNG'));
    const tipG = varying(pl.y.div(1.05), 'vTip');
    const baseCol = mix(mix(vec3(0.07, 0.11, 0.03), vec3(0.035, 0.085, 0.02), wetG), vec3(0.22, 0.18, 0.08), rgG.r.mul(0.8));
    const colG = mix(baseCol.mul(0.45), baseCol.mul(vec3(1.25, 1.2, 1.0)).add(vec3(0.02, 0.02, 0.0)), tipG).mul(float(0.85).add(r3.mul(0.3)));
    m.colorNode = varying(colG, 'vColG');
    m.roughnessNode = float(0.75); m.metalnessNode = float(0);
    const dayG = shadowFn({ P: bend(gS, hG.add(1), gZ), L: uSun });
    m.emissiveNode = varying(colG.mul(vec3(0.32, 0.45, 0.75).mul(uSunE).mul(dayG.mul(0.08).add(0.025))), 'vAmbG');
    grassMesh = new THREE.Mesh(g, m);
    grassMesh.frustumCulled = false; grassMesh.receiveShadow = true;
    scene.add(grassMesh);
  }

  // ---- water: same tiles, displaced to the water surface ----
  const wGeom = makeTileGeom();
  wGeom.setAttribute('tile', tileAttr);
  const waterMat = new THREE.MeshStandardNodeMaterial();
  {
    const wV = texture(wTex, stripUV(sV, zV)).level(float(0)).r;
    const vW = varying(vec3(sV, wV, zV), 'vWater');
    waterMat.positionNode = bend(sV, wV, zV);
    (waterMat as any).receivedShadowPositionNode = varying(bend(sV, wV, zV), 'vWorldW');
    const s = vW.x, z = vW.z, pN = vec2(s, z);
    const t = uTime;
    // two moving wave octaves for the normal
    const wn = vec2(
      mx_noise_float(pN.mul(0.09).add(vec2(t.mul(0.05), t.mul(0.03)))).mul(0.10).add(mx_noise_float(pN.mul(0.5).add(vec2(t.mul(-0.21), t.mul(0.17)))).mul(0.05)),
      mx_noise_float(pN.mul(0.09).add(vec2(13.0, 7.0)).add(vec2(t.mul(-0.04), t.mul(0.05)))).mul(0.10).add(mx_noise_float(pN.mul(0.5).add(vec2(4.0, 9.0)).add(vec2(t.mul(0.19), t.mul(0.2)))).mul(0.05)));
    const nS = normalize(vec3(wn.x, 1, wn.y));
    const fr = frame(s);
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    waterMat.normalNode = transformNormalToView(nW);
    const depth = vW.y.sub(texture(hTex, stripUV(s, z)).r).max(0);
    const body = mix(vec3(0.03, 0.09, 0.08), vec3(0.004, 0.018, 0.03), smoothstep(0.5, 20.0, depth));
    waterMat.colorNode = body;
    waterMat.roughnessNode = float(0.06); waterMat.metalnessNode = float(0);
    // reflection of the sky (and the arch, through its air) with Fresnel
    const vdir = normalize(positionWorld.sub(cameraPosition));
    const cosv = max(dot(nW, vdir.negate()), 0.02);
    const fres = float(0.02).add(pow(float(1).sub(cosv), 5).mul(0.98));
    const day = shadowFn({ P: bend(s, vW.y.add(1), z), L: uSun });
    const skyRefl = skyCheapFn({ dir: reflectVector, sun: uSun, sunE: uSunE }).add(vec3(0.25, 0.4, 0.75).mul(uSunE).mul(day.mul(0.05).add(0.006)));
    waterMat.emissiveNode = skyRefl.mul(fres).add(body.mul(vec3(0.3, 0.45, 0.7)).mul(uSunE).mul(day.mul(0.08).add(0.01)));
    // shallow water fades into the sand
    waterMat.transparent = true;
    waterMat.opacityNode = smoothstep(0.0, 1.2, depth).mul(0.85).add(0.15);
  }
  const water = new THREE.Mesh(wGeom, waterMat);
  water.frustumCulled = false; water.receiveShadow = true;
  scene.add(water);

  // ---- rim walls (glass in a structural frame) and hull, bent on the CPU (static) ----
  const sweep = (faces: [number, number, number, number, number, number][], SEG = 2400) => {
    const pos: number[] = [], nrm: number[] = [], uvs: number[] = [], idx: number[] = [];
    for (const [z0, h0, z1, h1, nu, nz] of faces) {
      const base = pos.length / 3;
      for (let j = 0; j <= SEG; j++) {
        const s = j / SEG * CIRC, th = s / R, c = Math.cos(th), sn = Math.sin(th);
        for (const [z, h] of [[z0, h0], [z1, h1]]) {
          const r = R - h; pos.push(r * sn, -r * c, z);
          nrm.push(-sn * nu, c * nu, nz);
          uvs.push(s, Math.abs(h1 - h0) > 1 ? h : z);
        }
      }
      for (let j = 0; j < SEG; j++) { const a = base + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('wuv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    return g;
  };
  const w = attribute('wuv', 'vec2');
  const camDist = length(positionWorld.sub(cameraPosition));
  // each pattern fades out before it gets finer than a few pixels, or it shimmers into moire
  const fade = (period: number) => smoothstep(float(period * 60), float(period * 12), camDist);
  const line = (x: any, period: number, width: number) => smoothstep(float(width), float(width * 0.6), abs(fract(x.div(period)).sub(0.5)).mul(period).sub(period / 2).abs());
  {
    // the panes: 1 km of glass from the ground to the cap, mullions every 240 m, transoms every 120 m
    const g = sweep([[HW, -60, HW, WALL_H - 40, 0, -1], [-HW, -60, -HW, WALL_H - 40, 0, 1]]);
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false });
    const frame = max(line(w.x, 240, 6).mul(fade(240)), line(w.y, 120, 3).mul(fade(120))).max(line(w.x, 60, 1.2).mul(fade(60)).mul(0.6));
    const nW = normalize(normalWorldGeo);
    const vdir = normalize(positionWorld.sub(cameraPosition));
    const cosv = abs(dot(nW, vdir));
    const fres = float(0.04).add(pow(float(1).sub(cosv), 5).mul(0.96));
    m.colorNode = mix(vec3(0.02, 0.03, 0.035), vec3(0.12, 0.12, 0.13), frame);
    m.roughnessNode = mix(float(0.05), float(0.5), frame); m.metalnessNode = mix(float(0.0), float(0.6), frame);
    m.opacityNode = mix(fres.mul(0.7).add(0.05), float(1), frame);
    const refl = skyCheapFn({ dir: reflectVector, sun: uSun, sunE: uSunE });
    m.emissiveNode = refl.mul(fres).mul(float(1).sub(frame)).add(vec3(0.3, 0.32, 0.36).mul(uSunE).mul(0.012).mul(frame));
    const glass = new THREE.Mesh(g, m);
    glass.frustumCulled = false; glass.renderOrder = 2;
    scene.add(glass);
  }
  {
    // the opaque structure: the cap truss along the top, the footing, and the hull underneath
    const B = -60, CAP = 40, faces: [number, number, number, number, number, number][] = [];
    for (const sg of [1, -1]) {
      faces.push([sg * HW, WALL_H - CAP, sg * HW, WALL_H, 0, -sg]);
      faces.push([sg * HW, WALL_H, sg * (HW + WALL_T), WALL_H, 1, 0]);
      faces.push([sg * (HW + WALL_T), WALL_H, sg * (HW + WALL_T), WALL_H - CAP, 0, sg]);
      faces.push([sg * HW, WALL_H - CAP, sg * (HW + WALL_T), WALL_H - CAP, -1, 0]);
      faces.push([sg * (HW + WALL_T), 0, sg * (HW + WALL_T), B, 0, sg]);
    }
    faces.push([-(HW + WALL_T), B, HW + WALL_T, B, -1, 0]);
    const g = sweep(faces);
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
    const panel = line(w.x, 30, 0.6).mul(fade(30)).mul(0.3).add(line(w.x, 240, 2).mul(fade(240)).mul(0.5));
    const tone = mx_noise_float(vec2(w.x.mul(0.033).floor(), w.y.mul(0.05).floor()).mul(1.37)).mul(0.07).mul(fade(30)).add(1);
    m.colorNode = vec3(0.16, 0.16, 0.17).mul(tone).mul(float(1).sub(panel));
    m.roughnessNode = float(0.55); m.metalnessNode = float(0.5);
    const nW = normalize(normalWorldGeo), th = w.x.div(R), up = vec3(sin(th).negate(), cos(th), 0);
    m.emissiveNode = m.colorNode.mul(vec3(0.3, 0.33, 0.4).mul(uSunE).mul(dot(nW, up).mul(0.5).add(0.5).mul(0.04).add(0.01)))
      // a line of lamps along the inner edge of the cap
      .add(vec3(1.0, 0.62, 0.32).mul(line(w.x, 40, 1.5).mul(fade(40))).mul(smoothstep(float(WALL_H - CAP + 6), float(WALL_H - CAP + 2), w.y)).mul(3));
    const cap = new THREE.Mesh(g, m);
    cap.castShadow = true; cap.receiveShadow = true; cap.frustumCulled = false;
    scene.add(cap);
  }

  // ---- trees ----
  const trees = createTrees(scene, world, forest, { bend, frame, shadowFn, uSun, uSunE, uTime });

  // ---- sun with a shadow map covering the whole ring ----
  const sun = new THREE.DirectionalLight(0xfff1dd, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera as THREE.OrthographicCamera;
  sc.left = -R - 300; sc.right = R + 300; sc.top = R + 300; sc.bottom = -R - 300; sc.near = 10; sc.far = 4 * R + 2000;
  sc.updateProjectionMatrix();   // without this the shadow camera keeps its 10 m default box and shadows everything
  sun.shadow.bias = -0.0002; sun.shadow.normalBias = 2;
  sun.shadow.autoUpdate = false;
  scene.add(sun); scene.add(sun.target);

  // ---- sky ----
  scene.backgroundNode = skyFn({ dir: positionWorldDirection, phi: uPhi, time: uTime, px: uPx });

  // ---- post: the ring's air over everything, bloom, tone map ----
  const pipeline = new THREE.RenderPipeline(renderer);
  const sp = pass(scene, camera);
  const col = sp.getTextureNode('output'), dep = sp.getTextureNode('depth');
  // the scene camera's matrices, explicitly: inside a post pass the built-in camera nodes
  // refer to the pass's own full-screen camera
  const uInvProj = uniform(new THREE.Matrix4()), uCamWorld = uniform(new THREE.Matrix4()), uCamPos = uniform(new THREE.Vector3());
  const composite = Fn(() => {
    const d = dep.sample(screenUV).r;
    const vpos = getViewPosition(screenUV, d, uInvProj);
    const vdir = normalize(getViewPosition(screenUV, float(0.5), uInvProj));
    const rd = normalize(uCamWorld.mul(vec4(vdir, 0)).xyz);
    const tmax = select(d.lessThanEqual(0.0), float(1e7), length(vpos));
    const jit = fract(sin(dot(screenUV, vec2(12.9898, 78.233))).mul(43758.5453).add(uTime.mul(0.61)));
    const a = atmoFn({ ro: uCamPos, rd, tmax, sun: uSun, sunE: uSunE, jit });
    return vec4(col.rgb.mul(a.w).add(a.xyz), 1);
  })();
  const bl = bloom(composite, 0.12, 0.35, 3.0);
  pipeline.outputNode = composite.add(bl);

  // ---- level of detail: quadtree over the strip, distances measured on the bent ring ----
  const camW = new THREE.Vector3();
  const sel: number[][] = [];
  const selectTiles = () => {
    camera.getWorldPosition(camW);
    sel.length = 0;
    const visit = (s0: number, z0: number, size: number) => {
      const sc = s0 + size / 2, zc = z0 + size / 2, th = sc / R;
      const hc = 60;
      const cx = (R - hc) * Math.sin(th), cy = -(R - hc) * Math.cos(th);
      // distance to the tile, less its radius (its chord sags by size^2 / 8R on the ring)
      const d = Math.max(0, Math.hypot(camW.x - cx, camW.y - cy, camW.z - zc) - size * 0.72 - size * size / (8 * R));
      if (size > 50 && d < size * 2.4) {
        const h = size / 2;
        visit(s0, z0, h); visit(s0 + h, z0, h); visit(s0, z0 + h, h); visit(s0 + h, z0 + h, h);
      } else sel.push([s0, z0, size, d]);
    };
    for (let k = 0; k < CIRC / ROOT; k++) visit(k * ROOT, -HW, ROOT);
    sel.sort((a, b) => a[3] - b[3]);
    const n = Math.min(sel.length, MAX_TILES);
    for (let i = 0; i < n; i++) { tileData[i * 4] = sel[i][0]; tileData[i * 4 + 1] = sel[i][1]; tileData[i * 4 + 2] = sel[i][2]; tileData[i * 4 + 3] = 0; }
    tileAttr.needsUpdate = true; tileAttr.clearUpdateRanges(); tileAttr.addUpdateRange(0, n * 4);
    tGeom.instanceCount = n; wGeom.instanceCount = n;
    return n;
  };

  const rs: RingScene = {
    renderer, scene, camera, pipeline, tiles: 0, trees: () => trees.count(),
    update(phi, time) {
      const L = sunDir(phi);
      uSun.value.set(L[0], L[1], L[2]); uPhi.value = phi; uTime.value = time;
      uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, renderer.domElement.height);
      sun.position.set(L[0] * 2 * R, L[1] * 2 * R, L[2] * 2 * R); sun.target.position.set(0, 0, 0);
      sun.intensity = 1.0 * uSunE.value / 5 * 3.2;
      rs.tiles = selectTiles();
      sun.shadow.needsUpdate = frameNo++ % 8 === 0;   // the sun moves slowly: refresh the shadow map every 8 frames
      { const th = Math.atan2(camW.x, -camW.y), sCam = ((th * R) % CIRC + CIRC) % CIRC; uGrassCell.value.set(Math.round(sCam / GSP), Math.round(camW.z / GSP)); trees.update(sCam, camW.z); const agl = (R - Math.hypot(camW.x, camW.y)) - sampleField(world.height, sCam, camW.z); uGrassFade.value = 1 - THREE.MathUtils.smoothstep(agl, 60, 160); grassMesh.visible = uGrassFade.value > 0.001; }
      uInvProj.value.copy(camera.projectionMatrixInverse); uCamWorld.value.copy(camera.matrixWorld); uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    },
    render() { if ((rs as any).noPost) renderer.render(scene, camera); else pipeline.render(); },
  };
  return rs;
}

