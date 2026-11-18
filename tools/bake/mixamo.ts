// Bake the Mixamo motion-capture clips the player uses (see ASSETS.md) into one small GLB:
// Blender merges the FBX files (tools/bake/mixamo.py); here the hips are kept in place across the
// ground (the game moves the body; only the bob up and down stays, and not even that for the
// flying clip, which climbs, or the jump, whose leap the game's physics makes), scale and other translation tracks go, keyframes that interpolation
// reproduces are dropped, and rotations are stored as 16-bit integers.
// Run: node tools/bake/mixamo.ts <dir of Name.fbx>
import fs from 'node:fs';
import { inPlaceHips } from './hipMotion.ts';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, resample, unpartition } from '@gltf-transform/functions';

const src = process.argv[2];
if (!src) throw new Error('usage: node tools/bake/mixamo.ts <dir of Name.fbx>');
// A local Blender export from the same input set can also be reprocessed directly.
const tmp = path.extname(src) === '.glb' ? src : path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mx-')), 'raw.glb');
if (tmp !== src) execFileSync('/Applications/Blender.app/Contents/MacOS/Blender', ['-b', '--python', 'tools/bake/mixamo.py', '--', src, tmp], { stdio: 'ignore' });
const io = new NodeIO(), doc = await io.read(tmp);
const HIPS = 'mixamorig:Hips';
for (const a of doc.getRoot().listAnimations()) for (const ch of a.listChannels()) {
  const bone = ch.getTargetNode()?.getName() ?? '', p = ch.getTargetPath();
  if (p === 'scale' || (p === 'translation' && bone !== HIPS)) { ch.getSampler()?.dispose(); ch.dispose(); continue; }
  if (p === 'translation') {
    const acc = ch.getSampler()!.getOutput()!;
    acc.setArray(inPlaceHips(acc.getArray()!, ch.getTargetNode()!.getParentNode()!.getWorldMatrix(), a.getName()));
  }
}
await doc.transform(resample({ tolerance: 1e-3 }), dedup(), prune({ keepLeaves: true }));
for (const a of doc.getRoot().listAnimations()) for (const ch of a.listChannels()) {
  if (ch.getTargetPath() !== 'rotation') continue;
  const acc = ch.getSampler()!.getOutput()!, f = acc.getArray() as Float32Array;
  if (!(f instanceof Float32Array)) continue;
  const q = new Int16Array(f.length); for (let i = 0; i < f.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, f[i])) * 32767);
  acc.setArray(q).setNormalized(true);
}
const used = new Set<any>();
for (const a of doc.getRoot().listAnimations()) for (const sm of a.listSamplers()) { used.add(sm.getInput()); used.add(sm.getOutput()); }
for (const acc of doc.getRoot().listAccessors()) if (!used.has(acc)) acc.dispose();
await doc.transform(prune({ keepLeaves: true }), unpartition());
const out = 'src/assets/character/mx_anims.glb';
await io.write(out, doc);
console.log(out, (fs.statSync(out).size / 1024).toFixed(0), 'KB;', doc.getRoot().listAnimations().map(a => a.getName()).join(', '));
