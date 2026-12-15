// Packed scans. Each architectural sample carries its tangent normal XY and
// dye-neutral value in one fetch. Tailoring has one grain per colour channel.
import * as T from 'three/webgpu';
import { patternSheet } from './weavings.ts';
import { positionGeometry, texture, vec2, sin, float, mix } from 'three/tsl';
export const WEAVE_LAYER=6;
const urls=import.meta.glob('../assets/surfaces/*.jpg',{query:'?inline',import:'default',eager:true}) as Record<string,string>;
async function decode(id:string,size:number){
  const url=urls[`../assets/surfaces/${id}.jpg`];
  const image=await createImageBitmap(await (await fetch(url)).blob(),{colorSpaceConversion:'none'});
  const ctx=new OffscreenCanvas(size,size).getContext('2d')!;
  ctx.translate(0,size);ctx.scale(1,-1);ctx.drawImage(image,0,0);image.close();
  return ctx.getImageData(0,0,size,size).data;
}
function finish<Tex extends T.Texture>(t:Tex){
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.anisotropy=4;
  t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
export async function loadSurfaces(){
  const names=['white_sandstone_blocks_02','castle_wall_slates','cobblestone_floor_03','rough_wood','roof_tiles','brick_wall_02'];
  const pixels=new Uint8Array(768*768*4*(names.length+1));
  const [fabric]=await Promise.all([decode('tailoring',512),...names.map(async(k,i)=>pixels.set(await decode(k,768),i*768*768*4))]);
  pixels.set(patternSheet(),WEAVE_LAYER*768*768*4);
  return {stone:finish(new T.DataArrayTexture(pixels,768,768,names.length+1)),cloth:finish(new T.DataTexture(new Uint8Array(fabric.buffer),512,512))};
}
// Sample before the joint transform, so the weave moves with the sleeve.
export function threads(map:T.DataTexture,cloth:any,leather:any,linen:any){
  const p=positionGeometry,uv=vec2(p.x.add(p.z.mul(.67)),p.y.add(p.z.mul(.26)));
  const tex=texture(map,uv.mul(2.26)).rgb.sub(.5);
  const fall=sin(p.x.mul(47).add(p.y.mul(6)).add(sin(p.z.mul(39)))).mul(.064);
  return float(1).add(mix(tex.r,tex.b,linen).mul(.93).add(fall).mul(cloth)).add(tex.g.mul(leather).mul(.78));
}
