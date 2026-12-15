// Two field travellers: Rocketbox bodies, a fitted canvas vest and field kit, and shared Mixamo clips.
// See ASSETS.md for provenance and tools/travellers.mjs for matched pose comparisons.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { texture, uv, vec2, vec3, vec4, float, mix, abs, select, positionGeometry, positionLocal, positionWorld, cameraPosition, normalLocal, normalMap, normalView, uniform, sin, min, step, clamp, dot, normalWorld, frontFacing, length, positionView, reflect, normalize, distance, vertexColor } from 'three/tsl';
import { ambient, lampLight } from './light.ts';
import rbF01Url from '../assets/character/rb_f01.glb?inline';
import rbM01Url from '../assets/character/rb_m01.glb?inline';
import animsUrl from '../assets/character/mx_anims.glb?inline';
import { groundLegs } from './footing.ts';
import { makeRetarget } from './retarget.ts';
import { clothPattern, makePouch, neckerchief, type Cut } from './fieldKit.ts';
import { alignedPhase, bodyDynamics, cycle, groundGait, settle, tailorGaits } from './heroMotion.ts';
import { P, type Mode as TravelMode } from '../game/player.ts';
// Archived clip previews also contain a powered-flight pose.
type Mode = TravelMode | 'fly';

export interface HeroState { s: number; z: number; h: number; yaw: number; mode: Mode; speed: number; vh: number; landed: number; stagger: number; climbPhase: number; submerged?: number; climbSlope?: number; groundS?: number; groundZ?: number; free?: boolean }
export type Variant = 'f' | 'm';
export interface HeroCtx { groundAt: (s: number, z: number) => number; uSunE: any; layer: number; sunLit: (P: number[]) => number; sunDir: () => number[]; stripToWorld: (s: number, h: number, z: number) => number[]; R: number }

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

