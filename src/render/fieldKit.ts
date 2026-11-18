// Indexed subsets reuse the body's skin and UV buffers: leather cuffs should not submit a
// whole animated body per shadow pass. Keep any triangle whose AABB touches a cut region;
// the material supplies the precise hem. Coordinates are bind-rig metres.
import * as THREE from 'three/webgpu';
export type Cut = [number, number, number, number]; // min/max x, min/max height
export function clothPattern(body: THREE.SkinnedMesh, cuts: Cut[]) {
  const src = body.geometry, index = src.index!, pos = src.getAttribute('position');
  const p = new THREE.Vector3(), x = new Float32Array(pos.count), y = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(body.bindMatrix); x[i] = p.x; y[i] = p.y; }
  const ids: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (cuts.some(([l, r, bot, top]) => Math.min(x[a], x[b], x[c]) <= r && Math.max(x[a], x[b], x[c]) >= l && Math.min(y[a], y[b], y[c]) <= top && Math.max(y[a], y[b], y[c]) >= bot)) ids.push(a, b, c);
  }
  const g = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(src.attributes)) g.setAttribute(name, a);
  g.setIndex(ids); return g;
}

// Compact kidney-shaped belt pouch. One coloured mesh, including the wrapped flap, binding,
// fastening tab and stud. Made in metres at the back of the hip, then attached to the pelvis.
export function makePouch() {
  const xyz: number[] = [], col: number[] = [], ids: number[] = [], N = 20;
  function ring(y: number, w: number, d: number, z: number, color: number, scallop = 0) {
    const start = xyz.length / 3, c = new THREE.Color(color);
    for (let i = 0; i < N; i++) {
      const t = 2 * Math.PI * i / N, cs = Math.cos(t), sn = Math.sin(t), round = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.65);
      xyz.push(w * round(cs), y + scallop * Math.abs(cs), z + d * round(sn)); col.push(c.r, c.g, c.b);
    } return start;
  }
  function join(a: number, b: number) { for (let i = 0; i < N; i++) { const j = (i + 1) % N; ids.push(a + i, b + i, b + j, a + i, b + j, a + j); } }
  const rings = [ring(-0.077, 0.068, 0.024, 0, 0x46352c), ring(-0.066, 0.085, 0.035, 0, 0x615040), ring(0.045, 0.09, 0.039, 0, 0x756448), ring(0.066, 0.083, 0.031, 0, 0x534537), ring(0.069, 0.001, 0.001, 0, 0x554733)];
  rings.slice(1).forEach((b, i) => join(rings[i], b));
  const flap = [ring(0.009, 0.087, 0.041, -0.002, 0x4b3626, 0.01), ring(0.015, 0.089, 0.043, -0.002, 0xb4905f, 0.01), ring(0.062, 0.087, 0.04, -0.001, 0x967347), ring(0.072, 0.079, 0.032, 0, 0x967347), ring(0.073, 0.001, 0.001, 0, 0x705639)]; flap.slice(1).forEach((b, i) => join(flap[i], b));
  const tab = ring(-0.024, 0.011, 0.004, -0.041, 0x634529); join(tab, ring(0.033, 0.011, 0.004, -0.043, 0x6f5235));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ids); g.computeVertexNormals(); return g;
}

// Folded linen at the neck: a biased seam and a low front drape, not a horizontal tube.
// One shell with an inner lip; the underside is open where it overlaps the fitted vest.
export function neckerchief(male: boolean) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], n = 40;
  const loops = [[0.132, 0.122, -0.049, 0.76], [0.125, 0.111, -0.033, 1.0], [0.113, 0.101, -0.023, 0.77], [0.110, 0.097, -0.013, 1.09], [0.093, 0.088, -0.002, 0.80], [0.086, 0.084, 0.005, 1.04], [0.072, 0.066, 0.003, 0.68]];
  const base = new THREE.Color(male ? 0xb8a68a : 0xaf7451);
  loops.forEach(([w, d, h, k], j) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a), front = Math.max(0, z), fold = 0.005 * Math.sin(a * 3 + 0.6 * j);
      pos.push(x * (w + fold), h - 0.047 * front ** 4 * (1 - j / 6) + 0.010 * x + fold, z * (d + fold));
      const tone = k * (0.95 + 0.05 * Math.cos(3 * a)); col.push(base.r * tone, base.g * tone, base.b * tone);
      if (j) { const t = (i + 1) % n, b = (j - 1) * n; idx.push(b + i, b + n + i, b + n + t, b + i, b + n + t, b + t); }
    }
  });
  // A small offset knot and two unequal folded ends. Keep the scarf on the shoulder
  // blade, clear of the arm swing. Front and reverse share the original material/draw.
  const hand = male ? 1 : -1;
  function tail(rows: number[][]) {
    const first = pos.length / 3;
    rows.forEach(([x,y,z,w],j) => {
      for(let k=0;k<3;k++) {
        pos.push(hand*(x+(k-1)*w),y+(k-1)*.005,z-(k===1?.010:0));
        const tint = (k===0?.71:k===1?1.06:.84)*(j===rows.length-2?.65:1);
        col.push(base.r*tint,base.g*tint,base.b*tint);
      }
      if(j)for(let k=0;k<2;k++) {const a=first+(j-1)*3+k;const face=[a,a+3,a+1,a+1,a+3,a+4];idx.push(...(hand>0?face.reverse():face));}
    });
  }
  tail([[.055,-.018,-.073,.020],[.079,-.046,-.105,.027],[.083,-.080,-.125,.026],[.108,-.118,-.143,.022],[.112,-.127,-.144,.021],[.119,-.137,-.143,.003]]);
  tail([[.054,-.019,-.076,.018],[.046,-.046,-.112,.026],[.040,-.080,-.136,.022],[.027,-.102,-.146,.018],[.024,-.109,-.147,.016],[.016,-.119,-.147,.002]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
