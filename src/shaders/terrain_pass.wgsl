// Terrain tiles (CDLOD) and their surface shading.
// Milestone 1: a faithful port of v1's per-pixel terrain shading. Milestone 2
// replaces the per-pixel noise with compute-baked tiles.
@group(1) @binding(0) var townTex: texture_2d<f32>;
@group(1) @binding(1) var linSamp: sampler;

struct TVOut {
  @builtin(position) pos: vec4f,
  @location(0) dp: vec2f,
  @location(1) rel: vec3f,
  @location(2) clim: vec2f,
}

@vertex
fn vs(@location(0) aGrid: vec3f, @location(1) aTile: vec4f) -> TVOut {
  let size = aTile.z; let cell = size / GRIDF;
  var g = aGrid.xy;
  var dp = aTile.xy + g * cell;
  // level-of-detail metric: identical to the one used on the CPU, so neighbours always agree
  let chord = 2.0 * RR * sin(min(abs(dp.x) / (2.0 * RR), 1.5708));
  let dist = sqrt(chord * chord + dp.y * dp.y + F.altE * F.altE);
  let r1 = size * 4.0;
  let morph = clamp((dist - r1 * 0.86) / (r1 * 0.14), 0.0, 1.0);
  g -= fract(g * 0.5) * 2.0 * morph;
  dp = aTile.xy + g * cell;
  let oc = log2(L0 * GRIDF / max(dist, 1.0));
  let s = terrFin(terrOct(terrLow(dp, 99.0), dp, 7, NOCT, oc));
  let h = max(s.h, 0.0) - aGrid.z * (size * 0.05 + 3.0);
  let dth = dp.x / RR; let sh = sin(dth * 0.5); let r = RR - h;
  let rel = vec3f(r * sin(dth), (h - F.alt) + r * 2.0 * sh * sh, dp.y);
  var o: TVOut;
  o.pos = project(rel); o.dp = dp; o.rel = rel; o.clim = climate(dp, s.c);
  return o;
}

