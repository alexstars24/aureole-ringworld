// Composite pass: sky, clouds and atmosphere over the scene colour.
// The atmosphere is a cylindrical shell held in by the rim walls, ray-marched
// in up to two segments (near side, far side) with cloud-deck crossings handled
// as events along the ray. Milestone 1 port of v1.
@group(1) @binding(0) var sceneTex: texture_2d<f32>;
@group(1) @binding(1) var depthTex: texture_depth_2d;

const BR: vec3f = vec3f(5.0e-6, 11.6e-6, 28.4e-6);
const BM: f32 = 5.0e-6;
const HR: f32 = 8000.0;
const HM: f32 = 1500.0;

var<private> gS: vec3f;
var<private> gT: vec3f;
var<private> gPhR: f32;
var<private> gPhM: f32;
var<private> gJit: f32;
var<private> gSunE: vec3f;

fn cylT(o: vec2f, d: vec2f, r: f32) -> vec2f {
  let a = dot(d, d); let b = dot(o, d); let c = dot(o, o) - r * r; let disc = b * b - a * c;
  if (disc < 0.0) { return vec2f(1e30, -1e30); }
  let sq = sqrt(disc); return vec2f((-b - sq) / a, (-b + sq) / a);
}
fn atmo(o: vec3f, d: vec3f, ta: f32, tb: f32, n: i32) {
  if (tb <= ta) { return; }
  let dt = (tb - ta) / f32(n);
  let sunL = F.sunL;
  for (var i = 0; i < n; i++) {
    let P = o + d * (ta + (f32(i) + gJit) * dt);
    let rho = length(P.xy); let h = max(RR - rho, 0.0);
    let zf = sstep(HW, HW - 2500.0, abs(P.z));
    let dR = exp(-h / HR) * zf; let dM = exp(-h / HM) * zf;
    let ext = BR * dR + BM * 1.1 * dM + 1e-12;
    let Ts = exp(-ext * dt);
    let mu = -dot(P.xy, sunL.xy) / rho;
    let sv = ringShadow(P, sunL);
    let sunT = exp(-(BR * HR * dR + BM * 1.1 * HM * dM) / max(mu, 0.03)) * sv;
    let scat = (BR * dR * gPhR + BM * dM * gPhM) * sunT * gSunE
             + BR * dR * (gSunE * 0.012 * sqrt(sv) * exp(-BR * HR * dR * 3.0) + vec3f(0.02, 0.025, 0.04));
    gS += gT * scat * (1.0 - Ts) / ext;
    gT *= Ts;
  }
}
fn cloudEvent(o: vec3f, d: vec3f, t: f32, nearCam: bool) {
  let P = o + d * t;
  if (abs(P.z) > HW) { return; }
  let dp = vec2f(RR * atan2(P.x, -P.y), P.z - F.zc);
  let octs = clamp(i32(log2(L0 / (t * F.pixAng * 2.0))) - 3, 2, 6);
  let dens = cloudDens(dp, octs);
  if (dens < 0.004) { return; }
  let sunL = F.sunL;
  let rho = length(P.xy);
  let up = vec3f(-P.xy / rho, 0.0);
  let mu = dot(up, sunL);
  let tang = sunL - up * mu;
  let P2 = P + tang * 900.0 / max(mu, 0.25);
  let d2 = cloudDens(vec2f(RR * atan2(P2.x, -P2.y), P2.z - F.zc), 3);
  let sv = ringShadow(P, sunL);
  let dR = exp(-HCLOUD / HR);
  let sunT = exp(-(BR * HR * dR) / max(mu, 0.03)) * sv * step(0.0, mu);
  let below = step(0.0, dot(d, up));           // 1 when the ray is travelling upward through the deck
  let lit = gSunE / PI * sunT * (0.30 + 0.70 * exp(-2.4 * d2)) * mix(1.0, 0.55 + 0.45 * exp(-3.0 * dens), below);
  let amb = gSunE / PI * 0.16 * vec3f(0.55, 0.70, 1.0) * sqrt(sv) + vec3f(0.5, 0.62, 0.95) * 0.22;
  let c = 0.55 * (lit + amb * (0.6 + 0.4 * exp(-2.0 * dens)));
  var al = sstep(0.0, 0.55, dens);
  if (nearCam) { al *= sstep(0.0, 600.0, abs(F.alt - HCLOUD)); }
  gS += gT * c * al; gT *= 1.0 - al;
}
// march one atmosphere segment, splitting it at cloud-deck crossings
fn segment(o: vec3f, d: vec3f, ta: f32, tb: f32, tc: vec2f, n: i32, first: bool) {
  if (tb <= ta) { return; }
  var c0 = select(-1.0, tc.x, tc.x > ta && tc.x < tb);
  var c1 = select(-1.0, tc.y, tc.y > ta && tc.y < tb);
  if (c0 < 0.0) { c0 = c1; c1 = -1.0; }
  if (c0 < 0.0) { atmo(o, d, ta, tb, n); return; }
  atmo(o, d, ta, c0, n / 2 + 1); cloudEvent(o, d, c0, first);
  if (c1 < 0.0) { atmo(o, d, c0, tb, n / 2 + 1); return; }
  atmo(o, d, c0, c1, n / 2); cloudEvent(o, d, c1, false);
  atmo(o, d, c1, tb, n / 3 + 1);
}

