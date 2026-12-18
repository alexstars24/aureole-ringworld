// Self-contained WebGPU renderer for the pilot sky islands.
// Each island unit keeps its terrain, local upland pines, enclosed core vault + portal,
// rotating anti-gravity core, hanging lake, misty waterfall and updraft wisps in
// island-local coordinates driven by a live pose uniform so a future collapse drops it intact.
import * as THREE from 'three/webgpu';
import {
  frontFacing, select, texture, int, attribute, uniform, vec2, vec3, float, sin, cos, abs, dot, mix,
  smoothstep, fract, step, normalize, length, positionGeometry, normalGeometry,
  varying, transformNormalToView, mx_noise_float, positionWorld, cameraPosition,
} from 'three/tsl';
import { ringNoise } from './land-grain.ts';
import { waterSky, waterView, waveField } from './water-light.ts';
import { L } from './ground.ts';
import { ambient } from './light.ts';
import { blown } from './wind.ts';
import { buildSkyIslands, poolSection, court, courtClearing, type BuiltSkyIsland, type SkyIslandSpec } from '../ring/sky-islands.ts';
import { mulberry } from '../ring/noise.ts';
import type { Corner, Stratum } from '../ring/strata.ts';
import type { Masonry } from '../ring/masonry.ts';

export interface SkyIslandCtx {
  bend: (s: any, h: any, z: any) => any;
  frame: (s: any) => { t: any; up: any };
  wakeAt: (q:any,distance:any,t:any)=>any;
  shadowFn: any;
  uCascade: any;
  uSun: any;
  uSunE: any;
  uTime: any;
  ground: THREE.DataArrayTexture;
  means: number[][];
}

export interface SkyIslandHandle {
  spec: SkyIslandSpec;
  group: THREE.Group;
  uPose: { value: THREE.Vector4 };
  uTilt: { value: THREE.Vector2 };
}

const cross3 = (a: number[], b: number[]) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm3 = (v: number[]) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const sub3 = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Build local-space mesh buffers (pos, nrm, aInfo) from one or more island-local Strata.
 *  aInfo = (edgeDist, surfaceKind: 0=rock/cliff, 1=top-biome, 3=ceramic, 4=brass). */
function buildTerrainGeometry(item: BuiltSkyIsland): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], info: number[] = [], idx: number[] = [];
  const { spec } = item;

  const pushTri = (pts: number[][], norms: number[][], edges: number[], kindCode: number, flip = false) => {
    const order = flip ? [0, 2, 1] : [0, 1, 2];
    const base = pos.length / 3;
    for (const i of order) {
      const p = pts[i], n = norms[i];
      pos.push(p[0], p[1], p[2]);
      nrm.push(n[0], n[1], n[2]);
      info.push(edges[i], kindCode);
    }
    idx.push(base, base + 1, base + 2);
  };
  const pushPoly = (pts: number[][], norms: number[][], edges: number[], kindCode: number, flip = false) => {
    for (let i = 1; i < pts.length - 1; i++) {
      pushTri([pts[0], pts[i], pts[i + 1]], [norms[0], norms[i], norms[i + 1]], [edges[0], edges[i], edges[i + 1]], kindCode, flip);
    }
  };
  const flatPoly = (pts: number[][], edgeVal: number, kindCode: number, flip = false) => {
    const p0 = pts[0], p1 = flip ? pts[2] : pts[1], p2 = flip ? pts[1] : pts[2];
    const n = norm3(cross3(sub3(p1, p0), sub3(p2, p0)));
    pushPoly(pts, pts.map(() => n), pts.map(() => edgeVal), kindCode, flip);
  };

  for (const { stratum, kind } of item.localStrata) {
    const sampleH = (s: Stratum, x: number, z: number, k: 'high' | 'low', fallback: number) =>
      s.at(x, z)?.[k] ?? fallback;
    const smoothNorm = (p: Corner, k: 'high' | 'low', upSign: number) => {
      const d = stratum.step * 0.7;
      const hx0 = sampleH(stratum, p.x - d, p.z, k, p[k]);
      const hx1 = sampleH(stratum, p.x + d, p.z, k, p[k]);
      const hz0 = sampleH(stratum, p.x, p.z - d, k, p[k]);
      const hz1 = sampleH(stratum, p.x, p.z + d, k, p[k]);
      return norm3([(hx0 - hx1) * upSign, 2 * d * upSign, (hz0 - hz1) * upSign]);
    };

    stratum.faces((points: Corner[], cut) => {
      const cx = points.reduce((a, p) => a + p.x, 0) / points.length;
      const cz = points.reduce((a, p) => a + p.z, 0) / points.length;

      let topKind = 1; // smooth per-pixel grass/wet-shore/rock blend on top surfaces
      if (kind === 'gallery') {
        topKind = 0; // carved stone passage & gallery floor
      } else if (spec.archetype === 'fragment' && spec.fragmentKind === 'rib') {
        const c = Math.cos(spec.anchorPose.yaw), sn = Math.sin(spec.anchorPose.yaw);
        const lz = Math.abs(-cx * sn + cz * c);
        topKind = lz < 6.2 ? 3 : 0;
      }

      const topPts = points.map(p => [p.x, p.high, p.z]);
      const botPts = points.map(p => [p.x, p.low, p.z]);
      const topNorms = points.map(p => smoothNorm(p, 'high', 1));
      const botNorms = points.map(p => smoothNorm(p, 'low', -1));
      const edges = points.map(p => Math.max(0, p.edge));

      pushPoly(topPts, topNorms, edges, topKind, false);
      pushPoly(botPts, botNorms, edges, 0, true);

      if (cut) {
        const [a, b] = cut;
        // Both adjacent facets displace their shared endpoint identically.
        // Per-face offsets left light leaks along the outer cliff and shaft.
        const levels = kind === 'fragment' ? 4 : 6;
        function profile(p:Corner,t:number){
          const e=(x:number,z:number)=>stratum.at(x,z)?.edge??p.edge;
          const dx=e(p.x-1,p.z)-e(p.x+1,p.z),dz=e(p.x,p.z-1)-e(p.x,p.z+1);
          const ripple=.22*Math.sin(Math.PI*t)*Math.sin(t*7.5+p.x*.13+p.z*.13)/Math.max(.01,Math.hypot(dx,dz));
          return [p.x+dx*ripple,p.low+(p.high-p.low)*t,p.z+dz*ripple];
        }
        let left=profile(a,0),right=profile(b,0);
        for(let j=1;j<=levels;j++){
          const l=profile(a,j/levels),r=profile(b,j/levels);
          flatPoly([left,right,r,l],0,0);
          left=l;right=r;
        }
      }
    });
  }

  // On Builder rib fragments, place a crisp raised brass spine inlay
  if (spec.archetype === 'fragment' && spec.fragmentKind === 'rib') {
    const c = Math.cos(spec.anchorPose.yaw), sn = Math.sin(spec.anchorPose.yaw);
    const L = spec.radius * 0.78, w = 0.85, y0 = 3.6, y1 = 4.35;
    const xf = (lx: number, ly: number, lz: number) => [lx * c - lz * sn, ly, lx * sn + lz * c];
    flatPoly([xf(-L, y1, -w), xf(L, y1, -w), xf(L, y1, w), xf(-L, y1, w)], 4, 4, false);
    for (const sg of [-1, 1]) {
      flatPoly([xf(-L, y0, sg * w), xf(L, y0, sg * w), xf(L, y1, sg * w), xf(-L, y1, sg * w)], 4, 4, sg < 0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 2));
  geo.setIndex(idx);
  return geo;
}

