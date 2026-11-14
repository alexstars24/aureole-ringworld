// WGSL for the sky (stars, the lensed black hole Erebus and its accretion disk)
// and the ring's air (a cylinder of air held in by the rim walls), used through
// TSL wgslFn. World frame: ring axis = Z, floor at radius R, up points toward the axis.
import { R, HW, WALL_H, WALL_T, SUN_TILT } from '../ring/const.ts';

const f = (x: number) => { const s = String(+x.toFixed(7)); return /[.e]/.test(s) ? s : s + '.0'; };

// accretion disk orientation in the sky frame (black hole along +X tilted by SUN_TILT)
const bh = [Math.cos(SUN_TILT), 0, Math.sin(SUN_TILT)];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]); return a.map(v => v / l); };
const e1 = [0, 1, 0], e2 = cross(bh, e1), inc = 81 * Math.PI / 180, tau = 24 * Math.PI / 180;
const nd = norm(bh.map((v, i) => v * Math.cos(inc) + (e2[i] * Math.cos(tau) + e1[i] * Math.sin(tau)) * Math.sin(inc)));
const xd = norm(cross(nd, bh)), yd = cross(nd, xd);
const v3 = (a: number[]) => `vec3f(${a.map(f).join(', ')})`;

export const COMMON = `
const RR: f32 = ${f(R)};
const HW: f32 = ${f(HW)};
const WALL_H: f32 = ${f(WALL_H)};
const WALL_T: f32 = ${f(WALL_T)};
const PI: f32 = 3.14159265;
fn sstep(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
fn hash2(c: vec2i, s: u32) -> u32 {
  var x = bitcast<u32>(c.x) * 0x9E3779B1u + bitcast<u32>(c.y) * 0x85EBCA77u + s * 0xC2B2AE3Du;
  x ^= x >> 15u; x *= 0x2C1B3C6Du; x ^= x >> 12u; x *= 0x297A2D39u; x ^= x >> 15u; return x;
}
fn h01(h: u32) -> f32 { return f32(h & 0xFFFFFFu) * (1.0 / 16777215.0); }
// Fraction of the light reaching world point P along direction L: blocked where the ray leaves
// the cylinder through the floor/hull within the band. Soft edges grow with distance.
fn ringShadow(P: vec3f, L: vec3f) -> f32 {
  var lit = 1.0;
  let a = dot(L.xy, L.xy); let b = dot(P.xy, L.xy); let c = dot(P.xy, P.xy) - RR * RR;
  let disc = b * b - a * c;
  if (a > 1e-9 && disc > 0.0) {
    // where the ray leaves the cylinder: the far side's floor at noon, the ground right here at night
    let t1 = (-b + sqrt(disc)) / a;
    if (t1 > -1.0) { let pw = max(t1, 0.0) * 0.012 + 2.0; lit = min(lit, sstep(-pw, pw, abs(P.z + t1 * L.z) - (HW + WALL_T))); }
  }
  // the rim walls are glass: they do not block the light
  return lit;
}
`;