struct QOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex
fn vsQuad(@builtin(vertex_index) i: u32) -> QOut {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var o: QOut; o.pos = vec4f(p, 0.0, 1.0); o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); return o;
}

@fragment
fn fs(in: QOut) -> @location(0) vec4f {
  let ndc = vec2f(in.uv.x * 2.0 - 1.0, 1.0 - in.uv.y * 2.0);
  let dv = vec3f(ndc * F.proj.zw, -1.0);
  let lenv = length(dv);
  var d = F.v2l * (dv / lenv);
  let px = vec2i(in.pos.xy);
  let dep = textureLoad(depthTex, px, 0);
  gSunE = F.sunCol * PI;
  var col: vec3f; var tmax: f32;
  let isSky = dep <= 0.0;
  if (isSky) { col = sky(F.l2sky * d); tmax = 1e30; }
  else { col = textureLoad(sceneTex, px, 0).rgb; tmax = F.near / dep * lenv; }
  if (dot(d.xy, d.xy) < 1e-10) { d = vec3f(d.xy + vec2f(1e-5), d.z); }
  let o = F.camL;
  let tR = cylT(o.xy, d.xy, RR); let tI = cylT(o.xy, d.xy, RR - HATM); let tC = cylT(o.xy, d.xy, RR - HCLOUD);
  // z slab
  var tz0 = -1e30; var tz1 = 1e30;
  if (abs(d.z) > 1e-9) { let a = (-HW - o.z) / d.z; let b = (HW - o.z) / d.z; tz0 = min(a, b); tz1 = max(a, b); }
  else if (abs(o.z) > HW) { tz1 = -1e30; }
  let lo = max(max(tR.x, 0.0), tz0); let hi = min(min(tR.y, tmax), tz1);
  gS = vec3f(0.0); gT = vec3f(1.0);
  gJit = fract(52.9829189 * fract(dot(in.pos.xy, vec2f(0.06711056, 0.00583715))) + F.time * 7.31);
  let cg = dot(d, F.sunL);
  gPhR = 3.0 / (16.0 * PI) * (1.0 + cg * cg);
  let g = 0.76; gPhM = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * cg, 1.5));
  if (hi > lo) {
    if (tI.x < tI.y) {
      segment(o, d, lo, min(tI.x, hi), tC, 10, true);
      segment(o, d, max(tI.y, lo), hi, tC, 7, false);
    } else {
      segment(o, d, lo, hi, tC, 12, true);
    }
  }
  if (isSky) { let skl = dot(gS, vec3f(0.3, 0.5, 0.2)); col *= 1.0 / (1.0 + skl * skl * 400.0) + sstep(0.5, 2.0, max(col.r, col.g)); }
  col = col * gT + gS;
  // inside the cloud deck: local fog
  let dh = abs(F.alt - HCLOUD);
  if (dh < 600.0 && abs(F.zc) < HW) {
    let dens = cloudDens(vec2f(0.0), 6);
    let fog = dens * (1.0 - dh / 600.0);
    let sv = ringShadow(o, F.sunL);
    let fc = gSunE / PI * (0.55 * sv + 0.1) + vec3f(0.1, 0.12, 0.18);
    col = mix(col, fc, clamp(fog * 1.2, 0.0, 0.96) * (1.0 - exp(-min(tmax, 1e6) / 400.0)));
  }
  return vec4f(col, 1.0);
}
