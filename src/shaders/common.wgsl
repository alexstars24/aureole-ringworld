// Shared frame state and integer-lattice noise.
// All noise runs on an integer lattice addressed relative to the camera
// (cell + frac per octave, computed in double precision on the CPU), so
// precision holds from orbit down to centimetres and the pattern wraps
// exactly once around the ring.

struct Frame {
  l2v: mat3x3f,        // camera-local ring frame -> view
  v2l: mat3x3f,        // view -> local
  l2sky: mat3x3f,      // local -> sky frame
  diskM: mat3x3f,      // sky -> accretion disk frame (z = disk normal)
  proj: vec4f,         // projS.xy, tanF.xy
  camL: vec3f, alt: f32,     // camera in the local frame with origin on the ring axis; altitude above datum
  sunL: vec3f, altE: f32,    // light direction (local); effective clearance for level of detail
  sunCol: vec3f, time: f32,
  bh: vec3f, pixAng: f32,    // black hole direction (sky frame); radians per pixel
  zc: f32, scN: f32, near: f32, expMax: f32,
  res: vec2f, fade: f32, expRate: f32,
  hullJ: f32, hullJf: f32, pad0: f32, pad1: f32,
  cell: array<vec4i, NOCT>,
  frac: array<vec4f, NOCT>,
  hullRelZ: array<vec4f, 2>,
  hullRelH: array<vec4f, 2>,
  hullProfH: array<vec4f, 2>,
  hullProfZ: array<vec4f, 2>,
}
@group(0) @binding(0) var<uniform> F: Frame;

// smoothstep that is defined for reversed edges on every backend
fn sstep(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
fn sstep2(a: vec2f, b: vec2f, x: vec2f) -> vec2f { let t = clamp((x - a) / (b - a), vec2f(0.0), vec2f(1.0)); return t * t * (3.0 - 2.0 * t); }

fn hash2(c: vec2i, s: u32) -> u32 {
  var x = bitcast<u32>(c.x) * 0x9E3779B1u + bitcast<u32>(c.y) * 0x85EBCA77u + s * 0xC2B2AE3Du;
  x ^= x >> 15u; x *= 0x2C1B3C6Du; x ^= x >> 12u; x *= 0x297A2D39u; x ^= x >> 15u;
  return x;
}
fn h01(h: u32) -> f32 { return f32(h & 0xFFFFFFu) * (1.0 / 16777215.0); }
fn grad2(h: u32) -> vec2f { return vec2f(f32(h & 0xFFFFu), f32(h >> 16u)) * (2.0 / 65535.0) - 1.0; }

fn octFreq(o: i32) -> f32 { return f32(1 << u32(o)) * (1.0 / L0); }

// gradient noise at octave o; returns (value, d/ds, d/dz) with derivatives per metre
fn gnq(o: i32, seed: u32, q: vec2f, fr: f32) -> vec3f {
  let ip = floor(q); let f = q - ip;
  let c = F.cell[o].xy + vec2i(ip);
  let m = (NC0 << u32(o)) - 1;
  let s = seed * 7919u + u32(o);
  let x0 = c.x & m; let x1 = (c.x + 1) & m;
  let ga = grad2(hash2(vec2i(x0, c.y), s));
  let gb = grad2(hash2(vec2i(x1, c.y), s));
  let gc = grad2(hash2(vec2i(x0, c.y + 1), s));
  let gd = grad2(hash2(vec2i(x1, c.y + 1), s));
  let va = dot(ga, f); let vb = dot(gb, f - vec2f(1.0, 0.0)); let vc = dot(gc, f - vec2f(0.0, 1.0)); let vd = dot(gd, f - vec2f(1.0, 1.0));
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  let k = va - vb - vc + vd;
  let v = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k;
  let d = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k + vec2f(vb, vc) - va);
  return vec3f(v, d * fr);
}
fn gn(o: i32, seed: u32, dp: vec2f) -> vec3f {
  let fr = octFreq(o);
  return gnq(o, seed, F.frac[o].xy + dp * fr, fr);
}
fn gnOff(o: i32, seed: u32, dp: vec2f, off: vec2f) -> vec3f {
  let fr = octFreq(o);
  return gnq(o, seed, F.frac[o].xy + dp * fr + off, fr);
}
// per-cell random at octave o (for scattering objects and lights); f receives the position inside the cell
struct CellH { h: u32, f: vec2f }
fn cellHash(o: i32, seed: u32, dp: vec2f) -> CellH {
  let fr = octFreq(o);
  let q = F.frac[o].xy + dp * fr;
  let ip = floor(q);
  let c = F.cell[o].xy + vec2i(ip);
  let m = (NC0 << u32(o)) - 1;
  return CellH(hash2(vec2i(c.x & m, c.y), seed * 7919u + u32(o)), q - ip);
}

// project a camera-relative local position; reversed-Z with an infinite far plane
fn project(rel: vec3f) -> vec4f {
  let v = F.l2v * rel;
  return vec4f(v.x * F.proj.x, v.y * F.proj.y, F.near, -v.z);
}
