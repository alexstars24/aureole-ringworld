// ---------------------------------------------------------------------------
// Scattered objects near the camera: trees and buildings. Each kind lives on
// one octave of the noise lattice; cells are generated on the CPU as they come
// into range and drawn with instancing relative to a floating anchor.
// ---------------------------------------------------------------------------
const GLSL_PLACE = `
uniform float uAlt;
uniform vec2 uAnchor; uniform float uRange, uNear;
vec3 placeLocal(vec2 dp, float h, vec3 off){
  float dth = dp.x/RR, sh = sin(dth*0.5), r = RR - h, c = cos(dth), s = sin(dth);
  return vec3(r*s, (h - uAlt) + r*2.0*sh*sh, dp.y) + vec3(off.x*c - off.y*s, off.x*s + off.y*c, off.z);
}
float rangeFade(vec2 dp){
  float d = length(dp);
  return (1.0 - smoothstep(0.80, 0.98, d/uRange))*(uNear > 0.0 ? smoothstep(uNear*0.7, uNear, d) : 1.0);
}`;

const VS_TREE = GLSL_HEAD + GLSL_PROJ + GLSL_PLACE + GLSL_SHADOW + `
layout(location=0) in vec3 aPosA; layout(location=1) in vec3 aPosB;
layout(location=2) in vec3 aNrmA; layout(location=3) in vec3 aNrmB; layout(location=4) in float aPart;
layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1;   // x, z, h, rot | width, height, type, seed
uniform vec3 uSunL, uCamL, uSunCol;
out vec3 vCol;
void main(){
  vec2 dp = aI0.xy + uAnchor;
  float fade = rangeFade(dp)*step(0.01, aI1.y);
  float ty = aI1.z;
  vec3 p = mix(aPosA, aPosB, step(0.5, ty)), n = mix(aNrmA, aNrmB, step(0.5, ty));
  float cr = cos(aI0.w), sr = sin(aI0.w);
  p.xz = vec2(p.x*cr - p.z*sr, p.x*sr + p.z*cr); n.xz = vec2(n.x*cr - n.z*sr, n.x*sr + n.z*cr);
  float seed = aI1.w;
  if(aPart > 0.5){ float lump = sin(dot(p, vec3(23.0, 31.0, 17.0)) + seed*60.0)*sin(dot(p, vec3(-19.0, 13.0, 29.0)) + seed*31.0); p.xz *= 1.0 + 0.22*lump; p.y += 0.03*lump; }
  vec3 off = vec3(p.x*aI1.x, p.y*aI1.y - 0.7, p.z*aI1.x)*fade;
  vec3 rel = placeLocal(dp, aI0.z, off);
  float dth = dp.x/RR, c = cos(dth), s = sin(dth);
  vec3 Lv = vec3(uSunL.x*c + uSunL.y*s, -uSunL.x*s + uSunL.y*c, uSunL.z);
  float sv = ringShadow(uCamL + rel, uSunL);
  vec3 fol = ty < 0.5 ? vec3(0.011, 0.028, 0.016) : (ty < 1.5 ? vec3(0.022, 0.046, 0.013) : vec3(0.014, 0.044, 0.012));
  fol *= 0.55 + 0.7*seed; fol.r *= 0.7 + 0.6*fract(seed*7.3); fol.b *= 0.7 + 0.8*fract(seed*3.1);
  vec3 alb = aPart < 0.5 ? vec3(0.07, 0.055, 0.04) : fol;
  float ndl = max(dot(n, Lv), 0.0);
  float ao = 0.22 + 0.78*smoothstep(0.15, 0.95, p.y);
  vec3 skyAmb = vec3(0.50, 0.66, 1.0)*uSunCol.r*0.085*sqrt(sv)*(0.4 + 0.6*clamp(Lv.y*3.0, 0.0, 1.0));
  vCol = alb*(uSunCol*sv*(0.12 + 0.88*ndl)*ao + (skyAmb + vec3(0.50, 0.62, 0.95)*0.42)*ao*(0.6 + 0.4*n.y));
  float w1; gl_Position = project(rel, w1);
}`;
const FS_FLAT = `#version 300 es
precision highp float; in vec3 vCol; layout(location=0) out vec4 oCol;
void main(){ oCol = vec4(vCol, 1.0); }`;

