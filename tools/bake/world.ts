// Offline world bake: base relief per region -> droplet hydraulic erosion ->
// thermal relaxation -> priority-flood lakes -> drainage network and rivers.
// Output: src/assets/world.bin (deflated) and preview images in captures/bake/.
// Run: node tools/bake/world.ts [droplets-per-cell=1]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { surveyAtlas } from './atlas.ts';
import { CIRC, HW, DX, NX, NZ, H_MIN, H_SCALE } from '../../src/ring/const.ts';
import { regionAt, REGION_LEN, TOWNS, type TownSite } from '../../src/ring/regions.ts';

const t0 = Date.now();
const log = (...a: unknown[]) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's', ...a);
const N = NX * NZ;
const idx = (x: number, y: number) => y * NX + (((x % NX) + NX) % NX);

import { mulberry, fbm, ridged, ss, gnoise } from '../../src/ring/noise.ts';
/** |gradient noise| on lines about 600 m apart: near zero along winding lines (slot canyons). */
const gnoiseAbs = (s: number, z: number) => Math.abs(gnoise(s / CIRC * 50, z / CIRC * 50, 50, 217));

// ---------- 1. landscape evolution on a coarse grid: uplift against river incision ----------
// Stream-power law dh/dt = U - K sqrt(A) S, solved implicitly along the drainage tree
// (Braun & Willett 2013), with hillslope diffusion. Valleys branch and nearly every
// hollow drains, because the relief grows together with its rivers.
const CF = 5, CXN = NX / CF, CZN = NZ / CF, CD = DX * CF;   // 1500 x 150 cells of 20 m
const Hc = new Float32Array(CXN * CZN), SEAC = new Uint8Array(CXN * CZN);
{
  const cidx = (x: number, y: number) => y * CXN + (((x % CXN) + CXN) % CXN);
  const U = new Float32Array(CXN * CZN), SEA = new Uint8Array(CXN * CZN);
  const peakS = 3.55 * REGION_LEN, peakZ = 1050;
  for (let y = 0; y < CZN; y++) for (let x = 0; x < CXN; x++) {
    const s = (x + 0.5) * CD, z = -HW + (y + 0.5) * CD, i = y * CXN + x;
    const R = regionAt(s + 420 * fbm(s, z, 24, 3, 7));
    const az = Math.abs(z);
    const mm = ss(-0.15, 0.4, fbm(s, z, 14, 3, 41));
    let u = 0.02 + 0.95 * (R.mount / 620) * (0.15 + 0.85 * mm) + 0.3 * (R.hills / 120) * (0.4 + 0.6 * mm) + 0.35 * ss(HW - 500, HW - 60, az) * (0.6 + 0.4 * mm);
    u *= 0.75 + 0.5 * (0.5 + 0.5 * fbm(s, z, 50, 4, 43));
    let dsp = Math.abs(s - peakS); dsp = Math.min(dsp, CIRC - dsp);
    u += 1.6 * Math.exp(-(dsp * dsp + (z - peakZ) ** 2) / (2 * 230 * 230));
    // the sea: the harbour bay and the open water off the wetland coast are fixed outlets
    let dsb = Math.abs(s - 0.5 * REGION_LEN); dsb = Math.min(dsb, CIRC - dsb);
    const bay = Math.hypot(dsb * 0.7, z + 150) + 380 * fbm(s, z, 50, 3, 61) < 950;
    const dw = Math.min(Math.abs(s - (CIRC - 0.25 * REGION_LEN)), CIRC);
    const off = Math.hypot(dw * 0.8, z - 250) + 300 * fbm(s, z, 50, 3, 63) < 640;
    if ((bay || off) && az < HW - 300) SEA[i] = 1;
    U[i] = u * 0.016;   // metres per unit time at full uplift
    Hc[i] = SEA[i] ? -2 : 5 + 4 * fbm(s, z, 120, 3, 45);
  }
  const K = 0.0005, dt = 250, diff = 0.12, iters = 400;
  const rcv = new Int32Array(CXN * CZN), order = new Int32Array(CXN * CZN), A = new Float32Array(CXN * CZN), dist = new Float32Array(CXN * CZN);
  const hk = new Float32Array(CXN * CZN + 1), hi = new Int32Array(CXN * CZN + 1);
  const done = new Uint8Array(CXN * CZN), lap = new Float32Array(CXN * CZN);
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [-1, 1, 1.4142], [1, -1, 1.4142], [-1, -1, 1.4142]];
  for (let it = 0; it < iters; it++) {
    // drainage tree by priority flood from the sea (handles depressions)
    let hn = 0, on = 0;
    const push = (k: number, i: number) => { let c = ++hn; while (c > 1 && hk[c >> 1] > k) { hk[c] = hk[c >> 1]; hi[c] = hi[c >> 1]; c >>= 1; } hk[c] = k; hi[c] = i; };
    const pop = () => { const r = hi[1], k = hk[hn], i = hi[hn--]; let c = 1; for (;;) { let m = c * 2; if (m > hn) break; if (m < hn && hk[m + 1] < hk[m]) m++; if (hk[m] >= k) break; hk[c] = hk[m]; hi[c] = hi[m]; c = m; } hk[c] = k; hi[c] = i; return r; };
    done.fill(0);
    for (let i = 0; i < Hc.length; i++) if (SEA[i]) { done[i] = 1; rcv[i] = -1; push(Hc[i], i); }
    const lvl = Float32Array.from(Hc);
    while (hn) {
      const i = pop(); order[on++] = i;
      const x = i % CXN, y = (i / CXN) | 0;
      // steepest-descent receiver among already-drained neighbours keeps channels diagonal-aware
      for (const [ox, oy, d] of nb) {
        const yy = y + oy; if (yy < 0 || yy >= CZN) continue;
        const j = cidx(x + ox, yy); if (done[j]) continue;
        done[j] = 1; rcv[j] = i; dist[j] = d * CD;
        lvl[j] = Math.max(Hc[j], lvl[i] + 1e-3); push(lvl[j], j);
      }
    }
    // drainage area
    A.fill(CD * CD);
    for (let k = on - 1; k >= 0; k--) { const i = order[k]; if (rcv[i] >= 0) A[rcv[i]] += A[i]; }
    // uplift and implicit incision, outlets first
    for (let k = 0; k < on; k++) {
      const i = order[k]; if (SEA[i]) continue;
      const r = rcv[i], f = K * Math.sqrt(A[i]) * dt / dist[i];
      const h = Hc[i] + U[i] * dt;
      Hc[i] = (h + f * Hc[r]) / (1 + f);
    }
    // hillslope diffusion
    for (let y = 0; y < CZN; y++) for (let x = 0; x < CXN; x++) {
      const i = y * CXN + x;
      const n = (y > 0 ? Hc[i - CXN] : Hc[i]) + (y < CZN - 1 ? Hc[i + CXN] : Hc[i]) + Hc[cidx(x - 1, y)] + Hc[cidx(x + 1, y)];
      lap[i] = n - 4 * Hc[i];
    }
    for (let i = 0; i < Hc.length; i++) if (!SEA[i]) Hc[i] += diff * lap[i];
    if (it % 80 === 0) { let mx = 0; for (let i = 0; i < Hc.length; i++) mx = Math.max(mx, Hc[i]); log('evolution', it, 'max height', mx.toFixed(0)); }
  }
  SEAC.set(SEA);
  log('landscape evolution');
}

