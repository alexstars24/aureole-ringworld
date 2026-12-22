// Live 3D rope and brass grappling hook rendered in curved ringworld space.
// Smoothly subdivides the PBD physical rope chain with Catmull-Rom interpolation
// and parallel-transport frames so the braided hemp cord stays silky smooth.
import * as THREE from 'three/webgpu';
import { CIRC, stripToWorld } from '../ring/const.ts';
import { GRAPPLE, type Body } from '../game/player.ts';

const VIS_SEGS = 64;
const SIDES = 6;

const wrapS = (s: number) => ((s % CIRC) + CIRC) % CIRC;
const ringDelta = (ds: number) => ds - Math.round(ds / CIRC) * CIRC;

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export function createGrappleVisual(
  scene: THREE.Scene,
  _solidGap?: (s: number, z: number, h: number) => number,
) {
  const group = new THREE.Group();
  group.name = 'GrappleVisual';
  group.visible = false;

  // Dynamic 6-sided braided hemp cord tube (VIS_SEGS+1 rings x SIDES vertices)
  const vertCount = (VIS_SEGS + 1) * SIDES;
  const posArr = new Float32Array(vertCount * 3);
  const nrmArr = new Float32Array(vertCount * 3);
  const idx: number[] = [];
  for (let i = 0; i < VIS_SEGS; i++) {
    for (let j = 0; j < SIDES; j++) {
      const a = i * SIDES + j;
      const b = i * SIDES + ((j + 1) % SIDES);
      const c = (i + 1) * SIDES + j;
      const d = (i + 1) * SIDES + ((j + 1) % SIDES);
      idx.push(a, b, d, a, d, c);
    }
  }
  const ropeGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(posArr, 3);
  const nrmAttr = new THREE.BufferAttribute(nrmArr, 3);
  ropeGeo.setAttribute('position', posAttr);
  ropeGeo.setAttribute('normal', nrmAttr);
  ropeGeo.setIndex(idx);

  // Warm natural braided hemp rope (readable in both bright sunlight and stone shadow)
  const ropeMat = new THREE.MeshStandardNodeMaterial({
    color: 0x8f734e,
    roughness: 0.82,
    metalness: 0.06,
    emissive: 0x221a10,
  });
  const ropeMesh = new THREE.Mesh(ropeGeo, ropeMat);
  ropeMesh.frustumCulled = false;
  group.add(ropeMesh);

  // Brass grappling claw at the tip (shaft + 3 curved flukes)
  const hookGroup = new THREE.Group();
  const brassMat = new THREE.MeshStandardNodeMaterial({
    color: 0xd4a454,
    roughness: 0.34,
    metalness: 0.78,
    emissive: 0x3b270b,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.42, 6), brassMat);
  shaft.rotation.x = Math.PI / 2;
  hookGroup.add(shaft);

  const flukeGeo = new THREE.ConeGeometry(0.055, 0.32, 4);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const fluke = new THREE.Mesh(flukeGeo, brassMat);
    fluke.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, -0.06);
    fluke.rotation.z = a - Math.PI / 2;
    fluke.rotation.x = -0.68;
    hookGroup.add(fluke);
  }
  hookGroup.frustumCulled = false;
  group.add(hookGroup);

  scene.add(group);

  const ringPts: THREE.Vector3[] = Array.from({ length: VIS_SEGS + 1 }, () => new THREE.Vector3());
  const ctrlWorld: THREE.Vector3[] = [];
  const tangent = new THREE.Vector3();
  const prevTangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const perp = new THREE.Vector3();
  const rotAxis = new THREE.Vector3();
  const rotQuat = new THREE.Quaternion();

  function update(st: Body) {
    const g = st.grapple;
    if (!g) {
      group.visible = false;
      return;
    }
    group.visible = true;

    const offS = -Math.sin(st.yaw) * 0.24 + Math.cos(st.yaw) * 0.16;
    const offZ = Math.cos(st.yaw) * 0.24 + Math.sin(st.yaw) * 0.16;
    const handS = wrapS(st.s + offS), handZ = st.z + offZ, handH = st.h + GRAPPLE.handHeight;

    // Build ordered world-space control points from player hand -> anchor
    ctrlWorld.length = 0;
    if (g.phase === 'attached' && g.chain.length >= 2) {
      const N = g.chain.length - 1;
      for (let i = N; i >= 0; i--) {
        const p = g.chain[i];
        const wpt = i === N
          ? stripToWorld(handS, handH, handZ)
          : stripToWorld(p.s, p.h, p.z);
        ctrlWorld.push(new THREE.Vector3(wpt[0], wpt[1], wpt[2]));
      }
    } else {
      // In-flight or retracting: straight fast cord from hand to hook tip
      const ds = ringDelta(g.ts - handS), dz = g.tz - handZ, dh = g.th - handH;
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const wpt = stripToWorld(wrapS(handS + ds * u), handH + dh * u, handZ + dz * u);
        ctrlWorld.push(new THREE.Vector3(wpt[0], wpt[1], wpt[2]));
      }
    }

    const M = ctrlWorld.length - 1;
    let totalLen = 0;
    for (let i = 0; i < M; i++) totalLen += ctrlWorld[i].distanceTo(ctrlWorld[i + 1]);
    if (totalLen < 0.05) {
      group.visible = false;
      return;
    }

    // Smooth Catmull-Rom subdivision across the physical PBD chain (zero angular kinks)
    for (let i = 0; i <= VIS_SEGS; i++) {
      const f = (i / VIS_SEGS) * M;
      const seg = Math.min(M - 1, Math.floor(f));
      const t = f - seg;
      const p0 = ctrlWorld[Math.max(0, seg - 1)];
      const p1 = ctrlWorld[seg];
      const p2 = ctrlWorld[Math.min(M, seg + 1)];
      const p3 = ctrlWorld[Math.min(M, seg + 2)];
      ringPts[i].set(
        catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        catmullRom(p0.y, p1.y, p2.y, p3.y, t),
        catmullRom(p0.z, p1.z, p2.z, p3.z, t),
      );
    }

    // Parallel-transport (Bishop) frame avoids twisting/pinching when rope curves over ledges
    const radius = 0.025 + Math.min(0.025, totalLen * 0.0002);
    for (let i = 0; i <= VIS_SEGS; i++) {
      const pt = ringPts[i];
      if (i === 0) tangent.subVectors(ringPts[1], ringPts[0]);
      else if (i === VIS_SEGS) tangent.subVectors(ringPts[VIS_SEGS], ringPts[VIS_SEGS - 1]);
      else tangent.subVectors(ringPts[i + 1], ringPts[i - 1]);
      if (tangent.lengthSq() < 1e-8) tangent.set(1, 0, 0);
      else tangent.normalize();

      if (i === 0) {
        right.set(0, 1, 0).cross(tangent);
        if (right.lengthSq() < 1e-4) right.set(0, 0, 1).cross(tangent);
        right.normalize();
      } else {
        rotAxis.crossVectors(prevTangent, tangent);
        const sinA = rotAxis.length();
        if (sinA > 1e-5) {
          rotAxis.divideScalar(sinA);
          const angle = Math.atan2(sinA, Math.max(-1, Math.min(1, prevTangent.dot(tangent))));
          rotQuat.setFromAxisAngle(rotAxis, angle);
          right.applyQuaternion(rotQuat);
        }
        // Re-orthogonalise right against tangent
        right.addScaledVector(tangent, -right.dot(tangent)).normalize();
      }
      perp.crossVectors(tangent, right).normalize();
      prevTangent.copy(tangent);

      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = right.x * ca + perp.x * sa;
        const ny = right.y * ca + perp.y * sa;
        const nz = right.z * ca + perp.z * sa;
        const idx3 = (i * SIDES + j) * 3;
        posArr[idx3] = pt.x + nx * radius;
        posArr[idx3 + 1] = pt.y + ny * radius;
        posArr[idx3 + 2] = pt.z + nz * radius;
        nrmArr[idx3] = nx;
        nrmArr[idx3 + 1] = ny;
        nrmArr[idx3 + 2] = nz;
      }
    }
    posAttr.needsUpdate = true;
    nrmAttr.needsUpdate = true;

    const tipPt = ringPts[VIS_SEGS];
    const prevTip = ringPts[VIS_SEGS - 1];
    hookGroup.position.copy(tipPt);
    hookGroup.lookAt(
      tipPt.x + (tipPt.x - prevTip.x),
      tipPt.y + (tipPt.y - prevTip.y),
      tipPt.z + (tipPt.z - prevTip.z),
    );
  }

  return { group, update };
}