const VS_BLDG = GLSL_HEAD + GLSL_PROJ + GLSL_PLACE + `
layout(location=0) in vec3 aPos;     // unit box, y 0..1, y = 2 marks the roof ridge
layout(location=1) in vec3 aNrm;     // wall normal, or (sx, 9, 0) for a roof slope
layout(location=2) in vec3 aUv;      // u along wall, wall axis (0 = runs along z, 1 = runs along x), kind (0 wall, 1 roof)
layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1;   // x, z, h, depth | width, height, type, seed
out vec3 vRel; out vec3 vN; out vec2 vUvM; out vec3 vInfo; out float vW1; out float vDth;
void main(){
  vec2 dp = aI0.xy + uAnchor;
  float fade = rangeFade(dp)*step(0.01, aI1.y);
  float W = aI1.x, D = aI0.w, H = aI1.y, ty = aI1.z;
  float ridge = ty < 0.5 ? min(W, D)*0.38 : 0.0;
  float y = aPos.y > 1.5 ? H + ridge : aPos.y*H;
  vec3 off = vec3(aPos.x*W, y*fade - 5.0*(1.0 - aPos.y)*step(aPos.y, 0.5), aPos.z*D)*vec3(fade, 1.0, fade);
  vec3 rel = placeLocal(dp, aI0.z, off);
  vec3 n = aNrm;
  if(aNrm.y > 8.0) n = ridge > 0.0 ? normalize(vec3(aNrm.x*ridge, W*0.5, 0.0)) : vec3(0.0, 1.0, 0.0);
  vRel = rel; vN = n; vDth = dp.x/RR;
  vUvM = vec2(aUv.x*(aUv.y > 0.5 ? W : D), aPos.y*H);
  vInfo = vec3(aUv.z, ty, aI1.w);
  gl_Position = project(rel, vW1);
}`;
const FS_BLDG = GLSL_HEAD + GLSL_SHADOW + `
in vec3 vRel; in vec3 vN; in vec2 vUvM; in vec3 vInfo; in float vW1; in float vDth;
uniform vec3 uSunL, uCamL, uSunCol; uniform float uPixAng;
layout(location=0) out vec4 oCol;
float h1(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){
  float kind = vInfo.x, ty = vInfo.y, seed = vInfo.z;
  float c = cos(vDth), s = sin(vDth);
  vec3 Lv = vec3(uSunL.x*c + uSunL.y*s, -uSunL.x*s + uSunL.y*c, uSunL.z);
  vec3 n = normalize(vN);
  float sv = ringShadow(uCamL + vRel, uSunL);
  float night = 1.0 - smoothstep(0.0, 0.25, sv*max(Lv.y, 0.0));
  vec3 alb; vec3 emis = vec3(0.0); float spec = 0.0;
  float dist = length(vRel);
  if(kind > 0.5){
    alb = ty < 0.5 ? (fract(seed*3.7) < 0.6 ? vec3(0.30, 0.12, 0.07) : vec3(0.11, 0.11, 0.13)) : vec3(0.17, 0.17, 0.18);
    alb *= 0.8 + 0.4*fract(seed*9.1);
  } else {
    float pal = fract(seed*5.3);
    vec3 wallc = pal < 0.3 ? vec3(0.34, 0.30, 0.23) : (pal < 0.6 ? vec3(0.40, 0.385, 0.35) : (pal < 0.8 ? vec3(0.24, 0.13, 0.095) : vec3(0.20, 0.21, 0.225)));
    if(ty > 1.5) wallc = mix(vec3(0.13, 0.15, 0.18), vec3(0.34, 0.33, 0.31), fract(seed*2.1));
    float fh = 3.2, fwd = ty > 1.5 ? 2.4 : 3.4;
    vec2 q = vec2(vUvM.x/fwd, vUvM.y/fh);
    vec2 id = floor(q), f = q - id;
    float aa = clamp(dist*uPixAng/fh*2.0, 0.0, 1.0);
    float win = smoothstep(0.2, 0.26, f.x)*smoothstep(0.8, 0.74, f.x)*smoothstep(0.28, 0.34, f.y)*smoothstep(0.82, 0.76, f.y);
    if(ty > 1.5) win = smoothstep(0.06, 0.1, f.x)*smoothstep(0.94, 0.9, f.x)*smoothstep(0.12, 0.18, f.y)*smoothstep(0.9, 0.84, f.y);
    win = mix(win, ty > 1.5 ? 0.5 : 0.25, aa);
    float lit = step(ty > 1.5 ? 0.80 : 0.74, h1(id.x*3.1 + id.y*17.7 + seed*91.0));
    lit = mix(lit, ty > 1.5 ? 0.20 : 0.26, aa);
    float gf = smoothstep(4.2, 3.6, vUvM.y);                       // darker ground floor
    float ao = 0.55 + 0.45*smoothstep(0.0, 9.0, vUvM.y);
    alb = mix(wallc*(0.85 + 0.3*fract(seed*7.7))*mix(1.0, 0.6, gf), vec3(0.03, 0.04, 0.055), win)*ao;
    vec3 lc = mix(vec3(1.0, 0.68, 0.34), vec3(0.8, 0.9, 1.0), step(0.8, h1(id.x + id.y*5.3 + seed*13.0)));
    emis = lc*win*lit*night*(ty > 1.5 ? 1.0 : 0.9);
    spec = win*0.5;
  }
  float ndl = max(dot(n, Lv), 0.0);
  vec3 skyAmb = vec3(0.50, 0.66, 1.0)*uSunCol.r*0.085*sqrt(sv)*(0.4 + 0.6*clamp(Lv.y*3.0, 0.0, 1.0));
  vec3 Vc = normalize(-vRel); vec3 Vv = vec3(Vc.x*c + Vc.y*s, -Vc.x*s + Vc.y*c, Vc.z);
  vec3 H = normalize(Lv + Vv);
  vec3 col = alb*(uSunCol*sv*ndl + (skyAmb + vec3(0.50, 0.62, 0.95)*0.42)*(0.55 + 0.45*n.y)) + emis
           + uSunCol*sv*spec*pow(max(dot(n, H), 0.0), 80.0)*2.0 + skyAmb*spec*0.25;
  oCol = vec4(col, 1.0);
}`;