// ---------- 1b. up to 4 m: bicubic, then detail that scales with local relief ----------
const H = new Float32Array(N);
const SEA_F = new Uint8Array(N), DSEA = new Float32Array(N), DLAND = new Float32Array(N);
/** Sea floor deepening with distance from shore; beaches sloping gently up from the waterline. */
function shapeSea() {
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x, s = (x + 0.5) * DX, z = -HW + (y + 0.5) * DX;
    if (SEA_F[i]) H[i] = -(1.2 + 48 * (1 - Math.exp(-DSEA[i] / 260))) + 1.5 * fbm(s, z, 400, 3, 91);
    else H[i] = Math.min(H[i], 0.4 + 0.05 * DLAND[i] + 0.8 * fbm(s, z, 500, 2, 93));
  }
}
{
  const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const cat = (x: number, y: number) => Hc[Math.min(CZN - 1, Math.max(0, y)) * CXN + (((x % CXN) + CXN) % CXN)];
  for (let y = 0; y < NZ; y++) {
    const v = (y + 0.5) / CF - 0.5, iy = Math.floor(v), fy = v - iy;
    for (let x = 0; x < NX; x++) {
      const u = (x + 0.5) / CF - 0.5, ix = Math.floor(u), fx = u - ix;
      const row = (k: number) => cr(cat(ix - 1, iy + k), cat(ix, iy + k), cat(ix + 1, iy + k), cat(ix + 2, iy + k), fx);
      let h = cr(row(-1), row(0), row(1), row(2), fy);
      const s = (x + 0.5) * DX, z = -HW + (y + 0.5) * DX;
      const R = regionAt(s);
      // relief-scaled detail: rough on steep ground, quiet on plains and valley floors
      const relief = Math.min(1, Math.abs(cat(ix + 1, iy) - cat(ix, iy)) / 8 + Math.abs(cat(ix, iy + 1) - cat(ix, iy)) / 8);
      h += (1.5 + 10 * relief) * fbm(s, z, 600, 4, 81) + 3 * relief * ridged(s, z, 1500, 3, 83);
      // canyon country: mesas
      if (R.terrace > 0.01 && R.mesa < 0.01 && h > 15) { const st = 24, q = h / st, fq = q - Math.floor(q); const tq = (Math.floor(q) + ss(0.7, 0.97, fq)) * st; h = h + (tq - h) * R.terrace * 0.85; }
      H[y * NX + x] = h;
    }
  }
  // lake basins where the region asks for them
  const rnd = mulberry(4242);
  for (let k = 0; k < 160; k++) {
    const bs = rnd() * CIRC, bz = (rnd() * 2 - 1) * (HW - 400), br = 90 + rnd() * 240, bd = 6 + rnd() * 16;
    const wgt = regionAt(bs).basins; if (wgt < 0.3) continue;
    const r = Math.ceil(br * 1.4 / DX), cx = Math.floor(bs / DX), cy = Math.floor((bz + HW) / DX);
    for (let y = Math.max(0, cy - r); y <= Math.min(NZ - 1, cy + r); y++) for (let x = cx - r; x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy) * DX / br; if (d >= 1.4) continue;
      H[idx(x, y)] -= wgt * bd * (1 - ss(0.35, 1.4, d));
    }
  }
  // sea mask and distances; the shelf itself is shaped after erosion (section 3b)

  // smooth coastline: bilinear sea fraction from the coarse grid, perturbed by noise, thresholded
  for (let y = 0; y < NZ; y++) {
    const v = Math.min(CZN - 1.001, Math.max(0, (y + 0.5) / CF - 0.5)), iy = Math.floor(v), fy = v - iy;
    for (let x = 0; x < NX; x++) {
      const u = (x + 0.5) / CF - 0.5, ix = Math.floor(u), fx = u - ix;
      const g = (a: number, b: number) => SEAC[b * CXN + (((a % CXN) + CXN) % CXN)];
      const f = (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy;
      SEA_F[y * NX + x] = f + 0.35 * fbm((x + 0.5) * DX, -HW + (y + 0.5) * DX, 700, 3, 95) > 0.5 ? 1 : 0;
    }
  }
  const dist = (inside: (i: number) => boolean) => {
    // two-pass chamfer distance (metres) from cells where inside() is false, wrapping in x
    const d = new Float32Array(N).fill(1e9);
    for (let i = 0; i < N; i++) if (!inside(i)) d[i] = 0;
    const a = DX, b = DX * Math.SQRT2;
    for (let rep = 0; rep < 2; rep++) {
      for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) { const i = y * NX + x; let v = d[i]; v = Math.min(v, d[idx(x - 1, y)] + a); if (y) { v = Math.min(v, d[idx(x, y - 1)] + a, d[idx(x - 1, y - 1)] + b, d[idx(x + 1, y - 1)] + b); } d[i] = v; }
      for (let y = NZ - 1; y >= 0; y--) for (let x = NX - 1; x >= 0; x--) { const i = y * NX + x; let v = d[i]; v = Math.min(v, d[idx(x + 1, y)] + a); if (y < NZ - 1) { v = Math.min(v, d[idx(x, y + 1)] + a, d[idx(x + 1, y + 1)] + b, d[idx(x - 1, y + 1)] + b); } d[i] = v; }
    }
    return d;
  };
  DSEA.set(dist(i => SEA_F[i] === 1)); DLAND.set(dist(i => SEA_F[i] === 0));
  shapeSea();
  log('upsampled to 4 m');
}

