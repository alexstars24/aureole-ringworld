// The player character: the outsider of docs/WORLD.md, fallen into the Band with no memory, dressed
// light for a warm world. Two bodies (Quaternius base characters, CC0; see ASSETS.md):
// 'f' wears a short-sleeved linen top, shorts and calf boots; 'm' a short-sleeved shirt open at the
// collar and long trousers. The models stand in a T-pose facing +Z, feet at the origin, metres.
// Each garment is the body mesh itself drawn again a few millimetres further out along its normals,
// cut to shape in the shader by signed distances in bind space: it bends exactly like the body,
// costs no extra geometry, and its hems are cut crisply wherever they are placed.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { texture, uv, vec3, float, mix, abs, select, positionGeometry, positionLocal, positionWorld, cameraPosition, normalLocal, normalMap, normalView, uniform, sin, min, step, clamp, dot, normalWorld, frontFacing, length } from 'three/tsl';
import { ambient } from './light.ts';
import heroFUrl from '../assets/character/hero_f.glb?inline';
import heroMUrl from '../assets/character/hero_m.glb?inline';
import animsUrl from '../assets/character/anims.glb?inline';
import type { Mode } from '../game/player.ts';

export interface HeroState { s: number; z: number; h: number; yaw: number; mode: Mode; speed: number; vh: number; landed: number; stagger: number; climbPhase: number }
export type Variant = 'f' | 'm';

// linear colours. skinMean is the mean of each body's texture, so the shader keeps its detail and
// sets the tone itself (the pack's skin is a saturated orange)
const LOOK = {
  f: { skin: [0.80, 0.58, 0.47], skinMean: [0.388, 0.179, 0.081], hair: [0.42, 0.25, 0.15],
    top: [0.42, 0.38, 0.30], trim: [0.035, 0.10, 0.11], legs: [0.035, 0.07, 0.08], boots: [0.15, 0.075, 0.036], belt: [0.06, 0.034, 0.018] },
  m: { skin: [0.70, 0.50, 0.39], skinMean: [0.361, 0.165, 0.076], hair: [0.10, 0.075, 0.06],
    top: [0.055, 0.095, 0.11], trim: [0.50, 0.44, 0.33], legs: [0.25, 0.19, 0.115], boots: [0.07, 0.042, 0.024], belt: [0.08, 0.045, 0.022] },
};
const BRASS = vec3(0.55, 0.38, 0.14);
const v3 = (c: number[]) => vec3(c[0], c[1], c[2]);

async function load(url: string) {
  const buf = await (await fetch(url)).arrayBuffer();
  return new GLTFLoader().parseAsync(buf, '');
}

/** Bone positions in the body's bind space, the top of the head, and torso sections. */
function measure(B: THREE.SkinnedMesh) {
  const bonePos = (n: string) => {
    const i = B.skeleton.bones.findIndex(b => b.name === n);
    const m = B.skeleton.boneInverses[i].clone().invert().premultiply(B.bindMatrixInverse);
    return new THREE.Vector3().setFromMatrixPosition(m);
  };
  const P = B.geometry.attributes.position as THREE.BufferAttribute;
  let top = 0;
  for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i));
  // the torso's front surface (no arms) at a height
  const front = (y: number) => {
    let z = -1;
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < 0.012 && Math.abs(P.getX(i)) < 0.03) z = Math.max(z, P.getZ(i));
    return z;
  };
  const b = (n: string) => bonePos(n);
  return { top, front, pelvis: b('pelvis'), spine1: b('spine_01'), neck: b('neck_01'), head: b('Head'), shoulder: b('upperarm_l'), elbow: b('lowerarm_l'), wrist: b('hand_l'), hip: b('thigh_l'), knee: b('calf_l'), ankle: b('foot_l') };
}

