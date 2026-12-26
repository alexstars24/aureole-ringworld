import {wetGround} from './wet-ground.ts';
import { pondweed } from './pondweed.ts';
import { refractionContext, farSurface, REFRACTION_RANGE, waterSurface, column, reflectBanks, waterSky, waterView, waveField, waveSpectrum, lift, waterHighlights } from './water-light.ts';
import { snowFlutes, cliffLayers, duneGrain, glacierGrain, ringNoise, ringUV, soilSamples, swaths, meadow, tussock, growthRates, canopyProfile, standHeight, windGrass } from './land-grain.ts';
import { desertBed, groundCover, standFibres } from './ground-cover.ts';
import { vaultLight } from './vault-light.ts';
import { packStock } from './pack-animal.ts';
import { shutters } from './shutters.ts';
import { plantCulling, printBuckets, lastStep, meadowBed, meadowCells, outerStand, pastureCells, pasturePoint, pastureSnap, pastureReach, hummockGeometry, ridgeRoot, meadowPoint, relativeTo, tuftGeometry } from './meadow-cells.ts';
import { woodland } from './woodland.ts';
import { longFields } from '../ring/fields.ts';
import { channelAt, inlet, brink, raceFloor, raceLevel, races } from '../ring/spillway.ts';
import { currentAt, impactWaves } from '../ring/water.ts';
import { blown, brush, heading } from './wind.ts';
import { wildflowers } from './wildflowers.ts';
import { offset } from '../ring/country.ts';
import { openRock, vault, keels, garden } from '../ring/formations.ts';
import { waterMeadow } from '../ring/rain-shadow.ts';
// Scene for milestone A: terrain (quadtree LOD in strip space, bent onto the cylinder on
// the GPU), water, rim walls, the sky with Erebus, the ring's air, sun and shadows.
import * as THREE from 'three/webgpu';
import {
  Fn, Loop, uint, frontFacing, attribute, texture, vec2, vec3, vec4, float, sin, cos, varying, uniform, mix, max, positionWorld,
  normalize, dot, length, abs, select, min, exp, transformNormalToView, wgslFn, wgsl, pass, screenUV, screenSize, textureSize, getViewPosition,
  cameraPosition, cameraProjectionMatrix, modelViewMatrix, positionView, positionWorldDirection, reflectVector, normalWorld as normalWorldGeo,
  mx_noise_float, smoothstep, fract, pow, int, instanceIndex, instancedArray, renderOutput, rtt, hash, step, positionGeometry, If, dFdx, dFdy, uniformArray, mx_atan2, cross,
} from 'three/tsl';
import { ambient, lampLight, LAMPS } from './light.ts';
import { sunGlow, resolveEdges } from './sun-glow.ts';

import { R, HW, CIRC, DX, NX, NZ, WALL_H, WALL_T, stripToWorld, sunDir, sunLit, availableSky } from '../ring/const.ts';

import { regionAt } from '../ring/regions.ts';
import {groundRelief,groundVertices,stripUV,turfGeometry} from './ground-relief.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { COMMON, SKY, ATMO } from './skyWgsl.ts';
import { terrainCuts, tileBatch, GRID, BED_DEPTH, type Patch } from './terrain-cuts.ts';
export { nearSpacing } from './terrain-cuts.ts';
import SurveyWorker from './survey.worker.ts?worker&inline';
import {survey} from './survey.ts';
import { createFalls, plungeResponse, pressureLine } from './falls.ts';
import { createSkyIslands } from './sky-islands.ts';
import { cascadeAt, courtSite, poolCurrent, skyPoolAt } from '../ring/sky-islands.ts';
import { kingdom } from './kingdom.ts';
import { millWorks } from './works.ts';
import { Masonry } from '../ring/masonry.ts';
import { loadSurfaces, seam, stripView } from './surfaces.ts';
import { loadGround, L } from './ground.ts';
import { forestSampler, FX, FZ } from '../ring/forest.ts';
import { createTrees } from './trees.ts';
import { createRocks } from './rocks.ts';
import { layoutVillages, villageAllows, MASK } from '../ring/villages.ts';
import { createVillages } from './villages.ts';
import { townsfolk } from '../ring/townsfolk.ts';
import { fitBeds } from './household.ts';
import { createResidents } from './residents.ts';

import { reserved, towpath } from '../ring/trails.ts';

import { createBellcaps } from './flora.ts';
import { createBoats } from './boats.ts';
import { createFauna } from './fauna.ts';
import { REGION_LEN } from '../ring/regions.ts';
import { createSunShadows, sunShafts, softContacts, CAP_DEPTH, NEAR_CASTER, MID_CASTER, SUN_LAND, SUN_NEAR, SUN_MID } from './shadows.ts';

export interface RingScene {
  renderer: THREE.WebGPURenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  pipeline: THREE.RenderPipeline;
  trees: () => number;
  canopyAt: (s:number,z:number) => number;
  shadows: ReturnType<typeof createSunShadows>;

  surfaces: Awaited<ReturnType<typeof loadSurfaces>>;
  looms: Awaited<ReturnType<typeof createVillages>>['looms'];
  lamps: Awaited<ReturnType<typeof createVillages>>['lampsByRoom'];
  wells: Awaited<ReturnType<typeof createVillages>>['wells'];
  advance(dt:number,phi:number,time:number,s:number,z:number):void;
  residents: ReturnType<typeof createResidents>;
  /** bellcap fungi: [s, z, height, tint, rnd] */
  prepareScenery(s:number,z:number,h:number):void;
  bellHull:ReturnType<typeof createBellcaps>['hull'];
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
  chime:Awaited<ReturnType<typeof createVillages>>['chime'];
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
  readonly patches:readonly Patch[];
  readonly tiles:number;
}

// Physical marks live on the receiving surface, not on floating planes.
// Bound both histories regardless of how many times a trail is revisited.
function surfaceTraces(depthAt:(s:number,z:number,h:number,upper?:number)=>number){
  const buffer=(n:number)=>Array.from({length:n},()=>new THREE.Vector4(0,0,0,-1000));
  const prints=buffer(24),rings=buffer(9),sources=buffer(9);
  const speeds=buffer(rings.length);
  // Only continuous sources need throttling. A blade strike or footfall
  // is already a discrete event and must never silence a different body.
  let emitted=new WeakMap<object,number>();
  let foot=0,wave=0;
  const lastSplash=uniform(-10);
  return {prints,rings,speeds,lastSplash,reset(){
      for(const mark of [...prints,...rings])mark.w=-1000;
      foot=wave=0;lastSplash.value=-10;emitted=new WeakMap();
    },get steps(){return foot;},
    tread(s:number,z:number,yaw:number,side:number,time:number){
      prints[foot++%prints.length].set(s-.114*side*Math.sin(yaw),z+.114*side*Math.cos(yaw),Math.atan2(Math.sin(yaw),Math.cos(yaw))+.064*side,time);
    },
    cleft(s:number,z:number,yaw:number,time:number){
      // The direction is modulo 2π. One extra turn outside the range
      // [-π,π] distinguishes a cloven print without another uniform.
      prints[foot++%prints.length].set(s,z,Math.atan2(Math.sin(yaw),Math.cos(yaw))+4*Math.PI,time);
    },
    // Carry each impact with the water, not the hull. Re-evaluate from
    // birth so paused/repeated renders cannot advance a wave.
    transport(time:number){
      if(time-lastSplash.value>2.4)return;
      rings.forEach((r,i)=>{
        const age=time-r.w,src=sources[i];
        if(age<0||age>2.4)return;
        // Midpoint transport follows the changing current through bends.
        // Always integrate from the source, never from the last render.
        const s=src.x+src.z*age*.5,z=src.y+src.w*age*.5;
        const v=r.z<0?poolCurrent(s,z):currentAt(s,z,r.w+age*.5);
        r.x=src.x+v.s*age;r.y=src.y+v.z*age;
      });
    },
    splash(s:number,z:number,time:number,force:number,h=0,source?:object){
      if(source){
        const last=emitted.get(source)??-Infinity;
        if(time>=last&&time-last<.32)return;
        emitted.set(source,time);
      }
      const pool=skyPoolAt(s,z,h),upper=pool!==undefined;
      const flow=upper?poolCurrent(s,z):currentAt(s,z,time);
      const slot=wave++%rings.length;
      const {k,phase,group,broad}=impactWaves(depthAt(s,z,h,pool),force);
      speeds[slot].set(k,phase,group,broad);
      sources[slot].set(s,z,flow.s,flow.z);
      // Sign selects the water layer. A boot in the spring must not
      // create a second wake hundreds of metres below it.
      rings[slot].set(s,z,upper?-force:force,time);
      lastSplash.value=time;
    }};
}

function landscape(world:WorldData){
  return new Promise<ReturnType<typeof survey>>((resolve,reject)=>{
    const worker=new SurveyWorker();
    worker.onmessage=({data})=>{worker.terminate();resolve(data);};
    worker.onerror=e=>{e.preventDefault();worker.terminate();reject(e);};
    worker.postMessage({height:world.height,water:world.water,flow:world.flow});
  }).catch(()=>survey(world));
}

