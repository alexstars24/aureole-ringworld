// A travelling solar aperture and stars seen through the rim.
// and the ring's air (a cylinder of air held in by the rim walls), used through
// TSL wgslFn. World frame: ring axis = Z, floor at radius R, up points toward the axis.
import { R, HW, WALL_H, WALL_T, SUN_TILT } from '../ring/const.ts';

const f = (x: number) => { const s = String(+x.toFixed(7)); return /[.e]/.test(s) ? s : s + '.0'; };

export const COMMON = `
const RR: f32 = ${f(R)};
const HW: f32 = ${f(HW)};
const WALL_H: f32 = ${f(WALL_H)};
const WALL_T: f32 = ${f(WALL_T)};
const PI: f32 = 3.14159265;
fn sstep(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
fn hash2(c: vec2i, s: u32) -> u32 {
  var x = bitcast<u32>(c.x) * 0x9E3779B1u + bitcast<u32>(c.y) * 0x85EBCA77u + s * 0xC2B2AE3Du;
  x ^= x >> 15u; x *= 0x2C1B3C6Du; x ^= x >> 12u; x *= 0x297A2D39u; x ^= x >> 15u; return x;
}
fn h01(h: u32) -> f32 { return f32(h & 0xFFFFFFu) * (1.0 / 16777215.0); }
fn penumbra(travel: f32) -> f32 { return 2.0 + 0.012 * max(travel, 0.0); }
// Fraction of the light reaching world point P along direction L: blocked where the ray leaves
// the cylinder through the floor/hull within the band. Soft edges grow with distance.
fn ringShadow(P: vec3f, L: vec3f) -> f32 {
  var lit = 1.0;
  let a = dot(L.xy, L.xy); let b = dot(P.xy, L.xy); let c = dot(P.xy, P.xy) - RR * RR;
  let disc = b * b - a * c;
  if (a > 1e-9 && disc > 0.0) {
    // where the ray leaves the cylinder: the far side's floor at noon, the ground right here at night
    let t1 = (-b + sqrt(disc)) / a;
    if (t1 > -1.0) { let pw = penumbra(t1); lit = min(lit, sstep(-pw, pw, abs(P.z + t1 * L.z) - (HW + WALL_T))); }
  }
  // the rim walls are glass: they do not block the light
  return lit;
}
`;


