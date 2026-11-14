// The player character, drawn: a Quaternius base body (CC0; see ASSETS.md) dressed here as the
// outsider of docs/WORLD.md: linen shirt, leather jerkin, belt, trousers, boots, a dark cloak
// that streams back with speed, and the builder-made relic glowing at the hip.
// The model is 1.77 m tall, rest pose a T-pose facing +Z, feet at the origin. Placed on the
// ring as an ordinary object (at 2 m the ring's curvature is far below a pixel).
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { texture, uv, vec3, float, mix, smoothstep, abs, select, positionGeometry, positionLocal, normalMap, normalView, uniform, sin, max, step, fract, dot, normalWorld, attribute, frontFacing } from 'three/tsl';
import { ambient } from './light.ts';
import heroUrl from '../assets/character/hero.glb?inline';
import animsUrl from '../assets/character/anims.glb?inline';
import type { Mode } from '../game/player.ts';

export interface HeroState { s: number; z: number; h: number; yaw: number; mode: Mode; speed: number; vh: number; landed: number; stagger: number; climbPhase: number }

const COL = {
  shirt: vec3(0.52, 0.49, 0.42), jerkin: vec3(0.17, 0.095, 0.05), trousers: vec3(0.055, 0.055, 0.065),
  boots: vec3(0.065, 0.042, 0.028), belt: vec3(0.09, 0.055, 0.03), brass: vec3(0.55, 0.38, 0.14),
  cloak: vec3(0.03, 0.04, 0.085), lining: vec3(0.32, 0.12, 0.05),
};

async function load(url: string) {
  const buf = await (await fetch(url)).arrayBuffer();
  return new GLTFLoader().parseAsync(buf, '');
}

