// Locomotion timing and additive poses. Actor space: +Z forward, +Y up, +X to the actor's left.
import * as THREE from 'three/webgpu';
const clamp = THREE.MathUtils.clamp;
export const settle = (rate: number, dt: number) => -Math.expm1(-rate * dt);
export const cycle = (n: number) => n - Math.floor(n);
// Shorten the horizontal stride on a grade. The foot support path
// and the distance clock use the same length, not two walking rates.
export function strideLength(speed:number,grade:number){
  return (1.23+Math.min(5,speed)*.335)/(1+.41*Math.min(.64,Math.abs(grade)));
}
// One cycle starts at heel strike. Match the backward speed of the boot
// at both ends of swing so the planted sole never reverses at contact.
export function footPath(t:number,fast:number,stride:number,grade:number){
  const hold=.405-.202*fast;
  const u=clamp((t-hold)/(1-hold),0,1);
  const smooth=u*u*(3-2*u);
  const forward=stride*(.5*hold-t+smooth);
  const toe=.37+.15*fast,heel=.16-.09*fast;
  const support=t/hold;
  const wave=Math.sin(Math.PI*u)**2;
  // Roll about the heel, settle flat, then push off the ball of the foot.
  // During recovery the heel comes up first, with the knee following.
  const roll=t<hold
    ?toe*THREE.MathUtils.smoothstep(support,.64,1)-heel*(1-THREE.MathUtils.smoothstep(support,0,.27))
    :toe-(toe+heel)*smooth+wave*(.19+.44*fast)*Math.cos(Math.PI*u);
  const pivot=roll>0?.155:-.065;
  const lift=pivot*Math.sin(roll)+.088*(Math.cos(roll)-1);
  const swing=wave*(.062+.226*fast+.12*Math.abs(grade))*(1+.52*Math.cos(Math.PI*u));
  return {forward,raise:lift+swing,roll};
}
// Separate entry/exit speeds so steering or easing against a slope cannot keep
// restarting two half-faded actions at the same walk/run boundary.
export function groundGait(previous: string, speed: number) {
  if (speed < (previous === 'Idle' ? .32 : .22)) return 'Idle';
  if (speed < (previous === 'Run' || previous === 'Sprint' ? 1.92 : 2.18)) return 'Walk';
  if (speed < (previous === 'Sprint' ? 5.0 : 5.32)) return 'Run';
  return 'Sprint';
}
// Phase of maximum left ankle reach, measured on the bundled clips (not a universal rig constant).
const reach: Record<string, number> = { Walk: 0.20, Run: 0.275, Sprint: 0.275 };
export function alignedPhase(from: string, to: string, phase: number) {
  return from in reach && to in reach ? cycle(phase - reach[from] + reach[to]) : 0;
}

// Keep the captured pendulum in the direction of travel, attenuate sideways flare. Filter only
// the relevant rotation tracks, once at load; the two travellers share the results. The rotation
// vector is expressed in the joint's own axes, so left and right need no special sign handling.
export function tailorGaits(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
  const mix = new THREE.AnimationMixer(root);
  return clips.map(clip => {
    if (!(clip.name in reach)) return clip;
    const tracks = clip.tracks.filter(t => /(?:Shoulder|Arm|Hand)\.quaternion$/.test(t.name));
    const bones = tracks.map(t => root.getObjectByName(t.name.split('.')[0])!);
    const means = bones.map(() => new THREE.Vector4(0, 0, 0, 0)), axes = bones.map(() => new THREE.Vector3());
    const action = mix.clipAction(clip); action.play();
    const q = new THREE.Quaternion(), axis = new THREE.Vector3();
    for (let i = 0; i < 32; i++) {
      mix.setTime(i * clip.duration / 32);
      bones.forEach((b, j) => {
        const r = b.quaternion, v = means[j], k = v.x * r.x + v.y * r.y + v.z * r.z + v.w * r.w < 0 ? -1 : 1;
        v.x += k * r.x; v.y += k * r.y; v.z += k * r.z; v.w += k * r.w;
        axes[j].add(axis.set(1, 0, 0).applyQuaternion(b.getWorldQuaternion(q).invert()));
      });
    }
    action.stop(); mix.uncacheAction(clip);
    const tuned = clip.clone();
    tracks.forEach((track, j) => {
      const t = tuned.tracks[clip.tracks.indexOf(track)], v = means[j];
      const mean = new THREE.Quaternion(v.x, v.y, v.z, v.w).normalize(), inv = mean.clone().invert(), a = axes[j].normalize();
      const shoulder = track.name.includes('Shoulder'), elbow = track.name.includes('ForeArm');
      for (let i = 0; i < t.values.length; i += 4) {
        q.fromArray(t.values, i).premultiply(inv).normalize();
        if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        const angle = 2 * Math.acos(clamp(q.w, -1, 1)); axis.set(q.x, q.y, q.z).normalize().multiplyScalar(angle);
        const keepSide = shoulder ? 0.38 : 0.45, keepSwing = shoulder ? 0.60 : elbow ? 0.95 : 0.82;
        const swing = axis.dot(a); axis.multiplyScalar(keepSide).addScaledVector(a, swing * (keepSwing - keepSide));
        const length = axis.length(); q.setFromAxisAngle(axis.normalize(), length).premultiply(mean).toArray(t.values, i);
      }
    }); return tuned;
  });
}