/** Build local-space enclosed Core Vault (walls, roof, entry portal frame) + rotating anti-gravity core.
 *  The vault completely encloses the core on 7 of 8 sides + roof + floor, leaving only the narrow
 *  walkable doorway facing core.portalDir so the core is hidden from outside and discovered on foot. */
function buildCoreAndVaultGeometry(spec: SkyIslandSpec): THREE.BufferGeometry {
  const core = spec.core!;
  const [cx, cy, cz] = core.localPos;
  const r = core.radius;
  const vr = core.chamberRadius;
  const [px, pz] = core.portalDir;
  const portalAng = Math.atan2(pz, px);
  const pos: number[] = [], nrm: number[] = [], spin: number[] = [], aux: number[] = [], idx: number[] = [];

  const pushQuad = (pts: number[][], rate: number, phase: number, glow: number) => {
    const n = norm3(cross3(sub3(pts[1], pts[0]), sub3(pts[2], pts[0])));
    const base = pos.length / 3;
    for (const p of pts) {
      pos.push(p[0], p[1], p[2]);
      nrm.push(n[0], n[1], n[2]);
      spin.push(rate, phase);
      aux.push(glow, 0);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const addOctRing = (radIn: number, radOut: number, yLo: number, yHi: number, rate: number, phase: number, glow: number) => {
    const N = 8;
    const pt = (rad: number, y: number, k: number) => {
      const a = (k / N) * Math.PI * 2 + Math.PI / 8;
      return [Math.cos(a) * rad, y, Math.sin(a) * rad];
    };
    for (let k = 0; k < N; k++) {
      const k1 = (k + 1) % N;
      pushQuad([pt(radOut, yLo, k), pt(radOut, yLo, k1), pt(radOut, yHi, k1), pt(radOut, yHi, k)], rate, phase, glow);
      pushQuad([pt(radIn, yLo, k1), pt(radIn, yLo, k), pt(radIn, yHi, k), pt(radIn, yHi, k1)], rate, phase, glow);
      pushQuad([pt(radIn, yHi, k), pt(radOut, yHi, k), pt(radOut, yHi, k1), pt(radIn, yHi, k1)], rate, phase, 0);
      pushQuad([pt(radOut, yLo, k), pt(radIn, yLo, k), pt(radIn, yLo, k1), pt(radOut, yLo, k1)], rate, phase, 0);
    }
  };

  // ---- A. Rotating Ancient Anti-Gravity Core inside the chamber ----
  addOctRing(r * 1.16, r * 1.54, -r * 0.24, r * 0.24, 0.24, 0.3, 0.0);
  addOctRing(r * 1.54, r * 1.58, -r * 0.05, r * 0.05, 0.24, 0.3, 1.0);
  addOctRing(r * 0.78, r * 1.05, -r * 0.54, -r * 0.30, -0.38, 1.7, 0.0);
  addOctRing(r * 1.05, r * 1.08, -r * 0.44, -r * 0.38, -0.38, 1.7, 0.9);
  addOctRing(r * 0.78, r * 1.05, r * 0.30, r * 0.54, -0.38, 3.1, 0.0);
  addOctRing(r * 1.05, r * 1.08, r * 0.38, r * 0.44, -0.38, 3.1, 0.9);

  // Inner glowing bipyramid core
  const N = 8;
  const apexTop = [0, r * 0.88, 0], apexBot = [0, -r * 0.88, 0];
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
    const p0 = [Math.cos(a0) * r * 0.58, 0, Math.sin(a0) * r * 0.58];
    const p1 = [Math.cos(a1) * r * 0.58, 0, Math.sin(a1) * r * 0.58];
    const addTri = (a: number[], b: number[], c: number[]) => {
      const n = norm3(cross3(sub3(b, a), sub3(c, a)));
      const base = pos.length / 3;
      for (const p of [a, b, c]) {
        pos.push(p[0], p[1], p[2]);
        nrm.push(n[0], n[1], n[2]);
        spin.push(0.16, 0.9);
        aux.push(2.1, 1.0);
      }
      idx.push(base, base + 1, base + 2);
    };
    addTri(p0, p1, apexTop);
    addTri(p1, p0, apexBot);
  }

  // ---- B. Enclosed Octagonal Vault Shell + Narrow Passage Portal Frame ----
  // Floor sits ~6.2 m below core centre; vaulted roof ~8.8 m above core centre.
  const floorY = -6.2, roofY = 8.8, wallT = 2.4;
  const vPt = (rad: number, y: number, k: number) => {
    const a = portalAng + ((k - 0.5) / N) * Math.PI * 2;
    return [Math.cos(a) * rad, y, Math.sin(a) * rad];
  };
  for (let k = 0; k < N; k++) {
    const k1 = (k + 1) % N;
    // Segment k === 0 faces portalAng -> leave an open doorway (height 6.2 m) with an overhead lintel
    if (k === 0) {
      const lintelY = floorY + 6.4;
      pushQuad([vPt(vr, lintelY, k1), vPt(vr, lintelY, k), vPt(vr, roofY, k), vPt(vr, roofY, k1)], 0, 0, 0);
      pushQuad([vPt(vr + wallT, lintelY, k), vPt(vr + wallT, lintelY, k1), vPt(vr + wallT, roofY, k1), vPt(vr + wallT, roofY, k)], 0, 0, 0);
      pushQuad([vPt(vr, lintelY, k), vPt(vr + wallT, lintelY, k), vPt(vr + wallT, lintelY, k1), vPt(vr, lintelY, k1)], 0, 0, 0.35);
      // Narrow tunnel frame extending along portalDir (20 m long passage ribs + subtle guide strips)
      const tx = -pz, tz = px;
      const halfW = 3.1;
      for (const dist of [vr + 2, vr + 9, vr + 16]) {
        for (const side of [-1, 1]) {
          const bx = px * dist + tx * side * halfW, bz = pz * dist + tz * side * halfW;
          const bx2 = px * (dist + 1.4) + tx * side * halfW, bz2 = pz * (dist + 1.4) + tz * side * halfW;
          // Dark ceramic portal pillar + faint luminous vertical guide seam inside the passage
          pushQuad([[bx, floorY, bz], [bx2, floorY, bz2], [bx2, lintelY, bz2], [bx, lintelY, bz]], 0, 0, 0);
          pushQuad([[bx, floorY + 0.6, bz], [bx2, floorY + 0.6, bz2], [bx2, floorY + 1.0, bz2], [bx, floorY + 1.0, bz]], 0, 0, 0.85);
        }
        // Overhead passage arch beam
        const ax0 = px * dist - tx * halfW, az0 = pz * dist - tz * halfW;
        const ax1 = px * dist + tx * halfW, az1 = pz * dist + tz * halfW;
        const ax0b = px * (dist + 1.4) - tx * halfW, az0b = pz * (dist + 1.4) - tz * halfW;
        const ax1b = px * (dist + 1.4) + tx * halfW, az1b = pz * (dist + 1.4) + tz * halfW;
        pushQuad([[ax0, lintelY, az0], [ax1, lintelY, az1], [ax1b, lintelY, az1b], [ax0b, lintelY, az0b]], 0, 0, 0);
      }
    } else {
      // Solid interior & exterior vault wall + faint horizontal interior seam line
      pushQuad([vPt(vr, floorY, k1), vPt(vr, floorY, k), vPt(vr, roofY, k), vPt(vr, roofY, k1)], 0, 0, 0);
      pushQuad([vPt(vr + wallT, floorY, k), vPt(vr + wallT, floorY, k1), vPt(vr + wallT, roofY, k1), vPt(vr + wallT, roofY, k)], 0, 0, 0);
      pushQuad([vPt(vr - 0.08, -0.3, k1), vPt(vr - 0.08, -0.3, k), vPt(vr - 0.08, 0.3, k), vPt(vr - 0.08, 0.3, k1)], 0, 0, 0.55);
    }
    // Sealed vault roof and sealed floor wedge
    pushQuad([[0, roofY, 0], vPt(vr + wallT, roofY, k1), vPt(vr + wallT, roofY, k), [0, roofY, 0]], 0, 0, 0);
    pushQuad([[0, floorY - 0.4, 0], vPt(vr + wallT, floorY - 0.4, k), vPt(vr + wallT, floorY - 0.4, k1), [0, floorY - 0.4, 0]], 0, 0, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aSpin', new THREE.Float32BufferAttribute(spin, 2));
  geo.setAttribute('aAux', new THREE.Float32BufferAttribute(aux, 2));
  geo.setIndex(idx);
  geo.userData.coreOffset = [cx, cy, cz];
  return geo;
}

/** Build local-space wind-swept upland pines on gentle island meadows for vivid human-scale reading. */
function buildIslandTreesGeometry(item: BuiltSkyIsland, masonry:Masonry): THREE.BufferGeometry | null {
  const { spec } = item;
  const upper = item.localStrata.find(s => s.kind === 'upper' || (s.kind === 'fragment' && spec.fragmentKind === 'pad'));
  if (!upper) return null;
  const st = upper.stratum;
  const rand = mulberry(7319 + Math.round(spec.anchorPose.s * 3 + spec.anchorPose.z));
  const targetCount = spec.archetype === 'oculus' ? 68 : spec.archetype === 'cascade' ? 42 : 11;
  const pos: number[] = [], nrm: number[] = [], col: number[] = [], idx: number[] = [];

  const pushTri = (a: number[], b: number[], c: number[], rgb: number[]) => {
    const n = norm3(cross3(sub3(b, a), sub3(c, a)));
    const base = pos.length / 3;
    for (const p of [a, b, c]) {
      pos.push(p[0], p[1], p[2]);
      nrm.push(n[0], n[1], n[2]);
      col.push(rgb[0], rgb[1], rgb[2]);
    }
    idx.push(base, base + 1, base + 2);
  };

  const roots:number[][]=[];
  let placed = 0;
  for (let tries = 0; tries < targetCount * 14 && placed < targetCount; tries++) {
    const r = spec.radius * (0.25 + 0.68 * Math.sqrt(rand()));
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const q = st.at(x, z);
    if (!q || q.edge < 6.5) continue;
    if (spec === court.island && courtClearing(x,z)) continue;
    // Keep clear of Cascade lake & spillway
    if(spec.pool&&spec.cascade){
      const dx=x-spec.pool.localS,dz=z-spec.pool.localZ,fall=spec.cascade;
      if(Math.hypot(dx,dz)<spec.pool.radius+4)continue;
      if(dx*fall.dirS+dz*fall.dirZ>0&&Math.abs(dz*fall.dirS-dx*fall.dirZ)<fall.width*.5+5)continue;
    }
    // Keep trees off steep cliffs
    const qx = st.at(x + 2, z), qz = st.at(x, z + 2);
    if (!qx || !qz) continue;
    if (Math.hypot((qx.high - q.high) / 2, (qz.high - q.high) / 2) > 0.38) continue;

    if(roots.some(([u,v])=>(x-u)**2+(z-v)**2<12))continue;
    roots.push([x,z]);
    const h0 = q.high - 0.35;
    const scale = 0.72 + 0.75 * rand();
    const treeH = 7.5 * scale;
    const trunkR = 0.21 * scale;
    const pose=spec.anchorPose;
    const baseH=pose.h+spec.dropOffset+h0;
    masonry.add(pose.s+x,pose.z+z,2*trunkR,2*trunkR,baseH,baseH+treeH*.7,true);
    const leanX = 0.45 * scale * (0.5 + rand());
    const leanZ = 0.18 * scale * (rand() - 0.5);
    const bark = [0.22, 0.16, 0.11];
    const shade = 0.82 + 0.32 * rand();
    const foliage = [0.071 * shade, 0.14 * shade, 0.062 * shade];

    // 5-sided trunk
    const S = 5;
    for (let k = 0; k < S; k++) {
      const a0 = (k / S) * Math.PI * 2, a1 = ((k + 1) / S) * Math.PI * 2;
      const b0 = [x + Math.cos(a0) * trunkR, h0, z + Math.sin(a0) * trunkR];
      const b1 = [x + Math.cos(a1) * trunkR, h0, z + Math.sin(a1) * trunkR];
      const t0 = [x + leanX * 0.45 + Math.cos(a0) * trunkR * 0.5, h0 + treeH * 0.55, z + leanZ * 0.45 + Math.sin(a0) * trunkR * 0.5];
      const t1 = [x + leanX * 0.45 + Math.cos(a1) * trunkR * 0.5, h0 + treeH * 0.55, z + leanZ * 0.45 + Math.sin(a1) * trunkR * 0.5];
      pushTri(b0, b1, t1, bark);
      pushTri(b0, t1, t0, bark);
    }

    // Irregular, down-swept fans around a leeward leader. Leave sky
    // between sprays and carry older, darker growth under each crown.
    const count=18+Math.floor(8*rand()),phase=rand()*6.28;
    for(let j=0;j<count;j++){
      const f=.22+.72*j/count,angle=phase+j*2.4+.36*rand();
      const u=Math.cos(angle),v=Math.sin(angle);
      const reach=scale*(.36+2.46*(1-f))*(.73+.51*rand());
      const twig=(r:number,w:number,y:number)=>[
        x+leanX*f+(u*r-v*w)*reach,h0+treeH*f+y*scale,z+leanZ*f+(v*r+u*w)*reach];
      const stem=twig(0,0,0),bud=twig(.14,0,1.48-.51*f),tip=twig(1,0,-.52*rand());
      const left=twig(.59,-.48,-.24),right=twig(.59,.48,-.21);
      const tint=foliage.map(c=>c*(.63+.61*f+.24*rand()));
      pushTri(stem,bud,left,tint);pushTri(left,bud,tip,tint);
      pushTri(tip,bud,right,tint);pushTri(right,bud,stem,tint);
    }
    placed++;
  }

  if (!placed) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aTreeCol', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

// One sheet from the back of the bowl through the stone outlet. Sample
// the bed used by walkers for depth instead of fading out a circular disc.
function buildPoolGeometry(spec:SkyIslandSpec,bed:Stratum){
  const pool=spec.pool!,fall=spec.cascade!,rows=92,cols=52;
  const pos:number[]=[],flow:number[]=[],idx:number[]=[];
  const radius=pool.radius+2.5;
  for(let i=0;i<=rows;i++){
    const u=(fall.run+radius)*i/rows-radius;
    const {halfWidth,h}=poolSection(spec,u);
    for(let j=0;j<=cols;j++){
      const v=halfWidth*(2*j/cols-1),k=pos.length/3;
      const x=pool.localS+u*fall.dirS-v*fall.dirZ,z=pool.localZ+u*fall.dirZ+v*fall.dirS;
      const sample=bed.at(x,z);
      pos.push(x,h,z);
      flow.push(u,v,sample&&sample.edge>0?h-sample.high:1);
      if(i&&j)idx.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('aPool',new THREE.Float32BufferAttribute(flow,3));
  geo.setIndex(idx);
  return geo;
}

/** Build local-space 260 m cascading waterfall ribbons for Cascade Island. */
function buildCascadeGeometry(spec: SkyIslandSpec): THREE.BufferGeometry {
  const cas = spec.cascade!;
  const rand = mulberry(9137);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const px = -cas.dirZ, pz = cas.dirS;
  const strands = 22, segs = 32;
  for (let i = 0; i < strands; i++) {
    const spread = ((i + 0.5) / strands - 0.5) * cas.width;
    const throwDist = 11.0 + 13.0 * rand();
    const w0 = 0.95 + 0.75 * rand();
    const phase = rand() * 6.28;
    const base = pos.length / 3;
    for (let j = 0; j <= segs; j++) {
      const u = j / segs;
      const out = throwDist * Math.pow(u, 0.72);
      const dropY = cas.localH - cas.drop * (0.12 * u + 0.88 * u * u);
      const halfW = w0 * (0.72 + 1.18 * u * u);
      const cx = spec.pool!.localS + cas.dirS * (cas.run+out) + px * (spread * (1 + 0.6 * u));
      const cz = spec.pool!.localZ + cas.dirZ * (cas.run+out) + pz * (spread * (1 + 0.6 * u));
      for (const side of [-1, 1]) {
        pos.push(cx + px * side * halfW, dropY, cz + pz * side * halfW);
        uv.push(side * 0.5 + 0.5, u, phase);
      }
      if (j) {
        const k = base + j * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aFallUV', new THREE.Float32BufferAttribute(uv, 3));
  geo.setIndex(idx);
  return geo;
}

/** Build rising wind-wisp ribbons capped strictly at maxLocalH with short, drifting curls at the top. */
function buildUpdraftWispsGeometry(spec: SkyIslandSpec): THREE.BufferGeometry {
  const u = spec.updraft!;
  const rand = mulberry(4409 + Math.round(spec.anchorPose.s));
  const pos: number[] = [], wisp: number[] = [], idx: number[] = [];
  const count = spec.archetype === 'oculus' ? 26 : 14;
  const segs = 14;
  const span = u.maxLocalH - u.minLocalH;
  for (let i = 0; i < count; i++) {
    const rad = u.radius * (0.18 + 0.68 * rand());
    const ang0 = rand() * Math.PI * 2;
    const phase = rand();
    const speed = u.lift * (.74+.23*rand()) / (span-Math.min(38, span*.24));
    const turns = (.22 + phase * .26) * (i % 2 ? 1 : -1);
    const ribbonH = Math.min(38, span * 0.24);
    const travelSpan = Math.max(10, span - ribbonH);
    const w = 0.17 + 0.21 * rand();
    const base = pos.length / 3;
    for (let j = 0; j <= segs; j++) {
      const f = j / segs;
      const ang = ang0 + f * turns * Math.PI;
      const cx = u.localS + Math.cos(ang) * rad;
      const cz = u.localZ + Math.sin(ang) * rad;
      const cy = f * ribbonH;
      const nx = -Math.sin(ang), nz = Math.cos(ang);
      for (const side of [-1, 1]) {
        pos.push(cx + nx * side * w * Math.sin(f*Math.PI), cy, cz + nz * side * w * Math.sin(f*Math.PI));
        // wisp: (along 0..1, phase, speed, travelSpan; zero speed marks a horizontal curl)
        wisp.push(f, phase, speed, travelSpan);
      }
      if (j) {
        const k = base + j * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
  }
  // Let the wind turn at the top without drawing a target over the island.
  for (let ring = 0; ring < 3; ring++) {
    const crownR = u.radius * (0.52 + 0.22 * ring);
    const arcSegs = 12;
    const w = .54 * (1 + ring*.26);
    const base = pos.length / 3;
    for (let j = 0; j <= arcSegs; j++) {
      const f = j / arcSegs;
      const a = f * (.84 + .14*ring) + ring * 2.1;
      const cx = u.localS + Math.cos(a) * crownR;
      const cz = u.localZ + Math.sin(a) * crownR;
      const nx = Math.cos(a), nz = Math.sin(a);
      for (const side of [-1, 1]) {
        pos.push(cx + nx * side * w, span - (1-f)**2 * (5+ring), cz + nz * side * w);
        wisp.push(f, ring * 0.33, 0, 0);
      }
      if (j) {
        const k = base + j * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aWisp', new THREE.Float32BufferAttribute(wisp, 4));
  geo.setIndex(idx);
  return geo;
}

/** Build and attach all pilot sky islands to the scene and collision Masonry. */
export function createSkyIslands(scene: THREE.Scene, masonry: Masonry, C: SkyIslandCtx) {
  const built = buildSkyIslands(masonry);
  const handles: SkyIslandHandle[] = [];

  for (const item of built) {
    const { spec } = item;
    const group = new THREE.Group();
    group.name = `SkyIsland:${spec.id}`;
    const uPose = uniform(new THREE.Vector4(
      spec.anchorPose.s,
      spec.anchorPose.h + spec.dropOffset,
      spec.anchorPose.z,
      spec.anchorPose.yaw,
    ));
    const uTilt = uniform(new THREE.Vector2(spec.anchorPose.pitch ?? 0, spec.anchorPose.roll ?? 0));

    const applyIslandPose = (lp: any) => {
      const cp = cos(uTilt.x), sp = sin(uTilt.x);
      const cr = cos(uTilt.y), sr = sin(uTilt.y);
      const y1 = lp.y.mul(cp).sub(lp.z.mul(sp));
      const z1 = lp.y.mul(sp).add(lp.z.mul(cp));
      const x2 = lp.x.mul(cr).sub(y1.mul(sr));
      const y2 = lp.x.mul(sr).add(y1.mul(cr));
      return { s: uPose.x.add(x2), h: uPose.y.add(y2), z: uPose.z.add(z1) };
    };

    // ---- 1. Island Terrain Mesh (per-pixel meadow, smooth wet lake shore, stratified cliff rock) ----
    {
      const geo = buildTerrainGeometry(item);
      const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
      const p: any = positionGeometry, n: any = normalGeometry;
      const aInfo: any = attribute('aInfo', 'vec2');
      const sp = applyIslandPose(p);
      const worldP = C.bend(sp.s, sp.h, sp.z);
      mat.positionNode = worldP;
      (mat as any).receivedShadowPositionNode = varying(worldP, 'vWorldSky');

      const fr = C.frame(sp.s);
      const nW = normalize(fr.t.mul(n.x).add(fr.up.mul(n.y)).add(vec3(0, 0, 1).mul(n.z)));
      mat.normalNode = transformNormalToView(nW);

      const ly: any = varying(p.y, 'vLySky');
      const lx: any = varying(p.x, 'vLxSky');
      const lz: any = varying(p.z, 'vLzSky');
      const vNy: any = varying(n.y, 'vNySky');
      const vEdge: any = varying(aInfo.x, 'vEdgeSky');
      const vKind: any = varying(aInfo.y, 'vKindSky');

      const nMacro = mx_noise_float(vec2(lx.mul(0.032), lz.mul(0.032)));
      const nMid = mx_noise_float(vec2(lx.mul(0.11).add(ly.mul(0.07)), lz.mul(0.11)));
      const nFine = mx_noise_float(vec2(lx.mul(0.42), lz.mul(0.42).add(ly.mul(0.28))));
      // Broken dipping beds, not equidistant rings drawn around the keel.
      const strata = mx_noise_float(vec2(ly.mul(.31).add(nMacro.mul(1.7)).add(lx.mul(.03)), nMid.mul(.35).add(lz.mul(.021))))
        .mul(.18).add(nFine.mul(.09)).add(.94);

      const rockLight = vec3(0.36, 0.34, 0.30).mul(strata).mul(nMid.mul(0.14).add(0.94));
      const rockDark = vec3(0.16, 0.17, 0.19).mul(strata).mul(nFine.mul(0.10).add(0.96));
      // Reuse the valley photographs and mip chain. Blend side projections
      // through the turns; the two bed scales break up long vertical seams.
      const grain = (layer:number, uv:any) => {
        const [r,g,b]=C.means[layer];
        return dot(texture(C.ground,uv).depth(int(layer)).rgb.div(vec3(r,g,b)),vec3(.31,.55,.14)).clamp(.35,1.7).sub(1);
      };
      const nx: any = varying(n.x, 'vNxSky');
      const height = ly.add(nMacro.mul(2.5)).add(lx.mul(.13));
      const bed = mix(grain(L.strata,vec2(lx,height).div(46)),grain(L.strata,vec2(lz,height).div(39)),
        smoothstep(.26,.88,abs(nx)));
      const chips = grain(L.rock,vec2(lx.add(ly.mul(.68)),lz.sub(ly.mul(.54))).div(6.3));
      const rockCol = mix(rockDark,rockLight,smoothstep(-.25,.45,vNy))
        .mul(bed.mul(.75).add(chips.mul(.62)).add(1).max(.29));

      const goldMix = smoothstep(4.5, 22.0, ly.add(nMacro.mul(5.5)));
      const turfBase = mix(vec3(0.21, 0.30, 0.10), vec3(0.39, 0.35, 0.13), goldMix);
      const sod = grain(L.grass,vec2(lx,lz).div(4.8));
      const turfCol = turfBase.mul(nMid.mul(.16).add(.82)).mul(nFine.mul(.08).add(sod.mul(.57)).add(.97));
      const isTopBiome = smoothstep(0.5, 0.8, vKind).mul(smoothstep(1.5, 1.2, vKind));
      const grassMask = isTopBiome
        .mul(smoothstep(0.72, 0.89, vNy.add(nMid.mul(0.08))))
        .mul(smoothstep(2.4, 8.2, vEdge.add(nMacro.mul(4.0))));

      const isCeramic = smoothstep(2.5, 2.8, vKind).mul(smoothstep(3.5, 3.2, vKind));
      const isBrass = smoothstep(3.5, 3.8, vKind);
      const cerCol = vec3(0.08, 0.088, 0.105).mul(nFine.mul(0.06).add(0.97));
      const brassCol = vec3(0.68, 0.49, 0.21).mul(nFine.mul(0.08).add(0.96));

      let alb = mix(rockCol, turfCol, grassMask);

      if(spec===court.island){
        // Worn tracks converge on the landing meadow and run to both stairs.
        const across=abs(lz).sub(court.stairZ).add(nMacro.mul(1.4));
        const path=smoothstep(3.4,1.2,abs(across).add(nFine.mul(.82)))
          .mul(smoothstep(-78,-45,lx)).mul(smoothstep(4,0,lx)).mul(isTopBiome);
        alb=mix(alb,vec3(.37,.273,.154).mul(nMid.mul(.24).add(nFine.mul(.21)).add(chips.mul(.49)).add(.94)),path);
      }
      // Stone wash follows the cut, including the outflow. A radius mask
      // paints the dry hillside and leaves grass on the submerged weir.
      if(spec.pool&&spec.cascade){
        const dx=lx.sub(spec.pool.localS),dz=lz.sub(spec.pool.localZ),fall=spec.cascade;
        const across=abs(dz.mul(fall.dirS).sub(dx.mul(fall.dirZ)));
        const along=dx.mul(fall.dirS).add(dz.mul(fall.dirZ));
        const near=smoothstep(48,36,length(vec2(dx,dz))).max(smoothstep(19,12,across).mul(smoothstep(0,26,along)));
        const height=ly.sub(spec.pool.localSurfaceH).add(nFine.mul(.23)).add(chips.mul(.33));
        const wet=vec3(.177,.152,.109).mul(chips.mul(.81).add(bed.mul(.51)).add(nMid.mul(.35)).add(.93).max(.21));
        const gravel=mix(wet,rockCol,smoothstep(-.26,.55,height));
        alb=mix(alb,gravel,isTopBiome.mul(near).mul(smoothstep(1.95,.35,height)));
      }

      alb = mix(alb, cerCol, isCeramic);
      alb = mix(alb, brassCol, isBrass);

      mat.colorNode = alb;
      mat.roughnessNode = mix(mix(float(0.88), float(0.42), isCeramic), float(0.28), isBrass);
      mat.metalnessNode = mix(mix(float(0.02), float(0.35), isCeramic), float(0.72), isBrass);

      const day: any = varying(C.shadowFn({ P: worldP, L: C.uSun }), 'vDaySky');
      const up = dot(nW, fr.up).mul(0.5).add(0.5);
      mat.emissiveNode = alb.mul(ambient(day, up, C.uSunE, dot(fr.up,C.uSun)));

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // ---- 2. Local-space Wind-Swept Upland Pines (gives unmistakable epic scale) ----
    {
      const treeGeo = buildIslandTreesGeometry(item,masonry);
      if (treeGeo) {
        const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
        const p: any = positionGeometry, n: any = normalGeometry;
        const aTreeCol: any = attribute('aTreeCol', 'vec3');
        const sp = applyIslandPose(p);
        const worldP = C.bend(sp.s, sp.h, sp.z);
        mat.positionNode = worldP;
        (mat as any).receivedShadowPositionNode = varying(worldP, 'vWorldTreeSky');

        const fr = C.frame(sp.s);
        const nW = normalize(fr.t.mul(n.x).add(fr.up.mul(n.y)).add(vec3(0, 0, 1).mul(n.z)));
        mat.normalNode = transformNormalToView(nW);

        const vCol: any = varying(aTreeCol, 'vSkyTreeCol');
        mat.colorNode = vCol;
        mat.roughnessNode = float(0.85);
        mat.metalnessNode = float(0.0);
        const day: any = varying(C.shadowFn({ P: worldP, L: C.uSun }), 'vDayTreeSky');
        const up = dot(nW, fr.up).mul(0.5).add(0.5);
        mat.emissiveNode = vCol.mul(ambient(day, up, C.uSunE, dot(fr.up,C.uSun)));

        const mesh = new THREE.Mesh(treeGeo, mat);
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }

    // ---- 3. Enclosed Ancient Core Vault & Rotating Core (hidden inside mountain belly) ----
    if (spec.core) {
      const geo = buildCoreAndVaultGeometry(spec);
      const [cx, cy, cz] = geo.userData.coreOffset as [number, number, number];
      const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
      const p: any = positionGeometry, n: any = normalGeometry;
      const aSpin: any = attribute('aSpin', 'vec2'), aAux: any = attribute('aAux', 'vec2');

      const ang = aSpin.x.mul(C.uTime);
      const ca = cos(ang), sa = sin(ang);
      const moving = step(1e-4, abs(aSpin.x));
      const bob = sin(C.uTime.mul(1.25).add(aSpin.y)).mul(0.38).mul(moving);
      const rx = p.x.mul(ca).sub(p.z.mul(sa));
      const rz = p.x.mul(sa).add(p.z.mul(ca));
      const lp = vec3(rx.add(cx), p.y.add(cy).add(bob), rz.add(cz));
      const sp = applyIslandPose(lp);
      const worldP = C.bend(sp.s, sp.h, sp.z);
      mat.positionNode = worldP;
      (mat as any).receivedShadowPositionNode = varying(worldP, 'vWorldCore');

      const nx = n.x.mul(ca).sub(n.z.mul(sa));
      const nz = n.x.mul(sa).add(n.z.mul(ca));
      const fr = C.frame(sp.s);
      const nW = normalize(fr.t.mul(nx).add(fr.up.mul(n.y)).add(vec3(0, 0, 1).mul(nz)));
      mat.normalNode = transformNormalToView(nW);

      const glow: any = varying(aAux.x, 'vCoreGlow');
      const alb = vec3(0.075, 0.082, 0.095);
      mat.colorNode = alb;
      mat.roughnessNode = float(0.36);
      mat.metalnessNode = float(0.45);

      const pulse = sin(C.uTime.mul(1.8).add(spec.anchorPose.s * 0.01)).mul(0.18).add(0.92);
      const coreTint = spec.core.tint === 'cold'
        ? vec3(0.38, 0.86, 0.96)
        : vec3(1.0, 0.78, 0.42);
      const day: any = varying(C.shadowFn({ P: worldP, L: C.uSun }), 'vDayCore');
      const up = dot(nW, fr.up).mul(0.5).add(0.5);
      mat.emissiveNode = alb.mul(ambient(day, up, C.uSunE, dot(fr.up,C.uSun)).mul(0.55))
        .add(coreTint.mul(glow.mul(1.18).mul(pulse)));

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // ---- 4. Hanging Condensation Lake (Cascade Island) ----
    if (spec.pool) {
      const geo=buildPoolGeometry(spec,item.localStrata[0].stratum);
      const mat=new THREE.MeshPhysicalNodeMaterial({ior:1.333,transparent:true,side:THREE.DoubleSide});
      mat.forceSinglePass=true;
      const p:any=positionGeometry, sp=applyIslandPose(p);
      const flow:any=varying(attribute('aPool','vec3'),'vPoolFlow');
      const worldP=C.bend(sp.s,sp.h,sp.z);
      mat.positionNode=worldP;
      (mat as any).receivedShadowPositionNode=varying(worldP,'vWorldPool');
      const q:any=varying(vec2(sp.s,sp.z),'vPoolStrip');
      const fr=C.frame(q.x),fall=spec.cascade!,t=float(C.uTime);
      const outlet=smoothstep(15,52,flow.x);
      // Compressed phase upstream stretches the same crest as it accelerates.
      const run=flow.x.mul(.82).sub(flow.x.max(0).pow(2).mul(.0035)).sub(t.mul(2.05));
      const stream=ringNoise(vec2(run,flow.y.mul(1.92)),.78);
      const fetch=vec2(ringNoise(q,.21,vec2(-.17,-.055).mul(t)),ringNoise(q,.61,vec2(-.54,-.21).mul(t)));
      const waves=waveField(q,t,blown(q.x,q.y,t),fetch);
      const wake=C.wakeAt(q,length(positionWorld.sub(cameraPosition)),t);
      const slope=waves.slope.mul(outlet.mul(-.57).add(1)).add(fetch.mul(.078)).add(wake)
        .add(vec2(fall.dirS,fall.dirZ).mul(stream.mul(outlet).mul(.28)));
      const n=normalize(fr.up.add(fr.t.mul(slope.x)).add(vec3(0,0,slope.y)));
      mat.normalNode=transformNormalToView(n);
      const up=fr.up, day=C.shadowFn({P:positionWorld,L:C.uSun}).mul(smoothstep(-.07,.15,dot(up,C.uSun)));
      const {ray,fres,cosv}=waterView(n,positionWorld.sub(cameraPosition));
      const sky=waterSky(ray,up,C.uSun,C.uSunE,day);
      const bank=mix(vec3(.21,.34,.26),vec3(1),smoothstep(.02,.49,dot(ray,up)));
      const deep=smoothstep(0,3.1,flow.z);
      const body=mix(vec3(.061,.182,.149),vec3(.009,.068,.083),deep);
      const lace=ringNoise(vec2(run,flow.y.mul(2.84)),1.85);
      const froth=smoothstep(.12,.48,stream.add(lace.mul(.35))).mul(outlet)
        .mul(smoothstep(25,fall.run,flow.x).mul(.68).add(.13));
      mat.colorNode=mix(body,vec3(.64,.76,.71),froth);
      mat.roughnessNode=waves.blur.mul(.13).add(.193).add(froth.mul(.32));
      mat.metalnessNode=float(0);
      mat.emissiveNode=body.mul(ambient(day,float(1),C.uSunE)).mul(.67)
        .add(sky.mul(bank).mul(fres).mul(select(frontFacing,1,.04)));
      const surface=deep.mul(.49).add(.42).add(fres).add(froth).min(.98);
      const below=mix(.86,.055,smoothstep(.62,.76,cosv));
      mat.opacityNode=select(frontFacing,surface,below).mul(smoothstep(0,.21,flow.z));
      mat.maskNode=flow.z.greaterThan(.003);
      const mesh=new THREE.Mesh(geo,mat);
      mesh.frustumCulled=false;
      mesh.receiveShadow=true;
      mesh.renderOrder=2;
      group.add(mesh);
    }

    // ---- 5. 260 m Misty Waterfall Curtain (Cascade Island) ----
    if (spec.cascade) {
      const geo = buildCascadeGeometry(spec);
      const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      const p: any = positionGeometry;
      const fuv: any = attribute('aFallUV', 'vec3');
      const vFuv: any = varying(fuv, 'vSkyFallUV');

      const u = fuv.y;
      const windS = u.mul(u).mul(C.uCascade.z);
      const windZ = u.mul(u).mul(C.uCascade.w);
      const lp = vec3(p.x.add(windS), p.y, p.z.add(windZ));
      const sp = applyIslandPose(lp);
      mat.positionNode = C.bend(sp.s, sp.h, sp.z);

      const stream = mx_noise_float(vec2(vFuv.x.mul(4.0).add(vFuv.z), vFuv.y.mul(20).sub(C.uTime.mul(2.6))));
      const mist = mx_noise_float(vec2(vFuv.x.mul(8.0), vFuv.y.mul(10).sub(C.uTime.mul(1.4))));
      const breakup=mx_noise_float(vec2(vFuv.x.mul(1.57).add(vFuv.z),vFuv.y.mul(46).sub(C.uTime.mul(6.1))));
      const ropes=smoothstep(-.23,.31,stream.mul(.56).add(mist.mul(.31)).add(breakup.mul(.42)));
      const sideFade = smoothstep(0.0, 0.20, vFuv.x).mul(smoothstep(1.0, 0.80, vFuv.x));
      const dropFade = smoothstep(1.0, 0.69, vFuv.y).mul(.37).add(.63);
      const dist = length(positionWorld.sub(cameraPosition));
      const farBoost = smoothstep(400, 2200, dist).mul(0.35).add(0.65);

      const col = mix(vec3(0.62, 0.76, 0.80), vec3(0.92, 0.96, 0.98), ropes);
      const day:any=varying(C.shadowFn({P:mat.positionNode,L:C.uSun}).mul(smoothstep(-.08,.19,dot(C.frame(sp.s).up,C.uSun))),'vFallLight');
      mat.colorNode=col.mul(day.mul(.77).add(.115)).mul(C.uSunE.mul(.2));
      mat.opacityNode = sideFade.mul(dropFade).mul(mix(float(0.075), float(0.94), ropes)).mul(farBoost);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      group.add(mesh);
    }

    // ---- 6. Subtle Rising Wind Wisps inside Updrafts ----
    if (spec.updraft) {
      const geo = buildUpdraftWispsGeometry(spec);
      const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      });
      const p: any = positionGeometry;
      const w: any = attribute('aWisp', 'vec4');
      const isCrown = float(1).sub(step(1e-4, w.z));
      const cycle = fract(w.y.add(C.uTime.mul(w.z)));
      const baseY = float(spec.updraft.minLocalH).add(cycle.mul(w.w));
      // Short curls drift out along the top of the column.
      const spinAng = C.uTime.mul(.22).mul(isCrown);
      const cs = cos(spinAng), sn = sin(spinAng);
      const dx = p.x.sub(spec.updraft.localS), dz = p.z.sub(spec.updraft.localZ);
      const rx = dx.mul(cs).sub(dz.mul(sn)).add(spec.updraft.localS);
      const rz = dx.mul(sn).add(dz.mul(cs)).add(spec.updraft.localZ);
      const lp = vec3(rx, p.y.add(baseY), rz);
      const sp = applyIslandPose(lp);
      mat.positionNode = C.bend(sp.s, sp.h, sp.z);

      const vAlong: any = varying(w.x, 'vWispAlong');
      const vCycle: any = varying(cycle, 'vWispCycle');
      const vCrown: any = varying(isCrown, 'vWispCrown');
      const taper = smoothstep(0.0, 0.25, vAlong).mul(smoothstep(1.0, 0.75, vAlong));
      const life = mix(
        smoothstep(0.0, 0.16, vCycle).mul(smoothstep(1.0, 0.80, vCycle)),
        sin(C.uTime.mul(1.32).add(vCycle.mul(6.28))).mul(.18).add(.29),
        vCrown,
      );
      const range=length(positionWorld.sub(cameraPosition));
      const haze=smoothstep(1.4,9,range).mul(smoothstep(480,180,range));
      mat.colorNode=vec3(.71,.85,.93).mul(taper.mul(life).mul(.109).mul(haze));

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      group.add(mesh);
    }

    scene.add(group);
    handles.push({ spec, group, uPose, uTilt });
  }

  // ---- 7. Horizontal High-Altitude Jet Stream & Rim-Wall Rebound Wind Ribbons ----
  {
    const rand = mulberry(8821);
    const pos: number[] = [], streamAttr: number[] = [], idx: number[] = [];
    const drift:number[]=[];
    const addStreamRibbon = (
      s0: number, z0: number, h0: number,
      s1: number, z1: number, h1: number,
      width: number, phase: number, speed: number,
    ) => {
      const segs = 14;
      const dx = s1 - s0, dz = z1 - z0, dh = h1 - h0;
      const len = Math.hypot(dx, dz) || 1;
      const px = -dz / len, pz = dx / len;
      const base = pos.length / 3;
      for (let j = 0; j <= segs; j++) {
        const f = j / segs;
        const wave = Math.sin(f * Math.PI * 2 + phase * 6.28) * 3.5;
        const cx = s0 + dx * f + px * wave;
        const cz = z0 + dz * f + pz * wave;
        const cy = h0 + dh * f + Math.cos(f * Math.PI * 2 + phase * 5.1) * 2.2;
        for (const side of [-1, 1]) {
          pos.push(cx + px * side * width, cy, cz + pz * side * width);
          drift.push(dx,dh,dz);
          streamAttr.push(f, phase, speed);
        }
        if (j) {
          const k = base + j * 2;
          idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
        }
      }
    };
    // Sky-island jet stream corridor (s = 10950..13580)
    for (let i = 0; i < 44; i++) {
      const t = rand();
      const sBase = 11190 + t * 2170;
      const zBase = 420 + (140 - 420) * t + (rand() - 0.5) * 180;
      const hBase = 485 + rand() * 95;
      const segLen = 28 + rand() * 48;
      addStreamRibbon(sBase, zBase, hBase, sBase + segLen, zBase - segLen * 0.11, hBase + 8, 0.55 + 0.35 * rand(), rand(), 0.09 + 0.05 * rand());
    }
    // Rebound rises and turns inward at either wall.
    for(const side of [-1,1])for (let i = 0; i < 18; i++) {
      const sBase = 10500 + rand() * 3400;
      const zBase = 830 + rand() * 210;
      const hBase = 340 + rand() * 320;
      const segLen = 32 + rand() * 65;
      addStreamRibbon(sBase, side*zBase, hBase, sBase + segLen, side*(zBase - 28), hBase + 28, 0.65 + 0.4 * rand(), rand(), 0.08 + 0.04 * rand());
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aStream', new THREE.Float32BufferAttribute(streamAttr, 3));
    geo.setAttribute('aDrift', new THREE.Float32BufferAttribute(drift, 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicNodeMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const p: any = positionGeometry;
    const stA: any = attribute('aStream', 'vec3');
    const cyc = fract(stA.y.add(C.uTime.mul(stA.z)));
    const advected=p.add(attribute('aDrift','vec3').mul(cyc.sub(.5).mul(.62)));
    mat.positionNode=C.bend(advected.x,advected.y,advected.z);
    const light:any=varying(C.shadowFn({P:mat.positionNode,L:C.uSun}),'vStreamLit');
    const vAlong: any = varying(stA.x, 'vStrAlong');
    const vCyc: any = varying(cyc, 'vStrCyc');
    const taper = smoothstep(0.0, 0.28, vAlong).mul(smoothstep(1.0, 0.72, vAlong));
    const life = smoothstep(0.0, 0.18, vCyc).mul(smoothstep(1.0, 0.80, vCyc));
    const range=length(positionWorld.sub(cameraPosition));
    mat.colorNode=vec3(.75,.87,.92).mul(taper.mul(life).mul(light.mul(.056).add(.009)).mul(smoothstep(1,15,range)).mul(smoothstep(600,225,range)));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
  }

  return {
    handles,
    syncPoses() {
      for (const h of handles) {
        const p = h.spec.anchorPose;
        h.uPose.value.set(p.s, p.h + h.spec.dropOffset, p.z, p.yaw);
        h.uTilt.value.set(p.pitch ?? 0, p.roll ?? 0);
      }
    },
  };
}