/** A grid skinned to the skeleton: rows from top (t = 0) to bottom (t = 1). */
function skinnedGrid(cols: number, rows: number, at: (u: number, t: number) => number[], weights: (u: number, t: number, p: number[]) => [string, number][], bones: string[]) {
  const pos: number[] = [], uvs: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const u = c / cols, t = r / rows, p = at(u, t);
    pos.push(...p); uvs.push(u, t);
    const ws = weights(u, t, p).filter(w => w[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = ws.reduce((a, w) => a + w[1], 0) || 1;
    for (let k = 0; k < 4; k++) { si.push(ws[k] ? bones.indexOf(ws[k][0]) : 0); sw.push(ws[k] ? ws[k][1] / tot : 0); }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export async function createHero(scene: THREE.Scene, C: { uSunE: any; layer: number; sunLit: (P: number[]) => number; stripToWorld: (s: number, h: number, z: number) => number[]; R: number }) {
  const [heroG, animG] = await Promise.all([load(heroUrl), load(animsUrl)]);
  const root = heroG.scene;
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  group.add(root); scene.add(group);
  const uDay = uniform(1), uUp = uniform(new THREE.Vector3(0, 1, 0)), uFlow = uniform(0), uTime = uniform(0), uGlow = uniform(1);
  let body: THREE.SkinnedMesh | null = null;
  const bone = (n: string) => root.getObjectByName(n) as THREE.Bone;
  root.updateMatrixWorld(true);

  // ---- materials: clothes painted by region on the body; skin and face keep the texture ----
  const lit = (alb: any, up = dot(normalWorld, uUp).mul(0.5).add(0.5)) => alb.mul(ambient(uDay, up, C.uSunE));
  root.traverse((o: any) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.layers.set(C.layer); o.frustumCulled = false;
    const src = o.material as THREE.MeshStandardMaterial;
    const m = new THREE.MeshStandardNodeMaterial();
    m.roughness = 0.8; m.metalness = 0;
    if (o.name === 'Superhero_Female' || (o.isSkinnedMesh && src.map && !body && o.geometry.attributes.position.count > 5000)) {
      body = o;
      const p = positionGeometry, ax = abs(p.x), y = p.y;
      const skin = texture(src.map!, uv()).rgb.pow(vec3(2.2)).mul(0.92);
      const head = step(1.47, y).mul(step(ax, 0.16));
      const hand = step(0.655, ax);
      const arm = step(0.2, ax).mul(float(1).sub(hand));
      const boots = step(y, 0.47), trousers = step(y, 0.95).mul(float(1).sub(boots));
      const belt = step(0.915, y).mul(step(y, 0.975)).mul(step(ax, 0.3));
      const torso = float(1).sub(head).sub(hand).sub(arm).max(0).mul(step(0.95, y));
      // fabric: a fine weave on linen, grain on leather
      const weave = sin(p.x.mul(900)).mul(sin(p.y.mul(900))).mul(0.04).add(1);
      const grain = fract(sin(p.x.mul(311).add(p.y.mul(173)).add(p.z.mul(97))).mul(4373.5)).mul(0.08).add(0.96);
      // the jerkin covers the chest and back, open at the throat; shirt sleeves to the wrist with a cuff
      const jerkin = torso.mul(step(y, 1.43)).mul(float(1).sub(step(1.33, y).mul(step(ax, 0.045)).mul(step(0.0, p.z))));
      let alb: any = skin;
      alb = mix(alb, COL.shirt.mul(weave), max(torso, arm));
      alb = mix(alb, COL.shirt.mul(0.6), arm.mul(step(0.6, ax)));                    // cuffs
      alb = mix(alb, COL.jerkin.mul(grain), jerkin);
      alb = mix(alb, COL.trousers.mul(weave), trousers);
      alb = mix(alb, COL.boots.mul(grain).mul(mix(float(1), float(1.6), step(0.44, y))), boots);   // turned-down cuffs
      alb = mix(alb, COL.belt.mul(grain), belt);
      alb = mix(alb, COL.brass, belt.mul(step(ax, 0.03)).mul(step(0.0, p.z)));          // buckle
      const isSkin = head.add(hand).min(1);
      m.colorNode = alb;
      if (src.normalMap) m.normalNode = mix(normalView, normalMap(texture(src.normalMap, uv())), isSkin);
      m.roughnessNode = mix(float(0.85), float(0.55), isSkin);
      m.emissiveNode = lit(alb);
    } else {
      // eyes, brows, hair: their own textures, lit the same way
      const tex = src.map ? texture(src.map, uv()).rgb.pow(vec3(2.2)) : vec3(src.color.r, src.color.g, src.color.b);
      const alb = o.name === 'Hair' ? tex.mul(vec3(0.55, 0.38, 0.28)) : tex;   // a dark auburn
      m.colorNode = alb; m.emissiveNode = lit(alb);
      if (src.alphaTest) { m.alphaTest = src.alphaTest; m.transparent = false; }
      if (src.map && src.transparent) { m.opacityNode = texture(src.map, uv()).a; m.alphaTest = 0.5; }
      m.side = src.side;
    }
    o.material = m;
  });
  if (!body) throw new Error('hero: no body mesh');
  const B = body as THREE.SkinnedMesh;
  const boneNames = B.skeleton.bones.map(b => b.name);
  // the hair was modelled in place: hang it on the head bone where it is
  const hair = root.getObjectByName('Hair');
  if (hair) bone('Head').attach(hair);

  // ---- cloak and tunic skirt: skinned to the body's skeleton ----
  const clothMat = (inner: any, outer: any, flowing: boolean) => {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
    const t = uv().y;
    if (flowing) {
      // stream back (local -Z) with speed and ripple a little; more toward the hem
      const tt = attribute('uv', 'vec2').y;
      const ripple = sin(uTime.mul(5.0).add(tt.mul(7.0)).add(attribute('uv', 'vec2').x.mul(5.0))).mul(0.025).mul(tt).mul(uFlow.mul(2).add(0.4));
      m.positionNode = positionLocal.add(vec3(0, uFlow.mul(tt.mul(tt)).mul(0.35), uFlow.mul(tt.mul(tt)).mul(-0.55).add(ripple)));
    }
    const fold = sin(uv().x.mul(40)).mul(0.08).add(1);
    const alb = select(frontFacing, inner, outer).mul(fold).mul(smoothstep(1.0, 0.85, t).mul(0.25).add(0.75));
    m.colorNode = alb; m.emissiveNode = lit(alb); m.roughness = 0.9;
    return m;
  };
  const cloakGeo = skinnedGrid(12, 14, (u, t) => {
    const a = (u - 0.5) * Math.PI * (0.95 - 0.15 * t);        // wraps round the back
    const rx = 0.19 + 0.13 * t, rz = 0.13 + 0.11 * t, y = 1.45 - 0.9 * t;
    return [Math.sin(a) * rx, y, -Math.cos(a) * rz - 0.02];
  }, (u, t, p) => [['spine_03', (1 - t) ** 2 * 1.2], ['spine_02', 2 * t * (1 - t) * 0.6], ['pelvis', t * t * 0.6 + 2 * t * (1 - t) * 0.4],
    ['thigh_l', p[0] > 0 ? t * t * 0.5 : 0], ['thigh_r', p[0] < 0 ? t * t * 0.5 : 0], ['clavicle_l', p[0] > 0.1 ? (1 - t) ** 3 : 0], ['clavicle_r', p[0] < -0.1 ? (1 - t) ** 3 : 0]], boneNames);
  const skirtGeo = skinnedGrid(20, 5, (u, t) => {
    const a = u * Math.PI * 2, rx = 0.168 + 0.05 * t, rz = 0.122 + 0.04 * t, y = 0.975 - 0.17 * t;
    return [Math.sin(a) * rx, y, Math.cos(a) * rz - 0.005];
  }, (u, t, p) => [['pelvis', 1 - 0.55 * t], ['thigh_l', p[0] > 0 ? 0.55 * t : 0], ['thigh_r', p[0] < 0 ? 0.55 * t : 0]], boneNames);
  for (const [g, mat] of [[cloakGeo, clothMat(COL.lining, COL.cloak, true)], [skirtGeo, clothMat(COL.jerkin.mul(0.7), COL.jerkin, false)]] as const) {
    const sm = new THREE.SkinnedMesh(g as THREE.BufferGeometry, mat as THREE.Material);
    sm.bind(B.skeleton, B.bindMatrix);
    sm.castShadow = true; sm.receiveShadow = true; sm.layers.set(C.layer); sm.frustumCulled = false;
    B.parent!.add(sm);
  }
  // ---- the relic at the hip: a small faceted stone that answers the machines ----
  {
    const g = new THREE.OctahedronGeometry(0.045, 0); g.scale(1, 1.6, 1);
    const m = new THREE.MeshStandardNodeMaterial();
    const glowC = vec3(1.0, 0.84, 0.58);
    m.colorNode = vec3(0.1, 0.08, 0.06);
    m.emissiveNode = glowC.mul(uGlow).mul(sin(uTime.mul(1.3)).mul(0.25).add(0.75)).mul(2.2);
    const relic = new THREE.Mesh(g, m);
    relic.position.set(0.2, 0.9, 0.06); relic.layers.set(C.layer);
    root.updateMatrixWorld(true);
    group.add(relic); bone('pelvis').attach(relic);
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
    group, mixer,
    update(dt: number, s: HeroState, time: number) {
      uTime.value = time;
      // which motion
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
      // gliding: arms out (toward the rest pose)
      glideW += ((s.mode === 'glide' ? 1 : 0) - glideW) * Math.min(1, dt * 6);
      if (glideW > 0.01) armBones.forEach((b, i) => b.quaternion.slerp(restQ[i], glideW));
      // body tilt: leaning into the glide, lying along the line of flight
      const wantTilt = s.mode === 'fly' ? (sp > 3 ? 1.25 : 0.3) : s.mode === 'glide' ? 0.45 : s.mode === 'swim' ? 0.0 : 0;
      tilt += (wantTilt - tilt) * Math.min(1, dt * 4);
      uFlow.value += ((s.mode === 'glide' || s.mode === 'fly' ? 1 : Math.min(1, sp / 8)) - uFlow.value) * Math.min(1, dt * 3);
      // place on the ring: up toward the axis, forward along the heading
      const th = s.s / C.R, f = [Math.cos(th) * Math.cos(s.yaw), Math.sin(th) * Math.cos(s.yaw), Math.sin(s.yaw)];
      Y.set(-Math.sin(th), Math.cos(th), 0); Z.set(f[0], f[1], f[2]); X.crossVectors(Y, Z).normalize();
      // tilt forward about the right axis
      const cy = Math.cos(tilt), sy = Math.sin(tilt);
      const Y2 = Y.clone().multiplyScalar(cy).addScaledVector(Z, sy), Z2 = Z.clone().multiplyScalar(cy).addScaledVector(Y, -sy);
      const lift = s.mode === 'swim' ? 0.25 : s.mode === 'fly' ? 0.8 * Math.sin(tilt) : 0;
      const p = C.stripToWorld(s.s, s.h + lift, s.z);
      m4.makeBasis(X, Y2, Z2).setPosition(p[0], p[1], p[2]);
      group.matrix.copy(m4); group.matrixWorldNeedsUpdate = true;
      uUp.value.copy(Y);
      uDay.value = C.sunLit([p[0] + Y.x * 1.5, p[1] + Y.y * 1.5, p[2]]);
    },
  };
}