export const SKY = `
fn starTint(t: f32) -> vec3f {
  if (t < 0.25) { return mix(vec3f(0.62, 0.74, 1.0), vec3f(0.9, 0.94, 1.0), t * 4.0); }
  if (t < 0.7) { return mix(vec3f(0.9, 0.94, 1.0), vec3f(1.0, 0.93, 0.78), (t - 0.25) / 0.45); }
  return mix(vec3f(1.0, 0.93, 0.78), vec3f(1.0, 0.66, 0.42), (t - 0.7) / 0.3);
}
fn stars(d: vec3f, px: f32, band: f32) -> vec3f {
  let a = abs(d); var uv: vec2f; var face: i32;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = select(1, 0, d.x > 0.0); }
  else if (a.y >= a.z) { uv = d.xz / a.y; face = select(3, 2, d.y > 0.0); }
  else { uv = d.xy / a.z; face = select(5, 4, d.z > 0.0); }
  let invLen2 = 1.0 / (1.0 + dot(uv, uv));
  var col = vec3f(0.0);
  for (var k = 0; k < 2; k++) {
    let N = select(56.0, 14.0, k == 0);
    let q = (uv * 0.5 + 0.5) * N; let ip = floor(q); let fr = q - ip;
    let hs = hash2(vec2i(ip) + vec2i(face * 4099, k * 131), 77u);
    let h2 = hash2(vec2i(ip) + vec2i(k * 57, face * 977), 91u);
    var m = h01(h2);
    let thr = select(0.86 - 0.36 * band, 0.5, k == 0);
    if (m < thr) { continue; }
    m = (m - thr) / (1.0 - thr);
    let sp = 0.12 + 0.76 * vec2f(f32(hs & 0xFFFFu), f32(hs >> 16u)) / 65535.0;
    // Project the offset onto the tangent plane of the unit sphere.
    // Work with the small difference, not acos of two nearly equal rays.
    let delta = (fr - sp) * (2.0 / N);
    let t = dot(delta,uv);
    let angle2 = max(0.0,(dot(delta,delta)-t*t*invLen2)*invLen2);
    let bright = select(.055+.29*m*m, .29+1.78*m*m*m, k==0);
    let width = max(.00021,px * select(.63,.74+.1*m,k==0));
    let core = exp(-angle2 / (width*width));
    col += mix(vec3f(1.0),starTint(h01(hs ^ h2)),.69)*bright*core;
  }
  return col;
}
fn pvn(q: vec2f, wx: i32) -> f32 {
  let ip = floor(q); let fr = q - ip; let c = vec2i(ip); let u = fr * fr * (3.0 - 2.0 * fr);
  let x0 = ((c.x % wx) + wx) % wx; let x1 = (x0 + 1) % wx;
  return mix(mix(h01(hash2(vec2i(x0, c.y), 5u)), h01(hash2(vec2i(x1, c.y), 5u)), u.x),
             mix(h01(hash2(vec2i(x0, c.y + 1), 5u)), h01(hash2(vec2i(x1, c.y + 1), 5u)), u.x), u.y);
}
fn skyRadiance(dir: vec3f, phi: f32, time: f32, px: f32, day: f32) -> vec3f {
  let cp=cos(phi); let sp=sin(phi);
  let d=vec3f(cp*dir.x+sp*dir.y,-sp*dir.x+cp*dir.y,dir.z);
  let source=vec3f(${f(Math.cos(SUN_TILT))},0.0,${f(Math.sin(SUN_TILT))});
  let r=distance(source,d);
  let a=atan2(d.y,d.z-source.z);
  let disk=1.0-sstep(0.019-px,0.019+px,r);
  let halo=exp(-r*7.0)*.55+exp(-r*25.0)*1.1+10.0*disk;
  let corona=pow(max(0.0,cos(a*6.0+time*.007)),40.0)*exp(-27.0*r)*.34;
  // Bright adaptation lowers the contrast of faint sources first.
  // The solar aperture is not part of the star field.
  let aperture=vec3f(1.0,.737,.425)*(halo+corona)+vec3f(.22,.39,.66)*exp(-r*3.8);
  let visibility=(1.-day)*(1.-day);
  if (visibility < .0002) { return aperture; }
  // The faint stars and the rift belong to the same inclined sheet.
  let lat=dot(dir,vec3f(.469,-.625,.625));
  let band=exp(-lat*lat/.028);
  let uv=vec2f(atan2(dir.y,dir.x)*2.546479,dir.z*5.0);
  let clouds=pvn(uv,16)*.55+pvn(uv*3.,48)*.29+pvn(uv*9.,144)*.16;
  let rift=abs(lat+.094*(clouds-.5));
  let dust=mix(.31,1.,sstep(.003,.048,rift));
  let glow=band*dust*clouds*clouds;
  let field=stars(dir,px,band*dust)+vec3f(.0018,.0037,.010)
     +mix(vec3f(.038,.067,.116),vec3f(.126,.103,.091),clouds)*glow;
  return aperture + visibility*field;
}
`;

