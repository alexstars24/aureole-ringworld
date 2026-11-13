// Hull: rim walls, outer faces and the underside, swept from a short profile.
// Milestone 1 port of v1; modelled relief replaces the procedural plating in milestone 4.
struct HVOut {
  @builtin(position) pos: vec4f,
  @location(0) ds: f32,
  @location(1) hz: vec2f,
  @location(2) rel: vec3f,
  @location(3) @interpolate(flat) face: i32,
}

fn prof(a: array<vec4f, 2>, k: i32) -> f32 { return a[k / 4][k % 4]; }

@vertex
fn vs(@location(0) aHull: vec4f) -> HVOut {
  let k = i32(aHull.y);
  let dth = ((aHull.x - F.hullJ) - F.hullJf) * HULLDTH;
  let hh = prof(F.hullProfH, k); let r = RR - hh; let sh = sin(dth * 0.5);
  let rel = vec3f(r * sin(dth), prof(F.hullRelH, k) + r * 2.0 * sh * sh, prof(F.hullRelZ, k));
  var o: HVOut;
  o.pos = project(rel); o.ds = dth * RR; o.hz = vec2f(hh, prof(F.hullProfZ, k)); o.rel = rel; o.face = i32(aHull.z + 0.5);
  return o;
}

@fragment
fn fs(in: HVOut) -> @location(0) vec4f {
  let face = in.face; let vDs = in.ds; let vHZ = in.hz;
  let dth = vDs / RR; let cs = cos(dth); let sn = sin(dth);
  let wall = (face == 0 || face == 2 || face == 4 || face == 6); let inner = (face == 0 || face == 6);
  var nl = vec3f(0.0, 0.0, -1.0);
  if (face == 1 || face == 5) { nl = vec3f(0.0, 1.0, 0.0); } else if (face == 3) { nl = vec3f(0.0, -1.0, 0.0); } else if (face == 0 || face == 4) { nl = vec3f(0.0, 0.0, 1.0); }
  let tv = select(vec3f(0.0, 0.0, 1.0), vec3f(0.0, 1.0, 0.0), wall);
  let v = select(vHZ.y, vHZ.x, wall);
  // derivatives in uniform control flow
  let fwu = fwidth(vDs); let fwvv = fwidth(v);
  var bump = vec2f(0.0); var shade = 1.0; var emis = vec3f(0.0);
  // nested plating: 10 km plates down to 39 m panels, each with bevelled seams
  for (var k = 0; k < 5; k++) {
    let o = 4 + 2 * k;
    let fr = octFreq(o);
    let qx = F.frac[o].x + vDs * fr; let ix = floor(qx); let fx = qx - ix;
    let qv = v * fr; let iv = floor(qv); let fv = qv - iv;
    let fwx = fwu * fr + 1e-6; let fwv = fwvv * fr + 1e-6;
    let fade = clamp(1.4 - max(fwx, fwv) * 2.5, 0.0, 1.0);
    if (fade <= 0.0) { break; }
    let m = (NC0 << u32(o)) - 1;
    let hsh = hash2(vec2i((F.cell[o].x + i32(ix)) & m, i32(iv) + 7919 * face), 40u + u32(k));
    let rnd = h01(hsh); let rnd2 = h01(hsh >> 8u);
    shade *= 1.0 + select(0.42, 0.6, k == 0) * fade * (rnd - 0.5);
    let e = vec2f(min(fx, 1.0 - fx), min(fv, 1.0 - fv));
    let fw2 = vec2f(fwx, fwv);
    let seam = clamp((0.016 - e) / fw2 + 0.5, vec2f(0.0), vec2f(1.0)) * min(vec2f(1.0), 0.032 / fw2);
    shade *= 1.0 - 0.6 * max(seam.x, seam.y) * fade;
    let bev = (1.0 - sstep2(vec2f(0.0), vec2f(0.07) + fw2, e)) * vec2f(select(1.0, -1.0, fx < 0.5), select(1.0, -1.0, fv < 0.5));
    bump += bev * fade * select(-0.4, 0.6, rnd2 > 0.45);
    if (k == 0 && !inner) {
      // glowing conduits along the largest seams
      let gg = clamp((0.005 - e) / fw2 + 0.5, vec2f(0.0), vec2f(1.0)) * min(vec2f(1.0), 0.010 / fw2);
      emis += select(vec3f(0.30, 0.70, 1.0) * 0.8, vec3f(1.0, 0.50, 0.18) * 2.4, face == 3) * max(gg.x, gg.y);
    }
    if (k == 1 && rnd > 0.80 && !inner) {
      // radiator fields: fine ribs, a faint heat glow underneath
      let st = fract(fv * 18.0); let fws = fwv * 18.0;
      let rib = clamp((0.3 - abs(st - 0.5)) / max(fws, 1e-4) + 0.5, 0.0, 1.0) * clamp(1.5 - fws * 2.0, 0.0, 1.0);
      shade *= 1.0 + 0.5 * rib * fade; bump.y += (st - 0.5) * rib * fade * 0.8;
      if (face == 3) { emis += vec3f(1.0, 0.25, 0.07) * 0.022 * fade * step(0.06, e.x) * step(0.06, e.y); }
    }
    if (k == 2 && rnd > 0.87) {
      // light arrays
      let d4 = fract(vec2f(fx, fv) * 4.0) - 0.5; let fw4 = fw2 * 4.0;
      let dt = exp(-dot(d4, d4) / (0.012 + dot(fw4, fw4))) * min(1.0, 0.02 / (dot(fw4, fw4) + 0.02)) * step(0.1, e.x) * step(0.1, e.y);
      emis += mix(vec3f(1.0, 0.78, 0.5), vec3f(0.6, 0.85, 1.0), step(0.5, rnd2)) * dt * fade * 5.0;
    }
    if (k == 3 && rnd > 0.92) {
      let wv = sstep(0.28, 0.33, fx) * sstep(0.72, 0.67, fx) * sstep(0.40, 0.45, fv) * sstep(0.60, 0.55, fv);
      emis += vec3f(1.0, 0.8, 0.5) * wv * fade * 4.0;
    }
  }
  if (inner) {
    // buttresses every 5 km and habitat terraces every 2.5 km up the inside of the rim wall
    let fr = octFreq(5); let qx = F.frac[5].x + vDs * fr; let fx = fract(qx); let fwx = fwu * fr + 1e-6;
    let rb = abs(fx - 0.5);
    let rib = clamp((0.09 - rb) / fwx + 0.5, 0.0, 1.0) * clamp(1.6 - fwx * 3.0, 0.0, 1.0);
    shade *= 1.0 + 0.55 * rib; bump.x += sign(fx - 0.5) * sstep(0.05, 0.09, rb) * rib * 1.2;
    let qh = vHZ.x / 2500.0; let fh = fract(qh); let fwh = fwvv / 2500.0 + 1e-6;
    let ter = clamp((0.02 - abs(fh - 0.5)) / fwh + 0.5, 0.0, 1.0) * min(1.0, 0.04 / fwh);
    shade *= 1.0 - 0.4 * ter;
    let fr10 = octFreq(10);
    let q2 = F.frac[10].x + vDs * fr10; let f2 = fract(q2); let fw2x = fwu * fr10 + 1e-6;
    var lights = clamp((0.25 - abs(f2 - 0.5)) / fw2x + 0.5, 0.0, 1.0);
    lights = mix(0.5, lights, clamp(1.5 - fw2x * 2.0, 0.0, 1.0));
    emis += vec3f(1.0, 0.70, 0.36) * clamp((0.006 - abs(fh - 0.47)) / fwh + 0.5, 0.0, 1.0) * min(1.0, 0.012 / fwh) * lights * 1.6 * step(600.0, vHZ.x);
  }
  if (face == 1 || face == 5) {
    // running lights along the top of the rim wall
    let fr9 = octFreq(9);
    let qx = F.frac[9].x + vDs * fr9; let fx = fract(qx); let fwx = fwu * fr9 + 1e-5;
    let mid = abs(abs(vHZ.y) - (HW + TWALL * 0.5)) / TWALL;
    let dt = exp(-pow((fx - 0.5) / max(0.04, fwx), 2.0)) * min(1.0, 0.04 / fwx) * exp(-mid * mid * 60.0);
    emis += vec3f(1.0, 0.45, 0.15) * dt * 18.0;
  }
  let n = normalize(nl + vec3f(1.0, 0.0, 0.0) * bump.x * 0.5 + tv * bump.y * 0.5);
  let sunL = F.sunL;
  let Lv = vec3f(sunL.x * cs + sunL.y * sn, -sunL.x * sn + sunL.y * cs, sunL.z);
  let P = F.camL + in.rel;
  let sv = ringShadow(P + vec3f(-sn * nl.y, cs * nl.y, nl.z) * 40.0, sunL);
  let alb = vec3f(0.075, 0.08, 0.092) * shade * select(vec3f(1.0), vec3f(1.55, 1.45, 1.3), inner);
  let ndl = max(dot(n, Lv), 0.0);
  let Vc = normalize(-in.rel); let Vv = vec3f(Vc.x * cs + Vc.y * sn, -Vc.x * sn + Vc.y * cs, Vc.z);
  let H = normalize(Lv + Vv);
  let spec = pow(max(dot(n, H), 0.0), 48.0);
  let fres = pow(1.0 - max(dot(n, Vv), 0.0), 4.0);
  let col = alb * (F.sunCol * sv * ndl + vec3f(0.5, 0.6, 0.9) * (0.14 + 0.10 * n.y * nl.y))
          + F.sunCol * sv * ndl * spec * 0.22 + vec3f(0.5, 0.6, 0.9) * 0.05 * fres + emis;
  return vec4f(col, 1.0);
}
