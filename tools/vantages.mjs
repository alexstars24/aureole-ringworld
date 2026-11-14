// Standard views of the ring (docs/V2_PLAN.md §7). Page code against window.__dbg:
// setView(s, z, heightAboveGround, yawDeg, pitchDeg), setSky(phi), skyFor(s, hoursPastNoonInRadians),
// setHeight(h), lookAtSun(), setWorldCam(pos, target, up).
const P = `const d = __dbg; const R = 24000 / (2 * Math.PI);`;
export const VANTAGES = [
  ['arch-from-harbour-dawn', `d.setView(900, -350, 35, 0, 24); d.setSky(d.skyFor(900, -1.15));`],
  ['along-the-rim-wall', `d.setView(6000, 1490, 0, -12, -10); d.setHeight(1030); d.setSky(d.skyFor(6000, -0.5));`],
  ['far-side-overhead-noon', `d.setView(4500, 0, 2, 0, 82); d.setSky(d.skyFor(4500, 0));`],
  ['river-valley-300m', `d.setView(7300, -200, 300, 20, -22); d.setSky(d.skyFor(7300, 0.4));`],
  ['lake-sunset', `d.setView(16300, -100, 25, 0, -3); d.setSky(d.skyFor(16300, 1.3));`],
  ['forest-floor-eye', `d.setView(7050, -480, 1.7, 30, 4); d.setSky(d.skyFor(7050, 0.3));`],
  ['snow-peak', `d.setView(10200, 500, 160, 45, 4); d.setSky(d.skyFor(10200, -0.4));`],
  ['harbour-night', `d.setView(1500, -120, 18, 180, 8); d.setSky(d.skyFor(1500, Math.PI));`],
  ['erebus-through-the-gap', `d.setView(3000, -600, 40, 0, 0); d.setSky(d.skyFor(3000, -1.3)); d.lookAtSun();`],
  ['ring-from-outside', `d.setSky(d.skyFor(0, 0.8)); d.setWorldCam([2500, -6500, -9500], [0, 0, 0], [0, 1, 0]);`],
].map(([name, code]) => ({ name, code: P + code }));
