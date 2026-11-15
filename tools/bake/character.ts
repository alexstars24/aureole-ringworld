// Bake the player character from the downloaded Quaternius packs (CC0; see ASSETS.md):
// - hero_f.glb, hero_m.glb: the two base bodies (body, eyes, brows) with one hairstyle each as an
//   extra mesh, textures re-encoded to 1024 px JPEG (the roughness map is dropped: the shader sets it)
// - anims.glb: only the animations the game uses, from both animation libraries, no meshes
// Run: node tools/bake/character.ts <unzipped-download-dir>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO, Document } from '@gltf-transform/core';
import { prune, dedup, mergeDocuments, unpartition, resample } from '@gltf-transform/functions';

const src = process.argv[2];
if (!src) throw new Error('usage: node tools/bake/character.ts <unzipped-download-dir>');
const out = 'src/assets/character';
fs.mkdirSync(out, { recursive: true });
const io = new NodeIO();

const BODY = (b: string) => path.join(src, 'Universal Base Characters[Standard]/Base Characters/Godot - UE/' + b + '.gltf');
const HAIR = (h: string) => path.join(src, 'Universal Base Characters[Standard]/Hairstyles/Origin at 0/glTF (Godot)/' + h + '.gltf');
const HEROES = [['hero_f', 'Superhero_Female_FullBody', 'Hair_Long'], ['hero_m', 'Superhero_Male_FullBody', 'Hair_SimpleParted']];
const UAL1 = path.join(src, 'Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb');
const UAL2 = path.join(src, 'Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb');
export const KEEP = [
  // moving
  'Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Roll',
  'Swim_Fwd_Loop', 'Swim_Idle_Loop', 'ClimbUp_1m', 'NinjaJump_Start', 'NinjaJump_Idle_Loop', 'NinjaJump_Land', 'Slide_Loop',
  // people and gathering
  'Interact', 'Idle_Talking_Loop', 'Farm_Harvest', 'Consume', 'Chest_Open', 'PickUp_Table', 'Yes',
  // combat
  'Sword_Idle', 'Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C', 'Sword_Regular_A_Rec', 'Sword_Regular_B_Rec', 'Sword_Dash', 'Sword_Block',
  'Spell_Simple_Shoot', 'Hit_Chest', 'Hit_Knockback', 'Death01',
];

async function smallTextures(doc: Document) {
  for (const t of doc.getRoot().listTextures()) {
    const name = (t.getName() || t.getURI()).toLowerCase();
    if (name.includes('roughness')) { t.dispose(); continue; }
    const img = t.getImage(); if (!img) continue;
    const isNormal = name.includes('normal');
    const buf = await sharp(Buffer.from(img)).resize(1024, 1024, { fit: 'inside' }).jpeg({ quality: isNormal ? 88 : 84, mozjpeg: true }).toBuffer();
    t.setImage(new Uint8Array(buf)).setMimeType('image/jpeg').setURI(path.basename(t.getURI() || 'tex', path.extname(t.getURI() || '')) + '.jpg');
  }
}

// ---- heroes ----
for (const [file, b, h] of HEROES) {
  const hero = await io.read(BODY(b));
  const hair = await io.read(HAIR(h));
  for (const n of hair.getRoot().listNodes()) if (n.getMesh()) n.setName('Hair');
  mergeDocuments(hero, hair);
  // the merged hair arrives in a second scene: move its nodes into the first
  const [scene0, ...others] = hero.getRoot().listScenes();
  for (const sc of others) { for (const n of sc.listChildren()) scene0.addChild(n); sc.dispose(); }
  for (const m of hero.getRoot().listMaterials()) {
    const t = m.getMetallicRoughnessTexture(); if (t) m.setMetallicRoughnessTexture(null);
  }
  await smallTextures(hero);
  await hero.transform(dedup(), prune(), unpartition());
  await io.write(path.join(out, file + '.glb'), hero);
}

// ---- animations ----
const a1 = await io.read(UAL1), a2 = await io.read(UAL2);
const keepIn = (doc: Document) => {
  for (const a of doc.getRoot().listAnimations()) if (!KEEP.includes(a.getName())) a.dispose();
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) { n.getMesh()!.dispose(); n.setMesh(null); n.setSkin(null); }
};
keepIn(a1); keepIn(a2);
// both libraries share the skeleton: move library 2's clips onto library 1's bones
const byName = new Map(a1.getRoot().listNodes().map(n => [n.getName(), n]));
mergeDocuments(a1, a2);
for (const a of a1.getRoot().listAnimations()) for (const ch of a.listChannels()) {
  const t = ch.getTargetNode(); const same = t && byName.get(t.getName());
  if (t && same && same !== t) ch.setTargetNode(same);
}
const s1 = a1.getRoot().listScenes();
for (const sc of s1.slice(1)) sc.dispose();
// size: bones only rotate (scale tracks are constant, and only the hips and root move), and
// keyframes that interpolation reproduces are dropped
for (const a of a1.getRoot().listAnimations()) for (const ch of a.listChannels()) {
  const path_ = ch.getTargetPath(), bone = ch.getTargetNode()?.getName() ?? '';
  if (path_ === 'scale' || (path_ === 'translation' && bone !== 'pelvis' && bone !== 'root')) { ch.getSampler()?.dispose(); ch.dispose(); }
}
await a1.transform(resample({ tolerance: 1e-3 }), dedup(), prune({ keepLeaves: true }));
// rotations as normalised 16-bit integers (core glTF allows it; three.js reads it)
for (const a of a1.getRoot().listAnimations()) for (const ch of a.listChannels()) {
  if (ch.getTargetPath() !== 'rotation') continue;
  const acc = ch.getSampler()!.getOutput()!, f = acc.getArray() as Float32Array;
  if (!(f instanceof Float32Array)) continue;
  const q = new Int16Array(f.length); for (let i = 0; i < f.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, f[i])) * 32767);
  acc.setArray(q).setNormalized(true);
}
// prune leaves orphaned accessors behind here: drop every accessor no animation uses
const usedAcc = new Set<any>();
for (const a of a1.getRoot().listAnimations()) for (const sm of a.listSamplers()) { usedAcc.add(sm.getInput()); usedAcc.add(sm.getOutput()); }
for (const acc of a1.getRoot().listAccessors()) if (!usedAcc.has(acc)) acc.dispose();
await a1.transform(prune({ keepLeaves: true }), unpartition());
await io.write(path.join(out, 'anims.glb'), a1);

for (const f of ['hero_f.glb', 'hero_m.glb', 'anims.glb']) console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(0), 'KB');
console.log('clips:', a1.getRoot().listAnimations().map(a => a.getName()).join(', '));