// Author a small correction in rest-rig axes, then apply it after mocap retargeting. The
// retargeter rewrites these joints each frame; the corrections never accumulate.
export function bodyDynamics(bone: (n: string) => THREE.Object3D) {
  const joint = (n: string) => {
    const b = bone('Bip01 ' + n), inv = b.getWorldQuaternion(new THREE.Quaternion()).invert();
    return { b, pitch: new THREE.Vector3(1, 0, 0).applyQuaternion(inv), roll: new THREE.Vector3(0, 0, 1).applyQuaternion(inv) };
  };
  const legs = ['L', 'R'].map(s => ({ hip: joint(s + ' Thigh'), knee: joint(s + ' Calf'), ankle: joint(s + ' Foot'), arm: joint(s + ' UpperArm'), elbow: joint(s + ' Forearm') }));
  const spine = joint('Spine1'), neck = joint('Neck'), q = new THREE.Quaternion();
  const bend = (j: ReturnType<typeof joint>, p: number, r = 0) => { j.b.quaternion.multiply(q.setFromAxisAngle(j.pitch, p)); if (r) j.b.quaternion.multiply(q.setFromAxisAngle(j.roll, r)); };
  let fly = 0, flow = 0, rise = 0, bank = 0, swim = 0, climb = 0, prevYaw = NaN, t = 0;
  // The torso leads when accelerating, then stacks over the hips again. Heels lag the
  // changing airflow. Use a filtered velocity difference, not a per-frame derivative.
  let carriedSpeed = 0, impulse = 0, heels = 0, liftLag = 0, grounded = 0;
  return (dt: number, s: { mode: string; speed: number; vh: number; yaw: number }) => {
    const k = settle(6, dt), turn = dt > 0 && Number.isFinite(prevYaw) ? Math.atan2(Math.sin(s.yaw - prevYaw), Math.cos(s.yaw - prevYaw)) / dt : 0; prevYaw = s.yaw; t += dt;
    fly += ((s.mode === 'fly' ? 1 : 0) - fly) * k; flow += (clamp(s.speed / 22, 0, 1) - flow) * k;
    rise += (clamp(s.vh / 9, -1, 1) - rise) * k; bank += (clamp(turn / 3, -1, 1) - bank) * k;
    swim += ((s.mode === 'swim' ? 1 : 0) - swim) * k; climb += ((s.mode === 'climb' ? 1 : 0) - climb) * k;
    const speed = Math.min(30, s.speed);
    carriedSpeed += (speed - carriedSpeed) * settle(3.7, dt);
    impulse += (clamp((speed - carriedSpeed) / (s.mode === 'fly' ? 7 : 2.8), -1, 1) - impulse) * settle(9, dt);
    heels += (flow - heels) * settle(2.6, dt); liftLag += (rise - liftLag) * settle(3.4, dt);
    grounded += ((s.mode === 'ground' ? 1 : 0) - grounded) * k;
    if (fly > 0.001) {
      legs.forEach(({ hip, knee, ankle, arm, elbow }, i) => {
        const asym = i ? 1 : -1, breath = Math.sin(t * 1.8 + asym * 0.5);
        bend(hip, fly * (-0.14 + asym * 0.12 + heels * 0.18 - liftLag * 0.13 - impulse * 0.11 + breath * 0.025));
        bend(knee, fly * (0.32 - asym * 0.14 + heels * 0.23 + Math.max(0, rise - liftLag) * 0.32 + Math.max(0, impulse) * 0.13));
        bend(ankle, fly * (0.14 + heels * 0.14)); bend(arm, fly * (0.06 + flow * 0.17), asym * fly * (0.025 + 0.035 * flow)); bend(elbow, -fly * (0.12 + flow * 0.10));
      });
    }
    const lean = bank * (grounded * clamp(speed / 4.7, 0, 1) * 0.12 + flow * fly * 0.13);
    const push = impulse * grounded * .10;
    bend(spine, push + 0.07 * flow * fly + 0.09 * climb, lean); bend(neck, -push*.65 - 0.09 * flow * fly - 0.14 * swim - 0.13 * climb, -lean * 0.65);
    return { pitch: fly * (0.04 + 0.16 * flow - 0.055 * rise + impulse * 0.14), float: fly * 0.018 * Math.sin(t * 1.8) };
  };
}