const SC = { grids: [] };

function lathe(profile, sides) {
  // returns positions and normals for a surface of revolution around +Y; profile: [[radius, y, part], ...]
  const pos = [], nrm = [], part = [], idx = [];
  const rings = profile.length;
  for (let i = 0; i < rings; i++) {
    const [r0, y0, pt] = profile[i];
    const pa = profile[Math.max(0, i - 1)], pb = profile[Math.min(rings - 1, i + 1)];
    let ny = pb[0] - pa[0], nr = -(pb[1] - pa[1]); nr = -nr; ny = -ny;          // outward normal of the profile curve
    const l = Math.hypot(nr, ny) || 1;
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(r0 * c, y0, r0 * s); nrm.push(nr / l * c, ny / l, nr / l * s); part.push(pt);
    }
  }
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { pos, nrm, part, idx };
}

function makeGrid(gl, oct, N, gen, range) {
  const g = { oct, N, cs: L0 / (1 << oct), M: NC0 << oct, gen, data: new Float32Array(N * N * 8), kx: new Int32Array(N * N).fill(-1), ky: new Int32Array(N * N).fill(1 << 30),
    need: new Uint8Array(N * N), ax: 0, ay: 0, init: false, buf: gl.createBuffer(), dirty: true, pending: [], range: range || N / 2 * (L0 / (1 << oct)) };
  gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferData(gl.ARRAY_BUFFER, g.data.byteLength, gl.DYNAMIC_DRAW);
  SC.grids.push(g); return g;
}
const wrapDiff = (d, M) => { d %= M; if (d >= M / 2) d -= M; else if (d < -M / 2) d += M; return d; };

