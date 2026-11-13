// ---------------------------------------------------------------------------
// Terrain and hull shaders
// ---------------------------------------------------------------------------
const VS_TERRAIN = GLSL_HEAD + GLSL_NOISE + GLSL_TERRAIN + GLSL_PROJ + `
#define GRIDF ${fl(GRID)}
layout(location=0) in vec3 aGrid;   // grid x, y (0..GRID), skirt flag
layout(location=1) in vec4 aTile;   // ds0, dz0 (camera relative), size, level
uniform float uAlt, uAltE;
out vec2 vDp; out vec3 vRel; out vec2 vClim;
void main(){
  float size = aTile.z, cell = size/GRIDF;
  vec2 g = aGrid.xy;
  vec2 dp = aTile.xy + g*cell;
  // level-of-detail metric: identical to the one used on the CPU, so neighbours always agree
  float chord = 2.0*RR*sin(min(abs(dp.x)/(2.0*RR), 1.5708));
  float dist = sqrt(chord*chord + dp.y*dp.y + uAltE*uAltE);
  float r1 = size*4.0;
  float morph = clamp((dist - r1*0.86)/(r1*0.14), 0.0, 1.0);
  g -= fract(g*0.5)*2.0*morph;
  dp = aTile.xy + g*cell;
  TS s; terrLow(s, dp, 99.0);
  float oc = log2(L0*GRIDF/max(dist, 1.0));
  terrOct(s, dp, 7, NOCT, oc);
  terrFin(s);
  float h = max(s.h, 0.0) - aGrid.z*(size*0.05 + 3.0);
  float dth = dp.x/RR, sh = sin(dth*0.5), r = RR - h;
  vec3 rel = vec3(r*sin(dth), (h - uAlt) + r*2.0*sh*sh, dp.y);
  vDp = dp; vRel = rel; vClim = climate(dp, s.c);
  float w1; gl_Position = project(rel, w1);
}`;

