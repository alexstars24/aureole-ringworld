// Ground material sets (Poly Haven, CC0; see ASSETS.md), decoded into two texture
// arrays: colour (sRGB, 1024 px) and tangent-space normals (512 px), with mipmaps.
import * as THREE from 'three/webgpu';

const urls = import.meta.glob('../assets/ground/*.{jpg,png}', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;

/** Layer order used by the terrain shader. */
export const GROUND = ['grass_ground', 'forest_leaves_02', 'rock_face', 'coast_sand_01', 'snow_02', 'terrain_red_01', 'dry_ground_01', 'cliff_side'] as const;
export const L = { grass: 0, forest: 1, rock: 2, sand: 3, snow: 4, gravel: 5, dry: 6, strata: 7 } as const;

// The last slices of the linear normal array supply larger-scale relief
// XY and a neutral-centred pigmentation channel. No extra sampler.
const beds=['wind','firn','lea','shards','blades'] as const;
export const WIND_SURVEY=GROUND.length+beds.length;
export const BED=Object.fromEntries(beds.map((k,i)=>[k,GROUND.length+i])) as Record<typeof beds[number],number>;

async function decode(url: string, size: number) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { resizeWidth: size, resizeHeight: size, colorSpaceConversion: 'none' });
  const cv = new OffscreenCanvas(size, size), cx = cv.getContext('2d', { willReadFrequently: true })!;
  cx.drawImage(bmp, 0, 0);bmp.close();
  return cx.getImageData(0, 0, size, size).data;
}

// Sampled colours and all mip levels are in linear light. A mean of
// encoded sRGB values darkens high-contrast layers as they recede.
const linear=Float32Array.from({length:256},(_,i)=>{
  const v=i/255;
  return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
});
async function array(suffix: string, size: number, srgb: boolean) {
  const names=GROUND.map(k=>k+'_'+suffix+'.jpg');
  if(!srgb)names.push(...beds.map(k=>k+'_bed.jpg'),'wind_survey.png');
  const data = new Uint8Array(size * size * 4 * names.length);
  const means: number[][] = [];
  await Promise.all(names.map(async (k, i) => {
    const key = Object.keys(urls).find(p => p.endsWith(`/${k}`));
    if (!key) throw new Error('missing ground texture ' + k);
    const px = await decode(urls[key], size);
    data.set(px, i * size * size * 4);
    if(!srgb)return;
    // mean linear colour, so the shader can keep the detail and set the albedo itself
    let r = 0, g = 0, b = 0; const n = size * size;
    for (let j = 0; j < n * 4; j += 16) { r += linear[px[j]]; g += linear[px[j+1]]; b += linear[px[j+2]]; }
    means[i] = [r / (n / 4), g / (n / 4), b / (n / 4)];
  }));
  const t = new THREE.DataArrayTexture(data, size, size, names.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return { t, means };
}

export async function loadGround() {
  const [color, normal] = await Promise.all([array('c', 1024, true), array('n', 512, false)]);
  return { color: color.t, normal: normal.t, means: color.means };
}
