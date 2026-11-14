// Village buildings: small houses built per culture (src/ring/villages.ts), a well on the
// green and oil lanterns, merged into one static mesh bent onto the ring on the CPU. Walls,
// roofs and windows are patterned in the shader; windows and lanterns light up at night, so
// from the far side a village reads as a faint cluster of warm points.
import * as THREE from 'three/webgpu';
import { attribute, vec3, float, varying, normalize, mix, smoothstep, fract, floor, abs, sin, max, min, length, positionWorld, cameraPosition, dot, select, hash, round, clamp, step } from 'three/tsl';
import { R } from '../ring/const.ts';
import { localToStrip, type Village, type House } from '../ring/villages.ts';

// vertex kinds (meta.z = kind + 8 * pattern)
const WALL = 0, FRONT = 1, ROOF = 2, WOOD = 3, GLOW = 4, STONE = 5;

class Builder {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; meta: number[] = []; meta2: number[] = []; idx: number[] = [];
  private s0 = 0; private z0 = 0; private f = 0;
  at(s: number, z: number, f: number) { this.s0 = s; this.z0 = z; this.f = f; }
  /** one vertex in the current local frame: X right, Y absolute height, Z forward */
  v(X: number, Y: number, Z: number, n: number[], c: number[], u: number, vv: number, code: number, len = 0, seed = 0) {
    const [s, z] = localToStrip(this.s0, this.z0, this.f, X, Z);
    const th = s / R, r = R - Y, ct = Math.cos(th), st = Math.sin(th);
    this.pos.push(r * st, -r * ct, z);
    const sf = Math.sin(this.f), cf = Math.cos(this.f);
    const ns = n[0] * sf + n[2] * cf, nz = -n[0] * cf + n[2] * sf, nh = n[1];
    this.nrm.push(ct * ns - st * nh, st * ns + ct * nh, nz);
    this.col.push(c[0], c[1], c[2]); this.meta.push(u, vv, code); this.meta2.push(len, seed);
    return this.pos.length / 3 - 1;
  }
  /** quad a-b-c-d (local points), flat normal, uv per corner */
  quad(p: number[][], uv: number[][], n: number[], c: number[], code: number, len = 0, seed = 0) {
    const i = p.map((q, k) => this.v(q[0], q[1], q[2], n, c, uv[k][0], uv[k][1], code, len, seed));
    this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  }
  tri(p: number[][], uv: number[][], n: number[], c: number[], code: number, len = 0, seed = 0) {
    const i = p.map((q, k) => this.v(q[0], q[1], q[2], n, c, uv[k][0], uv[k][1], code, len, seed));
    this.idx.push(i[0], i[1], i[2]);
  }
  /** axis-aligned box in the local frame (no bottom) */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number[], code: number) {
    const W = x1 - x0, D = z1 - z0, H = y1 - y0;
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, 1], c, code);
    this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, -1], c, code);
    this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[0, 0], [D, 0], [D, H], [0, H]], [1, 0, 0], c, code);
    this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[0, 0], [D, 0], [D, H], [0, H]], [-1, 0, 0], c, code);
    this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[0, 0], [W, 0], [W, D], [0, D]], [0, 1, 0], c, code);
  }
  cyl(x: number, z: number, r: number, y0: number, y1: number, n: number, c: number[], code: number, len = 0, seed = 0) {
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      this.quad([[p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]]], [[a0 * r, 0], [a1 * r, 0], [a1 * r, y1 - y0], [a0 * r, y1 - y0]], [Math.cos(am), 0, Math.sin(am)], c, code, len, seed);
    }
  }
}