const BHD = 60, RIN = 3, ROUT = 11.5;
export const SKY = `
fn starTint(t: f32) -> vec3f {
  if (t < 0.25) { return mix(vec3f(0.62, 0.74, 1.0), vec3f(0.9, 0.94, 1.0), t * 4.0); }
  if (t < 0.7) { return mix(vec3f(0.9, 0.94, 1.0), vec3f(1.0, 0.93, 0.78), (t - 0.25) / 0.45); }
  return mix(vec3f(1.0, 0.93, 0.78), vec3f(1.0, 0.66, 0.42), (t - 0.7) / 0.3);
}
fn stars(d: vec3f, px: f32) -> vec3f {
  let a = abs(d); var uv: vec2f; var face: i32;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = select(1, 0, d.x > 0.0); }
  else if (a.y >= a.z) { uv = d.xz / a.y; face = select(3, 2, d.y > 0.0); }
  else { uv = d.xy / a.z; face = select(5, 4, d.z > 0.0); }
  let lat = dot(d, vec3f(0.469, -0.625, 0.625));
  let band = exp(-lat * lat / 0.03);
  var col = vec3f(0.0);
  for (var k = 0; k < 2; k++) {
    let N = select(40.0, 14.0, k == 0);
    let q = (uv * 0.5 + 0.5) * N; let ip = floor(q); let fr = q - ip;
    let hs = hash2(vec2i(ip) + vec2i(face * 4099, k * 131), 77u);
    let h2 = hash2(vec2i(ip) + vec2i(k * 57, face * 977), 91u);
    var m = h01(h2);
    let thr = select(0.78 - 0.3 * band, 0.5, k == 0);
    if (m < thr) { continue; }
    m = (m - thr) / (1.0 - thr);
    let sp = 0.12 + 0.76 * vec2f(f32(hs & 0xFFFFu), f32(hs >> 16u)) / 65535.0;
    let bright = select(0.04 + 0.12 * m, 0.12 + 0.9 * m * m * m, k == 0);
    let dd = length(fr - sp) * 2.0 / N;
    let sz = max(px * 1.4, 0.0006) * select(1.0, 1.0 + 0.5 * m, k == 0);
    col += mix(vec3f(1.0), starTint(h01(h2 >> 7u)), 0.4) * bright * exp(-dd * dd / (sz * sz));
  }
  return col + vec3f(0.55, 0.62, 0.80) * band * 0.004;
}
fn pvn(q: vec2f, wx: i32) -> f32 {
  let ip = floor(q); let fr = q - ip; let c = vec2i(ip); let u = fr * fr * (3.0 - 2.0 * fr);
  let x0 = ((c.x % wx) + wx) % wx; let x1 = (x0 + 1) % wx;
  return mix(mix(h01(hash2(vec2i(x0, c.y), 5u)), h01(hash2(vec2i(x1, c.y), 5u)), u.x),
             mix(h01(hash2(vec2i(x0, c.y + 1), 5u)), h01(hash2(vec2i(x1, c.y + 1), 5u)), u.x), u.y);
}
fn diskTex(r: f32, ang: f32) -> f32 {
  let a = ang / (2.0 * PI);
  return pvn(vec2f(a * 14.0, r * 1.7), 14) * 0.5 + pvn(vec2f(a * 40.0, r * 4.3 + 9.0), 40) * 0.3 + pvn(vec2f(a * 96.0, r * 11.0 + 3.0), 96) * 0.2;
}
fn diskRamp(t0: f32) -> vec3f {
  let t = clamp(t0, 0.0, 1.4);
  if (t < 0.3) { return mix(vec3f(0.45, 0.06, 0.008), vec3f(1.0, 0.33, 0.07), t / 0.3); }
  if (t < 0.7) { return mix(vec3f(1.0, 0.33, 0.07), vec3f(1.0, 0.70, 0.36), (t - 0.3) / 0.4); }
  return mix(vec3f(1.0, 0.70, 0.36), vec3f(1.0, 0.95, 0.88), min(1.0, (t - 0.7) / 0.5));
}
fn diskSample(hit: vec3f, vel: vec3f, time: f32) -> vec4f {
  let xl = vec3f(dot(${v3(xd)}, hit), dot(${v3(yd)}, hit), dot(${v3(nd)}, hit));
  let r = length(xl.xy);
  if (r < ${f(RIN)} || r > ${f(ROUT)}) { return vec4f(0.0); }
  let ang = atan2(xl.y, xl.x);
  let om = 0.55 * pow(r / ${f(RIN)}, -1.5);
  let T = 46.0;
  let p1 = fract(time / T); let p2 = fract(time / T + 0.5);
  let tex = diskTex(r, ang + om * (p1 - 0.5) * T) * (1.0 - abs(2.0 * p1 - 1.0)) + diskTex(r, ang + om * (p2 - 0.5) * T + 2.4) * (1.0 - abs(2.0 * p2 - 1.0));
  let bands = 0.72 + 0.28 * sin(r * 6.5 + tex * 5.0);
  let tt = pow(${f(RIN)} / r, 0.75);
  let I = pow(tt, 3.0) * (0.35 + 1.1 * tex) * bands * sstep(${f(RIN)}, ${f(RIN + 0.35)}, r) * sstep(${f(ROUT)}, ${f(ROUT * 0.62)}, r);
  let vdir = normalize(cross(${v3(nd)}, hit));
  let beta = sqrt(0.5 / r);
  let dop = sqrt(1.0 - beta * beta) / (1.0 - beta * dot(vdir, -normalize(vel)));
  let shift = dop * sqrt(1.0 - 1.0 / r);
  let c = diskRamp(tt * shift * 1.15) * I * pow(shift, 3.0) * 8.5;   // was 34: the glare drowned the ring's lit and dark sides
  let al = clamp(I * 5.0, 0.0, 1.0) * 0.94;
  return vec4f(c * al, al);
}
// Sky radiance along world direction dir at sky angle phi (the sky turns about the ring axis).
fn skyRadiance(dir: vec3f, phi: f32, time: f32, px: f32) -> vec3f {
  let cp = cos(phi); let sp = sin(phi);
  let v = vec3f(cp * dir.x + sp * dir.y, -sp * dir.x + cp * dir.y, dir.z);   // world -> sky frame
  let BH = ${v3(bh)};
  let cosp = dot(v, BH);
  let sinp = sqrt(max(1.0 - cosp * cosp, 0.0));
  let b = ${f(BHD)} * sinp;
  let n = normalize(BH - v * cosp + 1e-9);
  let alpha = (1.0 + cosp) / max(b, 1e-3) * (1.0 + 1.47 * (1.0 + cosp) * 0.5 / max(b, 1e-3));
  let vWeak = normalize(v * cos(alpha) + n * sin(alpha));
  if (cosp < 0.0 || b > 15.0) { return stars(vWeak, px); }
  var x = -BH * ${f(BHD)}; var vel = v;
  let cx = cross(x, vel); let h2 = dot(cx, cx);
  var col = vec3f(0.0); var A = 0.0; var captured = false;
  for (var i = 0; i < 150; i++) {
    let r2 = dot(x, x);
    if (r2 < 1.0) { captured = true; break; }
    if (r2 > ${f((BHD + 1) ** 2)} && dot(x, vel) > 0.0) { break; }
    let r = sqrt(r2);
    let dt = select(0.16 * r, 0.07 * r, r < 9.0);
    vel += -1.5 * h2 * x / (r2 * r2 * r) * dt;
    let xn = x + vel * dt;
    let z0 = dot(${v3(nd)}, x); let z1 = dot(${v3(nd)}, xn);
    if (z0 * z1 < 0.0 && A < 0.99) {
      let ds = diskSample(mix(x, xn, z0 / (z0 - z1)), vel, time);
      col += (1.0 - A) * ds.rgb; A += (1.0 - A) * ds.a;
    }
    x = xn;
  }
  if (!captured) { col += (1.0 - A) * stars(normalize(mix(normalize(vel), vWeak, sstep(12.5, 15.0, b))), px); }
  return col;
}
`;

