// Terrain: continental base (octaves 0-3), mountain mask, then an eroded
// fBm / ridged hybrid on octaves 3..19. Mirrored exactly in src/world/terrain.ts.
struct TS { c: f32, dc: vec2f, M: f32, B: f32, land: f32, sum: f32, dsum: vec2f, D: vec2f, a: f32, gain: f32, h: f32, g: vec2f, rim: f32, riv: f32, driv: vec2f }

fn terrOct(s0: TS, dp: vec2f, i0: i32, i1: i32, oc: f32) -> TS {
  var s = s0;
  for (var i = i0; i < i1; i++) {
    let w = clamp(oc - f32(i) + 1.0, 0.0, 1.0);
    if (w <= 0.0) { break; }
    let n = gn(i, 3u, dp);
    let cs = L0 / f32(1 << u32(i));
    let Mi = s.M * max(0.0, 1.0 - f32(i - 3) * 0.14);
    let sa = sqrt(n.x * n.x + 0.0009);           // smooth |n| keeps the erosion term continuous across crests
    let r = max(1.0 - 2.4 * sa, 0.0);
    let dr = select(vec2f(0.0), -2.4 * (n.x / sa) * n.yz, r > 0.0);
    let t = mix(n.x * 1.3, r * r - 0.3, Mi);
    let dt = mix(n.yz * 1.3, 2.0 * r * dr, Mi);
    s.D += dt * cs * 0.3;
    let e = 1.0 / (1.0 + 0.5 * dot(s.D, s.D));
    s.sum += s.a * w * t * e; s.dsum += s.a * w * dt * e;
    s.a *= s.gain;
  }
  return s;
}

fn terrLow(dp: vec2f, oc: f32) -> TS {
  var s: TS;
  var c = 0.0; var dc = vec2f(0.0); var amp = 1.0;
  for (var i = 0; i < 4; i++) {
    let w = clamp(oc - f32(i) + 1.0, 0.0, 1.0);
    let n = gn(i, 1u, dp); c += amp * w * n.x; dc += amp * w * n.yz; amp *= 0.5;
  }
  c = c * 1.7 + 0.06; dc *= 1.7;
  let z = F.zc + dp.y;
  let x = clamp((abs(z) - (HW - 16000.0)) / 16000.0, 0.0, 1.0);
  let rr = x * x * (3.0 - 2.0 * x);
  c += rr * 0.8; dc.y += 0.8 * 6.0 * x * (1.0 - x) / 16000.0 * sign(z);
  let m1 = gn(1, 2u, dp); let m2 = gn(2, 2u, dp);
  let mm = m1.x + 0.5 * m2.x + rr * 0.35;
  s.M = sstep(-0.10, 0.30, mm);
  s.land = sstep(-0.05, 0.2, c);
  s.B = mix(120.0, mix(380.0, 4200.0, s.M), s.land);
  s.c = c; s.dc = dc; s.rim = rr;
  s.gain = mix(0.45, 0.5, s.M);
  s.sum = 0.0; s.dsum = vec2f(0.0); s.D = vec2f(0.0); s.a = 1.0;
  // river channels follow the zero contours of a separate noise (replaced by real drainage in milestone 2)
  let r3 = gn(3, 8u, dp); let r4 = gn(4, 8u, dp);
  let nr = r3.x + 0.5 * r4.x; let dnr = r3.yz + 0.5 * r4.yz;
  let an = sqrt(nr * nr + 4e-6);
  let xr = clamp(1.0 - an / 0.045, 0.0, 1.0);
  s.riv = xr * xr * (3.0 - 2.0 * xr) * (1.0 - 0.6 * s.M);
  s.driv = -6.0 * xr * (1.0 - xr) / 0.045 * (nr / an) * dnr * (1.0 - 0.6 * s.M);
  return terrOct(s, dp, 3, 7, oc);
}

fn terrFin(s0: TS) -> TS {
  var s = s0;
  let h0 = 1900.0 * s.c + s.B * s.sum; let g0 = 1900.0 * s.dc + s.B * s.dsum;
  let dA = h0 + 3.0; let dB = 26.0 + 0.10 * h0;
  let depth = max(min(dA, dB), 0.0);
  let dd = select(select(0.10, 1.0, dA < dB), 0.0, dA <= 0.0);
  s.h = h0 - depth * s.riv; s.g = g0 * (1.0 - s.riv * dd) - depth * s.driv;
  return s;
}

fn terrainAt(dp: vec2f, oc: f32) -> TS {
  return terrFin(terrOct(terrLow(dp, oc), dp, 7, NOCT, oc));
}

// climate: x = temperature 0..1 (cold toward +z rim), y = moisture 0..1
fn climate(dp: vec2f, c: f32) -> vec2f {
  let z = F.zc + dp.y;
  let T = 0.5 - 0.40 * (z / HW) + 0.55 * (gn(1, 6u, dp).x + 0.5 * gn(2, 6u, dp).x);
  let Mo = 0.5 + 0.9 * (gn(1, 7u, dp).x + 0.5 * gn(2, 7u, dp).x + 0.25 * gn(3, 7u, dp).x) + 0.12 * (1.0 - sstep(0.0, 0.5, c));
  return vec2f(T, Mo);
}

fn forestDensity(T: f32, Mo: f32, h: f32, slope: f32) -> f32 {
  return sstep(0.40, 0.58, Mo) * sstep(0.10, 0.2, T) * (1.0 - sstep(0.45, 0.8, slope)) * sstep(3.0, 12.0, h);
}
