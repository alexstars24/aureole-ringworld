// Villagers: stylised but shaped figures (the land is realistic, people may be stylised) who
// walk the lanes of their village, pause, turn back, or stand about on the green. Two cuts of
// clothing (tunic and trousers; a long robe), children among them. Positions are stepped on
// the CPU (a few hundred people); hips, knees, shoulders and elbows move in the vertex shader.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, positionWorld, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, positionGeometry, normalGeometry, select, dot, hash, abs, max, step } from 'three/tsl';
import { ambient, lampLight } from './light.ts';
import { CIRC } from '../ring/const.ts';
import type { Village } from '../ring/villages.ts';
import { mulberry } from '../ring/noise.ts';

// colour slots: 0 garment, 1 trousers, 2 skin, 3 hair, 4 boots, 5 belt and trim, 6 eyes
// limbs: 0 body, 1-2 legs (left, right), 3-4 arms (left, right)
type G = { pos: number[]; nrm: number[]; slot: number[]; limb: number[]; idx: number[] };
const ICO2 = (() => { const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('normal').deleteAttribute('uv')); const p = g.attributes.position; return { pts: Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]), idx: Array.from(g.index!.array) }; })();

/** a lathe: rings at heights y with elliptical radii (rx, rz) around a centre (cx, cz) */
function tube(g: G, prof: [number, number, number, number?, number?][], slot: number, limb: number, n = 10, capTop = false, capBottom = false) {
  const base = g.pos.length / 3;
  prof.forEach(([y, rx, rz, cx = 0, cz = 0], i) => {
    const dy = (prof[Math.min(prof.length - 1, i + 1)][0] - prof[Math.max(0, i - 1)][0]) || 1;
    const dr = (prof[Math.min(prof.length - 1, i + 1)][1] - prof[Math.max(0, i - 1)][1]);
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const nx = c / rx, nz = s / rz, ny = -dr / dy / Math.max(rx, 1e-3), l = Math.hypot(nx, ny, nz);
      g.pos.push(cx + c * rx, y, cz + s * rz); g.nrm.push(nx / l, ny / l, nz / l); g.slot.push(slot); g.limb.push(limb);
    }
  });
  for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < n; k++) {
    const a = base + i * n + k, b = base + i * n + (k + 1) % n;
    g.idx.push(a, a + n, b, b, a + n, b + n);   // counter-clockwise seen from outside
  }
  const cap = (i: number, up: boolean) => {
    const [y, , , cx = 0, cz = 0] = prof[i], c = g.pos.length / 3;
    g.pos.push(cx, y, cz); g.nrm.push(0, up ? 1 : -1, 0); g.slot.push(slot); g.limb.push(limb);
    for (let k = 0; k < n; k++) { const a = base + i * n + k, b = base + i * n + (k + 1) % n; up ? g.idx.push(c, a, b) : g.idx.push(c, b, a); }
  };
  if (capTop) cap(prof.length - 1, true);
  if (capBottom) cap(0, false);
}
function blob(g: G, c: number[], r: number[], slot: number, limb: number, keep?: (x: number, y: number, z: number) => boolean) {
  const base = g.pos.length / 3;
  for (const [x, y, z] of ICO2.pts) {
    let px = c[0] + x * r[0], py = c[1] + y * r[1], pz = c[2] + z * r[2];
    if (keep && !keep(x, y, z)) { px = c[0] + x * r[0] * 0.8; py = c[1] + y * r[1] * 0.8; pz = c[2] + z * r[2] * 0.8; }   // tucked inside the head
    const l = Math.hypot(x / r[0], y / r[1], z / r[2]);
    g.pos.push(px, py, pz); g.nrm.push(x / r[0] / l, y / r[1] / l, z / r[2] / l); g.slot.push(slot); g.limb.push(limb);
  }
  for (const i of ICO2.idx) g.idx.push(base + i);
}

