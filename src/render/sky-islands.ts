// Self-contained WebGPU renderer for the pilot sky islands.
// Each island unit keeps its terrain, local upland pines, enclosed core vault + portal,
// rotating anti-gravity core, hanging lake, misty waterfall in
// island-local coordinates driven by a live pose uniform so a future collapse drops it intact.
import * as THREE from 'three/webgpu';
import { stripToWorld } from '../ring/const.ts';
import {
  fract, frontFacing, select, texture, int, attribute, uniform, vec2, vec3, float, sin, cos, abs, dot, mix,
  smoothstep, step, normalize, length, positionGeometry, normalGeometry,
  varying, transformNormalToView, mx_noise_float, positionWorld, cameraPosition,
} from 'three/tsl';
import { farSurface, REFRACTION_RANGE, waterSurface, column, bedFocus, waterSky, waterView, waveField, type waveSpectrum, lift, waterHighlights } from './water-light.ts';
import { L } from './ground.ts';
import { NEAR_CASTER } from './shadows.ts';
import { ambient } from './light.ts';
import { blown, heading } from './wind.ts';
import { buildSkyIslands, springReach, poolSection, fallPath, court, type BuiltSkyIsland, type SkyIslandSpec } from '../ring/sky-islands.ts';
import { mulberry, ss } from '../ring/noise.ts';
import type { Corner, Stratum } from '../ring/strata.ts';
import type { Masonry } from '../ring/masonry.ts';

