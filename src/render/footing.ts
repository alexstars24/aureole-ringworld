// Fit the captured stance to the controller's support plane. Work in actor metres: the
// ring frame moves and turns, and the exported bones have centimetre-scale parents.
import { Matrix4, Quaternion, Vector3, type Bone, type Object3D, type SkinnedMesh } from 'three/webgpu';
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// Find the knee on the captured bend side and keep both segment lengths. Reserve a small
// bend at full reach; when the captured leg is straight, bend toward the actor's front.
export function kneeAt(hip: Vector3, knee: Vector3, ankle: Vector3, target: Vector3, out: Vector3, axis: Vector3, pole: Vector3) {
  const a = hip.distanceTo(knee), b = knee.distanceTo(ankle);
  axis.subVectors(target, hip);
  const d = clamp(axis.length(), Math.abs(a - b) + 0.0001, a + b - 0.0001);
  axis.normalize();
  pole.subVectors(knee, hip).addScaledVector(axis, -pole.dot(axis));
  if (pole.lengthSq() < 1e-6) { pole.set(0, 0, 1); pole.addScaledVector(axis, -pole.dot(axis)); }
  const u = (a*a - b*b + d*d) / (2*d);
  return out.copy(hip).addScaledVector(axis, u).addScaledVector(pole.normalize(), Math.sqrt(Math.max(0, a*a - u*u)));
}

export function groundLegs(group: Object3D, body: SkinnedMesh, bone: (n: string) => Object3D) {
  const v = () => new Vector3(), quat = () => new Quaternion();
  const inv = new Matrix4(), actor = quat(), q = quat(), parent = quat(), delta = quat(), normal = v(), up = new Vector3(0, 1, 0);
  const pelvis = bone('Bip01 Pelvis'), axis = v(), pole = v(), newKnee = v(), target = v(), tmp = v(), tmp2 = v(), sample = v();
  const legs = ['L', 'R'].map(side => {
    const chain = (s: string) => bone(`Bip01 ${side} ${s}`);
    const thigh = chain('Thigh'), calf = chain('Calf'), foot = chain('Foot'), toe = chain('Toe0');
    // Store four edges of the unposed sole in ankle/toe bind space, before retargeting
    // and limb length edits; the two bodies do not share shoe sizes.
    const inverseBind = (b: Object3D) => body.skeleton.boneInverses[body.skeleton.bones.indexOf(b as Bone)];
    const origin = v().setFromMatrixPosition(new Matrix4().copy(inverseBind(foot)).invert());
    const points: Vector3[] = [], pos = body.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      sample.fromBufferAttribute(pos, i).applyMatrix4(body.bindMatrix);
      if (sample.y < 0.027 && sample.x * origin.x > 0) points.push(sample.clone());
    }
    if (!points.length) throw new Error(`hero: no sole samples for ${side} shoe`);
    const markers = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, z]) => {
      const score = (p: Vector3) => p.x*x + p.z*z - p.y*1.5;
      const p = points.reduce((a, b) => score(a) > score(b) ? a : b).clone();
      const obj = p.z > origin.z + 0.095 ? toe : foot;
      return { obj, local: p.applyMatrix4(inverseBind(obj)), pt: v() };
    });
    return { thigh, calf, foot, toe, markers, hip: v(), knee: v(), ankle: v(), rotation: quat(), tip: quat(), dy: 0 };
  });
  const pos = (o: Object3D, p: Vector3) => p.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
  const aim = (joint: Object3D, from: Vector3, to: Vector3) => {
    delta.setFromUnitVectors(from.normalize(), to.normalize());
    joint.parent!.getWorldQuaternion(parent).invert().multiply(actor); // actor-space delta to parent space
    q.copy(parent).multiply(delta).multiply(parent.invert()); joint.quaternion.premultiply(q);
  };
  let sx = 0, sz = 0, drop = 0;
  return (dt: number, mode: string, gs: number, gz: number, yaw: number, speed: number) => {
    if (mode !== 'ground') { sx = sz = drop = 0; return; }
    const c = Math.cos(yaw), n = Math.sin(yaw), limit = Math.min(1, 0.85 / (Math.hypot(gs, gz) || 1));
    const k = -Math.expm1(-dt * 22);
    sx += ((gs*n - gz*c)*limit - sx)*k; sz += ((gs*c + gz*n)*limit - sz)*k;
    if (Math.hypot(sx, sz) < 0.035 && Math.abs(drop) < 0.002) { drop = 0; return; } // keep level-ground capture
    group.updateWorldMatrix(true, false); inv.copy(group.matrixWorld).invert(); group.getWorldQuaternion(actor);
    normal.set(-sx, 1, -sz).normalize(); let needed = 0;
    for (const leg of legs) {
      leg.toe.updateWorldMatrix(true, false); pos(leg.thigh, leg.hip); pos(leg.calf, leg.knee); pos(leg.foot, leg.ankle);
      leg.foot.getWorldQuaternion(leg.rotation); let low = Infinity;
      for (const m of leg.markers) {
        m.pt.copy(m.local).applyMatrix4(m.obj.matrixWorld).applyMatrix4(inv); low = Math.min(low, m.pt.y);
      }
      // Full correction at stance; the swinging foot keeps the clearance in the capture.
      const stance = speed < 0.32 ? 1 : clamp((0.22 - low) / 0.18, 0, 1);
      leg.tip.identity().slerp(q.setFromUnitVectors(up, normal), stance * 0.83);
      let depth = -Infinity;
      for (const m of leg.markers) {
        sample.copy(m.pt).sub(leg.ankle).applyQuaternion(leg.tip).add(leg.ankle);
        depth = Math.max(depth, sx*sample.x + sz*sample.z - sample.y);
      }
      const clear = speed < 0.32 ? 0.008 : Math.max(0.008, low); // clearance for the rendered boot shell
      leg.dy = clamp((depth + clear)*stance, -0.24, 0.29); needed = Math.min(needed, leg.dy + 0.016);
    }
    // Lower the pelvis for the downhill shoe rather than stretching either leg.
    drop += (Math.max(-0.16, needed) - drop)*k;
    pelvis.parent!.worldToLocal(tmp.set(0, drop, 0).applyMatrix4(group.matrixWorld));
    pelvis.parent!.worldToLocal(tmp2.set(0, 0, 0).applyMatrix4(group.matrixWorld)); pelvis.position.add(tmp.sub(tmp2));
    for (const leg of legs) {
      target.copy(leg.ankle); target.y += leg.dy; leg.hip.y += drop; leg.knee.y += drop; leg.ankle.y += drop;
      kneeAt(leg.hip, leg.knee, leg.ankle, target, newKnee, axis, pole);
      aim(leg.thigh, tmp.subVectors(leg.knee, leg.hip), tmp2.subVectors(newKnee, leg.hip));
      leg.foot.updateWorldMatrix(true, false); pos(leg.calf, leg.knee); pos(leg.foot, leg.ankle);
      aim(leg.calf, tmp.subVectors(leg.ankle, leg.knee), tmp2.subVectors(target, leg.knee));
      leg.calf.getWorldQuaternion(parent).invert(); q.copy(actor).multiply(leg.tip).multiply(delta.copy(actor).invert());
      leg.foot.quaternion.copy(parent).multiply(q).multiply(leg.rotation);
    }
  };
}