/** robe = 0: tunic to the hip over trousers; robe = 1: a long robe or dress to the ankles */
function figure(robe: number) {
  const g: G = { pos: [], nrm: [], slot: [], limb: [], idx: [] };
  for (const [lb, x] of [[1, -0.092], [2, 0.092]] as const) {
    // leg: ankle, calf, knee, thigh; boot with a toe
    tube(g, [[0.06, 0.05, 0.055, x], [0.2, 0.052, 0.056, x], [0.32, 0.058, 0.062, x], [0.47, 0.05, 0.054, x], [0.62, 0.068, 0.07, x], [0.88, 0.082, 0.085, x]], 1, lb, 8);
    tube(g, [[0.0, 0.058, 0.07, x, 0.015], [0.2, 0.058, 0.064, x], [0.24, 0.061, 0.066, x]], 4, lb, 8, false, true);
    blob(g, [x, 0.04, 0.065], [0.052, 0.04, 0.075], 4, lb);
  }
  // garment
  const hem: [number, number, number][] = robe ? [[0.1, 0.23, 0.2], [0.5, 0.2, 0.16], [0.86, 0.175, 0.13]] : [[0.74, 0.205, 0.155], [0.86, 0.18, 0.135]];
  tube(g, [...hem, [0.99, 0.152, 0.11], [1.1, 0.165, 0.115], [1.22, 0.178, 0.122], [1.34, 0.19, 0.12], [1.41, 0.17, 0.105], [1.455, 0.075, 0.065]], 0, 0, 12, false, true);
  tube(g, [[0.96, 0.158, 0.116], [1.02, 0.158, 0.116]], 5, 0, 12);                       // belt
  tube(g, [[1.43, 0.048, 0.046], [1.53, 0.044, 0.044]], 2, 0, 8);                        // neck
  for (const [lb, sx] of [[3, -1], [4, 1]] as const) {
    // sleeve from the shoulder to the wrist, slightly away from the body; then the hand
    tube(g, [[0.86, 0.04, 0.042, sx * 0.238], [1.0, 0.046, 0.047, sx * 0.232], [1.12, 0.05, 0.05, sx * 0.226], [1.3, 0.058, 0.058, sx * 0.218], [1.4, 0.06, 0.06, sx * 0.205]], 0, lb, 8, true);
    tube(g, [[0.85, 0.042, 0.043, sx * 0.238], [0.87, 0.043, 0.044, sx * 0.238]], 5, lb, 8);   // cuff
    blob(g, [sx * 0.238, 0.8, 0.005], [0.036, 0.05, 0.026], 2, lb);
  }
  // head, nose, ears, hair (short cap, or long down the back with the robe)
  blob(g, [0, 1.625, 0.008], [0.092, 0.112, 0.102], 2, 0);
  blob(g, [0, 1.605, 0.105], [0.016, 0.026, 0.02], 2, 0);
  for (const sx of [-1, 1]) blob(g, [sx * 0.093, 1.615, -0.005], [0.014, 0.026, 0.018], 2, 0);
  blob(g, [0, 1.652, -0.008], [0.101, 0.106, 0.112], 3, 0, (x, y, z) => y > 0.42 || (y > -0.1 && z < 0.4) || z < -0.5);
  // eyes and brows
  for (const sx of [-1, 1]) { blob(g, [sx * 0.034, 1.633, 0.098], [0.013, 0.009, 0.007], 6, 0); blob(g, [sx * 0.036, 1.66, 0.099], [0.022, 0.006, 0.008], 3, 0); }
  if (robe) tube(g, [[1.36, 0.075, 0.03, 0, -0.075], [1.5, 0.085, 0.04, 0, -0.075], [1.62, 0.09, 0.05, 0, -0.06]], 3, 0, 8);
  // The folded collar and sleeve trim belong to the same pattern as the
  // traveller. A face needs a lower lip and cheek line at speaking distance.
  tube(g, [[1.355,.194,.126],[1.396,.18,.121],[1.462,.086,.081]],5,0,12);
  tube(g, [[1.437,.095,.083],[1.464,.087,.078]],7,0,12);
  tube(g, [[robe?.122:.748,robe?.232:.207,robe?.201:.157],[robe?.15:.78,robe?.232:.202,robe?.201:.155]],5,0,12);
  blob(g,[0,1.582,.103],[.022,.004,.006],8,0);
  blob(g,[.112,.955,.107],[.062,.085,.036],4,0);
  blob(g,[.072,1.386,.113],[.029,.029,.011],7,0);
  const b = new THREE.InstancedBufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  b.setAttribute('slot', new THREE.Float32BufferAttribute(g.slot, 1));
  b.setAttribute('limb', new THREE.Float32BufferAttribute(g.limb, 1));
  b.setIndex(g.idx);
  return b;
}

interface Walker {
  v: Village; path: [number, number][]; cum: number[]; a: number; b: number; t: number; dir: number;
  speed: number; pause: number; idle: boolean; s: number; z: number; f: number; phase: number; home: number; seed: number;
  post: 'host'|'span'|'miller'|'road'; dodge:number; crossed:boolean; robe: number; slotIdx: number; scale: number;
}

