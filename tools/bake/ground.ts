// Re-encode the downloaded Poly Haven ground sets (see ASSETS.md) for the game:
// colour 1024 px JPEG q80, normal maps 512 px JPEG q86.
// Run: node tools/bake/ground.ts <download-dir> [set ...]   (only the named sets, if given)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const src = process.argv[2];
if (!src) throw new Error('usage: node tools/bake/ground.ts <download-dir>');
export const SETS = ['grass_ground', 'forest_leaves_02', 'rock_face', 'coast_sand_01', 'snow_02', 'terrain_red_01', 'dry_ground_01', 'cliff_side'];
const only = process.argv.slice(3);
let total = 0;
for (const k of SETS.filter(k => !only.length || only.includes(k))) {
  const files = fs.readdirSync(src);
  const diff = files.find(f => f.startsWith(k + '_diff'))!, nor = files.find(f => f.startsWith(k + '_nor_gl'))!;
  const c = await sharp(path.join(src, diff)).resize(1024, 1024).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  const n = await sharp(path.join(src, nor)).resize(512, 512).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  fs.writeFileSync(`src/assets/ground/${k}_c.jpg`, c); fs.writeFileSync(`src/assets/ground/${k}_n.jpg`, n);
  total += c.length + n.length;
  console.log(k.padEnd(18), (c.length / 1024).toFixed(0) + ' KB colour', (n.length / 1024).toFixed(0) + ' KB normal');
}
console.log('total', (total / 1e6).toFixed(2), 'MB');
