// Standard views of the ring (docs/V2_PLAN.md §7). Page code against window.__dbg:
// setView(s, z, heightAboveGround, yawDeg, pitchDeg), setSky(phi), skyFor(s, hoursPastNoonInRadians),
// setHeight(h), lookAtSun(), setWorldCam(pos, target, up).
const P = `const d = __dbg; const R = 30000 / (2 * Math.PI);`;
export const VANTAGES = [
  // Unlike free-camera landscape views, this exercises the active hero and retargeter in the
  // real loop. The manual capture harness has no controller tick, so give it a matching portrait.
  ['traveller-saltgate', `const st=d.player().st; d.sky(-0.5);
    if(new URLSearchParams(location.search).has('manual')) { const W=(s,h,z)=>[(R-h)*Math.sin(s/R),-(R-h)*Math.cos(s/R),z];
    d.setView(st.s,st.z,2,0,0); d.setWorldCam(W(st.s+2.6,st.h+1.3,st.z+1.6),W(st.s,st.h+0.93,st.z),[-Math.sin(st.s/R),Math.cos(st.s/R),0]); } else d.setFree(false);`],
  ['wending-room-eye', `const q=__dbgRS.villages.find(v=>v.site.name==='Wending').houses.find(h=>h.room),
    point=(x,y,z)=>{const th=(q.s+x*Math.sin(q.heading)+z*Math.cos(q.heading))/R, r=R-q.floor-y;
      return [r*Math.sin(th),-r*Math.cos(th),q.z-x*Math.cos(q.heading)+z*Math.sin(q.heading)];};
    d.setView(q.s,q.z,1.65,0,0); d.setSky(d.skyFor(q.s,-.35));
    d.setWorldCam(point(-.68,1.65,q.d/2-.72),point(.64,1.47,-q.d/2+.25),[-Math.sin(q.s/R),Math.cos(q.s/R),0]);`],
  ['sounding-room-eye', `const q=__dbgRS.villages.find(v=>v.site.name==='Mirrormere').houses.find(h=>h.room),
    point=(x,y,z)=>{const th=(q.s+x*Math.sin(q.heading)+z*Math.cos(q.heading))/R, r=R-q.floor-y;
      return [r*Math.sin(th),-r*Math.cos(th),q.z-x*Math.cos(q.heading)+z*Math.sin(q.heading)];};
    d.setView(q.s,q.z,1.65,0,0); d.setSky(d.skyFor(q.s,-.35));
    d.setWorldCam(point(-.68,1.65,q.d/2-.72),point(.64,1.47,-q.d/2+.25),[-Math.sin(q.s/R),Math.cos(q.s/R),0]);`],
  ['needlewater-bed', `const s=21694,z=-822, w=__dbgWorld, wl=w.sampleField(w.world.water,s,z), bed=__dbgRS.groundAt(s,z);
    d.setView(s,z,0,40,-11); d.setHeight(Math.max(bed+.7,wl-3)); d.setSky(d.skyFor(s,-.35));`],
  ['needlewater-surface-below', `const s=21694,z=-822,w=__dbgWorld; d.setView(s,z,0,30,63); d.setHeight(w.sampleField(w.world.water,s,z)-1.5); d.setSky(d.skyFor(s,-.35));`],
  ['wending-to-lakes', `const q=__dbgRS.villages.find(v=>v.site.name==='Wending').site, s=q.s+q.r+38,z=q.z,
    W=(s,h,z)=>[(R-h)*Math.sin(s/R),-(R-h)*Math.cos(s/R),z]; d.setView(s,z,2,0,85); d.setSky(d.skyFor(s+15000,.4));
    d.setWorldCam(W(s,__dbgRS.groundAt(s,z)+2,z),W(21694,31,-822),[-Math.cos(s/R),-Math.sin(s/R),0]);`],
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
  ['canyon-air-400m', `d.setView(15700, -900, 400, 40, -24); d.setSky(d.skyFor(15700, 0.7));`],
  ['village-ochre-steps', `d.setView(17150, -560, 30, 180, -6); d.setSky(d.skyFor(16930, 0.5));`],
  ['ochre-steps-cliff-eye', `d.setView(16960, -700, 8, 250, 8); d.setSky(d.skyFor(16930, 0.5));`],
  ['canyon-floor-eye', `d.setView(16900, 300, 1.7, 80, 6); d.setSky(d.skyFor(16900, 0.4));`],
  ['village-wending', `d.setView(6030, -40, 30, 25, -14); d.setSky(d.skyFor(6030, 0.5));`],
  ['village-green-eye', `d.setView(6172, 40, 1.7, 22, -3); d.setSky(d.skyFor(6160, 0.35));`],
  ['villagers-close', `d.setSky(d.skyFor(6186, 0.3)); d.renderShot && 0; const W = (s, h, z) => [(R - h) * Math.sin(s / R), -(R - h) * Math.cos(s / R), z];
    const q = __dbgRS.residents.peek(1, 0) || [6186, 46, 0], gx = q[0] + Math.cos(q[2]) * 3.2, gz = q[1] + Math.sin(q[2]) * 3.2, g = __dbgRS.groundAt(gx, gz), g0 = __dbgRS.groundAt(q[0], q[1]);
    d.setView(gx, gz, 1.6, 0, 0); d.setWorldCam(W(gx, g + 1.5, gz), W(q[0], g0 + 1.05, q[1]), [-Math.sin(gx / R), Math.cos(gx / R), 0]);`],
  ['lake-shore-eye', `d.setView(5350, 106, 1.7, 180, -8); d.setSky(d.skyFor(5350, 0.4));`],
  ['river-bank-eye', `d.setView(3236, 661, 1.7, 180, -10); d.setSky(d.skyFor(3236, 0.3));`],
  ['beach-eye', `d.setView(500, 72, 1.7, -90, -6); d.setSky(d.skyFor(500, 0.5));`],
  ['village-green-night', `d.setView(6172, 40, 1.7, 22, -3); d.setSky(d.skyFor(6160, Math.PI));`],
  ['saltgate-lane-night', `d.setView(3070, 236, 1.7, 0, -2); d.setSky(d.skyFor(3100, Math.PI * 0.9));`],
  ['village-saltgate-dusk', `d.setView(3010, 330, 14, -40, -6); d.setSky(d.skyFor(3010, 1.45));`],
  ['village-underbough', `d.setView(8935, 190, 1.7, 30, 2); d.setSky(d.skyFor(8935, -0.3));`],
  ['village-reedmoor-night', `d.setView(28780, -470, 40, 35, -12); d.setSky(d.skyFor(28780, 2.6));`],
  ['anchor-from-wending', `d.setView(6172, 40, 1.7, 160, 18); d.setSky(d.skyFor(6172, 0.35));`],
  ['anchor-plinth-dusk', `const A = __dbgRS.anchors[1], W = (s, h, z) => [(R - h) * Math.sin(s / R), -(R - h) * Math.cos(s / R), z], ds = 330, sz = -Math.sign(A.z);
    d.setSky(d.skyFor(A.s, 1.35)); d.setWorldCam(W(A.s + ds * 0.6, A.h + 6, A.z + sz * ds), W(A.s, A.h + 260, A.z), [-Math.sin((A.s + 200) / R), Math.cos((A.s + 200) / R), 0]);`],
  ['anchor-across-fields', `const A = __dbgRS.anchors[1], W = (s, h, z) => [(R - h) * Math.sin(s / R), -(R - h) * Math.cos(s / R), z], sz = -Math.sign(A.z), cs = A.s - 1700, cz = A.z + sz * 500;
    d.setSky(d.skyFor(A.s, 0.9)); d.setView(cs, cz, 3, 0, 0); const g = __dbgRS.groundAt(cs, cz); d.setWorldCam(W(cs, g + 4, cz), W(A.s, A.h + 380, A.z), [-Math.sin(cs / R), Math.cos(cs / R), 0]);`],
  ['anchors-night-sky', `d.setView(6172, 40, 1.7, 0, 72); d.setSky(d.skyFor(6172, 2.9));`],
  ['ring-from-outside', `d.setSky(d.skyFor(0, 0.8)); d.setWorldCam([3100, -8100, -11900], [0, 0, 0], [0, 1, 0]);`],
  ['tex-coast-30m', `d.setView(1800, 600, 30, 60, -18); d.setSky(d.skyFor(1800, 0.4));`],
  ['tex-farmland-60m', `d.setView(6700, 500, 60, -20, -20); d.setSky(d.skyFor(6700, 0.3));`],
  ['tex-forest-edge-eye', `d.setView(9800, 600, 1.7, 0, -4); d.setSky(d.skyFor(9800, 0.2));`],
  ['tex-highland-eye', `d.setView(12400, -700, 1.7, 30, -2); d.setSky(d.skyFor(12400, -0.3));`],
  ['tex-lakes-40m', `d.setView(21000, 500, 40, 20, -16); d.setSky(d.skyFor(21000, 0.5));`],
  ['tex-machine-eye', `d.setView(25500, 400, 1.7, -40, -3); d.setSky(d.skyFor(25500, 0.4));`],
  ['tex-wetland-20m', `d.setView(27800, 300, 20, 10, -14); d.setSky(d.skyFor(27800, 0.3));`],
  ['ground-meadow-eye', `d.setView(10400, 350, 1.7, 70, -6); d.setSky(d.skyFor(10400, 0.45));`],
  ['ground-hillside-down', `d.setView(11800, -300, 6, 20, -35); d.setSky(d.skyFor(11800, 0.2));`],
  ['ground-slope-20m', `d.setView(14200, 600, 20, -30, -15); d.setSky(d.skyFor(14200, -0.5));`],
  ['bellcaps-day', `const B = __dbgRS.bellcaps.filter(b => b[2] > 18).sort((a, b) => b[2] - a[2])[0], W = (s, h, z) => [(R - h) * Math.sin(s / R), -(R - h) * Math.cos(s / R), z];
    const cs = B[0] - 110, cz = B[1] + 50; d.setSky(d.skyFor(B[0], 0.5)); d.setView(cs, cz, 2, 0, 0); const g = __dbgRS.groundAt(cs, cz), g0 = __dbgRS.groundAt(B[0], B[1]);
    d.setWorldCam(W(cs, g + 30, cz), W(B[0], g0 + B[2] * 0.6, B[1]), [-Math.sin(cs / R), Math.cos(cs / R), 0]);`],
  ['bellcaps-night', `const B = __dbgRS.bellcaps.filter(b => b[2] > 18).sort((a, b) => b[2] - a[2])[0], W = (s, h, z) => [(R - h) * Math.sin(s / R), -(R - h) * Math.cos(s / R), z];
    const cs = B[0] - 14, cz = B[1] + 6; d.setSky(d.skyFor(B[0], 2.8)); d.setView(cs, cz, 2, 0, 0); const g = __dbgRS.groundAt(cs, cz), g0 = __dbgRS.groundAt(B[0], B[1]);
    d.setWorldCam(W(cs, g + 1.7, cz), W(B[0], g0 + B[2] * 0.55, B[1]), [-Math.sin(cs / R), Math.cos(cs / R), 0]);`],
  ['reeds-marsh-day', `d.setView(26335, -700, 1.8, 0, -4); d.setSky(d.skyFor(26335, 0.6));`],
  ['reeds-marsh-night', `d.setView(26335, -700, 1.8, 0, -4); d.setSky(d.skyFor(26335, 2.8));`],
  ['woolbacks-herd', `const G = __dbgRS.fauna.grounds.filter(g => g.s > 4000 && g.s < 7500)[0], W = (s, h, z) => [(R - h) * Math.sin(s / R), -(R - h) * Math.cos(s / R), z];
    const cs = G.s - 15, cz = G.z + 5; d.setSky(d.skyFor(G.s, 0.4)); d.setView(cs, cz, 2, 0, 0); const g = __dbgRS.groundAt(cs, cz), g0 = __dbgRS.groundAt(G.s, G.z);
    d.setWorldCam(W(cs, g + 2.2, cz), W(G.s, g0 + 0.8, G.z), [-Math.sin(cs / R), Math.cos(cs / R), 0]);`],
  ['driftwings-pillar', `const A = __dbgRS.anchors[1], W = (s, h, z) => [(R - h) * Math.sin(s / R), -(R - h) * Math.cos(s / R), z]; const cs = A.s - 260, cz = A.z - Math.sign(A.z) * 200;
    d.setSky(d.skyFor(A.s, 0.6)); d.setView(cs, cz, 2, 0, 0); const g = __dbgRS.groundAt(cs, cz); d.setWorldCam(W(cs, g + 2, cz), W(A.s, A.h + 300, A.z), [-Math.sin(cs / R), Math.cos(cs / R), 0]);`],
  ['across-ring-45', `d.setView(4500, -200, 2, 0, 42); d.setSky(d.skyFor(4500, 0.3));`],
  ['across-ring-hill', `d.setView(12400, 300, 120, 180, 30); d.setSky(d.skyFor(12400, -0.4));`],
  ['across-ring-zoom', `d.setView(2000, 0, 2, 0, 62); d.setSky(d.skyFor(2000, 0.2)); __dbgRS.camera.fov = 22; __dbgRS.camera.updateProjectionMatrix();`],
].map(([name, code]) => ({ name, code: P + code }));