// Air: layered density inside the cylinder r < R between the walls. Returns inscattered
// radiance (rgb) and mean transmittance (a) along the ray from ro, length tmax.
export const ATMO = `
fn atmosphere(ro: vec3f, rd: vec3f, tmax: f32, sun: vec3f, sunE: f32, surface: vec3f, night: f32) -> vec3f {
  // ray segment inside the cylinder
  let a = dot(rd.xy, rd.xy); let b = dot(ro.xy, rd.xy); let c = dot(ro.xy, ro.xy) - RR * RR;
  let disc = b * b - a * c;
  if (disc <= 0.0 || a < 1e-12) { return surface; }
  let sq = sqrt(disc);
  var t0 = max((-b - sq) / a, 0.0); var t1 = min((-b + sq) / a, tmax);
  // between the walls (air spills a little over their tops)
  if (abs(rd.z) > 1e-6) {
    let za = (-HW - ro.z) / rd.z; let zb = (HW - ro.z) / rd.z;
    t0 = max(t0, min(za, zb)); t1 = min(t1, max(za, zb));
  } else if (abs(ro.z) > HW) { return surface; }
  if (t1 <= t0) { return surface; }
  // thinner than Earth's air at sea level (the Veil holds a lower pressure): across the ring,
  // 7.6 km of air, the far side keeps its shapes instead of drowning in blue
  let sR = vec3f(5.8e-6, 13.5e-6, 33.1e-6) * 1.58;
  let sM = 5.2e-6;
  let mu = dot(rd, sun);
  let phR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
  let g = 0.78; let phM = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  // A lit column of air returns more light than a column in rim
  // shadow. Integrate the blue diffuse lobe with the same extinction.
  let diffuse=sR*sunE*vec3f(.042,.056,.073);
  let ext = sR + vec3f(sM * 1.1);
  var S = vec3f(0.0); var T = vec3f(1.0);
  // The same ray can cross a sunlit bank and the shadow of the rim.
  // Integrate a warm forward lobe through the low air; high air stays blue.
  let solar = max(0.,mu)*max(0.,mu);
  let forward = solar*solar*solar;
  // Project the view ray along the sun onto the sunward opening. Inside
  // its circle the air is lit. The sun's fixed tilt keeps sun.z positive.
  let slope = sun.xy / sun.z;
  let projected = rd.xy - rd.z * slope;
  var rim = ro.xy + (HW + WALL_T - ro.z) * slope + projected * t0;
  var entry = RR - length(rim);
  // For a nearby wall or water surface in uniform light the three
  // density samples of one interval already resolve the valley layer.
  // A bound on the projected path keeps six intervals whenever the
  // ray might graze the rim, even with both ends in shadow.
  let span = t1 - t0;
  let safe = abs(entry) > span * length(projected) + 48.;
  let n = select(6, select(1, 2, span > 90.), safe && span < 235.);
  let dt = span / f32(n);
  let stride = projected * dt;
  // Integrate the damp valley layer separately from the thin high air.
  // Only spend a short path in it when looking across the axis. Sample
  // density at the ends too: a long ray can skip both valley floors.
  var start = ro + rd*t0;
  var radius = length(start.xy);
  for (var i = 0; i < n; i++) {
    let P = start + rd * (0.5 * dt);
    // Average visibility on each half-step, rather than picking a random
    // shadow sample per pixel. For signed margins a,b the lit fraction is
    // .5 + .5*(a+b)/(|a|+|b|). Round the absolute values in the penumbra.
    let mid = rim + .5 * stride;
    let edge = vec3f(entry, RR - length(mid), RR - length(rim + stride));
    // Project the surface shadow's axial feather onto the rim normal.
    // Keep a small positive width even for grazing or parallel rays.
    let feather = penumbra((HW + WALL_T - P.z) / sun.z);
    let width = max(.5, .45 * feather * abs(dot(mid, slope)) / RR);
    let soft = sqrt(edge * edge + vec3f(width * width));
    let lit = .5 + .25 * dot((edge.xy + edge.yz) / (soft.xy + soft.yz), vec2f(1.0));
    rim += stride;
    entry = edge.z;
    start += rd*dt;
    let r = vec3f(radius,length(P.xy),length(start.xy));
    radius = r.z;
    let air = smoothstep(vec3f(RR-490.),vec3f(RR-39.),r);
    let valley = dot(air,vec3f(.167,.666,.167));
    // A damp layer just above the low meadows. The long view across
    // the ring is mostly through clean air, not a slab of grey fog.
    let elevation = -dot(P.xy,sun.xy)/max(1.,r.y);
    let low = 1.-smoothstep(.01,.53,elevation);
    // Moisture mixes upwards from the valley. A second global fog
    // layer at the reservoir elevation also crossed dry dunes and
    // mountain faces at that height. Keep density monotone instead.
    let moisture = dot(air * air * air,vec3f(.167,.666,.167));
    // Dry seeds and mineral aerosols stay in the low air too. Their
    // scattering is strongest across a sunlit slope, not overhead.
    // Use the integrated path length; no distance tint on the ground.
    let pollen = max(0.,valley-moisture)*.000041;
    let fog = (.000071+.000074*low)*valley + moisture*(.000134+.000233*low*low);
    let warm = mix(vec3f(1.,.964,.91),vec3f(1.,.514,.229),low*(.53+.47*valley));
    let mist = mix(vec3f(.163,.298,.502),warm*.77,solar*.76)*fog*(.052+lit*.948);
    let dust = warm * (fog+.000011) * (.05+forward*(.32+low*.87)) * lit;
    let scat = (sR*phR + sM*phM*warm) * sunE * lit + mix(sR*sunE*.011,diffuse,lit) + mist + dust;
    let suspended=mix(vec3f(.17,.28,.43),warm*.62,solar*.58)*pollen*(.04+.96*lit);
    let extinction = ext + vec3f(fog+pollen);
    let Ts = exp(-extinction * dt);
    S += T * (scat+suspended) * (1.0 - Ts) / extinction;
    T *= Ts;
  }
  // The same column which scatters blue light into the view removes
  // it from distant stone. A grey transmission loses this separation.
  // Compress only the far solid surface seen from the night side.
  let transmitted=surface*T;
  let Y=dot(transmitted,vec3f(.21,.72,.07));
  return S+transmitted/(1.+night*min(1.28,1.52*Y));
}
`;