type Ctx = { bend: any; frame: any; shadowFn: any; uSun: any; uSunE: any; layer: number };

function material(C: Ctx) {
  const m = new THREE.MeshLambertNodeMaterial();
  const pi = attribute('pi', 'vec4'), pj = attribute('pj', 'vec4');   // pi: s, z, h, heading | pj: phase, moving, seed, scale
  const p = positionGeometry, n = normalGeometry, limb = attribute('limb', 'float'), slot = attribute('slot', 'float');
  const isLeg = limb.greaterThan(0.5).and(limb.lessThan(2.5)), isArm = limb.greaterThan(2.5);
  const mv = pj.y;
  // gait: each leg swings from the hip and bends at the knee while it swings forward; arms
  // swing against the legs with a soft elbow
  const lp = pj.x.add(select(limb.equal(2).or(limb.equal(3)), float(Math.PI), float(0)));
  const hipA = sin(lp).mul(0.42).mul(mv);
  const kneeA = max(float(0), cos(lp).negate()).mul(0.85).mul(mv);
  const shA = sin(lp.add(Math.PI)).mul(0.32).mul(mv);
  const elA = float(-0.18).sub(max(float(0), sin(lp.add(Math.PI))).mul(0.3).mul(mv));
  const rot = (y: any, z: any, pivot: any, a: any) => { const c = cos(a), s = sin(a), dy = y.sub(pivot); return [dy.mul(c).sub(z.mul(s)).add(pivot), dy.mul(s).add(z.mul(c))]; };
  // legs: knee first (below 0.47 m), then the hip; arms: elbow, then shoulder
  const belowKnee = isLeg.and(p.y.lessThan(0.47));
  let [y1, z1] = rot(p.y, p.z, float(0.47), select(belowKnee, kneeA, float(0)));
  const forearm = isArm.and(p.y.lessThan(1.11));
  [y1, z1] = rot(y1, z1, float(1.11), select(forearm, elA, float(0)));
  [y1, z1] = rot(y1, z1, select(isLeg, float(0.88), float(1.4)), select(isLeg, hipA, select(isArm, shA, float(0))));
  // normals turn with them (one combined rotation is close enough)
  const nA = select(isLeg, hipA.add(select(belowKnee, kneeA, float(0))), select(isArm, shA.add(select(forearm, elA, float(0))), float(0)));
  const ny = n.y.mul(cos(nA)).sub(n.z.mul(sin(nA))), nz2 = n.y.mul(sin(nA)).add(n.z.mul(cos(nA)));
  const bob = abs(sin(pj.x)).mul(mv).mul(0.03);
  const X = p.x.mul(pj.w).mul(hash(pj.z.mul(47)).mul(.31).add(.87)), Y = y1.add(bob).mul(pj.w), Z = z1.mul(pj.w);
  const sf = sin(pi.w), cf = cos(pi.w);
  const sS = pi.x.add(X.mul(sf)).add(Z.mul(cf)), zS = pi.y.sub(X.mul(cf)).add(Z.mul(sf)), hS = pi.z.add(Y);
  m.positionNode = C.bend(sS, hS, zS);
  (m as any).receivedShadowPositionNode = varying(C.bend(sS, hS, zS), 'vWorldPp');
  const nS = vec3(n.x.mul(sf).add(nz2.mul(cf)), ny, n.x.mul(cf).negate().add(nz2.mul(sf)));
  const fr = C.frame(pi.x);
  const nW = normalize(fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, 1).mul(nS.z)));
  m.normalNode = transformNormalToView(nW);
  // plant-dyed cloth, skin and hair varied per person
  const h1 = hash(pj.z.mul(97.0)), h2 = hash(pj.z.mul(57.0).add(3.0)), h3 = hash(pj.z.mul(31.0).add(7.0)), h4 = hash(pj.z.mul(13.0).add(11.0)), h5 = hash(pj.z.mul(71.0).add(5.0));
  const dyes = [vec3(0.40, 0.10, 0.07), vec3(0.09, 0.13, 0.28), vec3(0.44, 0.32, 0.10), vec3(0.50, 0.46, 0.38), vec3(0.16, 0.23, 0.10), vec3(0.30, 0.19, 0.13), vec3(0.36, 0.30, 0.24), vec3(0.22, 0.10, 0.16)];
  let garment: any = dyes[0];
  for (let i = 1; i < dyes.length; i++) garment = select(h1.greaterThan(i / dyes.length), dyes[i], garment);
  const trousers = mix(vec3(0.15, 0.11, 0.08), vec3(0.27, 0.26, 0.24), h2);
  const skin = mix(vec3(0.64, 0.44, 0.32), vec3(0.22, 0.13, 0.08), h3);
  const hair = mix(mix(vec3(0.045, 0.03, 0.022), vec3(0.34, 0.21, 0.10), h4), vec3(0.52, 0.5, 0.47), step(0.86, h4));
  const trim = mix(vec3(0.12, 0.08, 0.05), garment.mul(0.55), step(0.5, h5));
  let col: any = garment;
  col = select(slot.equal(1), trousers, col); col = select(slot.equal(2), skin, col); col = select(slot.equal(3), hair, col);
  col = select(slot.equal(4), vec3(0.075, 0.055, 0.04), col); col = select(slot.equal(5), trim, col); col = select(slot.equal(6), vec3(0.03, 0.025, 0.02), col);
  col = select(slot.equal(7), vec3(.75,.49,.14),col);col = select(slot.equal(8), vec3(.22,.047,.035),col);
  // cloth a little darker toward the body's middle and low down, like folds and shade
  const fold = float(0.82).add(abs(p.x).mul(0.9).min(0.18)).mul(select(slot.lessThan(0.5), float(0.9).add(p.y.mul(0.08)), float(1)));
  col = col.mul(fold);
  m.colorNode = col;
  const day: any = varying(C.shadowFn({ P: C.bend(pi.x, pi.z.add(1.5), pi.y), L: C.uSun }), 'vDayPp');
  const up = dot(nW, fr.up).mul(0.5).add(0.5);
  m.emissiveNode = col.mul(ambient(day, up, C.uSunE).add(lampLight(positionWorld, day, float(0.5))));
  return m;
}