const FS_TERRAIN = GLSL_HEAD + GLSL_NOISE + GLSL_TERRAIN + GLSL_SHADOW + GLSL_CLOUD + `
in vec2 vDp; in vec3 vRel; in vec2 vClim;
uniform vec3 uSunL, uCamL, uSunCol; uniform float uPixAng, uScN;
uniform sampler2D uTown;
layout(location=0) out vec4 oCol;
void main(){
  float dist = length(vRel);
  float oc = log2(L0/(max(dist, 0.3)*uPixAng*2.5));
  TS s; terrLow(s, vDp, oc); terrOct(s, vDp, 7, NOCT, oc); terrFin(s);
  float h = s.h; vec2 g = s.g;
  float slope = length(g);
  float dth = vDp.x/RR, cs = cos(dth), sn = sin(dth);
  vec3 P = uCamL + vRel;
  vec3 Lv = vec3(uSunL.x*cs + uSunL.y*sn, -uSunL.x*sn + uSunL.y*cs, uSunL.z);
  vec3 Vc = normalize(-vRel);
  vec3 Vv = vec3(Vc.x*cs + Vc.y*sn, -Vc.x*sn + Vc.y*cs, Vc.z);
  float sv = ringShadow(P, uSunL);
  // cloud shadow
  float csh = 1.0;
  if(sv > 0.0 && Lv.y > 0.04){
    vec2 off = Lv.xz/Lv.y*(HCLOUD - max(h, 0.0));
    float ol = length(off);
    if(ol < 90000.0 && h < HCLOUD) csh = 1.0 - 0.8*cloudDens(vDp + off, 4)*(1.0 - ol/90000.0);
  }
  float w9 = clamp(oc - 8.0, 0.0, 1.0), w13 = clamp(oc - 12.0, 0.0, 1.0), w17 = clamp(oc - 16.0, 0.0, 1.0);
  float v1 = gn(9, 11u, vDp).x*w9, v2 = gn(13, 11u, vDp).x*w13, v3 = gn(17, 11u, vDp).x*w17;
  float vari = v1*0.9 + v2*0.7 + v3*0.5;
  float v6 = gn(6, 11u, vDp).x*clamp(oc - 5.0, 0.0, 1.0);
  float T = vClim.x - max(h, 0.0)/8000.0 + v6*0.05 + v1*0.03;
  float Mo = vClim.y + v6*0.16 + v1*0.08;
  vec2 TU = texture(uTown, vec2(fract(uScN + vDp.x/${fl(CIRC)}), (uZc + vDp.y)/(2.0*HW) + 0.5)).rg;
  float U = TU.r, FM = TU.g;
  vec3 skyAmb = vec3(0.50, 0.66, 1.0)*uSunCol.r*0.085*sqrt(sv)*(0.4 + 0.6*clamp(Lv.y*3.0, 0.0, 1.0));
  vec3 ringAmb = vec3(0.50, 0.62, 0.95)*0.42;
  vec3 col; vec3 emis = vec3(0.0);
  float night = 1.0 - smoothstep(0.0, 0.25, sv*max(Lv.y, 0.0));
  bool river = s.riv > 0.8 && h >= 0.0 && U < 0.5;
  if(h < 0.0 || river){
    // ---- water ----
    float depth = river ? (s.riv - 0.8)*40.0 + 0.4 : -h;
    vec3 wcol = mix(vec3(0.03, 0.20, 0.19), vec3(0.004, 0.022, 0.065), 1.0 - exp(-depth/40.0));
    if(river) wcol = mix(vec3(0.06, 0.13, 0.09), vec3(0.012, 0.045, 0.05), 1.0 - exp(-depth/5.0));
    vec2 wn = vec2(0.0); float res = 0.0;
    for(int k=0;k<3;k++){
      int o = 12 + 2*k;
      float w = clamp(oc - float(o) + 1.0, 0.0, 1.0);
      if(w <= 0.0) break;
      float csz = L0/float(1 << o);
      float sp = sqrt(csz)*1.3;
      vec2 dir = k == 0 ? vec2(0.8, 0.6) : (k == 1 ? vec2(-0.5, 0.86) : vec2(0.2, -0.98));
      vec3 n = gnOff(o, 20u, vDp, dir*uTime*sp/csz);
      vec3 n2 = gnOff(o + 1, 21u, vDp, -dir.yx*uTime*sp*0.8/csz*2.0);
      wn += w*(n.yz*csz*0.045 + n2.yz*csz*0.02);
      res += w/3.0;
    }
    float ice = smoothstep(0.09, 0.03, T + 0.05*v1 + 0.03*v6);
    vec3 n = normalize(vec3(-wn.x*(1.0 - ice), 1.0, -wn.y*(1.0 - ice)));
    float ndl = max(dot(n, Lv), 0.0), ndv = max(dot(n, Vv), 0.001);
    float F = 0.02 + 0.98*pow(1.0 - ndv, 5.0);
    vec3 H = normalize(Lv + Vv); float nh = max(dot(n, H), 0.0);
    float al = mix(0.16, 0.05, res); float a2 = al*al;
    float dd = nh*nh*(a2 - 1.0) + 1.0; float D = a2/(PI*dd*dd);
    float Fh = 0.02 + 0.98*pow(1.0 - max(dot(Vv, H), 0.0), 5.0);
    vec3 spec = uSunCol*sv*csh*min(D*0.25, 40.0)*Fh*ndl*4.0;
    vec3 skyRefl = skyAmb*2.2 + ringAmb*0.6;
    vec3 body = wcol*(uSunCol*sv*csh*(0.25 + 0.75*ndl) + skyAmb*2.0 + ringAmb);
    float foam = river ? 0.0 : smoothstep(1.6, 0.2, depth + 1.2*v3 + 0.8*v2)*clamp(oc - 12.0, 0.0, 1.0);
    col = mix(body, skyRefl, F) + spec*(1.0 - ice);
    vec3 iceCol = vec3(0.78, 0.86, 0.93)*(0.85 + 0.6*v2 + 0.5*v1)*(uSunCol*sv*csh*ndl + skyAmb + ringAmb);
    col = mix(col, iceCol, ice);
    col = mix(col, vec3(0.9)*(uSunCol*sv*csh*ndl + skyAmb + ringAmb), foam*(1.0 - ice));
  } else {
    // ---- land ----
    vec2 mb = vec2(0.0); float spk = 0.0;
    for(int k=0;k<3;k++){
      int o = 15 + 2*k; float w = clamp(oc - float(o) + 1.0, 0.0, 1.0);
      if(w <= 0.0) break;
      vec3 nn = gn(o, 13u, vDp); float csz = L0/float(1 << o);
      mb += w*nn.yz*csz*0.22; spk += w*nn.x;
    }
    vec3 n = normalize(vec3(-g.x - mb.x, 1.0, -g.y - mb.y));
    float wc = clamp(oc - 3.0, 0.0, 1.0);
    vec3 desert = mix(vec3(0.60, 0.42, 0.23), vec3(0.46, 0.21, 0.11), smoothstep(-0.12, 0.25, gn(4, 12u, vDp).x*wc + 0.3*v6));
    vec3 savanna = vec3(0.30, 0.25, 0.10), jungle = vec3(0.022, 0.075, 0.022), steppe = vec3(0.26, 0.23, 0.11);
    vec3 grass = mix(vec3(0.05, 0.10, 0.03), vec3(0.17, 0.15, 0.07), clamp(0.5 + 1.6*v6 + 1.2*v1, 0.0, 1.0)*0.6), forest = vec3(0.025, 0.062, 0.022), tundra = vec3(0.20, 0.18, 0.13), taiga = vec3(0.03, 0.06, 0.04);
    vec3 warm = mix(desert, mix(savanna, jungle, smoothstep(0.5, 0.7, Mo)), smoothstep(0.26, 0.46, Mo));
    vec3 temp = mix(steppe, mix(grass, forest, smoothstep(0.5, 0.68, Mo)), smoothstep(0.22, 0.42, Mo));
    vec3 cold = mix(tundra, taiga, smoothstep(0.42, 0.65, Mo));
    vec3 alb = mix(cold, temp, smoothstep(0.2, 0.34, T));
    alb = mix(alb, warm, smoothstep(0.58, 0.74, T));
    // forest canopy where trees grow (same rule as the tree scatter)
    float fd = forestDensity(T, Mo, h, slope);
    vec3 canopy = T > 0.62 ? vec3(0.016, 0.05, 0.014) : (T < 0.3 ? vec3(0.012, 0.03, 0.017) : vec3(0.02, 0.046, 0.014));
    alb = mix(alb, canopy*(1.0 + 1.6*v2 + 1.2*v3), fd*0.9);
    alb *= 1.0 + 0.8*vari + 0.35*spk;
    // farmland around the settlements: a patchwork of fields with hedges and crop rows
    if(FM > 0.02){
      vec2 ff; uint hf = cellHash(9, 33u, vDp, ff);
      bool split = (hf & 3u) != 0u;
      if(!split){ vec2 fb; hf = cellHash(8, 33u, vDp, fb); if((hf & 1u) == 0u){ ff = fb; } else { hf = cellHash(9, 33u, vDp, ff); } }
      vec2 sub = step(0.5, ff);
      uint hfield = split ? hash2(ivec2(int(sub.x) + 2*int(sub.y), 3), hf) : hf;
      vec2 fl2 = split ? fract(ff*2.0) : ff;
      float fwf = (fwidth(vDp.x) + fwidth(vDp.y))*float(1 << 9)/L0*(split ? 2.0 : 1.0) + 1e-4;
      float edge = min(min(fl2.x, 1.0 - fl2.x), min(fl2.y, 1.0 - fl2.y));
      float hedge = (1.0 - smoothstep(0.018, 0.018 + fwf, edge))*min(1.0, 0.05/fwf);
      float pc = h01(hfield >> 6);
      vec3 crop = pc < 0.3 ? vec3(0.075, 0.12, 0.03) : (pc < 0.55 ? vec3(0.25, 0.21, 0.08) : (pc < 0.75 ? vec3(0.115, 0.085, 0.052) : (pc < 0.9 ? vec3(0.05, 0.10, 0.028) : vec3(0.30, 0.27, 0.11))));
      float rc = (((hfield >> 3) & 1u) == 0u ? vDp.x : vDp.y)/6.0;
      crop *= 1.0 + 0.2*sin(rc*6.2832)*clamp(oc - 15.5, 0.0, 1.0) + 0.5*vari;
      crop = mix(vec3(0.14, 0.145, 0.058), crop, clamp(oc - 8.0, 0.0, 1.0));
      float fm = smoothstep(0.02, 0.25, FM)*(1.0 - smoothstep(0.10, 0.22, slope))*smoothstep(0.15, 0.24, T)*(1.0 - smoothstep(0.82, 0.92, T))*smoothstep(2.0, 8.0, h)*(1.0 - 0.8*fd);
      crop = mix(crop, alb, 0.38);
      alb = mix(alb, mix(crop, vec3(0.025, 0.045, 0.02), hedge*0.85*clamp(oc - 8.0, 0.0, 1.0)), fm);
    }
    vec3 rock = mix(vec3(0.17, 0.16, 0.155), vec3(0.33, 0.22, 0.15), smoothstep(0.5, 0.8, T))*(1.0 + 0.6*vari + 0.25*spk);
    rock *= 0.82 + 0.26*sin(h*0.21 + v6*30.0 + v1*9.0)*clamp(oc - 11.0, 0.0, 1.0);      // strata
    float rockiness = smoothstep(0.55, 1.05, slope + 0.25*vari);
    alb = mix(alb, rock, rockiness);
    alb = mix(alb, rock, smoothstep(0.12, 0.0, T)*0.6);
    float beach = smoothstep(10.0, 2.0, h + 3.0*v2)*(1.0 - rockiness);
    alb = mix(alb, vec3(0.62, 0.54, 0.39), beach);
    float snow = smoothstep(0.085, 0.03, T + 0.06*vari)*(1.0 - smoothstep(1.0, 1.7, slope));
    alb = mix(alb, vec3(0.86, 0.90, 0.95), snow);
    // towns: pavement, street grid, lights
    if(U > 0.01){
      float wS = clamp(oc - 11.0, 0.0, 1.0);
      vec2 f; uint hb = cellHash(11, 30u, vDp, f);
      float fwr = fwidth(vDp.x)*float(1 << 11)/L0 + fwidth(vDp.y)*float(1 << 11)/L0 + 1e-4;
      vec2 rd = smoothstep(vec2(0.13) + fwr, vec2(0.13) - fwr, f);
      float town = smoothstep(0.04, 0.3, U);
      float park = step(0.86, h01(hb >> 4))*step(U, 0.8);
      float road = max(rd.x, rd.y)*wS*smoothstep(0.06, 0.16, U);
      vec2 f2; uint hl = cellHash(13, 31u, vDp, f2);
      float wl = clamp(oc - 12.5, 0.0, 1.0);
      // yards and paving close up; a mosaic of roofs once the real buildings have faded out
      vec3 lot = mix(vec3(0.15, 0.145, 0.135), alb, 0.55*(1.0 - smoothstep(0.4, 0.85, U)))*(1.0 + 0.6*vari);
      float pr = h01(hl >> 9);
      vec3 roofc = pr < 0.4 ? vec3(0.21, 0.11, 0.075) : (pr < 0.7 ? vec3(0.10, 0.10, 0.115) : (pr < 0.9 ? vec3(0.26, 0.245, 0.22) : vec3(0.14, 0.17, 0.19)));
      float occ = step(h01(hl >> 5), U*1.3)*smoothstep(0.1, 0.16, f2.x)*smoothstep(0.92, 0.86, f2.x)*smoothstep(0.1, 0.16, f2.y)*smoothstep(0.92, 0.86, f2.y);
      float farMix = smoothstep(1100.0, 1800.0, dist);
      vec3 mosaic = mix(lot, roofc*(0.7 + 0.6*h01(hl >> 13))*(0.75 + 0.5*smoothstep(0.3, 0.7, f2.x)), mix(0.42*min(1.0, U*1.3), occ, wl));
      vec3 tcol = mix(lot, mosaic, farMix);
      alb = mix(alb, tcol, town*(1.0 - park)*(1.0 - snow*0.5));
      alb = mix(alb, vec3(0.06, 0.06, 0.065), road);
      float lamp = exp(-dot(f2 - 0.5, f2 - 0.5)*24.0)*step(0.45, h01(hl))*3.0;
      float glow = mix(0.010, lamp*0.06 + 0.002 + road*0.012, wl);
      vec3 lc = mix(vec3(1.0, 0.62, 0.28), vec3(0.75, 0.85, 1.0), step(0.86, h01(hl >> 3))*wl);
      emis = lc*glow*smoothstep(0.03, 0.5, U)*night*4.0;
    }
    float ndl = max(dot(n, Lv), 0.0);
    float cav = 1.0 + clamp(s.sum*0.25, -0.2, 0.2);
    col = alb*(uSunCol*sv*csh*ndl + (skyAmb + ringAmb)*(0.55 + 0.45*n.y)*cav) + emis;
    if(snow > 0.3){ vec3 H = normalize(Lv + Vv); col += uSunCol*sv*csh*pow(max(dot(n, H), 0.0), 60.0)*0.25*snow; }
  }
  oCol = vec4(col, 1.0);
}`;

