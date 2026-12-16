import { blown } from './wind.ts';
import { cinder, glade } from '../ring/habitats.ts';
import { rainShadow } from '../ring/rain-shadow.ts';
// The survey owns sites and growth form. These are the nearby branching skeletons.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, uniformArray, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, smoothstep, length, positionGeometry, normalGeometry, mx_noise_float, vec2, dot, texture, select, positionWorld, cameraPosition } from 'three/tsl';
import { visibleInstances } from './visible.ts';
import { ambient } from './light.ts';
import { CIRC, HW, R, DX, NX, NZ } from '../ring/const.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { regionAt } from '../ring/regions.ts';
import { fbm, hash, mulberry } from '../ring/noise.ts';

import type { Stratum } from '../ring/strata.ts';
import { surveyStands, treeForm, profile, forms, range2, trunk, ALDER, FIR } from '../ring/stands.ts';
import { crownProfile, distantCrowns, standTint } from './crowns.ts';
import type { Village } from '../ring/villages.ts';
import { forestSampler } from '../ring/forest.ts';

// ---------- geometry ----------
// Every tree is built 1 unit tall and scaled per instance. Each vertex carries a colour with
// its ambient occlusion baked in and a normal blended toward the crown's overall shape, so
// a crown of many clumps lights like one soft mass (the way foliage reads from afar).
type Geo = { pos: number[]; nrm: number[]; col: number[]; uvc: number[]; idx: number[]; fixed?: boolean };
const newGeo = (): Geo => ({ pos: [], nrm: [], col: [], uvc: [], idx: [] });
/** uvc: UV, foliage layer + 1 (0 = wood) and whether rooted below the moving crown. */
const pushV = (g: Geo, p: number[], n: number[], c: number[], uvc = [0, 0, 0]) => { g.pos.push(...p); g.nrm.push(...n); g.col.push(...c); g.uvc.push(...uvc,g.fixed?1:0); return g.pos.length / 3 - 1; };
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const BARK = [.155, .112, .081];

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

function bole(g:Geo,seed:number,top:number[],rad:number,neck:number){
  const r=mulberry(seed*7),rings=[-.08,.018,.066,.117,top[1]];
  const sides=9,base=g.pos.length/3;
  for(let j=0;j<rings.length;j++){
    const y=rings[j],t=y/top[1],a=seed*.7+.34*t;
    const thick=[1.37,1.128,.937,.814,neck/rad][j]*rad;
    const bend=Math.sin(t*3.14)*rad;
    const x=top[0]*t+bend*.41,z=top[2]*t-bend*.237;
    g.fixed=j<4;
    for(let i=0;i<sides;i++){
      const angle=a+6.283*i/sides;
      const width=thick*(.92+.147*r()+Math.cos(i*4.22)*(j<2?.14:.05));
      const ca=Math.cos(angle),sa=Math.sin(angle);
      const bark=BARK.map(c=>c*((j===0?.48:.77)+.32*r()));
      pushV(g,[x+width*ca,y,z+width*sa],norm([ca,j<3?.21:.054,sa]),bark);
      const k=base+j*sides+i,b=base+j*sides+(i+1)%sides;
      if(j)g.idx.push(k-sides,k,b-sides,k,b,b-sides);
    }
  }
  g.fixed=false;
}