export function createResidents(scene: THREE.Scene, villages: Village[], groundAt: (s: number, z: number) => number, C: Ctx) {
  const r = mulberry(4242), people: Walker[] = [];
  const counts = [0, 0];
  for (const v of villages) {
    const n = Math.min(32, Math.round(v.houses.length * 0.44) + 7)+(v.index===4?22:0);
    const lanes = v.lanes.filter(p => p.length > 2);
    const robeShare = v.site.kind === 'marsh' || v.site.kind === 'lake' || v.site.kind === 'forest' ? 0.6 : 0.35;
    for (let k = 0; k < n; k++) {
      const post=v.index===4&&k>0&&k<=22?'span':v.index===1&&k>0&&k<=4?'miller':!k?'host':'road';
      const idle=post==='host'||(post==='road'&&(r()<.23||!lanes.length));
      let path: [number, number][] = [[v.site.s, v.site.z], [v.site.s + 1, v.site.z]];
      if (!idle && lanes.length) path = lanes[Math.floor(r() * lanes.length)];
      if(post==='span'){
        const side=k%2?1:-1,x=12796.7+(k%5)*1.41;
        path=[[x,side*53],[x,side*190]];
      }
      if(post==='miller')path=[[4499,-87],[4499,-55]];
      const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
      const total = cum[cum.length - 1], reach = Math.min(total, v.site.r * 0.95);
      const a = r() * reach * 0.6, b = a + (reach - a) * (0.4 + 0.6 * r());
      const ang = r() * Math.PI * 2, gr = 6 + 8 * r();
      const child = post!=='host' && r() < 0.12, robe = !child && r() < robeShare ? 1 : 0;
      people.push({ v, path, cum, post,dodge:0,crossed:false, a:post==='span'?0:a, b:post==='span'?total:b, t:post==='span'?r()*total: a + (b - a) * r(), dir: r() < 0.5 ? 1 : -1, speed: child ? 1.5 + 0.4 * r() : 1.0 + 0.45 * r(), pause: 0, idle,
        s: v.site.s + (!k?5:Math.cos(ang) * gr), z: v.site.z + (!k?-4:Math.sin(ang) * gr), f: ang + Math.PI + (r() - 0.5), phase: r() * 6, home: !k?1:r(), seed: r(),
        robe, slotIdx: counts[robe]++, scale: child ? 0.62 + 0.1 * r() : 0.93 + 0.13 * r() });
    }
  }
  // A named resident at each house, plus two independent routes on the
  // bridges. Their heights must come from the paving, not the river under it.
  const mat = material(C);
  const meshes = [0, 1].map(robe => {
    const geo = figure(robe), N = Math.max(1, counts[robe]);
    const pa = new Float32Array(N * 4), pb = new Float32Array(N * 4);
    const A1 = new THREE.InstancedBufferAttribute(pa, 4), A2 = new THREE.InstancedBufferAttribute(pb, 4);
    A1.setUsage(THREE.DynamicDrawUsage); A2.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('pi', A1); geo.setAttribute('pj', A2); geo.instanceCount = counts[robe];
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.layers.set(C.layer);
    scene.add(mesh);
    return { pa, pb, A1, A2, geo };
  });

  const at = (w: Walker, d: number): [number, number, number] => {
    let i = 1; while (i < w.cum.length - 1 && w.cum[i] < d) i++;
    const t = (d - w.cum[i - 1]) / Math.max(1e-6, w.cum[i] - w.cum[i - 1]);
    const [ax, az] = w.path[i - 1], [bx, bz] = w.path[i];
    return [ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(bz - az, bx - ax)];
  };
  return {
    visitor:null as null|{s:number;z:number;h:number},
    people,
    /** night: 0 by day, 1 at night (most people are indoors then) */
    update(dt: number, camS: number, night: number, camZ = 0,open=false) {
      dt = Math.min(dt, 0.1);
      // only people outdoors and within 450 m are drawn (packed to the front of the buffers);
      // those within 1.5 km keep walking
      const n = [0, 0];
      for (const w of people) {
        let ds = Math.abs(w.v.site.s - camS); ds = Math.min(ds, CIRC - ds);
        const out = w.home > night * 0.75;
        if (!out || ds > 1500) continue;
        let moving = 0;
        if(w.post==='miller'&&open&&!w.crossed){
          // Finish the approach, then continue to the east store on foot.
          w.path.push([4499,54],[4499,80]);w.cum.push(141,167);w.b=167;w.a=0;w.crossed=true;
        }
        const v=this.visitor,close=v?Math.hypot(v.s-w.s,v.z-w.z):Infinity;
        if (!w.idle) {
          if (w.pause > 0) w.pause -= dt;
          else {
            w.t += w.dir * w.speed * dt; moving = 1;
            if (w.t > w.b || w.t < w.a) { w.t = Math.max(w.a, Math.min(w.b, w.t)); w.dir *= -1; w.pause = 2 + 6 * Math.random(); }
            w.phase += dt * w.speed * Math.PI * 2 / (1.3 * w.scale);
          }
          const [s, z, a] = at(w, w.t);
          w.dodge+=((close<2.7?.84:0)-w.dodge)*(1-Math.exp(-dt*6));
          const side=(.6+w.dodge)*w.dir;   // keep to the right of the lane
          w.s = s + Math.sin(a) * side; w.z = z - Math.cos(a) * side;
          const target = a + (w.dir < 0 ? Math.PI : 0);
          const df = ((target - w.f) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
          w.f += df * Math.min(1, dt * 6);
        } else if (Math.random() < dt * 0.05) w.f += (Math.random() - 0.5) * 1.5;
        if(v&&close<4&&close>.05&&w.idle){
          const angle=Math.atan2(v.z-w.z,v.s-w.s)-w.f;
          w.f+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*5));
        }
        let dw = Math.abs(w.s - camS); dw = Math.min(dw, CIRC - dw);
        if (Math.hypot(dw, w.z - camZ) > 450) continue;
        const M = meshes[w.robe], pa = M.pa, pb = M.pb, o = n[w.robe]++ * 4;
        pa[o] = w.s; pa[o + 1] = w.z; pa[o + 2] = w.post==='span'?272.15:w.post==='miller'&&Math.abs(w.z)<53?22.1:groundAt(w.s,w.z); pa[o + 3] = w.f;
        pb[o] = w.phase; pb[o + 1] = moving; pb[o + 2] = w.seed; pb[o + 3] = w.scale;
      }
      meshes.forEach((M, k) => { M.A1.needsUpdate = true; M.A2.needsUpdate = true; M.geo.instanceCount = n[k]; });
    },
    count: people.length,
    /** debug: where villager i of a village stands, and which way it faces */
    peek(village: number, i: number) { const w = people.filter(q => q.v.index === village && q.idle)[i]; return w ? [w.s, w.z, w.f] : null; },
  };
}
