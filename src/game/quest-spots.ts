// Playable Bellhaven quest field spots and lightweight 3D world markers.
// Coordinates are verified against world.bin: dry, walkable, scenic, and clear
// of Bellhaven village footprints and The First Landing.
import * as THREE from 'three/webgpu';
import { R, stripToWorld } from '../ring/const.ts';
import { getQuestStage, type QuestId, type SpotId } from './quests.ts';

export type SpotLabel =
  | 'Inspect waterline'
  | 'Free green skiff'
  | 'Clear intake grate'
  | 'Open copper tube';

export interface QuestSpot {
  id: SpotId;
  quest: QuestId;
  s: number;
  z: number;
  /** Terrain height sampled from world.bin (runtime visuals & reach use groundAt). */
  h: number;
  label: SpotLabel;
  /** Reach radius in metres for withinReach(). */
  range: number;
  /** Eye-aim target offset above ground in metres. */
  aimHeight: number;
}

export const BELLHAVEN_SPOTS: readonly QuestSpot[] = [
  {
    id: 'bh-waterline',
    quest: 'bh-gauge',
    s: 1360,
    z: -450,
    h: 1.31,
    label: 'Inspect waterline',
    range: 3.4,
    aimHeight: 0.9,
  },
  {
    id: 'bh-skiff-spot',
    quest: 'bh-skiff',
    s: 1735,
    z: -450,
    h: 0.51,
    label: 'Free green skiff',
    range: 4.0,
    aimHeight: 0.72,
  },
  {
    id: 'bh-grate',
    quest: 'bh-gravel',
    s: 1865,
    z: -410,
    h: 1.48,
    label: 'Clear intake grate',
    range: 3.6,
    aimHeight: 0.8,
  },
  {
    id: 'bh-copper-tube',
    quest: 'bh-tide',
    s: 1640,
    z: -640,
    h: 30.98,
    label: 'Open copper tube',
    range: 3.2,
    aimHeight: 0.85,
  },
];

function isSpotCompleted(ink: string[], spot: SpotId): boolean {
  if (spot === 'bh-waterline') {
    const st = getQuestStage(ink, 'bh-gauge');
    return st !== 'idle' && st !== 'active';
  }
  if (spot === 'bh-skiff-spot') {
    const st = getQuestStage(ink, 'bh-skiff');
    return st === 'freed' || st === 'done';
  }
  if (spot === 'bh-grate') {
    const st = getQuestStage(ink, 'bh-gravel');
    return st === 'cleared' || st === 'done';
  }
  if (spot === 'bh-copper-tube') {
    const st = getQuestStage(ink, 'bh-tide');
    return st === 'found' || st === 'done';
  }
  return false;
}

/** Build a local ringworld-surface group anchored at (s, h, z), +Y = local up, +X = +s, +Z = +z. */
function placeOnRing(s: number, h: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const [wx, wy, wz] = stripToWorld(s, h, z);
  g.position.set(wx, wy, wz);
  const th = s / R;
  const tangent = new THREE.Vector3(Math.cos(th), Math.sin(th), 0);
  const up = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
  const across = new THREE.Vector3(0, 0, 1);
  const basis = new THREE.Matrix4().makeBasis(tangent, up, across);
  g.quaternion.setFromRotationMatrix(basis);
  return g;
}

