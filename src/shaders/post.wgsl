// Post: bloom chain, eye adaptation, tone mapping. Milestone 1 port of v1;
// milestone 6 replaces it with TAA, histogram exposure and a new grade.
struct PostP { texel: vec2f, first: f32, mixv: f32 }
@group(1) @binding(0) var srcTex: texture_2d<f32>;
@group(1) @binding(1) var addTex: texture_2d<f32>;
@group(1) @binding(2) var linSamp: sampler;
@group(1) @binding(3) var<uniform> PP: PostP;

struct QOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex
fn vsQuad(@builtin(vertex_index) i: u32) -> QOut {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var o: QOut; o.pos = vec4f(p, 0.0, 1.0); o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); return o;
}
fn tap(uv: vec2f) -> vec3f { return textureSampleLevel(srcTex, linSamp, uv, 0.0).rgb; }
fn maxc(c: vec3f) -> f32 { return max(c.r, max(c.g, c.b)); }

@fragment
fn fsDown(in: QOut) -> @location(0) vec4f {
  let t = PP.texel; let uv = in.uv;
  let a = tap(uv + t * vec2f(-1.0, -1.0)); let b = tap(uv + t * vec2f(1.0, -1.0));
  let c = tap(uv + t * vec2f(-1.0, 1.0)); let d = tap(uv + t * vec2f(1.0, 1.0));
  let e = tap(uv);
  if (PP.first > 0.5) {
    // soft-knee prefilter and firefly suppression on the first downsample
    let wa = 1.0 / (1.0 + maxc(a) * 0.15); let wb = 1.0 / (1.0 + maxc(b) * 0.15); let wc = 1.0 / (1.0 + maxc(c) * 0.15);
    let wd = 1.0 / (1.0 + maxc(d) * 0.15); let we = 1.0 / (1.0 + maxc(e) * 0.15);
    let s = (a * wa + b * wb + c * wc + d * wd + e * we * 2.0) / (wa + wb + wc + wd + we * 2.0);
    return vec4f(min(s, vec3f(60.0)), 1.0);
  }
  return vec4f((a + b + c + d) * 0.2 + e * 0.2, 1.0);
}

@fragment
fn fsUp(in: QOut) -> @location(0) vec4f {
  let t = PP.texel; let uv = in.uv;
  var s = tap(uv + t * vec2f(-1.0, -1.0)) + tap(uv + t * vec2f(1.0, -1.0)) + tap(uv + t * vec2f(-1.0, 1.0)) + tap(uv + t * vec2f(1.0, 1.0));
  s = s * 0.125 + tap(uv) * 0.5;
  return vec4f(mix(textureSampleLevel(addTex, linSamp, uv, 0.0).rgb, s, PP.mixv), 1.0);
}

// eye adaptation into a 1x1 target; srcTex = smallest bloom level, addTex = previous exposure
@fragment
fn fsAdapt(in: QOut) -> @location(0) vec4f {
  var ls = 0.0; var p4 = 0.0;
  for (var y = 0; y < 7; y++) {
    for (var x = 0; x < 12; x++) {
      let c = tap((vec2f(f32(x), f32(y)) + 0.5) / vec2f(12.0, 7.0));
      let l = clamp(dot(c, vec3f(0.2126, 0.7152, 0.0722)), 0.02, 8.0);
      ls += log(l); let l2 = l * l; p4 += l2 * l2;
    }
  }
  let la = exp(ls / 84.0); let hp = pow(p4 / 84.0, 0.25);
  let tgt = clamp(min(0.20 / la, 0.62 / hp), 0.06, F.expMax);
  var prev = textureLoad(addTex, vec2i(0, 0), 0).r;
  if (!(prev > 0.0)) { prev = tgt; }
  return vec4f(mix(prev, tgt, F.expRate));
}

// tone map to the canvas; srcTex = scene, addTex = bloom; exposure read from a storage-free 1x1 texture
@group(1) @binding(4) var expTex: texture_2d<f32>;
fn aces(x: vec3f) -> vec3f { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)); }
fn hsh(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453); }
@fragment
fn fsTone(in: QOut) -> @location(0) vec4f {
  let ex = textureLoad(expTex, vec2i(0, 0), 0).r;
  var c = tap(in.uv);
  let b = textureSampleLevel(addTex, linSamp, in.uv, 0.0).rgb;
  c = mix(c, b, 0.075) + b * 0.02;
  c *= ex;
  var q = in.uv - 0.5; q.x *= F.res.x / F.res.y;
  c *= 1.0 - 0.32 * sstep(0.35, 1.05, length(q));
  c = aces(c * 0.9);
  let lum = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  c = mix(vec3f(lum), c, 1.14);                                   // a little extra colour
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);                      // and contrast
  c = pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2));
  c += (hsh(in.pos.xy + fract(F.time) * 91.7) - 0.5) * (1.6 / 255.0);
  return vec4f(c * F.fade, 1.0);
}
