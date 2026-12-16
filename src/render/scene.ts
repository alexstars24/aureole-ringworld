import { vaultLight } from './vault-light.ts';
import { packStock } from './pack-animal.ts';
import { shutters } from './shutters.ts';
import { woodland } from './woodland.ts';
import { longFields } from '../ring/fields.ts';
import { cinder, glade, quarry } from '../ring/habitats.ts';
import { swell } from '../ring/wind.ts';
import { blown } from './wind.ts';
import { openRock, blueIce, mineral, vault, keels, garden } from '../ring/formations.ts';
import { windBed, sandSea, sandstone } from '../ring/dunes.ts';
import { rainShadow, waterMeadow } from '../ring/rain-shadow.ts';
// Scene for milestone A: terrain (quadtree LOD in strip space, bent onto the cylinder on
// the GPU), water, rim walls, the sky with Erebus, the ring's air, sun and shadows.
import * as THREE from 'three/webgpu';
import {
  Fn, Loop, attribute, texture, vec2, vec3, vec4, float, sin, cos, varying, uniform, mix, max, positionWorld,
  normalize, dot, length, abs, select, min, exp, transformNormalToView, wgslFn, wgsl, pass, screenUV, getViewPosition,
  cameraPosition, positionView, positionWorldDirection, reflectVector, normalWorld as normalWorldGeo,
  mx_noise_float, smoothstep, fract, pow, int, instanceIndex, instancedArray, renderOutput, hash, step, positionGeometry, If, dFdx, dFdy, uniformArray, mx_atan2, cross,
} from 'three/tsl';
import { ambient, lampLight, LAMPS } from './light.ts';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { R, HW, CIRC, DX, NX, NZ, WALL_H, WALL_T, stripToWorld, sunDir } from '../ring/const.ts';

/** CPU mirror of ringShadow: does world point P see the light along L? */
function sunLit(P: number[], L: number[]) {
  const a = L[0] * L[0] + L[1] * L[1], b = P[0] * L[0] + P[1] * L[1], c = P[0] * P[0] + P[1] * P[1] - R * R, disc = b * b - a * c;
  if (a < 1e-9 || disc <= 0) return 1;
  const t1 = (-b + Math.sqrt(disc)) / a; if (t1 <= -1) return 1;
  const pw = Math.max(t1, 0) * 0.012 + 2, x = Math.abs(P[2] + t1 * L[2]) - (HW + WALL_T), u = Math.min(1, Math.max(0, (x + pw) / (2 * pw)));
  return u * u * (3 - 2 * u);
}
import { regionAt } from '../ring/regions.ts';
import { fbm, hash as ihash } from '../ring/noise.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { COMMON, SKY, ATMO } from './skyWgsl.ts';
import { patchBounds } from '../ring/tile-bounds.ts';
import { shoreField } from '../ring/shore.ts';
import { createFalls, pressureLine } from './falls.ts';
import { kingdom } from './kingdom.ts';
import { millWorks } from './works.ts';
import { Masonry } from '../ring/masonry.ts';
import { loadSurfaces } from './surfaces.ts';
import { loadGround, L } from './ground.ts';
import { forestMap, forestSampler, FX, FZ } from '../ring/forest.ts';
import { createTrees, standTint } from './trees.ts';
import { createRocks } from './rocks.ts';
import { layoutVillages, villageAllows, villageMaskAt, MASK } from '../ring/villages.ts';
import { createVillages } from './villages.ts';
import { createResidents } from './residents.ts';

import { reserved, towpath } from '../ring/trails.ts';

import { createBellcaps } from './flora.ts';
import { createBoats } from './boats.ts';
import { createFauna } from './fauna.ts';
import { REGION_LEN } from '../ring/regions.ts';
import { createSunShadows, softContacts, CAP_DEPTH, NEAR_CASTER, MID_CASTER, SUN_LAND, SUN_NEAR } from './shadows.ts';

const GRID = 24;              // quads per tile edge
const MAX_TILES = 1024;
const ROOT = 2 * HW;            // root tile size: the band is one root tile wide
const MIN_TILE = 40;
export const nearSpacing = ROOT / 2**Math.ceil(Math.log2(ROOT/MIN_TILE)) / GRID;

export interface RingScene {
  renderer: THREE.WebGPURenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  pipeline: THREE.RenderPipeline;
  trees: () => number;
  canopyAt: (s:number,z:number) => number;
  shadows: ReturnType<typeof createSunShadows>;

  surfaces: Awaited<ReturnType<typeof loadSurfaces>>;
  looms: ReturnType<typeof createVillages>['looms'];
  lamps: ReturnType<typeof createVillages>['lampsByRoom'];
  wells: ReturnType<typeof createVillages>['wells'];
  residents: ReturnType<typeof createResidents>;
  /** bellcap fungi: [s, z, height, tint, rnd] */
  bellcaps: number[][];
  tapCap(s:number,z:number):void;
  bankAt(s:number,z:number):number;
  fauna: ReturnType<typeof createFauna>;
  boats: ReturnType<typeof createBoats>;
  /** the sun's strength, shared by every material's fill light */
  uSunE: any;
  villages: import('../ring/villages.ts').Village[];
  /** the places between the towns, what of them is solid, and the embers (hide one when collected) */
  places: import('../ring/places.ts').Place[];
  masonry: Masonry;
  chime:ReturnType<typeof createVillages>['chime'];
  /** ground height including the fine relief the shader adds near the camera */
  windows: ReturnType<typeof shutters>['windows'];
  wood:ReturnType<typeof woodland>;
  traces: ReturnType<typeof surfaceTraces>;
  mounts: ReturnType<typeof packStock>;
  boulders:ReturnType<typeof createRocks>['blocks'];
  trunks:ReturnType<typeof createTrees>["trunks"];
  groundAt(s: number, z: number): number;
  debugShadow(name: 'far' | 'mid' | 'near' | null): void;
  update(phi: number, time: number): void;
  render(): void;
  tiles: number;
}

// Physical marks live on the receiving surface, not on floating planes.
// Bound both histories regardless of how many times a trail is revisited.
function surfaceTraces(){
  const buffer=(n:number)=>Array.from({length:n},()=>new THREE.Vector4(0,0,0,-1000));
  const prints=buffer(24),rings=buffer(6);
  let foot=0,wave=0,last=-10;
  return {prints,rings,
    tread(s:number,z:number,yaw:number,side:number,time:number){
      prints[foot++%prints.length].set(s-.114*side*Math.sin(yaw),z+.114*side*Math.cos(yaw),Math.atan2(Math.sin(yaw),Math.cos(yaw))+.064*side,time);
    },
    cleft(s:number,z:number,yaw:number,time:number){
      // The direction is modulo 2π. One extra turn outside the range
      // [-π,π] distinguishes a cloven print without another uniform.
      prints[foot++%prints.length].set(s,z,Math.atan2(Math.sin(yaw),Math.cos(yaw))+4*Math.PI,time);
    },
    splash(s:number,z:number,time:number,force:number){
      if(time-last<.32 && force<1)return;
      rings[wave++%rings.length].set(s,z,force,time);
      last=time;
    }};
}

