// ---------------------------------------------------------------------------
// Composite pass: starfield, lensed black hole, clouds and atmosphere,
// applied over the scene colour using its logarithmic depth.
// ---------------------------------------------------------------------------
const VS_QUAD = `#version 300 es
layout(location=0) in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos*0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const GLSL_SKY = `
uniform vec3 uBH;        // direction of the black hole in the sky frame
uniform mat3 uDiskM;     // sky frame -> disk frame (z = disk normal)
uniform float uPixAng;
#define BHD 60.0
#define RIN 3.0
#define ROUT 11.5
uint hash3(ivec3 c){
  uint x = uint(c.x)*0x9E3779B1u + uint(c.y)*0x85EBCA77u + uint(c.z)*0xC2B2AE3Du;
  x ^= x >> 15; x *= 0x2C1B3C6Du; x ^= x >> 12; x *= 0x297A2D39u; x ^= x >> 15; return x;
}
float vn3(vec3 p){
  vec3 ip = floor(p), f = p - ip; ivec3 c = ivec3(ip);
  vec3 u = f*f*(3.0 - 2.0*f);
  float a = mix(mix(mix(h01(hash3(c)), h01(hash3(c + ivec3(1,0,0))), u.x), mix(h01(hash3(c + ivec3(0,1,0))), h01(hash3(c + ivec3(1,1,0))), u.x), u.y),
                mix(mix(h01(hash3(c + ivec3(0,0,1))), h01(hash3(c + ivec3(1,0,1))), u.x), mix(h01(hash3(c + ivec3(0,1,1))), h01(hash3(c + ivec3(1,1,1))), u.x), u.y), u.z);
  return a;
}
float fbm3(vec3 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += a*vn3(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
vec3 starTint(float t){
  return t < 0.25 ? mix(vec3(0.62, 0.74, 1.0), vec3(0.9, 0.94, 1.0), t*4.0)
       : (t < 0.7 ? mix(vec3(0.9, 0.94, 1.0), vec3(1.0, 0.93, 0.78), (t - 0.25)/0.45) : mix(vec3(1.0, 0.93, 0.78), vec3(1.0, 0.66, 0.42), (t - 0.7)/0.3));
}
const vec3 GALN = vec3(0.469, -0.625, 0.625);   // normal of the galactic plane
vec3 stars(vec3 d){
  // deliberately sparse: a few pale points and the faintest trace of a galactic band
  vec3 a = abs(d); vec2 uv; int face;
  if(a.x >= a.y && a.x >= a.z){ uv = d.yz/a.x; face = d.x > 0.0 ? 0 : 1; }
  else if(a.y >= a.z){ uv = d.xz/a.y; face = d.y > 0.0 ? 2 : 3; }
  else { uv = d.xy/a.z; face = d.z > 0.0 ? 4 : 5; }
  float lat = dot(d, GALN);
  float band = exp(-lat*lat/0.03);
  vec3 col = vec3(0.0);
  for(int k=0;k<2;k++){
    float N = k == 0 ? 13.0 : 34.0;
    vec2 q = (uv*0.5 + 0.5)*N; vec2 ip = floor(q); vec2 f = q - ip;
    uint hs = hash2(ivec2(ip) + ivec2(face*4099, k*131), 77u);
    uint h2 = hash2(ivec2(ip) + ivec2(k*57, face*977), 91u);
    float m = h01(h2);
    float thr = k == 0 ? 0.5 : 0.80 - 0.25*band;
    if(m < thr) continue;
    m = (m - thr)/(1.0 - thr);
    vec2 sp = 0.12 + 0.76*vec2(float(hs & 0xFFFFu), float(hs >> 16))/65535.0;
    float bright = k == 0 ? 0.10 + 0.75*m*m*m : 0.035 + 0.10*m;
    float dd = length(f - sp)*2.0/N;
    float sz = max(uPixAng*1.05, 0.0007)*(k == 0 ? 1.0 + 0.5*m : 1.0);
    float I = bright*exp(-dd*dd/(sz*sz));
    col += mix(vec3(1.0), starTint(h01(h2 >> 7)), 0.35)*I;
  }
  float n1 = fbm3(d*3.1 + 11.0);
  col += vec3(0.55, 0.62, 0.80)*band*(0.3 + 0.7*n1)*0.0035;
  return col;
}
// periodic value noise for the accretion disk (x wraps every wx cells)
float pvn(vec2 q, int wx){
  vec2 ip = floor(q), f = q - ip; ivec2 c = ivec2(ip); vec2 u = f*f*(3.0 - 2.0*f);
  int x0 = ((c.x % wx) + wx) % wx, x1 = (x0 + 1) % wx;
  return mix(mix(h01(hash2(ivec2(x0, c.y), 5u)), h01(hash2(ivec2(x1, c.y), 5u)), u.x),
             mix(h01(hash2(ivec2(x0, c.y + 1), 5u)), h01(hash2(ivec2(x1, c.y + 1), 5u)), u.x), u.y);
}
float diskTex(float r, float ang){
  float a = ang/(2.0*PI);
  float n = pvn(vec2(a*14.0, r*1.7), 14)*0.5 + pvn(vec2(a*40.0, r*4.3 + 9.0), 40)*0.3 + pvn(vec2(a*96.0, r*11.0 + 3.0), 96)*0.2;
  return n;
}
vec3 diskRamp(float t){
  t = clamp(t, 0.0, 1.4);
  return t < 0.3 ? mix(vec3(0.45, 0.06, 0.008), vec3(1.0, 0.33, 0.07), t/0.3)
       : (t < 0.7 ? mix(vec3(1.0, 0.33, 0.07), vec3(1.0, 0.70, 0.36), (t - 0.3)/0.4) : mix(vec3(1.0, 0.70, 0.36), vec3(1.0, 0.95, 0.88), min(1.0, (t - 0.7)/0.5)));
}
vec4 diskSample(vec3 hit, vec3 vel){
  vec3 xl = uDiskM*hit;
  float r = length(xl.xy);
  if(r < RIN || r > ROUT) return vec4(0.0);
  float ang = atan(xl.y, xl.x);
  float om = 0.55*pow(r/RIN, -1.5);
  float T = 46.0;
  float p1 = fract(uTime/T), p2 = fract(uTime/T + 0.5);
  float tex = diskTex(r, ang + om*(p1 - 0.5)*T)*(1.0 - abs(2.0*p1 - 1.0)) + diskTex(r, ang + om*(p2 - 0.5)*T + 2.4)*(1.0 - abs(2.0*p2 - 1.0));
  float bands = 0.72 + 0.28*sin(r*6.5 + tex*5.0);
  float tt = pow(RIN/r, 0.75);
  float I = pow(tt, 3.0)*(0.35 + 1.1*tex)*bands*smoothstep(RIN, RIN + 0.35, r)*smoothstep(ROUT, ROUT*0.62, r);
  vec3 nd = vec3(uDiskM[0][2], uDiskM[1][2], uDiskM[2][2]);
  vec3 vdir = normalize(cross(nd, hit));
  float beta = sqrt(0.5/r);
  float dop = sqrt(1.0 - beta*beta)/(1.0 - beta*dot(vdir, -normalize(vel)));
  float shift = dop*sqrt(1.0 - 1.0/r);
  vec3 c = diskRamp(tt*shift*1.15)*I*pow(shift, 3.0)*34.0;
  float al = clamp(I*5.0, 0.0, 1.0)*0.94;
  return vec4(c*al, al);
}
// Sky radiance along direction v (sky frame), including the black hole.
vec3 sky(vec3 v){
  float cosp = dot(v, uBH);
  float sinp = sqrt(max(1.0 - cosp*cosp, 0.0));
  float b = BHD*sinp;
  vec3 n = normalize(uBH - v*cosp + 1e-9);
  // weak-field deflection for an observer at distance BHD
  float alpha = (1.0 + cosp)/max(b, 1e-3)*(1.0 + 1.47*(1.0 + cosp)*0.5/max(b, 1e-3));
  vec3 vWeak = normalize(v*cos(alpha) + n*sin(alpha));
  if(cosp < 0.0 || b > 15.0) return stars(vWeak);
  // numerical null geodesic (units of the Schwarzschild radius)
  vec3 x = -uBH*BHD; vec3 vel = v;
  float h2 = dot(cross(x, vel), cross(x, vel));
  vec3 nd = vec3(uDiskM[0][2], uDiskM[1][2], uDiskM[2][2]);
  vec3 col = vec3(0.0); float A = 0.0; bool captured = false;
  for(int i=0;i<150;i++){
    float r2 = dot(x, x);
    if(r2 < 1.0){ captured = true; break; }
    if(r2 > (BHD + 1.0)*(BHD + 1.0) && dot(x, vel) > 0.0) break;
    float r = sqrt(r2);
    float dt = r < 9.0 ? 0.07*r : 0.16*r;
    vel += -1.5*h2*x/(r2*r2*r)*dt;
    vec3 xn = x + vel*dt;
    float z0 = dot(nd, x), z1 = dot(nd, xn);
    if(z0*z1 < 0.0 && A < 0.99){
      vec4 ds = diskSample(mix(x, xn, z0/(z0 - z1)), vel);
      col += (1.0 - A)*ds.rgb; A += (1.0 - A)*ds.a;
    }
    x = xn;
  }
  if(!captured){
    vec3 dOut = normalize(vel);
    dOut = normalize(mix(dOut, vWeak, smoothstep(12.5, 15.0, b)));
    col += (1.0 - A)*stars(dOut);
  }
  return col;
}
`;

const FS_COMPOSITE = GLSL_HEAD + GLSL_NOISE + GLSL_SHADOW + GLSL_CLOUD + GLSL_SKY + `
in vec2 vUv;
uniform sampler2D uScene, uDepth;
uniform mat3 uV2L, uL2Sky; uniform vec2 uTanF; uniform vec3 uCamL, uSunL, uSunE; uniform float uAlt, uLogK;
layout(location=0) out vec4 oCol;
const vec3 BR = vec3(5.0e-6, 11.6e-6, 28.4e-6);
const float BM = 5.0e-6, HR = 8000.0, HM = 1500.0;
vec2 cylT(vec2 o, vec2 d, float r){
  float a = dot(d, d), b = dot(o, d), c = dot(o, o) - r*r, disc = b*b - a*c;
  if(disc < 0.0) return vec2(1e30, -1e30);
  float sq = sqrt(disc); return vec2((-b - sq)/a, (-b + sq)/a);
}
vec3 gS, gT; float gPhR, gPhM, gJit;
void atmo(vec3 o, vec3 d, float ta, float tb, int n){
  if(tb <= ta) return;
  float dt = (tb - ta)/float(n);
  for(int i=0;i<n;i++){
    vec3 P = o + d*(ta + (float(i) + gJit)*dt);
    float rho = length(P.xy), h = max(RR - rho, 0.0);
    float zf = smoothstep(HW, HW - 2500.0, abs(P.z));
    float dR = exp(-h/HR)*zf, dM = exp(-h/HM)*zf;
    vec3 ext = BR*dR + BM*1.1*dM + 1e-12;
    vec3 Ts = exp(-ext*dt);
    float mu = -dot(P.xy, uSunL.xy)/rho;
    float sv = ringShadow(P, uSunL);
    vec3 sunT = exp(-(BR*HR*dR + BM*1.1*HM*dM)/max(mu, 0.03))*sv;
    vec3 scat = (BR*dR*gPhR + BM*dM*gPhM)*sunT*uSunE
              + BR*dR*(uSunE*0.012*sqrt(sv)*exp(-BR*HR*dR*3.0) + vec3(0.02, 0.025, 0.04));
    gS += gT*scat*(1.0 - Ts)/ext;
    gT *= Ts;
  }
}
void cloudEvent(vec3 o, vec3 d, float t, bool nearCam){
  vec3 P = o + d*t;
  if(abs(P.z) > HW) return;
  vec2 dp = vec2(RR*atan(P.x, -P.y), P.z - uZc);
  int octs = clamp(int(log2(L0/(t*uPixAng*2.0))) - 3, 2, 6);
  float dens = cloudDens(dp, octs);
  if(dens < 0.004) return;
  float rho = length(P.xy);
  vec3 up = vec3(-P.xy/rho, 0.0);
  float mu = dot(up, uSunL);
  vec3 tang = uSunL - up*mu;
  vec3 P2 = P + tang*900.0/max(mu, 0.25);
  float d2 = cloudDens(vec2(RR*atan(P2.x, -P2.y), P2.z - uZc), 3);
  float sv = ringShadow(P, uSunL);
  float dR = exp(-HCLOUD/HR);
  vec3 sunT = exp(-(BR*HR*dR)/max(mu, 0.03))*sv*step(0.0, mu);
  float below = step(0.0, dot(d, up));           // 1 when the ray is travelling upward through the deck
  vec3 lit = uSunE/PI*sunT*(0.30 + 0.70*exp(-2.4*d2))*mix(1.0, 0.55 + 0.45*exp(-3.0*dens), below);
  vec3 amb = uSunE/PI*0.16*vec3(0.55, 0.70, 1.0)*sqrt(sv) + vec3(0.5, 0.62, 0.95)*0.22;
  vec3 c = 0.55*(lit + amb*(0.6 + 0.4*exp(-2.0*dens)));
  float al = smoothstep(0.0, 0.55, dens);
  if(nearCam) al *= smoothstep(0.0, 600.0, abs(uAlt - HCLOUD));
  gS += gT*c*al; gT *= 1.0 - al;
}
// march one atmosphere segment, splitting it at cloud-deck crossings
void segment(vec3 o, vec3 d, float ta, float tb, vec2 tc, int n, bool first){
  if(tb <= ta) return;
  float c0 = (tc.x > ta && tc.x < tb) ? tc.x : -1.0;
  float c1 = (tc.y > ta && tc.y < tb) ? tc.y : -1.0;
  if(c0 < 0.0){ c0 = c1; c1 = -1.0; }
  if(c0 < 0.0){ atmo(o, d, ta, tb, n); return; }
  atmo(o, d, ta, c0, n/2 + 1); cloudEvent(o, d, c0, first);
  if(c1 < 0.0){ atmo(o, d, c0, tb, n/2 + 1); return; }
  atmo(o, d, c0, c1, n/2); cloudEvent(o, d, c1, false);
  atmo(o, d, c1, tb, n/3 + 1);
}
void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec3 dv = vec3(ndc*uTanF, -1.0);
  float lenv = length(dv);
  vec3 d = uV2L*(dv/lenv);
  float dep = texture(uDepth, vUv).r;
  vec3 col; float tmax;
  if(dep >= 0.9999999){ col = sky(uL2Sky*d); tmax = 1e30; }
  else { col = texture(uScene, vUv).rgb; tmax = (exp2(dep/uLogK) - 1.0)*lenv; }
  if(dot(d.xy, d.xy) < 1e-10) d.xy += vec2(1e-5);
  vec3 o = uCamL;
  vec2 tR = cylT(o.xy, d.xy, RR), tI = cylT(o.xy, d.xy, RR - HATM), tC = cylT(o.xy, d.xy, RR - HCLOUD);
  // z slab
  float tz0 = -1e30, tz1 = 1e30;
  if(abs(d.z) > 1e-9){ float a = (-HW - o.z)/d.z, b = (HW - o.z)/d.z; tz0 = min(a, b); tz1 = max(a, b); }
  else if(abs(o.z) > HW){ tz1 = -1e30; }
  float lo = max(max(tR.x, 0.0), tz0), hi = min(min(tR.y, tmax), tz1);
  gS = vec3(0.0); gT = vec3(1.0);
  gJit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTime*7.31);
  float cg = dot(d, uSunL);
  gPhR = 3.0/(16.0*PI)*(1.0 + cg*cg);
  float g = 0.76; gPhM = (1.0 - g*g)/(4.0*PI*pow(1.0 + g*g - 2.0*g*cg, 1.5));
  if(hi > lo){
    if(tI.x < tI.y){
      segment(o, d, lo, min(tI.x, hi), tC, 10, true);
      segment(o, d, max(tI.y, lo), hi, tC, 7, false);
    } else {
      segment(o, d, lo, hi, tC, 12, true);
    }
  }
  if(dep >= 0.9999999){ float skl = dot(gS, vec3(0.3, 0.5, 0.2)); col *= 1.0/(1.0 + skl*skl*400.0) + smoothstep(0.5, 2.0, max(col.r, col.g)); }
  col = col*gT + gS;
  // inside the cloud deck: local fog
  float dh = abs(uAlt - HCLOUD);
  if(dh < 600.0 && abs(uZc) < HW){
    float dens = cloudDens(vec2(0.0), 6);
    float fog = dens*(1.0 - dh/600.0);
    float sv = ringShadow(o, uSunL);
    vec3 fc = uSunE/PI*(0.55*sv + 0.1) + vec3(0.1, 0.12, 0.18);
    col = mix(col, fc, clamp(fog*1.2, 0.0, 0.96)*(1.0 - exp(-min(tmax, 1e6)/400.0)));
  }
  oCol = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------------------
// Post: bloom chain, eye adaptation, tone mapping
// ---------------------------------------------------------------------------
const FS_DOWN = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uFirst; out vec4 oCol;
void main(){
  vec3 a = texture(uTex, vUv + uTexel*vec2(-1., -1.)).rgb, b = texture(uTex, vUv + uTexel*vec2(1., -1.)).rgb;
  vec3 c = texture(uTex, vUv + uTexel*vec2(-1., 1.)).rgb, d = texture(uTex, vUv + uTexel*vec2(1., 1.)).rgb;
  vec3 e = texture(uTex, vUv).rgb;
  if(uFirst > 0.5){
    // soft-knee prefilter and firefly suppression on the first downsample
    float wa = 1./(1. + max(a.r, max(a.g, a.b))*0.15), wb = 1./(1. + max(b.r, max(b.g, b.b))*0.15), wc = 1./(1. + max(c.r, max(c.g, c.b))*0.15), wd = 1./(1. + max(d.r, max(d.g, d.b))*0.15), we = 1./(1. + max(e.r, max(e.g, e.b))*0.15);
    vec3 s = (a*wa + b*wb + c*wc + d*wd + e*we*2.)/(wa + wb + wc + wd + we*2.);
    oCol = vec4(min(s, vec3(60.0)), 1.0);
  } else oCol = vec4((a + b + c + d)*0.2 + e*0.2, 1.0);
}`;
const FS_UP = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex, uAdd; uniform vec2 uTexel; uniform float uMix; out vec4 oCol;
void main(){
  vec3 s = texture(uTex, vUv + uTexel*vec2(-1., -1.)).rgb + texture(uTex, vUv + uTexel*vec2(1., -1.)).rgb
         + texture(uTex, vUv + uTexel*vec2(-1., 1.)).rgb + texture(uTex, vUv + uTexel*vec2(1., 1.)).rgb;
  s = s*0.125 + texture(uTex, vUv).rgb*0.5;
  oCol = vec4(mix(texture(uAdd, vUv).rgb, s, uMix), 1.0);
}`;
const FS_ADAPT = `#version 300 es
precision highp float; uniform sampler2D uTex, uPrev; uniform float uRate, uExpMax; out vec4 oCol;
void main(){
  float ls = 0.0, p4 = 0.0;
  for(int y=0;y<7;y++) for(int x=0;x<12;x++){
    vec3 c = texture(uTex, (vec2(float(x), float(y)) + 0.5)/vec2(12., 7.)).rgb;
    float l = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.02, 8.0);
    ls += log(l); float l2 = l*l; p4 += l2*l2;
  }
  float la = exp(ls/84.0), hp = pow(p4/84.0, 0.25);
  float target = clamp(min(0.20/la, 0.62/hp), 0.06, uExpMax);
  float prev = texture(uPrev, vec2(0.5)).r;
  if(!(prev > 0.0)) prev = target;
  oCol = vec4(mix(prev, target, uRate));
}`;
const FS_TONE = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex, uBloom, uExp; uniform vec2 uRes; uniform float uTime, uFade; out vec4 oCol;
vec3 aces(vec3 x){ return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }
float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){
  float ex = texture(uExp, vec2(0.5)).r;
  vec3 c = texture(uTex, vUv).rgb;
  vec3 b = texture(uBloom, vUv).rgb;
  c = mix(c, b, 0.075) + b*0.02;
  c *= ex;
  vec2 q = vUv - 0.5; q.x *= uRes.x/uRes.y;
  c *= 1.0 - 0.32*smoothstep(0.35, 1.05, length(q));
  c = aces(c*0.9);
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(lum), c, 1.14);                                   // a little extra colour
  c = mix(c, c*c*(3.0 - 2.0*c), 0.28);                           // and contrast
  c = pow(max(c, 0.0), vec3(1.0/2.2));
  c += (hsh(vUv*uRes + fract(uTime)*91.7) - 0.5)*(1.6/255.0);
  oCol = vec4(c*uFade, 1.0);
}`;
