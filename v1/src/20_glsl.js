// ---------------------------------------------------------------------------
// Shared GLSL. All noise runs on an integer lattice that is addressed relative
// to the camera (uCell + uFrac per octave), so precision holds from orbit down
// to centimetres and the pattern wraps exactly once around the ring.
// ---------------------------------------------------------------------------
const GLSL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define RR ${fl(R)}
#define HW ${fl(HW)}
#define HWALL ${fl(HWALL)}
#define TWALL ${fl(TWALL)}
#define TH ${fl(TH)}
#define L0 ${fl(L0)}
#define NOCT ${NOCT}
#define HCLOUD ${fl(HCLOUD)}
#define HATM ${fl(HATM)}
#define PI 3.14159265358979
`;

const GLSL_NOISE = `
uniform ivec2 uCell[NOCT];
uniform vec2 uFrac[NOCT];
uniform float uZc;
uint hash2(ivec2 c, uint s){
  uint x = uint(c.x)*0x9E3779B1u + uint(c.y)*0x85EBCA77u + s*0xC2B2AE3Du;
  x ^= x >> 15; x *= 0x2C1B3C6Du; x ^= x >> 12; x *= 0x297A2D39u; x ^= x >> 15;
  return x;
}
float h01(uint h){ return float(h & 0xFFFFFFu) * (1.0/16777215.0); }
vec2 grad2(uint h){ return vec2(float(h & 0xFFFFu), float(h >> 16)) * (2.0/65535.0) - 1.0; }
// gradient noise at octave o; returns (value, d/ds, d/dz) with derivatives per metre
vec3 gnq(int o, uint seed, vec2 q, float fr){
  vec2 ip = floor(q); vec2 f = q - ip;
  ivec2 c = uCell[o] + ivec2(ip);
  int m = (${NC0} << o) - 1;
  uint s = seed*7919u + uint(o);
  int x0 = c.x & m, x1 = (c.x + 1) & m;
  vec2 ga = grad2(hash2(ivec2(x0, c.y), s));
  vec2 gb = grad2(hash2(ivec2(x1, c.y), s));
  vec2 gc = grad2(hash2(ivec2(x0, c.y + 1), s));
  vec2 gd = grad2(hash2(ivec2(x1, c.y + 1), s));
  float va = dot(ga, f), vb = dot(gb, f - vec2(1.,0.)), vc = dot(gc, f - vec2(0.,1.)), vd = dot(gd, f - vec2(1.,1.));
  vec2 u = f*f*f*(f*(f*6.-15.)+10.);
  vec2 du = 30.*f*f*(f*(f-2.)+1.);
  float k = va - vb - vc + vd;
  float v = va + u.x*(vb-va) + u.y*(vc-va) + u.x*u.y*k;
  vec2 d = ga + u.x*(gb-ga) + u.y*(gc-ga) + u.x*u.y*(ga-gb-gc+gd) + du*(u.yx*k + vec2(vb,vc) - va);
  return vec3(v, d*fr);
}
vec3 gn(int o, uint seed, vec2 dp){
  float fr = float(1 << o) * (1.0/L0);
  return gnq(o, seed, uFrac[o] + dp*fr, fr);
}
vec3 gnOff(int o, uint seed, vec2 dp, vec2 off){
  float fr = float(1 << o) * (1.0/L0);
  return gnq(o, seed, uFrac[o] + dp*fr + off, fr);
}
// per-cell random at octave o (for scattering objects / lights)
uint cellHash(int o, uint seed, vec2 dp, out vec2 f){
  float fr = float(1 << o) * (1.0/L0);
  vec2 q = uFrac[o] + dp*fr;
  vec2 ip = floor(q); f = q - ip;
  ivec2 c = uCell[o] + ivec2(ip);
  int m = (${NC0} << o) - 1;
  return hash2(ivec2(c.x & m, c.y), seed*7919u + uint(o));
}
`;

// Terrain: continental base (octaves 0-3), mountain mask, then an eroded
// fBm / ridged hybrid on octaves 3..19. Mirrored exactly in JS (terrain.js).
const GLSL_TERRAIN = `
struct TS { float c; vec2 dc; float M; float B; float land; float sum; vec2 dsum; vec2 D; float a; float gain; float h; vec2 g; float rim; float riv; vec2 driv; };
void terrOct(inout TS s, vec2 dp, int i0, int i1, float oc){
  for(int i=i0;i<i1;i++){
    float w = clamp(oc - float(i) + 1.0, 0.0, 1.0);
    if(w <= 0.0) break;
    vec3 n = gn(i, 3u, dp);
    float cs = L0/float(1 << i);
    float Mi = s.M*max(0.0, 1.0 - float(i-3)*0.14);
    float sa = sqrt(n.x*n.x + 0.0009);              // smooth |n| keeps the erosion term continuous across crests
    float r = max(1.0 - 2.4*sa, 0.0);
    vec2 dr = r > 0.0 ? -2.4*(n.x/sa)*n.yz : vec2(0.0);
    float t = mix(n.x*1.3, r*r - 0.3, Mi);
    vec2 dt = mix(n.yz*1.3, 2.0*r*dr, Mi);
    s.D += dt*cs*0.3;
    float e = 1.0/(1.0 + 0.5*dot(s.D, s.D));
    s.sum += s.a*w*t*e; s.dsum += s.a*w*dt*e;
    s.a *= s.gain;
  }
}
void terrLow(inout TS s, vec2 dp, float oc){
  float c = 0.0; vec2 dc = vec2(0.0); float amp = 1.0;
  for(int i=0;i<4;i++){
    float w = clamp(oc - float(i) + 1.0, 0.0, 1.0);
    vec3 n = gn(i, 1u, dp); c += amp*w*n.x; dc += amp*w*n.yz; amp *= 0.5;
  }
  c = c*1.7 + 0.06; dc *= 1.7;
  float z = uZc + dp.y;
  float x = clamp((abs(z) - (HW - 16000.0))/16000.0, 0.0, 1.0);
  float rr = x*x*(3.0 - 2.0*x);
  c += rr*0.8; dc.y += 0.8*6.0*x*(1.0-x)/16000.0*sign(z);
  vec3 m1 = gn(1, 2u, dp), m2 = gn(2, 2u, dp);
  float mm = m1.x + 0.5*m2.x + rr*0.35;
  s.M = smoothstep(-0.10, 0.30, mm);
  s.land = smoothstep(-0.05, 0.2, c);
  s.B = mix(120.0, mix(380.0, 4200.0, s.M), s.land);
  s.c = c; s.dc = dc; s.rim = rr;
  s.gain = mix(0.45, 0.5, s.M);
  s.sum = 0.0; s.dsum = vec2(0.0); s.D = vec2(0.0); s.a = 1.0;
  // river channels follow the zero contours of a separate noise
  vec3 r3 = gn(3, 8u, dp), r4 = gn(4, 8u, dp);
  float nr = r3.x + 0.5*r4.x; vec2 dnr = r3.yz + 0.5*r4.yz;
  float an = sqrt(nr*nr + 4e-6);
  float xr = clamp(1.0 - an/0.045, 0.0, 1.0);
  s.riv = xr*xr*(3.0 - 2.0*xr)*(1.0 - 0.6*s.M);
  s.driv = -6.0*xr*(1.0 - xr)/0.045*(nr/an)*dnr*(1.0 - 0.6*s.M);
  terrOct(s, dp, 3, 7, oc);
}
void terrFin(inout TS s){
  float h0 = 1900.0*s.c + s.B*s.sum; vec2 g0 = 1900.0*s.dc + s.B*s.dsum;
  float dA = h0 + 3.0, dB = 26.0 + 0.10*h0;
  float depth = max(min(dA, dB), 0.0);
  float dd = dA <= 0.0 ? 0.0 : (dA < dB ? 1.0 : 0.10);
  s.h = h0 - depth*s.riv; s.g = g0*(1.0 - s.riv*dd) - depth*s.driv;
}
// climate: x = temperature 0..1 (cold toward +z rim), y = moisture 0..1
vec2 climate(vec2 dp, float c){
  float z = uZc + dp.y;
  float T = 0.5 - 0.40*(z/HW) + 0.55*(gn(1, 6u, dp).x + 0.5*gn(2, 6u, dp).x);
  float Mo = 0.5 + 0.9*(gn(1, 7u, dp).x + 0.5*gn(2, 7u, dp).x + 0.25*gn(3, 7u, dp).x) + 0.12*(1.0 - smoothstep(0.0, 0.5, c));
  return vec2(T, Mo);
}
float forestDensity(float T, float Mo, float h, float slope){
  return smoothstep(0.40, 0.58, Mo)*smoothstep(0.10, 0.2, T)*(1.0 - smoothstep(0.45, 0.8, slope))*smoothstep(3.0, 12.0, h);
}
`;

// Shadow of the ring on itself. P and L are in the camera-aligned ring frame
// (x tangent, y toward the axis at the camera, z axial) with origin on the axis.
const GLSL_SHADOW = `
#define SUNR 0.03
float ringShadow(vec3 P, vec3 L){
  float lit = 1.0;
  float a = dot(L.xy, L.xy), b = dot(P.xy, L.xy), c = dot(P.xy, P.xy) - RR*RR;
  float disc = b*b - a*c;
  if(a > 1e-9 && disc > 0.0){
    float sq = sqrt(disc);
    float t0 = (-b - sq)/a, t1 = (-b + sq)/a;
    if(t0 > 60.0){ float pw = t0*SUNR + 1.0; lit = min(lit, smoothstep(-pw, pw, abs(P.z + t0*L.z) - (HW + TWALL))); }
    if(t1 > 60.0){ float pw = t1*SUNR + 1.0; lit = min(lit, smoothstep(-pw, pw, abs(P.z + t1*L.z) - (HW + TWALL))); }
  }
  if(abs(L.z) > 1e-6){
    for(int k=0;k<2;k++){
      float sg = k == 0 ? 1.0 : -1.0;
      float t = (sg*HW - P.z)/L.z;
      if(t > 30.0){
        float h = RR - length(P.xy + t*L.xy);
        float pw = t*SUNR + 1.0;
        lit = min(lit, 1.0 - smoothstep(-pw, pw, HWALL - h)*smoothstep(-pw, pw, h + TH));
      }
    }
  }
  return lit;
}
`;

const GLSL_CLOUD = `
uniform float uTime;
// cloud cover 0..1 at surface coordinate dp (metres from the camera)
float cloudDens(vec2 dp, int octs){
  vec2 dr = vec2(uTime*0.00006, 0.0);
  float wsum = gnOff(2, 9u, dp, dr*4.0).x + 0.6*gnOff(3, 9u, dp, dr*8.0).x;
  float d = 0.0, a = 0.6;
  for(int i=4;i<4+octs;i++){ d += a*gnOff(i, 10u, dp, dr*float(1 << i)*(1.0 + 0.15*float(i-4))).x; a *= 0.55; }
  float z = uZc + dp.y;
  float edge = smoothstep(HW, HW - 6000.0, abs(z));
  return smoothstep(0.06, 0.55, wsum*1.5 + d*1.25 - 0.16)*edge;
}
`;

const GLSL_PROJ = `
uniform mat3 uL2V; uniform vec2 uProjS; uniform float uLogK;
vec4 project(vec3 rel, out float w1){
  vec3 v = uL2V*rel; float w = -v.z; w1 = 1.0 + w;
  return vec4(v.x*uProjS.x, v.y*uProjS.y, (2.0*log2(1.0 + max(w, 0.0))*uLogK - 1.0)*w, w);
}
`;