// Hull: rim walls, outer faces and the underside, swept from a short profile.
const VS_HULL = GLSL_HEAD + GLSL_PROJ + `
layout(location=0) in vec4 aHull;  // segment index, profile point, face id, unused
uniform float uCamJ, uCamJf, uRelZ[8], uRelH[8], uProfH[8], uProfZ[8];
out float vDs; out vec2 vHZ; out vec3 vRel; flat out float vFace; out float vW1;
void main(){
  int k = int(aHull.y);
  float dth = ((aHull.x - uCamJ) - uCamJf)*${fl(2 * Math.PI / HULLSEG)};
  float hh = uProfH[k], r = RR - hh, sh = sin(dth*0.5);
  vec3 rel = vec3(r*sin(dth), uRelH[k] + r*2.0*sh*sh, uRelZ[k]);
  vDs = dth*RR; vHZ = vec2(hh, uProfZ[k]); vRel = rel; vFace = aHull.z;
  gl_Position = project(rel, vW1);
}`;

const FS_HULL = GLSL_HEAD + GLSL_NOISE + GLSL_SHADOW + `
in float vDs; in vec2 vHZ; in vec3 vRel; flat in float vFace; in float vW1;
uniform vec3 uSunL, uCamL, uSunCol; uniform float uLogK;
layout(location=0) out vec4 oCol;
void main(){
  gl_FragDepth = log2(max(vW1, 1e-6))*uLogK;
  int face = int(vFace + 0.5);
  float dth = vDs/RR, cs = cos(dth), sn = sin(dth);
  bool wall = (face == 0 || face == 2 || face == 4 || face == 6), inner = (face == 0 || face == 6);
  vec3 nl = face == 1 || face == 5 ? vec3(0., 1., 0.) : (face == 3 ? vec3(0., -1., 0.) : (face == 0 || face == 4 ? vec3(0., 0., 1.) : vec3(0., 0., -1.)));
  vec3 tv = wall ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  float v = wall ? vHZ.x : vHZ.y;
  float fwu = fwidth(vDs), fwvv = fwidth(v);
  vec2 bump = vec2(0.0); float shade = 1.0; vec3 emis = vec3(0.0);
  // nested plating: 10 km plates down to 39 m panels, each with bevelled seams
  for(int k=0;k<5;k++){
    int o = 4 + 2*k;
    float fr = float(1 << o)/L0;
    float qx = uFrac[o].x + vDs*fr, ix = floor(qx), fx = qx - ix;
    float qv = v*fr, iv = floor(qv), fv = qv - iv;
    float fwx = fwu*fr + 1e-6, fwv = fwvv*fr + 1e-6;
    float fade = clamp(1.4 - max(fwx, fwv)*2.5, 0.0, 1.0);
    if(fade <= 0.0) break;
    int m = (${NC0} << o) - 1;
    uint hsh = hash2(ivec2((uCell[o].x + int(ix)) & m, int(iv) + 7919*face), 40u + uint(k));
    float rnd = h01(hsh), rnd2 = h01(hsh >> 8);
    shade *= 1.0 + (k == 0 ? 0.6 : 0.42)*fade*(rnd - 0.5);
    vec2 e = vec2(min(fx, 1.0 - fx), min(fv, 1.0 - fv));
    vec2 fw2 = vec2(fwx, fwv);
    vec2 seam = clamp((0.016 - e)/fw2 + 0.5, 0.0, 1.0)*min(vec2(1.0), 0.032/fw2);
    shade *= 1.0 - 0.6*max(seam.x, seam.y)*fade;
    vec2 bev = (1.0 - smoothstep(vec2(0.0), vec2(0.07) + fw2, e))*vec2(fx < 0.5 ? -1.0 : 1.0, fv < 0.5 ? -1.0 : 1.0);
    bump += bev*fade*(rnd2 > 0.45 ? 0.6 : -0.4);
    if(k == 0 && !inner){
      // glowing conduits along the largest seams
      vec2 g = clamp((0.005 - e)/fw2 + 0.5, 0.0, 1.0)*min(vec2(1.0), 0.010/fw2);
      emis += (face == 3 ? vec3(1.0, 0.50, 0.18)*2.4 : vec3(0.30, 0.70, 1.0)*0.8)*max(g.x, g.y);
    }
    if(k == 1 && rnd > 0.80 && !inner){
      // radiator fields: fine ribs, a faint heat glow underneath
      float st = fract(fv*18.0); float fws = fwv*18.0;
      float rib = clamp((0.3 - abs(st - 0.5))/max(fws, 1e-4) + 0.5, 0.0, 1.0)*clamp(1.5 - fws*2.0, 0.0, 1.0);
      shade *= 1.0 + 0.5*rib*fade; bump.y += (st - 0.5)*rib*fade*0.8;
      if(face == 3) emis += vec3(1.0, 0.25, 0.07)*0.022*fade*step(0.06, e.x)*step(0.06, e.y);
    }
    if(k == 2 && rnd > 0.87){
      // light arrays
      vec2 d4 = fract(vec2(fx, fv)*4.0) - 0.5; vec2 fw4 = fw2*4.0;
      float dot_ = exp(-dot(d4, d4)/(0.012 + dot(fw4, fw4)))*min(1.0, 0.02/(dot(fw4, fw4) + 0.02))*step(0.1, e.x)*step(0.1, e.y);
      emis += mix(vec3(1.0, 0.78, 0.5), vec3(0.6, 0.85, 1.0), step(0.5, rnd2))*dot_*fade*5.0;
    }
    if(k == 3 && rnd > 0.92){
      float wv = smoothstep(0.28, 0.33, fx)*smoothstep(0.72, 0.67, fx)*smoothstep(0.40, 0.45, fv)*smoothstep(0.60, 0.55, fv);
      emis += vec3(1.0, 0.8, 0.5)*wv*fade*4.0;
    }
  }
  if(inner){
    // buttresses every 5 km and habitat terraces every 2.5 km up the inside of the rim wall
    float fr = float(1 << 5)/L0; float qx = uFrac[5].x + vDs*fr, fx = fract(qx), fwx = fwu*fr + 1e-6;
    float rb = abs(fx - 0.5);
    float rib = clamp((0.09 - rb)/fwx + 0.5, 0.0, 1.0)*clamp(1.6 - fwx*3.0, 0.0, 1.0);
    shade *= 1.0 + 0.55*rib; bump.x += sign(fx - 0.5)*smoothstep(0.05, 0.09, rb)*rib*1.2;
    float qh = vHZ.x/2500.0, fh = fract(qh), fwh = fwvv/2500.0 + 1e-6;
    float ter = clamp((0.02 - abs(fh - 0.5))/fwh + 0.5, 0.0, 1.0)*min(1.0, 0.04/fwh);
    shade *= 1.0 - 0.4*ter;
    float q2 = uFrac[10].x + vDs*float(1 << 10)/L0; float f2 = fract(q2), fw2x = fwu*float(1 << 10)/L0 + 1e-6;
    float lights = clamp((0.25 - abs(f2 - 0.5))/fw2x + 0.5, 0.0, 1.0);
    lights = mix(0.5, lights, clamp(1.5 - fw2x*2.0, 0.0, 1.0));
    emis += vec3(1.0, 0.70, 0.36)*clamp((0.006 - abs(fh - 0.47))/fwh + 0.5, 0.0, 1.0)*min(1.0, 0.012/fwh)*lights*1.6*step(600.0, vHZ.x);
  }
  if(face == 1 || face == 5){
    // running lights along the top of the rim wall
    float qx = uFrac[9].x + vDs*float(1 << 9)/L0; float fx = fract(qx); float fwx = fwu*float(1 << 9)/L0 + 1e-5;
    float mid = abs(abs(vHZ.y) - (HW + TWALL*0.5))/TWALL;
    float dot_ = exp(-pow((fx - 0.5)/max(0.04, fwx), 2.0))*min(1.0, 0.04/fwx)*exp(-mid*mid*60.0);
    emis += vec3(1.0, 0.45, 0.15)*dot_*18.0;
  }
  vec3 n = normalize(nl + vec3(1., 0., 0.)*bump.x*0.5 + tv*bump.y*0.5);
  vec3 Lv = vec3(uSunL.x*cs + uSunL.y*sn, -uSunL.x*sn + uSunL.y*cs, uSunL.z);
  vec3 P = uCamL + vRel;
  float sv = ringShadow(P + vec3(-sn*nl.y, cs*nl.y, nl.z)*40.0, uSunL);
  vec3 alb = vec3(0.075, 0.08, 0.092)*shade*(inner ? vec3(1.55, 1.45, 1.3) : vec3(1.0));
  float ndl = max(dot(n, Lv), 0.0);
  vec3 Vc = normalize(-vRel); vec3 Vv = vec3(Vc.x*cs + Vc.y*sn, -Vc.x*sn + Vc.y*cs, Vc.z);
  vec3 H = normalize(Lv + Vv);
  float spec = pow(max(dot(n, H), 0.0), 48.0);
  float fres = pow(1.0 - max(dot(n, Vv), 0.0), 4.0);
  vec3 col = alb*(uSunCol*sv*ndl + vec3(0.5, 0.6, 0.9)*(0.14 + 0.10*n.y*nl.y))
           + uSunCol*sv*ndl*spec*0.22 + vec3(0.5, 0.6, 0.9)*0.05*fres + emis;
  oCol = vec4(col, 1.0);
}`;