// ---------- 2. droplet hydraulic erosion (heights normalised by HS) ----------
{
  const HS = 70;            // metres per erosion height unit
  for (let i = 0; i < N; i++) H[i] /= HS;
  const perCell = +(process.argv[2] || 1);
  const drops = Math.round(N * perCell);
  const rnd = mulberry(99);
  const inertia = 0.06, capF = 4, minCap = 0.01, erodeK = 0.3, depositK = 0.3, evap = 0.012, grav = 4, life = 40, rad = 3;
  // brush
  const bOff: number[][] = [], bW: number[] = [];
  { let sum = 0; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const d = Math.hypot(dx, dy); if (d <= rad) { const w = 1 - d / rad; bOff.push([dx, dy]); bW.push(w); sum += w; } } for (let i = 0; i < bW.length; i++) bW[i] /= sum; }
  const hg = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy;
    const a = H[idx(ix, iy)], b = H[idx(ix + 1, iy)], c = H[idx(ix, iy + 1)], d = H[idx(ix + 1, iy + 1)];
    return [a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v, (b - a) * (1 - v) + (d - c) * v, (c - a) * (1 - u) + (d - b) * u];
  };
  for (let n = 0; n < drops; n++) {
    let x = rnd() * NX, y = 1 + rnd() * (NZ - 3), dx = 0, dy = 0, sp = 1, wat = 1, sed = 0;
    if (SEA_F[idx(Math.floor(x), Math.floor(y))]) continue;
    for (let l = 0; l < life; l++) {
      const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy;
      const [h, gx, gy] = hg(x, y);
      dx = dx * inertia - gx * (1 - inertia); dy = dy * inertia - gy * (1 - inertia);
      const len = Math.hypot(dx, dy); if (len < 1e-9) break;
      dx /= len; dy /= len; x += dx; y += dy;
      if (y < 1 || y >= NZ - 2) break;
      x = ((x % NX) + NX) % NX;
      const dh = hg(x, y)[0] - h;
      if (SEA_F[idx(Math.floor(x), Math.floor(y))]) break;   // reached the sea: the load is carried off to deep water
      const cap = Math.max(-dh * sp * wat * capF, minCap);
      if (sed > cap || dh > 0) {
        const amt = dh > 0 ? Math.min(dh, sed) : (sed - cap) * depositK;
        sed -= amt;
        H[idx(ix, iy)] += amt * (1 - u) * (1 - v); H[idx(ix + 1, iy)] += amt * u * (1 - v);
        H[idx(ix, iy + 1)] += amt * (1 - u) * v; H[idx(ix + 1, iy + 1)] += amt * u * v;
      } else {
        const amt = Math.min((cap - sed) * erodeK, -dh);
        for (let k = 0; k < bW.length; k++) {
          const yy = iy + bOff[k][1]; if (yy < 0 || yy >= NZ) continue;
          const j = idx(ix + bOff[k][0], yy), w = amt * bW[k];
          const take = H[j] < w ? H[j] : w; H[j] -= take; sed += take;
        }
      }
      sp = Math.sqrt(Math.max(0, sp * sp + dh * grav)); wat *= 1 - evap;
    }
    if ((n & 0xFFFFF) === 0 && n) log('erosion', (n / drops * 100).toFixed(0) + '%');
  }
  for (let i = 0; i < N; i++) H[i] *= HS;
  log('erosion done,', drops, 'droplets');
}

