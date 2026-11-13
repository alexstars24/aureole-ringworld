// The twelve standard vantage points from docs/V2_PLAN.md §4.7.
// Each entry is page code run against window.__dbg, which v1 and v2 both expose
// with the same names: setCamRing(s, z, h, yawDeg, pitchDeg), setSky(a),
// setPos(pos, fwd, up), heightJS(s, z), skyFor(s, delta), WORLD.
// Heights passed to setCamRing are above the datum, so ground-relative shots add heightJS.
const P = `const d = __dbg, W = d.WORLD, R = 10240000 / (2 * Math.PI), HW = 80000, TWALL = 2500, HWALL = 20000, TH = 5000, SE = 35 * Math.PI / 180;
const wrap = (s) => ((s % 10240000) + 10240000) % 10240000, gh = (s, z) => Math.max(0, d.heightJS(wrap(s), z));
const sunW = (a) => [Math.cos(SE) * Math.cos(a), Math.cos(SE) * Math.sin(a), Math.sin(SE)];
const look = (pos, tgt, up) => d.setPos(pos, [tgt[0] - pos[0], tgt[1] - pos[1], tgt[2] - pos[2]], up);
const ring = (s, z, h) => { const th = s / R, r = R - h; return [r * Math.cos(th), r * Math.sin(th), z]; };
const upAt = (s) => { const th = s / R; return [-Math.cos(th), -Math.sin(th), 0]; };
`;
export const VANTAGES = [
  ['high-orbit', `const a = 0.6; d.setSky(a); const b = a + 2.2; look([Math.cos(b) * R * 2.3, Math.sin(b) * R * 2.3, -R * 1.15], [0, 0, 0], [0, 0, 1]);`],
  ['facing-erebus', `const a = 0.6; d.setSky(a); const L = sunW(a); look([-L[0] * R * 1.5, -L[1] * R * 1.5, -L[2] * R * 1.5 + R * 0.3], [L[0] * R, L[1] * R, L[2] * R], [0, 0, 1]);`],
  ['terminator-2.6km', `const a = 0.6; d.setSky(a); const s = wrap((a + Math.PI + 1.36) * R); d.setCamRing(s, -20000, gh(s, -20000) + 2600, 12, 9);`],
  ['midnight-meridian', `const a = 0.6; d.setSky(a); const s = wrap(a * R); d.setCamRing(s, 0, gh(s, 0) + 1800, 0, 35);`],
  ['rim-wall-top', `const a = 0.6; d.setSky(a); d.setCamRing(wrap((a + Math.PI + 0.5) * R), HW + TWALL * 0.5, HWALL + 40, -155, -4);`],
  ['beneath-hull', `const a = 0.6; d.setSky(a); const s = wrap((a + Math.PI + 0.3) * R); const p = ring(s, 6000, -TH - 2500), u = upAt(s), th = s / R; const t = [-Math.sin(th), Math.cos(th), 0]; d.setPos(p, [t[0] * 0.96 + u[0] * 0.22, t[1] * 0.96 + u[1] * 0.22, 0.17], [u[0], u[1], 0]);`],
  ['start-coast-7.8km', `const t = W.towns[0]; d.setSky(d.skyFor(t.s, 1.02)); d.setCamRing(wrap(t.s - 52000), t.z - 9000, 7800, 16, -3);`],
  ['farmland-river-3.5km', `const t = W.towns[1]; d.setSky(d.skyFor(t.s, 0.55)); const s = wrap(t.s - t.r * 2.2); d.setCamRing(s, t.z - t.r * 0.6, gh(s, t.z) + 3500, 10, -24);`],
  ['city-night-260m', `const t = W.towns[0]; d.setSky(d.skyFor(t.s, Math.PI)); const s = wrap(t.s - t.r * 1.1); d.setCamRing(s, t.z, gh(s, t.z) + 260, 0, -7);`],
  ['town-edge-25m', `const t = W.towns[2]; d.setSky(d.skyFor(t.s, 0.45)); const s = wrap(t.s - t.r * 0.95); d.setCamRing(s, t.z, gh(s, t.z) + 25, 0, -1);`],
  ['forest-floor', `const c = W.samples.filter(p => p.T > 0.32 && p.T < 0.6 && p.Mo > 0.62 && p.h > 40 && p.h < 900 && p.slope < 0.15).sort((x, y) => y.Mo - x.Mo)[0]; d.setSky(d.skyFor(c.s, 0.7)); d.setCamRing(c.s, c.z, gh(c.s, c.z) + 2, 30, 6);`],
  ['summit-dusk', `const st = W.sites[0]; d.setSky(d.skyFor(st.s, 1.42)); const s = wrap(st.s - 900); d.setCamRing(s, st.z + 400, Math.max(gh(s, st.z + 400), st.h) + 60, -8, -4);`],
].map(([name, code]) => ({ name, code: P + code }));
