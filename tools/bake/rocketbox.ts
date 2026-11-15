// Bake a Microsoft Rocketbox avatar (MIT; see ASSETS.md) for the game:
// Blender converts the FBX (skin, a few face shape keys) with tools/bake/rb_export.py, python
// smooths the photographic head texture (tools/bake/rb_tex.py), and the textures are attached here
// as JPEG (colour, normal) and PNG (the hair and lash cards, which need alpha).
// Run: node tools/bake/rocketbox.ts <avatar-dir containing Export/ and Textures/> <code e.g. f003> <out name>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup } from '@gltf-transform/functions';

const [dir, code, name] = process.argv.slice(2);
if (!name) throw new Error('usage: node tools/bake/rocketbox.ts <avatar-dir> <code> <out-name>');
const BLENDER = '/Applications/Blender.app/Contents/MacOS/Blender';
const KEEP = ['AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight', 'AK_44_MouthSmileLeft', 'AK_45_MouthSmileRight', 'AK_21_EyeWideLeft', 'AK_22_EyeWideRight'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rb-'));
const fbx = fs.readdirSync(path.join(dir, 'Export')).find(f => f.endsWith('_facial.fbx'))!;
execFileSync(BLENDER, ['-b', '--python', 'tools/bake/rb_export.py', '--', path.join(dir, 'Export', fbx), path.join(tmp, 'raw.glb'), KEEP.join(',')], { stdio: 'ignore' });
execFileSync('python3', ['-I', 'tools/bake/rb_tex.py', path.join(dir, 'Textures', code), path.join(tmp, code)], { stdio: 'inherit' });

const io = new NodeIO();
const doc = await io.read(path.join(tmp, 'raw.glb'));
const jpg = async (f: string, size: number, q: number) => new Uint8Array(await sharp(path.join(tmp, f)).resize(size, size).jpeg({ quality: q, mozjpeg: true }).toBuffer());
const png = async (f: string, size: number) => new Uint8Array(await sharp(path.join(tmp, f)).resize(size, size).png({ compressionLevel: 9, palette: false }).toBuffer());
const tex = (img: Uint8Array, mime: string, n: string) => doc.createTexture(n).setImage(img).setMimeType(mime);
for (const m of doc.getRoot().listMaterials()) {
  const part = m.getName().replace(code + '_', '');   // body, head, opacity
  m.setMetallicFactor(0).setRoughnessFactor(0.8).setBaseColorFactor([1, 1, 1, 1]);
  if (part === 'opacity') {
    m.setBaseColorTexture(tex(await png(code + '_opacity_color.png', 1024), 'image/png', 'opacity')).setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
  } else {
    m.setAlphaMode('OPAQUE');
    m.setBaseColorTexture(tex(await jpg(`${code}_${part}_color.png`, part === 'head' ? 2048 : 1024, 86), 'image/jpeg', part + '_color'));
    m.setNormalTexture(tex(await jpg(`${code}_${part}_normal.png`, 1024, 88), 'image/jpeg', part + '_normal'));
  }
}
await doc.transform(dedup(), prune());
const out = path.join('src/assets/character', name + '.glb');
await io.write(out, doc);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(out, (fs.statSync(out).size / 1024).toFixed(0), 'KB');