// Device creation, image decoding and terrain inflation have no ordering
// dependency. Start the survey as soon as terrain is available, even if
// the adapter is still opening. Share this one result with the live scene.
export async function createScene(canvas: HTMLCanvasElement, terrainReady: Promise<WorldData>): Promise<RingScene> {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, reversedDepthBuffer: true, trackTimestamp: /[?&](manual|perf)/.test(location.search) });
  const [{world,grids},,ground,surfaces]=await Promise.all([
    terrainReady.then(world=>({world,grids:landscape(world)})),
    renderer.init(),loadGround(),loadSurfaces()
  ]);
  performance.mark('ring:assets');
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
  const uSkyLight=uniform(0), uPhi = uniform(0), uTime = uniform(0), uPx = uniform(0.001), uSunE = uniform(5.0);
  const uCascade=uniform(new THREE.Vector4()); // impact s,z and integrated wind drift
  const uEyeHeight=uniform(0);
  const uCamPos=uniform(new THREE.Vector3());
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

  const villages=layoutVillages(world);
  const {growth,noiseTex,detailAt,groundAt,fitFloors}=groundRelief(world,villages);

  // ---- WGSL helpers ----
  const common = wgsl(COMMON);
  const skyFn: any = wgslFn(SKY.slice(SKY.indexOf('fn skyRadiance')), [common, wgsl(SKY.slice(0, SKY.indexOf('fn skyRadiance')))]);
  const atmoFn: any = wgslFn(ATMO, [common]);
  // cheap sky for reflections: deep blue space with the glow around Erebus (no lensing)
  const skyCheapFn: any = wgslFn(`fn skyCheap(dir: vec3f, sun: vec3f, sunE: f32) -> vec3f {
    let mu = max(dot(dir, sun), 0.0);
    return vec3f(0.006, 0.010, 0.022) + vec3f(1.0, 0.75, 0.5) * sunE * (0.02 * pow(mu, 8.0) + 0.6 * pow(mu, 400.0));
  }`);
  // Surface fill sees a patch of sky; a shaft sees only the solar disc.
  const shadowFn:any=wgslFn(`fn skyVis(P: vec3f, L: vec3f) -> f32 {
    let path = (HW + WALL_T - P.z) / L.z;
    let clearance = RR - length(P.xy + path * L.xy);
    let width = 24. + path * .12;
    let elevation = dot(-normalize(P.xy), L.xy);
    return smoothstep(-width, .32 * width, clearance) * smoothstep(-.62, -.28, elevation);
  }`,[common]); // availableSky in ring/const.ts
  const discFn:any=wgslFn(`fn sunVis(P: vec3f, L: vec3f) -> f32 { return ringShadow(P, L); }`,[common]);

  // the houses first: their lamps and windows make the night light the other materials read
  const masonry = new Masonry(),contacts=softContacts(),court=courtSite();
  const {color:gC,normal:gN,means:gMean}=ground;
  // Finish the street before choosing homes; only then dress the sleeping bays.
  let walkers!: ReturnType<typeof townsfolk>;
  const vill = await createVillages(scene, villages, { masonry,contacts,stone:surfaces.stone, shadowFn, uSun, uSunE, uTime, layer: MID_CASTER }, groundAt, B => {
    kingdom(B,(x,z)=>sampleField(world.height,x,z),world.places,masonry,groundAt);
    fitFloors(masonry);
    performance.mark('ring:streets');
    walkers=townsfolk(villages,groundAt,masonry,(s,z)=>sampleField(world.water,s,z));
    fitBeds(B,walkers.tenants);
    performance.mark('ring:routes');
  });

  const {shore,shoreData,reg,RW,RH,forest,coverData,gradData,packData,grain}=await grids;
  for(let i=0;i<grain.length;i++)growth[i*2]=grain[i];
  performance.mark('ring:land');
  const fSampler=forestSampler(forest);
  const forTex = tex(coverData, FX, FZ, THREE.RGBAFormat, THREE.UnsignedByteType);
  const rTex = tex(reg, RW, RH, THREE.RGBAFormat, THREE.UnsignedByteType);
  const sTex = tex(shoreData, NX, NZ, THREE.RGFormat, THREE.FloatType);
  const gradTex = tex(gradData as any, NX, NZ, THREE.RGFormat, THREE.HalfFloatType);
  const packTex = tex(packData, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType);
  // Height taps and exact foot samples always request level zero. Angular
  // detail and soil can filter away, with no unfiltered high air shimmer.
  for(const map of [noiseTex,gradTex,packTex]){
    map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;
  }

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
  // Exact indices are data, not images. Four crop bytes per word and
  // the original road polyline leave the terrain within 16 sampled
  // textures even when all three shadow ranges interpolate.
  const codes=instancedArray(new Uint32Array(vCode.buffer),'uint').toReadOnly();
  const roadLine=instancedArray(towpath,'float').toReadOnly();
  // These immutable upload copies are not the simulation fields. Keep
  // dimensions for texture queries, but do not retain a second atlas in
  // system memory once the device owns it. A new device needs a fresh scene.
  for(const atlas of [gC,gN,surfaces.stone,villTex,gradTex,sTex,forTex]){
    atlas.onUpdate=()=>{atlas.source.data.data=null;};
  }
  const uVill = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(villages[k].site.s, villages[k].site.z, villages[k].half, villages[k].style.wallPat) : new THREE.Vector4(0, 0, 1, 0)), 'vec4');
  const uRoofC = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(...villages[k].style.roof, 0) : new THREE.Vector4()), 'vec4');
  const uPathC = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(...villages[k].style.path, 0) : new THREE.Vector4()), 'vec4');
  /** village ground at strip (s, z): { m: path, yard, field, roof; code: field code; pc: path colour } */
  const villageAt = (s: any, z: any, lod = false, crops=true) => {
    const vi = s.div(REGION_LEN).floor().add(NV).mod(NV), ii = int(vi);
    const P = (uVill as any).element(ii);
    const uv = vec2(s.sub(P.x), z.sub(P.y)).div(P.z.mul(2)).add(0.5);
    const inside = step(0.0, uv.x).mul(step(uv.x, 1.0)).mul(step(0.0, uv.y)).mul(step(uv.y, 1.0));
    const t = texture(villTex, uv).depth(ii);
    const base = (lod ? t.level(float(0)) : t).mul(inside);
    // Same half-cell origin and seam as roadAt().
    const x=s.div(DX).sub(.5),index=uint(x.floor().add(NX)).mod(uint(NX));
    const pathZ=mix(roadLine.element(index),roadLine.element(index.add(uint(1)).mod(uint(NX))),fract(x));
    // Integrate the four-metre strip across the projected pixel. At
    // grazing angles a single sample would toggle a whole distant lane.
    const delta=z.sub(pathZ);
    const width=lod?float(.65):max(.65,abs(dFdx(delta)).add(abs(dFdy(delta))).mul(.5));
    const road=smoothstep(width.negate(),width,delta.add(2))
      .sub(smoothstep(width.negate(),width,delta.sub(2)));
    const fieldUV=vec2(s.sub(crofts.start),z.add(HW)).div(DX*MASK);
    const plots=texture(villTex,fieldUV).depth(int(NV));
    const weight=crops?(lod?plots.level(float(0)):plots).b:float(0);
    const m=vec4(max(base.r,road),base.g,max(base.b,weight),base.a);
    const outside=weight.greaterThan(base.b);
    const cell=select(outside,fieldUV,uv).mul(MASK).floor().clamp(0,MASK-1);
    const offset=uint(select(outside,int(NV),ii)).mul(uint(MASK*MASK))
      .add(uint(cell.y).mul(uint(MASK))).add(uint(cell.x));
    const word=codes.element(offset.div(uint(4)));
    const code=float(word.shiftRight(offset.mod(uint(4)).mul(uint(8))).bitAnd(uint(255))).mul(select(outside,1,inside));
    return { m, code, pathZ, masonry:P.w.lessThan(3).or(inside.lessThan(.5)), rc: (uRoofC as any).element(ii).xyz, vi };
  };
  // The stone on the road changes with the nearest quarries, not at
  // a district line. The two banks also meet through the last district.
  const pathColour=(s:any)=>{
    const t=s.div(REGION_LEN).add(.5),b=t.floor();
    const path=(i:any)=>(uPathC as any).element(int(i.mod(NV))).xyz;
    return mix(path(b.add(NV-1)),path(b),smoothstep(.39,.61,t.sub(b)));
  };
  const cropAngle=(code:any,vi:any)=>hash(code.mod(64).add(vi.mul(64)).add(0.5)).mul(3.1416);
  const cropRows = (pN: any, code: any, vi: any) => {
    const a=cropAngle(code,vi);
    return sin(dot(pN, vec2(cos(a), sin(a))).mul(6.2832 / 0.9)).mul(0.5).add(0.5);
  };

  // ---- strip helpers in TSL ----
  /** How the land lies at (s, z): ridge (knolls and upper slopes, dry, thin) and hollow (dips and
   *  valley floors, where water and shade gather), each 0..1, from the packed texture's B and A. */
  const lieOf = (pk: any) => {
    const tS = pk.b.sub(0.5).mul(255 / 8), tL = pk.a.sub(0.5).mul(255 / 2);   // metres over the 16 m and 120 m means
    // sensitive to the metre-scale swells of gentle country too (in hills both saturate)
    return { ridge: smoothstep(0.0, 1.0, tS.div(1.6).add(tL.div(9))), hollow: smoothstep(0.0, 1.0, tS.div(-1.3).sub(tL.div(7))) };
  };
  // The chalk apron is wave-cut, not pale grass. A lower strand wears
  // smooth, the cap supports turf. Share the boundary with the blade pass.
  const chalkAt=(s:any,h:any)=>smoothstep(80,518,s).mul(float(1).sub(smoothstep(2350,2920,s)))
    .mul(float(1).sub(smoothstep(9,20,h)));
  const bend = (s: any, h: any, z: any) => { const th = s.div(R), r = float(R).sub(h); return vec3(sin(th).mul(r), cos(th).mul(r).negate(), z); };
  const fTex=tex(growth,NX,NZ,THREE.RGFormat,THREE.UnsignedByteType);
  LAMPS.atP = vill.lampAtP; LAMPS.uSun = uSun; LAMPS.sky = {shadowFn,uSunE};
  const frame = (s: any) => { const th = s.div(R); return { t: vec3(cos(th), sin(th), 0), up: vec3(sin(th).negate(), cos(th), 0) }; };
  const boards=shutters(scene,masonry.windows,surfaces.stone);
  const works = millWorks(scene,masonry,surfaces.stone);
  // strip-frame vector (tangent, up, across) to world
  const fr2 = (fr: { t: any; up: any }, v: any) => fr.t.mul(v.x).add(fr.up.mul(v.y)).add(vec3(0, 0, v.z));

  // ---- wildflowers: drifts of one kind, a different mix per country ----
  // 0 white starwort, 1 yellow cup, 2 blue, 3 red poppy, 4 pink, 5 driftseed (the native thistle
  // whose seeds rise: docs/WORLD.md). The same field places single flowers near the camera and
  // tints the meadow beyond, so a drift reads as colour from afar.
  const strawAt=(s:any,alpha:any)=>select(s.lessThan(15500),alpha,0);
  const flowerField = (q: any, cold: any, arid: any, wet: any, straw:any, d?: any) => {
    const smpN = (k: number, off: number) => {
      const t = texture(noiseTex, ringUV(q,k).add(off));
      return d ? t.grad(ringUV(d.xy,k), ringUV(d.zw,k)) : t.level(float(0));
    };
    const patch = smpN(70, 0.17).r, zone = smpN(300, 0.53).a;
    const dens = smoothstep(0.56, 0.7, patch).mul(straw.mul(wet.mul(.17).sub(.99)).add(1));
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
  const reedZone = (h:any,w:any,basins:any,q:any,shoreDistance:any,grain:any,slope:any) => {
    // Rhizomes spread over sheltered silt. A shallow gravel bar may be
    // at the same level as a reed bed but must not grow a parallel fence.
    const d=h.sub(w);
    const stand=texture(noiseTex,ringUV(q,192,.8,.6)).level(float(0)).g;
    const gaps=texture(noiseTex,ringUV(q,41,.96,-.28).add(stand.mul(.18))).level(float(0)).r;
    const shelter=smoothstep(.76,.13,grain).mul(smoothstep(.49,.11,slope));
    const edge=stand.mul(.46).add(gaps.mul(.54)).add(shelter.mul(.136));
    const patch=smoothstep(.549,.79,edge);
    const band=smoothstep(-.72,-.22,d).mul(smoothstep(1.18,.12,d));
    // The two working piers interrupt the colony, including its distant glow.
    const pier=max(abs(q.x.sub(22500)).div(4.2),abs(q.y.add(112)).div(52));
    const yard=max(abs(q.x.sub(22500)).div(25),abs(q.y.add(105)).div(37));
    const clear=max(abs(q.x.sub((inlet+brink)/2)).div(15),abs(q.y).div(71));
    return band.mul(smoothstep(19,5,shoreDistance)).mul(smoothstep(0.15, 0.45, basins)).mul(patch).mul(shelter.mul(.8).add(.2)).mul(smoothstep(1,1.18,min(clear,min(pier,yard))));
  };

  // ---- terrain ----
  const {upper,detailAmp,detailN,surveyDistance,reliefWeight,tile,edge,gp,sV,zV,snapS,hV,fold,vStrip,localStrip,vAmp}=groundVertices({
    noiseTex,hTex,wTex,gradTex,fTex,villageAt,bend,uCamPos,uCamS,uEyeHeight
  });
  const surfaceSurvey=varying(texture(fTex,stripUV(sV,zV)).level(float(0)).rg,'vSurfaceSurvey');
  const substrate=varying(texture(forTex,stripUV(sV,zV)).level(float(0)).gba,'vSubstrate');

  const traces=surfaceTraces((s,z,h,pool)=>{
    const level=pool??channelAt(s,z,h)??sampleField(world.water,s,z);
    const bed=pool===undefined?groundAt(s,z):masonry.support(s,z,level);
    return level-bed;
  });
  const speeds=uniformArray(traces.speeds,'vec4');
  const bucketBits=Array<number>(64).fill(0);
  const buckets=uniformArray<'uint'>(bucketBits,'uint');
  const candidates:any=wgslFn("fn candidates(bits: u32) -> i32 { return i32(countOneBits(bits)); }");
  const firstSlot:any=wgslFn('fn firstSlot(mask: u32) -> u32 { return countTrailingZeros(mask); }');
  const soles=uniformArray(traces.prints,'vec4'),rings=uniformArray(traces.rings,'vec4');
  // One deposit across the wet margin and the cheaper submerged pass.
  // Evaluate depth on the same folded triangle as the interface.
  const bedDepth=varying(fold(wTex).sub(hV),'vBedDepth');
  const {shoreAt,riverBed}=wetGround({
    ground,gradTex,noiseTex,rTex,sTex,localStrip,coarseShare:surfaceSurvey.r,uTime,uSun,uSunE,frame,shadowFn
  });
  // Shared with the physical tufts below, including during aerial travel.
  const uGrassFade=uniform(1);
  const terrainMat = new THREE.MeshStandardNodeMaterial();
  const landPosition=bend(snapS,hV,zV);
  terrainMat.setupPositionView=stripView;
  terrainMat.positionNode=landPosition;
  // The sun needs the exact same cut and relief, but land is opaque.
  // Using the eye material made the depth pass build the entire ground
  // colour graph just to recover an alpha of one.
  const reliefOnly=new THREE.MeshBasicNodeMaterial();
  reliefOnly.positionNode=landPosition;
  reliefOnly.shadowSide=terrainMat.shadowSide;
  (terrainMat as any).receivedShadowPositionNode=varying(landPosition,'vWorldT');
  {
    // Cost-conscious terrain shading: slope, drainage, forest and noise come from precomputed
    // textures (one sample each), and material layers with no weight here are not sampled at all.
    const s = vStrip.x, h = vStrip.y, z = vStrip.z;
    const uvS = stripUV(s, z);
    const gr=mix(texture(gradTex,uvS).rg,upper.xy,upper.z),gx=gr.x,gz=gr.y;
    const slope = length(vec2(gx, gz));
    const pN = vec2(s, z);
    const dist = length(positionWorld.sub(cameraPosition));
    const rg = texture(rTex, uvS);
    const arid = rg.r, cold = rg.g, terr = rg.b;
    const ash=select(s.greaterThan(16400),substrate.x,0);
    const ride=select(s.lessThan(10000),substrate.y,0);
    const marble=select(s.lessThan(4900),substrate.x,0).mul(upper.z.oneMinus());
    const ice=select(s.greaterThan(9900).and(s.lessThan(12000)),substrate.x,0);
    const sinter=select(s.greaterThan(15000).and(s.lessThan(16400)),substrate.x,0);
    // The cavern stream cannot wet the turf or put it into permanent
    // valley shade. Keep actual overhead canopy, neutralise buried relief.
    const soilMap=texture(packTex,uvS);
    const pk=mix(soilMap,vec4(.12,soilMap.g,.5,.5),upper.z);
    const flow = pk.r.mul(255 / 12);                                    // log2 of drainage cells
    const wet = smoothstep(4.0, 11.0, flow);
    // A regular 18 m lattice used to show through under the sand and
    // short grass. Bend the *sample locations* with slower fields; every
    // axis still closes over the whole ring. Use the undeformed footprint
    // to filter each octave even at a grazing angle.
    const dq = vec4(dFdx(localStrip.xz), dFdy(localStrip.xz));
    const octave=(pitch:number,offset:any)=>texture(noiseTex,ringUV(pN,pitch).add(offset))
      .grad(ringUV(dq.xy,pitch),ringUV(dq.zw,pitch)).mul(2).sub(1);
    const sweep=octave(2400,vec2(.26,.61));
    const hills=octave(615,sweep.ga.mul(.219));
    const folds=octave(114.29,hills.gb.mul(.156));
    const shoots=octave(17.78,folds.ra.mul(.168));
    const n1=hills.r.mul(1.4),n2=folds.g.mul(1.4),n3=shoots.b.mul(1.4);
    const pixel=dist.mul(uPx);
    const n3f = n3.mul(smoothstep(.51,.15,pixel));
    const vari = n1.mul(0.5).add(n2.mul(0.3)).add(n3f.mul(0.2));
    const spacing=max(length(dq.xy),length(dq.zw));
    const footprint=max(spacing.mul(.68),pixel);
    const surface={p:pN,h,dq,noise:noiseTex,n1,n2,pixel,lod:footprint.max(.002).log2()};
    const driftBed=desertBed(gN,pN,dq);
    const dune=driftBed.r;
    // A lip is exposed at a real shoulder. Let a sand skirt cover the
    // chipped foot, and windblown dust settle on the flatter shelves.
    const face=smoothstep(.072,.415,slope);
    const spur=smoothstep(.31,.87,driftBed.b.add(n2.mul(.128)).add(n3f.mul(.048))).mul(face.mul(.68).add(.32));
    const straw=strawAt(s,substrate.z);
    const outcrop=max(select(s.greaterThanEqual(15500),substrate.z,0),spur);
    // Cross the major faults with two oblique planes. Neither has a
    // discontinuity when the dominant component of a normal changes.
    // Use the true footprint of the warped bed before randomising its phase.
    const drift=vec2(n1.mul(3.3).add(n2.mul(.89)).add(h.mul(.115)),n1.mul(1.83).add(n2.mul(.47)));
    const qZH=vec2(z,h).add(drift), qSH=vec2(s,h).add(drift);
    const gradients=(q:typeof qZH)=>vec4(dFdx(q),dFdy(q));
    const dZH=gradients(qZH),dSH=gradients(qSH);
    const joint=h.add(s.mul(.065)).sub(z.mul(.112)).add(n1.mul(5.1)).add(n2.mul(1.72));
    const strike=vec2(s.mul(.824).add(z.mul(.567)).add(h.mul(.241)).add(n1.mul(11)),joint);
    const shear=vec2(z.mul(.824).sub(s.mul(.567)).add(n2.mul(6.23)),joint.add(h.mul(.31)));
    const dStrike=gradients(strike),dShear=gradients(shear);
    const rot = (p:any,k:number) => ringUV(p,k,.8,.6);
    // A single patch must be smaller than one repeat of its photograph.
    // Fine sand shared the broad rock spacing, revealing one more copy
    // of the same fleck at the bottom of a magnified view.
    // Deform the blend cells, not the photographs. An intact pebble
    // keeps its proportions and its normal as the lattice changes.
    const weave=hills.ga.mul(4.7).add(folds.rb.mul(.91));
    const scatter=soilSamples(pN.add(weave),1.42),fines=soilSamples(pN.sub(weave.yx),3.07);
    const fracture=soilSamples(strike.add(weave).mul(.068)),fault=soilSamples(shear.sub(weave).mul(.031));
    const rake=soilSamples(qSH.add(weave).mul(.492)),across=soilSamples(qZH.sub(weave).mul(.492));
    const smp = (t: any, k: number, q: any, d: any, scale: number) => {
      const at=(xy:any)=>texture(t,xy).depth(int(k)).grad(d.xy.div(scale),d.zw.div(scale));
      if(q===pN)return (scale<2.5?fines:scatter)((xy:any,axes:any)=>
        texture(t,xy).depth(int(k)).grad(ringUV(d.xy,scale).mul(axes),ringUV(d.zw,scale).mul(axes)),ringUV(q,scale),true,t===gN);
      const uv=q.div(scale);
      if(q===strike)return fracture(at,uv);
      if(q===shear)return fault(at,uv);
      if(q===qSH)return rake(at,uv);
      if(q===qZH)return across(at,uv);
      return at(uv);
    };
    const farFade = smoothstep(1.12,.24,pixel);
    // Skip a photograph only when its contribution is exactly zero.
    // The physical ground cover beneath it remains at every distance.
    const photo=(fade:any)=>(c:any,amount:number)=>Fn(()=>{
      const v=vec3(1).toVar();
      If(fade.greaterThan(0),()=>{
        const mean=dot(c,vec3(.3,.55,.15));
        v.addAssign(mix(vec3(mean),c,.35).sub(1).mul(fade.mul(amount)));
      });
      return v;
    })();
    const detail=photo(farFade);
    // Retire individual pebbles before an oblique footprint spans a patch.
    const groundFade = smoothstep(.29,.056,max(pixel,spacing.mul(.56)));
    const detailG=photo(groundFade);
    const turfScale=3.12;
    // detail only: each photograph divided by its mean colour; the albedo is set per biome
    const col1 = (k: number, q: any, d: any, scale: number) => smp(gC,k,q,d,scale).rgb.div(vec3(gMean[k][0], gMean[k][1], gMean[k][2]));
    const nrm1 = (k: number, q: any, d: any, scale: number) => smp(gN, k, q, d, scale).xyz.mul(2).sub(1);
    // weights
    // Even the steep face of a dune consists of sand. The buried bedrock
    // shows through only where the same ribs were raised in the bake.
    const mantle=dune.mul(spur.oneMinus()).mul(smoothstep(.48,.94,arid));
    const fineRise=Fn(()=>{
      const detail=float(0).toVar();
      If(vAmp.greaterThan(0),()=>{detail.assign(vAmp.mul(.12).mul(detailN(pN).abs()));});
      return detail;
    })();
    const SH = shoreAt(s, z, h, slope, wet, rg.a,surfaceSurvey.r,upper.z);
    const rockSkin=straw.mul(surfaceSurvey.r).mul(smoothstep(40,83,SH.d));
    const tor=smoothstep(.08,.9,rockSkin.add(n2.mul(.14)).add(n3f.mul(.21))).mul(rockSkin.mul(3).min(1));
    const rockW=max(tor,smoothstep(.5,.9,slope.add(vari.mul(.18)).add(fineRise)).mul(mantle.oneMinus()));
    // Wind strips the exposed brows. Snow persists in the grooves below
    // them and on the side facing away from the off-axis solar aperture.
    const catchment=pk.b.sub(.5).mul(-1.45).add(gz.div(slope.max(1)).mul(.25));
    const highCold=smoothstep(.19,.32,cold).mul(smoothstep(-433,-761,z));
    const snowLine=float(425).add(smoothstep(.48,.95,arid).mul(320)).sub(cold.mul(122))
      .add(n1.mul(46)).add(n2.mul(21)).sub(catchment.mul(62)).sub(highCold.mul(30));
    const snowBase=smoothstep(snowLine,snowLine.add(76),h).mul(float(1).sub(smoothstep(.48,1.53,slope.sub(catchment).add(n2.mul(.38)))));
    const shoreW = SH.beach;
    // Fines settle below a protected bend. A steeper washed shoulder
    // carries coarse, dull gravel rather than a dry cracked field.
    const scoured=surfaceSurvey.r
      .mul(SH.marsh.mul(-.74).add(1));
    const margin=SH.bank.mul(smoothstep(.59,.11,slope)).mul(n3f.mul(.14).add(.92)).clamp(0,1);
    const dampBank=SH.wetBand.mul(n3f.mul(.18).add(.94)).clamp(0,1);
    const chalk=chalkAt(s,h.add(n2.mul(4)));
    const brine=smoothstep(.55,.96,arid).mul(float(1).sub(smoothstep(-650,-532,z)));
    const crust=brine.mul(float(1).sub(smoothstep(280.36,283,h.add(n2.mul(.54)).add(n3f.mul(.13)))));
    const depthBed=bedDepth.max(0);
    // A single umbrella tree shades standing grass. Only closed
    // woodland replaces the whole ground layer with dark leaf litter.
    const litterDepth=pk.g.mul(n3f.mul(.29).add(n2.mul(.16)).add(1));
    // Root overlap deposits litter, not an extra opaque disk of
    // shadow under every isolated tree. Leave the grass in openings.
    const woodW=smoothstep(.44,1,litterDepth).mul(pk.g).mul(.77).mul(straw.oneMinus());
    const lieG = lieOf(pk);
    // bare dry soil where the land is dry and exposed (steep, on ridges), not in random spots
    const bare = smoothstep(0.5, 0.85, arid.add(vari.mul(0.12)).add(slope.mul(0.3)).add(lieG.ridge.mul(0.05)).sub(lieG.hollow.mul(0.1)).sub(wet.mul(0.5)));
    // A low dune slope is not exposed gravel. Wind sorts the fine fraction
    // into the lee; use the same mask for the grains and their relief.
    const windward=gx.mul(.943).add(gz.mul(.333));
    const slip=smoothstep(.14,.45,windward.negate());
    const banked=max(dune,smoothstep(.071,.35,slope).mul(.96)).mul(spur.oneMinus());
    const sheet=smoothstep(.56,.931,arid).mul(banked.mul(.48).add(.52)).mul(spur.oneMinus());
    const lee=max(mantle,sheet.mul(smoothstep(.61,.88,slope.add(n2.mul(.035))).oneMinus()));
    // The sheltered apron accumulates coarse chips. On the moving face
    // the same stones are buried. Break up the margin with wind streaks.
    const settled=dune.sub(driftBed.g).max(0);
    const lag=lee.mul(smoothstep(.23,.88,settled)).mul(spur.oneMinus())
      .mul(smoothstep(.29,.07,slope));
    // A cured pasture is not a sand sheet even when it looks dry.
    const dryW=max(bare.mul(straw.oneMinus()),lee);
    const gravelW = max(terr, smoothstep(0.75, 0.95, arid)).mul(smoothstep(0.15, 0.45, slope.add(n2.mul(0.12)))).mul(0.8)
      .mul(lee.oneMinus());
    const ripplePhase=s.mul(19.4).add(z.mul(6.83)).add(n2.mul(13)).add(n3f.mul(3.6)).add(sin(z.mul(1.36).sub(s.mul(.43))).mul(.64));
    const ripple=lee.mul(lag.oneMinus()).mul(slip.mul(-.76).add(1)).mul(float(1).sub(brine)).mul(float(1).sub(smoothstep(5,21,dist))).mul(n1.mul(.46).add(.77));
    const nMacro = normalize(vec3(gx.negate(), 1, gz.negate()));
    const sideW = smoothstep(0.19, 0.63, float(1).sub(abs(nMacro.y)));
    const useZH=smoothstep(-.25,.25,abs(nMacro.x).sub(abs(nMacro.z)));
    const wallTexture=(tap:typeof col1,k:number,scale:number)=>mix(tap(k,qSH,dSH,scale),tap(k,qZH,dZH,scale),useZH);
    // colour bands of the strata, a few metres to tens of metres thick (the photograph carries the fine bedding)
    const seamDepth=h.add(n1.mul(6)).add(n2.mul(1.7)).add(n3f.mul(.64));
    const band=smoothstep(.31,.91,sin(seamDepth.mul(.21)).add(n2.mul(.62))).mul(.112)
      .sub(smoothstep(.58,.93,sin(seamDepth.mul(.47)).sub(n1.mul(.56))).mul(.076)).add(.978);
    const ON = 0.01;
    /** weights of the canyon floor's grounds and its tone (shared by colour and normals) */
    const canyonGround = (a: any, b: any, c: any, wetK: any, sl: any) => {
      const drift = smoothstep(0.0, 0.9, b.mul(0.8).add(a.mul(0.45)).add(c.mul(0.15))).mul(0.8);
      const crust = smoothstep(0.3, 0.7, wetK.mul(1.3).add(c.mul(0.35)).sub(a.mul(0.2))).mul(smoothstep(0.12, 0.04, sl));
      const varnish = smoothstep(0.2, 1.0, a.mul(-0.7).add(c.mul(0.5)));
      const tone = mix(float(1).add(c.mul(.12)).add(b.mul(.08)).sub(varnish.mul(.163)),float(1),lee);
      return { drift:max(drift.mul(crust.oneMinus()),smoothstep(.15,.88,lee)),crust:crust.mul(lee.oneMinus()),tone };
    };
    const VG = villageAt(s, z);
    // Foot traffic wears through the grass under porticoes. Reuse the
    // occupied-slab field so these aprons stop at the actual quarter.
    // The fragment stage is already at the 16-texture limit. Interpolate
    // this slow field from the same vertices that flatten the doorways.
    const occupied=surfaceSurvey.g;
    // A broken edge belongs to an actual floor. Noise alone used to
    // lay fragments of grey paving on open dunes and pasture.
    const wearNoise=n3f.mul(.24).add(n2.mul(.19)).mul(smoothstep(0,.25,occupied));
    const apron=smoothstep(.18,.8,occupied.add(wearNoise))
      .mul(float(1).sub(smoothstep(.23,.53,slope))).mul(SH.inland.max(smoothstep(.15,1.8,SH.above)));
    // A cut cannot describe a doorway once the whole frontage is
    // subpixel. The village field takes over before then.
    // Flagstones belong to a masonry threshold, not a ring of
    // paving in the grass outside a log cabin.
    const duffWear=select(VG.masonry,0,apron.mul(VG.m.r.oneMinus()).mul(.89));
    const ashlar=select(VG.masonry,apron.mul(smoothstep(.38,.81,occupied))
      .mul(float(1).sub(smoothstep(.23,.66,footprint))),0);
    // Loose fragments in washed cuts and at the shoulder of a path.
    // A rotated second scale shares albedo and surface relief, never
    // screen-space grain. Limit both reads to the patch underfoot.
    const grit=groundFade.mul(float(1).sub(smoothstep(.006,.04,footprint)))
      .mul(float(1).sub(smoothstep(.29,.68,slope))).mul(float(1).sub(lee.mul(.82)))
      .mul(max(SH.bank,max(shoreW.mul(.52),max(gravelW,max(terr.mul(.54),VG.m.r.mul(.71))))))
      .mul(smoothstep(-.43,.45,n2.add(n3f.mul(.43))));
    const chips=rot(pN,.97).add(.373),chipD=vec4(rot(dq.xy,.97),rot(dq.zw,.97));
    // At a low eye angle grass tips hide their own roots. An oblique
    // pixel crosses a much longer strip than its face-on width. Keep
    // the change of pasture, but temper the gaps and self-shadow.
    const graze=smoothstep(pixel.mul(1.17),pixel.mul(2.55),spacing);
    // Where whole tufts are drawn, don't paint a second canopy under them.
    const tips=smoothstep(.022,.069,pixel).mul(.56).add(.44);
    // Straw loses contrast at the tips, not between whole stands. Keep
    // the windrows when a pixel covers several tufts.
    const heads=straw.mul(smoothstep(.81,.11,pixel).mul(.053));
    const canopy=graze.mul(-.24).add(1).mul(heads.oneMinus()).mul(tips);
    // Dry seed heads diffuse light; the short grazed table does not
    // share the glossy, deeply furrowed relief of a dense green meadow.
    const leafCover=canopy.mul(straw.mul(-.19).add(1));
    const profile=canopyProfile(pN,footprint,lieG,float(1).sub(max(max(rockW,dryW),max(snowBase,ice))));
    const cover=groundCover(gN,surface,{
      profile,
      canopy:leafCover,
      lee,slip,lag,snow:max(ice,snowBase),dry:dryW,
      stone:max(max(max(rockW,gravelW),max(outcrop,brine)),max(max(shoreW,ash),max(max(ashlar,VG.m.r),max(max(chalk,sinter),marble)))),
      wood:max(woodW,ride),water:smoothstep(.04,2.3,depthBed),work:max(apron,max(VG.m.r,VG.m.a)),
    });
    // A snow edge follows the cuts in exposed shale. Retain some of
    // the dusty transition, but let complete drifts and small outcrops meet.
    const crustEdge=snowBase.mul(snowBase.oneMinus()).mul(4);
    const bank=snowBase.add(cover.z.mul(1.76).add(n2.mul(.146)).add(n3f.mul(.13)).mul(crustEdge));
    const snowW=mix(snowBase,smoothstep(.21,.68,bank),.86);
    const exposed=max(max(rockW,dryW),max(snowW,woodW));
    const flutes=Fn(()=>{
      const f=vec3(0).toVar();
      If(snowW.greaterThan(ON),()=>{f.assign(snowFlutes(surface,windward).mul(snowW));});
      return f;
    })();
    const dryLand = Fn(() => {
      const alb=vec3(0).toVar();
      // A full layer of sand has no underlying grass to resolve. Skip
      // the meadow and flower reads together, including in the distance.
      If(dryW.lessThan(1).and(ice.lessThan(1)).and(snowW.lessThan(1)).and(rockW.lessThan(1)),()=>{
        // Bare ground is soil even under a productive stand. Grass
        // pigments live on the plant draw, never on a dry gully floor.
        const humus=vec3(.125,.083,.046);
        const dust=vec3(.281,.144,.058);
        const soil=mix(humus,dust,straw.max(arid.mul(.66))).mul(wet.mul(-.19).add(1));
        const grit=detailG(col1(L.dry,pN,dq,turfScale),1.04);
        const litter=soil.mul(grit).mul(n2.mul(.16).add(1));
        alb.assign(litter);
        // A 7 cm cup on a 45 cm pitch covers less than 2% of the soil.
        // Let small flecks carry that area past the last whole flower.
        If(dist.lessThan(134).and(dist.greaterThan(16)),()=>{
          const ffT=flowerField(pN,cold,arid,wet,straw,dq);
          const tint=select(ffT.sp.equal(1),vec3(.66,.46,.03),select(ffT.sp.equal(3),vec3(.62,.05,.025),vec3(.62,.20,.4)));
          const blooming=ffT.sp.equal(1).or(ffT.sp.equal(3)).or(ffT.sp.equal(4));
          const flowers=ffT.dens.mul(smoothstep(16,23,dist)).mul(smoothstep(134,53,dist));
          const petals=select(ffT.sp.equal(3),.036,.016);
          const flecks=shoots.g.mul(1.55).add(1).max(0);
          alb.assign(mix(alb,tint,flowers.mul(flecks).mul(select(blooming,petals,0))));
        });
      });
      If(dryW.greaterThan(ON), () => {
        const dryAlb = vec3(.34,.28,.2).toVar();
        If(terr.lessThan(.99).and(groundFade.greaterThan(ON)),()=>{
          dryAlb.mulAssign(detailG(col1(L.dry,pN,dq,4),1.1));
        });
        // canyon country is not one ground: red gravel for the most part, drifts of paler sand,
        // cracked crust only on the flats where water stands after rain, and dark desert varnish
        // in patches tens to hundreds of metres across
        If(terr.greaterThan(ON), () => {
          const CW = canyonGround(n1, n2, n3f, wet, slope);
          const gravel=vec3(.36,.19,.11).toVar(),crust=vec3(.44,.30,.20).toVar();
          const sand=duneGrain(surface,lee,slip).toVar();
          const stoss=smoothstep(.005,.32,windward.add(lieG.ridge.mul(.105)));
          sand.mulAssign(mix(vec3(1),vec3(1.129,1.172,1.223),stoss.mul(lee)));
          const fragments=smoothstep(.036,.193,cover.z.negate().add(n3f.mul(.054)));
          const shingle=lag.mul(fragments.mul(.55).add(.058));
          If(groundFade.greaterThan(ON),()=>{
            If(lee.lessThan(.99).or(lag.greaterThan(ON)),()=>{
              gravel.mulAssign(detailG(col1(L.gravel,pN,dq,3.2),1));
              crust.mulAssign(detailG(col1(L.dry,pN,dq,4),.9));
            });
            const speck=smoothstep(.117,.018,max(pixel,spacing.mul(.5)));
            If(speck.greaterThan(ON),()=>{
              sand.mulAssign(detailG(col1(L.sand,pN,dq,1.73),0.76).max(.53).sub(1).mul(speck).add(1));
            });
          });
          const comb=sin(ripplePhase).mul(.082).add(sin(ripplePhase.mul(2)).mul(.028)).mul(ripple);
          const floor=mix(sand.mul(comb.add(1)),gravel.mul(vec3(1.19,1.12,.87)),shingle);
          const g0=mix(mix(gravel,floor,CW.drift),crust,CW.crust).mul(CW.tone);
          dryAlb.assign(mix(dryAlb, g0, terr));
        });
        alb.assign(mix(alb, dryAlb, dryW));
      });
      If(woodW.greaterThan(ON), () => {
        const moss=smoothstep(.12,.72,wet.add(lieG.hollow.mul(.32)).add(n3f.mul(.43)));
        const humus=mix(vec3(.121,.075,.035),vec3(.063,.099,.039),moss);
        alb.assign(mix(alb,humus.mul(detail(col1(L.forest,pN,dq,3),1.04)),woodW));
      });
      If(gravelW.greaterThan(ON), () => { alb.assign(mix(alb, vec3(0.24, 0.14, 0.09).mul(detail(col1(L.gravel, pN, dq, 2.5), 1.2)), gravelW)); });
      If(rockW.greaterThan(ON), () => {
        // Retire the small rock photograph as soon as it no longer
        // survives filtering. Sides turn around corners without a seam.
        const raw=vec3(1).toVar();
        If(groundFade.greaterThan(ON),()=>{
          If(sideW.lessThan(.99),()=>{raw.assign(col1(L.rock,pN,dq,8));});
          If(sideW.greaterThan(ON),()=>{
            const side=wallTexture(col1,L.rock,8).toVar();
            If(terr.greaterThan(ON),()=>{side.assign(mix(side,wallTexture(col1,L.strata,11),terr));});
            raw.assign(mix(raw,side,sideW));
          });
        });
        const beds=col1(L.strata,strike,dStrike,37);
        const faults=col1(L.rock,shear,dShear,87);
        const value=(p:any)=>dot(p,vec3(.32,.52,.16)).sub(1);
        const crags=smoothstep(.4,1.35,slope).mul(float(1).sub(smoothstep(1200,3800,dist)));
        const seam=value(beds).mul(.74).add(value(faults).mul(.91)).clamp(-.68,.76);
        const face=seam.mul(crags).add(1).max(.27);
        const oxide=smoothstep(-.7,.8,n1.mul(.63).add(n2.mul(.32)).add(terr).add(seam.mul(.36)));
        const pale=mix(vec3(.087,.098,.11),vec3(.206,.173,.133),oxide);
        const patina=mix(vec3(.099,.077,.057),vec3(.281,.228,.186),seam.mul(.74).add(.5).clamp(0,1));
        const mineral=mix(mix(pale,vec3(.41,.139,.058).mul(band),arid.sub(.3).mul(1.4).clamp(0,1)),patina,tor);
        const scree=detailG(raw,1.12).max(vec3(.14));
        alb.assign(mix(alb,cliffLayers(surface,crags,mineral.mul(scree).mul(face)),rockW));
      });
      If(shoreW.greaterThan(ON), () => { alb.assign(mix(alb, mix(vec3(0.31, 0.28, 0.21), vec3(0.25, 0.235, 0.20), SH.sea.oneMinus().mul(0.7)).mul(detail(col1(L.sand, pN, dq, 3.0), 1.0)), shoreW)); });
      // banks: dark earth and mud where no beach forms (rivers, marsh, grassy lake edges)
      If(margin.greaterThan(ON),()=>{
        const fine=detailG(col1(L.sand,pN,dq,1.65),.89);
        const grit=detailG(col1(L.gravel,pN,dq,2.76),.79).min(vec3(1.78));
        const loam=mix(vec3(.168,.123,.079),vec3(.068,.066,.036),SH.marsh);
        const gravel=mix(vec3(.157,.144,.118),vec3(.223,.164,.107),arid);
        const sediment=mix(loam.mul(fine),gravel.mul(grit),scoured);
        alb.assign(mix(alb,sediment.mul(n2.mul(.16).add(1)),margin));
      });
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
        const lava=beach.mul(slag).mul(cliffLayers(surface,face,vec3(1)));
        alb.assign(mix(alb,lava,ash.mul(rockW.mul(-.32).add(.95))));
      });
      If(outcrop.greaterThan(ON),()=>{
        const vein=smoothstep(-.25,.49,n2.add(n1.mul(.54)).add(sin(h.mul(.207).add(n2.mul(2))).mul(.27)));
        const oxide=mix(vec3(.438,.185,.091),vec3(.277,.087,.046),vein);
        const grit=detailG(col1(L.gravel,pN,dq,2.19),.78);
        const dryRock=oxide.mul(grit).toVar();
        If(spur.greaterThan(ON),()=>{
          // Only the exposed part carries the tilted beds. Fine seams
          // resolve into broader courses as the projected area grows.
          const cut=col1(L.strata,strike,dStrike,37);
          const chip=dot(cut,vec3(.32,.52,.16)).sub(1).clamp(-.53,.58);
          const wall=detail(wallTexture(col1,L.rock,6.8),.88);
          const bed=h.add(s.mul(.065)).sub(z.mul(.112)).add(n1.mul(2.74)).add(n2.mul(.38));
          const seam=sin(bed.mul(.83).add(n1)).add(sin(bed.mul(1.36)).mul(.55));
          const tread=bed.mul(2.65).add(seam).add(chip.mul(1.27));
          const split=smoothstep(.81,1,cos(tread));
          const ridge=sin(tread).mul(.09).sub(split.mul(.18)).mul(smoothstep(1.3,.23,footprint));
          const tone=smoothstep(-.81,.77,seam.add(chip).add(vein).sub(.34));
          // Ochre beds share the sand's mineral colour; the slope
          // mask above already leaves a sand skirt on gentler shelves.
          const rind=mix(vec3(.325,.141,.048),vec3(.473,.235,.084),tone);
          const marks=chip.mul(.72).add(ridge).add(1);
          dryRock.assign(mix(dryRock,rind.mul(marks).mul(mix(grit,wall,face)),spur));
        });
        alb.assign(mix(alb,dryRock,outcrop.mul(rockW.mul(.21).add(.73))));
      });
      If(ride.greaterThan(ON),()=>{
        const needles=detailG(col1(L.forest,pN,dq,2.62),1.08);
        const duff=mix(vec3(.081,.054,.027),vec3(.051,.088,.027),smoothstep(-.3,.38,n2.add(n3f)));
        alb.assign(mix(alb,duff.mul(needles),ride.mul(.83)));
      });
      return alb;
    })();
    // Catchment size is not standing water. A dry channel on a
    // slope should not stain every surface along its drainage path.
    const seep=smoothstep(10,13,flow).mul(smoothstep(2.4,.2,SH.above).mul(SH.inland.oneMinus()))
      .mul(dampBank.oneMinus()).mul(lee.oneMinus());
    const albedo = Fn(() => {
      const alb=dryLand.toVar();
      alb.mulAssign(dampBank.mul(-.31).add(1).mul(seep.mul(-.16).add(1)));
      // Beyond individual stalks, show the tops of the reed beds instead
      // of outlining every island with a solid band of dark mud.
      const sedge=SH.marsh.mul(smoothstep(6,36,dist)).mul(smoothstep(-.24,.11,SH.above));
      If(sedge.greaterThan(ON),()=>{
        const stand=reedZone(h,SH.level,rg.a,pN,SH.d,surfaceSurvey.r,slope);
        const straw=smoothstep(.32,1.52,SH.above.add(n2.mul(.48)).add(n3f.mul(.21)));
        const blades=mix(vec3(.043,.081,.03),vec3(.165,.134,.049),straw);
        alb.assign(mix(alb,blades.mul(n3f.mul(.25).add(1)),stand.mul(sedge).mul(.76)));
      });
      // village ground: strip fields, trodden yards, dirt lanes
      If(VG.m.b.greaterThan(ON), () => {
        const rows = mix(float(0.5),cropRows(pN,VG.code,VG.vi),smoothstep(.57,.12,spacing));
        const type = VG.code.div(64).floor();
        const soil = vec3(0.14, 0.10, 0.065);
        let fa: any = mix(vec3(0.27, 0.21, 0.085), vec3(0.42, 0.33, 0.13), rows);                 // wheat
        fa = select(type.equal(2), mix(soil, vec3(0.065, 0.115, 0.03), smoothstep(0.3, 0.7, rows)), fa);   // greens
        fa = select(type.equal(3), soil.mul(rows.mul(0.35).add(0.8)), fa);                      // ploughed
        const headland=swaths(pN,VG.code,VG.vi,cropAngle(VG.code,VG.vi),spacing);
        const harvest=hash(VG.code).mul(.28).add(.83).add(n2.mul(.12)).mul(headland);
        alb.assign(mix(alb,fa.mul(harvest).mul(detail(col1(L.dry,pN,dq,4.0),.8)),VG.m.b.mul(.91)));
      });
      If(VG.m.g.add(VG.m.r).add(VG.m.a).greaterThan(ON), () => {
        // Paired wheel runs wander together. Broken turf survives between
        // them, but not under the town aprons or the roofs.
        const track=abs(z.sub(VG.pathZ).add(n1.mul(.38)).add(n2.mul(.17)).add(n3f.mul(.035)));
        const rut=abs(track.sub(.78).add(n2.mul(.046)));
        const wear=float(1).sub(smoothstep(.075,.236,rut));
        const verge=float(1).sub(smoothstep(.09,.54,track));
        const country=float(1).sub(max(VG.m.g,VG.m.a)).mul(float(1).sub(smoothstep(.085,.4,footprint)));
        const surviving=smoothstep(-.24,.45,n2.add(n3f.mul(.46))).mul(verge).mul(country);
        const darken=wear.mul(n3f.mul(.094).add(.24)).mul(country);
        const dirt = mix(pathColour(s),vec3(.134,.124,.058),surviving.mul(.78))
          .mul(detail(col1(L.sand, pN, dq, 2.0), 1.3)).mul(float(1).sub(darken));
        alb.assign(mix(alb, mix(alb, dirt, 0.35), VG.m.g.mul(0.7)));
        alb.assign(mix(alb, dirt, max(VG.m.r, VG.m.a)));
        // from afar the houses are smaller than a pixel: the ground under them takes the roof colour
        alb.assign(mix(alb, VG.rc.mul(0.85), VG.m.a.mul(smoothstep(450.0, 1100.0, dist))));
      });
      If(duffWear.greaterThan(ON),()=>{
        const duff=detailG(col1(L.forest,pN,dq,3.5),.9);
        const litter=mix(vec3(.067,.057,.028),vec3(.163,.119,.066),smoothstep(-.46,.56,n2.add(n3f.mul(.63))));
        alb.assign(mix(alb,litter.mul(duff),duffWear));
      });
      If(ashlar.greaterThan(ON),()=>{
        // Half-bonded flags at different widths. Filter mortar using the
        // continuous coordinates before a row wraps or its offset changes.
        const t=z.mul(2.57).add(n3f.mul(.069)),row=t.floor();
        const u=s.add(n3f.mul(.023)).mul(hash(row.add(7150)).mul(.54).add(1.29)).add(row.mul(.473));
        const dx=abs(fract(u).sub(.5)),dz=abs(fract(t).sub(.5));
        const joint=smoothstep(.446,.496,max(dx,dz)).mul(float(1).sub(smoothstep(.013,.085,spacing)));
        const resolved=float(1).sub(smoothstep(.115,.36,spacing));
        const face=hash(row.add(7150).mul(167).add(u.floor())).sub(.5).mul(.23).mul(resolved).add(.975);
        const stone=detailG(col1(L.rock,pN,dq,3.6),.86);
        const shade=face.mul(float(1).sub(joint.mul(.48)));
        const paving=mix(vec3(.156,.126,.093),vec3(.312,.276,.207),smoothstep(-.11,.82,n2.add(occupied.mul(.61))));
        const wear=ashlar.mul(float(1).sub(VG.m.b)).mul(.92);
        alb.assign(mix(alb,paving.mul(stone).mul(shade),wear));
      });
      If(grit.greaterThan(ON),()=>{alb.assign(alb.mul(detailG(col1(L.gravel,chips,chipD,1),.62).sub(1).mul(grit).add(1)));});
      // Scree shows through where the snow breaks up. Avoid the yellow
      // pasture that used to reach right to the edge of the glacial ice.
      const moraine=highCold.mul(smoothstep(331,413,h)).mul(rockW.oneMinus());
      If(moraine.greaterThan(ON),()=>{
        const shale=detailG(col1(L.gravel,pN,dq,2.56),1.17);
        alb.assign(mix(alb,vec3(.132,.126,.115).mul(shale).mul(n2.mul(.34).add(1)),moraine));
      });
      If(snowW.greaterThan(ON), () => {
        const firn=detail(col1(L.snow,pN,dq,5),.87);
        const fresh=smoothstep(-.26,.34,catchment.add(flutes.z.mul(.33)).add(cover.z.mul(1.68)).add(n2.mul(.17)).sub(slope.mul(.51)).add(.17));
        const rime=mix(vec3(.447,.562,.652),vec3(.657,.698,.725),fresh);
        alb.assign(mix(alb,rime.mul(firn).mul(flutes.z.mul(.128).add(1)),snowW));
      });
      If(marble.greaterThan(ON),()=>{
        // A bed of green-grey calcite, dark seams below the drip line.
        const chalk=detailG(col1(L.rock,pN,dq,5.17),1.03);
        const floor=detailG(col1(L.gravel,pN,dq,1.13),.84);
        const top=smoothstep(14,28,h.add(n1.mul(4.5)).add(n2.mul(3))).mul(smoothstep(1.12,.36,slope));
        const band=sin(h.mul(3.8).add(n2.mul(9))).mul(.092).add(.92);
        const karst=mix(vec3(.147,.162,.138),vec3(.461,.424,.323),smoothstep(.02,.74,slope.add(n2.mul(.31))));
        const bed=karst.mul(band);
        const fault=wallTexture(col1,L.strata,10.7);
        const vein=mix(chalk,detail(fault,1.08),smoothstep(.28,.81,slope));
        const drip=sin(h.mul(1.43).add(n2.mul(6))).mul(.15).add(.93);
        alb.assign(mix(alb,bed.mul(vein).mul(floor.mul(.53).add(.47)).mul(drip),marble.mul(top.oneMinus())));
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
        alb.assign(mix(alb,glacierGrain(surface,slope,pk.b).mul(frost),ice));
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
      // No final noise multiplier: each physical material already owns
      // its pigment. Otherwise one stain spans grass, snow and buildings.
      return alb;
    })();
    const kd = smoothstep(1.12,.084,footprint).mul(1.1).mul(max(groundFade,rockW.mul(farFade)));
    const detailNormal = Fn(() => {
      const nd = vec3(0, 0, 1).toVar();
      If(groundFade.greaterThan(ON).or(rockW.greaterThan(ON).and(farFade.greaterThan(ON))), () => {
        If(dryW.lessThan(.99).and(rockW.lessThan(.99)),()=>{nd.assign(mix(nd,nrm1(L.dry,pN,dq,turfScale),canopy));});
        If(chalk.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.gravel,pN,dq,1.85),chalk));});
        If(dryW.greaterThan(ON), () => {
          const dn=vec3(0,0,1).toVar();
          If(lee.lessThan(.99),()=>{dn.assign(nrm1(L.dry,pN,dq,4));});
          If(terr.greaterThan(ON),()=>{
            const CW=canyonGround(n1,n2,n3f,wet,slope),drift=vec3(0,0,1).toVar();
            const fine=smoothstep(.135,.034,max(pixel,spacing.mul(.5)));
            If(fine.greaterThan(ON),()=>{drift.assign(mix(drift,nrm1(L.sand,pN,dq,1.73),fine));});
            const film=CW.drift.mul(lag.mul(-.82).add(1));
            If(film.lessThan(.99),()=>{drift.assign(mix(nrm1(L.gravel,pN,dq,3.2),drift,film));});
            dn.assign(mix(dn,drift,CW.crust.oneMinus().mul(terr)));
          });
          const rib=cos(ripplePhase).mul(.173).add(cos(ripplePhase.mul(2)).mul(.062)).mul(ripple);
          dn.assign(mix(dn,vec3(dn.xy.mul(.43),1),lee).add(vec3(.943,.333,0).mul(rib)));
          nd.assign(mix(nd, dn, dryW));
          If(crust.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.dry,pN,dq,1.6),crust.mul(.64)));});
        });
        If(woodW.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.forest,pN,dq,3),woodW));});
        If(ride.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.forest,pN,dq,2.62),ride.mul(.83)));});
        If(substrate.x.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.gravel,pN,dq,2.19),substrate.x));});
        If(gravelW.greaterThan(ON), () => { nd.assign(mix(nd, nrm1(L.gravel, pN, dq, 2.5), gravelW)); });
        If(rockW.greaterThan(ON), () => {
          const chip=vec3(0,0,1).toVar();
          If(sideW.lessThan(.99),()=>{chip.assign(nrm1(L.rock,pN,dq,8));});
          If(sideW.greaterThan(ON),()=>{
            const side=wallTexture(nrm1,L.rock,8).toVar();
            If(terr.greaterThan(ON),()=>{side.assign(mix(side,wallTexture(nrm1,L.strata,11),terr));});
            chip.assign(mix(chip,side,sideW));
          });
          nd.assign(mix(nd,chip,rockW));
        });
        If(shoreW.greaterThan(ON), () => { nd.assign(mix(nd, nrm1(L.sand, pN, dq, 3.0), shoreW)); });
        If(margin.greaterThan(ON),()=>{
          const grit=mix(nrm1(L.sand,pN,dq,1.65),nrm1(L.gravel,pN,dq,2.76),scoured);
          nd.assign(mix(nd,grit,margin.mul(.77)));
        });
        If(duffWear.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.forest,pN,dq,3.5),duffWear));});
        If(ashlar.greaterThan(ON),()=>{nd.assign(mix(nd,nrm1(L.rock,pN,dq,3.6),ashlar));});
        If(grit.greaterThan(ON),()=>{
          const c=nrm1(L.gravel,chips,chipD,1);
          nd.assign(normalize(nd.add(vec3(c.x.mul(.8).add(c.y.mul(.6)),c.y.mul(.8).sub(c.x.mul(.6)),0).mul(grit).mul(.69))));
        });
        If(snowW.greaterThan(ON), () => { nd.assign(mix(nd, nrm1(L.snow, pN, dq, 5.0), snowW)); });
        // the ground photographs' bumps fade sooner than the rock's, like their colour
        nd.assign(mix(vec3(0, 0, 1), nd, mix(groundFade,farFade,rockW)));
      });
      return nd;
    })();
    // Large-scale sky occlusion survives the shadow cascade and costs no
    // extra fetch: the two means are already shared with the meadow shader.
    // Recover the actual rise/run over the 16 and 120 metre surveys.
    // A gentle hollow hides little of the sky. Do not give it a dark
    // albedo mask or count overlapping horizons twice.
    const shortRise=float(.5).sub(pk.b).mul(255/(8*16));
    const longRise=float(.5).sub(pk.a).mul(255/(2*120));
    const horizon=max(shortRise,longRise).max(0);
    const obscured=horizon.mul(horizon);
    const shelter=obscured.div(obscured.add(1));
    // A separate heel and forefoot, with a raised lip of displaced grain.
    // The terrain already accounts for the bank, leeward sand and snowline.
    const soft=max(max(snowW,lee.mul(crust.oneMinus())),max(shoreW,max(SH.wetBand,SH.bank.mul(.66))));
    const tread=Fn(()=>{
      const pressed=float(0).toVar(),rim=float(0).toVar();
      If(dist.lessThan(17).and(soft.greaterThan(.1)),()=>{
        const cell=pN.mul(.5).floor();
        const key=int(cell.x).bitAnd(7).add(int(cell.y).bitAnd(7).mul(8));
        const mask=buckets.element(key).toVar();
        const count=candidates({bits:mask}).toVar();
        Loop(count,()=>{
          const i=firstSlot({mask}).toVar();
          mask.assign(mask.bitAnd(mask.sub(uint(1))));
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
    // Hollow ground sees less of the sky, not less direct sunlight.
    // Keep direct light tied to a caster, not a moving noise texture.
    // The substrate supplies the dark end. The exposed ends of grass,
    // snow and sand catch light; a gap between them is not black soil.
    const pigment=cover.z.max(0).add(cover.z.min(0).mul(.42));
    const dyed=pigment.mul(mix(vec3(1.08,1,.65),vec3(1.22,1.04,.74),max(snowW,ice))).add(1).clamp(.72,1.6);
    // Evaluate the common deposit before any biome branch needs a
    // component of it; otherwise the sand pass also inlines every layer.
    const shaded=dyed.mul(albedo).mul(tread).mul(contacts.factor(positionWorld,dist));
    // The split at BED_DEPTH only changes draw cost. Finish the entire
    // material transition before it, including the specular lobe and
    // indirect light. Keep bed texture reads out of dry fragments.
    const bed=riverBed(pN,uvS,depthBed);
    // Washed sand on the exposed toe continues a little above the
    // waterline. Keep the dry side off the buried water grid.
    const toe=depthBed.sub(SH.above.max(0).mul(smoothstep(.24,0,depthBed))).add(n3f.mul(.049).mul(smoothstep(.26,0,depthBed)));
    const deposit=smoothstep(n3f.mul(.126).sub(.38),BED_DEPTH*.82,toe)
      .mul(smoothstep(6,1,SH.d).max(smoothstep(0,.24,depthBed)));
    const shoreMix=(dry:any,wet:any)=>Fn(()=>{
      const value=vec3(dry).toVar();
      If(deposit.greaterThan(0),()=>{value.assign(mix(value,wet,deposit));});
      return value;
    })();
    terrainMat.colorNode=Fn(()=>{
      // Schedule gradients on both sides of material boundaries. Leaving
      // them in a selective branch can sample a different mip at its edge.
      dq.toConst();footprint.toConst();
      dZH.toConst();dSH.toConst();dStrike.toConst();dShear.toConst();
      return shoreMix(shaded,bed.direct);
    })();
    // slope of the fine relief, by central differences over 0.7 m
    const E = 0.7;
    // Preserve the real displacement underfoot. Past a metre per pixel
    // the sub-metre difference aliases: the filtered cover carries it.
    const delta=Fn(()=>{
      const fade=float(1).sub(smoothstep(.34,1.18,footprint));
      const grad=vec2(0).toVar();
      If(vAmp.greaterThan(0).and(fade.greaterThan(ON)),()=>{
        const rise=(a:any)=>detailN(pN.add(a)).sub(detailN(pN.sub(a)));
        grad.assign(vec2(rise(vec2(E,0)),rise(vec2(0,E))).mul(vAmp.mul(fade).div(2*E)));
      });
      return grad;
    })();
    const rdx=delta.x,rdz=delta.y;
    // A dune's long, very smooth ramps carry light much farther than
    // the gravel ripples in a trough. Keep relief coherent at distance.
    const grain=lee.mul(-.934).add(1).add(lag.mul(.101))
      .mul(mix(canopy,1,exposed));
    // A 4 m height gradient rounds both sides of a sharp brink into
    // one ramp. Rotate its normal towards the resolved face, only on
    // convex mobile crests, without dyeing one face permanently dark.
    const lip=driftBed.g.mul(lee).mul(smoothstep(.517,.606,pk.b))
      .mul(float(1).sub(smoothstep(.24,.49,windward.add(.127).abs())));
    const curl=smoothstep(-.212,-.086,windward).mul(.29).sub(.145).mul(lip);
    // Compensate for the smoothing of the short face by the 4 m survey.
    const rakeWind=lee.mul(.165).add(1);
    const nS = normalize(vec3(gx.mul(rakeWind).add(rdx.mul(grain)).add(curl.mul(.943)).negate().add(cover.x).add(flutes.x).add(detailNormal.x.div(detailNormal.z.max(.2)).mul(kd)),
      1,gz.mul(rakeWind).add(rdz.mul(grain)).add(curl.mul(.333)).negate().add(cover.y).add(flutes.y).add(detailNormal.y.div(detailNormal.z.max(.2)).mul(kd))));
    const fr = frame(s);
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    terrainMat.normalNode=normalize(shoreMix(transformNormalToView(nW),bed.normal));
    // Exposed wind crust is harder and glossier than sheltered drift.
    const powder=smoothstep(-.38,.31,catchment.add(flutes.z.mul(.48)).sub(slope.mul(.54)));
    const dryRoughness = mix(mix(float(0.92), powder.mul(.31).add(.53), snowW),float(.34),ice).mul(seep.mul(-.25).add(1)).mul(float(1).sub(dampBank.mul(.49))).add(cover.w).clamp(.26,1);
    terrainMat.roughnessNode=mix(dryRoughness,bed.roughness,deposit);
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
      If(day.lessThan(0.99).and(rg.a.greaterThan(0.15)), () => { g.assign(vec3(1.0, 0.5, 0.14).mul(reedZone(h,SH.level,rg.a,pN,SH.d,surfaceSurvey.r,slope)).mul(float(1).sub(day)).mul(smoothstep(35.0, 120.0, dist)).mul(0.035)); });
      return g;
    })();
    // A bank in sand receives substantial warm diffuse light from the
    // adjacent sunlit floor. Keep the cast shadow and the actual gradient.
    const bounce=lee.mul(day).mul(uSunE).mul(dot(fr.up,uSun).max(0)).mul(upness.oneMinus().mul(.33).add(.022));
    // Light from adjacent sunlit stems reaches the lower faces of
    // a stand. Keep night, solid rock and cast shadows distinct.
    // On a cut bank use the opposite, lit shoulder for the bounce.
    // Its contribution is strongest on the face turned away from
    // direct sun, not on both sides of every ridge.
    const incidence=dot(fr.up,uSun).max(0);
    const leeFace=incidence.sub(dot(nW,uSun)).clamp(0,1);
    const litterBounce=pk.g.mul(.084).add(lieG.hollow.mul(.038));
    const strawLight=straw.mul(rockW.oneMinus()).mul(day).mul(uSunE)
      .mul(incidence).mul(leeFace.mul(.14).add(litterBounce).add(.052));
    const fill=ambient(day,upness,uSunE,dot(fr.up,uSun),dot(nW,uSun))
      .add(vec3(1,.65,.295).mul(strawLight))
      .add(vec3(1,.566,.268).mul(bounce)).mul(shelter.oneMinus())
      // The mask follows the rotated walls, not the wider garden plots.
      .mul(float(1).sub(VG.m.a.mul(.48).mul(smoothstep(88,28,dist))));
    terrainMat.emissiveNode=shoreMix(shaded.mul(fill.add(lampLight(P,day))).add(villGlow).add(reedGlow),bed.indirect);
  }
  // The height field behind the viewer is needed only in the sun passes.
  const landEye=tileBatch(),landSun=tileBatch(),landNear=tileBatch(),landMid=tileBatch();
  const terrain=new THREE.Mesh(landEye.geometry,terrainMat),caster=new THREE.Mesh(landSun.geometry,reliefOnly);
  terrain.frustumCulled=false;terrain.receiveShadow=true;terrain.renderOrder=1;
  caster.frustumCulled=false;caster.castShadow=true;caster.layers.set(SUN_LAND);
  const localCaster=new THREE.Mesh(landNear.geometry,reliefOnly);
  localCaster.layers.set(SUN_NEAR);localCaster.castShadow=true;localCaster.frustumCulled=false;
  const midCaster=new THREE.Mesh(landMid.geometry,reliefOnly);
  midCaster.layers.set(SUN_MID);midCaster.castShadow=true;midCaster.frustumCulled=false;
  scene.add(terrain,caster,localCaster,midCaster);

  // A second ground sample for the two thin roofs. Only shade roots on
  // the upper side of the lip; the cave floor must stay bare underneath.
  // Keep this separate from the 3.6 M-cell ground and the screen shader.
  const roofs=masonry.strata.filter(q=>q.origin===garden||q.origin===vault);
  for(const sheet of roofs){
    if(sheet.origin!==vault)continue;
    const turf=new THREE.Mesh(turfGeometry(sheet),terrainMat);
    turf.name='Upper meadow';turf.renderOrder=1;
    turf.layers.set(MID_CASTER);turf.receiveShadow=turf.castShadow=true;
    scene.add(turf);
  }
  const roofW=Math.max(...roofs.map(q=>q.cols)),roofH=roofs.reduce((n,q)=>n+q.rows,0);
  const upperData=new Float32Array(roofW*roofH*4);
  let row=0;
  const shelves=roofs.map(q=>{
    const offset=row;
    for(let j=0;j<q.rows;j++)for(let i=0;i<q.cols;i++){
      const p=q.vertices[j*q.cols+i],k=((j+offset)*roofW+i)*4;
      upperData[k]=p.high;
      const grade=(d:number)=>(q.vertices[j*q.cols+i+d].high-q.vertices[j*q.cols+i-d].high)/(2*q.step);
      if(i&&i<q.cols-1)upperData[k+2]=grade(1);
      if(j&&j<q.rows-1)upperData[k+3]=grade(q.cols);
      upperData[k+1]=Math.min(1,Math.max(0,p.edge-.63),q.origin===garden?Math.max(0,Math.abs(p.z)-4.9):1);
    }
    row+=q.rows;
    return {q,offset};
  });
  const roofSoil=tex(upperData,roofW,roofH,THREE.RGBAFormat,THREE.FloatType,false);
  const GSP=.3, uGrassCell=uniform(new THREE.Vector2());
  const grassCentre=uGrassCell.mul(GSP),uFeet=uniform(new THREE.Vector3(0,0,-1000));
  const roots=meadowBed(grassCentre,p=>{
    const h=texture(hTex,stripUV(p.x,p.y)).level(float(0)).r;
    return h.add(detailAmp(p,h).mul(detailN(p)).mul(reliefWeight(surveyDistance(p,h))));
  });
  /** Where grass grows, and what kind: the rules shared by grass blades and wildflowers. */
  const meadowAt = (gS: any, gZ: any, pitch?:any, bedVertex?:any) => {
    const p=vec2(gS,gZ);
    const anchor=bedVertex??(pitch?ridgeRoot(p,v=>texture(hTex,stripUV(v.x,v.y)).level(float(0)).r,pitch):roots.at(p));
    const hG=anchor.x;
    const wG = texture(wTex, stripUV(gS, gZ)).level(float(0)).r;
    const slopeG=length(anchor.yz);
    const rgG = texture(rTex, stripUV(gS, gZ)).level(float(0));
    const cover=texture(fTex,stripUV(gS,gZ)).level(float(0));
    const flowG=texture(packTex,stripUV(gS,gZ)).level(float(0)).r.mul(255/12);
    const nG=ringNoise(vec2(gS,gZ),growthRates.stand),nG2=ringNoise(vec2(gS,gZ),growthRates.tuft);
    const SHg = shoreAt(gS, gZ, hG, slopeG, smoothstep(4.0, 11.0, flowG),rgG.a,cover.r);
    // the same rules as the ground materials: no grass on rock, sand, snow, water or bare dry ground
    const wood=texture(forTex,stripUV(gS,gZ)).level(float(0));
    const throatBank=smoothstep(163,198,abs(gS.sub(vault.s))).mul(smoothstep(69,31,abs(gZ.sub(vault.z))))
      .mul(smoothstep(249,212,abs(gS.sub(vault.s))));
    const limestoneTufts=throatBank.mul(smoothstep(.09,.36,slopeG)).mul(smoothstep(-.05,.39,nG.add(nG2.mul(.49))));
    const snowLineG = float(400).sub(rgG.g.mul(150));
    let dens: any = float(1)
      .mul(float(1).sub(chalkAt(gS,hG))).mul(smoothstep(0.75, 0.45, slopeG).max(limestoneTufts.mul(smoothstep(1.21,.61,slopeG)))).mul(float(1).sub(SHg.beach)).mul(float(1).sub(SHg.bank.mul(0.7))).mul(SHg.inland.max(smoothstep(0.1, 0.5, SHg.above))).mul(smoothstep(snowLineG, snowLineG.sub(30), hG))
      .mul(smoothstep(0.85, 0.55, rgG.r.add(nG.mul(0.3)))).mul(smoothstep(1,.937,rgG.r)).mul(step(wG, hG.sub(0.2)))
      .mul(mix(.64,1,smoothstep(-.75,-.1,nG.add(nG2.mul(.35)))))
      .mul(float(1).sub(wood.r.mul(.75))).mul(float(1).sub(wood.g.mul(limestoneTufts.mul(-.84).add(1)))).mul(float(1).sub(wood.b.mul(.85)));
    const pasture=strawAt(gS,wood.a);
    const tor=cover.r.mul(smoothstep(40,83,SHg.d));
    dens=dens.mul(pasture.mul(tor.max(smoothstep(.21,.53,slopeG).mul(.78))).oneMinus());
    const wetG = smoothstep(4.0, 11.0, flowG);
    // villages: no grass on lanes or under roofs, worn yards; wheat stands in rows, greens
    // are short, ploughed land is bare
    const VGg = villageAt(gS, gZ, true);
    const gType = VGg.code.div(64).floor(), inField = VGg.m.b.greaterThan(0.5);
    const rowsG = cropRows(vec2(gS, gZ), VGg.code, VGg.vi);
    const wheat = inField.and(gType.equal(1)), greens = inField.and(gType.equal(2));
    dens = select(inField, select(wheat, smoothstep(0.25, 0.55, rowsG), select(greens, smoothstep(0.45, 0.75, rowsG).mul(0.9), float(0))).mul(step(wG, hG.sub(0.2))), dens);
    dens = dens.mul(smoothstep(.46,.025,cover.g)).mul(smoothstep(.8,2.6,float(HW).sub(abs(gZ)))).mul(float(1).sub(VGg.m.r)).mul(float(1).sub(VGg.m.a)).mul(float(1).sub(VGg.m.g.mul(0.3)));
    // The three isolated works stand outside the town planting masks.
    const clear=(s:number,z:number,w:number,l:number)=>step(1,max(abs(gS.sub(s)).div(w),abs(gZ.sub(z)).div(l)));
    dens=dens.mul(clear(1690,-1170,7.6,30)).mul(clear(11418,-467,10,20)).mul(clear(13500,-372,8,61));
    dens=dens.mul(clear(1500,-517,4.35,36)).mul(clear(1447.2,-510,2.86,46)).mul(clear(1552.8,-510,2.86,46));
    // At a mineral outcrop, plants follow pockets of soil rather
    // than forming a field of tiny needles in the exposed stone.
    const mineral=smoothstep(.13,.68,wood.g).mul(limestoneTufts.oneMinus());
    const pocket=smoothstep(-.21,.43,nG.add(nG2.mul(.31)));
    dens=select(inField,dens,dens.mul(mix(1,pocket.mul(pocket),mineral)));
    const bed=vec4(hG,dens,anchor.yz).toVar();
    if(!pitch&&!bedVertex)for(const {q,offset} of shelves){
      const p=vec2(gS.sub(q.origin.s),gZ.sub(q.origin.z)).div(q.step);
      If(abs(p.x).lessThan(q.cols/2-1).and(abs(p.y).lessThan(q.rows/2-1)),()=>{
        const uv=p.add(vec2(q.cols/2,q.rows/2+offset)).div(vec2(roofW,roofH));
        const top=texture(roofSoil,uv).level(float(0));
        If(top.y.greaterThan(0).and(top.x.greaterThan(hG)),()=>{
          const turf=top.y.mul(smoothstep(-.74,.25,nG.add(nG2.mul(.41)))).mul(q.origin===garden?.72:.94);
          bed.assign(vec4(top.x.sub(.044),turf.mul(smoothstep(.97,.37,length(top.zw))),top.zw));
        });
      });
    }
    const soil=bed.x.equal(hG),grade=bed.zw;
    return {hG:bed.x,soil,water:select(soil,SHg.d,160),gxG:grade.x,gzG:grade.y,dens:bed.y,wheat,greens,inField,wetG:select(soil,wetG,0),rgG,nG,nG2,hay:select(soil.and(inField.not()),pasture,0)};
  };

  // Low shoots form a connected sward where rooting conditions allow.
  // Fit it to the exact folded vertices, including relief. This is an
  // independent depth-writing stand: where its top falls below soil,
  // the mineral surface is exposed. It never replaces collision ground.
  {
    const turf=new THREE.MeshLambertNodeMaterial();
    const uv=stripUV(snapS,zV);
    const grade=texture(gradTex,uv).level(float(0)).rg;
    const site=meadowAt(snapS,zV,undefined,vec3(hV,grade));
    const lie=lieOf(texture(packTex,uv).level(float(0)));
    const {colour,growth,cured}=meadow(lie,site.rgG.r,site.rgG.g,site.wetG,site.water,hV,site.hay);
    const colony=tussock(site.nG2,site.nG,lie).density;
    const vigour=standHeight(colony,growth,cured);
    const range:any=surveyDistance(vec2(snapS,zV),hV);
    const close=smoothstep(19,2.5,range);
    const take=site.dens.mul(select(site.inField,0,1)).mul(smoothstep(.62,.29,length(grade)));
    const stems=take.mul(colony.mul(.29).add(.78));
    // The basal leaves survive under the flowering stems. The
    // viewer approaching a colony must not mow it down.
    const height=stems.mul(vigour.mul(.128).add(.047)).mul(close.mul(-.63).add(1));
    const gap=smoothstep(.51,.17,stems).mul(.35).add(.006);
    const level:any=height.sub(gap);
    const top=bend(snapS,hV.add(level),zV);
    turf.setupPositionView=stripView;
    turf.positionNode=top;
    (turf as any).receivedShadowPositionNode=varying(top,'vCrownTop');
    const fr=frame(snapS);
    const normal=normalize(fr2(fr,vec3(grade.x.negate(),1,grade.y.negate())));
    const n=varying(normal,'vTurfN');
    const daylight=shadowFn({P:top,L:uSun});
    const fill=ambient(daylight,float(.95),uSunE,dot(fr.up,uSun),dot(normal,uSun));
    const state=varying(vec4(colour,cured),'vPasture');
    const canopy=varying(vec4(site.nG,site.nG2,level,float(close)),'vStems');
    const p=vStrip.xz,dq=vec4(dFdx(localStrip.xz),dFdy(localStrip.xz));
    const pixel=length(positionWorld.sub(cameraPosition)).mul(uPx);
    const lod=max(pixel,max(length(dq.xy),length(dq.zw)).mul(.68)).max(.002).log2();
    // Interleave exposed earth and the root mat before the last
    // resolved leaves. Break the edges in the same two growth fields
    // as the clumps instead of exposing a polygonal tile boundary.
    const tuft=canopyProfile(p,lod.exp2(),{hollow:varying(lie.hollow),ridge:varying(lie.ridge)},float(1));
    const surface={p,h:vStrip.y,dq,noise:noiseTex,n1:canopy.x,n2:canopy.y,pixel,lod};
    const grain=Fn(()=>windGrass(surface,blown(p.x,p.y,uTime),state.a))();
    // The leaf bed has its own normals. The coarse footprint averages
    // bunches, not a photograph projected on the soil below it.
    const fibres=standFibres(gN,surface);
    const edge=canopy.z.add(fibres.z.mul(.022))
      .add(tuft.x.sub(.5).mul(.019));
    turf.maskNode=edge.greaterThan(.006);
    // Light reaches the foot of short turf more easily than a deep
    // stand. The loss is strongest at a low sun, not an overhead stain.
    const high=dot(n,uSun).clamp(0,1);
    const shade=tuft.x.mul(high.mul(-.11).add(.18)).mul(smoothstep(.045,.21,canopy.z));
    const light=smoothstep(.006,.057,edge).mul(.08).add(.948).mul(canopy.w.mul(-.32).add(1));
    const tips=fibres.z.mul(.281).add(1).clamp(.61,1.48);
    const local=normalize(n.add(varying(fr.t,'vFibreS').mul(fibres.x.mul(.178)))
      .add(vec3(0,0,fibres.y.mul(.178))));
    turf.normalNode=transformNormalToView(local);
    const leaf=state.rgb.mul(grain).mul(light).mul(tips);
    turf.colorNode=leaf.mul(shade.oneMinus());
    turf.emissiveNode=leaf.mul(varying(fill,'vGrassFill'));
    const mat=new THREE.Mesh(landEye.geometry,turf);
    mat.name='Grass understorey';mat.frustumCulled=false;mat.receiveShadow=true;
    scene.add(mat);
  }

  // The short, fine undergrowth fills the gaps between larger tussocks.
  // Let the longer blades carry the colour into the coarser field.
  // Cull tufts after planting, not when shading each blade. Keep the
  // address of the original cell for gusts, bent stems and footprints.
  // Keep a conservative envelope around the last plant submission.
  // Tiny turns and sunlight alone do not change which plants are alive.
  const plantEye=new THREE.Vector3(Infinity,Infinity,Infinity),plantAim=new THREE.Quaternion(),plantProjection=new THREE.Vector2();
  const grassPlanes=Array.from({length:5},()=>new THREE.Vector4());
  const compact=plantCulling(grassPlanes);
  const grassCull:THREE.ComputeNode[]=[],seedCull:THREE.ComputeNode[]=[];
  const reedCull:THREE.ComputeNode[]=[],ridgeCull:THREE.ComputeNode[]=[];
  let grassViewChanged=true;
  const grassLayers:{meshes:THREE.Mesh[];reach:number;compute:any;outer?:boolean}[]=[];
  let planted=false;
  // Everything that is the same for a whole tuft (where it stands, how tall, its colour, whether
  // the ring shades it) is worked out once per tuft per frame in a compute pass and read by the
  // vertex shader, instead of in every vertex.
  const grassLayer = (grid: number | 'Ridge', SP: number, geo: THREE.InstancedBufferGeometry,
      rIn: number, rOut: number, cropGain: number, bladeGain: number, seedLayer=false,basal=false) => {
    const ridge=grid==='Ridge';
    const cells=ridge?pastureCells():meadowCells(grid,SP,rOut,rIn-3), NT=cells.length/(ridge?4:2);
    const offsets=ridge?instancedArray(cells,'vec4').toReadOnly():instancedArray(cells,'vec2').toReadOnly();
    geo.instanceCount=NT;
    const gA = instancedArray(NT, 'vec4'), gB = instancedArray(NT, 'vec4'), gC = instancedArray(NT, 'vec4');
    const tracks=rIn===0?instancedArray(NT,'vec2'):null;
    const compute=Fn(() => {
      const site:any=offsets.element(instanceIndex);
      const {gs,r1,r2,r3}=ridge?pasturePoint(grassCentre,site):meadowPoint(grassCentre,site,SP);
      const gS=gs.x,gZ=gs.y;
      const { hG, gxG, gzG, dens, wheat, greens, wetG, rgG, nG, nG2, soil, water, hay } = meadowAt(gS,gZ,ridge?site.z:undefined);
      if(tracks)tracks.element(instanceIndex).assign(lastStep(gs,grassCentre,soil.and(dens.greaterThan(.02)),soles,traces.prints.length,uTime));
      // Thin sparse stands by address, not by shrinking a full field
      // below a pixel. Do not correlate survival with the blade angle.
      const seed=fract(r1.add(r3));
      const cover=select(soil.and(wheat.or(greens).not()),
        smoothstep(seed.mul(.59).add(.083),seed.mul(.59).add(.29),dens).mul(dens.mul(.56).add(.44)),dens);
      const cropHeight=select(wheat,r3.mul(.25).add(.85),r3.mul(.1).add(.25));
      const width = cover.mul(float(0.9).add(r1.mul(0.5)));
      const lie=lieOf(select(soil,texture(packTex,stripUV(gS,gZ)).level(float(0)),vec4(.5)));
      const {colour:lea,growth,cured}=meadow(lie,rgG.r,rgG.g,wetG,water,hG,hay);
      const pigment=mix(vec3(.99,1.01,.957),mix(vec3(.69,.56,.48),vec3(1.19,1.18,1.32),r1),cured);
      const leaf=lea.mul(pigment).mul(r3.mul(.49).add(.71).add(nG2.mul(.12)));
      const baseCol=select(wheat,vec3(.34,.26,.09),select(greens,vec3(.049,.115,.026),leaf));
      const dayG = shadowFn({ P: bend(gS, hG.add(1), gZ), L: uSun });
      // Coarse tussocks and short grazed openings, not a tall lawn.
      // Reuse the existing small-scale growth sample, no extra scatter.
      const colony=tussock(nG2,nG,lie).density;
      const stature=standHeight(colony,growth,cured);
      // Low, broad groups continue beneath the individual blades. The
      // exposed tips lean together but there is no opaque flat backing.
      const crops=wheat.or(greens);
      const standing=ridge?smoothstep(.56,.22,length(vec2(gxG,gzG)))
        .mul(select(crops,0,1)):seedLayer?smoothstep(.01,.51,colony):float(1);
      // Mature clumps occupy whole swaths. Wind, trees and exposure
      // shorten or lift those swaths together across the draw cuts.
      const mature=smoothstep(-.34,.37,nG.add(lie.hollow.mul(.21)).sub(lie.ridge.mul(.16)));
      // Keep waves of mature heads together, surrounded by grazed
      // lower plants. Carry the same distribution through all five cuts.
      const rush=smoothstep(.12,.86,colony).mul(mature);
      const tall=rush.mul(.65).add(mature.mul(.43)).add(.751);
      // One distribution for near blades and far bundles. A change
      // in representation must not grow a ring of waist-high stalks.
      const age=r3.mul(.43).add(.48).add(wetG.mul(.21));
      const rank=age.mul(tall).mul(stature.mul(.77).add(.22)).min(1.98);
      const grassHeight=cover.mul(standing).mul(select(crops,cropHeight.mul(cropGain),(basal?rank.mul(.5).add(.56):rank).mul(bladeGain)));
      const spread=ridge?site.z.mul(cover).mul(standing).mul(colony.mul(.49).add(1.48)).mul(cured.mul(-.13).add(1))
        :seedLayer?width.mul(standing).mul(float(cured).mul(.23).add(1.24)):width.mul(float(cured).mul(.127).add(1));
      gA.element(instanceIndex).assign(vec4(hG,grassHeight,ridge?spread:spread.mul(mix(1,colony.mul(.63).add(.59),cured)),dayG));
      gB.element(instanceIndex).assign(vec4(ridge?lea.mul(r3.mul(.29).add(.752)):baseCol, r2));
      gC.element(instanceIndex).assign(vec4(gxG, gzG, gS, gZ));
    })().compute(NT);
    // Lambert: a blade field reads as a soft diffuse surface
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const cell=compact(geo,NT,ridge?ridgeCull:seedLayer?seedCull:grassCull,()=>{
      const a=gA.element(instanceIndex),cell=gC.element(instanceIndex);
      const band:any=offsets.element(instanceIndex);
      const d=ridge?surveyDistance(cell.zw,a.x):length(relativeTo(cell.zw,uCamS));
      const inside=ridge?d.greaterThan(band.w.sub(2)).and(d.lessThan(band.z.mul(57.6).add(2))):d.lessThan(rOut+.5);
      return {root:bend(cell.z,a.x,cell.w),radius:a.y.mul(2.6).add(a.z.mul(.84)).add(ridge?15:.6),alive:a.y.greaterThan(.005).and(inside)};
    },ridge);
    const A4 = gA.element(cell), B4 = gB.element(cell), C4 = gC.element(cell);
    const hG=A4.x,gxG=C4.x,gzG=C4.y,gS=C4.z,gZ=C4.w;
    // Survey infrequently, but taper continuously with the actual eye.
    const dist=length(relativeTo(C4.zw,uCamS));
    const distance=seedLayer?surveyDistance(C4.zw,hG):dist;
    const band:any=offsets.element(cell);
    const end=ridge?select(band.z.lessThan(2),81,band.z.mul(57.6)):float(rOut);
    const entrance=ridge?smoothstep(band.w,band.w.add(select(band.z.lessThan(2),19,end.mul(.15))),distance)
      :rIn?smoothstep(rIn-3,rIn+3,dist):float(1);
    const fade=ridge?smoothstep(end,end.mul(.73),distance).mul(entrance)
      :smoothstep(rOut,rOut*.72,distance).mul(entrance).mul(uGrassFade);
    const height=A4.y.mul(fade),width=A4.z.mul(fade);
    // blade frame in strip space: facing a random direction, bent by a gentle gust field
    const ang = ridge?B4.w.sub(.5).mul(2.94).add(.31):B4.w.mul(6.2832);
    const ca = cos(ang), sa = sin(ang);
    const pl = positionGeometry,blade=attribute('blade','vec4');
    const gust = blown(gS,gZ,uTime);
    // Vary maturity independently within a small fraction of a turn.
    // The angle itself would line up all the exposed seed heads.
    const maturity=fract(B4.w.mul(97));
    const stretch=maturity.sub(.5).mul(blade.z.min(1.2).sub(.46)).mul(.93).add(1);
    let sway=heading(gS,gZ,uTime).mul(gust.mul(.34).add(.032)),rise=height.mul(stretch);
    if(tracks){
      const foot=tracks.element(cell);
      const {push,touch}=brush(gS,gZ,hG,uFeet);
      const pressed=smoothstep(2.8,0,uTime.sub(foot.y)).mul(smoothstep(7.52,5.5,dist));
      const flat=max(touch,pressed);
      const dragged=vec2(cos(foot.x),sin(foot.x)).mul(pressed.mul(touch.oneMinus()));
      rise=rise.mul(flat.mul(-.67).add(1));
      sway=sway.add(push.mul(.79)).add(dragged.mul(.65));
    }
    const drift=sway.mul(pl.y.mul(pl.y)).mul(height).mul(seedLayer?1.45:1);
    // Split mature tufts radially; suppress identical upright spears.
    // A patch has several distinct roots. Do not magnify their offsets
    // at the tips; vary whole stems and keep the slope under each base.
    const spread=ridge?width.mul(maturity.mul(.56).add(.72)):seedLayer?width.mul(fract(blade.z.mul(7.13).add(maturity)).mul(.46).add(.77))
      :width.mul(blade.x.mul(maturity.mul(.97).add(.18)).add(1));
    const lx=pl.x.mul(spread),lz=pl.z.mul(spread),ly=pl.y.mul(rise);
    // the tuft turned to a random heading, all of it pushed down-wind (along +s) by the gusts
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(drift.x), dZ = sa.mul(lx).add(ca.mul(lz)).add(drift.y);
    const grade=gxG.mul(dS).add(gzG.mul(dZ));
    const sP = gS.add(dS), zP = gZ.add(dZ);
    // A wide stand can straddle a crest. Do not extrapolate the
    // central root's tangent across the neighbouring triangles.
    const base=ridge?ridgeRoot(vec2(sP,zP),v=>texture(hTex,stripUV(v.x,v.y)).level(float(0)).r,band.z).x
      :hG.add(seedLayer?grade:grade.mul(blade.x.oneMinus()));
    const hP=base.add(ly).sub(ridge?blade.x.oneMinus().mul(.19).add(.029):.017);
    m.setupPositionView=stripView;
    m.positionNode = bend(sP, hP, zP);
    (m as any).receivedShadowPositionNode = varying(bend(sP, hP, zP), 'vWorldG' + grid);
    // lit as if facing up (a blade field reads as a soft surface), darker at the root
    const frG = frame(gS);
    // Resolve the lit edge only while it covers a pixel. At grazing
    // distance the opposite sides contribute the average blade colour.
    const pixel=length(vec2(dist,hG.sub(uEyeHeight))).mul(uPx);
    const resolved=smoothstep(.19,seedLayer?4.75:2.21,width.mul(blade.w).div(pixel.max(.0001)));
    const tilt=ridge?blade.y.mul(.41):blade.y.mul(.47).add(blade.z.mul(.3)).mul(resolved);
    const nUp=normalize(fr2(frG,vec3(ca.mul(tilt).sub(gxG.mul(.52)),1,sa.mul(tilt).sub(gzG.mul(.52)))));
    m.normalNode = transformNormalToView(varying(nUp, 'vNG' + grid));
    const baseCol = B4.xyz;
    const rim=blade.y.mul(.32).add(.96).add(gust.sub(.5).mul(.19).mul(blade.x));
    const ear=smoothstep(1.21,1.46,blade.z).mul(smoothstep(.43,.94,maturity));
    const straw=smoothstep(.76,.99,blade.z.add(maturity.sub(.5).mul(.23))).mul(blade.x);
    // Let the surveyed leaf supply the pigment all the way down to
    // the root. The old green sheath recoloured even a fully dry culm.
    const sheath=seedLayer?vec3(.62,.58,.49):vec3(.22,.194,.147);
    const tip=vec3(1.29,1.31,1.16);
    const age=smoothstep(.27,.96,blade.z);
    const fresh=baseCol.mul(mix(sheath,tip,blade.x)).mul(mix(vec3(.94,1,.97),vec3(1.11,.87,.71),age));
    const awn=baseCol.mul(vec3(1.46,1.36,1.17));
    const core=mix(fresh,awn,straw.mul(.64)).mul(rim);
    // A subpixel tuft includes light from adjacent blades. Its
    // triangular area weights the root twice as much as the tip.
    const mean=baseCol.mul(blade.x.mul(seedLayer?.69:.42).add(seedLayer?.78:.84));
    // When several stems share a pixel the pointed ends occupy much
    // less projected area than the broad shaded roots. Preserve the
    // bright fringe of tall heads without lifting the whole hillside.
    const crown=blade.x.mul(.9).add(.564).add(blade.z.mul(.11));
    const thin=ridge?smoothstep(.097,.26,pixel).mul(smoothstep(.69,1.62,height)):float(0);
    const colG=ridge?baseCol.mul(crown.add(blade.x.mul(thin).mul(.69))):mix(mean,core.mul(ear.mul(.21).add(1)),resolved);
    // A thin leaf passes skylight. Use the local sun angle rather than
    // a permanent noon tint even when looking into the evening light.
    const lightUp=dot(frG.up,uSun);
    const scatter=ambient(A4.w,float(.86),uSunE,lightUp,dot(nUp,uSun));
    // Sun behind a stand catches the free tips, not the sockets.
    // Apply transmission in the shadowed direct path, never emission.
    const eye=normalize(uCamPos.sub(bend(gS,hG,gZ)));
    const through=dot(eye,uSun).negate().max(0);
    const glint=through.mul(through).mul(smoothstep(-.05,.28,lightUp));
    const head=pl.y.mul(pl.y).mul(glint).mul(ridge?.64:1);
    const shade=blade.x.oneMinus().mul(lightUp.clamp(0,1).mul(-.24).add(.38));
    const lit=colG.mul(vec3(1.03,.84,.38).mul(head).add(shade.oneMinus()));
    m.colorNode = varying(lit, 'vColG' + grid);
    const fill=ridge?scatter:scatter.add(lampLight(positionWorld,A4.w));
    m.emissiveNode = varying(colG.mul(fill), 'vAmbG' + grid);
    const mesh = new THREE.Mesh(geo, m);
    mesh.name=ridge?"Grass stands":"Grass "+grid;
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    scene.add(mesh);grassLayers.push({meshes:[mesh],reach:rOut,compute,outer:seedLayer});
    return {mesh,compute};
  };
  grassLayer(112,GSP,tuftGeometry(6,2,.044),0,16.5,1.09,.81);
  // Overlapping rosettes occupy the intervals between the upright
  // stems. Their leaves turn outwards below ankle height.
  grassLayer(72,.158,tuftGeometry(9,2,.027,false,true),0,5.4,.91,.34,false,true);
  grassLayer(156,.55,tuftGeometry(5,1,.079),12.5,42,1.13,.97);
  const {mesh:seedMesh}=grassLayer(outerStand.grid,outerStand.pitch,tuftGeometry(14,1,.146,true),
    outerStand.inner,outerStand.reach,1.32,1.02,true);
  const {mesh:ridgeMesh,compute:surveyStands}=grassLayer('Ridge',0,hummockGeometry(),13,pastureReach,1,1,true);
  const lastRidge=new THREE.Vector2(Infinity,Infinity);
  const lastGrassCell=new THREE.Vector2(Infinity,Infinity);
  let lastRidgeSun=Infinity,lastGrassSun=Infinity,lastSteps=0,lastGrassHeight=Infinity;
  // Bilinear climate samples need all four corners. Gardens, roof soil
  // and irrigated crops take precedence, exactly as in meadowAt.
  const supportsGrass=(s:number,z:number)=>{
    const radius=outerStand.reach+2;
    if(s>=crofts.start-radius&&s<crofts.start+crofts.width*DX+radius)return true;
    if(villages.some(v=>Math.max(Math.abs(v.site.s-s),Math.abs(v.site.z-z))<v.half+radius))return true;
    if(shelves.some(({q})=>Math.abs(q.origin.s-s)<q.step*q.cols*.5+radius))return true;
    const u=s*RW/CIRC-.5,v=(z+HW)*RH/(2*HW)-.5,dx=radius*RW/CIRC,dy=radius*RH/(2*HW);
    for(let j=Math.max(0,Math.floor(v-dy));j<=Math.min(RH-1,Math.ceil(v+dy));j++)
      for(let i=Math.floor(u-dx);i<=Math.ceil(u+dx);i++)if(reg[4*(j*RW+(i+RW)%RW)]<255)return true;
    return false;
  };

  const flowers=wildflowers({
    centre:grassCentre,feet:uFeet,clock:uTime,px:uPx,fade:uGrassFade,sun:uSunE,frame,bend,
    meadow:meadowAt,
    flower:(s,z)=>{
      const uv=stripUV(s,z),region=texture(rTex,uv).level(float(0));
      const wet=smoothstep(4,11,texture(packTex,uv).level(float(0)).r.mul(255/12));
      return flowerField(vec2(s,z),region.g,region.r,wet,strawAt(s,texture(forTex,uv).level(float(0)).a));
    },
    day:(s,h,z)=>shadowFn({P:bend(s,h,z),L:uSun}),
  });
  grassLayers.push(flowers);
  scene.add(...flowers.meshes);

  // ---- lamp-reeds (docs/WORLD.md): stands of tall reeds along marsh and lake shallows whose
  // seed heads hold an amber light at night. Near the camera as geometry; beyond, the shore
  // itself carries a faint glow (reedZone in the terrain shader) ----
  const RN=128,RSP=.8,reedReach=RN*RSP*.5;
  let reedMesh: THREE.Mesh;
  {
    const rp: number[] = [], rq: number[] = [], ri: number[] = [];
    // Narrow folded leaves have a midrib and independent directions.
    // The stem and spindle keep their radial frame on the same mesh.
    for(let b=0;b<4;b++){
      const a=b*2.4+.4;
      const count=4;
      for(let j=0;j<=count;j++){
        const t=j/count,turn=a+(b%2?.47:-.62)*t;
        const ca=Math.cos(turn),sa=Math.sin(turn);
        const l=(.296-.047*b)*t*t+.018*t,h=(.55+.108*b)*t-(3-b)*.059*t**3;
        const k=rp.length/3;
        for(const side of [-1,0,1]){
          const w=(.012+.004*Math.sin(b+1))*side*Math.sqrt(1.005-t)*(.66+1.29*t);
          const stem=l+(side===0?.005*(1-t):0);
          rp.push(ca*stem-sa*w,h,sa*stem+ca*w);rq.push(side,turn,0);
        }
        if(j)for(const u of [k,k+1])ri.push(u-3,u-2,u,u-2,u+1,u);
      }
    }
    const tube=(rings:number[][],sides:number,part:number)=>{
      for(const [j,[h,r]] of rings.entries()){
        const start=rp.length/3;
        for(let i=0;i<sides;i++){
          const a=i*2*Math.PI/sides;
          rp.push(r*Math.cos(a),h,r*Math.sin(a));rq.push(Math.cos(a),Math.sin(a),part);
          if(!j)continue;
          const u=start+i,v=start+(i+1)%sides;
          ri.push(u-sides,u,v,v,v-sides,u-sides);
        }
      }
    };
    tube([[0,.008],[.816,.005]],3,1);
    tube([[.796,.004],[.806,.019],[.94,.017],[.951,0]],6,2);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    g.setAttribute('rq', new THREE.Float32BufferAttribute(rq, 3));
    g.setIndex(ri);
    const cells=meadowCells(RN,RSP,reedReach);
    const count=cells.length/2,offsets=instancedArray(cells,'vec2').toReadOnly();
    const plantedRoots=instancedArray(count,'vec4'),habit=instancedArray(count,'vec4');
    g.instanceCount=count;
    const m=new THREE.MeshLambertNodeMaterial({side:THREE.DoubleSide});
    const index=compact(g,count,reedCull,()=>{
      const {gs,r1,r2,r3}=meadowPoint(grassCentre,offsets.element(instanceIndex),RSP);
      const uv=stripUV(gs.x,gs.y);
      const footing=roots.at(gs),bed=footing.x,shore=texture(sTex,uv).level(float(0)).rg,water=shore.g;
      const grain=texture(fTex,uv).level(float(0)).r;
      const zone=reedZone(bed,water,texture(rTex,uv).level(float(0)).a,gs,shore.r,grain,length(footing.yz));
      // Short straw on the dry margin, tall green spears at the wet toe.
      const dry=smoothstep(.18,1.54,bed.sub(water));
      // Young runners spread out from a taller mature centre.
      const tall=r2.mul(.89).add(1.16).mul(dry.mul(-.39).add(1)).mul(zone.mul(.83).add(.33));
      plantedRoots.element(instanceIndex).assign(vec4(gs,bed,tall));
      habit.element(instanceIndex).assign(vec4(r1,r2,r3,dry));
      return {root:bend(gs.x,bed.add(tall.mul(.5)),gs.y),radius:tall.mul(.88).add(.24),
        alive:r3.lessThan(zone)};
    });
    const site=plantedRoots.element(index),seed=habit.element(index);
    const gS=site.x,gZ=site.y,hR=site.z,r1=seed.x,r2=seed.y,r3=seed.z;
    const dC=length(relativeTo(site.xy,uCamS));
    const fade=smoothstep(reedReach,reedReach*.71,dC).mul(uGrassFade);
    const hgt=site.w.mul(fade),wid=r2.mul(.57).add(.87).mul(fade);
    const q=attribute('rq','vec3'),part=q.z;
    const mature=smoothstep(1.02,1.56,site.w).mul(smoothstep(.26,.38,r1));
    const pl=positionGeometry.mul(select(part.equal(0),float(1),mature));
    const ang = r2.mul(37).add(r1.mul(11)), ca = cos(ang), sa = sin(ang);
    const sway = blown(gS,gZ,uTime);
    const {touch,push}=brush(gS,gZ,hR,uFeet);
    const bendR=heading(gS,gZ,uTime).mul(sway.mul(.12).add(.03)).add(vec2(ca,sa).mul(r1.mul(.34).add(.045))).add(push.mul(.18)).mul(pl.y.mul(pl.y)).mul(hgt);
    const spread=select(part.equal(0),hgt.mul(r3.mul(.67).add(.97)),float(1));
    const lx=pl.x.mul(wid).mul(spread),lz=pl.z.mul(wid).mul(spread);
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(bendR.x), dZ = sa.mul(lx).add(ca.mul(lz)).add(bendR.y);
    // they stand in the shallows: rooted on the bed, not on the water surface
    const sP = gS.add(dS), zP = gZ.add(dZ), hP = hR.add(pl.y.mul(hgt).mul(touch.mul(-.06).add(1))).sub(0.05);
    m.setupPositionView=stripView;
    m.positionNode = bend(sP, hP, zP);
    (m as any).receivedShadowPositionNode = varying(bend(sP, hP, zP), 'vWorldR');
    const frR = frame(gS);
    const radial=vec2(ca.mul(q.x).sub(sa.mul(q.y)),sa.mul(q.x).add(ca.mul(q.y)));
    const leafAxis=ang.add(q.y).add(q.x.mul(.48));
    const face=select(part.equal(0),vec3(cos(leafAxis),pl.y.mul(.75).add(.29),sin(leafAxis)),vec3(radial.x,.33,radial.y));
    m.normalNode=transformNormalToView(normalize(varying(fr2(frR,face),'vNR')));
    const qF:any=varying(vec3(q.x,pl.y,part),'vQR').setInterpolation('perspective','centroid');
    const tip=varying(mix(vec3(.121,.175,.048),vec3(.304,.193,.067),seed.w).mul(r2.mul(.3).add(.85)),'reedTip');
    const rib=qF.x.abs().mul(-.29).add(1.06);

    // Sample around the seed case in its own frame. Pith and fibres
    // stay attached through a gust; mips remove them with distance.
    const skin=varying(vec2(q.x.mul(.39).add(q.y.mul(.23)),pl.y.mul(9)).add(seed.xy),'vHusk').setInterpolation('perspective','centroid');
    const fleck=texture(noiseTex,skin).rg.sub(.5);
    const fibre=fleck.x.mul(.19).add(fleck.y.mul(.16)).add(1);
    const leafC=mix(vec3(.023,.045,.019),tip,smoothstep(.02,.71,qF.y)).mul(rib).mul(fibre);
    const headC=vec3(.128,.073,.034).mul(smoothstep(.79,.95,qF.y).mul(.56).add(.72))
      .mul(fleck.x.mul(.86).add(fleck.y.mul(.43)).add(1));
    const colR = select(qF.z.greaterThan(1.5), headC, leafC);
    m.colorNode = colR;
    const dayR: any = varying(shadowFn({ P: bend(gS, hR.add(1.5), gZ), L: uSun }), 'vDayR');
    const flick = sin(uTime.mul(0.9).add(varying(r1,'reedPhase').mul(30))).mul(0.2).add(0.8);
    m.emissiveNode = colR.mul(ambient(dayR, float(0.8), uSunE))
      .add(select(qF.z.greaterThan(1.5), vec3(1.0, 0.5, 0.14).mul(float(1).sub(dayR)).mul(flick).mul(0.35), vec3(0)));
    reedMesh = new THREE.Mesh(g, m);
    reedMesh.frustumCulled = false; reedMesh.receiveShadow = true;
    scene.add(reedMesh);
  }

  // Resolve the broad pressure pulse on the mesh. Shorter concentric
  // waves live in its normal field, not in a decal attached to the boat.
  const wakeLift=(p:any,distance:any,t:any,upper=false)=>Fn(()=>{
    const h=float(0).toVar();
    If(distance.lessThan(36).and(t.sub(traces.lastSplash).lessThan(2.4)),()=>{
      Loop(traces.rings.length,({i})=>{
        const wave=(rings as any).element(i),age=t.sub(wave.w);
        const force=upper?wave.z.negate():wave.z;
        If(age.greaterThanEqual(0).and(age.lessThan(2.4)).and(force.greaterThan(0)),()=>{
          const d=length(relativeTo(p,wave.xy));
          const lag=d.sub(age.mul((speeds as any).element(i).w));
          const front=exp(lag.mul(lag).mul(-.48));
          const tail=exp(lag.add(1.6).mul(lag.add(1.6)).mul(-.55));
          h.addAssign(front.sub(tail).mul(force).mul(.009)
            .mul(smoothstep(0,.18,age)).mul(smoothstep(2.4,.18,age)));
        });
      });
    });
    return h.mul(smoothstep(36,21,distance));
  })();
  // An impact sends a train of rings away from its original point.
  const wakeAt=(pN:any,wDist:any,t:any,upper=false)=>Fn(()=>{
    const ripple=vec2(0).toVar();
    If(wDist.lessThan(27).and(t.sub(traces.lastSplash).lessThan(2.4)),()=>{
      Loop(traces.rings.length,({i})=>{
        const wave=(rings as any).element(i),age=t.sub(wave.w),delta=pN.sub(wave.xy);
        const force=(upper?wave.z.negate():wave.z).max(0);
        const local=vec2(delta.x.sub(delta.x.div(CIRC).round().mul(CIRC)),delta.y);
        const v=(speeds as any).element(i),d=length(local);
        // The packet travels with group velocity, the crests run through
        // it at phase velocity. A short impulse broadens as it spreads.
        const spread=age.mul(.35).add(.31);
        const q=d.sub(age.mul(v.z)).div(spread);
        If(force.greaterThan(0).and(age.greaterThanEqual(0)).and(age.lessThan(2.4)).and(abs(q).lessThan(2)),()=>{
          const phase=d.sub(age.mul(v.y)).mul(v.x);
          const envelope=exp(q.mul(q).mul(-1.6)).mul(smoothstep(2,1.4,abs(q)));
          const amp=cos(phase).mul(envelope).mul(smoothstep(0,.09,age))
            .mul(smoothstep(.03,2.4,age).oneMinus()).mul(force).mul(.145).div(d.add(.65).sqrt());
          ripple.addAssign(local.mul(amp).div(max(d,.15)));
        });
      });
    });
    return ripple;
  })();
  // ---- water: same tiles, displaced to the water surface ----
  const spectrum=waveSpectrum(uTime);
  const waterEye=tileBatch(races.length);
  const channelBounds=new THREE.Sphere(new THREE.Vector3(...stripToWorld((inlet+brink)/2,200,0)),61);
  const cover=terrainCuts(world);
  const eyeFrustum = new THREE.Frustum(), clipMatrix = new THREE.Matrix4();
  const waterMat = waterSurface();
  {
    const wV=fold(wTex);
    // Long swells displace actual vertices, only in sufficiently deep
    // water. Fade them out before the coarse tile edges can split.
    const windV=blown(snapS,zV,uTime);
    const waterPoint=vec2(snapS,zV);
    const surfaceDistance=length(bend(snapS,wV,zV).sub(uCamPos));
    const driftV=lift(waterPoint,uTime,windV).add(wakeLift(waterPoint,surfaceDistance,uTime));
    const fetch=smoothstep(.015,.63,wV.sub(hV)).mul(smoothstep(105,45,surfaceDistance));
    // Use the pool material and its real wave coordinates right up to
    // the brink. The lower gallery still belongs to the original grid.
    const race=tile.w.lessThan(0),along=gp.x.mul(tile.z).div(GRID);
    const sx=select(race,tile.x.add(along),sV);
    const zz=select(race,tile.y.sub(gp.y.mul(tile.w).div(GRID)),zV);
    const crest=mix(edge.x,edge.y,along.mul(.5).min(1));
    const run=mix(crest,edge.z,along.sub(2).max(0).div(brink-inlet-2));
    const surfaceV=select(race,run,wV.add(driftV.mul(fetch)));
    const vW=varying(vec3(sx,surfaceV,zz),'vWater');
    const ruffle=varying(select(race,.82,windV),'vGust');
    const course=varying(select(race,smoothstep(0,4,along),0),'vCourse');
    const wp=bend(select(race,sx,snapS),surfaceV,zz);
    waterMat.setupPositionView=stripView;
    waterMat.positionNode=wp;
    (waterMat as any).receivedShadowPositionNode=varying(wp,'vWorldW');
    const s = vW.x, z = vW.z, pN = vec2(s, z);
    const t = uTime;
    // Differencing the buried mesh beyond the bank would turn a still
    // orchard pond into triangular white rapids.
    // The survey has 4 m cells. Resolve its grade on the water grid,
    // leaving the sub-cell spectrum and wake to the fragment stage.
    const at=(ds:number,dz:number)=>texture(sTex,stripUV(sx.add(ds),zz.add(dz))).level(float(0)).rg;
    const east=at(DX,0),west=at(-DX,0),north=at(0,DX),south=at(0,-DX);
    const gW=vec2(east.g.sub(west.g),north.g.sub(south.g)).div(2*DX);
    const wet=smoothstep(.4,-4,max(max(east.r,west.r),max(north.r,south.r)));
    const surveyed=varying(vec3(gW.mul(wet).clamp(-.17,.17),wet),'vGrade');
    const allWet=surveyed.z;
    const wDist=length(positionWorld.sub(cameraPosition));
    const resolution=varying(select(race,0,fetch),'vWaveDepth');
    const waves=waveField(spectrum,pN,t,ruffle,resolution);
    const wake=wakeAt(pN,wDist,t).mul(smoothstep(27,16,wDist));
    const pool=plungeResponse(pN,vW.y,t,uCascade.xy,waves.slope);
    // Integrate the unresolved slopes at grazing angles. A whole reach
    // must not become one perfect mirror when its small waves disappear.
    const ripples=pool.xy.add(waves.slope).add(wake).sub(surveyed.xy);
    const nS=normalize(vec3(ripples.x,1,ripples.y));
    const fr = frame(s);
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    waterMat.normalNode = transformNormalToView(nW);
    // The visible bed is the folded triangle, not a full-resolution
    // lookup through it. Interpolate signed depth before clamping: this
    // also follows a moving shared edge at a change of tessellation.
    const depth = varying(surfaceV.sub(select(race,edge.w,hV)),'vWaterDepth').max(0);
    // Glacial flour brightens the tarn; the slow, wooded backwaters
    // pick up tannins from the drowned banks. Keep deeper water dark.
    const high=smoothstep(392,431,vW.y);
    const peat=smoothstep(3040,3550,s).mul(smoothstep(5830,5330,s)).mul(smoothstep(580,763,z));
    const shoal=mix(mix(vec3(.053,.127,.104),vec3(.079,.092,.044),peat),vec3(.091,.211,.223),high);
    const {cosv,fres,ray}=waterView(nW,positionWorld.sub(cameraPosition),waves.spread);
    const light=column(depth,cosv,fres,course.mul(.19).add(.215).add(peat.mul(.13)).add(high.mul(.071)));
    // Blue survives longer than red. Broad shallow shelves still
    // transmit light; the shadow of the hanging lake receives skylight.
    const extinction=exp(vec3(.284,.141,.081).mul(light.path.negate()));
    const body=mix(mix(vec3(.003,.019,.037),vec3(.017,.069,.104),high),shoal,extinction);
    // Aerate at impacts and steep drops only. Quiet banks meet the
    // displaced surface directly; no coloured ribbons or animated foam.
    const found=smoothstep(.012,.13,depth);
    const foam=pool.z.mul(found);
    const waterCross=cross(dFdx(positionView),dFdy(positionView));
    const upDot=abs(dot(normalize(waterCross),transformNormalToView(fr.up)));
    const steepW=smoothstep(.92,.72,upDot).mul(allWet).mul(found);
    const chute=steepW.mul(.68);
    waterMat.outputNode=waterHighlights(nW,fr.up,depth);
    waterMat.colorNode = mix(body.mul(light.body), vec3(0.75, 0.78, 0.78), max(foam, chute).clamp(0, 1));
    waterMat.roughnessNode = waves.blur.mul(.127).add(.138).add(foam.mul(.32));
    const day=shadowFn({P:positionWorld,L:uSun}).mul(smoothstep(-.065,.12,dot(fr.up,uSun)));
    const skyRefl=waterSky(ray,fr.up,uSun,uSunE,day);
    // The live reflection includes the fall. A miss sees only the
    // surveyed horizon, never an assumed bright curtain.
    const slope=dot(ray,fr.up), ds=dot(ray,fr.t);
    // In a shallow view the reflected cone straddles the horizon.
    // Mix by its angular coverage, not by the sign of one centre ray.
    const horizon=waves.spread.mul(2.6).add(.13);
    const skyGap=smoothstep(horizon.negate(),horizon,slope);
    // The screen-space ray can miss a bank just behind the camera.
    // Trace its broader silhouette in the survey, in the ring's curved
    // frame. Sample the material and light at the first visible slope.
    const bank=Fn(()=>{
      const open=skyRefl.mul(skyGap.mul(.91).add(.09));
      const result=open.toVar();
      If(wDist.lessThan(620).and(slope.lessThan(.66)).and(fres.greaterThan(.023)),()=>{
        const hit=vec3(0).toVar();
        // A rising channel can put its submerged bed above the eye's
        // local water level. Only exposed land can obscure the sky.
        const cone=waves.spread.mul(1.7).add(.023);
        for(const d of [10,32,85,197,415]){
          const range=ds.mul(d),across=z.add(ray.z.mul(d));
          const uv=stripUV(s.add(range),across);
          const land=texture(hTex,uv).level(float(0)).r;
          const line=vW.y.add(slope.mul(d)).sub(range.mul(range).div(2*R));
          const shore=texture(sTex,uv).level(float(0)).r;
          const radius=cone.mul(d);
          const clear=smoothstep(radius.negate(),radius,land.sub(line))
            .mul(smoothstep(0,radius.add(3),shore)).mul(smoothstep(HW,HW-6,abs(across)));
          const weight=hit.z.oneMinus().mul(clear);
          hit.addAssign(vec3(uv,1).mul(weight));
        }
        If(hit.z.greaterThan(.002),()=>{
          const uv=hit.xy.div(hit.z);
          const grad=texture(gradTex,uv).level(float(0)).rg;
          const tint=texture(rTex,uv).level(float(0));
          const grove=texture(forTex,uv).level(float(0)).r;
          const landFrame=frame(uv.x.mul(CIRC));
          const normal=normalize(landFrame.up.sub(landFrame.t.mul(grad.x)).sub(vec3(0,0,grad.y)));
          const leaf=mix(vec3(.125,.185,.066),vec3(.039,.085,.047),grove);
          const earth=mix(leaf,vec3(.37,.214,.11),tint.r);
          const bare=mix(earth,vec3(.173,.149,.115),smoothstep(.39,1.2,length(grad)));
          const colour=mix(bare,vec3(.49,.58,.66),tint.g.mul(smoothstep(1.2,.41,length(grad))));
          const light=dot(normal,uSun).max(0).mul(.51).add(.17).mul(day.mul(.93).add(.07));
          const reflected=colour.mul(light).mul(uSunE.mul(.2));
          const confidence=smoothstep(620,250,wDist).mul(smoothstep(.66,.46,slope)).mul(smoothstep(.023,.06,fres));
          result.assign(mix(open,reflected,hit.z.mul(confidence)));
        });
      });
      return result;
    })();
    waterMat.emissiveNode = bank.mul(light.mirror).mul(select(frontFacing,1,.045)).add(vec3(.59,.69,.73).mul(foam).mul(day.mul(.72).add(.078))).add(body.mul(light.body).mul(vec3(.32,.46,.64)).mul(uSunE).mul(day.mul(.126).add(.01)));
    // shallow water is clear over its bed (the terrain darkens the bed with depth) and closes
    // up as it deepens; the reflection stays at grazing angles, the foam is opaque
    // where a river drops over a cliff the height map stands its surface up into a sheet hanging
    // off the rock; the fall is drawn by falls.ts instead, so a steep surface is not drawn here
    const level = smoothstep(0.35, 0.6, upDot);
    const topOpacity = mix(max(light.alpha,foam), chute, steepW).clamp(0, .99).mul(level);
    // From below, bottom depth no longer measures the optical path. Leave the overhead
    // window clear and close it at grazing incidence, where the underside reflects.
    const underside = max(foam, mix(float(0.84), float(0.045), smoothstep(0.62, 0.76, cosv))).mul(level);
    // Wave normals control reflection, never which side of the interface
    // we see. At low angles they used to switch banks of pixels to the
    // submerged view. Neither face should write depth through dry ground.
    // Branch only on a scalar. A branch around the expressions emits
    // the entire wave and wake twice, then again for the reflection.
    waterMat.opacityNode = mix(underside,topOpacity,select(frontFacing,1,0)).mul(smoothstep(0,.086,depth));
    waterMat.maskNode = depth.greaterThan(.001).and(level.greaterThan(0));
  }
  // Shade the wet bed first with the same folded vertices. With strict
  // depth on land, opaque submerged fragments never run the much more
  // expensive terrestrial shader. No z offset or gap at a tile edge.
  const bottom=new THREE.MeshStandardNodeMaterial({roughness:.88});
  bottom.setupPositionView=stripView;
  bottom.positionNode=landPosition;
  (bottom as any).receivedShadowPositionNode=varying(landPosition,'vWorldT');
  {
    const p=vStrip.xz,uv=stripUV(p.x,p.y);
    const depth=bedDepth;
    bottom.maskNode=depth.greaterThan(BED_DEPTH);
    const bed=riverBed(p,uv,depth);
    bottom.normalNode=bed.normal;
    bottom.roughnessNode=bed.roughness;
    bottom.colorNode=bed.direct;
    bottom.emissiveNode=bed.indirect;
  }
  const bedEye=tileBatch();
  const sediment=new THREE.Mesh(bedEye.geometry,bottom);
  sediment.name='Submerged shelf';sediment.frustumCulled=false;sediment.receiveShadow=true;
  terrainMat.depthFunc=THREE.LessDepth;
  scene.add(sediment);
  const updateBed=pondweed(scene,world,masonry,groundAt,growth,{bend,frame,uTime,uSun,uSunE,shadowFn,uCamPos,ground:gC,rock:L.rock,mean:gMean[L.rock]});
  const distantWater=farSurface(waterMat);
  const water = new THREE.Mesh(waterEye.geometry,waterMat);
  createFalls(scene, world, { bend, frame, uTime, shadowFn, uSun, uSunE });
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
          uvs.push(s, Math.abs(h1 - h0) > 1 ? h : z, h);
        }
      }
      for (let j = 0; j < SEG; j++) { const a = base + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('wuv', new THREE.Float32BufferAttribute(uvs, 3));
    g.setIndex(idx);
    return g;
  };
  const w = attribute('wuv', 'vec3');
  const camDist = length(positionWorld.sub(cameraPosition));
  // each pattern fades out before it gets finer than a few pixels, or it shimmers into moire
  const fade = (period: number) => smoothstep(float(period * 60), float(period * 12), camDist);
  const rimPixel=(x:any)=>abs(dFdx(x)).add(abs(dFdy(x)));
  const line=(x:any,period:number,width:number)=>seam(x,period,width*1.6,rimPixel(x));
  {
    // the panes: 1 km of glass from the ground to the cap, mullions every 240 m, transoms every 120 m
    const g = sweep([[HW, -60, HW, WALL_H - 40, 0, -1], [-HW, -60, -HW, WALL_H - 40, 0, 1]]);
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false });
    // The eye can resolve the glazing frame up close. Through the air
    // across a valley the old dark crosshatch read as a grid over the sky.
    const beams=max(line(w.x,240,1.38),line(w.y,120,.49).mul(.69));
    const frame=beams.mul(smoothstep(352,49,camDist));
    const nW = normalize(normalWorldGeo);
    const vdir = normalize(positionWorld.sub(cameraPosition));
    const cosv = abs(dot(nW, vdir));
    const fres = float(0.04).add(pow(float(1).sub(cosv), 5).mul(0.96));
    m.colorNode = mix(vec3(0.02, 0.03, 0.035), vec3(0.035, 0.035, 0.04), frame);
    m.roughnessNode = mix(float(0.05), float(0.5), frame); m.metalnessNode = mix(float(0.0), float(0.6), frame);
    m.opacityNode = mix(fres.mul(.62).add(.021),float(.49),frame);
    const refl = skyCheapFn({ dir: reflectVector, sun: uSun, sunE: uSunE });
    m.emissiveNode = refl.mul(fres).mul(float(1).sub(frame)).add(vec3(0.3, 0.32, 0.36).mul(uSunE).mul(0.002).mul(frame));
    m.forceSinglePass=true;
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
    m.forceSinglePass=true;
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
    // The soffit uses transverse metres for V, not height. Bound
    // each lamp to the inner corner instead of lighting a 60 m bar.
    const inset=abs(positionWorld.z).sub(HW);
    const run=w.z.sub(WALL_H-CAP);
    const edge=(x:any)=>smoothstep(float(4).add(rimPixel(x)),float(2).sub(rimPixel(x)),abs(x));
    const lamps=line(w.x,40,1.5).mul(fade(40)).mul(edge(inset)).mul(edge(run));
    m.emissiveNode = m.colorNode.mul(vec3(0.3, 0.33, 0.4).mul(uSunE).mul(dot(nW, up).mul(0.5).add(0.5).mul(0.04).add(0.01)))
      // a line of lamps along the inner edge of the cap
      .add(vec3(1.0, 0.62, 0.32).mul(lamps).mul(3));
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
  const bellcaps = createBellcaps(scene, world, fSampler, detailAt, (ts, tz, rr) => villageAllows(villages, ts, tz, 'tree', rr) && wildGround(ts,tz), { surfaces:surfaces.stone, bend, frame, shadowFn, uSun, uSunE, uTime, layer: MID_CASTER });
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
  // Survey the upper beds with the same tree models and distance cuts as the valley.
  const islands=createSkyIslands(scene, masonry, { spectrum, wakeAt, wakeLift, uCascade, bend, frame, shadowFn, uSun, uSunE, uTime, ground: gC, normal: gN, means: gMean });
  const trees = createTrees(scene, world, forest, villages, detailAt, (ts, tz, rr) => villageAllows(villages, ts, tz, 'tree', rr) && wildGround(ts,tz) && !nearBellcap(ts, tz), { prints:surfaces.crowns, bark:surfaces.stone, bend, frame, shadowFn, uSun, uSunE, uTime, uCamS, layers: { near: NEAR_CASTER, far: MID_CASTER } },masonry,packData);
  const rocks = createRocks(scene, world, shore, { color: gC, normal:gN,means: gMean }, fSampler, detailAt, (ts, tz, rr) => villageAllows(villages, ts, tz, 'rock', rr) && wildGround(ts,tz), { bend, frame, shadowFn, uSun, uSunE, uCamS, hTex, layer: MID_CASTER },masonry,islands.blocks,trees.roots);

  const wood=woodland(scene,groundAt,(s,z)=>sampleField(world.water,s,z),fSampler,
    (s,z)=>wildGround(s,z)&&villageAllows(villages,s,z,'tree',.45));
  const residents = createResidents(scene, walkers,
    { cloth:surfaces.cloth, bend, frame, shadowFn, uSun, uSunE, layer: NEAR_CASTER });
  const boats=createBoats(scene,(s,z)=>sampleField(world.water,s,z),surfaces.stone,
    (s,z,h)=>Math.max(groundAt(s,z),masonry.support(s,z,h+1)));
  const fauna = createFauna(scene, world, fSampler, groundAt, (ts, tz) => {
    if(!villageAllows(villages,ts,tz,'rock',.99)||reserved(ts,tz)||openRock(ts,tz)>=.33||nearBellcap(ts,tz))return false;
    if(!masonry.local(ts,tz))return true;
    const [s,z]=masonry.push(ts,tz,groundAt(ts,tz),.75,1.75);
    return Math.abs(offset(s-ts))+Math.abs(z-tz)<.001;
  }, { bend, frame, shadowFn, uSun, uSunE, uTime, uPx, layer: NEAR_CASTER });
  let lastT = -1;


  // Sun colour varies by receiver: different shores see different hours.
  const sun = new THREE.DirectionalLight(0xfff6ec, 1);
  scene.add(sun); scene.add(sun.target);
  const sunShadows = createSunShadows(scene, sun, camera,uSun,discFn);
  const vL = new THREE.Vector3(), vFwd = new THREE.Vector3();

  // Draw the stars after solids, before glass and water. With reversed
  // depth only uncovered pixels can pass at zero. The view transform
  // acts on directions, so the shell never moves with the observer.
  const space=new THREE.MeshBasicNodeMaterial({side:THREE.BackSide,depthWrite:false,depthFunc:THREE.EqualDepth});
  const skyView=modelViewMatrix.mul(vec4(positionGeometry,0));
  const clip=cameraProjectionMatrix.mul(vec4(skyView.xyz,1));
  space.vertexNode=vec4(clip.xy,0,clip.w);
  space.colorNode=skyFn({dir:positionWorldDirection,phi:uPhi,time:uTime,px:uPx,day:uSkyLight});
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1,32,32),space);
  sky.renderOrder=10;sky.name='Celestial sphere';sky.frustumCulled=false;
  scene.add(sky);

  // ---- post: the ring's air over everything, bloom, tone map ----
  const pipeline = new THREE.RenderPipeline(renderer);
  // Resolve actual triangle coverage before reflections and tone mapping.
  // A colour-only edge test cannot recover a missing tread or grass blade.
  const sp = pass(scene, camera, {samples:4});
  sp.contextNode=refractionContext;
  const col = sp.getTextureNode('output'), dep = sp.getTextureNode('depth');
  // the scene camera's matrices, explicitly: inside a post pass the built-in camera nodes
  // refer to the pass's own full-screen camera
  const uInvProj = uniform(new THREE.Matrix4()), uCamWorld = uniform(new THREE.Matrix4());
  const uUnder = uniform(0), uUnderDepth = uniform(0), uUnderLight = uniform(1);
  const shadeVault=vaultLight(masonry,groundAt);
  const project=uniform(clipMatrix);
  // Trace only the reflected field at half pitch. Its rough surface
  // filters fine detail. Reapply full-resolution coverage at every edge.
  const reflection=rtt(Fn(()=>{
    // A half-rate centre lies on a four-way depth boundary. Reconstruct
    // from the actual texel centre instead of pairing the depth of one
    // pixel with its neighbour's ray at grazing incidence.
    const size=vec2(textureSize(dep) as any);
    const uv=screenUV.mul(size).add(.001).floor().add(.5).div(size);
    const z=dep.sample(uv).r;
    const v=getViewPosition(uv,z,uInvProj);
    const dir=normalize(uCamWorld.mul(vec4(v,0)).xyz);
    return reflectBanks(spectrum,uPx,uv,col,dep,project,uCamPos,dir,length(v),z,uTime,uUnder);
  })(),null,null,{depthBuffer:false,resolutionScale:.5});
  const composite = Fn(() => {
    const d = dep.sample(screenUV).r;
    const vpos = getViewPosition(screenUV, d, uInvProj);
    // The perspective ray is already reconstructed for surface distance.
    const rd = normalize(uCamWorld.mul(vec4(vpos, 0)).xyz);
    const tmax = select(d.lessThanEqual(0.0), float(1e7), length(vpos));
    const a = atmoFn({ ro: uCamPos, rd, tmax, sun: uSun, sunE: uSunE });
    // The eye in a dark valley is also looking into the far shore's
    // noon. Compress only that bright solid arch, not stars, the solar disc
    // or lamps beside the eye. Retain colour in the pale sand and snow.
    const upEye=normalize(vec3(uCamPos.xy.negate(),0));
    const darkEye=float(1).sub(smoothstep(-.12,.24,dot(upEye,uSun)));
    // Each traced ray represents a cone of subpixel wave slopes. Integrate
    // the reflected radiance and hit probability together over that cone,
    // not the foreground, the refracted bed or the full-resolution shore.
    const image=col.rgb.toVar();
    If(col.a.lessThan(1),()=>{
      const grazing=dot(rd,upEye).abs();
      const radius=mix(vec2(.54),vec2(1.16,.94),smoothstep(.32,.035,grazing)).div(screenSize);
      const sum=vec4(0).toVar();
      // A rotated footprint avoids reinforcing the horizontal and
      // vertical sampling grid in distant glints.
      for(const k of [-1,1])for(const axis of [vec2(1,.5),vec2(-.5,1)]){
        sum.addAssign(reflection.sample(screenUV.add(radius.mul(axis).mul(k))).level(float(0)));
      }
      image.addAssign(sum.rgb.sub(col.rgb.mul(sum.a)).mul(col.a.oneMinus().mul(.25)));
    });
    const surface=image.mul(a.w);
    const farSide=smoothstep(2450,6240,tmax).mul(step(.0000001,d));
    const radiance=dot(surface,vec3(.21,.72,.07));
    const gain=float(1).div(float(1).add(farSide.mul(darkEye).mul(radiance.mul(1.52).min(1.28))));
    const shaft=sunShafts(sunShadows,uCamPos,rd,tmax,uSun,
      discFn({P:uCamPos,L:uSun}).mul(uUnder.oneMinus()));
    const above = surface.mul(gain).add(a.xyz).add(shaft);
    const result = above.toVar();
    If(uUnder.greaterThan(0), () => {
      // under water: light is absorbed (red first) and scattered into a blue-green haze; it dims with depth
      const localUp = normalize(vec3(uCamPos.x.negate(), uCamPos.y.negate(), 0));
      const towardsAir = dot(rd, localUp);
      const exitDist = uUnderDepth.div(max(.001, towardsAir));
      const tw = min(min(tmax, 400), select(towardsAir.greaterThan(.001), exitDist, float(400)));
      const absorb = exp(vec3(.39,.151,.122).mul(tw).negate().mul(0.25));
      const haze = vec3(.008,.026,.029).mul(uSunE).mul(uUnderLight).mul(exp(uUnderDepth.mul(-.078)));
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
  // Integrate the air and water column once. Contact belongs to the receiver. Bloom and
  // the final exposure read the same linear image, before tone mapping.
  const litScene = rtt(composite,null,null,{depthBuffer:false});
  const bl = sunGlow(litScene);
  // tone map and encode here, then anti-alias the final image (thin edges crawled when moving)
  pipeline.outputColorTransform = false;
  const finalOut = () => resolveEdges(renderOutput(litScene.add(bl)));
  pipeline.outputNode = finalOut();

  // ---- level of detail: quadtree over the strip, distances measured on the bent ring ----
  const camW = new THREE.Vector3();
  const previousEye = new THREE.Vector3(Infinity, Infinity, Infinity);
  let cuts:Patch[]=[],previousFov=0;
  const previousClip = new THREE.Matrix4();
  const selectTiles = () => {
    camera.getWorldPosition(camW);
    clipMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    // A stationary view (reading, surveying, pausing) need not traverse/sort/re-upload
    // the same terrain and water every animation frame. A turn or zoom invalidates the view.
    if (camW.equals(previousEye) && clipMatrix.equals(previousClip)) return false;
    // Normal-lens cuts depend only on eye position. Turning still
    // rebuilds the visible subsets, but not the whole-ring survey.
    const surveyChanged=!camW.equals(previousEye)||camera.fov!==previousFov||camera.fov<62;
    previousEye.copy(camW); previousClip.copy(clipMatrix);previousFov=camera.fov;
    eyeFrustum.setFromProjectionMatrix(clipMatrix,camera.coordinateSystem,camera.reversedDepth);
    // Reuse only inside 0.4 m and 0.5 degrees. A metre of padding
    // covers translation and rotation even at the 51 m reed limit.
    if(plantEye.distanceToSquared(camW)>.16||Math.abs(plantAim.dot(camera.quaternion))<.9999905||
       camera.projectionMatrix.elements[0]!==plantProjection.x||camera.projectionMatrix.elements[5]!==plantProjection.y){
      grassViewChanged=true;
      plantEye.copy(camW);plantAim.copy(camera.quaternion);
      plantProjection.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
      for(let i=0;i<grassPlanes.length;i++){
        const p=eyeFrustum.planes[i];
        grassPlanes[i].set(p.normal.x,p.normal.y,p.normal.z,p.constant+1);
      }
    }
    if(surveyChanged)cuts=cover(camW,eyeFrustum,camera.fov);
    let refract=false;
    for(const q of cuts){
      if(eyeFrustum.intersectsSphere(q.land)){
        if(!q.deep)landEye.add(q);
        if(q.sediment)bedEye.add(q);
      }
      if(q.water&&eyeFrustum.intersectsSphere(q.water)){
        waterEye.add(q);
        refract ||= q.water.distanceToPoint(camW)<REFRACTION_RANGE;
      }
    }
    if(eyeFrustum.intersectsSphere(channelBounds)){
      refract ||= channelBounds.distanceToPoint(camW)<REFRACTION_RANGE;
      for(const [centre,width] of races)waterEye.channel(inlet,centre-width/2,brink-inlet,width,
        raceLevel(inlet),raceLevel(inlet+2),raceLevel(brink),raceFloor);
    }
    landEye.submit();waterEye.submit();bedEye.submit();
    // Do not request an opaque scene snapshot for an empty water draw.
    water.visible=waterEye.geometry.instanceCount>0;
    water.material=refract?waterMat:distantWater;
    islands.selectView(camW,camera.fov);
    sediment.visible=bedEye.geometry.instanceCount>0;
    return true;
  };

  const nightAt=(site:{s:number;h:number;z:number},L:number[])=>1-availableSky(site.s,site.h+1.6,site.z,L);
  const localNight=Array<number>(villages.length);
  const rs: RingScene = {
    // A clock tick does no drawing. Taking several ticks before presenting
    // one frame must not re-submit character, animal or boat geometry.
    advance(dt,phi,time,s,z){
      const L=sunDir(phi);
      for(const v of villages)localNight[v.index]=nightAt(v.site,L);
      residents.step(dt,s,0,z,masonry.admitting,time,localNight,nightAt(court,L));
      fauna.graze(dt,s,z,L,time);
      boards.step(dt,localNight);
      for(const boat of boats.fleet)boat.pilot.at(time);
    },
    renderer, scene, camera, pipeline, get patches(){return cuts;}, get tiles(){return cuts.length;}, trees: () => trees.count(), shadows: sunShadows,
    surfaces, chime:vill.chime, looms:vill.looms,wells:vill.wells, lamps:vill.lampsByRoom, residents, canopyAt:fSampler, bellcaps: bellcaps.list, bellHull:bellcaps.hull, tapCap:bellcaps.tap, bankAt:(s,z)=>sampleField(shore.dist,s,z), boats, fauna, uSunE, villages, places: world.places, masonry,
    prepareScenery(s,z,h){
      rocks.update(s,z);
      trees.update(s,z,new THREE.Vector3(...stripToWorld(s,h+1.6,z)),62,rocks.occupied);
    },
    groundAt,traces,mounts:packStock(scene,surfaces.cloth,uSunE,shadowFn,uSun),wood,windows:boards.windows,boulders:rocks.blocks,trunks:trees.trunks,
    update(phi, time) {
      const spray=cascadeAt(time);
      uCascade.value.set(spray.s,spray.z,spray.ds,spray.dz);
      traces.transport(time);
      printBuckets(traces.prints,time,bucketBits);
      const L = sunDir(phi);
      uSun.value.set(L[0], L[1], L[2]); uPhi.value = phi; uTime.value = time;jets(time);
      uEyeHeight.value=R-Math.hypot(camera.position.x,camera.position.y);
      uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, renderer.domElement.height);
      sun.position.set(L[0] * 2 * R, L[1] * 2 * R, L[2] * 2 * R); sun.target.position.set(0, 0, 0);
      sun.intensity = .84 * uSunE.value;
      const viewChanged = selectTiles();
      camera.getWorldDirection(vFwd);
      sunShadows.update(vL.set(L[0], L[1], L[2]), camW, vFwd, camera.fov);
      const beam=sunShadows.column;
      // The middle camera used to draw the whole strip. Cull against
      // its own frozen light column, never against the eye or the bank.
      const {mid,midPartner,far,farPartner}=sunShadows.layers;
      const refresh=mid.s.needsUpdate||midPartner.s.needsUpdate;
      const distant=far.s.needsUpdate||farPartner.s.needsUpdate;
      // A depth snapshot only consumes geometry on its refresh frame.
      for(const q of cuts){
        if(distant)landSun.add(q);
        if(beam.intersectsSphere(q.land))landNear.add(q);
        if(refresh&&sunShadows.midColumn.intersectsSphere(q.land))landMid.add(q);
      }
      landNear.submit();
      if(refresh)landMid.submit();
      if(distant)landSun.submit();
      const th=Math.atan2(camW.x,-camW.y),sCam=((th*R)%CIRC+CIRC)%CIRC;
      uGrassCell.value.set(Math.round(sCam/GSP)%Math.round(CIRC/GSP),Math.round(camW.z/GSP));uCamS.value.set(sCam,camW.z);
      // A title preview or restored save can be hours away on the
      // simulation clock. Never integrate that seek as a gameplay frame.
      const dt=lastT<0||time-lastT>.25?0:Math.max(0,time-lastT);
      updateSeal(camW,camera.fov);
      boats.update(camW,time);
      // Passing skiffs disturb the same surface even with no passenger.
      for(const b of boats.fleet){
        if(Math.abs(offset(b.s-sCam))>23||Math.abs(b.z-camW.z)>23||Math.abs(b.h-uEyeHeight.value)>18)continue;
        const {speed}=boats.at(b.route,time);
        if(speed>1)traces.splash(b.s-2.36*Math.cos(b.yaw),b.z-2.36*Math.sin(b.yaw),time,Math.min(.88,.27+.1*speed),b.h,b);
      }
      vill.roomsNear(camW,dt);works(sCam,time);rocks.update(sCam,camW.z);trees.update(sCam,camW.z,camW,camera.fov,rocks.occupied);
      trees.trim(viewChanged?eyeFrustum:null,beam,refresh?sunShadows.midColumn:null,camW,camera.fov);rocks.trim(eyeFrustum,beam,camW);
      bellcaps.trim(viewChanged?eyeFrustum:null,beam,refresh?sunShadows.midColumn:undefined,camW,camera.fov);
      const el=-L[0]*Math.sin(th)+L[1]*Math.cos(th);
      boards.update(sCam,camW.z);
      residents.present(sCam,camW.z);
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
      wood.update(sCam,camW.z,time,fauna.visitor,trees.trunks,L);
      fauna.update(sCam,camW.z);lastT=time;
      contacts.clear(camW);
      const close=(s:number,z:number)=>Math.abs(offset(s-sCam))<17&&Math.abs(z-camW.z)<17;
      const visitor=residents.visitor;
      if(visitor)uFeet.value.set(visitor.s,visitor.z,visitor.h);
      else uFeet.value.z=-1000;
      if(visitor&&close(visitor.s,visitor.z))contacts.add(visitor.s,visitor.z,visitor.h,.61);
      for(const m of rs.mounts.animals)if(close(m.s,m.z)){
        for(const t of [-.68,0,.68])
          contacts.add(m.s+t*Math.cos(m.yaw),m.z+t*Math.sin(m.yaw),m.h+t*Math.sin(m.pitch),.877);
      }
      for(const p of residents.people)if(close(p.s,p.z)){
        if(!p.sleep)contacts.add(p.s,p.z,p.height,.61*p.scale);
        else{
          const q=p.house,y=p.height+p.sleep*(q.floor+p.homeLife.surface-p.height);
          const distance=Math.hypot(offset(p.s-sCam),p.z-camW.z,y-uEyeHeight.value);
          if(distance>=10)continue;
          const radius=.48*p.scale*(1-THREE.MathUtils.smoothstep(distance,6,10));
          for(let j=-1;j<=1;j++){
            const u=j*.51*p.sleep;
            contacts.add(p.s+u*Math.cos(q.heading),p.z+u*Math.sin(q.heading),y,radius);
          }
        }
      }
      for(const herd of fauna.herds.values())for(const q of herd.beasts)if(close(q.s,q.z))
        contacts.add(q.s,q.z,groundAt(q.s,q.z),q.size*1.22);
      for(const q of wood.near)if(close(q.s,q.z))contacts.add(q.s,q.z,q.h,q.size*.45);

      contacts.finish();
      const hc=uEyeHeight.value,gl=groundAt(sCam,camW.z);
      const bank=sampleField(shore.dist,sCam,camW.z);
      updateBed(sCam,camW.z,hc,bank);
      uSkyLight.value=availableSky(sCam,hc,camW.z,L)*THREE.MathUtils.smoothstep(el,-.14,.46);
      const agl=hc-gl;
      uGrassFade.value=1-THREE.MathUtils.smoothstep(agl,60,160);
      // The distance transform overestimates by at most 8.3%; include
      // the half-cell error plus the horizontal reach of each plant.
      planted=uGrassFade.value>.001&&bank> -(outerStand.reach*1.09+4)&&supportsGrass(sCam,camW.z);
      for(const {meshes,reach,outer} of grassLayers){
        const show=meshes[0]===ridgeMesh?agl<pastureReach+400:planted&&(!outer||agl<reach+24)&&bank> -(reach*1.09+4);
        if(show&&!meshes[0].visible)lastGrassSun=Infinity;
        for(const mesh of meshes)mesh.visible=show;
      }
      const reeds=planted&&(regionAt(sCam).basins>.09||waterMeadow(sCam,camW.z)>.04)&&Math.abs(bank)<reedReach*1.09+4;
      if(reeds&&!reedMesh.visible)grassViewChanged=true;
      reedMesh.visible=reeds;
      uInvProj.value.copy(camera.projectionMatrixInverse); uCamWorld.value.copy(camera.matrixWorld); uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      {
        const wl=skyPoolAt(sCam,camW.z,hc)??channelAt(sCam,camW.z,hc)??sampleField(world.water,sCam,camW.z);
        const under = wl > gl + 0.05 && hc < wl;
        uUnder.value = under ? THREE.MathUtils.smoothstep(wl - hc, 0, 0.14) : 0; uUnderDepth.value = under ? wl - hc : 0;
        const P = [camW.x, camW.y, camW.z];
        uUnderLight.value = 0.15 + 0.85 * sunLit(P, L);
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
    render() {
      // Wind, the direct light and cast shadows are live in the material.
      // Recompute planting on a move, a footfall, or a change in sky fill.
      // A moving sun or fresh print changes the blades but cannot
      // move the triangle under them. Refresh heights only on travel
      // or on entry into a newly visible planting band.
      const moved=lastGrassSun===Infinity||!lastGrassCell.equals(uGrassCell.value)||
        Math.abs(lastGrassHeight-uEyeHeight.value)>.25;
      if(planted&&(moved||lastSteps!==traces.steps||Math.abs(uPhi.value-lastGrassSun)>.00032)){
        const survey:THREE.ComputeNode[]=[];
        if(moved){
          survey.push(seedMesh.visible?roots.wide:roots.survey);
          grassViewChanged=true;
          lastGrassCell.copy(uGrassCell.value);lastGrassHeight=uEyeHeight.value;
        }
        for(const layer of grassLayers)if(layer.meshes[0].visible&&layer.meshes[0]!==ridgeMesh)
          survey.push(layer.compute);
        if(survey.length)renderer.compute(survey);
        lastGrassSun=uPhi.value;lastSteps=traces.steps;
      }
      // Coarse stands also run in flight, independently of the costly
      // footstep and blade survey. A change of pitch is not a new draw.
      const u=Math.round(uGrassCell.value.x*GSP/pastureSnap),v=Math.round(uGrassCell.value.y*GSP/pastureSnap);
      const shifted=u!==lastRidge.x||v!==lastRidge.y;
      if(ridgeMesh.visible&&(shifted||Math.abs(uPhi.value-lastRidgeSun)>.00032)){
        renderer.compute(surveyStands);
        // Light changes radiance, not coverage. Recompacting an
        // unchanged disc can reorder nearly coplanar distant tips.
        lastRidge.set(u,v);lastRidgeSun=uPhi.value;grassViewChanged||=shifted;
      }
      if((planted||ridgeMesh.visible)&&grassViewChanged){
        if(planted)renderer.compute(grassCull);
        if(seedMesh.visible)renderer.compute(seedCull);
        if(ridgeMesh.visible)renderer.compute(ridgeCull);
        if(reedMesh.visible)renderer.compute(reedCull);
        grassViewChanged=false;
      }
      // The world root stays at identity. Pose descendants once after
      // movement, not again for each light camera and the main pass.
      scene.matrixWorldAutoUpdate=false;
      scene.updateMatrixWorld();
      if((rs as any).noPost)renderer.render(scene,camera);else pipeline.render();
    },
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
