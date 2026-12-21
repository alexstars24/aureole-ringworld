// Live 3D rope and brass grappling hook rendered in curved ringworld space.
import * as THREE from 'three/webgpu';
import { stripToWorld } from '../ring/const.ts';
import { GRAPPLE, type Body } from '../game/player.ts';

const SEGS = 24;
const SIDES = 6;

export function createGrappleVisual(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'GrappleVisual';
  group.visible = false;

  // Dynamic 6-sided braided cord tube (SEGS+1 rings x SIDES vertices)
  const vertCount = (SEGS + 1) * SIDES;
  const posArr = new Float32Array(vertCount * 3);
  const nrmArr = new Float32Array(vertCount * 3);
  const idx: number[] = [];
  for (let i = 0; i < SEGS; i++) {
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

  const ropeMat = new THREE.MeshStandardNodeMaterial({
    color: 0x3b2f21,
    roughness: 0.78,
    metalness: 0.12,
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

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3();
  const right = new THREE.Vector3();
  const perp = new THREE.Vector3();
  const pt = new THREE.Vector3();
  const prevPt = new THREE.Vector3();

  function update(st: Body) {
    const g = st.grapple;
    if (!g) {
      group.visible = false;
      return;
    }
    group.visible = true;

    // Slight right-hand offset from player centre so the rope reads cleanly in 1st & 3rd person
    const offS = -Math.sin(st.yaw) * 0.24 + Math.cos(st.yaw) * 0.16;
    const offZ = Math.cos(st.yaw) * 0.24 + Math.sin(st.yaw) * 0.16;
    const startW = stripToWorld(st.s + offS, st.h + GRAPPLE.handHeight, st.z + offZ);
    const tipW = stripToWorld(g.ts, g.th, g.tz);
    p0.set(startW[0], startW[1], startW[2]);
    p1.set(tipW[0], tipW[1], tipW[2]);

    dir.subVectors(p1, p0);
    const span = dir.length();
    if (span < 0.05) {
      group.visible = false;
      return;
    }
    dir.divideScalar(span);

    // Local ring-up vector at midpoint for realistic catenary sag when slack
    const midX = (p0.x + p1.x) * 0.5, midY = (p0.y + p1.y) * 0.5;
    const midLen = Math.hypot(midX, midY) || 1;
    up.set(-midX / midLen, -midY / midLen, 0);

    // Build orthonormal cross-section frame around rope tangent
    right.crossVectors(dir, up);
    if (right.lengthSq() < 1e-4) right.set(0, 0, 1).cross(dir);
    right.normalize();
    perp.crossVectors(right, dir).normalize();

    const slack = g.phase === 'attached' ? Math.max(0, g.length - span) : 0;
    const sag = g.phase === 'flying'
      ? Math.min(0.45, span * 0.008)
      : Math.min(3.5, slack * 0.35 + (slack > 0.2 ? 0.25 : 0));
    // Gently thicken rope over long spans so it stays readable at 100 m
    const radius = 0.026 + Math.min(0.03, span * 0.00028);

    for (let i = 0; i <= SEGS; i++) {
      const u = i / SEGS;
      const drop = 4 * u * (1 - u) * sag;
      pt.lerpVectors(p0, p1, u).addScaledVector(up, -drop);
      if (i > 0) prevPt.subVectors(pt, prevPt);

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
      prevPt.copy(pt);
    }
    posAttr.needsUpdate = true;
    nrmAttr.needsUpdate = true;

    hookGroup.position.copy(p1);
    hookGroup.lookAt(p1.x + dir.x, p1.y + dir.y, p1.z + dir.z);
  }

  return { group, update };
}