function gridUpdate(g, F, budgetMs, active) {
  const N = g.N, M = g.M, ccx = E.cellI[g.oct * 2], ccy = E.cellI[g.oct * 2 + 1];
  if (!g.init) { g.ax = ccx; g.ay = ccy; g.init = true; }
  // re-anchor when the camera has drifted far, shifting stored positions
  const adx = wrapDiff(ccx - g.ax, M), ady = ccy - g.ay;
  if (Math.abs(adx) > 1500 || Math.abs(ady) > 1500) {
    for (let k = 0; k < N * N; k++) { g.data[k * 8] -= adx * g.cs; g.data[k * 8 + 1] -= ady * g.cs; }
    g.ax = ccx; g.ay = ccy; g.dirty = true;
  }
  g.anchor = [(wrapDiff(g.ax - ccx, M) - E.fracF[g.oct * 2]) * g.cs, (g.ay - ccy - E.fracF[g.oct * 2 + 1]) * g.cs];
  if (!active) { g.count = 0; return; }
  g.count = N * N;
  const h = N >> 1; let changed = false;
  for (let j = 0; j < N; j++) {
    let oy = ((j - ccy) % N + N) % N; if (oy >= h) oy -= N; const cy = ccy + oy;
    for (let i = 0; i < N; i++) {
      let ox = ((i - ccx) % N + N) % N; if (ox >= h) ox -= N;
      const cx = (ccx + ox) & (M - 1), k = j * N + i;
      if (g.kx[k] !== cx || g.ky[k] !== cy) { g.kx[k] = cx; g.ky[k] = cy; g.need[k] = 1; g.data[k * 8 + 5] = 0; changed = true; }
    }
  }
  if (changed) {
    g.dirty = true; g.pending.length = 0;
    for (let k = 0; k < N * N; k++) if (g.need[k]) {
      let ox = wrapDiff(g.kx[k] - ccx, M), oy = g.ky[k] - ccy;
      g.pending.push(k + (ox * ox + oy * oy) * 65536);
    }
    g.pending.sort((a, b) => b - a);   // nearest last, so pop() takes the closest cell
  }
  const t0 = performance.now(); let n = 0;
  while (g.pending.length) {
    const k = g.pending.pop() % 65536; if (!g.need[k]) continue;
    g.need[k] = 0;
    const cx = g.kx[k], cy = g.ky[k];
    g.gen(cx, cy, g.cs, g.data, k * 8);
    g.data[k * 8] += wrapDiff(cx - g.ax, M) * g.cs; g.data[k * 8 + 1] += (cy - g.ay) * g.cs;
    g.dirty = true;
    if ((++n & 15) === 0 && performance.now() - t0 > budgetMs) break;
  }
  if (g.dirty) { const gl = E.gl; gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.data); g.dirty = false; }
}

