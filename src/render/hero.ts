// The player character: the outsider of docs/WORLD.md, fallen into the Band with no memory. Two
// bodies from Microsoft Rocketbox (MIT; see ASSETS.md), dressed as field explorers: 'f' (Female
// Adult 01) in an olive shirt, brown trousers, calf boots, belt and bracers; 'm' (Male Adult 01) in
// a navy shirt, dark olive trousers, boots and belt. The bake (tools/bake/rocketbox.ts) smooths the
// faces and paints the new colours over the clothes the models were made with; what changes their
// shape (boots, belts, bracers, the man's long trouser legs) is drawn here as layers: the body mesh
// drawn again a little further out along its normals and cut to shape in the shader by signed
// distances in the rig's rest space, so it bends exactly like the body at no geometry cost.
// The animation clips are Mixamo motion capture (see ASSETS.md) on Mixamo's skeleton, chosen for
// plain everyday movement (an upright jog whose shoulders turn against the hips, not with them);
// src/render/retarget.ts carries them over to the Rocketbox one unchanged.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { texture, uv, vec2, vec3, vec4, float, mix, abs, select, positionGeometry, positionLocal, positionWorld, cameraPosition, normalLocal, normalMap, normalView, uniform, sin, min, step, clamp, dot, normalWorld, frontFacing, length, positionView, reflect, normalize, distance } from 'three/tsl';
import { ambient, lampLight } from './light.ts';
import rbF01Url from '../assets/character/rb_f01.glb?inline';
import rbM01Url from '../assets/character/rb_m01.glb?inline';
import animsUrl from '../assets/character/mx_anims.glb?inline';
import { makeRetarget } from './retarget.ts';
import { P, type Mode } from '../game/player.ts';

export interface HeroState { s: number; z: number; h: number; yaw: number; mode: Mode; speed: number; vh: number; landed: number; stagger: number; climbPhase: number; free?: boolean }
export type Variant = 'f' | 'm';
export interface HeroCtx { uSunE: any; layer: number; sunLit: (P: number[]) => number; sunDir: () => number[]; stripToWorld: (s: number, h: number, z: number) => number[]; R: number }

const BRASS = vec3(0.55, 0.38, 0.14);
const v3 = (c: number[]) => vec3(c[0], c[1], c[2]);
// per body: proportions, face, and the colours of the drawn layers (linear)
const LOOK = {
  f: { url: rbF01Url, calf: 1.04, foot: 1.05, head: 0.95, slim: true, smile: 0.06, boots: [0.10, 0.042, 0.018], belt: [0.05, 0.028, 0.014], legs: null as number[] | null },
  m: { url: rbM01Url, calf: 1.0, foot: 1.0, head: 0.97, slim: false, smile: 0.0, boots: [0.075, 0.034, 0.016], belt: [0.045, 0.026, 0.013], legs: [0.051, 0.054, 0.027] as number[] | null },
};

async function load(url: string) {
  const buf = await (await fetch(url)).arrayBuffer();
  return new GLTFLoader().parseAsync(buf, '');
}

// Mixamo bone (three drops the colon from "mixamorig:Hips") -> Rocketbox bone (three turns its
// spaces into underscores)
const mx = (n: string) => 'mixamorig' + n;
const RB_MAP: [string, string][] = [[mx('Hips'), 'Bip01 Pelvis'], [mx('Spine'), 'Bip01 Spine'], [mx('Spine1'), 'Bip01 Spine1'], [mx('Spine2'), 'Bip01 Spine2'], [mx('Neck'), 'Bip01 Neck'], [mx('Head'), 'Bip01 Head']];
const RB_ALIGN: [string, string, string, string][] = [];
for (const [s, S] of [['Left', 'L'], ['Right', 'R']]) {
  const b = (n: string) => 'Bip01 ' + S + ' ' + n, m = (n: string) => mx(s + n);
  RB_MAP.push([m('Shoulder'), b('Clavicle')], [m('Arm'), b('UpperArm')], [m('ForeArm'), b('Forearm')], [m('Hand'), b('Hand')],
    [m('UpLeg'), b('Thigh')], [m('Leg'), b('Calf')], [m('Foot'), b('Foot')], [m('ToeBase'), b('Toe0')]);
  RB_ALIGN.push([b('Clavicle'), b('UpperArm'), m('Shoulder'), m('Arm')], [b('UpperArm'), b('Forearm'), m('Arm'), m('ForeArm')],
    [b('Forearm'), b('Hand'), m('ForeArm'), m('Hand')], [b('Hand'), b('Finger2'), m('Hand'), m('HandMiddle1')],
    [b('Thigh'), b('Calf'), m('UpLeg'), m('Leg')], [b('Calf'), b('Foot'), m('Leg'), m('Foot')]);
  ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].forEach((f, i) => {
    const seg = (k: number) => b('Finger' + i + (k ? String(k) : ''));
    for (let k = 0; k < 3; k++) RB_MAP.push([m('Hand' + f + (k + 1)), seg(k)]);
    for (let k = 0; k < 2; k++) RB_ALIGN.push([seg(k), seg(k + 1), m('Hand' + f + (k + 1)), m('Hand' + f + (k + 2))]);
  });
}