// ---------- 3. thermal relaxation (Jacobi, all four directions treated alike) ----------
{
  const talus = 1.1 * DX, dH = new Float32Array(N);
  for (let it = 0; it < 6; it++) {
    dH.fill(0);
    for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
      const i = y * NX + x;
      for (const n of [idx(x + 1, y), y < NZ - 1 ? i + NX : -1]) {
        if (n < 0) continue;
        const d = H[i] - H[n]; if (Math.abs(d) <= talus) continue;
        const m = (Math.abs(d) - talus) * 0.125 * Math.sign(d); dH[i] -= m; dH[n] += m;
      }
    }
    for (let i = 0; i < N; i++) H[i] += dH[i];
  }
  shapeSea();
  log('thermal, sea shaped');
}

// ---------- 3b. canyon country: cliffed mesas, buttes and slot canyons ----------
// Shaped after erosion and thermal relaxation, which would round any cliff off. The eroded
// height E is remapped monotonically into strata: each band of E becomes a talus slope, a near
// vertical cliff and a flat cap rock, with the relief amplified. Monotone in E, so the drainage
// the erosion carved survives: valleys stay valleys and lead out between the mesas. Cliffs follow
// E's contours, so mesas wind along the old valleys like real dissected plateaus.
{
  const S_E = 44, S_H = 88, STEPS = 3;          // band of E (m) -> height of one stratum (m)
  const F0 = 0.45, F1 = 0.5, TAL = 0.22, CAP = 0.95;
  const profile = (f: number) => {               // one stratum, f in [0, 1)
    if (f < F0) return TAL * Math.pow(f / F0, 1.8);               // talus, steepening to the cliff foot
    if (f < F1) return TAL + (CAP - TAL) * (f - F0) / (F1 - F0);  // the cliff
    return CAP + (1 - CAP) * (f - F1) / (1 - F1);                 // cap rock, nearly flat
  };
  // a slot canyon's floor: from the cliff foot it climbs back up through the cap to its far end,
  // so it is deepest where it opens onto the stratum below and drains (monotone in E as well);
  // a walkable way up onto the mesa
  const slotFloor = (f: number) => TAL + (CAP - TAL) * Math.pow(Math.max(0, f - F0) / (1 - F0), 1.4);
  let n = 0, eMin = 1e9, eMax = -1e9, eSum = 0, hMax = -1e9;
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x, s = (x + 0.5) * DX, z = -HW + (y + 0.5) * DX;
    const w = regionAt(s + 420 * fbm(s, z, 24, 3, 7)).mesa;
    if (w < 0.01 || SEA_F[i]) continue;
    const E = H[i];
    // strata tilt and warp a little, so cliff bands are not one altitude across the region
    const base = 55 + 18 * fbm(s, z, 10, 2, 201);
    const q = (E - base) / S_E;
    let g = E;
    if (q > 0) {
      const k = Math.floor(q), f = q - k;
      // above the top stratum the lift fades out over 400 m (slowly enough to stay monotone), so
      // mountains at the region's edge keep their own height
      if (k >= STEPS) { const top = base + STEPS * S_E; g = E + STEPS * (S_H - S_E) * (1 - ss(top, top + 400, E)); }
      else {
        g = base + S_H * (k + profile(f));
        const nl = gnoiseAbs(s, z), wid = 0.02 + 0.014 * (0.5 + 0.5 * fbm(s, z, 140, 2, 211));
        const on = ss(-0.1, 0.25, fbm(s, z, 30, 2, 213));
        if (f > F0 && nl < wid * 1.6 && on > 0) {
          const t = (1 - ss(wid * 0.7, wid * 1.6, nl)) * on;
          g = g + (base + S_H * (k + slotFloor(f)) - g) * t;
        }
      }
    }
    H[i] = E + (g - E) * w;
    n++; eMin = Math.min(eMin, E); eMax = Math.max(eMax, E); eSum += E; hMax = Math.max(hMax, H[i]);
  }
  log(`canyon country: ${n} cells, E ${eMin.toFixed(0)}..${eMax.toFixed(0)} mean ${(eSum / n).toFixed(0)}, new max ${hMax.toFixed(0)}`);
}

