// Native animals of the Band (docs/WORLD.md, "Living things").
// Woolbacks: slow six-legged grazers in heavy coats, in herds on open meadows and farmland,
// stepped on the CPU, at lower frequency away from the camera.
// Driftwings: great gliders wide as a house with a long ribbon tail, circling on rising air
// over fields and reed colonies; moved entirely on the GPU.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, positionGeometry, normalGeometry, select, dot, abs, smoothstep, max, length, cameraPosition, mx_noise_float, step } from 'three/tsl';
import { ambient } from './light.ts';
import { CIRC, HW, DX, R } from '../ring/const.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { regionAt } from '../ring/regions.ts';
import { offset } from '../ring/country.ts';
import { createShoals } from './shoals.ts';
import { grazing } from '../ring/grazing.ts';
import { mulberry } from '../ring/noise.ts';


export interface FaunaCtx { bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any }; shadowFn: any; uSun: any; uSunE: any; uTime: any; uPx: any; layer: number }

type G = { coarse?: boolean; pos: number[]; nrm: number[]; part: number[]; idx: number[] };
const ico = (detail: number) => { const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv')); const p = g.attributes.position; return { pts: Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]), idx: Array.from(g.index!.array) }; };
const ICO2 = ico(2), ICO0 = ico(0);
/** ellipsoid, optionally lumpy (wool) */
function blob(g: G, c: number[], r: number[], part: number, lump = 0, seed = 0) {
  const base = g.pos.length / 3;
  const sphere = g.coarse ? ICO0 : ICO2;
  for (const [x, y, z] of sphere.pts) {
    const k = 1 + lump * (Math.sin(x * 7 + seed) * Math.sin(y * 6 + seed * 1.7) * Math.sin(z * 8 + seed * 0.3));
    const l = Math.hypot(x / r[0], y / r[1], z / r[2]);
    g.pos.push(c[0] + x * r[0] * k, c[1] + y * r[1] * k, c[2] + z * r[2] * k); g.nrm.push(x / r[0] / l, y / r[1] / l, z / r[2] / l); g.part.push(part);
  }
  for (const i of sphere.idx) g.idx.push(base + i);
}
/** vertical tapered tube from y0 to y1 */
function leg(g: G, x: number, z: number, y0: number, y1: number, r0: number, r1: number, part: number, n = 7) {
  const base = g.pos.length / 3;
  for (const [y, r] of [[y0, r0], [(y0 + y1) / 2, (r0 + r1) / 2 * 1.1], [y1, r1]]) for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2; g.pos.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); g.nrm.push(Math.cos(a), 0, Math.sin(a)); g.part.push(part);
  }
  for (let i = 0; i < 2; i++) for (let k = 0; k < n; k++) { const a = base + i * n + k, b = base + i * n + (k + 1) % n; g.idx.push(a, b, a + n, b, b + n, a + n); }
}
function build(g: G) {
  const b = new THREE.InstancedBufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  b.setAttribute('part', new THREE.Float32BufferAttribute(g.part, 1));
  b.setIndex(g.idx);
  return b;
}

// parts: 0 wool, 1 face and muzzle, 2-7 legs (pairs front to back, left then right), 8 horn
function woolbackGeometry(coarse = false) {
  const g: G = { coarse, pos: [], nrm: [], part: [], idx: [] };
  blob(g, [0, 1.08, 0], [0.68, 0.58, 1.18], 0, 0.06, 1.3);          // the coat
  blob(g, [0, 1.38, -0.2], [0.5, 0.3, 0.8], 0, 0.08, 4.1);           // a hump of wool over the back
  blob(g, [0, 1.05, 1.08], [0.36, 0.4, 0.34], 0, 0.07, 2.2);          // ruff round the neck
  // a ragged fringe of hanging wool along the belly and flanks, and over the rump
  if (!coarse) for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) {
    const z = -0.95 + k * 0.24, sw = Math.sqrt(Math.max(0, 1 - (z / 1.18) ** 2));
    blob(g, [sx * 0.52 * sw, 0.66 + 0.04 * Math.sin(k * 2.3), z], [0.17, 0.16, 0.15], 0, 0.15, k * 1.7 + sx);
  }
  if (!coarse) for (let k = 0; k < 4; k++) blob(g, [(k - 1.5) * 0.25, 0.95 + 0.1 * Math.sin(k * 1.9), -1.12], [0.17, 0.2, 0.14], 0, 0.15, k * 3.1);
  blob(g, [0, 0.92, 1.42], [0.2, 0.23, 0.32], 1);                    // head
  blob(g, [0, 0.82, 1.7], [0.14, 0.13, 0.12], 1);                    // muzzle
  for (const sx of [-1, 1]) { blob(g, [sx * 0.17, 1.1, 1.38], [0.1, 0.05, 0.05], 8); blob(g, [sx * 0.24, 1.14, 1.3], [0.04, 0.09, 0.04], 8); }
  let p = 2;
  for (const z of [0.72, 0.0, -0.72]) for (const sx of [-1, 1]) leg(g, sx * 0.36, z, 0.0, 0.72, 0.065, 0.09, p++);
  return build(g);
}