function house(B: Builder, h: House, v: Village, rnd: () => number) {
  const st = v.style, f = h.heading;
  B.at(h.s, h.z, f);
  const tint = 0.88 + 0.24 * rnd(), wallC = st.wall.map(x => x * tint), roofC = st.roof.map(x => x * (0.85 + 0.3 * rnd()));
  const wood = [0.20, 0.14, 0.09], stone = [0.32, 0.31, 0.29];
  const wallCode = (k: number) => k + 8 * st.wallPat, roofCode = ROOF + 8 * st.roofPat;
  const fl = h.floor, base = h.stilts > 0 ? fl : h.ground - 0.5, wh = h.loft ? 3.9 : 2.35, top = fl + wh;   // cottages: low walls, big roofs
  // stilts and the deck they carry
  if (h.stilts > 0) {
    const px = h.round ? h.w / 2 * 0.7 : h.w / 2 - 0.3, pz = h.round ? h.w / 2 * 0.7 : h.d / 2 - 0.3;
    for (const [x, z] of [[-px, -pz], [px, -pz], [px, pz], [-px, pz], [0, -pz], [0, pz]]) B.box(x - 0.13, x + 0.13, h.ground - 1.5, fl, z - 0.13, z + 0.13, wood, WOOD);
    const e = 0.9;
    if (!h.round) B.box(-h.w / 2 - e, h.w / 2 + e, fl - 0.25, fl, -h.d / 2 - 0.2, h.d / 2 + e + 0.6, wood, WOOD);
  }
  if (h.round) {
    const rr = h.w / 2, seed = rnd();
    B.cyl(0, 0, rr, base, top, 14, wallC, wallCode(WALL), Math.PI * 2 * rr, seed);
    // door: a dark plank leaf on the front
    B.quad([[-0.45, fl, rr + 0.03], [0.45, fl, rr + 0.03], [0.45, fl + 1.9, rr + 0.03], [-0.45, fl + 1.9, rr + 0.03]], [[0, 0], [0.9, 0], [0.9, 1.9], [0, 1.9]], [0, 0, 1], wood, WOOD);
    // cone roof of reed or thatch
    const ro = rr + 0.6, apex = top + ro * Math.tan(st.pitch), n = 14;
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, am = (a0 + a1) / 2, sl = Math.hypot(ro, apex - top);
      const nn = [Math.cos(am) * Math.sin(st.pitch), Math.cos(st.pitch), Math.sin(am) * Math.sin(st.pitch)];
      B.tri([[Math.cos(a0) * ro, top - 0.25, Math.sin(a0) * ro], [Math.cos(a1) * ro, top - 0.25, Math.sin(a1) * ro], [0, apex, 0]], [[a0 * ro, 0], [a1 * ro, 0], [am * ro, sl]], nn, roofC, roofCode);
    }
    return;
  }
  const w = h.w, d = h.d, seedF = rnd(), seedB = rnd(), seedL = rnd(), seedR = rnd();
  // walls: u along the wall from its left end, v up from the floor
  const wall = (x0: number, z0: number, x1: number, z1: number, n: number[], code: number, seed: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    B.quad([[x0, base, z0], [x1, base, z1], [x1, top, z1], [x0, top, z0]], [[0, base - fl], [L, base - fl], [L, wh], [0, wh]], n, wallC, code, L, seed);
  };
  wall(-w / 2, d / 2, w / 2, d / 2, [0, 0, 1], wallCode(FRONT), seedF);
  wall(w / 2, -d / 2, -w / 2, -d / 2, [0, 0, -1], wallCode(WALL), seedB);
  wall(w / 2, d / 2, w / 2, -d / 2, [1, 0, 0], wallCode(WALL), seedR);
  wall(-w / 2, -d / 2, -w / 2, d / 2, [-1, 0, 0], wallCode(WALL), seedL);
  // a front step
  B.box(-0.7, 0.7, Math.min(base, fl - 0.4), fl - 0.05, d / 2, d / 2 + 0.7, stone, STONE);
  if (st.roofKind === 'flat') {
    // flat roof with a low parapet, a cloth awning over the door
    B.box(-w / 2 - 0.1, w / 2 + 0.1, top, top + 0.15, -d / 2 - 0.1, d / 2 + 0.1, roofC, roofCode);
    B.box(-w / 2, w / 2, top, top + 0.6, d / 2 - 0.15, d / 2, wallC, wallCode(WALL));
    B.box(-w / 2, w / 2, top, top + 0.6, -d / 2, -d / 2 + 0.15, wallC, wallCode(WALL));
    B.box(-w / 2, -w / 2 + 0.15, top, top + 0.6, -d / 2, d / 2, wallC, wallCode(WALL));
    B.box(w / 2 - 0.15, w / 2, top, top + 0.6, -d / 2, d / 2, wallC, wallCode(WALL));
    const aw = [[0.55, 0.18, 0.12], [0.62, 0.48, 0.2], [0.22, 0.32, 0.42], [0.5, 0.45, 0.35]][Math.floor(rnd() * 4)];
    B.quad([[-1.2, fl + 2.3, d / 2], [1.2, fl + 2.3, d / 2], [1.2, fl + 2.0, d / 2 + 1.3], [-1.2, fl + 2.0, d / 2 + 1.3]], [[0, 0], [2.4, 0], [2.4, 1.3], [0, 1.3]], [0, 0.97, 0.23], aw, WOOD);
    return;
  }
  // pitched roofs: ridge along X (the house's width), eaves over the front and back
  const o = st.roofPat === 1 || st.roofPat === 2 || st.roofPat === 4 ? 0.7 : 0.45, pitch = st.pitch * (h.loft ? 1.1 : 1), rise = (d / 2 + o) * Math.tan(pitch), ridge = top + (d / 2) * Math.tan(pitch);
  const eaveY = top - o * Math.tan(pitch), sl = Math.hypot(d / 2 + o, rise), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const hip = st.roofKind === 'hip', rx = hip ? Math.max(0, w / 2 - d / 2) : w / 2 + o;
  const ex = w / 2 + o;
  // front and back slopes
  B.quad([[-ex, eaveY, d / 2 + o], [ex, eaveY, d / 2 + o], [rx, ridge, 0], [-rx, ridge, 0]], [[0, 0], [2 * ex, 0], [ex + rx, sl], [ex - rx, sl]], [0, cp, sp], roofC, roofCode);
  B.quad([[ex, eaveY, -d / 2 - o], [-ex, eaveY, -d / 2 - o], [-rx, ridge, 0], [rx, ridge, 0]], [[0, 0], [2 * ex, 0], [ex + rx, sl], [ex - rx, sl]], [0, cp, -sp], roofC, roofCode);
  if (hip) {
    for (const sx of [1, -1]) B.tri([[sx * ex, eaveY, sx * (d / 2 + o)], [sx * ex, eaveY, -sx * (d / 2 + o)], [sx * rx, ridge, 0]], [[0, 0], [d + 2 * o, 0], [(d / 2 + o), sl]], [sx * sp, cp, 0], roofC, roofCode);
  } else {
    // gable ends are wall, with a small loft window if there is a loft
    for (const sx of [1, -1]) {
      const seed = rnd();
      B.tri([[sx * w / 2, top, sx * d / 2], [sx * w / 2, top, -sx * d / 2], [sx * w / 2, ridge, 0]], [[0, wh], [d, wh], [d / 2, wh + ridge - top]], [sx, 0, 0], wallC, wallCode(WALL), d, seed);
    }
    if (st.roofKind === 'turf' || st.roofPat === 1 || st.roofPat === 4) {
      // turf sits on a timber edge; thatch is a thick bundle at the eaves
      const edge = st.roofKind === 'turf' ? wood : roofC.map(x => x * 0.75), ec = st.roofKind === 'turf' ? WOOD : roofCode, et = st.roofKind === 'turf' ? 0.25 : 0.35;
      B.box(-ex, ex, eaveY - et, eaveY, d / 2 + o - 0.25, d / 2 + o, edge, ec);
      B.box(-ex, ex, eaveY - et, eaveY, -d / 2 - o, -d / 2 - o + 0.25, edge, ec);
    }
  }
  // chimney
  if (rnd() < 0.75) { const cx = (rnd() < 0.5 ? -1 : 1) * w * 0.3, cz = -d * 0.18; B.box(cx - 0.35, cx + 0.35, top - 1, ridge + 0.7, cz - 0.35, cz + 0.35, stone, STONE); }
}