// Roots taper into the soil rather than ending at a horizontal cut. Keep
// these below the low spray; they belong only to the walking-height cut.
function rootFlare(g:Geo,seed:number,rad:number,scale:number) {
  const r=mulberry(seed+805);
  g.fixed=true;
  for(let i=0;i<6;i++){
    const a=i*2.4+.37*r(),run=rad*(1.84+1.97*r()),x=run*Math.cos(a),z=run*Math.sin(a);
    const knee=[x*.54,.009+r()*.006,z*.54];
    limb(g,[0,(.034+r()*.036)*scale,0],knee,rad*.72,rad*.367,4);
    limb(g,knee,[x+z*.28,-.052,z-x*.22],rad*.367,rad*.137,4);
  }
  g.fixed=false;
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
 * layer 1 a spruce twig, layers 2 and 3 whole boughs for the far bank. Red holds the shade (multiplies the vertex colour), alpha the cut-out.
 */
export function foliageTextures() {
  const S = 256, layers = 4+forms.length, data = new Uint8Array(S * S * 4 * layers);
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
    } else if (L === 1) {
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
    } else if (L === 2) {
      // At valley scale the smallest visible detail is a whole spray, not
      // a leaf. Leave gaps at the edge, but overlap the hearts of sprays.
      for (let k = 0; k < 78; k++) {
        const a = 2.4*k, f = Math.sqrt(k/78), radius = f * (79+28*r());
        const x = 128 + Math.cos(a)*radius, y = 128 + Math.sin(a)*radius;
        const light = .51 + .28*r() + .19*f;
        for (let j = 0; j < 22; j++) {
          const d = 6.28*r(), reach = 19*r();
          leaf(x+reach*Math.cos(d), y+reach*Math.sin(d), d, 9+11*r(), 9+9*r(), light*(.66+.48*r()));
        }
      }
    } else if (L === 3) {
      // One whole whorl of a distant cedar, seen along the trunk. Branch
      // lengths and gaps are preserved in the silhouette from above too.
      for (let j = 0; j < 19; j++) {
        const a = 6.28*(j+.48*r())/19, reach = 76+47*r();
        for (let k = 0; k < 40; k++) {
          const t = k/40, x = 128+Math.cos(a)*reach*t, y = 128+Math.sin(a)*reach*t;
          const light = .39+.43*t+.22*r();
          leaf(x,y,a+(k%2?1:-1)*(.5+.69*r()),(12+24*r())*(1-.77*t),6+7*r(),light);
        }
      }
    } else crownProfile(cx,L-4,r);
    const px = cx.getImageData(0, 0, S, S).data, o = L * S * S * 4;
    for (let i = 0; i < S * S; i++) { data[o + i * 4] = Math.round(px[i * 4]*px[i * 4 + 3]/255); data[o + i * 4 + 3] = px[i * 4 + 3]; }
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
  b.setAttribute('uvc', new THREE.Float32BufferAttribute(g.uvc, 4));
  b.setIndex(g.idx);
  (b as any).cards = g.uvc.some((v, i) => i % 4 === 2 && v > 0);
  return b;
}

/**
 * Broadleaf: a trunk that forks into limbs, each limb forking again, with leaf clumps along
 * the outer half of every twig. Detail 1 is near, 2 is for the opposite bank, 0 is the far canopy.
 */