export interface SkyIslandCtx {
  bend: (s: any, h: any, z: any) => any;
  frame: (s: any) => { t: any; up: any };
  wakeAt: (q:any,distance:any,t:any,upper:boolean)=>any;
  shadowFn: any;
  spectrum: ReturnType<typeof waveSpectrum>;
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
 *  aInfo = (edgeDist, surfaceKind: 0=rock/cliff, 1=top-biome, 2=bed clast (edge stores tint), 3=ceramic, 4=brass). */
function buildTerrainGeometry(item: BuiltSkyIsland): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], info: number[] = [], idx: number[] = [];
  const { spec } = item;

  // Interior top and bottom triangles share their corners. Keep hard
  // edges on cut faces, and split vertices only across material changes.
  function vertex(p:number[],n:number[],edge:number,kind:number){
    const i=pos.length/3;
    pos.push(p[0],p[1],p[2]);nrm.push(n[0],n[1],n[2]);info.push(edge,kind);
    return i;
  }
  function wall(a:number[],b:number[],c:number[],d:number[]){
    const n=norm3(cross3(sub3(b,a),sub3(c,a)));
    const i=vertex(a,n,0,0);
    vertex(b,n,0,0);vertex(c,n,0,0);vertex(d,n,0,0);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }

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

    const caches=Array.from({length:6},()=>new Map<Corner,number>());
    function index(p:Corner,material:number,top:boolean){
      const cache=caches[top?material:5],old=cache.get(p);
      if(old!==undefined)return old;
      const k=top?'high':'low';
      const i=vertex([p.x,p[k],p.z],smoothNorm(p,k,top?1:-1),Math.max(p.edge,0),material);
      cache.set(p,i);
      return i;
    }
    stratum.faces((points: Corner[], cut) => {
      const cx = points.reduce((a, p) => a + p.x, 0) / points.length;
      const cz = points.reduce((a, p) => a + p.z, 0) / points.length;

      let topKind = 1; // smooth per-pixel grass/wet-shore/rock blend on top surfaces
      if (kind === 'gallery') {
        topKind = 0; // carved stone passage & gallery floor
      } else if (spec.archetype === 'fragment' && spec.fragmentKind === 'rib') {
        const c = Math.cos(spec.anchorPose.yaw), sn = Math.sin(spec.anchorPose.yaw);
        const lz = Math.abs(-cx * sn + cz * c);
        // Flush metal: a straight raised beam floated above sloping stone.
        topKind = lz < .93 && Math.abs(cx*c+cz*sn)<spec.radius*.78 ? 4 : lz < 6.2 ? 3 : 0;
      }

      const top=points.map(p=>index(p,topKind,true)),bottom=points.map(p=>index(p,0,false));
      for(let i=1;i<points.length-1;i++){
        idx.push(top[0],top[i],top[i+1],bottom[0],bottom[i+1],bottom[i]);
      }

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
          wall(left,right,r,l);
          left=l;right=r;
        }
      }
    });
  }

  if(spec.pool&&spec.cascade){
    // Packed into the island rock draw. The stratum owns the metre-scale
    // shelves and footing; these are the embedded clasts on that surface.
    const bed=item.localStrata[0].stratum,pool=spec.pool,f=spec.cascade;
    const rnd=mulberry(3820);
    for(let i=0;i<3560;i++){
      const u=i<2100?rnd()*103-34:i<2910?32+rnd()*32:-34-rnd()*32,cut=poolSection(spec,u);
      const v=(rnd()<.42?-1:1)*(u< -34?.86+rnd()*4:u>34?2.4+rnd()*9:cut.halfWidth*(.57+rnd()*.49));
      const x=pool.localS+u*f.dirS-(v+cut.centre)*f.dirZ,z=pool.localZ+u*f.dirZ+(v+cut.centre)*f.dirS;
      const q=bed.at(x,z);
      if(!q||q.edge<3||q.high<cut.h-1.1||q.high>cut.h+2.35)continue;
      // Gravel collects at the foot of a slope, not on a vertical face.
      const grade=Math.hypot((bed.at(x+.46,z)?.high??q.high)-q.high,(bed.at(x,z+.46)?.high??q.high)-q.high);
      if(grade>.6)continue;
      const slab=v<0||u>55;
      const outcrop=slab&&(u>29||u< -34&&Math.abs(v)>2.6)&&Math.abs(v)<8.4&&rnd()<.26;
      const r=outcrop?.63+rnd()*.97:.046+(slab?.53:.31)*rnd()**3,depth=r*(.47+.32*rnd());
      const h=Math.min(.29,r*(.41+.31*rnd()));
      const angle=slab?-.49+rnd()*.57:rnd()*6.28,c=Math.cos(angle),s=Math.sin(angle);
      const tint=.52+.69*rnd(),sides=r>.26?9:6;
      let prev:number[]=[];
      // Tuck the foot into the measured bed on every side. An elongated
      // slab over a steep bank must not expose a dark open underside.
      for(const [y,k] of [[-1.34,.62],[-.22,1],[.6,.81],[.92,.36]]){
        const row:number[]=[];
        for(let j=0;j<sides;j++){
          const a=j*2*Math.PI/sides,scale=k*(.84+.29*rnd()),dx=Math.cos(a)*scale,dz=Math.sin(a)*scale;
          const px=c*r*dx-s*depth*dz,pz=s*r*dx+c*depth*dz;
          const rise=outcrop?Math.min(y*.42,y*1.7)+.22*dx:h*(y+.21*dx);
          const normal=norm3([c*dx*h/r-s*dz*h/depth,y*.76,s*dx*h/r+c*dz*h/depth]);
          const surface=q.high+rise+h*.15*rnd()-.04-grade*.22;
          const base=y< -1?bed.at(x+px,z+pz):undefined;
          const top=base?Math.min(q.high-.06,base.high-.09):surface;
          row.push(vertex([x+px,top,z+pz],normal,tint*(.85+.15*y),2));
        }
        if(prev.length)for(let j=0;j<sides;j++){
          const b=(j+1)%sides;
          idx.push(prev[j],row[j],row[b],prev[j],row[b],prev[b]);
        }
        prev=row;
      }
      for(let j=2;j<sides;j++)idx.push(prev[0],prev[j],prev[j-1]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  if(spec.pool&&spec.cascade){
    const f=spec.cascade,pool=spec.pool,level=new Float32Array(pos.length/3);
    for(let i=0;i<level.length;i++){
      const u=(pos[i*3]-pool.localS)*f.dirS+(pos[i*3+2]-pool.localZ)*f.dirZ;
      level[i]=poolSection(spec,u).h;
    }
    geo.setAttribute('aStage',new THREE.BufferAttribute(level,1));
  }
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

function buildSedges(item:BuiltSkyIsland):THREE.BufferGeometry|null{
  const {spec}=item,st=item.localStrata[0].stratum;
  const rand=mulberry(12349);
  const pos: number[] = [], nrm: number[] = [], col: number[] = [], idx: number[] = [];

  const flex:number[]=[];
  let root=0;
  // Five vertices per blade, not nine. The two shoulders share their
  // bend and lighting, and all three faces use the same root.
  function bladeMesh(l:number[],b:number[],m:number[],n:number[],tip:number[],rgb:number[]){
    const base=pos.length/3;
    const width=sub3(b,l);
    const lower=norm3(cross3(width,sub3(m,l))),upper=norm3(cross3(width,sub3(tip,m)));
    const bend=norm3(lower.map((v,i)=>v+upper[i]));
    for(const p of [l,b,m,n,tip]){
      const normal=p===tip?upper:p===l||p===b?lower:bend;
      flex.push(.003*Math.max(0,p[1]-root)**2);
      pos.push(...p);nrm.push(...normal);col.push(...rgb);
    }
    idx.push(base,base+1,base+2,base+2,base+1,base+3,base+2,base+3,base+4);
  }

  // Colonies on wet shelves, with emergent sedge above the waterline
  // and bent blades in the shallows. Sample every root against the
  // collision triangles; reject bare cliffs and the scoured swift lane.
  if(spec.pool&&spec.cascade){
    const f=spec.cascade,pool=spec.pool;
    for(let i=0;i<1250;i++){
      const along=i<1150?rand()*108-39:-36-rand()*29,cut=poolSection(spec,along);
      const v=(rand()<.5?-1:1)*(along< -36?1.8+rand()*3.2:along>35?4+rand()*12:cut.halfWidth*(.62+rand()*.46));
      const x=pool.localS+f.dirS*along-f.dirZ*(cut.centre+v);
      const z=pool.localZ+f.dirZ*along+f.dirS*(cut.centre+v);
      const patch=st.at(x,z);
      if(!patch||patch.edge<4||patch.high<cut.h-.74||patch.high>cut.h+(v<0?3.5:1.32))continue;
      if(along>32&&v>0&&rand()<.82)continue;
      const shade=.73+.54*rand(),height=.18+rand()*(along< -35?.39:.68);
      for(let k=0;k<11;k++){
        const a=rand()*6.28,r=rand()*1.75;
        const u=x+Math.cos(a)*r,w=z+Math.sin(a)*r;
        const q=st.at(u,w);
        if(!q||q.edge<3||Math.abs(q.high-patch.high)>.62)continue;
        root=q.high-.043;
        const wet=cut.h-q.high;
        const stance=wet>.13?.5:1;
        for(let j=0;j<7;j++){
          const angle=rand()*6.28,c=Math.cos(angle),s=Math.sin(angle);
          const h=height*(.42+.66*rand())*stance,spread=h*(.12+.57*rand());
          const lean=wet>0?Math.min(.46,wet)*cut.speed*.65:0;
          const tint=(wet>0?[.058,.116,.049]:[.143,.214,.056]).map(b=>b*shade*(.67+.68*rand()));
          const dx=c*spread+lean*f.dirS,dz=s*spread+lean*f.dirZ;
          const blade=(t:number,side:number)=>[u+dx*t*t-s*side,root+h*t,w+dz*t*t+c*side];
          const l=blade(0,-.029),b=blade(0,.029),m=blade(.64,-.018),n=blade(.64,.018);
          bladeMesh(l,b,m,n,blade(1,0),tint);
        }
      }
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('flex',new THREE.Float32BufferAttribute(flex,1));
  geo.setAttribute('aTreeCol', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

// One sheet from the back of the bowl through the stone outlet. Sample
// the bed used by walkers for depth instead of fading out a circular disc.
function buildPoolGeometry(spec:SkyIslandSpec,bed:Stratum){
  const pool=spec.pool!,fall=spec.cascade!,rows=386,cols=80;
  const pos:number[]=[],flow:number[]=[],idx:number[]=[],travel:number[]=[];
  // Travel time to the brink. An equal interval of time takes more
  // space in the fast throat, without resetting wave phases at bends.
  const ds=(fall.run+springReach)/rows;
  const tau=new Float32Array(rows+1);
  for(let i=rows-1;i>=0;i--){
    const u=fall.run-(rows-i-.5)*ds;
    tau[i]=tau[i+1]-ds/poolSection(spec,u).speed;
  }
  for(let i=0;i<=rows;i++){
    const u=ds*i-springReach;
    const {halfWidth,h,centre,speed}=poolSection(spec,u);
    const before=poolSection(spec,u-.5),after=poolSection(spec,u+.5);
    for(let j=0;j<=cols;j++){
      const v=centre+halfWidth*(2*j/cols-1),k=pos.length/3;
      const x=pool.localS+u*fall.dirS-v*fall.dirZ,z=pool.localZ+u*fall.dirZ+v*fall.dirS;
      const sample=bed.at(x,z);
      pos.push(x,h,z);
      flow.push(u,v-centre,sample?h-sample.high:0);
      travel.push(tau[i],speed,after.h-before.h,after.centre-before.centre);
      if(i&&j)idx.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('aTravel',new THREE.Float32BufferAttribute(travel,4));
  geo.setAttribute('aPool',new THREE.Float32BufferAttribute(flow,3));
  geo.setIndex(idx);
  return geo;
}

// Adjacent filaments share edges at the lip. Separation starts only
// after take-off. Each row has a physical flight time, not a UV speed.
function buildCascadeGeometry(spec: SkyIslandSpec): THREE.BufferGeometry {
  const f=spec.cascade!,pool=spec.pool!,path=fallPath(spec);
  const rand=mulberry(9137),strands=76,steps=146;
  const pos:number[]=[],parcels:number[]=[],idx:number[]=[];
  for(let i=0;i<strands;i++){
    const centre=f.width*((i+.5)/strands-.5);
    const phase=rand()*Math.PI*2;
    const spread=(rand()-.5)*4,run=(rand()-.5)*5;
    for(let j=0;j<=steps;j++){
      const t=j/steps;
      const reach=f.run+path.throwDistance*t+run*t*t;
      for(const side of [-1,1]){
        const v=centre*(1+.52*t*t)+spread*t*t+side*f.width/(2*strands)*(1+12*t*t+1.96*ss(.02,.47,t));
        pos.push(pool.localS+f.dirS*reach-f.dirZ*v,f.localH-f.drop*t*t,
          pool.localZ+f.dirZ*reach+f.dirS*v);
        parcels.push(t,phase,side,centre);
      }
      if(j){
        const k=pos.length/3-2;
        idx.push(k-2,k-1,k,k-1,k+1,k);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('aParcel',new THREE.Float32BufferAttribute(parcels,4));
  geo.setIndex(idx);
  return geo;
}

// Low ballistic spray from the wide impact, not a screen-facing mist
// sprite. Each drop has one launch point, velocity and flight duration.
function impactSpray(spec:SkyIslandSpec,C:SkyIslandCtx){
  const f=spec.cascade!,rand=mulberry(761);
  const geo=new THREE.InstancedBufferGeometry();
  const seed=new THREE.TetrahedronGeometry(1);
  geo.setAttribute('position',seed.getAttribute('position'));
  const initial:number[]=[],velocity:number[]=[];
  for(let i=0;i<1300;i++){
    const a=rand()*6.283,run=.84+rand()*4.4;
    const rise=1.25+rand()**2*5.1;
    initial.push((rand()-.5)*f.width*1.54,(rand()-.5)*4.7,rand(),.016+.069*rand()**2);
    velocity.push(Math.cos(a)*run,rise,Math.sin(a)*run);
  }
  geo.instanceCount=initial.length/4;
  geo.setAttribute('aLaunch',new THREE.InstancedBufferAttribute(new Float32Array(initial),4));
  geo.setAttribute('aSpeed',new THREE.InstancedBufferAttribute(new Float32Array(velocity),3));
  const a:any=attribute('aLaunch','vec4'),v:any=attribute('aSpeed','vec3');
  const life=v.y.mul(2/9.81),age=fract(C.uTime.div(life).add(a.z)).mul(life);
  const d=positionGeometry.mul(a.w).add(v.mul(age));
  const p=spec.anchorPose;
  // Reconstruct the wind at launch. Spray already airborne must not
  // slide sideways when the impact centre moves.
  const s=float(p.s),z=float(p.z),birth=C.uTime.sub(age);
  let wind:any=float(0),side:any=float(0);
  for(const dt of [0,2,4]){
    wind=wind.add(blown(s,z,birth.sub(dt)));
    side=side.add(heading(s,z,birth.sub(dt)).y);
  }
  const ds=wind.mul(16/3).add(10),dz=side.mul(.72/3).mul(ds);
  const run=a.y.add(f.run+fallPath(spec).throwDistance);
  const x=s.add(spec.pool!.localS).add(ds).add(run.mul(f.dirS)).sub(a.x.mul(f.dirZ)).add(d.x);
  const y=z.add(spec.pool!.localZ).add(dz).add(run.mul(f.dirZ)).add(a.x.mul(f.dirS)).add(d.z);
  const h=d.y.sub(age.mul(age).mul(4.905)).add((spec.impactTarget!.restingH+spec.dropOffset)-.024);
  const mat=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false});
  mat.positionNode=C.bend(x,h,y);
  const sun=C.shadowFn({P:mat.positionNode,L:C.uSun}).mul(smoothstep(-.08,.2,dot(C.frame(x).up,C.uSun)));
  const lit:any=varying(sun);
  mat.colorNode=vec3(.71,.85,.88).mul(lit.mul(.75).add(.086)).mul(C.uSunE.mul(.2));
  mat.opacityNode=float(.62);
  const mesh=new THREE.Mesh(geo,mat);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(...stripToWorld(p.s+spec.pool!.localS+f.dirS*f.run,
    spec.impactTarget!.restingH+spec.dropOffset,p.z+spec.pool!.localZ+f.dirZ*f.run)),56);
  mesh.renderOrder=4;
  mesh.name='Impact spray';
  return mesh;
}

/** Build and attach all pilot sky islands to the scene and collision Masonry. */
export function createSkyIslands(scene: THREE.Scene, masonry: Masonry, C: SkyIslandCtx) {
  const built = buildSkyIslands(masonry);
  const handles: SkyIslandHandle[] = [];
  const banks:THREE.Mesh[]=[];
  const pools:((eye:THREE.Vector3)=>void)[]=[];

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
    const applyIslandPose = (p:any) => ({s:uPose.x.add(p.x),h:uPose.y.add(p.y),z:uPose.z.add(p.z)});
    // Positions are bent in the vertex shader. Give each fixed rock and
    // its trees a world bound for BOTH the eye and the sun cameras.
    // Bending shortens the arc at these positive heights. Allow room for
    // crown motion. The animated jets and core keep independent bounds.
    function bound(geo:THREE.BufferGeometry,rotates=false){
      geo.computeBoundingSphere();
      const sphere=geo.boundingSphere!;
      const centre=sphere.center.clone();
      if(rotates){sphere.radius+=centre.length();centre.set(0,0,0);}
      geo.userData.centre=centre;
      sphere.radius+=3;
      sphere.center.set(...stripToWorld(uPose.value.x+centre.x,uPose.value.y+centre.y,uPose.value.z+centre.z));
    }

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
      // Bedding continues through adjacent faces; oxidised seams are
      // exposed below the pale cap. Use the same skew in the foot ledges.
      const seam=height.mul(.46).add(lz.mul(.074)).add(bed.mul(.63));
      const ledge=smoothstep(.57,.96,cos(seam)).mul(smoothstep(.81,.26,abs(vNy)));
      const cap=smoothstep(-19,14,ly.add(nMid.mul(3.6)));
      const course=mix(vec3(.113,.126,.143),vec3(.43,.346,.245),cap);
      const cliff=mix(course,vec3(.162,.111,.085),ledge.mul(.71));
      const rockCol=mix(cliff,mix(rockDark,rockLight,smoothstep(-.25,.45,vNy)),smoothstep(.21,.83,abs(vNy)))
        .mul(bed.mul(.88).add(chips.mul(.61)).add(nMid.mul(.15)).add(1).max(.29));

      const goldMix = smoothstep(4.5, 22.0, ly.add(nMacro.mul(5.5)));
      const turfBase = mix(vec3(.108,.176,.062), vec3(.23,.207,.081), goldMix);
      const tuft = grain(L.grass,vec2(lx.add(lz.mul(.57)),lz.sub(lx.mul(.57))).div(17.8));
      const sod = grain(L.grass,vec2(lx,lz).div(4.8));
      const turfCol = turfBase.mul(nMid.mul(.12).add(.95)).mul(nFine.mul(.065).add(sod.mul(.63)).add(tuft.mul(.47)).add(1).max(.37));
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
        const inlet=smoothstep(-29,-41,along).mul(smoothstep(11,5,across));
        const near=smoothstep(48,36,length(vec2(dx,dz))).max(smoothstep(19,12,across).mul(smoothstep(0,26,along))).max(inlet);
        const height=ly.sub(varying(attribute('aStage','float'))).add(nFine.mul(.23)).add(chips.mul(.33));
        // Project gravel in the plane of the bed. The wall projection
        // degenerates to long stripes on almost horizontal rock.
        const shingle=grain(L.rock,vec2(lx.add(lz.mul(.42)),lz.sub(lx.mul(.42))).div(1.83));
        const gravelGrain=chips.mul(.61).add(shingle.mul(.82)).add(nMid.mul(.29)).add(.9).max(.21);
        const wet=mix(vec3(.102,.141,.113),vec3(.257,.202,.126),smoothstep(-.47,.56,nMid.add(chips.mul(.4))));
        const focus=bedFocus(vec2(sp.s,sp.z),C.uTime,height.negate().max(0),C.uSun,fr,length(cameraPosition.sub(positionWorld)));
        const gravel=mix(wet.mul(gravelGrain).mul(focus),rockCol,smoothstep(-.26,.55,height));
        const left=dz.mul(fall.dirS).sub(dx.mul(fall.dirZ)).negate();
        const moss=smoothstep(.15,.66,height).mul(smoothstep(-.3,.42,shingle.add(nMid).add(vNy.mul(.52))));
        const peat=mix(rockCol.mul(.39),turfCol.mul(.69),moss.mul(smoothstep(.32,.94,vNy)));
        const shade=smoothstep(-2,6,left).mul(smoothstep(21,36,along)).max(inlet.mul(.72));
        const shelf=mix(gravel,wet.mul(gravelGrain).mul(1.62),
          smoothstep(-.39,.12,height).mul(smoothstep(1.34,.19,height)));
        const wash=mix(shelf,peat,shade.mul(smoothstep(-.39,.44,height)));
        const rockFace=mix(rockCol.mul(.71),turfCol.mul(.63),
          smoothstep(.35,.97,vNy.add(nFine.mul(.24))).mul(smoothstep(-.5,.18,nMid.add(shingle.mul(.54)))));
        alb=mix(alb,rockFace,isTopBiome.mul(inlet).mul(smoothstep(6.7,2.4,height)));
        const exposed=shade.mul(smoothstep(4.2,1.9,height)).mul(smoothstep(14,6,left));
        alb=mix(alb,wash,isTopBiome.mul(near).mul(smoothstep(2.8,.45,height).max(exposed)));
        const sherd=mix(vec3(.145,.153,.141),vec3(.39,.333,.26),smoothstep(-.12,.49,height));
        const clast=sherd.mul(gravelGrain).mul(focus);
        alb=mix(alb,mix(clast,peat,shade.mul(.86).mul(smoothstep(-.48,.14,height))).mul(vEdge),step(1.9,vKind).mul(step(vKind,2.1)));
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
      bound(geo);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // The pines use the shared grove survey. Only sedges need this mesh.
    {
      const treeGeo = spec.pool?buildSedges(item):null;
      if (treeGeo) {
        const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
        const p: any = positionGeometry, n: any = normalGeometry;
        const aTreeCol: any = attribute('aTreeCol', 'vec3');
        const sp = applyIslandPose(p);
        const flex=attribute('flex','float');
        const t=C.uTime.sub(flex.mul(1.5));
        const sway=heading(sp.s,sp.z,t).mul(blown(sp.s,sp.z,t)).mul(flex);
        const worldP = C.bend(sp.s.add(sway.x), sp.h, sp.z.add(sway.y));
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
        // A narrow leaf cannot cast in a two-metre sun texel. Keep
        // actual moving shadows on the bank, not on the whole ring.
        bound(treeGeo);
        mesh.name='Spring sedges';
        mesh.layers.set(NEAR_CASTER);
        banks.push(mesh);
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
      // Core vertices rotate around their local origin before translation.
      bound(geo,true);
      geo.boundingSphere!.radius+=Math.hypot(cx,cy,cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // ---- 4. Hanging Condensation Lake (Cascade Island) ----
    if (spec.pool) {
      const geo=buildPoolGeometry(spec,item.localStrata[0].stratum);
      const mat=waterSurface();
      const p:any=positionGeometry, sp=applyIslandPose(p);
      const section:any=attribute('aPool','vec3'),flow:any=varying(section,'vPoolFlow');
      const travel:any=attribute('aTravel','vec4');
      const energy=blown(sp.s,sp.z,C.uTime);
      const reach=smoothstep(.01,.63,section.z).mul(smoothstep(spec.cascade!.run,55,section.x));
      const live=smoothstep(16,40,section.x).max(smoothstep(-31,-38,section.x)).mul(smoothstep(spec.cascade!.run,spec.cascade!.run-2,section.x)).mul(smoothstep(.02,.54,section.z));
      const lag=travel.x.sub(C.uTime),across=section.y;
      const a=lag.mul(1.82).add(across.mul(.74)),b=lag.mul(2.68).sub(across.mul(1.17));
      // Where the shelves crowd the surface, steepen the short train.
      // Use its actual slope for reflected light and breaking crests.
      const shoal=smoothstep(.03,.24,section.z).mul(smoothstep(1.27,.34,section.z));
      const rapid=shoal.mul(smoothstep(.6,1.18,travel.y)).mul(live);
      const c=lag.mul(5.42).add(across.mul(2.79)).add(sin(b).mul(.52));
      const crest=sin(a).mul(.012).add(sin(b).mul(.007)).add(sin(c).mul(rapid).mul(.033));
      const dy=lift(vec2(sp.s,sp.z),C.uTime,energy).mul(reach).add(crest.mul(live));
      const worldP=C.bend(sp.s,sp.h.add(dy),sp.z);
      mat.positionNode=worldP;
      (mat as any).receivedShadowPositionNode=varying(worldP,'vWorldPool');
      const q:any=varying(vec2(sp.s,sp.z),'vPoolStrip');
      const fr=C.frame(q.x),fall=spec.cascade!,t=float(C.uTime);
      const down=vec2(fall.dirS,fall.dirZ),side=vec2(-fall.dirZ,fall.dirS);
      const tangent=side.sub(down.mul(travel.w));
      const derivative=down.mul(cos(a).mul(.012*1.82).add(cos(b).mul(.007*2.68)).div(travel.y))
        .add(tangent.mul(cos(a).mul(.012*.74).sub(cos(b).mul(.007*1.17))));
      const ripple=down.mul(cos(b).mul(.52*2.68).add(5.42).div(travel.y))
        .add(tangent.mul(cos(b).mul(-.52*1.17).add(2.79))).mul(cos(c)).mul(rapid).mul(.033);
      const packetSlope=varying(derivative.add(ripple).mul(live).add(down.mul(travel.z)),'vPacketSlope');
      const waves=waveField(C.spectrum,q,t,varying(energy),varying(reach));
      const wake=C.wakeAt(q,length(positionWorld.sub(cameraPosition)),t,true);
      const slope=waves.slope.add(wake).sub(packetSlope);
      const n=normalize(fr.up.add(fr.t.mul(slope.x)).add(vec3(0,0,slope.y)));
      mat.normalNode=transformNormalToView(n);
      const up=fr.up, day=C.shadowFn({P:positionWorld,L:C.uSun}).mul(smoothstep(-.07,.15,dot(up,C.uSun)));
      const {ray,fres,cosv}=waterView(n,positionWorld.sub(cameraPosition));
      const sky=waterSky(ray,up,C.uSun,C.uSunE,day);
      const bank=mix(vec3(.21,.34,.26),vec3(1),smoothstep(.02,.49,dot(ray,up)));
      const light=column(flow.z,cosv,fres,float(.32));
      const deep=smoothstep(0,3.6,light.path);
      const body=mix(vec3(.061,.182,.149),vec3(.007,.045,.068),deep).mul(light.body);
      const breaking=varying(rapid.mul(smoothstep(.38,.97,sin(c))),'vBreak');
      const churn=varying(smoothstep(.22,.68,abs(travel.z)).mul(live).mul(sin(a).mul(.13).add(.2)));
      const froth=smoothstep(fall.run-3,fall.run,flow.x).mul(.28).add(breaking.mul(.51)).add(churn);
      mat.outputNode=waterHighlights(n,up,flow.z);
      mat.colorNode=mix(body,vec3(.64,.76,.71),froth);
      mat.roughnessNode=waves.blur.mul(.127).add(.138).add(froth.mul(.32));
      const diffuse=ambient(day,float(1),C.uSunE);
      mat.emissiveNode=mix(body,vec3(.56,.71,.69),froth).mul(diffuse).mul(.67)
        .add(sky.mul(bank).mul(light.mirror).mul(select(frontFacing,1,.04)));
      // Extinction along the sight line, not the vertical depth. A slant
      // view into the basin has a longer path even at night.
      const surface=light.alpha.add(froth).min(.98);
      const below=mix(.86,.055,smoothstep(.62,.76,cosv));
      mat.opacityNode=select(frontFacing,surface,below).mul(smoothstep(0,.21,flow.z));
      mat.maskNode=flow.z.greaterThan(.003);
      const mesh=new THREE.Mesh(geo,mat);
      bound(geo);
      const distant=farSurface(mat);
      pools.push(eye=>{
        mesh.material=geo.boundingSphere!.distanceToPoint(eye)<REFRACTION_RANGE?mat:distant;
      });
      mesh.receiveShadow=true;
      mesh.renderOrder=2;
      group.add(mesh);
    }

    // ---- 5. Free fall from the outlet ----
    if (spec.cascade) {
      const geo = buildCascadeGeometry(spec);
      const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      const p: any = positionGeometry;
      mat.forceSinglePass=true;
      const parcel:any=attribute('aParcel','vec4');
      const f=spec.cascade,u=parcel.x,age=u.mul(fallPath(spec).duration);
      // Neighbouring parcels were released at different times. Give
      // those variations inertia, then let the wind separate the jets.
      const released=C.uTime.sub(age);
      const gust=sin(released.mul(3.4).add(parcel.w.mul(.96))).mul(.68)
        .add(sin(released.mul(6.63).add(parcel.y)).mul(.32));
      const breakup=sin(released.mul(15.8).add(parcel.w.mul(1.23))).mul(u);
      const run=gust.mul(u).mul(2.03).add(breakup.mul(.78));
      const cross=sin(released.mul(6.1).add(parcel.y)).mul(u).mul(.85).add(breakup.mul(.6));
      const lp=vec3(p.x.add(C.uCascade.z.mul(u).mul(u)).add(run.mul(f.dirS)).sub(cross.mul(f.dirZ)),
        p.y,p.z.add(C.uCascade.w.mul(u).mul(u)).add(run.mul(f.dirZ)).add(cross.mul(f.dirS)));
      const sp=applyIslandPose(lp);
      mat.positionNode=C.bend(sp.s,sp.h,sp.z);
      const flight:any=varying(u,'vFlight'),edge:any=varying(parcel.z,'vJetEdge');
      const rough:any=varying(gust.add(breakup.mul(.46)),'vJetRough');
      const broken=smoothstep(.025,.34,flight);
      const scatter=smoothstep(.15,1,flight);
      const density=smoothstep(1,.03,abs(edge)).mul(rough.mul(.42).add(.38).clamp(.005,.81))
        .mul(scatter.mul(-.71).add(1));
      const mist=smoothstep(.62,1,flight);
      const air=smoothstep(.003,.105,flight).mul(rough.mul(.19).add(.81));
      const col=mix(vec3(.083,.205,.194),vec3(.79,.873,.892),air);
      const day:any=varying(C.shadowFn({P:mat.positionNode,L:C.uSun}).mul(smoothstep(-.08,.19,dot(C.frame(sp.s).up,C.uSun))),'vFallLight');
      mat.colorNode=col.mul(day.mul(.77).add(.115)).mul(C.uSunE.mul(.2));
      mat.opacityNode=mix(float(.83),density,broken).mul(mist.mul(-.39).add(1));

      const mesh = new THREE.Mesh(geo, mat);
      // Maximum drift is hypot(26, .73*26*.72) plus parcel spread.
      bound(geo);
      geo.boundingSphere!.radius+=34;
      mesh.renderOrder = 3;
      group.add(mesh);
      group.add(impactSpray(spec,C));
    }

    scene.add(group);
    handles.push({ spec, group, uPose });
  }

  return {
    handles,
    selectView(eye:THREE.Vector3,fov:number){
      for(const select of pools)select(eye);
      // Use distance to the nearest possible root, not the island centre.
      const limit=335/Math.tan(fov*Math.PI/360);
      for(const bank of banks)bank.visible=bank.geometry.boundingSphere!.distanceToPoint(eye)<limit;
    },
    syncPoses() {
      for (const h of handles) {
        const p = h.spec.anchorPose;
        h.uPose.value.set(p.s, p.h + h.spec.dropOffset, p.z, p.yaw);
        for(const m of h.group.children){
          if(m instanceof THREE.Mesh&&m.frustumCulled&&m.name!=='Impact spray'){
            const c=m.geometry.userData.centre??new THREE.Vector3();
            m.geometry.boundingSphere.center.set(...stripToWorld(p.s+c.x,p.h+h.spec.dropOffset+c.y,p.z+c.z));
          }
        }
      }
    },
  };
}