/** Driftwing, 1 unit = 1 m, forward +z, span along x: slender body, swept membrane wings
 *  (segmented so they can flex), and a long ribbon tail. parts: 0 body, 1 wing, 2 tail */
function driftwingGeometry(coarse:boolean) {
  const g:G={coarse,pos:[],nrm:[],part:[],idx:[]};
  blob(g,[0,0,.09],[.39,.32,1.51],0);
  blob(g,[0,.044,1.38],[.206,.184,.552],0);
  blob(g,[0,.13,1.86],[.225,.221,.31],0);
  blob(g,[0,.077,2.19],[.154,.093,.302],3);
  if(!coarse){
    g.coarse=true;
    blob(g,[0,-.14,.52],[.31,.21,.93],5);
    for(const k of [-1,1]){
      blob(g,[k*.184,.196,1.96],[.059,.052,.061],4);
      blob(g,[k*.214,.218,1.997],[.011,.012,.014],5);
      blob(g,[k*.093,.302,1.693],[.065,.058,.32],3);
      blob(g,[k*.31,.068,.472],[.243,.212,.618],0);
    }
  }
  function quad(a:number,b:number,c:number,d:number,k:number){
    if(k>0)g.idx.push(a,b,c,c,d,a);else g.idx.push(a,d,c,c,b,a);
  }
  // Each spar carries an arched cross-section. At the outer hand the
  // vanes separate. Fingers continue to flex with the wing above them.
  for(const k of [-1,1]){
    const spans=coarse?8:30,sections=coarse?2:6;
    for(let i=0;i<=spans;i++){
      const t=i/spans,x=.196+6.31*t,curve=Math.sin(t*Math.PI),sweep=1.003+.37*curve-1.84*t*t;
      const chord=2.31-.97*t-.85*t*t;
      for(let j=0;j<=sections;j++){
        const v=j/sections,a=g.pos.length/3;
        const camber=.17*Math.sin(v*Math.PI)*(1-.56*t);
        g.pos.push(k*x,.36*curve+camber+.24*t**5,sweep-chord*v+(i%2?v**6*.087:0));
        g.nrm.push(-k*.16*Math.cos(t*Math.PI),1,.27*Math.cos(v*Math.PI));g.part.push(1);
        if(i&&j)quad(a-sections-2,a-1,a,a-sections-1,k);
      }
    }
    if(!coarse)for(let j=0;j<9;j++){
      const t=.67+j*.039,x=.196+t*6.31,curve=Math.sin(t*Math.PI),y=.36*curve+.24*t**5;
      const z=1.003+.37*curve-1.84*t*t-(2.31-.97*t-.85*t*t)*.77;
      const base=g.pos.length/3;
      for(let i=0;i<=4;i++){
        const u=i/4;
        for(const side of [-1,1]){
          g.pos.push(k*(x+u*(.18+.052*j)+side*.161*(1-u**3)),y+.127*u*u-.052*u,z-u*(.73+.24*Math.sin(j*.48)));
          g.nrm.push(0,1,.14*u);g.part.push(1);
        }
        if(i){const a=base+2*i;quad(a-2,a-1,a+1,a,k);}
      }
    }
    const base=g.pos.length/3,N=coarse?10:28;
    for(let i=0;i<=N;i++){
      const t=i/N,w=.174-.124*t+.131*Math.sin(Math.PI*t**7);
      for(const side of [-1,1]){
        g.pos.push(k*(.116+t*t*.56+side*w),-.103*Math.sin(t*5),-1.24-8.19*t);
        g.nrm.push(0,1,0);g.part.push(2);
      }
      if(i){const a=base+2*i;quad(a-2,a-1,a+1,a,k);}
    }
  }
  return build(g);
}