const _to = {};
function genTree(clump) {
  return (cx, cy, cs, d, k) => {
    const h1 = hash2(cx, cy, clump ? 811 : 801), h2 = hash2(cx, cy, 802);
    const jx = 0.1 + 0.8 * (h1 & 0xFFFF) / 65535, jz = 0.1 + 0.8 * (h1 >>> 16) / 65535;
    const s = (cx + jx) * cs, z = (cy + jz) * cs;
    d[k] = jx * cs; d[k + 1] = jz * cs; d[k + 5] = 0;
    if (Math.abs(z) > HW - 200) return;
    terrainJS(s, z, clump ? 15 : NOCT, _to);
    if (_to.h < 3) return;
    const cl = climateJS(s, z, _to.c), T = cl[0] - _to.h / 8000, Mo = cl[1], slope = Math.hypot(_to.gx, _to.gz);
    const v6 = gnJS(6, 11, s, z)[0], v9 = gnJS(9, 11, s, z)[0];
    const mo = Mo + v6 * 0.16 + v9 * 0.08, tt = T + v6 * 0.05 + v9 * 0.03;
    let fd = sstep(0.40, 0.58, mo) * sstep(0.10, 0.2, tt) * (1 - sstep(0.45, 0.8, slope)) * sstep(3, 12, _to.h);
    if (!clump) fd = Math.max(fd * 0.92, (mo > 0.26 && tt > 0.14 && slope < 0.5) ? 0.035 : 0);
    const rnd = (h2 & 0xFFFF) / 65535, seed = (h2 >>> 16) / 65535;
    if (rnd >= fd) return;
    const u = townU(s, z); if (u > 0.12 && rnd > 0.02) return;
    if (_to.riv > 0.74) return;
    if (townU(s, z, 1) > 0.25 && fd < 0.75 && rnd > 0.012) return;       // cleared for fields
    const ty = tt > 0.62 ? 2 : (tt < 0.3 ? 0 : (seed + (mo - 0.5) > 0.45 ? 1 : 0));
    let hgt = ty === 0 ? 9 + 15 * seed : (ty === 1 ? 8 + 10 * seed : 15 + 19 * seed);
    let wid = hgt * (0.85 + 0.5 * ((h1 >>> 8) & 255) / 255) * (ty === 0 ? 0.9 : 1.15);
    if (clump) { hgt *= 1.15; wid = cs * (0.95 + 0.4 * seed) / 0.6; }
    d[k + 2] = _to.h; d[k + 3] = seed * 6.283; d[k + 4] = wid; d[k + 5] = hgt; d[k + 6] = ty; d[k + 7] = seed;
  };
}
// blocks follow the 78 m lattice (octave 11); streets take the first 13% of each block
const isTowerBlock = (bx, by, u) => u > 0.5 && (hash2(bx, by, 820) & 0xFFFF) / 65535 < (u - 0.42) * 0.9;
function genHouse(cx, cy, cs, d, k) {
  const h1 = hash2(cx, cy, 803), h2 = hash2(cx, cy, 804);
  d[k + 5] = 0;
  const mx = cx & 3, my = cy & 3;
  let x0 = mx === 0 ? 0.56 : 0.06, x1 = 0.94, z0 = my === 0 ? 0.56 : 0.06, z1 = 0.94;
  const s = (cx + 0.5) * cs, z = (cy + 0.5) * cs;
  const u = townU(s, z); if (u < 0.06) return;
  const rnd = (h2 & 0xFFFF) / 65535, seed = (h2 >>> 16) / 65535;
  if (rnd > u * 1.35 + 0.05) return;
  if ((mx === 1 || mx === 2) && (my === 1 || my === 2) && isTowerBlock(cx >> 2, cy >> 2, townU(((cx >> 2) + 0.5) * cs * 4, ((cy >> 2) + 0.5) * cs * 4))) return;
  terrainJS(s, z, NOCT, _to);
  if (_to.h < 1.5 || Math.hypot(_to.gx, _to.gz) > 0.3 || _to.riv > 0.74) return;
  const W = (x1 - x0) * cs * (0.6 + 0.35 * ((h1 & 255) / 255)), D = (z1 - z0) * cs * (0.6 + 0.35 * (((h1 >>> 8) & 255) / 255));
  let floors, ty;
  if (u > 0.72 && seed > 0.5) { floors = 6 + Math.floor(seed * 14 * u); ty = 2; }
  else if (u > 0.4) { floors = 2 + Math.floor(seed * 5); ty = 1; }
  else { floors = 1 + Math.floor(seed * 2.2); ty = 0; }
  d[k] = (x0 + x1) * 0.5 * cs; d[k + 1] = (z0 + z1) * 0.5 * cs; d[k + 2] = _to.h; d[k + 3] = D; d[k + 4] = W; d[k + 5] = floors * 3.2; d[k + 6] = ty; d[k + 7] = seed;
}
// low-detail massing for the middle distance, one box per 39 m cell
function genBlock(cx, cy, cs, d, k) {
  d[k + 5] = 0;
  const s = (cx + 0.5) * cs, z = (cy + 0.5) * cs;
  const u = townU(s, z); if (u < 0.08) return;
  const h2 = hash2(cx, cy, 830), rnd = (h2 & 0xFFFF) / 65535, seed = (h2 >>> 16) / 65535;
  if (rnd > u * 1.25) return;
  terrainJS(s, z, 14, _to);
  if (_to.h < 1.5 || Math.hypot(_to.gx, _to.gz) > 0.3) return;
  d[k] = ((cx & 1) ? 0.47 : 0.6) * cs; d[k + 1] = ((cy & 1) ? 0.47 : 0.6) * cs; d[k + 2] = _to.h; d[k + 3] = cs * (0.55 + 0.25 * seed); d[k + 4] = cs * (0.55 + 0.25 * rnd);
  d[k + 5] = 5 + 9 * seed + (u > 0.5 ? 14 * seed * u : 0); d[k + 6] = u > 0.45 ? 1 : 0; d[k + 7] = seed;
}
function genTower(cx, cy, cs, d, k) {
  d[k + 5] = 0;
  const s = (cx + 0.5) * cs, z = (cy + 0.5) * cs;
  const u = townU(s, z);
  if (!isTowerBlock(cx, cy, u)) return;
  terrainJS(s, z, NOCT, _to);
  if (_to.h < 1.5 || Math.hypot(_to.gx, _to.gz) > 0.3) return;
  const h2 = hash2(cx, cy, 821), seed = (h2 >>> 16) / 65535, r2 = (h2 & 0xFFFF) / 65535;
  const W = 26 + 12 * r2, D = 26 + 12 * seed;
  d[k] = 0.565 * cs; d[k + 1] = 0.565 * cs; d[k + 2] = _to.h; d[k + 3] = D; d[k + 4] = W;
  d[k + 5] = (50 + 230 * seed * seed * (0.4 + u)) | 0; d[k + 6] = 2; d[k + 7] = seed;
}

