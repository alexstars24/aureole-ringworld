// Drives one skeleton from another at run time. The animation clips are made for the UE-style
// skeleton of the Quaternius library (pelvis, spine_01, thigh_l, ...); other bodies (Rocketbox:
// Bip01 Pelvis, Bip01 L Thigh, ...) have other bone names, axes, hierarchy and a different rest pose
// (an A-pose with the arms down). Both rigs face +Z with Y up, in metres.
// Setup: the target's limbs are turned so each bone points along its source bone in the source's
// rest pose (a T-pose), then each mapped pair keeps the fixed rotation between them. Per frame:
// the target bone's rotation relative to the rig = the source bone's times that offset. Only
// rotations are copied, plus the hips' position scaled by the ratio of hip heights.
import * as THREE from 'three/webgpu';

export interface RetargetSpec {
  /** [source bone, target bone] */
  map: [string, string][];
  /** [target bone, target child, source bone, source child]: point the target bone like the source */
  align: [string, string, string, string][];
  /** [source hips, target hips] */
  hips: [string, string];
}

export function makeRetarget(src: THREE.Object3D, dst: THREE.Object3D, spec: RetargetSpec) {
  const find = (root: THREE.Object3D, n: string) => {
    const o = root.getObjectByName(n) ?? root.getObjectByName(n.replace(/ /g, '_'));   // three may sanitise names
    if (!o) throw new Error('retarget: no bone ' + n);
    return o;
  };
  // rotation of a node relative to the rig's root (scales are uniform, so they do not enter)
  const rigQ = (root: THREE.Object3D, o: THREE.Object3D, out = new THREE.Quaternion()) => {
    out.identity();
    for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) out.premultiply(p.quaternion);
    return out;
  };
  const rigP = (root: THREE.Object3D, o: THREE.Object3D) => {
    root.updateMatrixWorld(true);
    const m = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(o.matrixWorld);
    return new THREE.Vector3().setFromMatrixPosition(m);
  };

  // 1. turn the target's limbs into the source's rest pose
  const q = new THREE.Quaternion(), qp = new THREE.Quaternion(), qb = new THREE.Quaternion();
  for (const [tb, tc, sb, sc] of spec.align) {
    const T = find(dst, tb), Tc = find(dst, tc), S = find(src, sb), Sc = find(src, sc);
    const dt = rigP(dst, Tc).sub(rigP(dst, T)).normalize(), ds = rigP(src, Sc).sub(rigP(src, S)).normalize();
    q.setFromUnitVectors(dt, ds);
    rigQ(dst, T.parent!, qp); rigQ(dst, T, qb);
    T.quaternion.copy(qp.clone().invert().multiply(q).multiply(qb));
  }
  dst.updateMatrixWorld(true);

  // 2. fixed offsets between the pairs
  const pairs = spec.map.map(([s, t]) => {
    const S = find(src, s), T = find(dst, t);
    return { S, T, off: rigQ(src, S).invert().multiply(rigQ(dst, T)) };
  });
  const byT = new Map(pairs.map(p => [p.T, p]));
  // target bones top-down, so each parent's rig rotation is known before its children
  const order: THREE.Object3D[] = [];
  const walk = (o: THREE.Object3D) => { if ((o as any).isBone || byT.has(o)) order.push(o); o.children.forEach(walk); };
  walk(dst);
  const rq = new Map<THREE.Object3D, THREE.Quaternion>(order.map(o => [o, new THREE.Quaternion()]));
  const srcQ = new Map<THREE.Object3D, THREE.Quaternion>();
  const srcOrder: THREE.Object3D[] = [];
  src.traverse(o => { srcOrder.push(o); srcQ.set(o, new THREE.Quaternion()); });

  // 3. hips: the target's hip height over the source's, measured at rest
  const HS = find(src, spec.hips[0]), HT = find(dst, spec.hips[1]);
  const hs0 = rigP(src, HS), ht0 = rigP(dst, HT);
  let ratio = ht0.y / hs0.y;
  const toHipParent = new THREE.Matrix4();
  const hipParentRig = () => { dst.updateMatrixWorld(true); toHipParent.copy(dst.matrixWorld).invert().multiply(HT.parent!.matrixWorld).invert(); };
  hipParentRig();
  const hp = new THREE.Vector3();

  return {
    /** after changing bone lengths of the target (proportions), measure the hips again; `lift` raises
     *  the hips by what the longer legs lowered the feet */
    remeasure(lift = 0) { const h = rigP(dst, HT); h.y += lift; ratio = h.y / hs0.y; ht0.copy(h); hipParentRig(); },
    apply() {
      // source rotations relative to its root, top-down
      for (const o of srcOrder) {
        const r = srcQ.get(o)!;
        if (o === src || !o.parent) r.identity();
        else r.copy(srcQ.get(o.parent) ?? new THREE.Quaternion()).multiply(o.quaternion);
      }
      for (const o of order) {
        const parentQ = o.parent && rq.has(o.parent) ? rq.get(o.parent)! : rigQ(dst, o.parent!, qp);
        const p = byT.get(o), r = rq.get(o)!;
        if (p) {
          r.copy(srcQ.get(p.S)!).multiply(p.off);
          o.quaternion.copy(parentQ).invert().multiply(r);
        } else r.copy(parentQ).multiply(o.quaternion);
      }
      // hips: the source's offset from its rest position, scaled
      src.updateMatrixWorld(true);
      hp.copy(rigP(src, HS)).sub(hs0).multiplyScalar(ratio).add(ht0).applyMatrix4(toHipParent);
      HT.position.copy(hp);
    },
  };
}