// Air: uniform density inside the cylinder r < R between the walls. Returns inscattered
// radiance (rgb) and mean transmittance (a) along the ray from ro, length tmax.
export const ATMO = `
fn atmosphere(ro: vec3f, rd: vec3f, tmax: f32, sun: vec3f, sunE: f32, jit: f32) -> vec4f {
  // ray segment inside the cylinder
  let a = dot(rd.xy, rd.xy); let b = dot(ro.xy, rd.xy); let c = dot(ro.xy, ro.xy) - RR * RR;
  let disc = b * b - a * c;
  if (disc <= 0.0 || a < 1e-12) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let sq = sqrt(disc);
  var t0 = max((-b - sq) / a, 0.0); var t1 = min((-b + sq) / a, tmax);
  // between the walls (air spills a little over their tops)
  if (abs(rd.z) > 1e-6) {
    let za = (-HW - ro.z) / rd.z; let zb = (HW - ro.z) / rd.z;
    t0 = max(t0, min(za, zb)); t1 = min(t1, max(za, zb));
  } else if (abs(ro.z) > HW) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  if (t1 <= t0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  // thinner than Earth's air at sea level (the Veil holds a lower pressure): across the ring,
  // 9.5 km of air, the far side keeps its shapes instead of drowning in blue
  let sR = vec3f(5.8e-6, 13.5e-6, 33.1e-6) * 0.6;
  let sM = 1.8e-6;
  let mu = dot(rd, sun);
  let phR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
  let g = 0.78; let phM = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  let ext = sR + vec3f(sM * 1.1);
  let n = 8;
  let dt = (t1 - t0) / f32(n);
  var S = vec3f(0.0); var T = vec3f(1.0);
  let Ts = exp(-ext * dt);
  for (var i = 0; i < n; i++) {
    let P = ro + rd * (t0 + (f32(i) + jit) * dt);
    let lit = ringShadow(P, sun);
    // light from the sunlit arch across the ring keeps the night side faintly blue
    let scat = (sR * phR + vec3f(sM * phM)) * sunE * lit + sR * sunE * 0.014;
    S += T * scat * (1.0 - Ts) / ext;
    T *= Ts;
  }
  return vec4f(S, dot(T, vec3f(0.3333)));
}
`;