// ---------- 4. priority-flood: lakes and the drainage tree ----------
const FILL = new Float32Array(N), RCV = new Int32Array(N).fill(-1), ORDER = new Int32Array(N), CUT = new Uint8Array(N);
{
  // binary min-heap over (level, index)
  const hk = new Float32Array(N + 1), hi = new Int32Array(N + 1); let hn = 0;
  const push = (k: number, i: number) => { let c = ++hn; while (c > 1 && hk[c >> 1] > k) { hk[c] = hk[c >> 1]; hi[c] = hi[c >> 1]; c >>= 1; } hk[c] = k; hi[c] = i; };
  const pop = () => { const r = hi[1], k = hk[hn], i = hi[hn--]; let c = 1; for (;;) { let m = c * 2; if (m > hn) break; if (m < hn && hk[m + 1] < hk[m]) m++; if (hk[m] >= k) break; hk[c] = hk[m]; hi[c] = hi[m]; c = m; } hk[c] = k; hi[c] = i; return r; };
  const done = new Uint8Array(N);
  let seeds = 0;
  for (let i = 0; i < N; i++) if (H[i] < 0) { FILL[i] = 0; done[i] = 1; push(0, i); seeds++; }
  if (!seeds) { let m = 0; for (let i = 1; i < N; i++) if (H[i] < H[m]) m = i; FILL[m] = H[m]; done[m] = 1; push(H[m], m); log('warning: no sea; draining to the lowest cell', H[m].toFixed(1)); }
  log('sea cells', seeds);
  let on = 0;
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  while (hn) {
    const i = pop(); ORDER[on++] = i;
    const x = i % NX, y = (i / NX) | 0;
    for (const [ox, oy] of nb) {
      const yy = y + oy; if (yy < 0 || yy >= NZ) continue;
      const j = idx(x + ox, yy); if (done[j]) continue;
      done[j] = 1; RCV[j] = i;
      if (H[j] >= FILL[i]) FILL[j] = H[j];
      else {
        // j lies in a depression. Breach (cut the outlet down) when the cut is shallow
        // enough for the region; otherwise fill it and let it become a lake.
        const R = regionAt((x + ox + 0.5) * DX);
        // canyon country drains its hollows through slot canyons cut into the rock (section 5)
        const maxCut = R.mesa > 0.5 ? 300 : R.basins > 0.5 ? 0 : (R.cold > 0.5 ? 4 : 12);
        if (FILL[i] - H[j] <= maxCut) {
          FILL[j] = H[j];
          let p = i, lvl = H[j] - 1e-3;
          while (p >= 0 && FILL[p] > lvl) { FILL[p] = lvl; CUT[p] = 1; lvl -= 1e-3; p = RCV[p]; }
        } else FILL[j] = FILL[i] + 1e-4;
      }
      push(FILL[j], j);
    }
  }
  if (on !== N) log('warning: unreached cells', N - on);
  log('priority flood');
}