export async function createScene(canvas: HTMLCanvasElement, world: WorldData): Promise<RingScene> {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, reversedDepthBuffer: true, trackTimestamp: /[?&](manual|perf)/.test(location.search) });
  await renderer.init();
  renderer.toneMapping = THREE.NeutralToneMapping;   // keeps hue and saturation better than AgX for foliage
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  // Reversed depth permits a close near plane without losing distant relief.
  // At 30 cm it sliced the lake open when looking along the waterline.
  const camera = new THREE.PerspectiveCamera(62, 1, .04, 20000);

  // ---- uniforms shared by every material ----
  const uSun = uniform(new THREE.Vector3(1, 0, 0));
  const uPhi = uniform(0), uTime = uniform(0), uPx = uniform(0.001), uSunE = uniform(5.0);
  const uCamS = uniform(new THREE.Vector2());   // camera position on the strip (s, z)

  // ---- world textures ----
  const tex = (data: Float32Array | Uint8Array, w: number, h: number, fmt: THREE.PixelFormat, type: THREE.TextureDataType, repeatS = true) => {
    const t = new THREE.DataTexture(data, w, h, fmt, type);
    t.wrapS = repeatS ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  };
  const hTex = tex(world.height, NX, NZ, THREE.RedFormat, THREE.FloatType);
  const wTex = tex(world.water, NX, NZ, THREE.RedFormat, THREE.FloatType);

  // the shore: distance to the waterline and the level of the nearest water (src/ring/shore.ts)
  const shore = shoreField(world.height, world.water, NX, NZ, DX), shoreData = new Float32Array(NX * NZ * 2);
  for (let i = 0; i < NX * NZ; i++) { shoreData[i * 2] = shore.dist[i]; shoreData[i * 2 + 1] = shore.level[i]; }
  const sTex = tex(shoreData, NX, NZ, THREE.RGFormat, THREE.FloatType);
  // region character, with the same meandering borders the bake used
  const RW = 1024, RH = 128, reg = new Uint8Array(RW * RH * 4);
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const s = (x + 0.5) / RW * CIRC, z = -HW + (y + 0.5) / RH * 2 * HW;
    const r = regionAt(s + 420 * fbm(s, z, 24, 3, 7)), o = (y * RW + x) * 4;
    const dry=rainShadow(s,z);
    reg[o] = (r.arid+(1-r.arid)*dry)*255; reg[o + 1] = r.cold*(1-dry)*255; reg[o + 2] = Math.max(r.terrace,dry)*255; reg[o + 3] = Math.max(r.basins,waterMeadow(s,z))*(1-dry)*(1-mineral(s,z))*255;
  }
  const rTex = tex(reg, RW, RH, THREE.RGBAFormat, THREE.UnsignedByteType);
  const [{color:gC,normal:gN,means:gMean},surfaces]=await Promise.all([loadGround(),loadSurfaces()]);
  const forest = forestMap(world), fSampler = forestSampler(forest);
  // Reuse the coarse canopy grid. The close grass pass samples it
  // directly; carry substrate to the land in a vertex varying.
  const coverData=new Uint8Array(FX*FZ*4);
  for(let i=0;i<forest.length;i++){
    const s=(i%FX+.5)*CIRC/FX,z=(Math.floor(i/FX)+.5)*2*HW/FZ-HW;
    coverData[4*i]=forest[i];
    // These mutually distant mineral beds all displace grass. Share
    // a channel and separate them by longitude, not another texture.
    const limestone=Math.abs(s-vault.s)<265?openRock(s,z):0;
    const sinter=Math.abs(s-15826)<260?mineral(s,z):0;
    coverData[4*i+1]=Math.round(255*Math.max(cinder(s,z),limestone,sinter,blueIce(s,z)));
    // In the dry reaches these two channels are free. Carry the actual
    // grain of the baked crests and exposures rather than drawing a
    // second unrelated desert on top of them.
    const field=sandSea(s,z);
    const ridge=field?field*Math.min(1,windBed(s,z)/12):0;
    const rock=field?field*Math.min(1,sandstone(s,z)/6):0;
    coverData[4*i+2]=Math.round(255*Math.max(glade(s,z),ridge));
    coverData[4*i+3]=Math.round(255*Math.max(quarry(s,z),rock));
  }
  const forTex = tex(coverData, FX, FZ, THREE.RGBAFormat, THREE.UnsignedByteType);
  // slope (dh/ds, dh/dz) per texel, as half floats
  const gradData = new Uint16Array(NX * NZ * 2);
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x, H = world.height;
    const gxv = (H[y * NX + (x + 1) % NX] - H[y * NX + (x + NX - 1) % NX]) / (2 * DX);
    const gzv = (H[Math.min(NZ - 1, y + 1) * NX + x] - H[Math.max(0, y - 1) * NX + x]) / ((Math.min(NZ - 1, y + 1) - Math.max(0, y - 1)) * DX);
    gradData[i * 2] = THREE.DataUtils.toHalfFloat(gxv); gradData[i * 2 + 1] = THREE.DataUtils.toHalfFloat(gzv);
  }
  const gradTex = tex(gradData as any, NX, NZ, THREE.RGFormat, THREE.HalfFloatType);
  // drainage, forest density and the lie of the land in one texture: B the height over the mean
  // within 16 m (hollow or knoll), A over the mean within 120 m (valley floor or ridge)
  const boxMean = (src: Float32Array, r: number) => {   // separable box mean, wrapping along the ring
    const tmp = new Float32Array(NX * NZ), out = new Float32Array(NX * NZ);
    for (let y = 0; y < NZ; y++) { const o = y * NX; let acc = 0; for (let k = -r; k <= r; k++) acc += src[o + ((k + NX) % NX)]; for (let x = 0; x < NX; x++) { tmp[o + x] = acc / (2 * r + 1); acc += src[o + (x + r + 1) % NX] - src[o + (x - r + NX) % NX]; } }
    for (let x = 0; x < NX; x++) { let acc = 0, n = 0; for (let k = 0; k <= r && k < NZ; k++) { acc += tmp[k * NX + x]; n++; } for (let y = 0; y < NZ; y++) { out[y * NX + x] = acc / n; const a = y + r + 1, b = y - r; if (a < NZ) { acc += tmp[a * NX + x]; n++; } if (b >= 0) { acc -= tmp[b * NX + x]; n--; } } }
    return out;
  };
  const meanS = boxMean(world.height, 4), meanL = boxMean(world.height, 30);
  const packData = new Uint8Array(NX * NZ * 4);
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x;
    packData[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(128 + (world.height[i] - meanS[i]) * 8)));
    packData[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(128 + (world.height[i] - meanL[i]) * 2)));
    packData[i * 4] = world.flow[i];
    packData[i * 4 + 1] = Math.round(255 * fSampler((x + 0.5) * DX, (y + 0.5) * DX - HW));
  }
  const packTex = tex(packData, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType);
  // tileable noise, four independent channels
  const NS = 256, noiseData = new Uint8Array(NS * NS * 4);
  const vnoise = (x: number, y: number, p: number, seed: number) => {   // value noise, period p in both axes
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const v = (a: number, b: number) => ihash(((a % p) + p) % p, ((b % p) + p) % p, seed) / 4294967295 * 2 - 1;
    return (v(ix, iy) * (1 - ux) + v(ix + 1, iy) * ux) * (1 - uy) + (v(ix, iy + 1) * (1 - ux) + v(ix + 1, iy + 1) * ux) * uy;
  };
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) for (let c = 0; c < 4; c++) {
    let v = 0, amp = 0.6, cells = 8;
    for (let o = 0; o < 3; o++) { v += amp * vnoise(x / NS * cells, y / NS * cells, cells, 900 + c * 17 + o); amp *= 0.5; cells *= 2; }
    noiseData[(y * NS + x) * 4 + c] = Math.max(0, Math.min(255, Math.round((v * 0.6 + 0.5) * 255)));
  }
  const noiseTex = tex(noiseData, NS, NS, THREE.RGBAFormat, THREE.UnsignedByteType);
  /** CPU copy of the shader's fine relief (detailN x detailAmp), for anything that stands on the ground */
  const nSample = (u: number, v: number, c: number) => {
    const x = u * NS - 0.5, y = v * NS - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const at = (i: number, j: number) => noiseData[((((j % NS) + NS) % NS) * NS + (((i % NS) + NS) % NS)) * 4 + c] / 255;
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  // Initially empty while fitting natural overhangs. The building
  // survey below then clears grass and fine bumps around its floors.
  const growth=new Uint8Array(NX*NZ*2);
  const detailAt = (s: number, z: number) => {
    const n = (nSample(s / 48, z / 48, 2) - 0.5) * 1.4 + (nSample(s / 17 + 0.31, z / 17 + 0.31, 1) - 0.5) * 0.6;
    const h = sampleField(world.height, s, z), w = sampleField(world.water, s, z);
    const gxv = (sampleField(world.height, s + DX, z) - sampleField(world.height, s - DX, z)) / (2 * DX);
    const gzv = (sampleField(world.height, s, z + DX) - sampleField(world.height, s, z - DX)) / (2 * DX);
    const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const vm = villageMaskAt(villages, s, z), flat = vm ? 1 - Math.max(vm[0], vm[1], vm[3]) / 255 * 0.85 : 1;
    const built=sampleField(growth,s,z,2,1)/255;
    return (0.35 + 1.25 * ss(0.25, 0.8, Math.hypot(gxv, gzv))) * ss(0.5, 3.0, h - w) * n * flat * (1-ss(.08,.56,built));
  };
  noiseTex.wrapT = THREE.RepeatWrapping;

  // ---- villages: layout, and their ground as two texture arrays (one layer per region) ----
  const villages = layoutVillages(world);

  const NV = Math.max(1, villages.length);
  const vData = new Uint8Array(MASK * MASK * 4 * (NV+1)), vCode = new Uint8Array(MASK * MASK * (NV+1));
  villages.forEach((v, k) => {
    for (let i = 0; i < MASK * MASK; i++) {
      const o = (k * MASK * MASK + i) * 4, c = v.mask[i * 4 + 2];
      vData[o] = v.mask[i * 4]; vData[o + 1] = v.mask[i * 4 + 1]; vData[o + 2] = c ? 255 : 0; vData[o + 3] = v.mask[i * 4 + 3];
      vCode[k * MASK * MASK + i] = c;
    }
  });
  // One extra layer in the same arrays: the land pass already uses all
  // sixteen portable texture slots. Padding is empty, never wrapped.
  const crofts=longFields(world,shore.dist,fSampler);
  for(let y=0;y<NZ;y++)for(let x=0;x<crofts.width;x++){
    const src=2*(y*crofts.width+x),dest=(NV*MASK+y)*MASK+x;
    vData[4*dest+2]=crofts.data[src];vCode[dest]=crofts.data[src+1];
  }
  // R path, G yard and green, B field, A roof (linear, mipmapped)
  const villTex = new THREE.DataArrayTexture(vData, MASK, MASK, NV+1);
  villTex.format = THREE.RGBAFormat; villTex.type = THREE.UnsignedByteType; villTex.colorSpace = THREE.NoColorSpace;
  villTex.wrapS = villTex.wrapT = THREE.ClampToEdgeWrapping; villTex.magFilter = THREE.LinearFilter; villTex.minFilter = THREE.LinearMipmapLinearFilter; villTex.generateMipmaps = true; villTex.needsUpdate = true;
  // field codes (crop type * 64 + id), exact: nearest
  const villCode = new THREE.DataArrayTexture(vCode, MASK, MASK, NV+1);
  villCode.format = THREE.RedFormat; villCode.type = THREE.UnsignedByteType; villCode.colorSpace = THREE.NoColorSpace;
  villCode.wrapS = villCode.wrapT = THREE.ClampToEdgeWrapping; villCode.magFilter = THREE.NearestFilter; villCode.minFilter = THREE.NearestFilter; villCode.generateMipmaps = false; villCode.needsUpdate = true;
  const uVill = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(villages[k].site.s, villages[k].site.z, villages[k].half, 0) : new THREE.Vector4(0, 0, 1, 0)), 'vec4');
  const uRoofC = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(...villages[k].style.roof, 0) : new THREE.Vector4()), 'vec4');
  const uPathC = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(...villages[k].style.path, 0) : new THREE.Vector4()), 'vec4');
  /** village ground at strip (s, z): { m: path, yard, field, roof; code: field code; pc: path colour } */
  const roadTex = tex(towpath,NX,1,THREE.RedFormat,THREE.FloatType);
  const villageAt = (s: any, z: any, lod = false, crops=true) => {
    const vi = s.div(REGION_LEN).floor().mod(NV), ii = int(vi);
    const P = (uVill as any).element(ii);
    const uv = vec2(s.sub(P.x), z.sub(P.y)).div(P.z.mul(2)).add(0.5);
    const inside = step(0.0, uv.x).mul(step(uv.x, 1.0)).mul(step(0.0, uv.y)).mul(step(uv.y, 1.0));
    const t = texture(villTex, uv).depth(ii);
    const base = (lod ? t.level(float(0)) : t).mul(inside);
    const pathZ = texture(roadTex,vec2(s.div(CIRC),.5)).level(float(0)).r;
    const road = float(1).sub(smoothstep(1.35,2.65,abs(z.sub(pathZ))));
    const fieldUV=vec2(s.sub(crofts.start),z.add(HW)).div(DX*MASK);
    const plots=texture(villTex,fieldUV).depth(int(NV));
    const weight=crops?(lod?plots.level(float(0)):plots).b:float(0);
    const m=vec4(max(base.r,road),base.g,max(base.b,weight),base.a);
    const outside=weight.greaterThan(base.b);
    const code=texture(villCode,select(outside,fieldUV,uv)).depth(select(outside,int(NV),ii))
      .level(float(0)).r.mul(255).round().mul(select(outside,1,inside));
    return { m, code, pathZ, pc: (uPathC as any).element(ii).xyz, rc: (uRoofC as any).element(ii).xyz, vi };
  };
  const cropRows = (pN: any, code: any, vi: any) => {
    const a = hash(code.mod(64).add(vi.mul(64)).add(0.5)).mul(3.1416);
    return sin(dot(pN, vec2(cos(a), sin(a))).mul(6.2832 / 0.9)).mul(0.5).add(0.5);
  };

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
  /** Meadow types across hundreds of metres, as colour on the grass (ground and blades alike):
   *  ripe golden grass where it is drier, purple-brown heather in the cool uplands, deep green
   *  where water gathers; elsewhere the plain summer green. */
  /** How the land lies at (s, z): ridge (knolls and upper slopes, dry, thin) and hollow (dips and
   *  valley floors, where water and shade gather), each 0..1, from the packed texture's B and A. */
  const lieOf = (pk: any) => {
    const tS = pk.b.sub(0.5).mul(255 / 8), tL = pk.a.sub(0.5).mul(255 / 2);   // metres over the 16 m and 120 m means
    // sensitive to the metre-scale swells of gentle country too (in hills both saturate)
    return { ridge: smoothstep(0.0, 1.0, tS.div(1.6).add(tL.div(9))), hollow: smoothstep(0.0, 1.0, tS.div(-1.3).sub(tL.div(7))) };
  };
  const meadowTint = (s: any, z: any, arid: any, cold: any, wet: any, pk?: any, land?: { gz: any; h: any; slope: any }) => {
    const q = vec2(s, z);
    const m1 = texture(noiseTex, q.div(1700).add(0.31)).level(float(0)).r, m2 = texture(noiseTex, q.div(3900).add(0.77)).level(float(0)).g;
    const m3 = texture(noiseTex, q.div(800).add(0.53)).level(float(0)).b;
    const lie = lieOf(pk ?? texture(packTex, stripUV(s, z)).level(float(0)));
    // the light always comes in from the +z side (the sun's tilt), so slopes facing +z bake dry and
    // slopes facing away stay green and cool, like south and north faces; up high the turf thins
    const sunward = land ? land.gz.mul(-3.0).clamp(-1, 1).mul(smoothstep(0.04, 0.25, land.slope)) : float(0);
    const alpine = land ? smoothstep(170.0, 320.0, land.h) : float(0);
    // ground water: lush within tens of metres of a lake or river, drier the further from any
    const wd = texture(sTex, stripUV(s, z)).level(float(0)).r;
    const nearW = smoothstep(90.0, 8.0, wd).mul(step(0.0, wd)), farW = smoothstep(150.0, 450.0, wd);
    // the meadow types follow the land: tawny on ridges and dry upper slopes, deep green in the
    // hollows and along water; noise only shifts the boundaries, and they are wide
    const gold = smoothstep(0.42, 0.8, m1.add(arid.mul(0.2)).sub(wet.mul(0.3)).add(lie.ridge.mul(0.45)).sub(lie.hollow.mul(0.3)).add(sunward.mul(0.3)).sub(nearW.mul(0.35)).add(farW.mul(0.12)));
    const heath = smoothstep(0.5, 0.75, m2.add(cold.mul(0.25)).sub(arid.mul(0.2)).add(lie.ridge.mul(0.08)).add(alpine.mul(0.25))).mul(float(1).sub(gold));
    const lush = smoothstep(0.4, 0.75, wet.mul(0.5).add(m3.mul(0.5)).sub(arid.mul(0.3)).add(lie.hollow.mul(0.6)).sub(sunward.mul(0.25)).add(nearW.mul(0.45))).mul(float(1).sub(gold)).mul(float(1).sub(heath));
    const sage = smoothstep(0.55, 0.78, float(1).sub(m3).add(cold.mul(0.1)).add(alpine.mul(0.3))).mul(float(1).sub(gold)).mul(float(1).sub(lush));
    let t: any = mix(vec3(1), vec3(1.28, 1.08, 0.74), gold.mul(0.65));         // tawny, dry
    t = mix(t, vec3(1.0, 0.78, 0.84), heath.mul(0.45));                         // heather
    t = mix(t, vec3(0.74, 1.0, 0.8), lush.mul(0.55));                           // deep green
    t = mix(t, vec3(0.94, 1.0, 1.0), sage.mul(0.35));                           // grey-green
    // ridges catch the light and dry out, hollows hold shade; sunward faces warm, the others cool
    t = t.mul(vec3(1).add(vec3(0.16, 0.1, -0.03).mul(lie.ridge))).mul(float(1).sub(lie.hollow.mul(0.24)));
    // Read the bank from above as well as at blade height. The grain
    // follows drier ridges, rushes darken the low margins and the grazed
    // tableland weathers to straw. No hard stripes at district boundaries.
    const straw=smoothstep(3180,3970,s).mul(smoothstep(5900,5150,s)).mul(farW);
    const moor=smoothstep(8050,9600,s).mul(smoothstep(11200,10300,s)).mul(smoothstep(190,430,z));
    const rush=smoothstep(21000,22200,s).mul(smoothstep(24000,23200,s)).mul(nearW);
    t=t.mul(mix(vec3(1),vec3(1.63,1.22,.78),max(straw,moor).mul(m1.mul(.52).add(.42))));
    t=t.mul(mix(vec3(1),vec3(.61,.89,1.12),rush));
    return t.mul(vec3(1).add(vec3(0.12, 0.06, -0.08).mul(sunward)));
  };
  // The chalk apron is wave-cut, not pale grass. A lower strand wears
  // smooth, the cap supports turf. Share the boundary with the blade pass.
  const chalkAt=(s:any,h:any)=>smoothstep(80,518,s).mul(float(1).sub(smoothstep(2350,2920,s)))
    .mul(float(1).sub(smoothstep(9,20,h)));
  /** Shore character at a strip point of height h: beach (sand), bank (dark wet earth and mud,
   *  along rivers and where no beach forms) and the wet band at the waterline; above is the
   *  height over the nearest water surface (negative under water), d the distance to the line.
   *  Beaches form on gentle ground: wide on the sea (5-16 m), narrow and patchy on lakes (0-6 m),
   *  hardly at all on rivers; steep shores are left to the rock layer. */
  const shoreAt = (s: any, z: any, h: any, slope: any, flowWet: any, basins: any) => {
    const sh = texture(sTex, stripUV(s, z)).level(float(0));
    const d = sh.r, above = h.sub(sh.g);
    const sea = smoothstep(2.0, 0.5, sh.g);
    const nb = smoothstep(0.35, 0.75, texture(noiseTex, vec2(s, z).mul(0.0021)).level(float(0)).r);
    // Sheltered tidal creeks collect mud rather than the bay's white sand.
    // Use the same regional basin weight in the grass and land passes.
    const marsh = smoothstep(.13,.49,basins).mul(float(1).sub(smoothstep(21,39,sh.g)));
    const width = mix(mix(float(-1.5), float(6.5), nb), mix(float(5.0), float(16.0), nb), sea).mul(float(1).sub(flowWet.mul(0.8))).sub(marsh.mul(17));
    const gentle = smoothstep(0.42, 0.2, slope);
    const safeWidth = max(width, 0.01);
    const beach = float(1).sub(smoothstep(safeWidth.mul(0.45), safeWidth, d)).mul(smoothstep(1.7, 0.6, above)).mul(gentle).mul(smoothstep(0.0, 0.2, width));
    const bank = smoothstep(3.5, 0.8, d).mul(smoothstep(1.0, 0.15, above)).mul(gentle.mul(0.6).add(0.4)).mul(float(1).sub(beach));
    const wetBand = smoothstep(0.45, 0.04, above).mul(smoothstep(5.0, 0.0, d));
    return { d, above, beach, bank, wetBand, sea, marsh };
  };
  const bend = (s: any, h: any, z: any) => { const th = s.div(R), r = float(R).sub(h); return vec3(sin(th).mul(r), cos(th).mul(r).negate(), z); };
  // the houses first: their lamps and windows make the night light the other materials read
  const masonry = new Masonry(),contacts=softContacts();
  const groundAt = (ts: number, tz: number) => sampleField(world.height, ts, tz) + detailAt(ts, tz);
  const vill = createVillages(scene, villages, { contacts,stone:surfaces.stone, shadowFn, uSun, uSunE, uTime, layer: MID_CASTER }, (ts, tz) => sampleField(world.height, ts, tz), B => kingdom(B,(x,z)=>sampleField(world.height,x,z),world.places,masonry,groundAt));
  // The grass compute pass needs drainage and ground occupancy together.
  // Cover the actual rotated floor slabs, including remote keeps and mills
  // outside the ordinary village masks. Do not clear grass under high bridges.
  for(let i=0;i<world.flow.length;i++)growth[i*2]=world.flow[i];
  for(const q of villages.flatMap(v=>v.houses).concat(masonry.rooms)){
    const radius=Math.hypot(q.w,q.d)/2+DX*1.5,c=Math.cos(q.heading),v=Math.sin(q.heading);
    for(let j=Math.floor((q.z-radius+HW)/DX);j<=(q.z+radius+HW)/DX;j++){
      for(let i=Math.floor((q.s-radius)/DX);i<=(q.s+radius)/DX;i++){
        if(j<0||j>=NZ)continue;
        const x=(i+.5)*DX-q.s,z=(j+.5)*DX-HW-q.z,t=j*NX+(i+NX)%NX;
        if(Math.abs(x*v-z*c)>q.w/2+DX||Math.abs(x*c+z*v)>q.d/2+DX)continue;
        if(q.floor-world.height[t]<5)growth[t*2+1]=255;
      }
    }
  }
  const fTex=tex(growth,NX,NZ,THREE.RGFormat,THREE.UnsignedByteType);
  LAMPS.atP = vill.lampAtP; LAMPS.uSun = uSun;
  const frame = (s: any) => { const th = s.div(R); return { t: vec3(cos(th), sin(th), 0), up: vec3(sin(th).negate(), cos(th), 0) }; };
  const boards=shutters(scene,masonry.windows);
  const works = millWorks(scene,masonry);
  // strip-frame vector (tangent, up, across) to world
  const fr2 = (fr: { t: any; up: any }, v: any) => fr.t.mul(v.x).add(fr.up.mul(v.y)).add(vec3(0, 0, v.z));

  // ---- wildflowers: drifts of one kind, a different mix per country ----
  // 0 white starwort, 1 yellow cup, 2 blue, 3 red poppy, 4 pink, 5 driftseed (the native thistle
  // whose seeds rise: docs/WORLD.md). The same field places single flowers near the camera and
  // tints the meadow beyond, so a drift reads as colour from afar.
  const FLOWER_PETAL = [[0.54, 0.515, 0.41], [0.66, 0.46, 0.03], [0.10, 0.17, 0.62], [0.62, 0.05, 0.025], [0.62, 0.20, 0.40], [0.56, 0.536, 0.47]];
  const FLOWER_EYE = [[0.55, 0.36, 0.03], [0.48, 0.30, 0.02], [0.55, 0.52, 0.55], [0.03, 0.02, 0.02], [0.58, 0.45, 0.16], [0.30, 0.08, 0.34]];
  const pick = (sp: any, tab: number[][]) => tab.slice(1).reduce((acc: any, c, k) => select(sp.equal(k + 1), vec3(c[0], c[1], c[2]), acc), vec3(tab[0][0], tab[0][1], tab[0][2]));
  const flowerField = (q: any, cold: any, arid: any, wet: any, d?: any) => {
    const smpN = (k: number, off: number) => {
      const t = texture(noiseTex, q.div(k).add(off));
      return d ? t.grad(d.xy.div(k), d.zw.div(k)) : t.level(float(0));
    };
    const patch = smpN(70, 0.17).r, zone = smpN(300, 0.53).a;
    const dens = smoothstep(0.56, 0.7, patch);
    // the meadow's own mix: starwort, yellow cups, driftseed; blue in the cold, poppies in dry
    // country, pink by water
    const z3 = zone.mul(3.4).sub(0.2).floor().clamp(0, 2);
    let sp: any = select(z3.equal(2), float(5), z3);
    sp = select(sp.equal(1).and(cold.greaterThan(0.45)), float(2), sp);
    sp = select(sp.equal(0).and(arid.greaterThan(0.35)), float(3), sp);
    sp = select(sp.equal(1).and(wet.greaterThan(0.45)), float(4), sp);
    return { dens, sp };
  };

  /** Lamp-reed stands: the shallows and wet edge of marsh and lake country, in patches. */
  const reedZone = (h: any, w: any, basins: any, q: any) => {
    const d = h.sub(w);
    const band = smoothstep(-1.0, -0.4, d).mul(smoothstep(1.8, 0.4, d));
    const patch = smoothstep(0.3, 0.46, texture(noiseTex, q.div(90).add(0.29)).level(float(0)).g);
    return band.mul(smoothstep(0.15, 0.45, basins)).mul(patch);
  };

  // ---- terrain ----
  const tileData = new Float32Array(MAX_TILES * 4);
  const tileAttr = new THREE.InstancedBufferAttribute(tileData, 4); tileAttr.setUsage(THREE.DynamicDrawUsage);
  const makeTileGeom = (skirts = true) => {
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
    if (skirts) { edge(i => [i, 0], true); edge(i => [i, GRID], false); edge(i => [0, i], false); edge(i => [GRID, i], true); }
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
  // Fine relief the 4 m height grid cannot hold: 2-8 m bumps, strongest on steep and rocky
  // ground, faint on meadows, none at the water's edge. Only tiles fine enough to carry it
  // get it (vertex spacing under 3 m), so coarse tiles never turn it into spikes.
  // detailAt() below is the same function on the CPU.
  const detailN = (q: any) => texture(noiseTex, q.div(48)).level(float(0)).b.sub(0.5).mul(1.4).add(texture(noiseTex, q.div(17).add(0.31)).level(float(0)).g.sub(0.5).mul(0.6));
  const detailAmp = (q: any, hBase: any) => {
    const gr = texture(gradTex, stripUV(q.x, q.y)).level(float(0));
    const wl = texture(wTex, stripUV(q.x, q.y)).level(float(0)).r;
    const vm = villageAt(q.x, q.y, true,false).m;   // lanes, yards and house plots stay smooth
    const built=texture(fTex,stripUV(q.x,q.y)).level(float(0)).g;
    return mix(float(0.35), float(1.6), smoothstep(0.25, 0.8, length(vec2(gr.r, gr.g)))).mul(smoothstep(0.5, 3.0, hBase.sub(wl)))
      .mul(float(1).sub(max(max(vm.r, vm.g), vm.a).mul(0.85))).mul(float(1).sub(smoothstep(.08,.56,built)));
  };
  const hBaseV = texture(hTex, stripUV(sV, zV)).level(float(0)).r;
  const ampV = detailAmp(vec2(sV, zV), hBaseV).mul(smoothstep(3.0, 1.5, tile.z.div(GRID)));
  // Beyond the trees (they end 420 to 525 m out, on the strip), a forest becomes a canopy:
  // the ground rises by the trees' height in lumpy crowns, so forests keep their volume, cast
  // shadows and stand out on ridges across the ring
  const stripDist = (s: any, z: any) => length(vec2(s.sub(uCamS.x).add(CIRC / 2).mod(CIRC).sub(CIRC / 2), z.sub(uCamS.y)));
  const crowns = texture(noiseTex, vec2(sV, zV).div(55).add(0.43)).level(float(0)).r;
  const canopyV = smoothstep(420.0, 525.0, stripDist(sV, zV)).mul(smoothstep(0.08, 0.5, texture(packTex, stripUV(sV, zV)).level(float(0)).g)).mul(float(8).add(crowns.mul(9)));
  const hV0 = hBaseV.add(ampV.mul(detailN(vec2(sV, zV)))).add(canopyV);
  const hV = hV0.sub(gp.z.mul(tile.z.mul(0.04).add(3)));   // skirts hang below tile edges to hide LOD cracks
  const vStrip = varying(vec3(sV, hV, zV), 'vStrip');
  const vAmp = varying(ampV, 'vAmp');
  const substrate=varying(texture(forTex,stripUV(sV,zV)).level(float(0)).gba,'vSubstrate');

  const traces=surfaceTraces();
  const soles=uniformArray(traces.prints,'vec4'),rings=uniformArray(traces.rings,'vec4');
  const terrainMat = new THREE.MeshStandardNodeMaterial();
  terrainMat.positionNode = bend(sV, hV, zV);
  // no skirts in the shadow maps: where a tile edge runs along a cliff, its skirt hangs in open
  // air and prints a long straight shadow
  (terrainMat as any).castShadowPositionNode = bend(sV, hV0, zV);
  // shadow lookups must use the bent position too (the default path reads the raw geometry)
  (terrainMat as any).receivedShadowPositionNode = varying(bend(sV, hV, zV), 'vWorldT');
  {
    // Cost-conscious terrain shading: slope, drainage, forest and noise come from precomputed
    // textures (one sample each), and material layers with no weight here are not sampled at all.
    const s = vStrip.x, h = vStrip.y, z = vStrip.z;
    const uvS = stripUV(s, z);
    const gr = texture(gradTex, uvS), gx = gr.r, gz = gr.g;
    const slope = length(vec2(gx, gz));
    const pN = vec2(s, z);
    const dist = length(positionWorld.sub(cameraPosition));
    const rg = texture(rTex, uvS);
    const arid = rg.r, cold = rg.g, terr = rg.b;
    const ash=select(s.greaterThan(16400),substrate.x,0);
    const ride=select(s.lessThan(10000),substrate.y,0);
    const dune=select(s.greaterThan(12000),substrate.y,0);
    const spur=select(s.lessThan(16400),substrate.z,0);
    const marble=select(s.lessThan(4900),substrate.x,0);
    const ice=select(s.greaterThan(9900).and(s.lessThan(12000)),substrate.x,0);
    const sinter=select(s.greaterThan(15000).and(s.lessThan(16400)),substrate.x,0);
    const pk = texture(packTex, uvS);
    const flow = pk.r.mul(255 / 12);                                    // log2 of drainage cells
    const wet = smoothstep(4.0, 11.0, flow);
    const nz4 = (q: any) => texture(noiseTex, q).mul(2).sub(1).mul(1.4);
    const n1 = nz4(pN.mul(0.013 / 8)).r, n2 = nz4(pN.mul(0.07 / 8)).g, n3 = nz4(pN.mul(0.45 / 8)).b;
    // (n3 repeats every 18 m: past a couple of hundred metres its repeats line up into a grid)
    const n3f = n3.mul(smoothstep(260.0, 80.0, length(positionWorld.sub(cameraPosition))));
    const vari = n1.mul(0.5).add(n2.mul(0.3)).add(n3f.mul(0.2));
    // derivatives in uniform control flow, for sampling inside branches
    const dq = vec4(dFdx(pN), dFdy(pN));
    // Shear the cliff photographs in elevation, including their gradient
    // field, so a tall cut does not have a visible rectangular repeat.
    const drift=vec2(n1.mul(3.3).add(n2.mul(.89)).add(h.mul(.115)),n1.mul(1.83).add(n2.mul(.47)));
    const qZH = vec2(z, h).add(drift), qSH = vec2(s, h).add(drift);
    const dZH = vec4(dFdx(qZH), dFdy(qZH)), dSH = vec4(dFdx(qSH), dFdy(qSH));
    const lin = (c: any) => pow(c, vec3(2.2));
    const rot = (q: any) => vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8)));
    const smp = (t: any, k: number, q: any, d: any, scale: number) => texture(t, q.div(scale)).depth(int(k)).grad(d.xy.div(scale), d.zw.div(scale));
    const farFade = smoothstep(450.0, 120.0, dist);
    const detail = (c: any, amount: number) => mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.35).sub(1).mul(farFade.mul(amount)).add(1);
    // ground photographs fade sooner: a few hundred metres out their repeats line up into a grid
    const groundFade = smoothstep(300.0, 70.0, dist);
    const detailG = (c: any, amount: number) => mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.35).sub(1).mul(groundFade.mul(amount)).add(1);
    // detail only: each photograph divided by its mean colour; the albedo is set per biome
    const col1 = (k: number, q: any, d: any, scale: number) => lin(smp(gC, k, q, d, scale).rgb).div(vec3(gMean[k][0], gMean[k][1], gMean[k][2]));
    const nrm1 = (k: number, q: any, d: any, scale: number) => smp(gN, k, q, d, scale).xyz.mul(2).sub(1);
    // weights
    const rockW = smoothstep(0.5, 0.9, slope.add(vari.mul(0.18)).add(vAmp.mul(0.12).mul(detailN(pN).abs())));
    // Wind strips the exposed brows. Snow persists in the grooves below
    // them and on the side facing away from the off-axis solar aperture.
    const catchment=pk.b.sub(.5).mul(-1.45).add(gz.div(slope.max(1)).mul(.25));
    const snowLine=float(425).add(smoothstep(.48,.95,arid).mul(320)).sub(cold.mul(122)).add(n1.mul(55)).add(n2.mul(26)).sub(catchment.mul(74));
    const snowW=smoothstep(snowLine,snowLine.add(87),h).mul(float(1).sub(smoothstep(.49,1.68,slope.sub(catchment).add(n2.mul(.41)))));
    const SH = shoreAt(s, z, h, slope, wet, rg.a);
    const shoreW = SH.beach;
    const chalk=chalkAt(s,h.add(n2.mul(4)));
    const brine=smoothstep(.55,.96,arid).mul(float(1).sub(smoothstep(-650,-532,z)));
    const crust=brine.mul(float(1).sub(smoothstep(280.36,283,h.add(n2.mul(.54)).add(n3f.mul(.13)))));
    const depthBed = texture(wTex, uvS).r.sub(h).max(0);   // only where water actually lies
    const woodW = smoothstep(0.08, 0.5, pk.g).mul(0.85);
    const lieG = lieOf(pk);
    // bare dry soil where the land is dry and exposed (steep, on ridges), not in random spots
    const dryW = smoothstep(0.5, 0.85, arid.add(vari.mul(0.12)).add(slope.mul(0.3)).add(lieG.ridge.mul(0.05)).sub(lieG.hollow.mul(0.1)).sub(wet.mul(0.5)));
    // A low dune slope is not exposed gravel. Wind sorts the fine fraction
    // into the lee; use the same mask for the grains and their relief.
    const windward=gx.mul(.943).add(gz.mul(.333));
    const slip=smoothstep(.14,.45,windward.negate());
    const banked=max(dune,smoothstep(.087,.39,slope).mul(.85)).mul(spur.oneMinus());
    const sheet=smoothstep(.56,.97,arid).mul(banked.mul(.71).add(.28));
    const lee=sheet.mul(smoothstep(.61,.88,slope.add(n2.mul(.035))).oneMinus());
    const gravelW = max(terr, smoothstep(0.75, 0.95, arid)).mul(smoothstep(0.15, 0.45, slope.add(n2.mul(0.3)))).mul(0.8)
      .mul(float(1).sub(lee.mul(.94)));
    const ripplePhase=s.mul(19.4).add(z.mul(6.83)).add(n2.mul(13)).add(n3f.mul(3.6)).add(sin(z.mul(1.36).sub(s.mul(.43))).mul(.64));
    const ripple=lee.mul(slip.mul(-.76).add(1)).mul(float(1).sub(brine)).mul(float(1).sub(smoothstep(5,21,dist))).mul(n1.mul(.46).add(.77));
    const nMacro = normalize(vec3(gx.negate(), 1, gz.negate()));
    const sideW = smoothstep(0.19, 0.63, float(1).sub(abs(nMacro.y)));
    const useZH = abs(nMacro.x).greaterThan(abs(nMacro.z));
    // colour bands of the strata, a few metres to tens of metres thick (the photograph carries the fine bedding)
    const band = sin(h.mul(0.21).add(n1.mul(1.5))).mul(0.09).add(sin(h.mul(0.57).add(n2.mul(1.2))).mul(0.05)).add(1);
    const ON = 0.01;
    /** weights of the canyon floor's grounds and its tone (shared by colour and normals) */
    const canyonGround = (a: any, b: any, c: any, wetK: any, sl: any) => {
      const drift = smoothstep(0.0, 0.9, b.mul(0.8).add(a.mul(0.45)).add(c.mul(0.15))).mul(0.8);
      const crust = smoothstep(0.3, 0.7, wetK.mul(1.3).add(c.mul(0.35)).sub(a.mul(0.2))).mul(smoothstep(0.12, 0.04, sl));
      const varnish = smoothstep(0.2, 1.0, a.mul(-0.7).add(c.mul(0.5)));
      const tone = float(1).add(c.mul(0.12)).add(b.mul(0.08)).sub(varnish.mul(0.28));
      return { drift: max(drift.mul(float(1).sub(crust)),lee.mul(.979)), crust, tone };
    };
    const VG = villageAt(s, z);
    // Foot traffic wears through the grass under porticoes. Reuse the
    // occupied-slab field so these aprons stop at the actual quarter.
    // The fragment stage is already at the 16-texture limit. Interpolate
    // this slow field from the same vertices that flatten the doorways.
    const occupied=varying(texture(fTex,stripUV(sV,zV)).level(float(0)).g,'vApron');
    const apron=smoothstep(.18,.8,occupied.add(n3f.mul(.24)).add(n2.mul(.19)))
      .mul(float(1).sub(smoothstep(.23,.53,slope))).mul(smoothstep(.15,1.8,SH.above));
    const ashlar=apron.mul(float(1).sub(smoothstep(76,148,dist)));
    const spacing=max(length(dq.xy),length(dq.zw));
    // Loose fragments in washed cuts and at the shoulder of a path.
    // A rotated second scale shares albedo and surface relief, never
    // screen-space grain. Limit both reads to the patch underfoot.
    const grit=groundFade.mul(float(1).sub(smoothstep(3,16,dist)))
      .mul(float(1).sub(smoothstep(.29,.68,slope))).mul(float(1).sub(lee.mul(.82)))
      .mul(max(SH.bank,max(shoreW.mul(.52),max(gravelW,max(terr.mul(.54),VG.m.r.mul(.71))))))
      .mul(smoothstep(-.43,.45,n2.add(n3f.mul(.43))));
    const chips=rot(pN).add(.373),chipD=vec4(rot(dq.xy),rot(dq.zw));
    const albedo = Fn(() => {
      const grassAlb = mix(mix(vec3(0.085, 0.115, 0.035), vec3(0.045, 0.090, 0.022), wet.add(n2.mul(0.15)).clamp(0, 1)), vec3(0.24, 0.19, 0.09), arid.mul(0.85).add(n2.mul(0.07)).add(slope.mul(0.25)).clamp(0, 1)).toVar();   // (steep ground drier)
      // mid-scale life in a meadow: drier, yellower patches and lusher ones, a metre to a few
      // metres across (the photograph repeats every 4 m and the height grid is 4 m)
      const tuft = (k: number, off: number) => texture(noiseTex, pN.div(k).add(off)).grad(dq.xy.div(k), dq.zw.div(k));
      // each pattern is two noise layers at incommensurate scales, one turned, so it never repeats
      // in rows across a field; beyond a few hundred metres the small patterns would only shimmer
      // into a regular mottle, so they fade to their mean
      const tuftR = (k: number, off: number) => texture(noiseTex, rot(pN).div(k).add(off)).grad(rot(dq.xy).div(k), rot(dq.zw).div(k));
      const nearP = smoothstep(260.0, 70.0, dist);
      const hue = mix(float(0.5), smoothstep(0.36, 0.64, tuft(26, 0.11).g.add(tuftR(35.7, 0.47).g).mul(0.5)), nearP);
      const clumpN = mix(float(0.5), tuft(7.5, 0.71).b.add(tuftR(10.9, 0.23).b).mul(0.5).sub(0.5).mul(1.4).add(0.5), nearP);
      grassAlb.assign(grassAlb.mul(mix(vec3(1.2, 1.05, 0.74), vec3(0.84, 1.05, 0.84), hue)).mul(clumpN.mul(0.5).add(0.75)));
      grassAlb.assign(grassAlb.mul(meadowTint(s, z, arid, cold, wet, pk, { gz, h, slope })));
      const g0 = col1(L.grass, pN, dq, 4.0).toVar();
      If(farFade.greaterThan(ON), () => { g0.assign(mix(g0, col1(L.grass, rot(pN).add(0.37), vec4(rot(dq.xy), rot(dq.zw)), 13.2), 0.38)); });
      const alb = grassAlb.mul(detailG(g0, 1.3)).toVar();
      const middle=smoothstep(87,270,dist).mul(float(1).sub(smoothstep(680,1550,dist)));
      If(middle.greaterThan(ON),()=>{
        const pasture=rot(pN).add(vec2(n1.mul(16),n2.mul(3.6).add(n1.mul(8))));
        const field=col1(L.grass,pasture,vec4(rot(dq.xy),rot(dq.zw)),47);
        alb.mulAssign(dot(field,vec3(.31,.54,.15)).sub(1).mul(.32).mul(middle).add(1));
      });
      // wildflower drifts as colour where single flowers are no longer drawn: only the strong
      // colours (yellow, poppy red, pink); white and blue ones read from afar as grey stains
      const ffT = flowerField(pN, cold, arid, wet, dq);
      alb.assign(mix(alb, pick(ffT.sp, FLOWER_PETAL).mul(0.55), ffT.dens.mul(smoothstep(14.0, 34.0, dist)).mul(smoothstep(280.0, 90.0, dist)).mul(select(ffT.sp.equal(1).or(ffT.sp.equal(3)).or(ffT.sp.equal(4)), float(0.1), float(0)))));
      If(dryW.greaterThan(ON), () => {
        const dryAlb = vec3(0.34, 0.28, 0.20).mul(detailG(col1(L.dry, pN, dq, 4.0), 1.1)).toVar();
        // canyon country is not one ground: red gravel for the most part, drifts of paler sand,
        // cracked crust only on the flats where water stands after rain, and dark desert varnish
        // in patches tens to hundreds of metres across
        If(terr.greaterThan(ON), () => {
          const CW = canyonGround(n1, n2, n3f, wet, slope);
          const gravel = vec3(0.36, 0.19, 0.11).mul(detailG(col1(L.gravel, rot(pN).add(0.21), vec4(rot(dq.xy), rot(dq.zw)), 3.2), 1.0));
          const sand = vec3(0.46, 0.29, 0.17).mul(detailG(col1(L.sand, pN.add(0.53), dq, 3.6), 0.8));
          const crust = vec3(0.44, 0.30, 0.20).mul(detailG(col1(L.dry, pN, dq, 4.0), 0.9));
          const comb=sin(ripplePhase).mul(.082).add(sin(ripplePhase.mul(2)).mul(.028)).mul(ripple);
          // Finer quartz collects just over the brink. A cooler,
          // darker run of grains marks the uninterrupted slip face.
          const lip=smoothstep(.504,.569,pk.b).mul(slip.oneMinus()).mul(lee);
          const bright=vec3(1.16,1.054,.947).mul(lip.mul(.213).add(1));
          const tail=vec3(.693,.612,.643);
          const windblown=sand.mul(mix(bright,tail,slip.mul(lee))).mul(comb.add(1));
          const wash=mix(vec3(.739,.75,.835),vec3(1,.995,.946),smoothstep(.441,.526,pk.a));
          const g0 = mix(mix(gravel, windblown, CW.drift), crust, CW.crust).mul(CW.tone).mul(wash);
          dryAlb.assign(mix(dryAlb, g0, terr));
        });
        alb.assign(mix(alb, dryAlb, dryW));
      });
      If(woodW.greaterThan(ON), () => { alb.assign(mix(alb, vec3(0.055, 0.05, 0.028).mul(detail(col1(L.forest, pN, dq, 3.0), 1.2)), woodW)); });
      // the canopy seen from beyond the trees: crowns in two sizes, darker conifers in the cold
      const cw = smoothstep(420.0, 525.0, stripDist(s, z)).mul(smoothstep(0.08, 0.5, pk.g));   // the forest lookup the ground already made
      If(cw.greaterThan(ON), () => {
        const crownN = tuft(9, 0.37).r.mul(0.6).add(tuft(31, 0.61).g.mul(0.4));
        const conif = smoothstep(0.2, 0.6, cold.add(h.div(400)));
        const canopyCol = mix(vec3(0.045, 0.072, 0.022), vec3(0.022, 0.042, 0.026), conif).mul(crownN.mul(0.9).add(0.55)).mul(standTint(s, z, 1).mul(float(1).sub(conif.mul(0.6))).add(conif.mul(0.6)));
        alb.assign(mix(alb, canopyCol, cw));
      });
      If(gravelW.greaterThan(ON), () => { alb.assign(mix(alb, vec3(0.24, 0.14, 0.09).mul(detail(col1(L.gravel, pN, dq, 2.5), 1.2)), gravelW)); });
      If(rockW.greaterThan(ON), () => {
        // top projection blended with the dominant side projection (two samples, not three)
        const side = select(useZH, col1(L.rock, qZH, dZH, 8.0), col1(L.rock, qSH, dSH, 8.0)).toVar();
        // canyon walls: bedded sandstone, its layers level along the cliff
        If(terr.greaterThan(ON), () => {
          // two scales of the bedding (layers stay level), traded by noise, so it never repeats in rows
          const sq = (q: any, d: any) => mix(col1(L.strata, q, d, 11.0), col1(L.strata, vec2(q.x.mul(0.43).add(0.37), q.y.mul(0.61).add(0.11)), d.mul(vec4(0.43, 0.61, 0.43, 0.61)), 11.0), smoothstep(-0.3, 0.3, n2.add(n3.mul(0.5))));
          side.assign(mix(side, select(useZH, sq(qZH, dZH), sq(qSH, dSH)), terr));
        });
        const raw = mix(col1(L.rock, pN, dq, 8.0), side, sideW);
        // A second, larger set of fractures crosses the fine joints in the
        // stone. The projection is continuous in elevation, including on the
        // near-vertical faces under the inhabited bridge.
        const cliff=select(useZH,qZH,qSH), grad=select(useZH,dZH,dSH);
        const bedUV=cliff.add(vec2(n1.mul(18).add(h.mul(.21)),n2.mul(2.4).add(n1.mul(8))));
        const beds=col1(L.strata,bedUV,grad,35);
        const faults=col1(L.rock,rot(bedUV),vec4(rot(grad.xy),rot(grad.zw)),83);
        const value=(p:any)=>dot(p,vec3(.32,.52,.16)).sub(1);
        const crags=smoothstep(.4,1.35,slope).mul(float(1).sub(smoothstep(1200,3800,dist)));
        const seam=value(beds).mul(.81).add(value(faults).mul(.85)).clamp(-.75,.82);
        const face=seam.mul(crags).add(n1.mul(.24)).add(n2.mul(.17)).add(1).max(.25);
        const oxide=smoothstep(-.48,.53,n1.add(n2.mul(.43)).add(terr).add(seam.mul(.34)));
        const pale=mix(vec3(.092,.107,.12),vec3(.228,.191,.141),oxide);
        const mineral=mix(pale,vec3(.41,.139,.058).mul(band),arid.sub(.3).mul(1.4).clamp(0,1));
        const scree=detailG(raw,1.12).max(vec3(.14));
        alb.assign(mix(alb,mineral.mul(scree).mul(face),rockW));
      });
      If(shoreW.greaterThan(ON), () => { alb.assign(mix(alb, mix(vec3(0.31, 0.28, 0.21), vec3(0.25, 0.235, 0.20), SH.sea.oneMinus().mul(0.7)).mul(detail(col1(L.sand, pN, dq, 3.0), 1.0)), shoreW)); });
      // banks: dark earth and mud where no beach forms (rivers, marsh, grassy lake edges)
      If(SH.bank.greaterThan(ON), () => { alb.assign(mix(alb, vec3(0.085, 0.07, 0.05).mul(detail(col1(L.dry, pN, dq, 3.0), 1.2)), SH.bank.mul(0.85))); });
      // Weathering follows the stone ledges. Brine leaves a dry white
      // crust along successive waterlines and an ochre stain at the rim.
      If(chalk.greaterThan(ON),()=>{
        const chalkRock=detailG(col1(L.rock,pN,dq,6.8),.92);
        const flint=detailG(col1(L.gravel,pN,dq,1.85),.79);
        const grit=mix(flint,chalkRock,smoothstep(.17,.52,slope.add(n2.mul(.22))));
        const marl=mix(vec3(.305,.281,.225),vec3(.56,.506,.394),smoothstep(.6,4.6,h.add(n2)));
        alb.assign(mix(alb,marl.mul(grit).mul(band),chalk.mul(.88)));
      });
      If(brine.greaterThan(ON),()=>{
        const scale=detailG(col1(L.dry,pN,dq,1.6),.77);
        const tide=h.add(n2.mul(.25)).add(n3f.mul(.091));
        const band=sin(tide.mul(13.7)).mul(.056).add(1);
        const iron=mix(vec3(.42,.207,.08),vec3(.53,.366,.217),smoothstep(-.4,.7,n1.add(n2)));
        const salt=mix(iron,vec3(.67,.638,.527),crust);
        alb.assign(mix(alb,salt.mul(scale).mul(band),brine.mul(.94)));
      });
      If(ash.greaterThan(ON),()=>{
        // Young scree lies almost black. Thin oxidised seams reappear at
        // the same elevation on both sides of the breached cone.
        const slag=detailG(col1(L.gravel,pN,dq,2.19),.82);
        const beds=sin(h.mul(.33).add(n1.mul(7.3)).add(n2.mul(2.8)).add(n3f.mul(.38)));
        const seam=smoothstep(.54,1.46,beds.mul(.57).add(n2.mul(.74)).add(n1));
        const iron=mix(vec3(.061,.059,.067),vec3(.236,.091,.046),seam.mul(.81));
        const beach=mix(vec3(.092,.083,.073),iron,smoothstep(193,206,h.add(n2.mul(3))));
        const lava=beach.mul(slag).mul(n1.mul(.75).add(n2.mul(.39)).add(1).max(.38));
        alb.assign(mix(alb,lava,ash.mul(rockW.mul(-.32).add(.95))));
      });
      If(substrate.z.greaterThan(ON),()=>{
        const vein=smoothstep(-.17,.48,n2.add(n1.mul(.76)).add(sin(h.mul(.207).add(n2.mul(2))).mul(.21)));
        const bed=h.mul(1.22).add(z.mul(.086)).add(s.mul(.115)).add(n2.mul(.42));
        const course=sin(bed).mul(.16).add(sin(bed.mul(.37)).mul(.18)).add(.93);
        const oxide=mix(vec3(.418,.179,.092),vec3(.246,.068,.044),vein).mul(mix(1,course,spur));
        const grit=detailG(col1(L.gravel,pN,dq,2.19),.78);
        const ledge=detail(col1(L.rock,select(useZH,qZH,qSH),select(useZH,dZH,dSH),6.8),.98);
        const dryRock=oxide.mul(mix(grit,ledge,spur.mul(smoothstep(.08,.42,slope))));
        alb.assign(mix(alb,dryRock,substrate.z.mul(rockW.mul(.29).add(.61))));
      });
      If(ride.greaterThan(ON),()=>{
        const needles=detailG(col1(L.forest,pN,dq,2.62),1.08);
        const duff=mix(vec3(.081,.054,.027),vec3(.051,.088,.027),smoothstep(-.3,.38,n2.add(n3f)));
        alb.assign(mix(alb,duff.mul(needles),ride.mul(.83)));
      });
      // the bed under shallow water: silt, and light lost with depth (red first)
      If(depthBed.greaterThan(ON), () => {
        // Fine silt settles in sheltered hollows; coarse shingle shows on sloping or scoured beds.
        const scour = smoothstep(0.15, 0.65, slope.add(wet.mul(0.38)).add(n2.mul(0.14)));
        const silt = vec3(0.21, 0.18, 0.115).mul(detailG(col1(L.sand, pN, dq, 2.8), 0.9));
        const shingle = vec3(0.15, 0.145, 0.117).mul(detailG(col1(L.gravel, pN, dq, 1.8), 1.3));
        alb.assign(mix(alb, mix(mix(silt, shingle, scour),vec3(.245,.438,.359),brine), smoothstep(0.0, 0.8, depthBed)));
        alb.assign(alb.mul(exp(min(depthBed, 24).mul(vec3(-0.13, -0.069, -0.045)))));
      });
      // the wet band at the waterline: darker
      alb.assign(alb.mul(float(1).sub(SH.wetBand.mul(0.42))));
      alb.assign(mix(alb, alb.mul(0.55), smoothstep(10.0, 13.0, flow).mul(0.5)));
      // Beyond individual stalks, show the tops of the reed beds instead
      // of outlining every island with a solid band of dark mud.
      const sedge=SH.marsh.mul(float(1).sub(smoothstep(.28,2.7,SH.above.add(vari.mul(1.6)))))
        .mul(float(1).sub(smoothstep(18,70,SH.d))).mul(smoothstep(6,41,dist));
      If(sedge.greaterThan(ON),()=>{
        const heads=smoothstep(-.47,.54,n1.mul(.61).add(n2.mul(.85)).add(n3f.mul(.32)));
        const bed=mix(vec3(.044,.087,.036),vec3(.21,.165,.052),heads);
        alb.assign(mix(alb,bed,sedge.mul(.86)));
      });
      // village ground: strip fields, trodden yards, dirt lanes
      If(VG.m.b.greaterThan(ON), () => {
        const rows = mix(float(0.5), cropRows(pN, VG.code, VG.vi), smoothstep(183,64,dist));
        const type = VG.code.div(64).floor();
        const soil = vec3(0.14, 0.10, 0.065);
        let fa: any = mix(vec3(0.27, 0.21, 0.085), vec3(0.42, 0.33, 0.13), rows);                 // wheat
        fa = select(type.equal(2), mix(soil, vec3(0.065, 0.115, 0.03), smoothstep(0.3, 0.7, rows)), fa);   // greens
        fa = select(type.equal(3), soil.mul(rows.mul(0.35).add(0.8)), fa);                      // ploughed
        const harvest=hash(VG.code).mul(.29).add(.81).add(n2.mul(.17));
        alb.assign(mix(alb,fa.mul(harvest).mul(detail(col1(L.dry,pN,dq,4.0),.8)),VG.m.b.mul(.91)));
      });
      If(VG.m.g.add(VG.m.r).add(VG.m.a).greaterThan(ON), () => {
        // Paired wheel runs wander together. Broken turf survives between
        // them, but not under the town aprons or the roofs.
        const track=abs(z.sub(VG.pathZ).add(n1.mul(.38)).add(n2.mul(.17)).add(n3f.mul(.035)));
        const rut=abs(track.sub(.78).add(n2.mul(.046)));
        const wear=float(1).sub(smoothstep(.075,.236,rut));
        const verge=float(1).sub(smoothstep(.09,.54,track));
        const country=float(1).sub(max(VG.m.g,VG.m.a)).mul(float(1).sub(smoothstep(28,107,dist)));
        const surviving=smoothstep(-.24,.45,n2.add(n3f.mul(.46))).mul(verge).mul(country);
        const darken=wear.mul(n3f.mul(.094).add(.24)).mul(country);
        const dirt = mix(VG.pc,vec3(.134,.124,.058),surviving.mul(.78))
          .mul(detail(col1(L.sand, pN, dq, 2.0), 1.3)).mul(float(1).sub(darken));
        alb.assign(mix(alb, mix(alb, dirt, 0.35), VG.m.g.mul(0.7)));
        alb.assign(mix(alb, dirt, max(VG.m.r, VG.m.a)));
        // from afar the houses are smaller than a pixel: the ground under them takes the roof colour
        alb.assign(mix(alb, VG.rc.mul(0.85), VG.m.a.mul(smoothstep(450.0, 1100.0, dist))));
      });
      If(ashlar.greaterThan(ON),()=>{
        // Half-bonded flags at different widths. Filter mortar using the
        // continuous coordinates before a row wraps or its offset changes.
        const t=z.mul(2.57).add(n3f.mul(.069)),row=t.floor();
        const u=s.add(n3f.mul(.023)).mul(hash(row.add(7150)).mul(.54).add(1.29)).add(row.mul(.473));
        const dx=abs(fract(u).sub(.5)),dz=abs(fract(t).sub(.5));
        const joint=smoothstep(.446,.496,max(dx,dz)).mul(float(1).sub(smoothstep(.013,.085,spacing)));
        const face=hash(row.mul(167).add(u.floor())).mul(.23).add(.86);
        const stone=detailG(col1(L.rock,pN,dq,3.6),.86);
        const shade=face.mul(float(1).sub(joint.mul(.48)));
        const paving=mix(vec3(.156,.126,.093),vec3(.312,.276,.207),smoothstep(-.11,.82,n2.add(occupied.mul(.61))));
        const wear=ashlar.mul(float(1).sub(VG.m.b)).mul(.92);
        alb.assign(mix(alb,paving.mul(stone).mul(shade),wear));
      });
      If(grit.greaterThan(ON),()=>{alb.assign(alb.mul(detailG(col1(L.gravel,chips,chipD,.97),.62).sub(1).mul(grit).add(1)));});
      If(snowW.greaterThan(ON), () => { alb.assign(mix(alb, vec3(.63,.694,.758).mul(detail(col1(L.snow, pN, dq, 5.0), .8)).mul(n2.mul(.19).add(1)), snowW)); });
      If(marble.greaterThan(ON),()=>{
        // A bed of green-grey calcite, dark seams below the drip line.
        const chalk=detailG(col1(L.rock,pN,dq,5.17),1.03);
        const floor=detailG(col1(L.gravel,pN,dq,1.13),.84);
        const top=smoothstep(35,46,h.add(n1.mul(4.5)));
        const band=sin(h.mul(3.8).add(n2.mul(9))).mul(.092).add(.92);
        const karst=mix(vec3(.147,.162,.138),vec3(.461,.424,.323),smoothstep(.02,.74,slope.add(n2.mul(.31))));
        const bed=mix(karst.mul(band),vec3(.178,.197,.071),top.mul(.74));
        const fault=col1(L.strata,select(useZH,qZH,qSH),select(useZH,dZH,dSH),10.7);
        const vein=mix(chalk,detail(fault,1.08),smoothstep(.28,.81,slope));
        const drip=sin(h.mul(1.43).add(n2.mul(6))).mul(.15).add(.93);
        const shadow=smoothstep(.17,.56,pk.b).mul(.43).add(.51);
        alb.assign(mix(alb,bed.mul(vein).mul(floor.mul(.53).add(.47)).mul(drip).mul(shadow),marble));
      });
      If(sinter.greaterThan(ON),()=>{
        const grain=detailG(col1(L.dry,pN,dq,2.34),.78);
        const bed=h.add(n2.mul(.23)).add(n3f.mul(.09));
        const run=sin(bed.mul(9.2)).mul(.075).add(.98);
        const lip=smoothstep(0,.92,SH.bank.add(SH.beach).add(n2.mul(.38)));
        const chalk=mix(vec3(.632,.548,.399),vec3(.429,.195,.051),lip);
        const algae=mix(chalk,vec3(.048,.245,.214),smoothstep(.18,1.48,depthBed));
        alb.assign(mix(alb,algae.mul(grain).mul(run),sinter));
      });
      If(ice.greaterThan(ON),()=>{
        const frost=detailG(col1(L.snow,pN,dq,3.29),.92);
        const blue=smoothstep(.14,1.02,slope.add(n2.mul(.48)));
        const air=sin(h.mul(2.45).add(z.mul(.39)).add(n2.mul(11))).mul(.094).add(.93);
        const clear=mix(vec3(.303,.603,.717),vec3(.051,.248,.333),blue);
        const drift=smoothstep(-.26,.19,n1.add(n2.mul(.6)).add(n3f.mul(.27)).sub(blue));
        alb.assign(mix(alb,mix(clear.mul(air),vec3(.739,.802,.873),drift).mul(frost),ice));
      });
      If(arid.greaterThan(.48).and(abs(s.sub(keels.s)).lessThan(669)).and(z.greaterThan(490)),()=>{
        const core=smoothstep(475,662,z).mul(float(1).sub(smoothstep(446,651,abs(s.sub(keels.s)))));
        const seam=h.sub(s.sub(keels.s).mul(.043)).sub(z.sub(keels.z).mul(.018)).add(n2.mul(.68));
        const bed=sin(seam.mul(1.23)).mul(.076).add(sin(seam.mul(.46)).mul(.19));
        const chalk=smoothstep(.53,.96,sin(seam.mul(.42).add(n1.mul(1.65))));
        const clay=mix(vec3(.376,.118,.046),vec3(.66,.342,.169),chalk);
        const dust=detailG(col1(L.gravel,pN,dq,1.5),.74);
        alb.assign(mix(alb,clay.mul(dust).mul(bed.add(1)),core.mul(smoothstep(262,287,seam)).mul(.66)));
      });
      return alb.mul(vari.mul(lee.mul(-.174).add(.28)).add(1));
    })();
    const kd = smoothstep(700.0, 40.0, dist).mul(1.1);
    const detailNormal = Fn(() => {
      const nd = vec3(0, 0, 1).toVar();
      If(kd.greaterThan(ON), () => {
        nd.assign(nrm1(L.grass, pN, dq, 4.0));
        If(chalk.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.gravel,pN,dq,1.85),chalk));});
        If(dryW.greaterThan(ON), () => {
          const dn = nrm1(L.dry, pN, dq, 4.0).toVar();
          If(terr.greaterThan(ON), () => { const CW = canyonGround(n1, n2, n3f, wet, slope); dn.assign(mix(dn, mix(mix(nrm1(L.gravel, rot(pN).add(0.21), vec4(rot(dq.xy), rot(dq.zw)), 3.2), nrm1(L.sand, pN.add(0.53), dq, 3.6), CW.drift), dn, CW.crust), terr)); });
          const rib=cos(ripplePhase).mul(.173).add(cos(ripplePhase.mul(2)).mul(.062)).mul(ripple);
          dn.assign(mix(dn,vec3(dn.xy.mul(.43),1),lee).add(vec3(.943,.333,0).mul(rib)));
          nd.assign(mix(nd, dn, dryW));
          If(crust.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.dry,pN,dq,1.6),crust.mul(.64)));});
        });
        If(max(woodW,ride).greaterThan(ON), () => { nd.assign(mix(nd, nrm1(L.forest, pN, dq, 3.0), max(woodW,ride))); });
        If(substrate.x.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.gravel,pN,dq,2.19),substrate.x));});
        If(gravelW.greaterThan(ON), () => { nd.assign(mix(nd, nrm1(L.gravel, pN, dq, 2.5), gravelW)); });
        If(rockW.greaterThan(ON), () => {
          const side = select(useZH, nrm1(L.rock, qZH, dZH, 8.0), nrm1(L.rock, qSH, dSH, 8.0)).toVar();
          If(terr.greaterThan(ON), () => { side.assign(mix(side, select(useZH, nrm1(L.strata, qZH, dZH, 11.0), nrm1(L.strata, qSH, dSH, 11.0)), terr)); });
          nd.assign(mix(nd, mix(nrm1(L.rock, pN, dq, 8.0), side, sideW), rockW));
        });
        If(shoreW.greaterThan(ON), () => { nd.assign(mix(nd, nrm1(L.sand, pN, dq, 3.0), shoreW)); });
        If(ashlar.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.rock,pN,dq,3.6),ashlar));});
        If(grit.greaterThan(ON),()=>{
          const c=nrm1(L.gravel,chips,chipD,.97);
          nd.assign(normalize(nd.add(vec3(c.x.mul(.8).add(c.y.mul(.6)),c.y.mul(.8).sub(c.x.mul(.6)),0).mul(grit).mul(.69))));
        });
        If(snowW.greaterThan(ON), () => { nd.assign(mix(nd, nrm1(L.snow, pN, dq, 5.0), snowW)); });
        // the ground photographs' bumps fade sooner than the rock's, like their colour
        nd.assign(mix(vec3(0, 0, 1), nd, mix(smoothstep(380.0, 80.0, dist), float(1).sub(smoothstep(80,330,dist)), rockW)));
      });
      return nd;
    })();
    // Large-scale sky occlusion survives the shadow cascade and costs no
    // extra fetch: the two means are already shared with the meadow shader.
    const shelter=smoothstep(.02,.39,float(.5).sub(pk.b)).mul(.34)
      .add(smoothstep(.03,.45,float(.5).sub(pk.a)).mul(.24));
    // A separate heel and forefoot, with a raised lip of displaced grain.
    // The terrain already accounts for the bank, leeward sand and snowline.
    const soft=max(max(snowW,lee.mul(crust.oneMinus())),max(shoreW,max(SH.wetBand,SH.bank.mul(.66))));
    const tread=Fn(()=>{
      const pressed=float(0).toVar(),rim=float(0).toVar();
      If(dist.lessThan(17).and(soft.greaterThan(.1)),()=>{
        Loop(traces.prints.length,({i})=>{
          const stamp=(soles as any).element(i),age=uTime.sub(stamp.w),d=pN.sub(stamp.xy);
          const ds=d.x.sub(d.x.div(CIRC).round().mul(CIRC));
          If(age.lessThan(80).and(age.greaterThanEqual(0)).and(max(ds.abs(),d.y.abs()).lessThan(.21)),()=>{
            const c=cos(stamp.z),v=sin(stamp.z),x=ds.mul(c).add(d.y.mul(v)),y=d.y.mul(c).sub(ds.mul(v));
            const toe=length(vec2(x.sub(.062).div(.091),y.div(.057)));
            const heel=length(vec2(x.add(.094).div(.056),y.div(.046)));
            const cleft=length(vec2(x.div(.104),y.abs().sub(.043).sub(x.mul(.11)).div(.033)));
            const f=select(stamp.z.greaterThan(6),cleft,min(toe,heel)),keep=smoothstep(38,80,age).oneMinus();
            pressed.assign(max(pressed,smoothstep(.62,1.13,f).oneMinus().mul(keep)));
            rim.assign(max(rim,smoothstep(.02,.25,f.sub(1.13).abs()).oneMinus().mul(keep)));
          });
        });
      });
      return float(1).add(rim.mul(.21).sub(pressed.mul(.51)).mul(soft).mul(smoothstep(7,17,dist).oneMinus()));
    })();
    const alb = albedo.mul(float(1).sub(shelter)).mul(tread);
    // A moving, low-frequency penumbra breaks up broad sunlit slopes.
    const cloud=texture(noiseTex,pN.div(1820).add(vec2(uTime.mul(.0016),.162))).level(float(0)).g;
    const shaded=alb.mul(contacts.factor(positionWorld,dist));
    terrainMat.colorNode = shaded.mul(mix(1,.694,smoothstep(.44,.76,cloud)));
    const midN = nz4(pN.mul(0.12 / 8)).a.mul(0.12).mul(lee.mul(-.93).add(1));
    // slope of the fine relief, by central differences over 0.7 m
    const E = 0.7;
    const rdx = detailN(pN.add(vec2(E, 0))).sub(detailN(pN.sub(vec2(E, 0)))).mul(vAmp.div(2 * E));
    const rdz = detailN(pN.add(vec2(0, E))).sub(detailN(pN.sub(vec2(0, E)))).mul(vAmp.div(2 * E));
    // A dune's long, very smooth ramps carry light much farther than
    // the gravel ripples in a trough. Keep relief coherent at distance.
    const grain=lee.mul(-.91).add(1),edge=slip.mul(lee).mul(.18).add(1);
    const nS = normalize(vec3(gx.mul(edge).add(rdx.mul(grain)).negate().add(detailNormal.x.div(detailNormal.z.max(.2)).mul(kd)).add(midN),
      1,gz.mul(edge).add(rdz.mul(grain)).negate().add(detailNormal.y.div(detailNormal.z.max(.2)).mul(kd)).sub(midN)));
    const fr = frame(s);
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    terrainMat.normalNode = transformNormalToView(nW);
    terrainMat.roughnessNode = mix(mix(float(0.92), float(0.5), snowW),float(.34),ice).mul(mix(float(1), float(0.75), smoothstep(10.0, 13.0, flow))).mul(float(1).sub(SH.wetBand.mul(0.45)));
    terrainMat.metalnessNode = float(0);
    // ambient: sky above (blue by day, the lit arch at night) and ground bounce; the analytic
    // ring shadow says whether this point sees the day
    const P = bend(s, h.add(2), z);
    const day = shadowFn({ P, L: uSun });
    const upness = dot(nW, fr.up).mul(0.5).add(0.5);
    // seen from afar at night a village is a soft cluster of warm light (its windows are
    // smaller than a pixel there); up close the houses themselves carry the light
    const villGlow = vec3(1.0, 0.55, 0.22).mul(VG.m.a).mul(float(1).sub(day)).mul(smoothstep(250.0, 1500.0, dist).mul(0.35));
    const reedGlow = Fn(() => {
      const g = vec3(0).toVar();
      If(day.lessThan(0.99).and(rg.a.greaterThan(0.15)), () => { g.assign(vec3(1.0, 0.5, 0.14).mul(reedZone(h, texture(wTex, uvS).level(float(0)).r, rg.a, pN)).mul(float(1).sub(day)).mul(smoothstep(35.0, 120.0, dist)).mul(0.035)); });
      return g;
    })();
    terrainMat.emissiveNode = shaded.mul(ambient(day, upness, uSunE).add(lampLight(P, day))).add(villGlow).add(reedGlow);
  }
  // The height field behind the viewer is needed only in the sun passes.
  const eyeTiles=makeTileGeom(),eyeData=new Float32Array(MAX_TILES*4);
  const eyeAttr=new THREE.InstancedBufferAttribute(eyeData,4);eyeTiles.setAttribute('tile',eyeAttr);
  const terrain=new THREE.Mesh(eyeTiles,terrainMat),caster=new THREE.Mesh(tGeom,terrainMat);
  terrain.frustumCulled=false;terrain.receiveShadow=true;
  caster.frustumCulled=false;caster.castShadow=true;caster.layers.set(SUN_LAND);
  const sunTiles=makeTileGeom(),sunData=new THREE.InstancedBufferAttribute(new Float32Array(MAX_TILES*4),4);
  sunTiles.setAttribute('tile',sunData);
  const localCaster=new THREE.Mesh(sunTiles,terrainMat);
  localCaster.layers.set(SUN_NEAR);localCaster.castShadow=true;localCaster.frustumCulled=false;
  scene.add(terrain,caster,localCaster);

  // A second ground sample for the two thin roofs. Only shade roots on
  // the upper side of the lip; the cave floor must stay bare underneath.
  // Keep this separate from the 3.6 M-cell ground and the screen shader.
  const roofs=masonry.strata.filter(q=>q.origin===garden||q.origin===vault);
  const roofW=Math.max(...roofs.map(q=>q.cols)),roofH=roofs.reduce((n,q)=>n+q.rows,0);
  const upperData=new Float32Array(roofW*roofH*2);
  let row=0;
  const shelves=roofs.map(q=>{
    const offset=row;
    for(let j=0;j<q.rows;j++)for(let i=0;i<q.cols;i++){
      const p=q.vertices[j*q.cols+i],k=((j+offset)*roofW+i)*2;
      upperData[k]=p.high;
      upperData[k+1]=Math.min(1,Math.max(0,p.edge-.63),q.origin===garden?Math.max(0,Math.abs(p.z)-4.9):1);
    }
    row+=q.rows;
    return {q,offset};
  });
  const roofSoil=tex(upperData,roofW,roofH,THREE.RGFormat,THREE.FloatType,false);
  /** Where grass grows, and what kind: the rules shared by grass blades and wildflowers. */
  const meadowAt = (gS: any, gZ: any) => {
    const hG0 = texture(hTex, stripUV(gS, gZ)).level(float(0)).r;
    const hG = hG0.add(detailAmp(vec2(gS, gZ), hG0).mul(detailN(vec2(gS, gZ))));   // grass is only drawn on full-detail tiles
    const wG = texture(wTex, stripUV(gS, gZ)).level(float(0)).r;
    const e2 = DX;
    const gxG = texture(hTex, stripUV(gS.add(e2), gZ)).level(float(0)).r.sub(texture(hTex, stripUV(gS.sub(e2), gZ)).level(float(0)).r).div(2 * e2);
    const gzG = texture(hTex, stripUV(gS, gZ.add(e2))).level(float(0)).r.sub(texture(hTex, stripUV(gS, gZ.sub(e2))).level(float(0)).r).div(2 * e2);
    const slopeG = length(vec2(gxG, gzG));
    const rgG = texture(rTex, stripUV(gS, gZ)).level(float(0));
    const cover=texture(fTex,stripUV(gS,gZ)).level(float(0));
    const flowG=cover.r.mul(255/12);
    const nG = mx_noise_float(vec2(gS, gZ).mul(0.05)), nG2 = mx_noise_float(vec2(gS, gZ).mul(0.4));
    const SHg = shoreAt(gS, gZ, hG, slopeG, smoothstep(4.0, 11.0, flowG),rgG.a);
    // the same rules as the ground materials: no grass on rock, sand, snow, water or bare dry ground
    const wood=texture(forTex,stripUV(gS,gZ)).level(float(0));
    const throatBank=smoothstep(163,198,abs(gS.sub(vault.s))).mul(smoothstep(69,31,abs(gZ.sub(vault.z))))
      .mul(smoothstep(249,212,abs(gS.sub(vault.s))));
    const limestoneTufts=throatBank.mul(smoothstep(.09,.36,slopeG));
    const snowLineG = float(400).sub(rgG.g.mul(150));
    let dens: any = float(1)
      .mul(float(1).sub(chalkAt(gS,hG))).mul(smoothstep(0.75, 0.45, slopeG).max(limestoneTufts.mul(smoothstep(1.21,.61,slopeG)))).mul(float(1).sub(SHg.beach)).mul(float(1).sub(SHg.bank.mul(0.7))).mul(smoothstep(0.1, 0.5, SHg.above)).mul(smoothstep(snowLineG, snowLineG.sub(30), hG))
      .mul(smoothstep(0.85, 0.55, rgG.r.add(nG.mul(0.3)))).mul(step(wG, hG.sub(0.2)))
      .mul(smoothstep(-0.75, -0.1, nG.add(nG2.mul(0.35))))
      .mul(float(1).sub(wood.r.mul(.75))).mul(float(1).sub(wood.g.mul(limestoneTufts.mul(-.84).add(1)))).mul(float(1).sub(wood.b.mul(.85)));
    const wetG = smoothstep(4.0, 11.0, flowG);
    // villages: no grass on lanes or under roofs, worn yards; wheat stands in rows, greens
    // are short, ploughed land is bare
    const VGg = villageAt(gS, gZ, true);
    const gType = VGg.code.div(64).floor(), inField = VGg.m.b.greaterThan(0.5);
    const rowsG = cropRows(vec2(gS, gZ), VGg.code, VGg.vi);
    const wheat = inField.and(gType.equal(1)), greens = inField.and(gType.equal(2));
    dens = select(inField, select(wheat, smoothstep(0.25, 0.55, rowsG), select(greens, smoothstep(0.45, 0.75, rowsG).mul(0.9), float(0))).mul(step(wG, hG.sub(0.2))), dens);
    dens = dens.mul(step(cover.g,.12)).mul(smoothstep(.8,2.6,float(HW).sub(abs(gZ)))).mul(float(1).sub(VGg.m.r)).mul(float(1).sub(VGg.m.a)).mul(float(1).sub(VGg.m.g.mul(0.3)));
    // The three isolated works stand outside the town planting masks.
    const clear=(s:number,z:number,w:number,l:number)=>step(1,max(abs(gS.sub(s)).div(w),abs(gZ.sub(z)).div(l)));
    dens=dens.mul(clear(1690,-1170,7.6,30)).mul(clear(11418,-467,10,20)).mul(clear(13500,-372,8,61));
    dens=dens.mul(clear(1500,-517,4.35,36)).mul(clear(1447.2,-510,2.86,46)).mul(clear(1552.8,-510,2.86,46));
    const bed=vec2(hG,dens).toVar();
    for(const {q,offset} of shelves){
      const p=vec2(gS.sub(q.origin.s),gZ.sub(q.origin.z)).div(q.step);
      If(abs(p.x).lessThan(q.cols/2-1).and(abs(p.y).lessThan(q.rows/2-1)),()=>{
        const uv=p.add(vec2(q.cols/2,q.rows/2+offset)).div(vec2(roofW,roofH));
        const top=texture(roofSoil,uv).level(float(0)).rg;
        If(top.y.greaterThan(0).and(top.x.greaterThan(hG)),()=>{
          const turf=top.y.mul(smoothstep(-.74,.25,nG.add(nG2.mul(.41)))).mul(q.origin===garden?.72:.94);
          bed.assign(vec2(top.x.sub(.044),turf));
        });
      });
    }
    return { hG:bed.x, gxG, gzG, slopeG, dens:bed.y, wheat, greens, inField, wetG, rgG, nG, nG2 };
  };

  // ---- grass: instanced tufts on grids that follow the camera, in two layers: full tufts
  // (six bent blades) within about 20 m, simple ones (three flat blades, coarser grid) to 50 m ----
  const GSP = 0.3;                                   // the base cell; flowers and reeds key off it too
  const uGrassCell = uniform(new THREE.Vector2()), uGrassFade = uniform(1);
  const grassMeshes: THREE.Mesh[] = [], grassComputes: any[] = [];
  /** one tuft 1 m tall: BL blades fanned outward, SEG segments each, width scaled by wk */
  const tuftGeometry = (BL: number, SEG: number, wk: number) => {
    const bp: number[] = [], bi: number[] = [];
    for (let b = 0; b < BL; b++) {
      const base = bp.length / 3, ang = b / BL * Math.PI * 2 + (b % 2) * 0.4, ca = Math.cos(ang), sa = Math.sin(ang);
      const ox = ca * 0.06, oz = sa * 0.06, lean = 0.12 + 0.07 * (b % 3), w0 = (0.04 + 0.015 * (b % 2)) * wk, hb = 0.6 + 0.4 * ((b * 7) % 6) / 5;
      for (let k = 0; k < SEG; k++) {
        const y = k / SEG, w = w0 * (1 - y * 0.85), l = lean * y * y;
        // blade plane faces sideways to its lean direction
        bp.push(ox + ca * l - sa * w / 2, y * hb, oz + sa * l + ca * w / 2, ox + ca * l + sa * w / 2, y * hb, oz + sa * l - ca * w / 2);
      }
      bp.push(ox + ca * lean * 1.1, hb * 1.04, oz + sa * lean * 1.1);
      for (let k = 0; k + 1 < SEG; k++) { const a2 = base + k * 2; bi.push(a2, a2 + 1, a2 + 2, a2 + 1, a2 + 3, a2 + 2); }
      const t = base + (SEG - 1) * 2; bi.push(t, t + 1, t + 2);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    g.setIndex(bi);
    return g;
  };
  // Everything that is the same for a whole tuft (where it stands, how tall, its colour, whether
  // the ring shades it) is worked out once per tuft per frame in a compute pass and read by the
  // vertex shader, instead of in every vertex.
  const grassLayer = (N: number, SP: number, geo: THREE.InstancedBufferGeometry, rIn: number, rOut: number, hk: number) => {
    const NT = N * N; geo.instanceCount = NT;
    const gA = instancedArray(NT, 'vec4'), gB = instancedArray(NT, 'vec4'), gC = instancedArray(NT, 'vec4');
    const camCell = uGrassCell.mul(GSP / SP).round();
    const cellOf = (idx: any) => { const i = float(idx); return vec2(i.mod(N), i.div(N).floor()).sub(N / 2).add(camCell); };
    const rnd = (cell: any) => ({ r1: hash(cell.x.mul(127.1).add(cell.y.mul(311.7))), r2: hash(cell.x.mul(269.5).add(cell.y.mul(183.3))), r3: hash(cell.x.mul(419.2).add(cell.y.mul(371.9))) });
    grassComputes.push(Fn(() => {
      const cell = cellOf(instanceIndex), { r1, r2, r3 } = rnd(cell);
      const gs = cell.add(vec2(r1, r2)).mul(SP), gS = gs.x, gZ = gs.y;
      const { hG, gxG, gzG, dens: dens0, wheat, greens, wetG, rgG, nG2 } = meadowAt(gS, gZ);
      const dCam = length(gs.sub(uGrassCell.mul(GSP)));
      const dens = dens0.mul(smoothstep(rOut, rOut * 0.72, dCam)).mul(rIn > 0 ? smoothstep(rIn - 3, rIn + 3, dCam) : float(1)).mul(uGrassFade);
      const height = dens.mul(hk).mul(select(wheat, float(0.85).add(r3.mul(0.25)), select(greens, float(0.25).add(r3.mul(0.1)), float(0.3).add(r3.mul(0.3)).add(wetG.mul(0.35)).mul(float(0.75).add(nG2.mul(0.45))))));
      const width = dens.mul(float(0.9).add(r1.mul(0.5)));
      let baseCol: any = select(wheat, vec3(0.34, 0.26, 0.09), select(greens, vec3(0.05, 0.10, 0.025), mix(mix(vec3(0.07, 0.11, 0.03), vec3(0.035, 0.085, 0.02), wetG), vec3(0.22, 0.18, 0.08), rgG.r.mul(0.8))));
      // the ground's dry and lush patches (terrain albedo) carry into the blades
      const hueG = smoothstep(0.3, 0.7, texture(noiseTex, vec2(gS, gZ).div(26).add(0.11)).level(float(0)).g);
      baseCol = baseCol.mul(select(wheat.or(greens), vec3(1), mix(vec3(1.2, 1.05, 0.74), vec3(0.84, 1.05, 0.84), hueG).mul(meadowTint(gS, gZ, rgG.r, rgG.g, wetG, undefined, { gz: gzG, h: hG, slope: length(vec2(gxG, gzG)) })))).mul(float(0.85).add(r3.mul(0.3)));
      const dayG = shadowFn({ P: bend(gS, hG.add(1), gZ), L: uSun });
      gA.element(instanceIndex).assign(vec4(hG, height, width, dayG));
      gB.element(instanceIndex).assign(vec4(baseCol, r2));
      gC.element(instanceIndex).assign(vec4(gxG, gzG, gS, gZ));
    })().compute(NT));
    // Lambert: a blade field reads as a soft diffuse surface
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const A4 = gA.element(instanceIndex), B4 = gB.element(instanceIndex), C4 = gC.element(instanceIndex);
    const hG = A4.x, height = A4.y, width = A4.z, gxG = C4.x, gzG = C4.y, gS = C4.z, gZ = C4.w;
    // blade frame in strip space: facing a random direction, bent by a gentle gust field
    const ang = B4.w.mul(6.2832);
    const ca = cos(ang), sa = sin(ang);
    const pl = positionGeometry;
    const gust = blown(gS,gZ,uTime);
    const bend2 = pl.y.mul(pl.y).mul(gust.mul(0.3).add(0.05)).mul(height);
    const lx = pl.x.mul(width), lz = pl.z.mul(width), ly = pl.y.mul(height);
    // the tuft turned to a random heading, all of it pushed down-wind (along +s) by the gusts
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(bend2), dZ = sa.mul(lx).add(ca.mul(lz)).add(bend2.mul(0.3));
    const sP = gS.add(dS), zP = gZ.add(dZ), hP = hG.add(ly).sub(0.03);
    m.positionNode = bend(sP, hP, zP);
    (m as any).receivedShadowPositionNode = varying(bend(sP, hP, zP), 'vWorldG' + N);
    // lit as if facing up (a blade field reads as a soft surface), darker at the root
    const frG = frame(gS);
    const nUp = normalize(fr2(frG, vec3(gxG.negate().mul(0.5).add(ca.mul(0.25)), 1, gzG.negate().mul(0.5).add(sa.mul(0.25)))));
    m.normalNode = transformNormalToView(varying(nUp, 'vNG' + N));
    const baseCol = B4.xyz;
    const colG = mix(baseCol.mul(0.45), baseCol.mul(vec3(1.25, 1.2, 1.0)).add(vec3(0.02, 0.02, 0.0)), pl.y.div(1.05));
    m.colorNode = varying(colG, 'vColG' + N);
    m.emissiveNode = varying(colG.mul(ambient(A4.w, float(0.85), uSunE).add(lampLight(positionWorld, A4.w))), 'vAmbG' + N);
    const mesh = new THREE.Mesh(geo, m);
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    scene.add(mesh); grassMeshes.push(mesh);
  };
  grassLayer(112, GSP, tuftGeometry(5, 2, 1.1), 0, 16.5, 1);
  grassLayer(156, 0.55, tuftGeometry(3, 1, 1.9), 12.5, 42, 0.95);
  const grassMesh = grassMeshes[0];

  // ---- wildflowers near the camera: one flower per cell of a finer grid, shown where the
  // flower field and the grass rules agree ----
  const FN = 114, FSP = 0.45;                       // 58 m across
  let flowerMesh: THREE.Mesh;
  {
    // stem (camera-facing strip), a head disc, and a camera-facing head card for driftseed puffs
    const fp: number[] = [], fq: number[] = [], fi: number[] = [];
    const quad = (part: number) => {
      const b = fp.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { fp.push(u - 0.5, part === 0 ? v : 1, v - 0.5); fq.push(u, v, part); }
      fi.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    quad(0); quad(1); quad(2);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    g.setAttribute('fq', new THREE.Float32BufferAttribute(fq, 3));
    g.setIndex(fi); g.instanceCount = FN * FN;
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const i = float(instanceIndex);
    const camCell = uGrassCell.mul(GSP / FSP).round();
    const cell = vec2(i.mod(FN), i.div(FN).floor()).sub(FN / 2).add(camCell);
    const r1 = hash(cell.x.mul(157.3).add(cell.y.mul(291.1))), r2 = hash(cell.x.mul(311.9).add(cell.y.mul(117.7))), r3 = hash(cell.x.mul(73.1).add(cell.y.mul(433.3)));
    const gs = cell.add(vec2(r1, r2).mul(0.9)).mul(FSP), gS = gs.x, gZ = gs.y;
    // the flower field first (two cheap lookups); the full grass rules only where it says yes
    const rgF = texture(rTex, stripUV(gS, gZ)).level(float(0));
    const wetF = smoothstep(4.0, 11.0, texture(fTex, stripUV(gS, gZ)).level(float(0)).r.mul(255 / 12));
    const FF = flowerField(gs, rgF.g, rgF.r, wetF);
    const camS = uGrassCell.mul(GSP);
    const toCam = gs.sub(camS), dC = length(toCam);
    const fade = smoothstep(FN * FSP * 0.5, FN * FSP * 0.36, dC).mul(uGrassFade);
    const pre = step(r3, FF.dens.mul(0.9)).mul(fade);
    const gated = Fn(() => {
      const r = vec2(0, 0).toVar();
      If(pre.greaterThan(0.5), () => {
        const M = meadowAt(gS, gZ);
        r.assign(vec2(M.hG, step(0.35, M.dens).mul(select(M.inField, float(0), float(1)))));
      });
      return r;
    })();
    const M = { hG: gated.x };
    // a drift is never solid: about every other cell inside it holds a flower
    const on = pre.mul(gated.y);
    const sp = FF.sp, isSeed = sp.equal(5);
    const hgt = select(isSeed, float(0.75), select(sp.equal(3), float(0.5), select(sp.equal(2), float(0.26), float(0.34)))).mul(float(0.8).add(r1.mul(0.45))).mul(on);
    const rad = select(isSeed, float(0.065), select(sp.equal(3), float(0.06), select(sp.equal(0), float(0.04), float(0.034))))
      .max(dC.mul(uPx).mul(0.9)).mul(on);                       // never smaller than about a pixel
    const pl = positionGeometry, q = attribute('fq', 'vec3'), part = q.z;
    const dir = toCam.div(dC.max(0.01)), perp = vec2(dir.y.negate(), dir.x);
    const gust = blown(gS,gZ,uTime);
    const lean = vec2(r2.sub(0.5), r1.sub(0.5)).mul(0.25).add(vec2(gust.mul(0.12), gust.mul(0.03))).mul(hgt);
    const stemW = float(0.007).max(dC.mul(uPx).mul(0.7)).mul(on);
    const tilt = vec2(r1.sub(0.5), r3.sub(0.5)).mul(1.1);
    // stem: bends toward its lean (more at the top); head disc: tilted; card: faces the camera
    const yS = pl.y;
    const stemOff = perp.mul(pl.x.mul(stemW)).add(lean.mul(yS.mul(yS)));
    const discOff = vec2(pl.x, pl.z).mul(rad.mul(2)).add(lean);
    const cardOff = perp.mul(pl.x.mul(rad.mul(2))).add(lean);
    const off = select(part.equal(0), stemOff, select(part.equal(1), discOff, cardOff));
    const dh = select(part.equal(0), yS.mul(hgt), select(part.equal(1), hgt.add(dot(vec2(pl.x, pl.z), tilt).mul(rad.mul(2))),
      hgt.add(pl.z.mul(rad.mul(2))).mul(select(isSeed, float(1), float(0)))));
    const keep = select(part.equal(2), select(isSeed, float(1), float(0)), float(1));
    const sP = gS.add(off.x.mul(keep)), zP = gZ.add(off.y.mul(keep)), hP = M.hG.add(dh.mul(keep)).sub(0.02);
    m.positionNode = bend(sP, hP, zP);
    (m as any).receivedShadowPositionNode = varying(bend(sP, hP, zP), 'vWorldF');
    const frF = frame(gS);
    m.normalNode = transformNormalToView(varying(normalize(fr2(frF, vec3(tilt.x.negate().mul(0.5), 1, tilt.y.negate().mul(0.5)))), 'vNF'));
    // petals cut from the disc in the fragment shader
    const uvF: any = varying(q.xy, 'vUvF'), partF: any = varying(part, 'vPartF'), spF: any = varying(sp, 'vSpF');
    const c = uvF.sub(0.5), d = length(c).mul(2), a: any = mx_atan2(c.y, c.x);
    const nPet = select(spF.equal(0), float(13), select(spF.equal(3), float(4), select(spF.equal(2), float(6), float(5))));
    const petal = float(0.5).add(pow(abs(cos(a.mul(nPet).mul(0.5))), float(0.7)).mul(0.5));
    const puff = float(0.82).add(sin(a.mul(11)).mul(0.07)).add(sin(a.mul(23)).mul(0.05));
    const isSeedF = spF.equal(5);
    const headMask = select(isSeedF, d.lessThan(puff), d.lessThan(petal));
    (m as any).maskNode = select(partF.equal(0), d.greaterThan(-1), headMask);
    const eye = d.lessThan(select(spF.equal(3), float(0.3), float(0.26)));
    let headCol: any = select(eye, pick(spF, FLOWER_EYE), pick(spF, FLOWER_PETAL).mul(d.mul(0.35).add(0.7)));
    // driftseed: a pale puff over purple bracts
    headCol = select(isSeedF, mix(pick(spF, FLOWER_EYE), pick(spF, FLOWER_PETAL), smoothstep(0.2, 0.45, uvF.y).max(select(partF.equal(1), float(1), float(0)))), headCol);
    const stemCol = vec3(0.045, 0.085, 0.022);
    const colF = select(partF.equal(0), stemCol.mul(uvF.y.mul(0.6).add(0.5)), headCol);
    m.colorNode = colF;
    const dayF = varying(shadowFn({ P: bend(gS, M.hG.add(1), gZ), L: uSun }), 'vDayF');
    m.emissiveNode = colF.mul(ambient(dayF, float(0.85), uSunE));
    flowerMesh = new THREE.Mesh(g, m);
    flowerMesh.frustumCulled = false; flowerMesh.receiveShadow = true;
    scene.add(flowerMesh);
  }

  // ---- lamp-reeds (docs/WORLD.md): stands of tall reeds along marsh and lake shallows whose
  // seed heads hold an amber light at night. Near the camera as geometry; beyond, the shore
  // itself carries a faint glow (reedZone in the terrain shader) ----
  const RN = 88, RSP = 0.6;                        // 66 m across
  let reedMesh: THREE.Mesh;
  {
    const rp: number[] = [], rq: number[] = [], ri: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[], part: number) => {
      const k = rp.length / 3; rp.push(...a, ...b, ...c, ...d);
      rq.push(0, 0, part, 1, 0, part, 1, 1, part, 0, 1, part); ri.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    // three leaves bowing outward (two segments each), one stalk and its seed head (crossed)
    for (let b = 0; b < 3; b++) {
      const a = b / 3 * Math.PI * 2 + 0.4, ca = Math.cos(a), sa = Math.sin(a), hb = 0.75 + 0.1 * b, w = 0.04;
      const P = (y: number, side: number) => { const l = 0.18 * y * y; return [ca * l - sa * w * side * (1 - y), y * hb, sa * l + ca * w * side * (1 - y)]; };
      quad(P(0, -1), P(0, 1), P(1, 1), P(1, -1), 0);
    }
    for (const [cx, cz] of [[1, 0], [0, 1]]) {
      const w = 0.006;
      quad([-cx * w, 0, -cz * w], [cx * w, 0, cz * w], [cx * w, 1, cz * w], [-cx * w, 1, -cz * w], 1);
      const hw = 0.022;
      quad([-cx * hw, 0.8, -cz * hw], [cx * hw, 0.8, cz * hw], [cx * hw, 0.95, cz * hw], [-cx * hw, 0.95, -cz * hw], 2);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    g.setAttribute('rq', new THREE.Float32BufferAttribute(rq, 3));
    g.setIndex(ri); g.instanceCount = RN * RN;
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const i = float(instanceIndex);
    const camCell = uGrassCell.mul(GSP / RSP).round();
    const cell = vec2(i.mod(RN), i.div(RN).floor()).sub(RN / 2).add(camCell);
    const r1 = hash(cell.x.mul(127.9).add(cell.y.mul(331.3))), r2 = hash(cell.x.mul(271.1).add(cell.y.mul(97.7))), r3 = hash(cell.x.mul(53.3).add(cell.y.mul(413.9)));
    const gs = cell.add(vec2(r1, r2).mul(0.95)).mul(RSP), gS = gs.x, gZ = gs.y;
    const hR = texture(hTex, stripUV(gS, gZ)).level(float(0)).r, wR = texture(wTex, stripUV(gS, gZ)).level(float(0)).r;
    const basins = texture(rTex, stripUV(gS, gZ)).level(float(0)).a;
    const pierClear=max(abs(gS.sub(22500)).div(4.2),abs(gZ.add(112)).div(52));
    const yardClear=max(abs(gS.sub(22500)).div(25),abs(gZ.add(105)).div(37));
    const zone = reedZone(hR, wR, basins, gs).mul(step(1,min(pierClear,yardClear)));
    const dC = length(gs.sub(uGrassCell.mul(GSP)));
    const fade = smoothstep(RN * RSP * 0.5, RN * RSP * 0.36, dC).mul(uGrassFade);
    const on = step(r3, zone.mul(1.1)).mul(fade);
    const hgt = float(1.7).add(r1.mul(1.1)).mul(on), wid = float(0.9).add(r2.mul(0.5)).mul(on);
    const pl = positionGeometry, q = attribute('rq', 'vec3'), part = q.z;
    const ang = r3.mul(40.0), ca = cos(ang), sa = sin(ang);
    const sway = blown(gS,gZ,uTime);
    const bendR = pl.y.mul(pl.y).mul(sway.mul(0.12).add(0.03)).mul(hgt);
    const lx = pl.x.mul(wid).mul(select(part.equal(0), hgt, float(1))), lz = pl.z.mul(wid).mul(select(part.equal(0), hgt, float(1)));
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(bendR), dZ = sa.mul(lx).add(ca.mul(lz)).add(bendR.mul(0.3));
    // they stand in the shallows: rooted on the bed, not on the water surface
    const sP = gS.add(dS), zP = gZ.add(dZ), hP = hR.add(pl.y.mul(hgt)).sub(0.05);
    m.positionNode = bend(sP, hP, zP);
    (m as any).receivedShadowPositionNode = varying(bend(sP, hP, zP), 'vWorldR');
    const frR = frame(gS);
    m.normalNode = transformNormalToView(varying(normalize(fr2(frR, vec3(ca.mul(0.3), 1, sa.mul(0.3)))), 'vNR'));
    const qF: any = varying(vec3(q.x, pl.y, part), 'vQR');
    // the head: a rounded club
    const hy = qF.y.sub(0.875).div(0.075), hx = qF.x.sub(0.5).mul(2);
    (m as any).maskNode = select(qF.z.greaterThan(1.5), hx.mul(hx).add(hy.mul(hy).pow(4)).lessThan(1.0), qF.z.greaterThan(-1));
    const leafC = mix(vec3(0.05, 0.075, 0.025), vec3(0.15, 0.15, 0.06), qF.y).mul(r2.mul(0.3).add(0.85));
    const headC = vec3(0.13, 0.075, 0.035);
    const colR = select(qF.z.greaterThan(1.5), headC, leafC);
    m.colorNode = colR;
    const dayR: any = varying(shadowFn({ P: bend(gS, hR.add(1.5), gZ), L: uSun }), 'vDayR');
    const flick = sin(uTime.mul(0.9).add(r1.mul(30))).mul(0.2).add(0.8);
    m.emissiveNode = colR.mul(ambient(dayR, float(0.8), uSunE))
      .add(select(qF.z.greaterThan(1.5), vec3(1.0, 0.5, 0.14).mul(float(1).sub(dayR)).mul(flick).mul(0.35), vec3(0)));
    reedMesh = new THREE.Mesh(g, m);
    reedMesh.frustumCulled = false; reedMesh.receiveShadow = true;
    scene.add(reedMesh);
  }

  // ---- water: same tiles, displaced to the water surface ----
  const wGeom = makeTileGeom(false); // water never displaced the skirt duplicates: their triangles had zero area
  // water is drawn only on tiles that hold some: a 30 m map of cells with water in or next to
  // them, as a summed-area table so any tile is answered with four lookups
  const wTileData = new Float32Array(MAX_TILES * 4);
  const wTileAttr = new THREE.InstancedBufferAttribute(wTileData, 4); wTileAttr.setUsage(THREE.DynamicDrawUsage);
  wGeom.setAttribute('tile', wTileAttr);
  const WC = 30, WCX = CIRC / WC, WCZ = Math.ceil(2 * HW / WC);   // 1000 x 100 cells (must divide the ring)
  const wetSAT = new Int32Array((WCX + 1) * (WCZ + 1));
  const landLo=new Float32Array(WCX*WCZ).fill(Infinity),landHi=new Float32Array(WCX*WCZ).fill(-Infinity);
  const floors = new Float32Array(WCX * WCZ).fill(Infinity), tops = new Float32Array(WCX * WCZ).fill(-Infinity);
  {
    const wet = new Uint8Array(WCX * WCZ);
    for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
      const i = y * NX + x;
      const cx = Math.floor(x * DX / WC), cy = Math.floor(y * DX / WC), cell = cy * WCX + cx;
      landLo[cell]=Math.min(landLo[cell],world.height[i]);landHi[cell]=Math.max(landHi[cell],world.height[i]);
      floors[cell] = Math.min(floors[cell], world.water[i]); tops[cell] = Math.max(tops[cell], world.water[i]);
      if (world.water[i] > world.height[i] - 1.5) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = cy + dy; if (yy >= 0 && yy < WCZ) wet[yy * WCX + (cx + dx + WCX) % WCX] = 1; }
      }
    }
    for (let y = 0; y < WCZ; y++) for (let x = 0; x < WCX; x++)
      wetSAT[(y + 1) * (WCX + 1) + x + 1] = wet[y * WCX + x] + wetSAT[y * (WCX + 1) + x + 1] + wetSAT[(y + 1) * (WCX + 1) + x] - wetSAT[y * (WCX + 1) + x];
  }
  const tileHasWater = (s0: number, z0: number, size: number) => {
    const x0 = Math.max(0, Math.floor(s0 / WC)), x1 = Math.min(WCX, Math.ceil((s0 + size) / WC));
    const y0 = Math.max(0, Math.floor((z0 + HW) / WC)), y1 = Math.min(WCZ, Math.ceil((z0 + size + HW) / WC));
    const W = WCX + 1;
    return wetSAT[y1 * W + x1] - wetSAT[y0 * W + x1] - wetSAT[y1 * W + x0] + wetSAT[y0 * W + x0] > 0;
  };
  // Cache bounds per quadtree patch, padding by one coarse cell for bilinear texture samples.
  // Terrain bounds include skirts, fine relief and the distant canopy.
  const wetBounds = new Map<number, THREE.Sphere | null>();
  const landBounds=new Map<number,THREE.Sphere>();
  const bounds = (s: number, z: number, size: number) => {
    const subdivisions = ROOT/size, depth = Math.round(Math.log2(subdivisions));
    const key = (Math.round(s/size)*subdivisions + Math.round((z+HW)/size))*16 + depth;
    const cached=landBounds.get(key);if(cached)return {rock:cached,water:wetBounds.get(key)};
    let sphere: THREE.Sphere | null = null;
    let l=Infinity,h=-Infinity;
    let lo = Infinity, hi = -Infinity;
      for (let y=Math.max(0,Math.floor((z+HW)/WC)-1); y<=Math.min(WCZ-1,Math.floor((z+HW+size)/WC)+1); y++)
        for (let x=Math.floor(s/WC)-1; x<=Math.floor((s+size)/WC)+1; x++) {
          const i=y*WCX+(x+WCX)%WCX; lo=Math.min(lo,floors[i]); hi=Math.max(hi,tops[i]);
          l=Math.min(l,landLo[i]);h=Math.max(h,landHi[i]);
        }
    if(tileHasWater(s,z,size)){
      const b = patchBounds(s,z,size,lo,hi);
      sphere = new THREE.Sphere(new THREE.Vector3(...b.centre), b.radius);
    }
    const land=patchBounds(s,z,size,l-7-size*.04,h+21);
    const rock=new THREE.Sphere(new THREE.Vector3(...land.centre),land.radius);
    landBounds.set(key,rock);wetBounds.set(key,sphere);return {rock,water:sphere};
  };
  const eyeFrustum = new THREE.Frustum(), clipMatrix = new THREE.Matrix4();
  const waterMat = new THREE.MeshStandardNodeMaterial();
  {
    const wV = texture(wTex, stripUV(sV, zV)).level(float(0)).r;
    // Long swells displace actual vertices, only in sufficiently deep
    // water. Fade them out before the coarse tile edges can split.
    const windV=blown(sV,zV,uTime);
    const driftV=sin(sV.mul(swell.s).add(zV.mul(swell.z)).sub(uTime.mul(swell.time)));
    const fetch=smoothstep(.47,3.1,wV.sub(hBaseV)).mul(smoothstep(130,45,stripDist(sV,zV)));
    const surfaceV=wV.add(driftV.mul(swell.height).mul(fetch).mul(windV));
    const vW = varying(vec3(sV, surfaceV, zV), 'vWater');
    const ruffle=varying(windV,'vGust');
    waterMat.positionNode = bend(sV, surfaceV, zV);
    (waterMat as any).receivedShadowPositionNode = varying(bend(sV, surfaceV, zV), 'vWorldW');
    const s = vW.x, z = vW.z, pN = vec2(s, z);
    const t = uTime;
    // rivers run downhill: the water surface's slope gives the direction and speed, and the small
    // waves are carried along it (two phases half a cycle apart, crossfaded, so they never stretch)
    const eW = 3.0;
    const wAt = (ds: number, dz: number) => texture(wTex, stripUV(s.add(ds), z.add(dz))).r;
    const dryAt = (ds: number, dz: number) => step(wAt(ds, dz), texture(hTex, stripUV(s.add(ds), z.add(dz))).r.add(0.05));
    const gW = vec2(wAt(eW, 0).sub(wAt(-eW, 0)), wAt(0, eW).sub(wAt(0, -eW))).div(2 * eW);
    // (only between water on both sides: at the edge the map's dry values are not a surface)
    const allWet = float(1).sub(max(max(dryAt(eW, 0), dryAt(-eW, 0)), max(dryAt(0, eW), dryAt(0, -eW))));
    const flowSpeed = length(gW).mul(25).min(1.6).mul(allWet);
    const flowDir = gW.negate().div(length(gW).max(1e-5));
    const ph0 = fract(t.mul(0.18)), ph1 = fract(t.mul(0.18).add(0.5)), wph = abs(ph0.mul(2).sub(1));
    const fo0 = flowDir.mul(flowSpeed).mul(ph0).mul(5.5), fo1 = flowDir.mul(flowSpeed).mul(ph1).mul(5.5);
    const small = (o: any, k: number) => mix(mx_noise_float(pN.sub(fo1).mul(0.5).add(o)), mx_noise_float(pN.sub(fo0).mul(0.5).add(o).add(17.0)), wph);
    // two moving wave octaves for the normal (on still water the small ones drift with the wind)
    const drift = flowSpeed.lessThan(0.05);
    const wn = vec2(
      mx_noise_float(pN.mul(0.09).add(vec2(t.mul(-0.084), t.mul(-0.032)))).mul(0.10).add(select(drift, mx_noise_float(pN.mul(0.5).add(vec2(t.mul(-0.34), t.mul(-0.131)))), small(vec2(0.0), 0)).mul(flowSpeed.mul(0.5).add(1).mul(0.05))),
      mx_noise_float(pN.mul(0.09).add(vec2(13.0, 7.0)).add(vec2(t.mul(-0.067), t.mul(-0.022)))).mul(0.10).add(select(drift, mx_noise_float(pN.mul(0.5).add(vec2(4.0, 9.0)).add(vec2(t.mul(-0.298), t.mul(-0.093)))), small(vec2(4.0, 9.0), 1)).mul(flowSpeed.mul(0.5).add(1).mul(0.05))));
    // waves smaller than a pixel only sparkle: they fade with distance and the surface turns smoother
    const wDist = length(positionWorld.sub(cameraPosition));
    // Short wind ripples on the sheltered lakes. Resolving horizontal
    // glints near the shore keeps the water from reading like a solid gel.
    const chop=vec2(sin(s.mul(5.8).add(z.mul(3.6)).sub(t.mul(2.6)).add(wn.x.mul(53))),
      sin(z.mul(8.4).add(s.mul(-3.7)).add(t.mul(3.4)).add(wn.y.mul(46))))
      .mul(float(1).sub(smoothstep(12,94,wDist))).mul(.019);
    // An impact sends a train of rings away from its original point.
    const wake=Fn(()=>{
      const ripple=vec2(0).toVar();
      If(wDist.lessThan(27),()=>{
        Loop(traces.rings.length,({i})=>{
          const wave=(rings as any).element(i),age=t.sub(wave.w),delta=pN.sub(wave.xy);
          const local=vec2(delta.x.sub(delta.x.div(CIRC).round().mul(CIRC)),delta.y);
          const d=length(local),lag=age.mul(2.35).sub(d);
          If(age.lessThan(2.4).and(lag.greaterThan(-.14)).and(lag.lessThan(1.12)),()=>{
            const amp=cos(lag.mul(14)).mul(smoothstep(-.14,.08,lag)).mul(smoothstep(.06,1.12,lag).oneMinus())
              .mul(smoothstep(.03,2.4,age).oneMinus()).mul(wave.z).mul(.116);
            ripple.addAssign(local.mul(amp).div(max(d,.15)));
          });
        });
      });
      return ripple;
    })();
    const ripples=wn.add(chop).mul(ruffle.mul(.79).add(.63)).add(wake);
    const nS = normalize(vec3(ripples.x, 1, ripples.y).mul(vec3(smoothstep(900.0, 60.0, wDist).mul(0.8).add(0.2), 1, smoothstep(900.0, 60.0, wDist).mul(0.8).add(0.2))));
    const fr = frame(s);
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    waterMat.normalNode = transformNormalToView(nW);
    const depth = vW.y.sub(texture(hTex, stripUV(s, z)).r).max(0);
    // Glacial flour brightens the tarn; the slow, wooded backwaters
    // pick up tannins from the drowned banks. Keep deeper water dark.
    const high=smoothstep(392,431,vW.y);
    const peat=smoothstep(3040,3550,s).mul(smoothstep(5830,5330,s)).mul(smoothstep(580,763,z));
    const shoal=mix(mix(vec3(.047,.134,.103),vec3(.079,.092,.044),peat),vec3(.102,.234,.222),high);
    const body=mix(shoal,mix(vec3(.005,.032,.043),vec3(.031,.098,.136),high),smoothstep(.5,20,depth));
    // foam where the water thins out at the shore; on the sea it laps up and down the beach
    const seaW = smoothstep(2.0, 0.5, vW.y);
    const lap = sin(t.mul(0.9).add(s.mul(0.045)).add(z.mul(0.03))).mul(0.09).mul(seaW);
    // on fast water, thin streaks of foam drawn out along the current and carried with it
    const perp = vec2(flowDir.y.negate(), flowDir.x);
    const streak = (fo: any, o: number) => mx_noise_float(vec2(dot(pN.sub(fo), flowDir).mul(0.35), dot(pN, perp).mul(2.2)).add(o));
    const streaks = smoothstep(0.35, 0.7, mix(streak(fo1, 0), streak(fo0, 31), wph));
    const foamN = mx_noise_float(pN.mul(0.8).add(vec2(t.mul(0.13), t.mul(-0.09)))).mul(0.5).add(mx_noise_float(pN.mul(2.7).sub(vec2(t.mul(0.3), 0))).mul(0.3));
    // Foam fans out below each gate; the two races at the gorge curl
    // around the rock under the bridge. Reuse the wave and foam fields.
    const race = abs(z.add(2).add(wn.x.mul(12)).mul(.193).sin());
    const plume = smoothstep(58,47,abs(z)).mul(smoothstep(26,3,abs(s.sub(16375)).add(foamN.mul(9))))
      .mul(race.mul(.39).add(.50).add(foamN.mul(.85)));
    const eddy = smoothstep(318,102,abs(s.sub(12755))).mul(smoothstep(56,29,abs(z)))
      .mul(smoothstep(.19,.61,foamN.add(wn.y.mul(2.1)))).mul(.45);
    const foam = smoothstep(mix(float(0.12), float(0.32), seaW), float(0.0), depth.add(lap)).mul(smoothstep(-0.35, 0.25, foamN)).mul(smoothstep(250.0, 40.0, wDist))
      .add(streaks.mul(smoothstep(150.0, 30.0, wDist)).mul(smoothstep(0.9, 1.5, flowSpeed)).mul(.46)).add(max(plume,eddy)).clamp(0,1);
    // water running down a steep chute (a slot canyon's bed, a cascade) is white: ropes pouring
    // down, the height being the coordinate along the fall
    // A waterline close to the eye spans sub-millimetre pixel footprints.
    // World coordinates lose those bits and turn the face test into speckle.
    const waterCross=cross(dFdx(positionView),dFdy(positionView));
    const upDot=abs(dot(normalize(waterCross),transformNormalToView(fr.up)));
    const steepW = float(1).sub(smoothstep(0.72, 0.92, upDot)).mul(allWet);   // (at the shore the edge triangles slope too)
    const acrossC = s.add(z).mul(0.7);
    const rope = mx_noise_float(vec2(acrossC.mul(0.5), vW.y.mul(0.08).add(t.mul(1.8)))).mul(0.6).add(mx_noise_float(vec2(acrossC.mul(1.6), vW.y.mul(0.22).add(t.mul(3.3)))).mul(0.4));
    const chute = steepW.mul(smoothstep(-0.4, 0.4, rope).mul(0.45).add(0.5));
    waterMat.colorNode = mix(body, vec3(0.75, 0.78, 0.78), max(foam, chute).clamp(0, 1));
    waterMat.roughnessNode = mix(float(0.13), float(0.3), smoothstep(80.0, 1500.0, length(positionWorld.sub(cameraPosition)))); waterMat.metalnessNode = float(0);   // a softer sun glint
    // reflection of the sky (and the arch, through its air) with Fresnel
    const vdir = normalize(positionWorld.sub(cameraPosition));
    const face = dot(nW, vdir.negate()), cosv = abs(face).clamp(0.02, 1);
    const fres = float(0.02).add(pow(float(1).sub(cosv), 5).mul(0.98));
    const day = shadowFn({ P: bend(s, vW.y.add(1), z), L: uSun });
    const skyRefl = skyCheapFn({ dir: reflectVector, sun: uSun, sunE: uSunE }).add(vec3(0.22, 0.32, 0.42).mul(uSunE).mul(day.mul(0.022).add(0.003)));   // (the lit arch and its air; space itself is dark)
    // At a low eye height the river alternately reflects the dark bank,
    // bright air and (in the plunge pool) the curtain above the water.
    // Project just that plane, without a second render of the entire ring.
    const ray=vdir.sub(nW.mul(dot(nW,vdir).mul(2)));
    const slope=dot(ray,fr.up), ds=dot(ray,fr.t);
    const throwS=s.sub(16374).div(ds.negate().max(.02));
    const hitZ=z.add(ray.z.mul(throwS)), hitH=slope.mul(throwS);
    const veil=smoothstep(0,8,throwS).mul(smoothstep(194,132,throwS)).mul(smoothstep(-.24,-.47,ds))
      .mul(smoothstep(57,45,abs(hitZ))).mul(smoothstep(-1,3,hitH)).mul(smoothstep(56,43,hitH))
      .mul(abs(sin(hitZ.mul(.196))).mul(.36).add(.17));
    const skyGap=smoothstep(.035,.27,slope.add(foamN.mul(.17)));
    // Project the reflected ray onto the actual shore profile rather than
    // assuming open sky. Curvature matters at the longer two samples.
    const blocked=(d:number)=>{
      const range=ds.mul(d), uv=stripUV(s.add(range),z.add(ray.z.mul(d)));
      const land=texture(hTex,uv).level(float(0)).r;
      const line=vW.y.add(slope.mul(d)).sub(range.mul(range).div(2*R));
      return smoothstep(-.029,.063,land.sub(line).div(d));
    };
    const shore=max(blocked(26),max(blocked(105),blocked(330))).mul(float(1).sub(smoothstep(250,620,wDist)));
    const skyOpening=mix(vec3(skyGap.mul(1.65).add(.4)),vec3(.21,.39,.32),shore.mul(.84));
    const bank=skyRefl.mul(skyOpening).add(vec3(.56,.68,.75).mul(veil).mul(day.mul(.74).add(.26)));
    waterMat.emissiveNode = bank.mul(fres).add(vec3(.59,.69,.73).mul(foam).mul(day.mul(.72).add(.23))).add(body.mul(vec3(0.3, 0.45, 0.7)).mul(uSunE).mul(day.mul(0.08).add(0.01)));
    // shallow water is clear over its bed (the terrain darkens the bed with depth) and closes
    // up as it deepens; the reflection stays at grazing angles, the foam is opaque
    waterMat.transparent = true;
    waterMat.side = THREE.DoubleSide;   // the surface seen from below
    // where a river drops over a cliff the height map stands its surface up into a sheet hanging
    // off the rock; the fall is drawn by falls.ts instead, so a steep surface is not drawn here
    const level = smoothstep(0.35, 0.6, upDot);
    const topOpacity = mix(max(max(float(1).sub(exp(depth.mul(-1.1))).mul(0.95), fres.mul(1.3)), foam), chute, steepW).clamp(0.0, 0.97).mul(level);
    // From below, bottom depth no longer measures the optical path. Leave the overhead
    // window clear and close it at grazing incidence, where the underside reflects.
    const underside = max(foam, mix(float(0.84), float(0.045), smoothstep(0.62, 0.76, cosv))).mul(level);
    waterMat.opacityNode = select(face.lessThan(0), underside, topOpacity);
  }
  const water = new THREE.Mesh(wGeom, waterMat);
  createFalls(scene, world, { bend, frame, uTime });
  const jets=pressureLine(scene,{bend,frame,uTime});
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
    // frames dark and slim: silhouettes against the lit far side, almost nothing against space
    // (lit grey they read as a grid drawn on the sky)
    const frame = max(line(w.x, 240, 1.6).mul(fade(240)), line(w.y, 120, .92).mul(fade(120)));
    const nW = normalize(normalWorldGeo);
    const vdir = normalize(positionWorld.sub(cameraPosition));
    const cosv = abs(dot(nW, vdir));
    const fres = float(0.04).add(pow(float(1).sub(cosv), 5).mul(0.96));
    m.colorNode = mix(vec3(0.02, 0.03, 0.035), vec3(0.035, 0.035, 0.04), frame);
    m.roughnessNode = mix(float(0.05), float(0.5), frame); m.metalnessNode = mix(float(0.0), float(0.6), frame);
    m.opacityNode = mix(fres.mul(0.7).add(0.05), float(.61), frame);
    const refl = skyCheapFn({ dir: reflectVector, sun: uSun, sunE: uSunE });
    m.emissiveNode = refl.mul(fres).mul(float(1).sub(frame)).add(vec3(0.3, 0.32, 0.36).mul(uSunE).mul(0.002).mul(frame));
    const glass = new THREE.Mesh(g, m);
    glass.frustumCulled = false; glass.renderOrder = 2;
    scene.add(glass);
  }
  {
    // The Veil: the builders' field that holds the air in. Real physics would empty the ring in
    // minutes (the air's scale height is 8.4 km; the walls are 1 km, and even at the axis the
    // pressure would be 75% of the ground's), so a field spans each open side from the wall top
    // to the axis. Nearly invisible: a faint slow ripple seen at a slant, a seam of light along
    // the wall top where it is anchored.
    const VR = R - WALL_H;
    const g = new THREE.RingGeometry(2, VR, 360, 24);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const P = positionWorld, rr = length(vec2(P.x, P.y)), ang: any = mx_atan2(P.y, P.x);
    const t = uTime;
    const vdir = normalize(P.sub(cameraPosition));
    const slant = float(1).div(abs(vdir.z).add(0.25)).min(2.0);
    const swell = sin(rr.mul(0.012).add(sin(ang.mul(3.0).add(t.mul(0.03))).mul(2.5)).sub(t.mul(0.25))).mul(0.5).add(0.5);
    const grain = mx_noise_float(vec2(ang.mul(380.0), rr.mul(0.04)).add(vec2(t.mul(0.02), t.mul(-0.05)))).mul(0.5).add(0.5);
    const bands = pow(swell, float(10)).mul(grain);
    const seam = smoothstep(float(VR - 120), float(VR), rr);
    const veil = vec3(0.55, 0.78, 0.82);
    m.colorNode = veil.mul(float(0.0005).add(bands.mul(0.0022)).mul(slant).add(seam.mul(seam).mul(0.05)));
    for (const sg of [1, -1]) {
      const veilMesh = new THREE.Mesh(g, m);
      veilMesh.position.z = sg * HW; veilMesh.frustumCulled = false; veilMesh.renderOrder = 3;
      scene.add(veilMesh);
    }
  }
  {
    // the opaque structure: the cap truss along the top, the footing, and the hull underneath
    const B = -60, CAP = CAP_DEPTH, foot:[number, number, number, number, number, number][] = [], faces: [number, number, number, number, number, number][] = [];
    for (const sg of [1, -1]) {
      faces.push([sg * HW, WALL_H - CAP, sg * HW, WALL_H, 0, -sg]);
      faces.push([sg * HW, WALL_H, sg * (HW + WALL_T), WALL_H, 1, 0]);
      faces.push([sg * (HW + WALL_T), WALL_H, sg * (HW + WALL_T), WALL_H - CAP, 0, sg]);
      faces.push([sg * HW, WALL_H - CAP, sg * (HW + WALL_T), WALL_H - CAP, -1, 0]);
      foot.push([sg * (HW + WALL_T), 0, sg * (HW + WALL_T), B, 0, sg]);
    }
    foot.push([-(HW + WALL_T), B, HW + WALL_T, B, -1, 0]);
    const g = sweep(faces);
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
    // Load collars on every fourth glass bay. Their two raised lips are
    // broad enough to pick out the scale of the far cap against space.
    const collar=line(w.x,960,37), lip=line(w.x.add(22),960,5).add(line(w.x.sub(22),960,5));
    const panel = line(w.x, 30, 0.6).mul(fade(30)).mul(0.3).add(line(w.x, 240, 2).mul(fade(240)).mul(0.5));
    const tone = mx_noise_float(vec2(w.x.mul(0.033).floor(), w.y.mul(0.05).floor()).mul(1.37)).mul(0.07).mul(fade(30)).add(1);
    m.colorNode = mix(vec3(.135,.154,.169),vec3(.051,.061,.068),collar)
      .add(vec3(.32,.26,.17).mul(lip)).mul(tone).mul(float(1).sub(panel));
    m.roughnessNode = float(0.55); m.metalnessNode = float(0.5);
    const nW = normalize(normalWorldGeo), th = w.x.div(R), up = vec3(sin(th).negate(), cos(th), 0);
    m.emissiveNode = m.colorNode.mul(vec3(0.3, 0.33, 0.4).mul(uSunE).mul(dot(nW, up).mul(0.5).add(0.5).mul(0.04).add(0.01)))
      // a line of lamps along the inner edge of the cap
      .add(vec3(1.0, 0.62, 0.32).mul(line(w.x, 40, 1.5).mul(fade(40))).mul(smoothstep(float(WALL_H - CAP + 6), float(WALL_H - CAP + 2), w.y)).mul(3));
    const cap = new THREE.Mesh(g, m);
    const hull=new THREE.Mesh(sweep(foot),m);
    hull.castShadow=true;hull.receiveShadow=true;hull.frustumCulled=false;
    cap.receiveShadow=true;cap.frustumCulled=false;
    scene.add(cap,hull);
  }

  const updateSeal=rimSeal(scene,world);

  // ---- trees ----
  // ---- native plants (flora.ts): bellcaps first, so trees keep clear of their stems ----
  const wildGround = (s:number,z:number) => !reserved(s,z) && !crofts.cultivated(s,z) && openRock(s,z)<.23;
  const bellcaps = createBellcaps(scene, world, fSampler, detailAt, (ts, tz, rr) => villageAllows(villages, ts, tz, 'tree', rr) && wildGround(ts,tz), { bend, frame, shadowFn, uSun, uSunE, uTime, layer: MID_CASTER });
  const capBuckets = new Map<number, number[][]>();
  for (const b of bellcaps.list) { const k = Math.floor(b[0] / 100); if (!capBuckets.has(k)) capBuckets.set(k, []); capBuckets.get(k)!.push(b); }
  const nearBellcap = (ts: number, tz: number) => {
    const k0 = Math.floor(ts / 100), NB = CIRC / 100;
    for (let k = k0 - 1; k <= k0 + 1; k++) for (const b of capBuckets.get(((k % NB) + NB) % NB) ?? []) {
      let d = Math.abs(b[0] - ts); d = Math.min(d, CIRC - d);
      if (Math.hypot(d, b[1] - tz) < 2 + b[2] * (b[2] > 10 ? 0.5 : 0.25)) return true;   // the cap's deep shade
    }
    return false;
  };
  const trees = createTrees(scene, world, forest, villages, detailAt, (ts, tz, rr) => villageAllows(villages, ts, tz, 'tree', rr) && wildGround(ts,tz) && !nearBellcap(ts, tz), { bend, frame, shadowFn, uSun, uSunE, uTime, uCamS, layers: { near: NEAR_CASTER, far: MID_CASTER } },masonry.strata);
  const rocks = createRocks(scene, world, shore, { color: gC, normal:gN,means: gMean }, fSampler, detailAt, (ts, tz, rr) => villageAllows(villages, ts, tz, 'rock', rr) && wildGround(ts,tz), { bend, frame, shadowFn, uSun, uSunE, uCamS, layer: MID_CASTER },masonry);

  const wood=woodland(scene,groundAt,(s,z)=>sampleField(world.water,s,z),fSampler,
    (s,z)=>wildGround(s,z)&&villageAllows(villages,s,z,'tree',.45));
  const residents = createResidents(scene, villages, groundAt,
    { cloth:surfaces.cloth, bend, frame, shadowFn, uSun, uSunE, layer: NEAR_CASTER }, masonry, (s,z)=>sampleField(world.water,s,z));
  const boats=createBoats(scene,(s,z)=>sampleField(world.water,s,z),surfaces.stone,
    (s,z,h)=>Math.max(groundAt(s,z),masonry.support(s,z,h+1)));
  const fauna = createFauna(scene, world, fSampler, groundAt, (ts, tz) => villageAllows(villages, ts, tz, 'rock', 0.99) && !reserved(ts,tz) && openRock(ts,tz)<.33, { bend, frame, shadowFn, uSun, uSunE, uTime, uPx, layer: NEAR_CASTER });
  let lastT = -1;


  // ---- sun; shadows in two layers (whole ring + near the camera), see shadows.ts ----
  const sun = new THREE.DirectionalLight(0xfff1dd, 1);
  scene.add(sun); scene.add(sun.target);
  const sunShadows = createSunShadows(scene, sun, camera,uSun);
  const vL = new THREE.Vector3(), vFwd = new THREE.Vector3();

  // ---- sky ----
  scene.backgroundNode = skyFn({ dir: positionWorldDirection, phi: uPhi, time: uTime, px: uPx });

  // ---- post: the ring's air over everything, bloom, tone map ----
  const pipeline = new THREE.RenderPipeline(renderer);
  const sp = pass(scene, camera);
  const col = sp.getTextureNode('output'), dep = sp.getTextureNode('depth');
  // the scene camera's matrices, explicitly: inside a post pass the built-in camera nodes
  // refer to the pass's own full-screen camera
  const uInvProj = uniform(new THREE.Matrix4()), uCamWorld = uniform(new THREE.Matrix4()), uCamPos = uniform(new THREE.Vector3());
  const uUnder = uniform(0), uUnderDepth = uniform(0), uUnderLight = uniform(1);
  const shadeVault=vaultLight(masonry,groundAt);
  const composite = Fn(() => {
    const d = dep.sample(screenUV).r;
    const vpos = getViewPosition(screenUV, d, uInvProj);
    const vdir = normalize(getViewPosition(screenUV, float(0.5), uInvProj));
    const rd = normalize(uCamWorld.mul(vec4(vdir, 0)).xyz);
    const tmax = select(d.lessThanEqual(0.0), float(1e7), length(vpos));
    const a = atmoFn({ ro: uCamPos, rd, tmax, sun: uSun, sunE: uSunE });
    // Creases: opposing taps cancel out the slope of a flat surface but
    // retain contact shadows on the sheltered side of boots, ledges and trim.
    const radius = min(.008, float(.095).div(max(1,tmax)));
    const horizon=(x:number,y:number)=>{
      const uv=screenUV.add(vec2(x,y).mul(radius));
      const v=getViewPosition(uv,dep.sample(uv).r,uInvProj).sub(vpos);
      return v.z.div(max(.002,length(v))).mul(float(1).sub(smoothstep(.13,1.45,length(v))));
    };
    const occlusion=max(0,horizon(.66,0).add(horizon(-.66,0)).sub(.12)).add(max(0,horizon(0,1).add(horizon(0,-1)).sub(.12)));
    const contact=float(1).sub(min(.37,occlusion.mul(.205))).add(.01);
    // The eye in a dark valley is also looking into the far shore's
    // noon. Compress only that bright solid arch, not stars, the solar disc
    // or lamps beside the eye. Retain colour in the pale sand and snow.
    const upEye=normalize(vec3(uCamPos.xy.negate(),0));
    const darkEye=float(1).sub(smoothstep(-.12,.24,dot(upEye,uSun)));
    const surface=col.rgb.mul(contact).mul(a.w);
    const farSide=smoothstep(2450,6240,tmax).mul(step(.0000001,d));
    const radiance=dot(surface,vec3(.21,.72,.07));
    const gain=float(1).div(float(1).add(farSide.mul(darkEye).mul(radiance.mul(1.52).min(1.28))));
    const above = surface.mul(gain).add(a.xyz);
    const result = above.toVar();
    If(uUnder.greaterThan(0), () => {
      // under water: light is absorbed (red first) and scattered into a blue-green haze; it dims with depth
      const localUp = normalize(vec3(uCamPos.x.negate(), uCamPos.y.negate(), 0));
      const towardsAir = dot(rd, localUp);
      const exitDist = uUnderDepth.div(max(.001, towardsAir));
      const tw = min(min(tmax, 400), select(towardsAir.greaterThan(.001), exitDist, float(400)));
      const absorb = exp(vec3(0.42, 0.11, 0.07).mul(tw).negate().mul(0.25));
      const haze = vec3(0.011, 0.036, 0.034).mul(uSunE).mul(uUnderLight).mul(exp(uUnderDepth.mul(-0.06)));
      // At a grazing exit the real interface would reflect the bed, not transmit
      // mountains. Approximate the unresolved return with local water light, leaving
      // nearby swimmers and rocks in front of the interface untouched.
      const meetsAir = smoothstep(.01,.12,towardsAir).mul(smoothstep(-.15,.15,tmax.sub(exitDist)));
      const window = smoothstep(.60,.77,towardsAir);
      const source = mix(above,haze,meetsAir.mul(float(1).sub(window)).mul(.92));
      const below = source.mul(absorb).add(haze.mul(float(1).sub(exp(tw.mul(-0.045)))));
      result.assign(mix(above, below, uUnder));
    });
    shadeVault(result,uCamPos.add(rd.mul(tmax)),uCamPos,tmax,vill.blow,uTime);
    // Soft floor in the toe of the response curve. Preserve the empty sky
    // and the contrast between sunlit stone and shadowed window casings.
    const low = smoothstep(.007,.13,dot(result,vec3(.21,.72,.07))).oneMinus().mul(step(.0000001,d));
    return vec4(result.add(vec3(.004,.006,.009).mul(low)), 1);
  })();
  const bl = bloom(composite, 0.105, 0.4, 2.45);
  // tone map and encode here, then anti-alias the final image (thin edges crawled when moving)
  pipeline.outputColorTransform = false;
  const finalOut = () => fxaa(renderOutput(composite.add(bl)));
  pipeline.outputNode = finalOut();

  // ---- level of detail: quadtree over the strip, distances measured on the bent ring ----
  const camW = new THREE.Vector3();
  const sel: number[][] = [];
  const previousEye = new THREE.Vector3(Infinity, Infinity, Infinity);
  const tileBounds:THREE.Sphere[]=[];
  const previousClip = new THREE.Matrix4();
  const selectTiles = () => {
    camera.getWorldPosition(camW);
    clipMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    // A stationary view (reading, surveying, pausing) need not traverse/sort/re-upload
    // the same terrain and water every animation frame. A turn or zoom invalidates the view.
    if (camW.equals(previousEye) && clipMatrix.equals(previousClip)) return tGeom.instanceCount;
    previousEye.copy(camW); previousClip.copy(clipMatrix);
    sel.length = 0;
    const visit = (s0: number, z0: number, size: number) => {
      const sc = s0 + size / 2, zc = z0 + size / 2, th = sc / R;
      // Height-aware distance: a high pass must receive the same detail as a beach.
      const hc = sampleField(world.height,sc,zc);
      const cx = (R - hc) * Math.sin(th), cy = -(R - hc) * Math.cos(th);
      // distance to the tile, less its radius (its chord sags by size^2 / 8R on the ring)
      const d = Math.max(0, Math.hypot(camW.x - cx, camW.y - cy, camW.z - zc) - size * 0.72 - size * size / (8 * R));
      if (size > MIN_TILE && d < size * 2.2) {
        const h = size / 2;
        visit(s0, z0, h); visit(s0 + h, z0, h); visit(s0, z0 + h, h); visit(s0 + h, z0 + h, h);
      } else sel.push([s0, z0, size, d]);
    };
    for (let k = 0; k < CIRC / ROOT; k++) visit(k * ROOT, -HW, ROOT);
    sel.sort((a, b) => a[3] - b[3]);
    const n = Math.min(sel.length, MAX_TILES);
    for (let i = 0; i < n; i++) { tileData[i * 4] = sel[i][0]; tileData[i * 4 + 1] = sel[i][1]; tileData[i * 4 + 2] = sel[i][2]; tileData[i * 4 + 3] = 0; }
    tileAttr.needsUpdate = true; tileAttr.clearUpdateRanges(); tileAttr.addUpdateRange(0, n * 4);
    tGeom.instanceCount = n;
    let nw = 0,ne=0;
    eyeFrustum.setFromProjectionMatrix(clipMatrix, camera.coordinateSystem, camera.reversedDepth);
    for (let i = 0; i < n; i++) {
      const [s,z,size] = sel[i], {rock,water:b}=bounds(s,z,size);
      tileBounds[i]=rock;
      if(eyeFrustum.intersectsSphere(rock)){
        eyeData[ne*4]=s;eyeData[ne*4+1]=z;eyeData[ne*4+2]=size;ne++;
      }
      if (!b || !eyeFrustum.intersectsSphere(b)) continue;
      wTileData[nw*4]=s; wTileData[nw*4+1]=z; wTileData[nw*4+2]=size; nw++;
    }
    eyeTiles.instanceCount=ne;eyeAttr.needsUpdate=true;eyeAttr.clearUpdateRanges();eyeAttr.addUpdateRange(0,ne*4);
    wTileAttr.needsUpdate = true; wTileAttr.clearUpdateRanges(); wTileAttr.addUpdateRange(0, nw * 4);
    wGeom.instanceCount = nw;
    return n;
  };

  const rs: RingScene = {
    renderer, scene, camera, pipeline, tiles: 0, trees: () => trees.count(), shadows: sunShadows,
    surfaces, chime:vill.chime, looms:vill.looms,wells:vill.wells, lamps:vill.lampsByRoom, residents, canopyAt:fSampler, bellcaps: bellcaps.list, tapCap:bellcaps.tap, bankAt:(s,z)=>sampleField(shore.dist,s,z), boats, fauna, uSunE, villages, places: world.places, masonry,
    groundAt,traces,mounts:packStock(scene,surfaces.cloth,uSunE,shadowFn,uSun),wood,windows:boards.windows,boulders:rocks.blocks,trunks:trees.trunks,
    update(phi, time) {
      const L = sunDir(phi);
      uSun.value.set(L[0], L[1], L[2]); uPhi.value = phi; uTime.value = time;jets(time);
      uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, renderer.domElement.height);
      sun.position.set(L[0] * 2 * R, L[1] * 2 * R, L[2] * 2 * R); sun.target.position.set(0, 0, 0);
      sun.intensity = 1.0 * uSunE.value / 5 * 3.2;
      rs.tiles = selectTiles();
      camera.getWorldDirection(vFwd);
      sunShadows.update(vL.set(L[0], L[1], L[2]), camW, vFwd);
      const beam=sunShadows.column;
      let count=0;
      for(let i=0;i<rs.tiles;i++)if(beam.intersectsSphere(tileBounds[i])){
        sunData.setXYZW(count++,tileData[4*i],tileData[4*i+1],tileData[4*i+2],0);
      }
      sunTiles.instanceCount=count;sunData.needsUpdate=true;
      sunData.clearUpdateRanges();sunData.addUpdateRange(0,count*4);
      const th=Math.atan2(camW.x,-camW.y),sCam=((th*R)%CIRC+CIRC)%CIRC;
      uGrassCell.value.set(Math.round(sCam/GSP),Math.round(camW.z/GSP));uCamS.value.set(sCam,camW.z);
      const dt=lastT<0?0:time-lastT;
      updateSeal(camW,camera.fov);
      boats.update(camW,time);vill.roomsNear(camW,dt);works(sCam,time);trees.update(sCam,camW.z);rocks.update(sCam,camW.z);
      trees.trim(eyeFrustum,beam);rocks.trim(eyeFrustum,beam,camW);bellcaps.update(sCam,camW.z,eyeFrustum,beam);
      const el=-L[0]*Math.sin(th)+L[1]*Math.cos(th);
      const night=1-sunLit([camW.x,camW.y,camW.z],L)*THREE.MathUtils.smoothstep(el,-.04,.12);
      const localNight=villages.map(({site:v})=>{
        const angle=v.s/R,elevation=-L[0]*Math.sin(angle)+L[1]*Math.cos(angle);
        return 1-sunLit(stripToWorld(v.s,v.h+1.6,v.z),L)*THREE.MathUtils.smoothstep(elevation,-.04,.12);
      });
      boards.update(sCam,camW.z,dt,localNight);
      residents.update(dt,sCam,night,camW.z,masonry.bridge,time,localNight);
      for(const worker of residents.people){
        if(worker.draw){
          const well=vill.wells[worker.v.index];
          if(!well.busy){well.draw();residents.talk.sound(worker,'draw');}
          worker.draw=false;
        }
        if(worker.task==='weave'&&worker!==residents.talk.active?.person&&!worker.wave&&worker.pause>.82&&worker.pace<.05&&Math.sin(worker.phase*2.74)>.58){
          const loom=vill.looms.get(worker.house);
          if(loom&&!loom.busy){loom.pass();residents.talk.sound(worker,'shuttle');}
        }
      }
      wood.update(sCam,camW.z,time,fauna.visitor,trees.trunks);
      fauna.update(dt,sCam,camW.z);lastT=time;
      contacts.clear();
      const close=(s:number,z:number)=>Math.abs(s-sCam)<17&&Math.abs(z-camW.z)<17;
      const visitor=residents.visitor;
      if(visitor&&close(visitor.s,visitor.z))contacts.add(visitor.s,visitor.z,visitor.h,.61);
      for(const m of rs.mounts.animals)if(close(m.s,m.z)){
        for(const t of [-.68,0,.68])
          contacts.add(m.s+t*Math.cos(m.yaw),m.z+t*Math.sin(m.yaw),m.h+t*Math.sin(m.pitch),.877);
      }
      for(const p of residents.people)if(!p.sleep&&close(p.s,p.z))contacts.add(p.s,p.z,p.height,.61*p.scale);
      for(const herd of fauna.herds.values())for(const q of herd.beasts)if(close(q.s,q.z))
        contacts.add(q.s,q.z,groundAt(q.s,q.z),q.size*1.22);
      for(const q of wood.near)if(close(q.s,q.z))contacts.add(q.s,q.z,q.h,q.size*.45);
      const agl=R-Math.hypot(camW.x,camW.y)-sampleField(world.height,sCam,camW.z);
      uGrassFade.value=1-THREE.MathUtils.smoothstep(agl,60,160);
      for(const g of grassMeshes)g.visible=uGrassFade.value>.001;
      flowerMesh.visible=grassMesh.visible;
      reedMesh.visible=grassMesh.visible&&(regionAt(sCam).basins>.09||waterMeadow(sCam,camW.z)>.04)&&Math.abs(sampleField(shore.dist,sCam,camW.z))<44;
      uInvProj.value.copy(camera.projectionMatrixInverse); uCamWorld.value.copy(camera.matrixWorld); uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      {
        const thc = Math.atan2(camW.x, -camW.y), sc2 = ((thc * R) % CIRC + CIRC) % CIRC, hc = R - Math.hypot(camW.x, camW.y);
        const wl = sampleField(world.water, sc2, camW.z), gl = sampleField(world.height, sc2, camW.z);
        const under = wl > gl + 0.05 && hc < wl;
        uUnder.value = under ? THREE.MathUtils.smoothstep(wl - hc, 0, 0.14) : 0; uUnderDepth.value = under ? wl - hc : 0;
        const P = [camW.x, camW.y, camW.z], Ls = sunDir(phi);
        uUnderLight.value = 0.15 + 0.85 * sunLit(P, Ls);
      }
    },
    /** debug: show a shadow map's depth on screen (name: far | mid | near), or restore with null */
    debugShadow(name) {
      if (!name) { pipeline.outputNode = finalOut(); pipeline.needsUpdate = true; return; }
      const L = (sunShadows.layers as any)[name], dt = L.s.map.depthTexture;
      const dd = texture(dt, screenUV).r;
      pipeline.outputNode = vec4(fract(dd.mul(200)), dd.mul(2), select(dd.greaterThan(0.0), float(0), float(1)), 1);
      pipeline.needsUpdate = true;
    },
    render() { if (grassMesh.visible) for (const c of grassComputes) renderer.compute(c); if ((rs as any).noPost) renderer.render(scene, camera); else pipeline.render(); },
  };
  return rs;
}


