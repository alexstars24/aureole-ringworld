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
// per avatar: how much to smooth the face, and the outfit painted over its clothes (linear colours;
// boxes are u0, v0, u1, v1 of the body texture, v from the top). Both are the "field explorer" look.
const OLIVE = [0.107, 0.127, 0.048], BROWN_TROUSERS = [0.054, 0.034, 0.021], LEATHER = [0.102, 0.04, 0.016];
const KHAKI = [0.445, 0.341, 0.181], DARK_OLIVE = [0.051, 0.054, 0.027];
const CONFIG: Record<string, object> = {
  f001: { head_smooth: [0.5, 0.7], recolour: [
    { name: 'shirt', hue: [330, 360], sat: [0.25, 1], val: [0.08, 1], to: OLIVE },
    { name: 'jeans', hue: [0, 360], val: [0.04, 1], box: [0, 0.58, 0.3, 1], to: BROWN_TROUSERS, contrast: 0.6, blur: 2 },
    { name: 'jeans', hue: [0, 360], val: [0.04, 1], box: [0.7, 0.58, 1, 1], to: BROWN_TROUSERS, contrast: 0.6, blur: 2 },
    { name: 'shoes', hue: [0, 360], val: [0.03, 1], sat: [0, 0.4], box: [0.18, 0, 0.34, 0.27], to: LEATHER },
    { name: 'shoes', hue: [0, 360], val: [0.03, 1], sat: [0, 0.4], box: [0.66, 0, 0.82, 0.27], to: LEATHER },
  ] },
  // (the knit's darkest stripes are nearly black: the shirt boxes take every pixel; the dilation fills them)
  m002: { head_smooth: [0.5, 0.7], flatten_normal: [[0.32, 0, 0.68, 0.87], [0, 0.44, 0.28, 0.62], [0.72, 0.44, 1, 0.62]], recolour: [
    { name: 'polo', hue: [0, 360], val: [0, 1], box: [0.32, 0, 0.68, 0.87], to: KHAKI, dilate: 12, blur: 4, contrast: 0.65 },
    { name: 'sleeves', hue: [0, 360], val: [0, 1], box: [0, 0.44, 0.28, 0.62], to: KHAKI, dilate: 12, blur: 4, contrast: 0.65 },
    { name: 'sleeves', hue: [0, 360], val: [0, 1], box: [0.72, 0.44, 1, 0.62], to: KHAKI, dilate: 12, blur: 4, contrast: 0.65 },
    { name: 'shorts and shins', hue: [0, 360], val: [0.04, 1], box: [0, 0, 0.28, 0.44], to: DARK_OLIVE, contrast: 0.6 },
    { name: 'shorts and shins', hue: [0, 360], val: [0.04, 1], box: [0.72, 0, 1, 0.44], to: DARK_OLIVE, contrast: 0.6 },
    { name: 'shoes', hue: [0, 360], val: [0.03, 1], box: [0.24, 0.68, 0.34, 1], to: LEATHER },
    { name: 'shoes', hue: [0, 360], val: [0.03, 1], box: [0.66, 0.68, 0.76, 1], to: LEATHER },
  ] },
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rb-'));
const fbx = fs.readdirSync(path.join(dir, 'Export')).find(f => f.endsWith('_facial.fbx'))!;
execFileSync(BLENDER, ['-b', '--python', 'tools/bake/rb_export.py', '--', path.join(dir, 'Export', fbx), path.join(tmp, 'raw.glb'), KEEP.join(',')], { stdio: 'ignore' });
execFileSync('python3', ['-I', 'tools/bake/rb_tex.py', path.join(dir, 'Textures', code), path.join(tmp, code), JSON.stringify(CONFIG[code] ?? {})], { stdio: 'inherit' });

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