// ---------- 5. flow accumulation, rivers, water surface ----------
const ACC = new Float32Array(N).fill(1);
for (let k = N - 1; k >= 0; k--) { const i = ORDER[k]; if (RCV[i] >= 0) ACC[RCV[i]] += ACC[i]; }
const W = new Float32Array(N);          // water surface; below ground where dry
const LAKE_MIN = 0.6, basin = new Uint8Array(N), A0 = 0.35e6 / (DX * DX);
{
  // cut outlets become gorges with walls no steeper than about 35 degrees; in canyon country
  // they are slot canyons, narrow with near-vertical walls
  let cut = 0;
  const Z = Float32Array.from(H);
  for (let i = 0; i < N; i++) {
    if (!CUT[i] || FILL[i] >= H[i] - 0.2) continue;
    cut++;
    const x = i % NX, y = (i / NX) | 0, depth = H[i] - FILL[i];
    const wall = (0.7 + 4 * regionAt((x + 0.5) * DX).mesa) * DX, r = Math.min(10, Math.ceil(depth / wall) + 1);
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      const yy = y + oy; if (yy < 0 || yy >= NZ) continue;
      const j = idx(x + ox, yy), lim = FILL[i] + Math.hypot(ox, oy) * wall;
      if (Z[j] > lim) Z[j] = lim;
    }
  }
  H.set(Z);
  let lakeCells = 0;
  for (let i = 0; i < N; i++) {
    if (H[i] < 0) W[i] = 0;
    else if (FILL[i] - H[i] > LAKE_MIN) { W[i] = FILL[i]; basin[i] = 1; lakeCells++; }
    else W[i] = H[i] - 3;
  }
  log('breached cells', cut, 'lakes', (lakeCells * DX * DX / 1e6).toFixed(2) + ' km^2');
}
{
  const carve = new Float32Array(N), wl = new Float32Array(N).fill(-1e9);
  let rivers = 0;
  for (let i = 0; i < N; i++) {
    if (ACC[i] < A0 || W[i] >= H[i] - 0.01) continue;
    rivers++;
    const q = Math.log2(ACC[i] / A0);
    const depth = Math.min(4.5, 1.2 + 0.7 * q), rad = Math.min(6, 0.8 + 0.55 * q);
    const x = i % NX, y = (i / NX) | 0, r = Math.ceil(rad);
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      const yy = y + oy; if (yy < 1 || yy >= NZ - 1) continue;
      const d = Math.hypot(ox, oy) / rad; if (d > 1.5) continue;
      const j = idx(x + ox, yy);
      const c = depth * (1 - ss(0.6, 1.5, d));
      if (c > carve[j]) carve[j] = c;
      if (d < 1.0) wl[j] = Math.max(wl[j], H[i] - 0.25 * depth);
    }
  }
  for (let i = 0; i < N; i++) { if (carve[i] > 0) H[i] -= carve[i]; if (wl[i] > -1e8 && wl[i] > H[i] + 0.05 && wl[i] > W[i]) W[i] = wl[i]; }
  // no stream surface on a cliff face: the river stops at the lip and goes on in the pool below
  // (the game hangs a waterfall between them); a height map cannot hold a falling sheet
  let falls = 0;
  for (let y = 1; y < NZ - 1; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x; if (wl[i] < -1e8 || W[i] <= H[i]) continue;
    let drop = 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) drop = Math.max(drop, Math.abs(H[idx(x + ox, y + oy)] - H[i]));
    if (drop > 1.6 * DX && FILL[i] - H[i] < LAKE_MIN) { W[i] = H[i] - 3; falls++; }
  }
  log('rivers: cells on a stream', rivers, 'dried on cliff faces', falls);
}