export async function createHero(scene: THREE.Scene, C: HeroCtx, variant: Variant = 'f') {
  const L = LOOK[variant];
  const [heroG, animG] = await Promise.all([load(L.url), load(animsUrl)]);
  const root = heroG.scene, src = animG.scene;
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  group.add(root); scene.add(group);
  const uDay = uniform(1), uUp = uniform(new THREE.Vector3(0, 1, 0)), uSun = uniform(new THREE.Vector3(0, 1, 0));
  const lit = (alb: any, up = dot(normalWorld, uUp).mul(0.5).add(0.5)) => alb.mul(ambient(uDay, up, C.uSunE).add(lampLight(positionWorld, uDay, float(0.5))));
  // light that a game gives its characters beyond the world's: a soft fill from the camera's side,
  // light at grazing angles (skin and cloth scatter it), and for skin a warm band where the sun's
  // light turns into shadow (light scattered under the skin)
  const rim = float(1).sub(abs(normalView.z)).pow(3.0);
  const fill = (alb: any, k = 1) => alb.mul(C.uSunE).mul(uDay.mul(0.022).add(0.005)).mul(normalView.z.max(0)).mul(k);
  const nl = dot(normalWorld, uSun);
  const sss = (alb: any) => alb.mul(vec3(1.0, 0.32, 0.18)).mul(clamp(nl.add(0.45).div(1.45), 0, 1).sub(clamp(nl, 0, 1))).mul(C.uSunE).mul(uDay).mul(0.06);

  // ---- the body ----
  const morphs: THREE.Mesh[] = [];
  let B: THREE.SkinnedMesh | null = null;
  root.traverse((o: any) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.layers.set(C.layer); o.frustumCulled = false;
    const s = o.material as THREE.MeshStandardMaterial;
    const m = new THREE.MeshStandardNodeMaterial();
    m.metalness = 0;
    const tex = texture(s.map!, uv()), alb = tex.rgb;   // sRGB-decoded by the sampler
    m.colorNode = alb;
    if (s.alphaTest > 0) {
      // hair and lash cards
      m.opacityNode = tex.a; m.alphaTest = 0.4; m.side = THREE.DoubleSide; m.roughness = 0.85;   // flat cards: a glossy one flashes white
      m.emissiveNode = lit(alb).mul(0.75).add(alb.mul(rim).mul(0.35)).add(fill(alb, 0.7));
    } else {
      // head and body meet at the neckline: the same shading on both, or the seam shows
      if (s.normalMap) m.normalNode = normalMap(texture(s.normalMap, uv()), vec2(0.5));
      m.roughness = 0.62;
      m.emissiveNode = lit(alb).add(alb.mul(vec3(1.0, 0.6, 0.45)).mul(rim).mul(0.15)).add(fill(alb)).add(sss(alb));
      if (/head/.test(s.name)) {
        // the eyes (their island in the head texture, around the iris at uv 0.264, 0.929) are wet:
        // glossy, with a small catchlight from a soft light above the camera; without it they look dull
        const eye = step(distance(uv(), vec2(0.264, 0.929)), 0.052);
        m.roughnessNode = mix(float(0.62), float(0.12), eye);
        const R = reflect(normalize(positionView), normalView);
        const catchL = R.dot(normalize(vec3(-0.3, 0.45, 0.84))).max(0).pow(160);
        m.emissiveNode = (m.emissiveNode as any).add(vec3(1.0, 0.97, 0.92).mul(catchL).mul(eye).mul(uDay.mul(1.2).add(0.4)));
      }
      if (/body/.test(s.name)) B = o;
    }
    o.material = m;
    if (o.morphTargetDictionary) morphs.push(o);
  });
  if (!B) throw new Error('hero: no body mesh');
  const body = B as THREE.SkinnedMesh;
  const bone = (n: string) => root.getObjectByName(n.replace(/ /g, '_'))!;
  root.updateMatrixWorld(true);
  // rest positions (rig space, metres) of the bones, for placing the layers
  const restPos = (n: string) => {
    const i = body.skeleton.bones.indexOf(bone(n) as THREE.Bone);
    return new THREE.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[i].clone().invert());
  };
  const R0 = { pelvis: restPos('Bip01 Pelvis'), knee: restPos('Bip01 L Calf'), ankle: restPos('Bip01 L Foot'), elbow: restPos('Bip01 L Forearm'), wrist: restPos('Bip01 L Hand') };

  // ---- layers ----
  {
    const toRig = uniform(body.bindMatrix.clone()), unit = 1 / body.bindMatrix.getMaxScaleOnAxis();
    const p = toRig.mul(vec4(positionGeometry, 1)).xyz, ax = abs(p.x), y = p.y;
    const lin = (a: number, b: number, x: any) => clamp(x.sub(a).div(b - a), 0, 1);
    const camDist = length(positionWorld.sub(cameraPosition));
    const layer = (o: { d: any; off: any; col: any; rough?: number; weave?: number; sheen?: number; extra?: (alb: any) => any }) => {
      const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
      m.positionNode = positionLocal.add(normalLocal.normalize().mul(o.off).mul(unit));
      m.opacityNode = step(0, o.d); m.alphaTest = 0.5;
      const weave = sin(p.x.add(p.z).mul(1300)).mul(sin(p.y.mul(1300))).mul(o.weave ?? 0).mul(clamp(float(2.5).sub(camDist), 0, 1)).add(1);
      const mottle = sin(p.y.mul(21).add(p.x.mul(9))).mul(sin(p.z.mul(17).sub(p.y.mul(13)).add(p.x.mul(5)))).mul(0.06).add(1);
      let alb: any = o.col.mul(weave).mul(mottle);
      if (o.extra) alb = o.extra(alb);
      const a = select(frontFacing, alb, alb.mul(0.3));
      m.colorNode = a; m.roughness = o.rough ?? 0.6; m.metalness = 0;
      m.emissiveNode = lit(a).add(a.mul(rim).mul(o.sheen ?? 0.35)).add(fill(a));
      const sm = new THREE.SkinnedMesh(body.geometry, m);
      sm.bind(body.skeleton, body.bindMatrix);
      sm.castShadow = true; sm.receiveShadow = true; sm.layers.set(C.layer); sm.frustumCulled = false;
      body.parent!.add(sm);
      return sm;
    };
    // legs only: the hands hang about as low as the hips in the rest pose, but further out
    const kneeY = R0.knee.y, ankY = R0.ankle.y, legs = float(0.32).sub(ax);
    // m: long trouser legs over the bare shins, down over the boot tops
    if (L.legs) {
      const top = kneeY + 0.07, bot = ankY + 0.02;
      const d = min(min(float(top).sub(y), y.sub(bot)), legs);
      layer({ d, off: float(0.015).add(lin(top, bot, y).mul(0.009)), col: v3(L.legs), rough: 0.9, weave: 0.06, sheen: 0.25 });
    }
    // boots: to mid-calf (f) or just over the ankle (m); a turned cuff, darker soles
    {
      const top = variant === 'f' ? ankY + (kneeY - ankY) * 0.45 : ankY + 0.1;
      const d = min(float(top).sub(y), legs);
      const off = float(0.009).add(lin(top - 0.035, top - 0.025, y).mul(0.006));
      layer({ d, off, col: v3(L.boots), rough: 0.45, sheen: 0.4,
        extra: alb => mix(mix(alb, alb.mul(1.4), lin(top - 0.04, top - 0.03, y)), vec3(0.018, 0.015, 0.013), step(y, 0.02)) });
    }
    // belt at the waist with a brass buckle
    {
      const bY = R0.pelvis.y + (variant === 'f' ? 0.08 : 0.06);
      const d = min(min(float(bY + 0.021).sub(y), y.sub(bY - 0.021)), float(0.26).sub(ax));
      layer({ d, off: float(0.013), col: v3(L.belt), rough: 0.5, sheen: 0.4, extra: alb => mix(alb, BRASS, step(ax, 0.024).mul(step(0.0, p.z))) });
      // the buckle: in front of the body's surface at that height
      const P = body.geometry.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
      let zf = -1;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(body.bindMatrix); if (Math.abs(v.y - bY) < 0.015 && Math.abs(v.x) < 0.03) zf = Math.max(zf, v.z); }
      const bm = new THREE.MeshStandardNodeMaterial(); bm.colorNode = BRASS; bm.roughness = 0.35; bm.metalness = 1; bm.emissiveNode = lit(BRASS).mul(0.6);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.01), bm); buckle.layers.set(C.layer); buckle.castShadow = true;
      buckle.position.set(0, bY, zf + 0.019);
      group.add(buckle); bone('Bip01 Pelvis').attach(buckle);
    }
    // f: leather bracers on the forearms, below the rolled sleeves
    if (variant === 'f') {
      const E = R0.elbow, W = R0.wrist, dvec = W.clone().sub(E), len = dvec.length(); dvec.normalize();
      const q = vec3(ax, y, p.z).sub(v3(E.toArray())), t = dot(q, v3(dvec.toArray())).div(len);
      const r = length(q.sub(v3(dvec.toArray()).mul(t.mul(len))));
      const d = min(min(t.sub(0.5), float(0.94).sub(t)), float(0.075).sub(r));
      layer({ d, off: float(0.006), col: v3(L.boots).mul(0.85), rough: 0.5, sheen: 0.4,
        extra: alb => mix(alb, alb.mul(0.45), step(0.8, sin(t.mul(50)).mul(0.5).add(0.5))) });
    }
  }

  // ---- skeleton: follow the clips' rig; proportions; face ----
  const rt = makeRetarget(src, root, { map: RB_MAP, align: RB_ALIGN, hips: [mx('Hips'), 'Bip01 Pelvis'] });
  const footY = () => { root.updateMatrixWorld(true); return bone('Bip01 L Foot').getWorldPosition(new THREE.Vector3()).y; };
  const y0 = footY();
  for (const s of ['L', 'R']) { bone(`Bip01 ${s} Calf`).position.multiplyScalar(L.calf); bone(`Bip01 ${s} Foot`).position.multiplyScalar(L.foot); }
  bone('Bip01 Head').scale.setScalar(L.head);
  if (L.slim) {
    // a narrower jaw and cheeks: the face bones (unanimated) moved toward the middle
    root.updateMatrixWorld(true);
    for (const [n, dx, dy] of [['Masseter', 0.008, 0.002], ['Cheek', 0.004, 0], ['MouthCorner', 0.002, 0]] as [string, number, number][]) for (const s of ['L', 'R']) {
      const b = bone(`Bip01 ${s}${n}`), w = b.getWorldPosition(new THREE.Vector3());
      w.x -= Math.sign(w.x) * dx; w.y += dy;
      b.position.copy(b.parent!.worldToLocal(w));
    }
  }
  rt.remeasure(y0 - footY());
  const setM = (n: string, v: number) => { for (const o of morphs) { const i = o.morphTargetDictionary![n]; if (i !== undefined) o.morphTargetInfluences![i] = v; } };
  // a relaxed face: lids a little lowered (wide-open eyes stare), the mouth closed, a trace of a smile
  setM('AK_44_MouthSmileLeft', L.smile); setM('AK_45_MouthSmileRight', L.smile);
  // the eyes look about now and then, as eyes do (small turns about the head's axes)
  const eyes = ['Bip01 LEye', 'Bip01 REye'].map(n => bone(n));
  root.updateMatrixWorld(true);
  const eyeRest = eyes.map(e => ({ local: e.quaternion.clone(), rig: e.getWorldQuaternion(new THREE.Quaternion()) }));
  const gaze = new THREE.Vector2(), gazeTo = new THREE.Vector2(), qd = new THREE.Quaternion(), qa = new THREE.Quaternion();
  let gazeT = 0, nextGaze = 1.5;
  // the clips carry the head a little low (looking at the ground reads as dull): lift the chin
  const headB = bone('Bip01 Head'), headRig = headB.getWorldQuaternion(new THREE.Quaternion());
  const chinUp = headRig.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.1)).multiply(headRig);
  let blinkT = 0, nextBlink = 2.5;

  // ---- animation ----
  const mixer = new THREE.AnimationMixer(src);
  const clips = new Map(animG.animations.map(c => [c.name, c]));
  const actions = new Map<string, THREE.AnimationAction>();
  const act = (name: string) => {
    let a = actions.get(name);
    if (!a) { const c = clips.get(name); if (!c) throw new Error('hero: no clip ' + name); a = mixer.clipAction(c); actions.set(name, a); }
    return a;
  };
  let current = '';
  const play = (name: string, fade = 0.2, once = false, speed = 1) => {
    const a = act(name); a.timeScale = speed;
    if (name === current) return a;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (current) a.crossFadeFrom(act(current), fade, false);
    current = name;
    return a;
  };
  play('Idle', 0);
  // the clips' rest pose (a T-pose: arms out) is the glide pose for the arms
  const armBones = ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'RightShoulder', 'RightArm', 'RightForeArm'].map(n => src.getObjectByName(mx(n))!);
  const restQ = armBones.map(b => b.quaternion.clone());
  // Jumps. A person hopping on the run does not change their running: it is one stride whose
  // moment with both feet off the ground lasts longer. So a running jump plays the run (or sprint)
  // clip's own flight, from push-off to the next foot contact, slowed to fill the hop, and lands
  // straight back into the stride. Flight phases in clip frames (30 fps), measured from the toes.
  // A standing jump plays the in-place jump clip's flight (toe-off to touch-down), but that clip is
  // a gymnast's tuck with flung arms: held 60% to the stance it left the ground in. A long fall
  // (the falling clip flails) is held halfway to that stance too.
  // In the air the hips stay at standing height: lifting the body is the physics' job.
  const hipsS = src.getObjectByName(mx('Hips'))!;
  const STRIDE_FLIGHT: Record<string, [number, number][]> = { Run: [[3, 6.5], [11.5, 14.5]], Sprint: [[3.5, 6], [11, 14]] };
  const UP_FLIGHT: [number, number] = [24 / 30, 39.5 / 30];
  let airT = 0, jumped = '', hipsY0 = NaN, flightEnd = 0, upK = 0;
  const srcBones: THREE.Object3D[] = []; src.traverse(o => { if (o !== src && o.name.startsWith('mixamorig')) srcBones.push(o); });
  const stance = new Map(srcBones.map(b => [b, b.quaternion.clone()]));

  // The run and sprint clips swing the arms far wider than people do (the sprint flung a hand 44 cm
  // out to the side and 60 cm fore and aft), and it read as the whole body swaying. In the gaits,
  // keep half of each arm bone's swing about its average over the clip's cycle (measured here at
  // load), so the hands stay close to the body; the average follows the gait smoothly.
  const ARM = ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'].map(n => src.getObjectByName(mx(n))!);
  const GAITS = ['Walk', 'Run', 'Sprint'], KEEP_ARM = 0.5;
  const armMean = new Map<string, THREE.Quaternion[]>();
  {
    const m2 = new THREE.AnimationMixer(src);
    for (const g of GAITS) {
      const c = clips.get(g); if (!c) continue;
      const a = m2.clipAction(c); a.play();
      const sum = ARM.map(() => new THREE.Vector4()), N = 48;
      for (let i = 0; i < N; i++) {
        m2.setTime(c.duration * i / N);
        ARM.forEach((bn, j) => { const q = bn.quaternion, v = sum[j], sg = v.x * q.x + v.y * q.y + v.z * q.z + v.w * q.w < 0 ? -1 : 1; v.x += q.x * sg; v.y += q.y * sg; v.z += q.z * sg; v.w += q.w * sg; });
      }
      armMean.set(g, sum.map(v => new THREE.Quaternion(v.x, v.y, v.z, v.w).normalize()));
      a.stop(); m2.uncacheAction(c);
    }
    m2.stopAllAction(); m2.uncacheRoot(src);
  }
  const armNow = ARM.map(() => new THREE.Quaternion()), qArm = new THREE.Quaternion();
  let armW = 0, armSet = false;
  const calmArms = (dt: number) => {
    const g = armMean.get(current);
    armW += ((g ? 1 : 0) - armW) * Math.min(1, dt * 6);
    if (g) { ARM.forEach((_, j) => armSet ? armNow[j].slerp(g[j], Math.min(1, dt * 6)) : armNow[j].copy(g[j])); armSet = true; }
    if (armW < 0.01 || !armSet) return;
    ARM.forEach((bn, j) => { qArm.copy(armNow[j]).slerp(bn.quaternion, KEEP_ARM); bn.quaternion.slerp(qArm, armW); });
  };

  // ---- per frame ----
  const m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  let tilt = 0, glideW = 0, swimLift = 0.05, prevMode: Mode = 'ground';
  return {
    group, mixer, variant,
    update(dt: number, s: HeroState, _time: number) {
      const sp = s.speed;
      // clip speeds (measured from the planted foot): walk 1.47 m/s, run 4.27, sprint 5.43;
      // the cadence follows the speed only so far (a quicker step looks frantic), then the foot slides
      const hop = 2 * P.jumpV / P.gravity;
      if (s.mode === 'air' && prevMode !== 'air') {
        airT = 0; jumped = ''; for (const b of srcBones) stance.get(b)!.copy(b.quaternion);
        if (s.vh > 0.5 && STRIDE_FLIGHT[current]) {
          // the stride's next flight phase, slowed to last the hop
          const a = act(current), f = a.time * 30, n = a.getClip().duration * 30;
          const [w0, w1] = STRIDE_FLIGHT[current].map(([w0, w1]) => (w0 >= f - 0.5 ? [w0, w1] : [w0 + n, w1 + n])).sort((x, y) => x[0] - y[0])[0];
          a.time = (w0 % n) / 30; flightEnd = a.time + (w1 - w0) / 30; a.timeScale = (w1 - w0) / 30 / hop;
          jumped = current;
        } else if (s.vh > 0.5) jumped = 'JumpUp';
      }
      airT = s.mode === 'air' ? airT + dt : 0;
      const was = current;
      if (s.mode === 'ground') {
        if (s.stagger > 0) play('Land', 0.1, true, 0.7);
        else if (s.landed < 0.3 && prevMode !== 'ground' && prevMode !== 'climb') {
          // (the clip begins in the air: start where the feet touch)
          if (was === 'JumpUp' || was === jumped) play(sp < 0.3 ? 'Idle' : sp < 2 ? 'Walk' : sp < 5.2 ? 'Run' : 'Sprint', 0.15);   // a hop lands in stride
          else { const a = play('Land', 0.08, true, sp > 2 ? 1.6 : 1.2); if (was !== 'Land') a.time = 0.3; }
        }
        else if (sp < 0.3) play('Idle', 0.3);
        else if (sp < 2) play('Walk', 0.25, false, Math.min(1.35, Math.max(0.7, sp / 1.47)));
        else if (sp < 5.2) play('Run', 0.25, false, Math.min(1.2, Math.max(0.8, sp / 4.27)));
        else play('Sprint', 0.2, false, Math.min(1.2, Math.max(0.9, sp / 5.43)));
      } else if (s.mode === 'air') {
        if (jumped === 'JumpUp' && airT < 0.9) {
          const [t0, t1] = UP_FLIGHT, a = play('JumpUp', 0.08, true, (t1 - t0) / hop);
          if (was !== 'JumpUp') a.time = t0;
        } else if (jumped && airT < 0.9) {
          const a = act(jumped);
          if (a.time >= flightEnd) a.timeScale = 0;   // a longer fall: hold the stride
        }
        else if (airT > 0.3) play('Fall', 0.3);
      }
      // gliding: the flying clip lies level (a swimmer's body in the air), arms spread for the glider
      else if (s.mode === 'glide') play('Fly', 0.35);
      // flight (ordinary and survey): standing upright in the air, as in creative-mode games
      else if (s.mode === 'fly') play('Idle', 0.4);
      else if (s.mode === 'swim') play(sp > 0.5 ? 'Swim' : 'SwimIdle', 0.3, false, sp > 0.5 ? Math.max(0.8, sp / 2.0) : 1);
      else if (s.mode === 'climb') { const a = play('Climb', 0.2); a.paused = true; a.time = (Math.abs(s.climbPhase) * 0.5 % 1) * a.getClip().duration; }
      prevMode = s.mode;
      mixer.update(dt);
      calmArms(dt);
      upK += ((current === 'JumpUp' ? 0.6 : current === 'Fall' && s.mode === 'air' ? 0.5 : 0) - upK) * Math.min(1, dt * 12);
      if (upK > 0.01) for (const b of srcBones) b.quaternion.slerp(stance.get(b)!, upK);
      // a landing from a hop crouches half as deep as the clip's
      if (isNaN(hipsY0) && current === 'Idle') hipsY0 = hipsS.position.y;
      // in the air the hips sit at standing height (the clips' own are crouched)
      if ((s.mode === 'air' || current === 'JumpUp') && !isNaN(hipsY0)) hipsS.position.y = hipsY0;
      if (current === 'Land' && !isNaN(hipsY0)) hipsS.position.y = hipsY0 + (hipsS.position.y - hipsY0) * (s.stagger > 0 ? 0.8 : 0.5);
      glideW += ((s.mode === 'glide' ? 1 : 0) - glideW) * Math.min(1, dt * 6);
      if (glideW > 0.01) armBones.forEach((b, i) => b.quaternion.slerp(restQ[i], glideW));
      rt.apply();
      headB.quaternion.multiply(chinUp);
      // a blink every few seconds
      blinkT += dt;
      if (blinkT > nextBlink) { blinkT = 0; nextBlink = 2.5 + Math.random() * 3.5; }
      const bl = Math.max(0.08, blinkT < 0.16 ? Math.sin(blinkT / 0.16 * Math.PI) : 0);
      setM('AK_09_EyeBlinkLeft', bl); setM('AK_10_EyeBlinkRight', bl);
      gazeT += dt;
      if (gazeT > nextGaze) { gazeT = 0; nextGaze = 0.8 + Math.random() * 2.5; gazeTo.set((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.1); if (Math.random() < 0.4) gazeTo.set(0, 0); }
      gaze.lerp(gazeTo, Math.min(1, dt * 18));   // eyes jump, they do not drift
      eyes.forEach((e, i) => {
        qa.setFromEuler(new THREE.Euler(-gaze.y, gaze.x, 0, 'YXZ'));   // about the rest rig's axes
        qd.copy(eyeRest[i].rig).invert().multiply(qa).multiply(eyeRest[i].rig);
        e.quaternion.copy(eyeRest[i].local).multiply(qd);
      });
      // (the flying clip is level already: gliding raises the head a little)
      // flight leans a little into fast travel, otherwise stands straight
      const wantTilt = s.mode === 'glide' ? -0.3 : s.mode === 'fly' ? 0.14 * Math.min(1, sp / 40) : 0;
      tilt += (wantTilt - tilt) * Math.min(1, dt * 4);
      // place on the ring: up toward the axis, forward along the heading
      const th = s.s / C.R, fw = [Math.cos(th) * Math.cos(s.yaw), Math.sin(th) * Math.cos(s.yaw), Math.sin(s.yaw)];
      Y.set(-Math.sin(th), Math.cos(th), 0); Z.set(fw[0], fw[1], fw[2]); X.crossVectors(Y, Z).normalize();
      const cy = Math.cos(tilt), sy = Math.sin(tilt);
      const Y2 = Y.clone().multiplyScalar(cy).addScaledVector(Z, sy), Z2 = Z.clone().multiplyScalar(cy).addScaledVector(Y, -sy);
      // the body floats 1.25 m under the surface: swimming (lying level) rides with the back at the
      // surface, treading water (upright) with the chin at it
      swimLift += ((current === 'Swim' ? 0.5 : 0.05) - swimLift) * Math.min(1, dt * 4);
      const lift = s.mode === 'swim' ? swimLift : 0;
      const pp = C.stripToWorld(s.s, s.h + lift, s.z);
      m4.makeBasis(X, Y2, Z2).setPosition(pp[0], pp[1], pp[2]);
      group.matrix.copy(m4); group.matrixWorldNeedsUpdate = true;
      uUp.value.copy(Y);
      const Ls = C.sunDir(); uSun.value.set(Ls[0], Ls[1], Ls[2]);
      uDay.value = C.sunLit([pp[0] + Y.x * 1.5, pp[1] + Y.y * 1.5, pp[2]]);
    },
  };
}