function rimSeal(scene:THREE.Scene,world:WorldData){
  // A flanged seal at walking height makes the glass boundary legible
  // against space. Match the baked texel centres all the way around the seam.
  // Bound each section separately so an eye on the road need not draw it all.
  const sections:THREE.Mesh[]=[];
  const seal=new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide,roughness:.54,metalness:.36,vertexColors:true});
  seal.emissiveNode=attribute('color','vec3').mul(.23);
  for(const sign of [-1,1])for(let start=0;start<NX;start+=125){
    const pos:number[]=[],tint:number[]=[],index:number[]=[];
    const strip=[[.15,-5],[1.45,.29],[1.45,.49],[1.3,.54],[1.3,.88],[1.52,.92],[1.52,1.05],[0,1.05]];
    const row=sign>0?NZ-1:0;
    for(let j=start;j<Math.min(start+125,NX);j++)for(let i=1;i<strip.length;i++){
      const bronze=i===3||i===6,light=i===4&&j%15===0;
      const color=light?[.96,.49,.11]:bronze?[.51,.295,.12]:j%6?[.109,.161,.163]:[.07,.098,.12];
      const a=pos.length/3;
      for(const v of [j,j+1])for(const k of [i-1,i]){
        const [inset,y]=strip[k],angle=(v+.5)*DX/R,h=world.height[row*NX+v%NX]+y;
        pos.push((R-h)*Math.sin(angle),-(R-h)*Math.cos(angle),sign*(HW-inset));tint.push(...color);
      }
      index.push(a,a+1,a+2,a+2,a+1,a+3);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));g.setIndex(index);g.computeVertexNormals();
    g.computeBoundingSphere();
    const trim=new THREE.Mesh(g,seal);trim.name='Rim seal';scene.add(trim);sections.push(trim);
  }
  // Subpixel trim on the far side is hidden. Use world bounds, including
  // the curvature, and let a field glass resolve the metal further away.
  return (eye:THREE.Vector3,fov:number)=>{
    const reach=630/Math.tan(fov*Math.PI/360);
    for(const trim of sections){
      const {center,radius}=trim.geometry.boundingSphere!;
      trim.visible=center.distanceToSquared(eye)<(reach+radius)**2;
    }
  };
}