// ---------- 5b. town sites: chosen from the terrain to suit each culture, then levelled ----------
const SITES: TownSite[] = [];
{
  const near = (i: number, rad: number, test: (j: number) => boolean) => {
    const x = i % NX, y = (i / NX) | 0, r = Math.ceil(rad / DX);
    for (let oy = -r; oy <= r; oy += 2) for (let ox = -r; ox <= r; ox += 2) {
      const yy = y + oy; if (yy < 0 || yy >= NZ || ox * ox + oy * oy > r * r) continue;
      if (test(idx(x + ox, yy))) return true;
    }
    return false;
  };
  const slopeAt = (i: number) => { const x = i % NX, y = (i / NX) | 0; return Math.hypot(H[idx(x + 2, y)] - H[idx(x - 2, y)], H[Math.min(NZ - 1, y + 2) * NX + x] - H[Math.max(0, y - 2) * NX + x]) / (4 * DX); };
  const wet = (j: number) => W[j] > H[j] + 0.3;
  for (const T of TOWNS) {
    let best = -1e9, bi = -1;
    const s0 = T.region * REGION_LEN;
    for (let s = s0 + 0.15 * REGION_LEN; s < s0 + 0.85 * REGION_LEN; s += 24) for (let z = -HW + 320; z <= HW - 320; z += 24) {
      const i = idx(Math.floor(s / DX), Math.floor((z + HW) / DX));
      const h = H[i], sl = slopeAt(i);
      if (wet(i) || h < 0.8) continue;
      let sc = -sl * 40 - Math.abs(z) * 0.002;
      switch (T.kind) {
        case 'coast': sc += (near(i, 120, j => H[j] < -1) ? 30 : -100) + (h < 12 ? 10 : -h); break;
        case 'river': sc += (near(i, 90, j => wet(j) && ACC[j] > 2e4) ? 30 : -60) + (h < 60 ? 5 : -h * 0.2); break;
        case 'lake': sc += (near(i, 100, j => wet(j) && H[j] > 0 && ACC[j] < 4e4) ? 30 : -80); break;
        case 'marsh': sc += (near(i, 140, j => wet(j)) ? 20 : -40) - Math.abs(h - 2.5) * 3; break;
        case 'meadow': sc += -Math.abs(h - 260) * 0.08 - (sl > 0.12 ? 30 : 0); break;
        case 'cliff': sc += (near(i, T.radius * 0.45, j => slopeAt(j) > 1.5 && H[j] > h + 30) ? 45 : -40) + (near(i, T.radius * 0.9, j => H[j] > h + 100) ? 15 : 0); break;   // at the foot of stepped cliffs
        case 'forest': sc += -Math.abs(h - 70) * 0.05; break;
        case 'machine': sc += -Math.abs(h - 50) * 0.05; break;
      }
      if (sc > best) { best = sc; bi = i; }
    }
    const x = bi % NX, y = (bi / NX) | 0, r = T.radius;
    // level the plot: the weighted mean height of its core, blended out to the edge
    let sum = 0, wsum = 0;
    const rc = Math.ceil(r / DX);
    for (let oy = -rc; oy <= rc; oy++) for (let ox = -rc; ox <= rc; ox++) { const yy = y + oy; if (yy < 0 || yy >= NZ) continue; const d = Math.hypot(ox, oy) * DX; if (d > r * (T.kind === 'cliff' ? 0.2 : 0.6)) continue; const j = idx(x + ox, yy); if (wet(j)) continue; sum += H[j]; wsum++; }
    const level = Math.max(1.5, sum / Math.max(1, wsum));
    // a canyon town climbs the cliffs on several levels: only its square at the foot is levelled
    const lr = T.kind === 'cliff' ? 0.3 : 1;
    for (let oy = -Math.ceil(rc * 1.4); oy <= Math.ceil(rc * 1.4); oy++) for (let ox = -Math.ceil(rc * 1.4); ox <= Math.ceil(rc * 1.4); ox++) {
      const yy = y + oy; if (yy < 0 || yy >= NZ) continue;
      const d = Math.hypot(ox, oy) * DX, j = idx(x + ox, yy);
      const wasWet = wet(j);
      if (wasWet && d > r * 0.5) continue;                  // the shore and the lake stay as they are
      const t = 1 - ss(r * 0.75 * lr, r * 1.4 * lr, d);
      H[j] = H[j] + (level - H[j]) * t * (wasWet ? 0.5 : 1);
      // dry ground stays dry (its hidden water level follows the new surface); levelled lake bed dries
      if (!wasWet || (H[j] > W[j] - 0.2 && t > 0.9)) W[j] = H[j] - 3;
    }
    SITES.push({ name: T.name, s: (x + 0.5) * DX, z: -HW + (y + 0.5) * DX, h: level, r, kind: T.kind });
    log(`town ${T.name.padEnd(12)} s ${((x + 0.5) * DX).toFixed(0).padStart(6)} z ${(-HW + (y + 0.5) * DX).toFixed(0).padStart(6)} h ${level.toFixed(1)}`);
  }
}

