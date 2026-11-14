// Standard views of the ring (docs/V2_PLAN.md §7). Page code against window.__dbg:
// setView(s, z, heightAboveGround, yawDeg, pitchDeg), setSky(phi), skyFor(s, hoursPastNoonInRadians),
// setHeight(h), lookAtSun(), setWorldCam(pos, target, up).
const P = `const d = __dbg; const R = 30000 / (2 * Math.PI);`;
export const VANTAGES = [
  ['arch-from-harbour-dawn', `d.setView(1300, -350, 35, 0, 24); d.setSky(d.skyFor(1300, -1.15));`],
  ['along-the-rim-wall', `d.setView(7500, 1490, 0, -12, -10); d.setHeight(1030); d.setSky(d.skyFor(7500, -0.5));`],
  ['far-side-overhead-noon', `d.setView(5625, 0, 2, 0, 82); d.setSky(d.skyFor(5625, 0));`],
  ['river-valley-300m', `d.setView(9125, -200, 300, 20, -22); d.setSky(d.skyFor(9125, 0.4));`],
  ['lake-sunset', `d.setView(20000, -100, 25, 0, -3); d.setSky(d.skyFor(20000, 1.3));`],
  ['forest-floor-eye', `d.setView(8810, -480, 1.7, 30, 4); d.setSky(d.skyFor(8810, 0.3));`],
  ['snow-peak', `d.setView(12750, 500, 160, 45, 4); d.setSky(d.skyFor(12750, -0.4));`],
  ['harbour-night', `d.setView(2400, -120, 18, 180, 8); d.setSky(d.skyFor(2400, Math.PI));`],
  ['erebus-through-the-gap', `d.setView(3750, -600, 40, 0, 0); d.setSky(d.skyFor(3750, -1.3)); d.lookAtSun();`],
  ['red-canyon', `d.setView(16625, -300, 120, 60, -12); d.setSky(d.skyFor(16625, 0.6));`],
  ['village-wending', `d.setView(6030, -40, 30, 25, -14); d.setSky(d.skyFor(6030, 0.5));`],
  ['village-green-eye', `d.setView(6172, 40, 1.7, 22, -3); d.setSky(d.skyFor(6160, 0.35));`],
  ['village-saltgate-dusk', `d.setView(3010, 330, 14, -40, -6); d.setSky(d.skyFor(3010, 1.45));`],
  ['village-underbough', `d.setView(8935, 190, 1.7, 30, 2); d.setSky(d.skyFor(8935, -0.3));`],
  ['village-reedmoor-night', `d.setView(28780, -470, 40, 35, -12); d.setSky(d.skyFor(28780, 2.6));`],
  ['ring-from-outside', `d.setSky(d.skyFor(0, 0.8)); d.setWorldCam([3100, -8100, -11900], [0, 0, 0], [0, 1, 0]);`],
].map(([name, code]) => ({ name, code: P + code }));
