// Shadow of the ring on itself, and cloud cover. P and L are in the
// camera-aligned ring frame (x tangent, y toward the axis at the camera,
// z axial) with origin on the axis. Mirrors ringShadow() in src/world/ring.ts.
const SUNR: f32 = 0.03;

fn ringShadow(P: vec3f, L: vec3f) -> f32 {
  var lit = 1.0;
  let a = dot(L.xy, L.xy); let b = dot(P.xy, L.xy); let c = dot(P.xy, P.xy) - RR * RR;
  let disc = b * b - a * c;
  if (a > 1e-9 && disc > 0.0) {
    let sq = sqrt(disc);
    let t0 = (-b - sq) / a; let t1 = (-b + sq) / a;
    if (t0 > 60.0) { let pw = t0 * SUNR + 1.0; lit = min(lit, sstep(-pw, pw, abs(P.z + t0 * L.z) - (HW + TWALL))); }
    if (t1 > 60.0) { let pw = t1 * SUNR + 1.0; lit = min(lit, sstep(-pw, pw, abs(P.z + t1 * L.z) - (HW + TWALL))); }
  }
  if (abs(L.z) > 1e-6) {
    for (var k = 0; k < 2; k++) {
      let sg = select(-1.0, 1.0, k == 0);
      let t = (sg * HW - P.z) / L.z;
      if (t > 30.0) {
        let h = RR - length(P.xy + t * L.xy);
        let pw = t * SUNR + 1.0;
        lit = min(lit, 1.0 - sstep(-pw, pw, HWALL - h) * sstep(-pw, pw, h + TH));
      }
    }
  }
  return lit;
}

// cloud cover 0..1 at surface coordinate dp (metres from the camera)
fn cloudDens(dp: vec2f, octs: i32) -> f32 {
  let dr = vec2f(F.time * 0.00006, 0.0);
  let wsum = gnOff(2, 9u, dp, dr * 4.0).x + 0.6 * gnOff(3, 9u, dp, dr * 8.0).x;
  var d = 0.0; var a = 0.6;
  for (var i = 4; i < 4 + octs; i++) {
    d += a * gnOff(i, 10u, dp, dr * f32(1 << u32(i)) * (1.0 + 0.15 * f32(i - 4))).x; a *= 0.55;
  }
  let z = F.zc + dp.y;
  let edge = sstep(HW, HW - 6000.0, abs(z));
  return sstep(0.06, 0.55, wsum * 1.5 + d * 1.25 - 0.16) * edge;
}