@fragment
fn fs(in: TVOut) -> @location(0) vec4f {
  let vDp = in.dp; let vRel = in.rel; let vClim = in.clim;
  // derivatives must be taken in uniform control flow
  let fwd = fwidth(vDp);
  let dist = length(vRel);
  let oc = log2(L0 / (max(dist, 0.3) * F.pixAng * 2.5));
  let tu = vec2f(fract(F.scN + vDp.x / CIRC), (F.zc + vDp.y) / (2.0 * HW) + 0.5);
  let TU = textureSampleLevel(townTex, linSamp, tu, 0.0).rg;
  let s = terrainAt(vDp, oc);
  let h = s.h; let g = s.g;
  let slope = length(g);
  let dth = vDp.x / RR; let cs = cos(dth); let sn = sin(dth);
  let P = F.camL + vRel;
  let sunL = F.sunL;
  let Lv = vec3f(sunL.x * cs + sunL.y * sn, -sunL.x * sn + sunL.y * cs, sunL.z);
  let Vc = normalize(-vRel);
  let Vv = vec3f(Vc.x * cs + Vc.y * sn, -Vc.x * sn + Vc.y * cs, Vc.z);
  let sv = ringShadow(P, sunL);
  // cloud shadow
  var csh = 1.0;
  if (sv > 0.0 && Lv.y > 0.04) {
    let off = Lv.xz / Lv.y * (HCLOUD - max(h, 0.0));
    let ol = length(off);
    if (ol < 90000.0 && h < HCLOUD) { csh = 1.0 - 0.8 * cloudDens(vDp + off, 4) * (1.0 - ol / 90000.0); }
  }
  let w9 = clamp(oc - 8.0, 0.0, 1.0); let w13 = clamp(oc - 12.0, 0.0, 1.0); let w17 = clamp(oc - 16.0, 0.0, 1.0);
  let v1 = gn(9, 11u, vDp).x * w9; let v2 = gn(13, 11u, vDp).x * w13; let v3 = gn(17, 11u, vDp).x * w17;
  let vari = v1 * 0.9 + v2 * 0.7 + v3 * 0.5;
  let v6 = gn(6, 11u, vDp).x * clamp(oc - 5.0, 0.0, 1.0);
  let T = vClim.x - max(h, 0.0) / 8000.0 + v6 * 0.05 + v1 * 0.03;
  let Mo = vClim.y + v6 * 0.16 + v1 * 0.08;
  let U = TU.r; let FM = TU.g;
  let sunCol = F.sunCol;
  let skyAmb = vec3f(0.50, 0.66, 1.0) * sunCol.r * 0.085 * sqrt(sv) * (0.4 + 0.6 * clamp(Lv.y * 3.0, 0.0, 1.0));
  let ringAmb = vec3f(0.50, 0.62, 0.95) * 0.42;
  var col: vec3f; var emis = vec3f(0.0);
  let night = 1.0 - sstep(0.0, 0.25, sv * max(Lv.y, 0.0));
  let river = s.riv > 0.8 && h >= 0.0 && U < 0.5;
  if (h < 0.0 || river) {
    // ---- water ----
    let depth = select(-h, (s.riv - 0.8) * 40.0 + 0.4, river);
    var wcol = mix(vec3f(0.03, 0.20, 0.19), vec3f(0.004, 0.022, 0.065), 1.0 - exp(-depth / 40.0));
    if (river) { wcol = mix(vec3f(0.06, 0.13, 0.09), vec3f(0.012, 0.045, 0.05), 1.0 - exp(-depth / 5.0)); }
    var wn = vec2f(0.0); var res = 0.0;
    for (var k = 0; k < 3; k++) {
      let o = 12 + 2 * k;
      let w = clamp(oc - f32(o) + 1.0, 0.0, 1.0);
      if (w <= 0.0) { break; }
      let csz = L0 / f32(1 << u32(o));
      let sp = sqrt(csz) * 1.3;
      var dir = vec2f(0.2, -0.98);
      if (k == 0) { dir = vec2f(0.8, 0.6); } else if (k == 1) { dir = vec2f(-0.5, 0.86); }
      let n = gnOff(o, 20u, vDp, dir * F.time * sp / csz);
      let n2 = gnOff(o + 1, 21u, vDp, -dir.yx * F.time * sp * 0.8 / csz * 2.0);
      wn += w * (n.yz * csz * 0.045 + n2.yz * csz * 0.02);
      res += w / 3.0;
    }
    let ice = sstep(0.09, 0.03, T + 0.05 * v1 + 0.03 * v6);
    let n = normalize(vec3f(-wn.x * (1.0 - ice), 1.0, -wn.y * (1.0 - ice)));
    let ndl = max(dot(n, Lv), 0.0); let ndv = max(dot(n, Vv), 0.001);
    let Fr = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
    let H = normalize(Lv + Vv); let nh = max(dot(n, H), 0.0);
    let al = mix(0.16, 0.05, res); let a2 = al * al;
    let dd = nh * nh * (a2 - 1.0) + 1.0; let D = a2 / (PI * dd * dd);
    let Fh = 0.02 + 0.98 * pow(1.0 - max(dot(Vv, H), 0.0), 5.0);
    let spec = sunCol * sv * csh * min(D * 0.25, 40.0) * Fh * ndl * 4.0;
    let skyRefl = skyAmb * 2.2 + ringAmb * 0.6;
    let body = wcol * (sunCol * sv * csh * (0.25 + 0.75 * ndl) + skyAmb * 2.0 + ringAmb);
    let foam = select(sstep(1.6, 0.2, depth + 1.2 * v3 + 0.8 * v2) * clamp(oc - 12.0, 0.0, 1.0), 0.0, river);
    col = mix(body, skyRefl, Fr) + spec * (1.0 - ice);
    let iceCol = vec3f(0.78, 0.86, 0.93) * (0.85 + 0.6 * v2 + 0.5 * v1) * (sunCol * sv * csh * ndl + skyAmb + ringAmb);
    col = mix(col, iceCol, ice);
    col = mix(col, vec3f(0.9) * (sunCol * sv * csh * ndl + skyAmb + ringAmb), foam * (1.0 - ice));
  } else {
    // ---- land ----
    var mb = vec2f(0.0); var spk = 0.0;
    for (var k = 0; k < 3; k++) {
      let o = 15 + 2 * k; let w = clamp(oc - f32(o) + 1.0, 0.0, 1.0);
      if (w <= 0.0) { break; }
      let nn = gn(o, 13u, vDp); let csz = L0 / f32(1 << u32(o));
      mb += w * nn.yz * csz * 0.22; spk += w * nn.x;
    }
    let n = normalize(vec3f(-g.x - mb.x, 1.0, -g.y - mb.y));
    let wc = clamp(oc - 3.0, 0.0, 1.0);
    let desert = mix(vec3f(0.60, 0.42, 0.23), vec3f(0.46, 0.21, 0.11), sstep(-0.12, 0.25, gn(4, 12u, vDp).x * wc + 0.3 * v6));
    let savanna = vec3f(0.30, 0.25, 0.10); let jungle = vec3f(0.022, 0.075, 0.022); let steppe = vec3f(0.26, 0.23, 0.11);
    let grass = mix(vec3f(0.05, 0.10, 0.03), vec3f(0.17, 0.15, 0.07), clamp(0.5 + 1.6 * v6 + 1.2 * v1, 0.0, 1.0) * 0.6);
    let forest = vec3f(0.025, 0.062, 0.022); let tundra = vec3f(0.20, 0.18, 0.13); let taiga = vec3f(0.03, 0.06, 0.04);
    let warm = mix(desert, mix(savanna, jungle, sstep(0.5, 0.7, Mo)), sstep(0.26, 0.46, Mo));
    let temp = mix(steppe, mix(grass, forest, sstep(0.5, 0.68, Mo)), sstep(0.22, 0.42, Mo));
    let cold = mix(tundra, taiga, sstep(0.42, 0.65, Mo));
    var alb = mix(cold, temp, sstep(0.2, 0.34, T));
    alb = mix(alb, warm, sstep(0.58, 0.74, T));
    // forest canopy where trees grow (same rule as the tree scatter)
    let fd = forestDensity(T, Mo, h, slope);
    var canopy = vec3f(0.02, 0.046, 0.014);
    if (T > 0.62) { canopy = vec3f(0.016, 0.05, 0.014); } else if (T < 0.3) { canopy = vec3f(0.012, 0.03, 0.017); }
    alb = mix(alb, canopy * (1.0 + 1.6 * v2 + 1.2 * v3), fd * 0.9);
    alb *= 1.0 + 0.8 * vari + 0.35 * spk;
    // farmland around the settlements: a patchwork of fields with hedges and crop rows
    if (FM > 0.02) {
      var cf = cellHash(9, 33u, vDp);
      var hf = cf.h; var ff = cf.f;
      let split = (hf & 3u) != 0u;
      if (!split) {
        let cb = cellHash(8, 33u, vDp);
        if ((cb.h & 1u) == 0u) { ff = cb.f; hf = cb.h; }
      }
      let sub = step(vec2f(0.5), ff);
      let hfield = select(hf, hash2(vec2i(i32(sub.x) + 2 * i32(sub.y), 3), hf), split);
      let fl2 = select(ff, fract(ff * 2.0), split);
      let fwf = (fwd.x + fwd.y) * f32(1 << 9u) / L0 * select(1.0, 2.0, split) + 1e-4;
      let edge = min(min(fl2.x, 1.0 - fl2.x), min(fl2.y, 1.0 - fl2.y));
      let hedge = (1.0 - sstep(0.018, 0.018 + fwf, edge)) * min(1.0, 0.05 / fwf);
      let pc = h01(hfield >> 6u);
      var crop = vec3f(0.30, 0.27, 0.11);
      if (pc < 0.3) { crop = vec3f(0.075, 0.12, 0.03); } else if (pc < 0.55) { crop = vec3f(0.25, 0.21, 0.08); } else if (pc < 0.75) { crop = vec3f(0.115, 0.085, 0.052); } else if (pc < 0.9) { crop = vec3f(0.05, 0.10, 0.028); }
      let rc = select(vDp.y, vDp.x, ((hfield >> 3u) & 1u) == 0u) / 6.0;
      crop *= 1.0 + 0.2 * sin(rc * 6.2832) * clamp(oc - 15.5, 0.0, 1.0) + 0.5 * vari;
      crop = mix(vec3f(0.14, 0.145, 0.058), crop, clamp(oc - 8.0, 0.0, 1.0));
      let fm = sstep(0.02, 0.25, FM) * (1.0 - sstep(0.10, 0.22, slope)) * sstep(0.15, 0.24, T) * (1.0 - sstep(0.82, 0.92, T)) * sstep(2.0, 8.0, h) * (1.0 - 0.8 * fd);
      crop = mix(crop, alb, 0.38);
      alb = mix(alb, mix(crop, vec3f(0.025, 0.045, 0.02), hedge * 0.85 * clamp(oc - 8.0, 0.0, 1.0)), fm);
    }
    var rock = mix(vec3f(0.17, 0.16, 0.155), vec3f(0.33, 0.22, 0.15), sstep(0.5, 0.8, T)) * (1.0 + 0.6 * vari + 0.25 * spk);
    rock *= 0.82 + 0.26 * sin(h * 0.21 + v6 * 30.0 + v1 * 9.0) * clamp(oc - 11.0, 0.0, 1.0);      // strata
    let rockiness = sstep(0.55, 1.05, slope + 0.25 * vari);
    alb = mix(alb, rock, rockiness);
    alb = mix(alb, rock, sstep(0.12, 0.0, T) * 0.6);
    let beach = sstep(10.0, 2.0, h + 3.0 * v2) * (1.0 - rockiness);
    alb = mix(alb, vec3f(0.62, 0.54, 0.39), beach);
    let snow = sstep(0.085, 0.03, T + 0.06 * vari) * (1.0 - sstep(1.0, 1.7, slope));
    alb = mix(alb, vec3f(0.86, 0.90, 0.95), snow);
    // towns: pavement, street grid, lights
    if (U > 0.01) {
      let wS = clamp(oc - 11.0, 0.0, 1.0);
      let cb = cellHash(11, 30u, vDp); let hb = cb.h; let f = cb.f;
      let fwr = (fwd.x + fwd.y) * f32(1 << 11u) / L0 + 1e-4;
      let rd = sstep2(vec2f(0.13 + fwr), vec2f(0.13 - fwr), f);
      let town = sstep(0.04, 0.3, U);
      let park = step(0.86, h01(hb >> 4u)) * step(U, 0.8);
      let road = max(rd.x, rd.y) * wS * sstep(0.06, 0.16, U);
      let cl = cellHash(13, 31u, vDp); let hl = cl.h; let f2 = cl.f;
      let wl = clamp(oc - 12.5, 0.0, 1.0);
      // yards and paving close up; a mosaic of roofs once the real buildings have faded out
      let lot = mix(vec3f(0.15, 0.145, 0.135), alb, 0.55 * (1.0 - sstep(0.4, 0.85, U))) * (1.0 + 0.6 * vari);
      let pr = h01(hl >> 9u);
      var roofc = vec3f(0.14, 0.17, 0.19);
      if (pr < 0.4) { roofc = vec3f(0.21, 0.11, 0.075); } else if (pr < 0.7) { roofc = vec3f(0.10, 0.10, 0.115); } else if (pr < 0.9) { roofc = vec3f(0.26, 0.245, 0.22); }
      let occ = step(h01(hl >> 5u), U * 1.3) * sstep(0.1, 0.16, f2.x) * sstep(0.92, 0.86, f2.x) * sstep(0.1, 0.16, f2.y) * sstep(0.92, 0.86, f2.y);
      let farMix = sstep(1100.0, 1800.0, dist);
      let mosaic = mix(lot, roofc * (0.7 + 0.6 * h01(hl >> 13u)) * (0.75 + 0.5 * sstep(0.3, 0.7, f2.x)), mix(0.42 * min(1.0, U * 1.3), occ, wl));
      let tcol = mix(lot, mosaic, farMix);
      alb = mix(alb, tcol, town * (1.0 - park) * (1.0 - snow * 0.5));
      alb = mix(alb, vec3f(0.06, 0.06, 0.065), road);
      let lamp = exp(-dot(f2 - 0.5, f2 - 0.5) * 24.0) * step(0.45, h01(hl)) * 3.0;
      let glow = mix(0.010, lamp * 0.06 + 0.002 + road * 0.012, wl);
      let lc = mix(vec3f(1.0, 0.62, 0.28), vec3f(0.75, 0.85, 1.0), step(0.86, h01(hl >> 3u)) * wl);
      emis = lc * glow * sstep(0.03, 0.5, U) * night * 4.0;
    }
    let ndl = max(dot(n, Lv), 0.0);
    let cav = 1.0 + clamp(s.sum * 0.25, -0.2, 0.2);
    col = alb * (sunCol * sv * csh * ndl + (skyAmb + ringAmb) * (0.55 + 0.45 * n.y) * cav) + emis;
    if (snow > 0.3) { let H = normalize(Lv + Vv); col += sunCol * sv * csh * pow(max(dot(n, H), 0.0), 60.0) * 0.25 * snow; }
  }
  return vec4f(col, 1.0);
}