// Animation tracks are immutable after preparation; each actor needs its own bones and mixer.
let animationLibrary: ReturnType<typeof prepareAnimation> | undefined;
async function prepareAnimation() { const g = await load(animsUrl); return { rig: g.scene, clips: tailorGaits(g.scene, g.animations) }; }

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
  const [heroG, animG] = await Promise.all([load(L.url), animationLibrary ??= prepareAnimation()]);
  const root = heroG.scene, src = animG.rig.clone(true);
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
    // positionGeometry is in bind metres; post-skin positionLocal is in the mesh parent's
    // centimetres. Using bindMatrix for both left shells 100x too thin and flickering.
    const toRig = uniform(body.bindMatrix.clone()), unit = 1 / body.matrixWorld.getMaxScaleOnAxis();
    const p = toRig.mul(vec4(positionGeometry, 1)).xyz, ax = abs(p.x), y = p.y;
    const lin = (a: number, b: number, x: any) => clamp(x.sub(a).div(b - a), 0, 1);
    const camDist = length(positionWorld.sub(cameraPosition));
    const layer = (o: { cuts: Cut[]; d: any; off: any; col: any; rough?: number; weave?: number; sheen?: number; extra?: (alb: any) => any }) => {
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
      const sm = new THREE.SkinnedMesh(clothPattern(body, o.cuts), m);
      sm.bind(body.skeleton, body.bindMatrix);
      sm.castShadow = true; sm.receiveShadow = true; sm.layers.set(C.layer); sm.frustumCulled = false;
      body.parent!.add(sm);
      return sm;
    };
    // A shaped, sleeveless survey vest over the original shirts. The neckline dips at the
    // front; scooped armholes follow the arm joint rather than cutting a square tube.
    const hem = R0.pelvis.y + 0.014, shoulder = restPos('Bip01 L UpperArm'), neck = restPos('Bip01 Neck');
    const front = step(neck.z + 0.014, p.z), side = lin(shoulder.x * 0.72, shoulder.x + 0.02, ax);
    const top = float(neck.y + 0.009).sub(float(1).sub(lin(0.035, 0.116, ax)).mul(front.mul(0.084).add(0.018)));
    const width = float(shoulder.x + 0.030).sub(lin(shoulder.y - 0.13, shoulder.y - 0.01, y).mul(0.032));
    const lower = float(hem).add(side.mul(0.025));
    const edge = min(min(top.sub(y), y.sub(lower)), width.sub(ax));
    const shell = v3(variant === 'f' ? [0.095, 0.15, 0.135] : [0.092, 0.119, 0.148]);
    layer({
      cuts: [[-shoulder.x - 0.035, shoulder.x + 0.035, hem, neck.y + 0.012]], d: edge,
      off: float(0.009).add(lin(hem + 0.12, hem, y).mul(0.007)), col: shell, rough: 0.88, sheen: 0.12, weave: 0.045,
      extra: alb => {
        const yokeY = float(shoulder.y - 0.055).add(ax.mul(0.23));
        const yoke = variant === 'f' ? vec3(0.275, 0.24, 0.166) : vec3(0.194, 0.21, 0.205);
        let c = mix(alb, yoke, lin(-0.003, 0.003, y.sub(yokeY)));
        const pockets = min(min(float(0.14).sub(ax), ax.sub(0.040)), min(y.sub(hem + 0.044), float(hem + 0.155).sub(ax.mul(0.18)).sub(y)));
        c = mix(c, c.mul(0.75), lin(-0.002, 0.002, pockets).mul(front));
        c = mix(c, c.mul(0.51), lin(0.012, 0.006, ax).mul(front));
        c = mix(c, c.mul(0.65), lin(0.009, 0.002, edge));
        // The diagonal carrying strap wraps from the right shoulder to the pouch on the left hip.
        const strap = abs(p.x.sub(float(0.129).sub(lin(hem, shoulder.y, y).mul(0.26))));
        const webbing = mix(vec3(0.121, 0.077, 0.043), vec3(0.21, 0.151, 0.091), lin(0.014, 0.019, strap));
        c = mix(c, webbing, lin(0.022, 0.019, strap));
        const keeper = lin(0.023, 0.019, strap).mul(lin(0.009, 0.005, abs(y.sub(shoulder.y - 0.11)))).mul(front);
        return mix(c, vec3(0.32, 0.25, 0.145), keeper);
      }
    });
    const kitMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.82 });
    kitMat.emissiveNode = lit(vertexColor().rgb).mul(0.85);
    const scarf = new THREE.Mesh(neckerchief(variant === 'm'), kitMat); scarf.name = 'Folded neckerchief';
    scarf.position.set(0, neck.y + 0.013, neck.z + 0.016); scarf.castShadow = scarf.receiveShadow = true; scarf.layers.set(C.layer);
    group.add(scarf); bone('Bip01 Spine2').attach(scarf);
    const pouch = new THREE.Mesh(makePouch(), kitMat); pouch.name = 'Field pouch'; pouch.castShadow = pouch.receiveShadow = true; pouch.layers.set(C.layer);
    pouch.position.set(0.112, hem - 0.035, variant === 'f' ? -0.136 : -0.116); pouch.rotation.y = -0.40;
    group.add(pouch); bone('Bip01 Pelvis').attach(pouch);
    // legs only: the hands hang about as low as the hips in the rest pose, but further out
    const kneeY = R0.knee.y, ankY = R0.ankle.y, legs = float(0.32).sub(ax);
    // m: long trouser legs over the bare shins, down over the boot tops
    if (L.legs) {
      const top = kneeY + 0.07, bot = ankY + 0.02;
      const d = min(min(float(top).sub(y), y.sub(bot)), legs);
      layer({ cuts: [[-0.32, 0.32, bot, top]], d, off: float(0.015).add(lin(top, bot, y).mul(0.009)), col: v3(L.legs), rough: 0.9, weave: 0.06, sheen: 0.25 });
    }
    // boots: to mid-calf (f) or just over the ankle (m); a turned cuff, darker soles
    {
      const top = variant === 'f' ? ankY + (kneeY - ankY) * 0.45 : ankY + 0.1;
      const d = min(float(top).sub(y), legs);
      const off = float(0.009).add(lin(top - 0.035, top - 0.025, y).mul(0.006));
      layer({
        cuts: [[-0.32, 0.32, -1, top]], d, off, col: v3(L.boots), rough: 0.45, sheen: 0.4,
        extra: alb => mix(mix(alb, alb.mul(1.4), lin(top - 0.04, top - 0.03, y)), vec3(0.018, 0.015, 0.013), step(y, 0.02)) });
    }
    // belt at the waist with a brass buckle
    {
      const bY = R0.pelvis.y + (variant === 'f' ? 0.08 : 0.06);
      const d = min(min(float(bY + 0.021).sub(y), y.sub(bY - 0.021)), float(0.26).sub(ax));
      layer({ cuts: [[-0.26, 0.26, bY - 0.021, bY + 0.021]], d, off: float(0.013), col: v3(L.belt), rough: 0.5, sheen: 0.4, extra: alb => mix(alb, BRASS, step(ax, 0.024).mul(step(0.0, p.z))) });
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
      layer({
        cuts: [[-1, -(E.x - 0.075), W.y - 0.09, E.y + 0.09], [E.x - 0.075, 1, W.y - 0.09, E.y + 0.09]], d, off: float(0.006), col: v3(L.boots).mul(0.85), rough: 0.5, sheen: 0.4,
        extra: alb => mix(alb, alb.mul(0.45), step(0.8, sin(t.mul(50)).mul(0.5).add(0.5))) });
    }
  }

  // ---- skeleton: follow the clips' rig; proportions; face ----
  const fitGround = groundLegs(group, body, bone);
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
  const dynamics = bodyDynamics(bone);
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
  const clips = new Map(animG.clips.map(c => [c.name, c]));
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
    const prev = current ? act(current) : null;
    const phase = prev ? alignedPhase(current, name, prev.time / prev.getClip().duration) : 0;
    a.reset(); a.time = phase * a.getClip().duration; a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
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
  const STRIDE_FLIGHT: Record<string, [number, number][]> = { Run: [[3, 6.5], [11.5, 14.5]], Sprint: [[3.5, 6], [11, 14]] };
  const UP_FLIGHT: [number, number] = [24 / 30, 39.5 / 30];
  let airT = 0, jumped = '', flightRate = 0, upK = 0;
  const srcBones: THREE.Object3D[] = []; src.traverse(o => { if (o !== src && o.name.startsWith('mixamorig')) srcBones.push(o); });
  const stance = new Map(srcBones.map(b => [b, b.quaternion.clone()]));

  // ---- per frame ----
  const eyeProbe = new THREE.Vector3(), contact = new THREE.Vector3();
  const contacts = ['L', 'R'].flatMap(side => ['Toe0', 'Calf', 'Finger2'].map(part => bone(`Bip01 ${side} ${part}`)));
  let standOff = 0;

  const yTilt = new THREE.Vector3(), zTilt = new THREE.Vector3(), eyeEuler = new THREE.Euler();
  const m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  let tilt = 0, glideW = 0, swimLift = 0, swimFast = false, recover = 0, prevMode: Mode = 'ground';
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
          // Continue from the current supporting leg. A seek here used to swap feet on take-off.
          const untilContact = cycle((w1 - f) / n) * n;
          flightRate = Math.max((w1 - w0) * 0.5, untilContact) / 30 / hop;
          a.timeScale = flightRate;
          jumped = current;
        } else if (s.vh > 0.5) jumped = 'JumpUp';
      }
      airT = s.mode === 'air' ? airT + dt : 0;
      const was = current;
      if (s.mode === 'ground') {
        if (prevMode !== 'ground') recover = (prevMode === 'air' && (!jumped || was === 'Fall') || prevMode === 'fly' || prevMode === 'glide') ? 0.19 : 0;
        else recover = Math.max(0, recover - dt);
        if (s.stagger > 0) { const a = play('Land', 0.09, true, 0.85); if (was !== 'Land') a.time = 0.30; }
        else if (recover > 0) {
          const a = play('Land', 0.09, true, sp > 2 ? 1.5 : 1.15); if (was !== 'Land') a.time = 0.3;
        }
        else {
          const gait = groundGait(current, sp);
          if (gait === 'Idle') play('Idle', 0.3);
          else if (gait === 'Walk') play('Walk', 0.25, false, Math.min(1.35, Math.max(0.7, sp / 1.47)));
          else if (gait === 'Run') play('Run', 0.25, false, Math.min(1.2, Math.max(0.8, sp / 4.27)));
          else play('Sprint', 0.2, false, Math.min(1.2, Math.max(0.9, sp / 5.43)));
        }
      } else if (s.mode === 'air') {
        if (jumped === 'JumpUp' && airT < 0.9) {
          const [t0, t1] = UP_FLIGHT, a = play('JumpUp', 0.08, true, (t1 - t0) / hop);
          if (was !== 'JumpUp') a.time = t0;
        } else if (jumped && airT < 0.9) {
          const a = act(jumped);
          a.timeScale = airT < hop ? flightRate : 0;   // a longer fall: hold the stride
        }
        else if (airT > 0.3) play('Fall', 0.3);
      }
      // gliding: the flying clip lies level (a swimmer's body in the air), arms spread for the glider
      else if (s.mode === 'glide') play('Fly', 0.35);
      // flight (ordinary and survey): standing upright in the air, as in creative-mode games
      else if (s.mode === 'fly') play('Idle', 0.4);
      else if (s.mode === 'swim') {
        const strokeSpeed = Math.hypot(sp, (s.submerged ?? 0) > .10 ? s.vh : 0);
        swimFast = strokeSpeed > (swimFast ? 0.4 : 0.8); play(swimFast ? 'Swim' : 'SwimIdle', 0.48, false, swimFast ? Math.min(1.55, 0.82 + 0.16 * strokeSpeed) : 0.90);
      }
      else if (s.mode === 'climb') { const a = play('Climb', 0.2); a.paused = true; a.time = cycle(s.climbPhase * 0.5) * a.getClip().duration; }
      prevMode = s.mode;
      mixer.update(dt);

      upK += ((current === 'JumpUp' ? 0.6 : current === 'Fall' && s.mode === 'air' ? 0.5 : 0) - upK) * Math.min(1, dt * 12);
      if (upK > 0.01) for (const b of srcBones) b.quaternion.slerp(stance.get(b)!, upK);
      glideW += ((s.mode === 'glide' ? 1 : 0) - glideW) * Math.min(1, dt * 6);
      if (glideW > 0.01) armBones.forEach((b, i) => b.quaternion.slerp(restQ[i], glideW * (i % 3 === 2 ? 0.30 : 0.68)));
      rt.apply(s.mode === 'air' ? 1 : 0);
      const airPose = dynamics(dt, s);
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
        qa.setFromEuler(eyeEuler.set(-gaze.y, gaze.x, 0, 'YXZ'));   // about the rest rig's axes
        qd.copy(eyeRest[i].rig).invert().multiply(qa).multiply(eyeRest[i].rig);
        e.quaternion.copy(eyeRest[i].local).multiply(qd);
      });
      // (the flying clip is level already: gliding raises the head a little)
      // flight leans a little into fast travel, otherwise stands straight
      const wantTilt = s.mode === 'glide' ? -0.13 : s.mode === 'climb' ? Math.min(0.42, Math.atan2(1, s.climbSlope || 3) * 0.7) : s.mode === 'swim' ? THREE.MathUtils.clamp(-s.vh / (sp + 1.1), -.72, .72) * Math.min(1,(s.submerged ?? 0)*2) : airPose.pitch;
      tilt += (wantTilt - tilt) * Math.min(1, dt * 4);
      // place on the ring: up toward the axis, forward along the heading
      const th = s.s / C.R, fw = [Math.cos(th) * Math.cos(s.yaw), Math.sin(th) * Math.cos(s.yaw), Math.sin(s.yaw)];
      Y.set(-Math.sin(th), Math.cos(th), 0); Z.set(fw[0], fw[1], fw[2]); X.crossVectors(Y, Z).normalize();
      const cy = Math.cos(tilt), sy = Math.sin(tilt);
      const Y2 = yTilt.copy(Y).multiplyScalar(cy).addScaledVector(Z, sy), Z2 = zTilt.copy(Z).multiplyScalar(cy).addScaledVector(Y, -sy);
      // the body floats 1.25 m under the surface: swimming (lying level) rides with the back at the
      // surface, treading water (upright) with the chin at it
      let waterLift = 0;
      if (s.mode === 'swim') {
        // Eyes, not the root pivot, define the waterline on the differently sized bodies.
        const eyeY = group.worldToLocal(eyes[0].getWorldPosition(eyeProbe)).y;
        const breath = Math.sin(2 * Math.PI * act(current).time / act(current).getClip().duration);
        waterLift = THREE.MathUtils.clamp(P.swimDepth + (swimFast ? 0.09 + 0.035 * breath : 0.14) - eyeY, -0.36, 0.74);
      }
      swimLift += (waterLift - swimLift) * settle(9, dt);
      const lift = swimLift + airPose.float;
      const pp = C.stripToWorld(s.s, s.h + lift, s.z);
      // The controller travels on the surface. Keep the animated contacts on its outer
      // face too: especially the leading knee and toe on steep, irregular heightfields.
      let gap = 0;
      if (s.mode === 'climb') {
        const c = Math.cos(s.yaw), n = Math.sin(s.yaw), slope = Math.max(1, s.climbSlope || 3);
        let penetration = -Infinity;
        for (const b of contacts) {
          group.worldToLocal(b.getWorldPosition(contact));
          const f = contact.y * sy + contact.z * cy, h = contact.y * cy - contact.z * sy;
          const ground = C.groundAt(s.s + f * c + contact.x * n, s.z + f * n - contact.x * c);
          penetration = Math.max(penetration, (ground - s.h - h) / slope);
        }
        gap = THREE.MathUtils.clamp(penetration + 0.07, -0.2, 0.72);
      }
      standOff += (gap - standOff) * settle(gap > standOff ? 16 : 7, dt);
      m4.makeBasis(X, Y2, Z2).setPosition(pp[0]-Z.x*standOff, pp[1]-Z.y*standOff, pp[2]-Z.z*standOff);
      group.matrix.copy(m4); group.matrixWorldNeedsUpdate = true;
      fitGround(dt, s.mode, s.groundS ?? 0, s.groundZ ?? 0, s.yaw, sp);
      uUp.value.copy(Y);
      const Ls = C.sunDir(); uSun.value.set(Ls[0], Ls[1], Ls[2]);
      uDay.value = C.sunLit([pp[0] + Y.x * 1.5, pp[1] + Y.y * 1.5, pp[2]]);
    },
  };
}