export async function createHero(scene: THREE.Scene, C: { uSunE: any; layer: number; sunLit: (P: number[]) => number; sunDir: () => number[]; stripToWorld: (s: number, h: number, z: number) => number[]; R: number }, variant: Variant = 'f') {
  const L = LOOK[variant];
  const [heroG, animG] = await Promise.all([load(variant === 'm' ? heroMUrl : heroFUrl), load(animsUrl)]);
  const root = heroG.scene;
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  group.add(root); scene.add(group);
  const uDay = uniform(1), uUp = uniform(new THREE.Vector3(0, 1, 0));
  const bone = (n: string) => root.getObjectByName(n) as THREE.Bone;
  root.updateMatrixWorld(true);
  let body: THREE.SkinnedMesh | null = null;
  root.traverse((o: any) => { if (!body && o.isSkinnedMesh && o.geometry.attributes.position.count > 5000) body = o; });
  if (!body) throw new Error('hero: no body mesh');
  const B = body as THREE.SkinnedMesh;
  const hairMesh = (root.getObjectByName('Hair') as THREE.Mesh) || null;
  const M = measure(B);

  const lit = (alb: any, up = dot(normalWorld, uUp).mul(0.5).add(0.5)) => alb.mul(ambient(uDay, up, C.uSunE));
  // soft edge light on cloth and skin: fabric and skin scatter light at grazing angles
  const rim = float(1).sub(abs(normalView.z)).pow(3.0);

  // ---- the body: skin everywhere (the clothes are drawn over it) ----
  root.traverse((o: any) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.layers.set(C.layer); o.frustumCulled = false;
    const src = o.material as THREE.MeshStandardMaterial;
    const m = new THREE.MeshStandardNodeMaterial();
    m.roughness = 0.8; m.metalness = 0;
    if (o === B) {
      const tex = texture(src.map!, uv()).rgb.pow(vec3(2.2));
      // keep the texture's light and shade but only part of its colour shifts
      const lum = dot(tex, vec3(0.3, 0.59, 0.11)).div(dot(v3(L.skinMean), vec3(0.3, 0.59, 0.11)));
      const alb = mix(vec3(lum), tex.div(v3(L.skinMean)), 0.35).mul(v3(L.skin)).min(vec3(1));
      m.colorNode = alb;
      if (src.normalMap) m.normalNode = normalMap(texture(src.normalMap, uv()));
      m.roughness = 0.55;
      m.emissiveNode = lit(alb).add(alb.mul(vec3(1.0, 0.55, 0.4)).mul(rim).mul(0.12));
    } else {
      // eyes, brows, hair: their own textures
      const tex = src.map ? texture(src.map, uv()).rgb.pow(vec3(2.2)) : vec3(src.color.r, src.color.g, src.color.b);
      const isHair = o.name === 'Hair';
      const alb = isHair ? tex.mul(v3(L.hair).mul(1.6)) : tex;
      m.colorNode = alb; m.emissiveNode = lit(alb).mul(0.5);
      if (isHair) { m.roughness = 0.6; m.emissiveNode = lit(alb).mul(0.6).add(alb.mul(rim).mul(0.25)); }
      if (src.alphaTest) { m.alphaTest = src.alphaTest; m.transparent = false; }
      if (src.map && src.transparent) { m.opacityNode = texture(src.map, uv()).a; m.alphaTest = 0.5; }
      m.side = src.side;
    }
    o.material = m;
  });
  if (hairMesh) bone('Head').attach(hairMesh);

  // ---- the clothes ----
  const p = positionGeometry, ax = abs(p.x), y = p.y;
  const lin = (a: number, b: number, x: any) => clamp(x.sub(a).div(b - a), 0, 1);
  const camDist = length(positionWorld.sub(cameraPosition));
  /** A layer of the body drawn `off` metres out, kept where the signed distance `d` is positive.
   *  A band of `trimW` metres along every cut takes the trim colour; inside it is shaded darker. */
  const garment = (o: { d: any; off: any; col: any; trim?: any; trimW?: number; rough?: number; weave?: number; sheen?: number; extra?: (alb: any) => any }) => {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
    m.positionNode = positionLocal.add(normalLocal.normalize().mul(o.off));
    m.opacityNode = step(0, o.d); m.alphaTest = 0.5;
    // a fine weave that fades out before it can alias, and slow variation like worn, washed cloth
    const weave = sin(p.x.add(p.z).mul(1300)).mul(sin(p.y.mul(1300))).mul(o.weave ?? 0.05).mul(clamp(float(2.5).sub(camDist), 0, 1)).add(1);
    const mottle = sin(p.y.mul(21).add(p.x.mul(9))).mul(sin(p.z.mul(17).sub(p.y.mul(13)).add(p.x.mul(5)))).mul(0.07).add(1);
    let alb: any = o.col.mul(weave).mul(mottle);
    if (o.extra) alb = o.extra(alb);
    if (o.trim) alb = mix(alb, o.trim.mul(weave), step(o.d, o.trimW ?? 0.012));
    const a = select(frontFacing, alb, alb.mul(0.3));
    m.colorNode = a; m.roughness = o.rough ?? 0.92; m.metalness = 0;
    m.emissiveNode = lit(a).add(a.mul(rim).mul(o.sheen ?? 0.3).mul(uDay.mul(0.6).add(0.4)));
    const sm = new THREE.SkinnedMesh(B.geometry, m);
    sm.bind(B.skeleton, B.bindMatrix);
    sm.castShadow = true; sm.receiveShadow = true; sm.layers.set(C.layer); sm.frustumCulled = false;
    B.parent!.add(sm);
    return sm;
  };
  const clothes: Record<string, THREE.SkinnedMesh> = {};
  const shX = M.shoulder.x, elX = M.elbow.x, wrX = M.wrist.x, neckY = M.neck.y, hipY = M.hip.y, kneeY = M.knee.y, ankY = M.ankle.y;
  // how far toward the front of the body a point is (0 at the side, 1 at the front)
  const frontness = lin(-0.01, 0.06, p.z);
  const f = variant === 'f';

  // top: short sleeves; the collar a shallow scoop (f) or open down the chest (m)
  {
    const sleeveX = shX + (elX - shX) * (f ? 0.42 : 0.55);
    const hemY = f ? M.spine1.y - 0.06 : hipY - 0.05;
    const dip = f ? 0.05 : 0.06, dipW = f ? 0.085 : 0.06;
    const collarY = float(neckY - 0.035).add(lin(0.075, 0.12, ax).mul(0.3)).sub(frontness.mul(dip).mul(float(1).sub(ax.div(dipW)).max(0).pow(0.7)));
    const d = min(min(float(sleeveX).sub(ax), collarY.sub(y)), y.sub(hemY));
    // loose in the sleeves and, for the shirt, over the waist; bridging the hollow between the breasts
    // loose in the sleeves; below the chest the cloth falls instead of following the body in to
    // the waist; it bridges the hollow between the breasts
    const chestY = neckY - 0.2;
    const off = float(0.01)
      .add(lin(shX, sleeveX, ax).mul(0.012))
      .add(lin(chestY + 0.02, chestY - 0.08, y).mul(f ? lin(hemY + 0.02, hemY + 0.1, y).mul(0.018) : float(0.022)))   // f: tucked into the shorts
      .add(f ? lin(chestY - 0.08, chestY, y).mul(lin(chestY + 0.09, chestY, y)).mul(lin(0.06, 0.0, ax)).mul(frontness).mul(0.016) : float(0));
    clothes.top = garment({ d, off, col: v3(L.top), trim: v3(L.trim), trimW: f ? 0.014 : 0.012 });
  }
  // legs: shorts to mid-thigh (f) or trousers to the ankle (m), high at the waist
  {
    const waistY = f ? M.spine1.y - 0.02 : M.spine1.y - 0.06;
    const hemY = f ? hipY - (hipY - kneeY) * 0.38 : ankY + 0.035;
    const d = min(float(waistY).sub(y), y.sub(hemY)).min(float(0.4).sub(ax));
    const off = f ? float(0.012).add(lin(waistY - 0.14, hemY, y).mul(0.016)) : float(0.013).add(lin(kneeY + 0.1, hemY, y).mul(0.016));
    // pressed creases down the trousers, a turned-up cuff on the shorts
    clothes.legs = garment({ d, off, col: v3(L.legs), trim: f ? v3(L.legs).mul(1.5) : undefined, trimW: 0.022, weave: 0.07, sheen: 0.22 });
  }
  // belt over the waist, with a brass buckle
  {
    const bY = f ? M.spine1.y - 0.04 : M.spine1.y - 0.075;
    const d = min(float(bY + 0.022).sub(y), y.sub(bY - 0.022)).min(float(0.4).sub(ax));
    clothes.belt = garment({ d, off: float(f ? 0.026 : 0.036), col: v3(L.belt), rough: 0.55, weave: 0, sheen: 0.4,
      extra: alb => mix(alb, BRASS, step(ax, 0.025).mul(step(0.03, p.z))) });
    const g = new THREE.BoxGeometry(0.05, 0.038, 0.012);
    const bm = new THREE.MeshStandardNodeMaterial(); bm.colorNode = BRASS; bm.roughness = 0.35; bm.metalness = 1;
    bm.emissiveNode = lit(BRASS).mul(0.6);
    const buckle = new THREE.Mesh(g, bm); buckle.layers.set(C.layer); buckle.castShadow = true;
    buckle.position.set(0, bY, M.front(bY) + (f ? 0.03 : 0.04));
    root.updateMatrixWorld(true); group.add(buckle); bone('pelvis').attach(buckle);
  }
  // boots: to mid-calf (f) or ankle shoes (m), a turned-down cuff, darker soles
  {
    const topY = f ? kneeY - (kneeY - ankY) * 0.42 : ankY + 0.05;
    const d = float(topY).add(frontness.mul(0.02)).sub(y).min(float(0.4).sub(ax));
    const off = float(0.008).add(lin(topY - 0.035, topY - 0.025, y).mul(0.007));
    clothes.boots = garment({ d, off, col: v3(L.boots), rough: 0.5, weave: 0, sheen: 0.35,
      extra: alb => mix(mix(alb, alb.mul(1.45), lin(topY - 0.04, topY - 0.03, y)), vec3(0.02, 0.017, 0.015), step(y, 0.018)) });
  }
  // leather bracers on the forearms (both for f, the left for m)
  {
    const x0 = wrX - (wrX - elX) * 0.55, x1 = wrX - 0.012;
    let d = min(float(x1).sub(ax), ax.sub(x0));
    if (!f) d = d.min(p.x);
    clothes.bracers = garment({ d, off: float(0.006), col: v3(L.boots).mul(0.9), rough: 0.55, weave: 0, sheen: 0.35,
      extra: alb => mix(alb, alb.mul(0.45), step(0.82, sin(ax.mul(130)).mul(0.5).add(0.5))) });
  }

  // ---- animation ----
  const mixer = new THREE.AnimationMixer(root);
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
  play('Idle_Loop', 0);
  // the rest pose (a T-pose: arms out) is the glide pose for the arms
  const armBones = ['clavicle_l', 'upperarm_l', 'lowerarm_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r'].map(bone);
  const restQ = armBones.map(b => b.quaternion.clone());

  // ---- per frame ----
  const m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  let tilt = 0, glideW = 0, prevMode: Mode = 'ground';
  return {
    group, mixer, variant, clothes, measure: { top: M.top, neck: M.neck.toArray(), shoulder: M.shoulder.toArray(), hip: M.hip.toArray() },
    update(dt: number, s: HeroState, _time: number) {
      const sp = s.speed;
      if (s.mode === 'ground') {
        if (s.stagger > 0) play('Jump_Land', 0.1, true, 0.6);
        else if (s.landed < 0.25 && prevMode !== 'ground' && prevMode !== 'climb') play('Jump_Land', 0.08, true, 1.4);
        else if (sp < 0.3) play('Idle_Loop', 0.25);
        else if (sp < 3.2) play('Walk_Loop', 0.2, false, Math.max(0.6, sp / 1.6));
        else if (sp < 6.8) play('Jog_Fwd_Loop', 0.2, false, sp / 4.6);
        else play('Sprint_Loop', 0.2, false, sp / 7.6);
      } else if (s.mode === 'air') play(s.vh > 1 ? 'Jump_Start' : 'Jump_Loop', 0.15, s.vh > 1);
      else if (s.mode === 'glide' || s.mode === 'fly') play('NinjaJump_Idle_Loop', 0.3);
      else if (s.mode === 'swim') play(sp > 0.5 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop', 0.3, false, sp > 0.5 ? Math.max(0.7, sp / 2.6) : 1);
      else if (s.mode === 'climb') { const a = play('ClimbUp_1m', 0.2); a.paused = true; a.time = (Math.abs(s.climbPhase) % 1) * a.getClip().duration * 0.45 + 0.1; }
      prevMode = s.mode;
      mixer.update(dt);
      glideW += ((s.mode === 'glide' ? 1 : 0) - glideW) * Math.min(1, dt * 6);
      if (glideW > 0.01) armBones.forEach((b, i) => b.quaternion.slerp(restQ[i], glideW));
      const wantTilt = s.mode === 'fly' ? (sp > 3 ? 1.25 : 0.3) : s.mode === 'glide' ? 0.45 : 0;
      tilt += (wantTilt - tilt) * Math.min(1, dt * 4);
      // place on the ring: up toward the axis, forward along the heading
      const th = s.s / C.R, fw = [Math.cos(th) * Math.cos(s.yaw), Math.sin(th) * Math.cos(s.yaw), Math.sin(s.yaw)];
      Y.set(-Math.sin(th), Math.cos(th), 0); Z.set(fw[0], fw[1], fw[2]); X.crossVectors(Y, Z).normalize();
      const cy = Math.cos(tilt), sy = Math.sin(tilt);
      const Y2 = Y.clone().multiplyScalar(cy).addScaledVector(Z, sy), Z2 = Z.clone().multiplyScalar(cy).addScaledVector(Y, -sy);
      const lift = s.mode === 'swim' ? 0.25 : s.mode === 'fly' ? 0.8 * Math.sin(tilt) : 0;
      const pp = C.stripToWorld(s.s, s.h + lift, s.z);
      m4.makeBasis(X, Y2, Z2).setPosition(pp[0], pp[1], pp[2]);
      group.matrix.copy(m4); group.matrixWorldNeedsUpdate = true;
      uUp.value.copy(Y);
      uDay.value = C.sunLit([pp[0] + Y.x * 1.5, pp[1] + Y.y * 1.5, pp[2]]);
    },
  };
}