function scatterInit() {
  const gl = E.gl;
  SC.pTree = makeProgram(gl, VS_TREE, FS_FLAT, 'tree');
  SC.pBldg = makeProgram(gl, VS_BLDG, FS_BLDG, 'building');
  // tree mesh: two shapes sharing topology
  const A = lathe([[0.03, 0, 0], [0.028, 0.16, 0], [0.27, 0.15, 1], [0.10, 0.46, 1], [0.21, 0.43, 1], [0.065, 0.73, 1], [0.14, 0.69, 1], [0.0, 1.0, 1]], 6);
  const B = lathe([[0.035, 0, 0], [0.03, 0.34, 0], [0.11, 0.30, 1], [0.31, 0.44, 1], [0.37, 0.62, 1], [0.31, 0.80, 1], [0.17, 0.94, 1], [0.0, 1.0, 1]], 6);
  SC.treeIdx = A.idx.length;
  SC.treeMesh = { arrays: [[0, 3, A.pos], [1, 3, B.pos], [2, 3, A.nrm], [3, 3, B.nrm], [4, 1, A.part]], idx: A.idx };
  // building mesh
  const pos = [], nrm = [], uv = [], idx = [];
  const quad = (p, n, uvs) => { const b = pos.length / 3; for (let i = 0; i < 4; i++) { pos.push(...p[i]); nrm.push(...n); uv.push(...uvs[i]); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad([[0.5, 0, -0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5]], [1, 0, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 0], [0, 0, 0]]);
  quad([[-0.5, 0, 0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [-0.5, 1, 0.5]], [-1, 0, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 0], [0, 0, 0]]);
  quad([[0.5, 0, 0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [0.5, 1, 0.5]], [0, 0, 1], [[0, 1, 0], [1, 1, 0], [1, 1, 0], [0, 1, 0]]);
  quad([[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]], [0, 0, -1], [[0, 1, 0], [1, 1, 0], [1, 1, 0], [0, 1, 0]]);
  // roof: two slopes meeting on a ridge along z (y = 2 marks ridge vertices), plus gables
  quad([[0.5, 1, 0.5], [0.5, 1, -0.5], [0, 2, -0.5], [0, 2, 0.5]], [1, 9, 0], [[0, 0, 1], [1, 0, 1], [1, 0, 1], [0, 0, 1]]);
  quad([[-0.5, 1, -0.5], [-0.5, 1, 0.5], [0, 2, 0.5], [0, 2, -0.5]], [-1, 9, 0], [[0, 0, 1], [1, 0, 1], [1, 0, 1], [0, 0, 1]]);
  let b = pos.length / 3; pos.push(0.5, 1, 0.5, -0.5, 1, 0.5, 0, 2, 0.5); nrm.push(0, 0, 1, 0, 0, 1, 0, 0, 1); uv.push(0, 1, 1, 1, 1, 1, 0.5, 1, 1); idx.push(b, b + 1, b + 2);
  b = pos.length / 3; pos.push(-0.5, 1, -0.5, 0.5, 1, -0.5, 0, 2, -0.5); nrm.push(0, 0, -1, 0, 0, -1, 0, 0, -1); uv.push(0, 1, 1, 1, 1, 1, 0.5, 1, 1); idx.push(b, b + 1, b + 2);
  SC.bldgMesh = { arrays: [[0, 3, pos], [1, 3, nrm], [2, 3, uv]], idx };
  SC.bldgIdx = idx.length;
  const mkVAO = (mesh, grid) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    for (const [loc, n, arr] of mesh.arrays) { const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, grid.buf);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(5, 1);
    gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(6, 1);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null); return vao;
  };
  SC.trees = makeGrid(gl, 14, 128, genTree(false)); SC.trees.vao = mkVAO(SC.treeMesh, SC.trees); SC.trees.near = 0;
  SC.clumps = makeGrid(gl, 12, 128, genTree(true)); SC.clumps.vao = mkVAO(SC.treeMesh, SC.clumps); SC.clumps.near = 520;
  SC.houses = makeGrid(gl, 13, 192, genHouse); SC.houses.vao = mkVAO(SC.bldgMesh, SC.houses); SC.houses.near = 0;
  SC.towers = makeGrid(gl, 11, 128, genTower); SC.towers.vao = mkVAO(SC.bldgMesh, SC.towers); SC.towers.near = 0;
  SC.blocks = makeGrid(gl, 12, 192, genBlock); SC.blocks.vao = mkVAO(SC.bldgMesh, SC.blocks); SC.blocks.near = 1750;
  E.extraOpaque.push(scatterDraw);
}