// ---------- 6. write ----------
fs.mkdirSync('src/assets', { recursive: true });
const atlas = surveyAtlas(NX, NZ, DX, H, W, basin, RCV, ORDER, ACC, A0);
fs.writeFileSync('src/assets/atlas.json', JSON.stringify(atlas, null, 2) + '\n');
// heights: quantised to u16, then planar prediction (left + up - upleft) so the residuals are small;
// stored as low bytes then high bytes, which deflate compresses much better than interleaved
const quant = (v: number) => Math.max(1, Math.min(65535, Math.round((v - H_MIN) / H_SCALE)));
const enc16 = (q: Uint16Array) => {
  const lo = new Uint8Array(N), hi = new Uint8Array(N);
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x;
    const l = x ? q[i - 1] : 0, u = y ? q[i - NX] : 0, ul = x && y ? q[i - NX - 1] : 0;
    const r = (q[i] - (l + u - ul)) & 0xFFFF; lo[i] = r & 255; hi[i] = r >> 8;
  }
  return Buffer.concat([Buffer.from(lo.buffer), Buffer.from(hi.buffer)]);
};
const qH = new Uint16Array(N), qW = new Uint16Array(N);
for (let i = 0; i < N; i++) { qH[i] = quant(H[i]); qW[i] = W[i] > H[i] + 0.02 ? quant(W[i]) : 0; }
const flow = new Uint8Array(N); for (let i = 0; i < N; i++) flow[i] = Math.min(255, Math.round(Math.log2(ACC[i]) * 12));
const header = Buffer.from(JSON.stringify({ v: 3, NX, NZ, DX, H_MIN, H_SCALE, coding: 'planar-u16-split', water0: 'dry', sections: ['height', 'water', 'flow'], towns: SITES }));
const raw = Buffer.concat([Buffer.from(new Uint32Array([header.length]).buffer), header, enc16(qH), enc16(qW), Buffer.from(flow.buffer)]);
const z = zlib.deflateSync(raw, { level: 9 });
fs.writeFileSync('src/assets/world.bin', z);
log('wrote src/assets/world.bin', (z.length / 1e6).toFixed(2), 'MB (raw', (raw.length / 1e6).toFixed(1), 'MB)');

// ---------- 7. previews ----------
{
  const sharp = (await import('sharp')).default;
  const img = Buffer.alloc(N * 3);
  let hmin = 1e9, hmax = -1e9, water = 0;
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x, h = H[i]; hmin = Math.min(hmin, h); hmax = Math.max(hmax, h);
    const gx = (H[idx(x + 1, y)] - H[idx(x - 1, y)]) / (2 * DX), gy = (H[i + (y < NZ - 1 ? NX : 0)] - H[i - (y > 0 ? NX : 0)]) / (2 * DX);
    const shade = Math.max(0.25, Math.min(1.4, 0.9 + (-gx * 0.6 - gy * 0.4) * 1.2));
    const R = regionAt((x + 0.5) * DX);
    let c: number[];
    if (W[i] > H[i]) { water++; const d = Math.min(1, (W[i] - H[i]) / 25); c = [30 - 20 * d, 110 - 60 * d, 140 - 40 * d]; }
    else if (h > 420 + 200 * (1 - R.cold)) c = [235, 238, 242];
    else if (Math.hypot(gx, gy) > 0.9) c = [120, 110, 100];
    else { const t = Math.min(1, h / 400); c = R.arid > 0.6 ? [190 - 30 * t, 110 - 10 * t, 70] : [70 + 90 * t + 60 * R.arid, 110 + 30 * t, 55 + 40 * t]; }
    const o = i * 3; img[o] = Math.min(255, c[0] * shade); img[o + 1] = Math.min(255, c[1] * shade); img[o + 2] = Math.min(255, c[2] * shade);
  }
  for (const t of SITES) {
    const cx = Math.floor(t.s / DX), cy = Math.floor((t.z + HW) / DX), r = Math.ceil(t.r / DX);
    for (let a = 0; a < 360; a += 1) { const x = cx + Math.round(Math.cos(a * Math.PI / 180) * r), y = cy + Math.round(Math.sin(a * Math.PI / 180) * r); if (y < 0 || y >= NZ) continue; const o = idx(x, y) * 3; img[o] = 217; img[o + 1] = 119; img[o + 2] = 87; }
  }
  fs.mkdirSync('captures/bake', { recursive: true });
  // the strip in four rows of 6 km each
  const rows = [];
  for (let k = 0; k < 4; k++) rows.push({ input: await sharp(img, { raw: { width: NX, height: NZ, channels: 3 } }).extract({ left: k * (NX / 4), top: 0, width: NX / 4, height: NZ }).png().toBuffer(), left: 0, top: k * (NZ + 10) });
  await sharp({ create: { width: NX / 4, height: 4 * (NZ + 10), channels: 3, background: '#141413' } }).composite(rows).png().toFile('captures/bake/map.png');
  log(`preview captures/bake/map.png  height ${hmin.toFixed(0)}..${hmax.toFixed(0)} m, water ${(water / N * 100).toFixed(1)}%`);
}