const MAXW = 400;

export function createFauna(scene: THREE.Scene, world: WorldData, forest: (s: number, z: number) => number, groundAt: (s: number, z: number) => number, allow: (s: number, z: number) => boolean, C: FaunaCtx) {
  const shoals=createShoals(scene,world,C);
  // ---------------- woolbacks ----------------
  // Individual locks of wool are subpixel in a distant herd; keep the gait and whole-body silhouette.
  const tiers = [false,true].map(coarse => {
    const geo = woolbackGeometry(coarse), wi = new Float32Array(MAXW*4), wj = new Float32Array(MAXW*4);
    const a = new THREE.InstancedBufferAttribute(wi,4).setUsage(THREE.DynamicDrawUsage), b = new THREE.InstancedBufferAttribute(wj,4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('wi',a); geo.setAttribute('wj',b); geo.instanceCount=0;
    return {geo,wi,wj,attrs:[a,b],count:0};
  });
  {
    const m = new THREE.MeshLambertNodeMaterial();
    const a1 = attribute('wi', 'vec4'), a2 = attribute('wj', 'vec4');   // s, z, h, heading | walk phase, graze, coat, size
    const p = positionGeometry, n = normalGeometry, part = attribute('part', 'float');
    const isLeg = part.greaterThan(1.5).and(part.lessThan(7.5));
    // legs swing about the hip in a ripple from back to front; alternate sides
    const li = part.sub(2), pair = li.div(2).floor(), side = li.mod(2);
    const swing = sin(a2.x.add(pair.mul(2.1)).add(side.mul(3.1416))).mul(float(1).sub(a2.y).mul(0.4));
    const hip = float(0.72), dl = hip.sub(p.y).max(0);
    let lz: any = select(isLeg, p.z.add(sin(swing).mul(dl)), p.z);
    let ly: any = select(isLeg, hip.sub(cos(swing).mul(dl)), p.y);
    // grazing: the head and neck ruff go down and forward
    const isHead = part.equal(1).or(part.equal(8)).or(p.z.greaterThan(0.85).and(part.equal(0)));
    const hd = a2.y.mul(smoothstep(0.7, 1.5, p.z));
    ly = select(isHead, ly.sub(hd.mul(0.62)), ly); lz = select(isHead, lz.add(hd.mul(0.12)), lz);
    const sc = a2.w, ca = cos(a1.w), sa = sin(a1.w);
    const lx = p.x;
    // heading: angle from +s toward +z; local +z is forward
    const dS = ca.mul(lz).sub(sa.mul(lx)).mul(sc), dZ = sa.mul(lz).add(ca.mul(lx)).mul(sc), dH = ly.mul(sc);
    m.positionNode = C.bend(a1.x.add(dS), a1.z.add(dH), a1.y.add(dZ));
    (m as any).receivedShadowPositionNode = varying(C.bend(a1.x.add(dS), a1.z.add(dH), a1.y.add(dZ)), 'vWorldWb');
    const fr = C.frame(a1.x);
    const nS = vec3(ca.mul(n.z).sub(sa.mul(n.x)), n.y, sa.mul(n.z).add(ca.mul(n.x)));
    const nW = normalize(fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z)));
    m.normalNode = transformNormalToView(nW);
    // coats: cream, grey, russet, near-black; matted curls in the wool
    const coat = a2.z;
    let woolC: any = mix(mix(vec3(0.46, 0.41, 0.32), vec3(0.25, 0.235, 0.215), smoothstep(0.35, 0.5, coat)), mix(vec3(0.28, 0.16, 0.085), vec3(0.06, 0.055, 0.05), smoothstep(0.85, 0.95, coat)), smoothstep(0.6, 0.7, coat));
    // piebald coats: dark patches over cream
    const pie = smoothstep(0.05, 0.25, mx_noise_float(p.mul(1.7).add(vec3(coat.mul(40), 0, 0)))).mul(step(0.2, coat).mul(step(coat, 0.3)));
    woolC = mix(woolC, vec3(0.07, 0.06, 0.055), pie);
    // wool: curly locks (two scales of noise), dark in the creases, sun-bleached tips on top
    const lock = mx_noise_float(p.mul(9.0)).mul(0.6).add(mx_noise_float(p.mul(23.0)).mul(0.4));
    const curl = smoothstep(-0.55, 0.45, lock).mul(0.55).add(0.55);
    const under = smoothstep(0.55, 1.2, p.y).mul(0.45).add(0.55).mul(float(1).add(smoothstep(1.2, 1.6, p.y).mul(0.15)));
    const col = select(part.equal(0), woolC.mul(curl).mul(under), select(part.equal(8), vec3(0.3, 0.27, 0.2), select(isLeg, select(p.y.lessThan(0.1), vec3(0.03, 0.025, 0.02), vec3(0.09, 0.07, 0.055)), vec3(0.11, 0.085, 0.07))));
    m.colorNode = col;
    const colV = col;
    const day: any = varying(C.shadowFn({ P: C.bend(a1.x, a1.z.add(1.5), a1.y), L: C.uSun }), 'vDayWb');
    m.emissiveNode = colV.mul(ambient(day, dot(nW, fr.up).mul(0.5).add(0.5), C.uSunE));
    void abs; void max; void length; void cameraPosition;
    for (const tier of tiers) {
      const mesh = new THREE.Mesh(tier.geo,m); mesh.frustumCulled=false; mesh.castShadow=true; mesh.receiveShadow=true;
      mesh.layers.set(C.layer); scene.add(mesh);
    }
  }
  // herd grounds: stable patches across all eight regions, with locally validated members
  type Beast = { calm:number; s: number; z: number; hd: number; tx: number; tz: number; walk: number; phase: number; graze: number; t: number; coat: number; size: number };
  type Herd = { s: number; z: number; beasts: Beast[]; elapsed:number; random:()=>number };
  const { grounds, safe: okAt } = grazing(world, forest, allow);
  const H = world.height, active = new Map<number, Herd>();
  // Keep each herd, including coats, young and current destinations. Stagger
  // remote grazing to avoid a ring-wide burst on any single frame.
  const pastures:Herd[]=grounds.map(g=>({s:g.s,z:g.z,beasts:[],random:mulberry(g.seed+713),elapsed:-(g.seed%503)/1000}));
  let wN = 0;
  // ---------------- driftwings ----------------
  // Three white colonies in the reed reaches. Each lifts by its own local
  // dawn: seen upside down from the high lake, morning appears to move.
  const birds: number[][] = [];
  const rb = mulberry(77);
  for(const s of [21930,22230,22690])for(let k=0;k<8;k++){
    const x=s+(k-4)*5.2,z=-187-18*rb(),h=groundAt(x,z)+.93;
    birds.push([x,z,29+rb()*22,h,rb()*6.283,.61+.21*rb(),rb(),1]);
  }
  for (let k = 0; k < 70; k++) {
    for (let tries = 0; tries < 20; tries++) {
      const s = rb() * CIRC, z = (rb() * 2 - 1) * (HW - 300), R = regionAt(s);
      if (R.name === 'Cedar Vale' && rb() < 0.7) continue;
      const h = Math.max(sampleField(H, s, z), sampleField(world.water, s, z));
      birds.push([s, z, 60 + 160 * rb(), h + 45 + 170 * rb(), rb() * 6.283, (0.6 + 0.5 * rb()) * (rb() < 0.5 ? -1 : 1), rb()]);
      break;
    }
  }
  {
    // The old paths used only the height of the circle centre: a bank
    // could rise right through a wing on the far turn.
    for(const b of birds)if(!b[7]){
      for(let i=0;i<72;i++){
        const a=i*Math.PI/36,s=b[0]+Math.cos(a)*b[2],z=b[1]+Math.sin(a)*b[2];
        b[3]=Math.max(b[3],groundAt(s,z)+67,sampleField(world.water,s,z)+50);
      }
    }
  }
  const wings=[false,true].map(coarse=>{
    const geo = driftwingGeometry(coarse);
    const nB = birds.length, bi = new Float32Array(nB * 4), bj = new Float32Array(nB * 4);

    geo.setAttribute('di', new THREE.InstancedBufferAttribute(bi, 4)); geo.setAttribute('dj', new THREE.InstancedBufferAttribute(bj, 4));
    geo.instanceCount = 0;
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const di = attribute('di', 'vec4'), dj = attribute('dj', 'vec4');   // centre s, z, radius, altitude | phase, turn rate, rnd
    const p = positionGeometry, n = normalGeometry, part = attribute('part', 'float');
    const t = C.uTime;
    // angular speed for an airspeed of about 9 m/s; turn rate sign sets the direction
    const om = dj.y.mul(9).div(di.z);
    const ang = dj.x.add(t.mul(om));
    const el=dot(C.uSun,C.frame(di.x).up).sub(dj.z.mul(.05));
    const spread=mix(float(1),smoothstep(.008,.112,el),dj.w);
    const alt=di.w.add(mix(float(0),spread.mul(54),dj.w)).add(sin(t.mul(.05).add(dj.z.mul(20))).mul(25).mul(spread));
    const cs=di.x.add(cos(ang).mul(di.z).mul(spread)),cz=di.y.add(sin(ang).mul(di.z).mul(spread));
    // flying tangent to the circle, banked into the turn
    const fwdS = sin(ang).negate().mul(dj.y.sign()), fwdZ = cos(ang).mul(dj.y.sign());
    const bank = dj.y.sign().mul(.35).mul(spread);
    // wing flex (a slow glide flap now and then), tail ripple
    const ax = abs(p.x);
    const flap = sin(t.mul(1.6).add(dj.z.mul(9))).mul(smoothstep(0.6, 1.0, sin(t.mul(0.21).add(dj.z.mul(31))))).mul(0.18).add(0.06);
    let ly: any = select(part.equal(1), p.y.add(ax.mul(ax).mul(flap).mul(0.12)), p.y);
    let lx: any = p.x;
    const tz = p.z.negate().sub(1.4).max(0);
    ly = select(part.equal(2), ly.add(sin(tz.mul(0.7).sub(t.mul(2.6)).add(dj.z.mul(5))).mul(tz.mul(0.08))), ly);
    lx = select(part.equal(2), lx.add(sin(tz.mul(0.45).sub(t.mul(1.9))).mul(tz.mul(0.06))), lx);
    // bank: roll about the forward axis
    const cb = cos(bank), sb = sin(bank);
    const SC = mix(float(1.6),float(.175).add(spread.mul(.222)),dj.w);   // a 20 m span: wide as a house
    const rx = lx.mul(cb).sub(ly.mul(sb)).mul(SC), ry = lx.mul(sb).add(ly.mul(cb)).mul(SC), rz = p.z.mul(SC);
    // local x right = forward x up (in strip coords: forward (fs, fz), right (-fz, fs))
    const dS = fwdS.mul(rz).sub(fwdZ.mul(rx)), dZ = fwdZ.mul(rz).add(fwdS.mul(rx));
    m.positionNode = C.bend(cs.add(dS), alt.add(ry), cz.add(dZ));
    const fr = C.frame(cs);
    const nS = vec3(fwdS.mul(n.z).sub(fwdZ.mul(n.x.mul(cb).sub(n.y.mul(sb)))), n.x.mul(sb).add(n.y.mul(cb)), fwdZ.mul(n.z).add(fwdS.mul(n.x.mul(cb).sub(n.y.mul(sb)))));
    const nW = normalize(fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z)));
    m.normalNode = transformNormalToView(nW);
    // ivory membranes with dark leading edges and fine ribs; a dusky body; the ribbon banded
    const ribs = sin(p.x.mul(5.5)).mul(0.5).add(0.5).pow(6);
    const u=ax.sub(.196).div(6.31);
    const edge = smoothstep(0,.38,p.z.sub(float(1.003).add(sin(u.mul(Math.PI)).mul(.37)).sub(u.mul(u).mul(1.84))).abs()).oneMinus();
    const wingC = mix(vec3(0.5, 0.44, 0.32), vec3(0.08, 0.06, 0.05), max(edge, ribs.mul(0.5)));
    const tailC = mix(vec3(0.42, 0.2, 0.08), vec3(0.5, 0.44, 0.32), sin(tz.mul(2.2)).mul(0.5).add(0.5));
    const feathers=mix(wingC,vec3(.074,.097,.089),smoothstep(4.2,6.62,ax));
    const accents=select(part.equal(3),vec3(.54,.212,.045),select(part.equal(4),vec3(.006,.009,.007),vec3(.81,.744,.582)));
    const col=select(part.equal(0),vec3(.067,.102,.096),select(part.equal(1),feathers,select(part.equal(2),tailC,accents)));
    m.colorNode = col;
    const day: any = varying(C.shadowFn({ P: C.bend(cs, alt, cz), L: C.uSun }), 'vDayDw');
    // the sun through the membrane when seen from below
    m.emissiveNode = col.mul(ambient(day, float(0.75), C.uSunE)).add(select(part.equal(1), vec3(0.5, 0.38, 0.2).mul(C.uSunE).mul(day).mul(0.03), vec3(0)));
    const mesh = new THREE.Mesh(geo, m);
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
    scene.add(mesh);
    return {geo,bi,bj};
  });

  return {
    shoals,birds,
    grounds,
    /** where driftwing i is at time t (the same path as the shader): [s, z, h] */
    birdAt(i: number, t: number) {
      const b = birds[i], om = b[5] * 9 / b[2], ang = b[4] + t * om;
      const L=C.uSun.value,el=L.y*Math.cos(b[0]/R)-L.x*Math.sin(b[0]/R)-b[6]*.05;
      const x=b[7]?THREE.MathUtils.smoothstep(el,.008,.112):1;
      return [b[0]+Math.cos(ang)*b[2]*x,b[1]+Math.sin(ang)*b[2]*x,b[3]+(b[7]?54*x:0)+Math.sin(t*.05+b[6]*20)*25*x,
        ang+Math.sign(b[5])*Math.PI/2,b[7]?.175+x*.222:1.6,Math.sign(b[5])*.35*x];
    },
    herds: active, pastures,
    visitor:null as null|{s:number;z:number;h:number;speed?:number},
    graze(frame:number,camS:number,camZ:number,sun:number[],time:number){
      for(const [k,hd] of pastures.entries()){
        const gd=grounds[k],distance=Math.hypot(offset(hd.s-camS),hd.z-camZ);
        const near=distance<(active.has(k)?560:500);
        if(near)active.set(k,hd);else active.delete(k);
        hd.elapsed+=frame;
        if(!near&&hd.elapsed<.5)continue;
        const dt=Math.max(0,hd.elapsed);hd.elapsed=0;
        if(!hd.beasts.length){
          const r = mulberry(gd.seed), beasts: Beast[] = [];
          for (let i = 0; beasts.length < gd.n && i < gd.n * 5; i++) {
            const a = r() * 6.283, rr = 3 + 12 * Math.sqrt(r()), s = gd.s + Math.cos(a) * rr, z = gd.z + Math.sin(a) * rr;
            if (!okAt(s, z)) continue;
            const young = r() < 0.2;
            beasts.push({ calm:0,s, z, hd: r() * 6.283, tx: s, tz: z, walk: 0, phase: r() * 6, graze: r(), t: beasts.length%3===2?r()*3:0, coat: r() < 0.08 ? 0.97 : r() * 0.8, size: young ? 0.6 : 0.9 + 0.25 * r() });
          }
          hd.beasts=beasts;
        }
        // Adults range out across the lighted pasture. At dusk the herd
        // closes around its home ground. Young stay near an adult, even
        // when the whole group has scattered in response to a visitor.
        const theta=gd.s/R,rand=hd.random;
        const night=sun[1]*Math.cos(theta)-sun[0]*Math.sin(theta)<.04;
        const lead=hd.beasts.find(b=>b.size>.8);
        const sweep=gd.seed%43+time*.024,range=night?0:9;
        for(const b of hd.beasts){
          b.t -= dt;
          const visitor=near?this.visitor:null;
          b.calm=Math.max(0,b.calm-dt);
          const flush=b.calm===0&&visitor&&Math.abs(visitor.z-b.z)<8&&Math.abs(visitor.h-groundAt(b.s,b.z))<4&&
            Math.hypot(offset(b.s-visitor.s),b.z-visitor.z)<((visitor.speed??4)>2.8?7:1.04*b.size);
          if(b.calm>0){
            b.t=.72;b.walk=0;
            b.hd+=Math.sin(time*2.18)*.088*dt;
          }
          // Regroup between short bouts of grazing. A nearby walker makes them
          // raise their heads, turn away, then bound towards a clear patch.
          if(flush&&b.walk!==2){b.walk=0;b.t=0;}
          if(b.t<=0){
            const rest=b.walk>0&&!flush;
            b.walk=0;b.t=rest?(night?7:1.4)+rand()*(night?13:3.4):.65;
            const adult=b.size<.75?lead:undefined;
            const cs=adult?.s??hd.s+range*Math.cos(sweep);
            const cz=adult?.z??hd.z+range*Math.sin(sweep);
            if(!rest)for(let j=0;j<8;j++){
              const angle=flush?Math.atan2(b.z-visitor.z,offset(b.s-visitor.s))+(j%2?1:-1)*j*.26:rand()*6.283;
              const radius=flush?8:2.5+rand()*(adult?2.7:night?5:9);
              const x=(flush?b.s:cs)+Math.cos(angle)*radius,z=(flush?b.z:cz)+Math.sin(angle)*radius;
              if(hd.beasts.some(other=>other!==b&&Math.hypot(other.tx-x,other.tz-z)<2.1))continue;
              if(Math.hypot(x-b.s,z-b.z)<2||!okAt(x,z)||!okAt((x+b.s)*.5,(z+b.z)*.5))continue;
              b.tx=x;b.tz=z;b.walk=flush?2:1;b.t=flush?3.6:5+7*rand();break;
            }
          }
          let ds = b.tx - b.s; if (ds > CIRC / 2) ds -= CIRC; if (ds < -CIRC / 2) ds += CIRC;
          const dz = b.tz - b.z, dist = Math.hypot(ds, dz);
          if (b.walk && dist > 0.4) {
            const want = Math.atan2(dz, ds);
            let turn = want - b.hd; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
            b.hd += Math.max(-1, Math.min(1, turn)) * Math.min(1,dt*(b.walk===2?4.7:2.1));
            const v = (b.walk===2?3.25:.92) * b.size * Math.max(0, Math.cos(turn));
            const ns = b.s + Math.cos(b.hd) * v * dt, nz = b.z + Math.sin(b.hd) * v * dt;
            const free=!visitor||Math.abs(visitor.h-groundAt(ns,nz))>3||
              Math.hypot(offset(visitor.s-ns),visitor.z-nz)>1.53*b.size||
              Math.hypot(offset(visitor.s-ns),visitor.z-nz)>Math.hypot(offset(visitor.s-b.s),visitor.z-b.z);
            // A distant herd takes longer ticks. Check the path, not just
            // the far end of a bound, so a fence cannot disappear with LOD.
            const steps=Math.max(1,Math.ceil(v*dt/.48));
            let clear=free;
            for(let i=1;clear&&i<=steps;i++)
              clear=okAt(b.s+(ns-b.s)*i/steps,b.z+(nz-b.z)*i/steps);
            if(clear){b.s=ns;b.z=nz;}else{b.walk=0;b.t=.45;}
            b.phase += v * dt * 5.5 / b.size;
          } else if(b.walk){b.walk=0;b.t=night?9+11*rand():1.5+2*rand();}
          b.graze += ((b.walk||flush ? 0 : b.calm>0?.19+.18*Math.sin(time*2.9): .76+.24*Math.sin(time*2.1+b.phase)) - b.graze) * Math.min(1, dt * 1.5);
        }
      }
    },
    update(camS: number, camZ: number) {
      shoals.update(camS,camZ,C.uTime.value,this.visitor);
      for(const w of wings)w.geo.instanceCount=0;
      for(const [i,b] of birds.entries()){
        const [x,z]=this.birdAt(i,C.uTime.value);
        const w=wings[+(Math.hypot(offset(x-camS),z-camZ)>189)];
        const o=w.geo.instanceCount++*4;
        w.bi.set([b[0],b[1],b[2],b[3]],o);w.bj.set([b[4],b[5],b[6],b[7]||0],o);
      }
      for(const w of wings)for(const name of ['di','dj'])w.geo.attributes[name].needsUpdate=true;
      wN=0;for(const tier of tiers)tier.count=0;
      for(const hd of active.values()){
        for(const b of hd.beasts){
          if (wN >= MAXW) continue;
          const dx = Math.abs(b.s-camS), dzCam = b.z-camZ;
          const tier = tiers[+(Math.min(dx,CIRC-dx)**2+dzCam**2 > 100**2)], {wi,wj}=tier, o=tier.count++*4;
          wi[o] = ((b.s % CIRC) + CIRC) % CIRC; wi[o + 1] = b.z; wi[o + 2] = groundAt(b.s, b.z) - 0.05; wi[o + 3] = b.hd;
          wj[o] = b.phase; wj[o + 1] = b.graze; wj[o + 2] = b.coat; wj[o + 3] = b.size;
          wN++;
        }
      }
      for (const tier of tiers) {
        tier.geo.instanceCount=tier.count;
        if (tier.count) for (const a of tier.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0,tier.count*4); a.needsUpdate=true; }
      }
    },
    count: () => wN,
  };
}
void DX;