function scatterDraw(F) {
  const gl = E.gl, B = SC.budget || 1;
  const above = F.alt - F.ground, inside = Math.abs(F.z) < HW + 2000 && F.alt > -100;
  let nearTown = false;
  if (inside) for (const t of WORLD.towns) if (ringDist(t.s, t.z, F.s, F.z) < t.r * 1.7 + 6000) { nearTown = true; break; }
  const act = (g, town) => inside && above < g.range * 2.2 && (!town || nearTown);
  gridUpdate(SC.trees, F, 2.2 * B, act(SC.trees));
  gridUpdate(SC.clumps, F, 1.5 * B, act(SC.clumps));
  gridUpdate(SC.houses, F, 1.8 * B, act(SC.houses, true));
  gridUpdate(SC.blocks, F, 1.2 * B, act(SC.blocks, true));
  gridUpdate(SC.towers, F, 1.0 * B, act(SC.towers, true));
  const draw = (pr, g, n) => {
    if (!g.count) return;
    gl.uniform2fv(pr.u('uAnchor'), g.anchor); gl.uniform1f(pr.u('uRange'), g.range); gl.uniform1f(pr.u('uNear'), g.near);
    gl.bindVertexArray(g.vao); gl.drawElementsInstanced(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0, g.count);
  };
  let pr = SC.pTree; gl.useProgram(pr.p); setCommon(pr, F);
  draw(pr, SC.trees, SC.treeIdx); draw(pr, SC.clumps, SC.treeIdx);
  pr = SC.pBldg; gl.useProgram(pr.p); setCommon(pr, F);
  draw(pr, SC.houses, SC.bldgIdx); draw(pr, SC.blocks, SC.bldgIdx); draw(pr, SC.towers, SC.bldgIdx);
  gl.bindVertexArray(null);
}
