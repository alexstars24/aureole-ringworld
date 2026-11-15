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
// boxes are u0, v0, u1, v1 of the body texture, v from the top). Everyday casual: 'f' in a light
// chambray shirt and washed-black trousers, 'm' in a washed white shirt and indigo jeans. `fade` is the
// colour worn cloth turns where it is raised or rubbed (denim lightens there, black goes grey),
// `grain` a fine fabric noise, `mottle` broad uneven wear.
const CHAMBRAY = [0.22, 0.31, 0.43], CHAMBRAY_FADE = [0.34, 0.42, 0.52];
const WASHED_BLACK = [0.022, 0.022, 0.024], BLACK_FADE = [0.05, 0.049, 0.05];
const WHITE_SHIRT = [0.62, 0.6, 0.56], INDIGO = [0.026, 0.036, 0.066], INDIGO_FADE = [0.07, 0.088, 0.13];
const SHOE_WHITE = [0.6, 0.58, 0.54];
const wear = { grain: 0.05, mottle: 0.06 };
const CONFIG: Record<string, object> = {
  f001: { head_smooth: [0.5, 0.7], recolour: [
    { name: 'shirt', hue: [330, 360], sat: [0.25, 1], val: [0.08, 1], to: CHAMBRAY, fade: CHAMBRAY_FADE, ...wear },
    { name: 'trousers', hue: [0, 360], val: [0.04, 1], box: [0, 0.58, 0.3, 1], to: WASHED_BLACK, fade: BLACK_FADE, contrast: 0.6, blur: 2, ...wear },
    { name: 'trousers', hue: [0, 360], val: [0.04, 1], box: [0.7, 0.58, 1, 1], to: WASHED_BLACK, fade: BLACK_FADE, contrast: 0.6, blur: 2, ...wear },
    { name: 'shoes', hue: [0, 360], val: [0.03, 1], sat: [0, 0.4], box: [0.18, 0, 0.34, 0.27], to: SHOE_WHITE },
    { name: 'shoes', hue: [0, 360], val: [0.03, 1], sat: [0, 0.4], box: [0.66, 0, 0.82, 0.27], to: SHOE_WHITE },
  ] },
  // (the knit's darkest stripes are nearly black: the shirt boxes take every pixel; the dilation fills them)
  m002: { head_smooth: [0.5, 0.7], flatten_normal: [[0.32, 0, 0.68, 0.87], [0, 0.44, 0.28, 0.62], [0.72, 0.44, 1, 0.62]], recolour: [
    { name: 'shirt', hue: [0, 360], val: [0, 1], box: [0.32, 0, 0.68, 0.87], to: WHITE_SHIRT, dilate: 12, blur: 4, contrast: 0.55, grain: 0.03, mottle: 0.03 },
    { name: 'sleeves', hue: [0, 360], val: [0, 1], box: [0, 0.44, 0.28, 0.62], to: WHITE_SHIRT, dilate: 12, blur: 4, contrast: 0.55, grain: 0.03, mottle: 0.03 },
    { name: 'sleeves', hue: [0, 360], val: [0, 1], box: [0.72, 0.44, 1, 0.62], to: WHITE_SHIRT, dilate: 12, blur: 4, contrast: 0.55, grain: 0.03, mottle: 0.03 },
    { name: 'jeans and shins', hue: [0, 360], val: [0.04, 1], box: [0, 0, 0.28, 0.44], to: INDIGO, fade: INDIGO_FADE, contrast: 0.6, grain: 0.07, mottle: 0.1 },
    { name: 'jeans and shins', hue: [0, 360], val: [0.04, 1], box: [0.72, 0, 1, 0.44], to: INDIGO, fade: INDIGO_FADE, contrast: 0.6, grain: 0.07, mottle: 0.1 },
    { name: 'shoes', hue: [0, 360], val: [0.03, 1], box: [0.24, 0.68, 0.34, 1], to: SHOE_WHITE },
    { name: 'shoes', hue: [0, 360], val: [0.03, 1], box: [0.66, 0.68, 0.76, 1], to: SHOE_WHITE },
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
