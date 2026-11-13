// Sky radiance: sparse pale stars and the lensed black hole Erebus with its
// accretion disk. Milestone 1 port of v1; milestone 4 replaces the per-pixel
// geodesic with a precomputed deflection table.
const BHD: f32 = 60.0;
const RIN: f32 = 3.0;
const ROUT: f32 = 11.5;
const GALN: vec3f = vec3f(0.469, -0.625, 0.625);   // normal of the galactic plane

fn hash3(c: vec3i) -> u32 {
  var x = bitcast<u32>(c.x) * 0x9E3779B1u + bitcast<u32>(c.y) * 0x85EBCA77u + bitcast<u32>(c.z) * 0xC2B2AE3Du;
  x ^= x >> 15u; x *= 0x2C1B3C6Du; x ^= x >> 12u; x *= 0x297A2D39u; x ^= x >> 15u; return x;
}
fn vn3(p: vec3f) -> f32 {
  let ip = floor(p); let f = p - ip; let c = vec3i(ip);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h01(hash3(c)), h01(hash3(c + vec3i(1, 0, 0))), u.x), mix(h01(hash3(c + vec3i(0, 1, 0))), h01(hash3(c + vec3i(1, 1, 0))), u.x), u.y),
             mix(mix(h01(hash3(c + vec3i(0, 0, 1))), h01(hash3(c + vec3i(1, 0, 1))), u.x), mix(h01(hash3(c + vec3i(0, 1, 1))), h01(hash3(c + vec3i(1, 1, 1))), u.x), u.y), u.z);
}
fn fbm3(p0: vec3f) -> f32 { var p = p0; var s = 0.0; var a = 0.5; for (var i = 0; i < 5; i++) { s += a * vn3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
fn starTint(t: f32) -> vec3f {
  if (t < 0.25) { return mix(vec3f(0.62, 0.74, 1.0), vec3f(0.9, 0.94, 1.0), t * 4.0); }
  if (t < 0.7) { return mix(vec3f(0.9, 0.94, 1.0), vec3f(1.0, 0.93, 0.78), (t - 0.25) / 0.45); }
  return mix(vec3f(1.0, 0.93, 0.78), vec3f(1.0, 0.66, 0.42), (t - 0.7) / 0.3);
}
fn stars(d: vec3f) -> vec3f {
  // deliberately sparse: a few pale points and the faintest trace of a galactic band
  let a = abs(d); var uv: vec2f; var face: i32;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = select(1, 0, d.x > 0.0); }
  else if (a.y >= a.z) { uv = d.xz / a.y; face = select(3, 2, d.y > 0.0); }
  else { uv = d.xy / a.z; face = select(5, 4, d.z > 0.0); }
  let lat = dot(d, GALN);
  let band = exp(-lat * lat / 0.03);
  var col = vec3f(0.0);
  for (var k = 0; k < 2; k++) {
    let N = select(34.0, 13.0, k == 0);
    let q = (uv * 0.5 + 0.5) * N; let ip = floor(q); let f = q - ip;
    let hs = hash2(vec2i(ip) + vec2i(face * 4099, k * 131), 77u);
    let h2 = hash2(vec2i(ip) + vec2i(k * 57, face * 977), 91u);
    var m = h01(h2);
    let thr = select(0.80 - 0.25 * band, 0.5, k == 0);
    if (m < thr) { continue; }
    m = (m - thr) / (1.0 - thr);
    let sp = 0.12 + 0.76 * vec2f(f32(hs & 0xFFFFu), f32(hs >> 16u)) / 65535.0;
    let bright = select(0.035 + 0.10 * m, 0.10 + 0.75 * m * m * m, k == 0);
    let dd = length(f - sp) * 2.0 / N;
    let sz = max(F.pixAng * 1.05, 0.0007) * select(1.0, 1.0 + 0.5 * m, k == 0);
    let I = bright * exp(-dd * dd / (sz * sz));
    col += mix(vec3f(1.0), starTint(h01(h2 >> 7u)), 0.35) * I;
  }
  let n1 = fbm3(d * 3.1 + 11.0);
  col += vec3f(0.55, 0.62, 0.80) * band * (0.3 + 0.7 * n1) * 0.0035;
  return col;
}
// periodic value noise for the accretion disk (x wraps every wx cells)
fn pvn(q: vec2f, wx: i32) -> f32 {
  let ip = floor(q); let f = q - ip; let c = vec2i(ip); let u = f * f * (3.0 - 2.0 * f);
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
fn diskNormal() -> vec3f { return vec3f(F.diskM[0][2], F.diskM[1][2], F.diskM[2][2]); }
fn diskSample(hit: vec3f, vel: vec3f) -> vec4f {
  let xl = F.diskM * hit;
  let r = length(xl.xy);
  if (r < RIN || r > ROUT) { return vec4f(0.0); }
  let ang = atan2(xl.y, xl.x);
  let om = 0.55 * pow(r / RIN, -1.5);
  let T = 46.0;
  let p1 = fract(F.time / T); let p2 = fract(F.time / T + 0.5);
  let tex = diskTex(r, ang + om * (p1 - 0.5) * T) * (1.0 - abs(2.0 * p1 - 1.0)) + diskTex(r, ang + om * (p2 - 0.5) * T + 2.4) * (1.0 - abs(2.0 * p2 - 1.0));
  let bands = 0.72 + 0.28 * sin(r * 6.5 + tex * 5.0);
  let tt = pow(RIN / r, 0.75);
  let I = pow(tt, 3.0) * (0.35 + 1.1 * tex) * bands * sstep(RIN, RIN + 0.35, r) * sstep(ROUT, ROUT * 0.62, r);
  let vdir = normalize(cross(diskNormal(), hit));
  let beta = sqrt(0.5 / r);
  let dop = sqrt(1.0 - beta * beta) / (1.0 - beta * dot(vdir, -normalize(vel)));
  let shift = dop * sqrt(1.0 - 1.0 / r);
  let c = diskRamp(tt * shift * 1.15) * I * pow(shift, 3.0) * 34.0;
  let al = clamp(I * 5.0, 0.0, 1.0) * 0.94;
  return vec4f(c * al, al);
}
// Sky radiance along direction v (sky frame), including the black hole.
fn sky(v: vec3f) -> vec3f {
  let cosp = dot(v, F.bh);
  let sinp = sqrt(max(1.0 - cosp * cosp, 0.0));
  let b = BHD * sinp;
  let n = normalize(F.bh - v * cosp + 1e-9);
  // weak-field deflection for an observer at distance BHD
  let alpha = (1.0 + cosp) / max(b, 1e-3) * (1.0 + 1.47 * (1.0 + cosp) * 0.5 / max(b, 1e-3));
  let vWeak = normalize(v * cos(alpha) + n * sin(alpha));
  if (cosp < 0.0 || b > 15.0) { return stars(vWeak); }
  // numerical null geodesic (units of the Schwarzschild radius)
  var x = -F.bh * BHD; var vel = v;
  let cx = cross(x, vel); let h2 = dot(cx, cx);
  let nd = diskNormal();
  var col = vec3f(0.0); var A = 0.0; var captured = false;
  for (var i = 0; i < 150; i++) {
    let r2 = dot(x, x);
    if (r2 < 1.0) { captured = true; break; }
    if (r2 > (BHD + 1.0) * (BHD + 1.0) && dot(x, vel) > 0.0) { break; }
    let r = sqrt(r2);
    let dt = select(0.16 * r, 0.07 * r, r < 9.0);
    vel += -1.5 * h2 * x / (r2 * r2 * r) * dt;
    let xn = x + vel * dt;
    let z0 = dot(nd, x); let z1 = dot(nd, xn);
    if (z0 * z1 < 0.0 && A < 0.99) {
      let ds = diskSample(mix(x, xn, z0 / (z0 - z1)), vel);
      col += (1.0 - A) * ds.rgb; A += (1.0 - A) * ds.a;
    }
    x = xn;
  }
  if (!captured) {
    var dOut = normalize(vel);
    dOut = normalize(mix(dOut, vWeak, sstep(12.5, 15.0, b)));
    col += (1.0 - A) * stars(dOut);
  }
  return col;
}