function broadleaf(seed: number, detail: number, alder=false) {
  const g = newGeo(), r = mulberry(seed);
  const lean = [(r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06];
  const forkY = 0.32 + 0.1 * r();
  const top = [lean[0], forkY, lean[2]];
  if(detail===1)bole(g,seed,top,.037,.026);
  else limb(g,[0,-.05,0],top,.037,.026,5);
  if(detail===1&&!alder)rootFlare(g,seed,.04,1);
  const crownC = [lean[0], 0.66, lean[2]], crownR = [0.36, 0.3, 0.36];
  const leaf = alder?[.072,.112,.043]:[0.055, 0.09, 0.032];
  // Exposed knees in the drowned wood split just above the wet line.
  // Root forks and drooping sprays live in the same close tree batch.
  g.fixed=true;
  if(alder)for(let j=0;j<8;j++){
    const a=j*2.4,l=.069+.069*r(),x=l*Math.cos(a),z=l*Math.sin(a);
    const knee=[x,.038+.054*r(),z];
    limb(g,[0,.115+.106*r(),0],knee,.022,.013,5);
    limb(g,knee,[x*1.24,-.062,z*1.11],.013,.007,5);
    if(j%2)limb(g,knee,[x*.81+z*.84,-.039,z-x*.57],.008,.005,4);
  }
  g.fixed=false;
  const tips: [number[], number][] = [];
  const nLimbs = detail ? 5 : 4;
  for (let i = 0; i < nLimbs; i++) {
    const az = (i / nLimbs + 0.15 * r()) * Math.PI * 2, el = 0.55 + 0.45 * r();
    const len = 0.22 + 0.1 * r();
    const d = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
    const m = [top[0] + d[0] * len, top[1] + d[1] * len, top[2] + d[2] * len];
    limb(g, top, m, .022, .013, detail?6:3);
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
  if (detail===2) {
    // Keep leaf silhouettes on the opposite bank without all the inner
    // twigs of the near model. Break up the crown with isolated sprays.
    clump(g,crownC,.26,leaf.map(x=>x*.66),crownC,crownR,r,.76,ICO0);
    for(const [p,weight] of tips)if(weight===1){
      clump(g,p,.142,leaf.map(x=>x*.76),crownC,crownR,r,.74,ICO0);
      for(let j=0;j<3;j++){
        const a=j*2.094+r()*.65;
        card(g,p,[.45*Math.cos(a),.06,.45*Math.sin(a)],[0,.46,0],leaf,0,crownN,crownAO);
      }
    }
    return build(g);
  }
  if (!detail) {
    // Group the outer twigs by limb. Two inclined sprays intersect each
    // other, so the canopy also holds up from directly above in flight.
    for (const [p, weight] of tips) if (weight === 1) {
      const size = .36+.13*r(), tint = .88+.37*r(), a = 6.28*r();
      for (const sign of [-1, 1]) {
        const u = a+sign*.81, slope = sign*.52;
        card(g,p, [size*Math.cos(u),0,size*Math.sin(u)],
          [-size*slope*Math.sin(u),size*.76,size*slope*Math.cos(u)],
          leaf.map(v => v*tint),2,crownN,crownAO);
      }
    }
    clump(g,crownC,.22,leaf.map(v => v*.69),crownC,crownR,r,.7,ICO0);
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
  for (const [p, w] of tips){
    spray(p, 0.26 * w);
    if(alder&&w===1){
      const t=Math.atan2(p[2],p[0]),length=.22+.2*r();
      for(const k of [-1,1]){
        const q=t+.58*k;
        const end=[p[0]+.071*Math.cos(q),p[1]-length*.38,p[2]+.071*Math.sin(q)];
        card(g,end,[.152*Math.sin(q),0,-.152*Math.cos(q)],
          [-.083*Math.cos(q),length,-.083*Math.sin(q)],leaf,0,crownN,crownAO);
      }
    }
  }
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
  if(detail===1)bole(g,seed,[0,.953,0],.024,.004);
  else limb(g,[0,-.05,0],[0,.95,0],.022,.004,5);
  if(detail===1){
    rootFlare(g,seed,.024,.73);
    // Ragged stubs and fork scars remain after the lower whorls die.
    for(let i=0;i<8;i++){
      const a=i*2.4+.26*r(),y=.134+r()*.4,l=.033+.047*r();
      limb(g,[0,y,0],[l*Math.cos(a),y+.049*r(),l*Math.sin(a)],.008,.0034,4);
    }
  }
  const whorls = detail===1 ? 15 : detail===2 ? 10 : 8, pts = detail===1 ? 6 : 4;
  const needle = [.043, .076, .032];
  for (let t = 0; t < whorls; t++) {
    const f = (t+.28*r()) / whorls;
    const y=.291+f*.686,rad=(.269*Math.pow(1-f,.8)+.029)*(.86+.22*r());
    const shade = .69+.41*f;                                 // lower whorls sit in shade
    if (!detail) {
      // One folded, textured fan replaces the hard polygon skirt. Its
      // normals turn with the branches, rather than facing the camera.
      const first = g.pos.length/3, angle = r()*6.28;
      const centre = pushV(g,[0,y+.114,0],[0,1,0],needle.map(v=>v*shade*.84),[.5,.5,4]);
      for (let i = 0; i < 7; i++) {
        const a = angle + i*2*Math.PI/7, x = Math.cos(a), z = Math.sin(a);
        const reach = rad*(1.09+.27*r());
        pushV(g,[reach*x,y-rad*(.27+.19*r()),reach*z], norm([x,.72,z]),
          needle.map(v=>v*shade*1.26),[.5+.5*x,.5+.5*z,4]);
        g.idx.push(first+1+i,centre,first+1+(i+1)%7);
      }
      continue;
    }
    // Feathered inner fans fill the gaps, with open edges seen from below.
    {
      const base = g.pos.length / 3, rot = r() * 6.28, rr = rad * 0.84, yy = y;
      const ctr = pushV(g, [0, yy + rr * .35, 0], [0, 1, 0], needle.map(v => v * shade * .83),[.5,.5,4]);
      for (let k = 0; k <= pts * 2; k++) {
        const tip = k % 2 === 0, a = rot + k / (pts * 2) * Math.PI * 2;
        const rk = tip ? rr * (0.85 + 0.3 * r()) : rr * (0.45 + 0.1 * r());
        const droop = tip ? rr * (0.32 + 0.29 * r()) : rr * 0.12;
        const n = norm([Math.cos(a) * 0.8, 0.75, Math.sin(a) * 0.8]);
        const c = needle.map(v => v * shade * (tip ? 1.15 : 0.75) * (0.85 + 0.3 * r()) * 0.6);
        pushV(g, [Math.cos(a) * rk, yy - droop, Math.sin(a) * rk], n, c,[.5+.5*Math.cos(a),.5+.5*Math.sin(a),4]);
      }
      for (let k = 0; k < pts * 2; k++) g.idx.push(base + 1 + k, ctr, base + 2 + k);
    }
    // branches: two crossed twig cards each, drooping from the trunk to the whorl's edge
    const nb = detail===2 ? 5 : 7, rot = r() * 6.28;
    for (let b = 0; b < nb; b++) {
      if(t<whorls*.8&&r()<.107)continue;
      const a=rot+(b+.5*r())/nb*Math.PI*2,len=rad*(.838+.47*r());
      const droop=len*(.126+.254*r()-.157*f);
      const d = norm([Math.cos(a) * len, -droop, Math.sin(a) * len]);
      const side = norm(cross([0, 1, 0], d)), upv = cross(d, side);
      const c0 = [Math.cos(a) * len * 0.5, y - droop * 0.5, Math.sin(a) * len * 0.5];
      const L=Math.hypot(len,droop),W=len*(.65+.24*r());
      if(detail===1&&t<6&&b%2===0){
        // Branch wood is visible looking up from the foot of a tree.
        limb(g,[0,y,0],[c0[0]*1.58,y-droop*.74,c0[2]*1.58],.0068,.0029,3);
      }
      const nrm = (P: number[]) => norm([P[0] * 3, 0.9, P[2] * 3]);
      const ao = (P: number[]) => shade * (0.6 + 0.6 * Math.min(1, Math.hypot(P[0], P[2]) / Math.max(0.05, rad)));
      for (const tilt of detail===2 ? [b%2?.71:-.71] : [-.45, .45]) {
        const ay = [side[0] * Math.cos(tilt) + upv[0] * Math.sin(tilt), side[1] * Math.cos(tilt) + upv[1] * Math.sin(tilt), side[2] * Math.cos(tilt) + upv[2] * Math.sin(tilt)];
        card(g, c0, d.map(v => v * L), ay.map(v => v * W), needle.map(v => v * (0.85 + 0.3 * r())), 1, nrm, ao);
      }
    }
  }
  // A broken leader of crossing sprays, not a bare cone on a pole.
  for(let i=0;i<(detail?6:3);i++){
    const a=i*2.4+r()*.63,f=i/(detail?6:3),size=.105-.048*f;
    const dx=Math.cos(a),dz=Math.sin(a);
    card(g,[dx*.011,.921+.059*f,dz*.011],
      [dx*size*.43,size,dz*size*.43],[-dz*size,.013,dx*size],
      needle.map(v=>v*1.3),1,()=>norm([dx,.94,dz]),()=>1.05);
  }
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
  shadowFn: any; uSun: any; uSunE: any; uTime: any; uCamS: any;
  /** render layers: detailed near models, cheap distance models (see shadows.ts) */
  layers: { near: number; far: number };
}

const MAXT=11500, RB=128, REFRESH=20;
export function createTrees(scene: THREE.Scene, world: WorldData, forest: Uint8Array, villages: Village[], detailAt: (s: number, z: number) => number, allow: (s: number, z: number, rnd: number) => boolean, C: TreeCtx, beds:Stratum[], ground:Uint8Array) {
  const fol = foliageTextures();
  const shape=uniformArray(forms.map(q=>new THREE.Vector4(q.y,q.f,q.b,0)),'vec4');
  const paint=uniformArray(forms.map(q=>new THREE.Vector3(...q.leaf)),'vec3');
  const kinds = [conifer(11, 1), conifer(37, 1), conifer(11, 0), broadleaf(23, 1), broadleaf(71, 1), broadleaf(23, 0), bush(5, 1), bush(43, 1, true), bush(5, 0), conifer(11,2), broadleaf(23,2), broadleaf(65,1,true)].map((geo, kind) => {
    const inst = new Float32Array(MAXT * 4), inst2 = new Float32Array(MAXT * 4);
    const a1 = new THREE.InstancedBufferAttribute(inst, 4), a2 = new THREE.InstancedBufferAttribute(inst2, 4);
    geo.setAttribute('ti', a1); geo.setAttribute('tj', a2); geo.instanceCount = 0;
    const cards = (geo as any).cards as boolean;
    // Lambert: leaves and bark are diffuse; a specular lobe turns sun-facing cards white at grazing angles
    const m = new THREE.MeshLambertNodeMaterial({ side: cards ? THREE.DoubleSide : THREE.FrontSide });
    const ti = attribute('ti', 'vec4'), tj = attribute('tj', 'vec4');   // ti: s, z, h, height | tj: heading, width, tint, growth form
    const p = positionGeometry, n = normalGeometry;
    const ca = cos(tj.x), sa = sin(tj.x);
    // sway: the crown moves, the base stays
    const flex = p.y.mul(p.y);
    const flutter=sin(C.uTime.mul(2.61).add(ti.y.mul(.73)).add(p.x.mul(7)).sub(p.z.mul(4)));
    const sway=blown(ti.x,ti.y,C.uTime).sub(.27).mul(kind>=6&&kind<=8?.084:.031)
      .add(flutter.mul(kind>=6&&kind<=8?.013:.003)).mul(flex);
    const shrub=kind>=6&&kind<=8, evergreen=kind<3||kind===9;
    const habit=(shape as any).element(tj.w.toInt());
    const a=shrub?float(0):habit.x.add(tj.z.sub(.5).mul(.124));
    // A crowded tree loses its low branches. A windward crown grows
    // sideways after it has cleared the trunk. Moving all the vertices
    // of a joint together keeps bark, bough and leaf connected.
    const y=p.y.clamp(0,1);
    const vc=attribute('vcol','vec3');
    const uvc=attribute('uvc','vec4');
    const isLeaf=uvc.z.greaterThan(.5).or(vc.y.greaterThan(vc.x));
    const grown=uvc.w.oneMinus().mul(evergreen?smoothstep(0,.05,y):smoothstep(0,.24,y));
    const ly=p.y.add(a.mul(grown).mul(y.oneMinus()));
    const bend=shrub?float(0):habit.z.mul(tj.z.mul(.46).add(.77));
    const spread=shrub?float(1):habit.y.mul(y).add(1);
    const skew=shrub?float(0):sin(tj.x.mul(7).add(p.y.mul(8))).mul(.17).mul(grown);
    const lx=p.x.mul(tj.y).mul(spread.add(skew)).add(ly.mul(bend));
    const lz=p.z.mul(tj.y).mul(spread.sub(skew));
    // Only small undergrowth changes scale. Use the player camera even in the shadow pass.
    let scale: any = ti.w;
    if (kind===8) {
      const ds = ti.x.sub(C.uCamS.x).abs(), dist = length(vec2(ds.min(float(CIRC).sub(ds)), ti.y.sub(C.uCamS.y)));
      const end=RB-REFRESH;
      scale = ti.w.mul(float(1).sub(smoothstep(end-38, end, dist)));
    }
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(sway).mul(scale), dZ = sa.mul(lx).add(ca.mul(lz)).add(sway.mul(.31)).mul(scale), dH = ly.mul(scale);
    m.positionNode = C.bend(ti.x.add(dS), ti.z.add(dH), ti.y.add(dZ));
    (m as any).receivedShadowPositionNode = varying(C.bend(ti.x.add(dS), ti.z.add(dH), ti.y.add(dZ)), 'vWorldTr' + kind);
    const fr = C.frame(ti.x);
    const ny: any=n.y.mul(spread.mul(tj.y)).sub(n.x.mul(bend));
    const nS = normalize(vec3(ca.mul(n.x).sub(sa.mul(n.z)),ny,sa.mul(n.x).add(ca.mul(n.z))));
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    m.normalNode = transformNormalToView(varying(nW, 'vNTr' + kind));
    const tint0 = mix(vec3(0.85, 1.0, 0.8), vec3(1.2, 1.1, 0.85), tj.z);
    // stands of a kind grow together: across a hundred metres or so the broadleaf crowns turn
    // fresh yellow-green, dark and bluish, or the copper of beeches; conifers stay darker
    // (per tree, but only from where it stands: the same in every vertex)
    const standT = (varying as any)(standTint(ti.x, ti.y, kind < 3 || kind===9 ? .4 : 1), 'vStand' + kind);
    const dye=shrub?vec3(1):(paint as any).element(tj.w.toInt());
    const tint=select(isLeaf,tint0.mul(standT).mul(dye),mix(vec3(.83,.77,.68),vec3(1.22,1.16,1.07),tj.z));
    const soil=shrub?float(0):smoothstep(.12,.016,y).mul(select(isLeaf,0,1));
    const moss=vec3(.44,.687,.217).mul(soil).mul(tj.z.mul(.52).add(.2));
    const col=varying(vc.mul(tint.add(moss)), 'vColTr'+kind);
    // leaf-scale shading noise so crowns are not smooth blobs up close
    const leafN = (varying as any)(mx_noise_float(vec2(ti.x, ti.y).add(vec2(p.x.add(p.y), p.z.add(p.y)).mul(ti.w).mul(2.6))).mul(0.4).add(0.95), 'vLeafN' + kind)
      .mul(kind===8?mx_noise_float(vec2(p.x.mul(31).add(ti.x),p.y.mul(37).add(p.z.mul(29)))).mul(.25).add(1):float(1));
    let shadeT: any = float(1);
    if (cards) {
      // cut-out foliage: sampled for every fragment (uniform control flow), used on cards only;
      // the threshold drops with distance because mipmaps thin the alpha
      const isCard=uvc.z.greaterThan(.5);
      const ft = texture(fol, uvc.xy).depth(uvc.z.sub(1).max(0).round().toInt());
      const dCam = length(positionWorld.sub(cameraPosition));
      (m as any).maskNode = isCard.not().or(ft.a.greaterThan(mix(float(0.5), float(0.18), smoothstep(30.0, 170.0, dCam))));
      // Read the trunk in silhouette as well as in direct light. Longitudinal
      // ridges use tree-local metres so they follow the trunk as it sways.
      // Sample in stem metres, with the same register up both sides
      // of a fork. Coarse plates separate into much finer bark fibres.
      const axis=p.x.add(p.z.mul(.73)).mul(ti.w);
      const height=p.y.mul(ti.w);
      const twist=axis.mul(9).add(sin(height.mul(1.9)).mul(.17));
      const bark=mx_noise_float(vec2(twist,height.mul(.77)));
      const split=mx_noise_float(vec2(twist.mul(3.69).add(bark),height.mul(3.33)));
      const relief=bark.mul(.81).add(split.mul(.58)).add(1.12).max(.43);
      // Restore average colour where transparent texels dilute a distant bough.
      const distant = kind === 2 || kind === 5;
      const needles=ft.r.div(ft.a.max(.29));
      const trunk = kind === 9 || kind === 10 || distant ? float(1) : mix(relief,float(1),smoothstep(7,27,dCam));
      shadeT = select(isCard, needles.mul(1.35), trunk);
    }
    m.colorNode = col.mul(leafN).mul(shadeT);
    const day: any = varying(C.shadowFn({ P: C.bend(ti.x, ti.z.add(3), ti.y), L: C.uSun }), 'vDayTr' + kind);   // per vertex: constant over a tree
    const up = dot(nW, fr.up).mul(0.5).add(0.5);
    const through=varying(up.mul(.75).add(.25),'leafUp'+kind);
    const glow=vec3(.068,.106,.021).mul(through).mul(day);
    m.emissiveNode=col.mul(mix(float(1),shadeT,.78)).mul(ambient(day,through,C.uSunE).add(glow));
    const eye=visibleInstances(scene,geo,m,kind===2 || kind===5 || kind===8 || kind===9 || kind===10 ? C.layers.far : C.layers.near,'ti','tj',undefined,!shrub);
    return { geo, inst, inst2, a1, a2, eye, n: 0 };
  });
  const CB=4, NEAR_B=43;
  const fAt=forestSampler(forest);
  const survey=surveyStands(world,villages,beds,fAt,detailAt,allow,ground);
  const crowns=distantCrowns(scene,fol,C,survey,shape,paint);
  const trunks:{s:number;z:number;h:number;top:number;r:number}[]=[];
  let lastS=NaN,lastZ=NaN,lastH=NaN;
  return {
    trunks,
    update(s:number,z:number,eye:THREE.Vector3) {
      // Snap the survey, not the eye. Returning to a spot from either
      // direction selects the same cut. Height matters in free flight.
      const camS=Math.round(s/REFRESH)*REFRESH%CIRC,camZ=Math.round(z/REFRESH)*REFRESH;
      const camH=Math.round((R-Math.hypot(eye.x,eye.y))/REFRESH)*REFRESH;
      if(camS===lastS&&camZ===lastZ&&camH===lastH)return;
      lastS=camS;lastZ=camZ;lastH=camH;trunks.length=0;
      for(const k of kinds)k.n=0;
      crowns.split(eye,511,(a,i)=>{
        const s=a[i],z=a[i+1],h=a[i+2],height=a[i+3],angle=a[i+4],width=a[i+5],tint=a[i+6],form=a[i+7];
        const d2=range2(s,z,h+height*.48,camS,camZ,camH);
        const kind=treeForm(form),species=kind===FIR?0:1;
        // Several irregular boundaries instead of a whole row changing
        // shape at once. Keep the tallest silhouettes detailed longer.
        const reach=206+height*3.87+tint*52;
        if(d2>reach*reach)return false;
        const variant=angle<3.14?0:1;
        const K=kinds[d2<(47+17*tint)**2?(kind===ALDER?11:species*3+variant):
          d2<(97+40*tint)**2?9+species:species*3+2];
        if(K.n>=MAXT)return false;
        const o=4*K.n++;
        K.inst[o]=s;K.inst[o+1]=z;K.inst[o+2]=h;K.inst[o+3]=height;
        K.inst2[o]=angle;K.inst2[o+1]=width;K.inst2[o+2]=tint;K.inst2[o+3]=profile(form);
        if(d2<86*86)trunks.push({s,z,h,...trunk(form,height,width)});
        return true;
      });
      for(const p of survey.shrubs){
        if(Math.abs(p.s-camS)>RB&&Math.abs(p.s-camS)<CIRC-RB)continue;
        const d=range2(p.s,p.z,p.h,camS,camZ,camH);
        if(d>RB*RB)continue;
        const K=kinds[d<NEAR_B*NEAR_B?6:8];if(K.n>=MAXT)continue;
        const o=4*K.n++;
        K.inst.set([p.s,p.z,p.h,p.height],o);K.inst2.set([p.heading,p.width,p.tint,0],o);
      }
      // bushes: forest edges, understory, stream banks, scattered thickets on open ground
      const NCB = CIRC / CB;
      const b0 = Math.floor((camS - RB) / CB), b1 = Math.floor((camS + RB) / CB);
      const q0 = Math.max(0, Math.floor((camZ - RB + HW) / CB)), q1 = Math.min(Math.floor(2 * HW / CB) - 1, Math.floor((camZ + RB + HW) / CB));
      for (let cy = q0; cy <= q1; cy++) for (let cx = b0; cx <= b1; cx++) {
        const wcx = ((cx % NCB) + NCB) % NCB;
        const h1 = hash(wcx, cy, 521), h2 = hash(wcx, cy, 522), h3 = hash(wcx, cy, 523);
        const s = (wcx + (h1 & 0xFFFF) / 65536) * CB, z = -HW + (cy + (h1 >>> 16) / 65536) * CB;
        if(Math.abs(z)>HW-4)continue;
        let dS = Math.abs(s - camS); dS = Math.min(dS, CIRC - dS);
        const d = Math.hypot(dS, z - camZ); if (d > RB) continue;
        const f = fAt(s, z);
        const edge = f > 0.02 && f < 0.65 ? 1 - Math.abs(f - 0.3) / 0.35 : 0;
        const thicket = Math.max(0, fbm(s, z, 480, 2, 531) * 2.2 - 0.25);
        let p = 0.012 + 0.3 * edge + 0.1 * f + 0.22 * thicket;
        if ((h2 & 0xFFFF) / 65536 > p||cinder(s,z)>.67||glade(s,z)>.66) continue;
        const h = sampleField(world.height, s, z), wl = sampleField(world.water, s, z);
        if (wl > h - 0.25 || h < 1.5 || Math.abs(camH-h)>RB) continue;
        const sl = Math.abs(sampleField(world.height, s + 4, z) - sampleField(world.height, s - 4, z)) / 8 + Math.abs(sampleField(world.height, s, z + 4) - sampleField(world.height, s, z - 4)) / 8;
        if (sl > 0.9) continue;
        const R = regionAt(s);
        if (h > 380 - R.cold * 150) continue;
        const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
        p *= (1-.97*rainShadow(s,z))*(1 - 0.65 * R.arid) * (flow > 6 && h - wl < 4 ? 2.2 : 1);
        if ((h2 & 0xFFFF) / 65536 > p) continue;
        if (!allow(s, z, (h3 >>> 20) / 4096)) continue;
        const scrub = (h3 & 0xFF) / 255 < 0.15 + 0.5 * Math.min(1, R.cold + R.arid);
        const K = kinds[d < NEAR_B ? (scrub ? 7 : 6) : 8]; if (K.n >= MAXT) continue;
        const r4 = ((h3 >>> 8) & 0xFFFF) / 65536, r5 = (h3 >>> 24) / 255;
        const height = (0.9 + 1.7 * r4 * r4) * (1 + 0.4 * f) * (scrub ? 0.8 : 1);
        const o = K.n * 4;
        K.inst[o] = s; K.inst[o + 1] = z; K.inst[o + 2] = h + detailAt(s, z) - 0.12 - sl * height * 0.3; K.inst[o + 3] = height;
        K.inst2[o] = r5 * 6.283; K.inst2[o + 1] = 1.0 + 0.5 * r5; K.inst2[o + 2] = Math.min(1, (h2 >>> 16) / 65536 * 0.7 + R.arid * 0.6);
        K.n++;
      }
      for (const k of kinds) {
        k.a1.needsUpdate = true; k.a2.needsUpdate = true;
        k.a1.clearUpdateRanges(); k.a1.addUpdateRange(0, k.n * 4); k.a2.clearUpdateRanges(); k.a2.addUpdateRange(0, k.n * 4);
        k.geo.instanceCount = k.n;k.eye.populate();
      }
    },
    trim(frustum:THREE.Frustum,column:THREE.Frustum,mid:THREE.Frustum,eye:THREE.Vector3,fov:number){
      crowns.trim(frustum,mid,eye,fov);
      for(const k of kinds)k.eye.trim(frustum,column);
    },
    count: () => kinds.reduce((a, k) => a + k.n, 0),
  };
}