export function createVillages(scene: THREE.Scene, villages: Village[], C: { shadowFn: any; uSun: any; uSunE: any; layer: number }, groundAt: (s: number, z: number) => number) {
  const B = new Builder();
  for (const v of villages) {
    let k = 0; const rnd = () => { k++; const x = Math.sin(v.index * 1000 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
    for (const h of v.houses) house(B, h, v, rnd);
    // the well on the green: a stone ring, two posts and a little roof
    const [ws, wz] = v.well, g = groundAt(ws, wz);
    B.at(ws, wz, 0);
    B.cyl(0, 0, 1.0, g - 0.3, g + 0.8, 12, [0.27, 0.25, 0.22], STONE + 8);
    B.box(-1.05, -0.9, g, g + 2.4, -0.08, 0.08, [0.2, 0.14, 0.09], WOOD); B.box(0.9, 1.05, g, g + 2.4, -0.08, 0.08, [0.2, 0.14, 0.09], WOOD);
    B.quad([[-1.3, g + 2.2, 0.9], [1.3, g + 2.2, 0.9], [1.3, g + 2.8, 0], [-1.3, g + 2.8, 0]], [[0, 0], [2.6, 0], [2.6, 1.1], [0, 1.1]], [0, 0.83, 0.55], v.style.roof, ROOF + 8 * v.style.roofPat);
    B.quad([[1.3, g + 2.2, -0.9], [-1.3, g + 2.2, -0.9], [-1.3, g + 2.8, 0], [1.3, g + 2.8, 0]], [[0, 0], [2.6, 0], [2.6, 1.1], [0, 1.1]], [0, 0.83, -0.55], v.style.roof, ROOF + 8 * v.style.roofPat);
    // lanterns: a post, an arm, a glass box with a flame
    for (const L of v.lanterns) {
      B.at(L.s, L.z, 0);
      const y = groundAt(L.s, L.z);
      B.box(-0.07, 0.07, y - 0.3, y + 2.5, -0.07, 0.07, [0.17, 0.12, 0.08], WOOD);
      B.box(-0.05, 0.6, y + 2.35, y + 2.45, -0.04, 0.04, [0.17, 0.12, 0.08], WOOD);
      B.box(0.42, 0.68, y + 1.95, y + 2.3, -0.13, 0.13, [0.9, 0.75, 0.45], GLOW);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nrm, 3));
  g.setAttribute('bcol', new THREE.Float32BufferAttribute(B.col, 3));
  g.setAttribute('bmeta', new THREE.Float32BufferAttribute(B.meta, 3));
  g.setAttribute('bmeta2', new THREE.Float32BufferAttribute(B.meta2, 2));
  g.setIndex(B.idx);

  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const meta = attribute('bmeta', 'vec3'), meta2 = attribute('bmeta2', 'vec2'), bcol = attribute('bcol', 'vec3');
  const u = meta.x, vv = meta.y, code = meta.z.add(0.5).floor(), kind = code.mod(8), pat = code.div(8).floor();
  const len = meta2.x, seed = meta2.y;
  const dist = length(positionWorld.sub(cameraPosition));
  const fine = smoothstep(90.0, 25.0, dist);
  const h1 = (x: any) => hash(x);
  // ---- wall patterns ----
  const wallPattern = (() => {
    // stone courses
    const row = floor(vv.div(0.34)), uo = u.add(h1(row.mul(7.1)).mul(0.6)), blk = floor(uo.div(0.6));
    const mortarS = max(step(fract(vv.div(0.34)), float(0.09)), step(fract(uo.div(0.6)), float(0.07)));
    const stoneT = float(0.85).add(h1(blk.add(row.mul(31.7))).mul(0.3)).mul(float(1).sub(mortarS.mul(0.45)));
    // brick
    const brow = floor(vv.div(0.085)), bu = u.add(brow.mod(2).mul(0.11)), bb = floor(bu.div(0.22));
    const mortarB = max(step(fract(vv.div(0.085)), float(0.16)), step(fract(bu.div(0.22)), float(0.07)));
    const brickT = mix(float(0.9).add(h1(bb.add(brow.mul(13.3))).mul(0.25)), float(1.6), mortarB);
    // vertical planks / horizontal logs / panels / mud
    const plank = floor(u.div(0.26)), plankT = float(0.85).add(h1(plank.mul(3.3)).mul(0.3)).mul(float(1).sub(step(fract(u.div(0.26)), float(0.07)).mul(0.5)));
    const logT = float(0.7).add(sin(fract(vv.div(0.3)).mul(3.1416)).mul(0.45));
    const pan = max(step(fract(u.div(1.25)), float(0.025)), step(fract(vv.div(1.1)), float(0.03)));
    const panelT = float(0.85).add(h1(floor(u.div(1.25)).add(floor(vv.div(1.1)).mul(17.0))).mul(0.3)).mul(float(1).sub(pan.mul(0.5)));
    const mudT = float(0.9).add(sin(u.mul(3.1).add(sin(vv.mul(2.3)))).mul(0.06)).add(sin(u.mul(0.9).sub(vv.mul(1.7))).mul(0.05));
    let t: any = float(1);
    t = select(pat.equal(1), stoneT, t); t = select(pat.equal(2), brickT, t); t = select(pat.equal(3), plankT, t);
    t = select(pat.equal(4), logT, t); t = select(pat.equal(5), panelT, t); t = select(pat.equal(6), mudT, t);
    t = mix(float(1), t, fine);
    // the plinth below the floor is darker and rougher
    return t.mul(select(vv.lessThan(0.0), float(0.72), float(1)));
  })();
  // ---- windows and doors (walls only) ----
  const isWall = kind.lessThan(2);
  const nWin = max(floor(len.sub(1.4).div(2.4)).add(1), float(0));
  const start = len.sub(nWin.sub(1).mul(2.4)).div(2);
  const kWin = clamp(round(u.sub(start).div(2.4)), float(0), max(nWin.sub(1), float(0)));
  const cWin = start.add(kWin.mul(2.4));
  const doorSlot = kind.equal(FRONT).and(abs(cWin.sub(len.div(2))).lessThan(1.1));
  const inRow1 = vv.greaterThan(0.9).and(vv.lessThan(1.65)), inRow2 = vv.greaterThan(2.75).and(vv.lessThan(3.4));
  const win = isWall.and(len.greaterThan(1.5)).and(abs(u.sub(cWin)).lessThan(0.32)).and(inRow1.or(inRow2)).and(doorSlot.not()).and(nWin.greaterThan(0.5));
  const winFrame = isWall.and(len.greaterThan(1.5)).and(abs(u.sub(cWin)).lessThan(0.42)).and(vv.greaterThan(0.8).and(vv.lessThan(1.75)).or(vv.greaterThan(2.65).and(vv.lessThan(3.5)))).and(doorSlot.not()).and(nWin.greaterThan(0.5));
  const door = kind.equal(FRONT).and(abs(u.sub(len.div(2))).lessThan(0.5)).and(vv.lessThan(2.0)).and(vv.greaterThan(-0.1));
  // ---- roof patterns: u along the eave, v up the slope ----
  const roofPattern = (() => {
    const trow = floor(vv.div(0.3)), tu = floor(u.add(trow.mod(2).mul(0.13)).div(0.26));
    const tileT = float(0.85).add(h1(tu.add(trow.mul(19.0))).mul(0.25)).mul(float(1).sub(smoothstep(0.75, 1.0, fract(vv.div(0.3))).mul(0.45)));
    const thatchT = float(0.85).add(sin(u.mul(37.0).add(sin(vv.mul(5.0)).mul(2.0))).mul(0.08)).add(h1(floor(u.mul(9.0))).mul(0.12)).mul(float(1).sub(step(fract(vv.div(0.55)), float(0.08)).mul(0.2)));
    const turfT = float(0.85).add(sin(u.mul(2.7).add(vv.mul(1.9))).mul(0.12)).add(sin(u.mul(7.3).sub(vv.mul(5.1))).mul(0.08));
    const srow = floor(vv.div(0.24)), su = floor(u.add(srow.mod(2).mul(0.17)).div(0.34));
    const slateT = float(0.8).add(h1(su.add(srow.mul(23.0))).mul(0.35)).mul(float(1).sub(step(fract(vv.div(0.24)), float(0.12)).mul(0.4)));
    const sheetT = float(0.85).add(sin(u.mul(26.0)).mul(0.12)).add(h1(floor(u.div(0.9)).add(floor(vv.div(1.8)).mul(5.0))).mul(0.2));
    let t: any = tileT;
    t = select(pat.equal(1), thatchT, t); t = select(pat.equal(2), turfT, t); t = select(pat.equal(3), slateT, t);
    t = select(pat.equal(4), thatchT.mul(1.08), t); t = select(pat.equal(5), sheetT, t);
    // eaves darker underneath the overhang line
    return mix(float(1), t, fine).mul(float(0.8).add(smoothstep(0.0, 0.6, vv).mul(0.2)));
  })();
  let alb: any = bcol.mul(select(kind.equal(ROOF), roofPattern, select(isWall, wallPattern, float(1))));
  alb = select(winFrame, vec3(0.13, 0.09, 0.06), alb);
  // small panes in a wooden cross: a mullion down the middle, a transom across
  const mull = abs(u.sub(cWin)).lessThan(0.035).or(abs(fract(vv.div(1.0)).sub(select(inRow1, float(0.27), float(0.07)))).lessThan(0.035));
  alb = select(win, select(mull, vec3(0.13, 0.09, 0.06), vec3(0.045, 0.05, 0.055)), alb);
  alb = select(door, vec3(0.16, 0.10, 0.06).mul(float(0.9).add(step(fract(u.mul(4.0)), float(0.1)).mul(-0.3))), alb);
  // the hidden plank and stone surfaces still need some grain
  alb = select(kind.equal(WOOD), alb.mul(float(0.85).add(h1(floor(vv.mul(3.0)).add(floor(u.mul(0.7)).mul(9.0))).mul(0.3))), alb);
  m.colorNode = alb;
  m.roughnessNode = select(win, float(0.3), float(1.0)); m.metalnessNode = select(pat.equal(5).and(kind.lessThan(3)), float(0.3), float(0));
  // ---- light: ambient as everywhere, and at night warm windows and lanterns ----
  const P = positionWorld, up = normalize(vec3(P.x.negate(), P.y.negate(), 0));
  const day: any = varying(C.shadowFn({ P: positionWorld, L: C.uSun }), 'vDayV');
  const elev = dot(C.uSun, up);
  const night = max(float(1).sub(day), smoothstep(0.12, -0.04, elev));
  const lit = step(h1(seed.mul(131.0).add(kWin.mul(7.0)).add(step(float(2.5), vv).mul(3.0))), float(0.6));
  const warm = vec3(1.0, 0.55, 0.22);
  const nUp = dot(normalize(attribute('normal', 'vec3')), up).mul(0.5).add(0.5);
  const amb = alb.mul(vec3(0.32, 0.45, 0.75).mul(C.uSunE).mul(day.mul(0.08).add(0.042)).mul(nUp.mul(0.75).add(0.25)));
  const glow = select(win.and(mull.not()), warm.mul(lit).mul(2.4), select(kind.equal(GLOW), warm.mul(7.0), vec3(0)));
  m.emissiveNode = amb.add(glow.mul(night).mul(smoothstep(0.0, 1.0, night).mul(0.9).add(0.1)));
  void min; void sin;
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.layers.set(C.layer);
  scene.add(mesh);
  return { mesh, vertices: B.pos.length / 3 };
}