export function createQuestSpotVisuals(
  scene: THREE.Scene,
  groundAt: (s: number, z: number) => number,
) {
  const root = new THREE.Group();
  root.name = 'BellhavenQuestSpots';

  const chalkMat = new THREE.MeshStandardNodeMaterial({ color: 0xd9d2c0, roughness: 0.92, metalness: 0.02 });
  const darkStoneMat = new THREE.MeshStandardNodeMaterial({ color: 0x5c605c, roughness: 0.88, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardNodeMaterial({ color: 0x3b4044, roughness: 0.56, metalness: 0.72 });
  const woodMat = new THREE.MeshStandardNodeMaterial({ color: 0x7c5c3e, roughness: 0.82, metalness: 0.04 });
  const greenHullMat = new THREE.MeshStandardNodeMaterial({ color: 0x3f7154, roughness: 0.68, metalness: 0.08 });
  const copperMat = new THREE.MeshStandardNodeMaterial({
    color: 0xd58a4e,
    roughness: 0.34,
    metalness: 0.82,
    emissive: 0x2d1706,
  });
  const patinaMat = new THREE.MeshStandardNodeMaterial({ color: 0x5f8f7b, roughness: 0.58, metalness: 0.45 });
  const crawlerGlowMat = new THREE.MeshStandardNodeMaterial({
    color: 0x6ce3a4,
    roughness: 0.25,
    metalness: 0.1,
    emissive: 0x2ea66b,
  });
  const brassMat = new THREE.MeshStandardNodeMaterial({
    color: 0xe2b862,
    roughness: 0.35,
    metalness: 0.78,
    emissive: 0x2d2007,
  });

  // 1. bh-waterline: old chalk waterline shelf + weathered marker post & surveyor stake
  const wlSpot = BELLHAVEN_SPOTS[0];
  const wlGroup = placeOnRing(wlSpot.s, groundAt(wlSpot.s, wlSpot.z), wlSpot.z);
  const shelfLower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 1.3), chalkMat);
  shelfLower.position.set(0, 0.14, 0);
  const shelfUpper = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.26, 0.95), chalkMat);
  shelfUpper.position.set(0, 0.41, -0.14);
  const tideStripe = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.06, 0.98), darkStoneMat);
  tideStripe.position.set(0, 0.44, -0.14);
  const oldPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.35, 7), woodMat);
  oldPost.position.set(0.68, 0.68, 0.18);
  oldPost.rotation.z = 0.08;
  const brassStake = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.15, 8), brassMat);
  brassStake.position.set(-0.62, 0.72, 0.08);
  brassStake.visible = false;
  wlGroup.add(shelfLower, shelfUpper, tideStripe, oldPost, brassStake);
  root.add(wlGroup);

  // 2. bh-skiff-spot: wedged green skiff between chalk rocks; disappears once freed
  const skSpot = BELLHAVEN_SPOTS[1];
  const skGroup = placeOnRing(skSpot.s, groundAt(skSpot.s, skSpot.z), skSpot.z);
  const rockA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), chalkMat);
  rockA.position.set(-0.95, 0.35, 0.35);
  rockA.scale.set(1.2, 0.72, 1.0);
  const rockB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), chalkMat);
  rockB.position.set(1.05, 0.28, -0.25);
  rockB.scale.set(1.1, 0.68, 1.25);
  const skiffRig = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.46, 1.05), greenHullMat);
  hull.position.set(0, 0.34, 0);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.82, 4), greenHullMat);
  prow.rotation.set(0, Math.PI / 4, -Math.PI / 2);
  prow.position.set(1.66, 0.38, 0);
  const thwart = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.96), woodMat);
  thwart.position.set(0, 0.56, 0);
  const oar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), woodMat);
  oar1.rotation.z = Math.PI / 2;
  oar1.position.set(-0.08, 0.62, 0.24);
  const oar2 = oar1.clone();
  oar2.position.set(0.06, 0.62, -0.22);
  skiffRig.add(hull, prow, thwart, oar1, oar2);
  skiffRig.rotation.set(0.16, 0.38, 0.11);
  const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 6, 14), woodMat);
  ropeCoil.rotation.x = Math.PI / 2;
  ropeCoil.position.set(0.1, 0.08, 0.3);
  ropeCoil.visible = false;
  skGroup.add(rockA, rockB, skiffRig, ropeCoil);
  root.add(skGroup);

  // 3. bh-grate: Builder intake grate + fallen boulder + trapped seaweed-draped crawler
  const grSpot = BELLHAVEN_SPOTS[2];
  const grGroup = placeOnRing(grSpot.s, groundAt(grSpot.s, grSpot.z), grSpot.z);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 1.55), darkStoneMat);
  frame.position.set(0, 0.11, 0);
  grGroup.add(frame);
  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 1.3), ironMat);
    bar.position.set(i * 0.21, 0.24, 0);
    grGroup.add(bar);
  }
  const grateGlow = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 1.05), crawlerGlowMat);
  grateGlow.position.set(0, 0.17, 0);
  grateGlow.visible = false;
  const jamBoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), chalkMat);
  jamBoulder.position.set(0.22, 0.48, 0.12);
  jamBoulder.scale.set(1.15, 0.85, 0.95);
  const crawler = new THREE.Group();
  const crawlerBody = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), patinaMat);
  crawlerBody.scale.set(1.2, 0.72, 1.0);
  const crawlerEye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), crawlerGlowMat);
  crawlerEye.position.set(0.24, 0.06, 0);
  crawler.add(crawlerBody, crawlerEye);
  crawler.position.set(-0.28, 0.38, -0.08);
  grGroup.add(grateGlow, jamBoulder, crawler);
  root.add(grGroup);

  // 4. bh-copper-tube: Elin's sealed copper tube in a leeward chalk cleft + surveyor cross-stone
  const ctSpot = BELLHAVEN_SPOTS[3];
  const ctGroup = placeOnRing(ctSpot.s, groundAt(ctSpot.s, ctSpot.z), ctSpot.z);
  const cleftLeft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), chalkMat);
  cleftLeft.position.set(-0.56, 0.46, -0.18);
  cleftLeft.scale.set(0.85, 1.15, 0.9);
  const cleftRight = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), chalkMat);
  cleftRight.position.set(0.54, 0.42, -0.14);
  cleftRight.scale.set(0.9, 1.05, 0.85);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.24, 0.54), darkStoneMat);
  plinth.position.set(0, 0.12, 0.05);
  const tubeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 12), copperMat);
  tubeBody.rotation.z = Math.PI / 2 - 0.14;
  tubeBody.position.set(0, 0.34, 0.05);
  const tubeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.11, 12), brassMat);
  tubeCap.rotation.z = Math.PI / 2 - 0.14;
  tubeCap.position.set(0.32, 0.38, 0.05);
  ctGroup.add(cleftLeft, cleftRight, plinth, tubeBody, tubeCap);
  root.add(ctGroup);

  scene.add(root);

  function sync(ink: string[]) {
    const wlDone = isSpotCompleted(ink, 'bh-waterline');
    brassStake.visible = wlDone;

    const skDone = isSpotCompleted(ink, 'bh-skiff-spot');
    skiffRig.visible = !skDone;
    ropeCoil.visible = skDone;

    const grDone = isSpotCompleted(ink, 'bh-grate');
    crawler.visible = !grDone;
    grateGlow.visible = grDone;
    jamBoulder.position.set(grDone ? 1.22 : 0.22, grDone ? 0.36 : 0.48, grDone ? 0.55 : 0.12);

    const ctDone = isSpotCompleted(ink, 'bh-copper-tube');
    tubeBody.material = ctDone ? patinaMat : copperMat;
    if (ctDone) {
      tubeCap.rotation.set(0, 0, 0);
      tubeCap.position.set(0.42, 0.29, 0.22);
    } else {
      tubeCap.rotation.set(0, 0, Math.PI / 2 - 0.14);
      tubeCap.position.set(0.32, 0.38, 0.05);
    }
  }

  return { group: root, sync };
}
