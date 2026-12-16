// Packed scans. Each architectural sample carries its tangent normal XY and
// dye-neutral value in one fetch. Tailoring has one grain per colour channel.
import * as T from 'three/webgpu';
import { patternSheet } from './weavings.ts';
import { positionGeometry, texture, vec2, sin, float, mix } from 'three/tsl';
export const WEAVE_LAYER=6, KARST_LAYER=7, EARTH_LAYER=8, FISSURE_LAYER=9;
import rockColour from '../assets/ground/rock_face_c.jpg?inline';
import rockNormal from '../assets/ground/rock_face_n.jpg?inline';
import cliffColour from '../assets/ground/cliff_side_c.jpg?inline';
import cliffNormal from '../assets/ground/cliff_side_n.jpg?inline';
import soilColour from '../assets/ground/grass_ground_c.jpg?inline';
import soilNormal from '../assets/ground/grass_ground_n.jpg?inline';
const urls=import.meta.glob('../assets/surfaces/*.jpg',{query:'?inline',import:'default',eager:true}) as Record<string,string>;
async function decode(id:string,size:number,url=urls[`../assets/surfaces/${id}.jpg`]){
  const image=await createImageBitmap(await (await fetch(url)).blob(),{colorSpaceConversion:'none'});
  const ctx=new OffscreenCanvas(size,size).getContext('2d')!;
  ctx.translate(0,size);ctx.scale(1,-1);ctx.drawImage(image,0,0,size,size);image.close();
  return ctx.getImageData(0,0,size,size).data;
}
function finish<Tex extends T.Texture>(t:Tex){
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.anisotropy=4;
  t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
export async function loadSurfaces(){
  const names=['white_sandstone_blocks_02','castle_wall_slates','cobblestone_floor_03','rough_wood','roof_tiles','brick_wall_02'];
  const stride=768*768*4,layers=FISSURE_LAYER+1,pixels=new Uint8Array(stride*layers);
  // Rock and soil over a void use the terrain scans, not paving slabs.
  // Pack into the existing array: no extra material, sampler or draw.
  async function bed(layer:number,colour:string,normal:string){
    const [c,n]=await Promise.all([decode('',768,colour),decode('',768,normal)]);
    const o=layer*stride;
    let sum=0;
    for(let i=0;i<stride;i+=4)sum+=c[i]+c[i+1]+c[i+2];
    const mean=sum*4/stride;
    for(let i=0;i<stride;i+=4){
      pixels[o+i]=n[i];pixels[o+i+1]=n[i+1];
      pixels[o+i+2]=Math.min(255,(c[i]+c[i+1]+c[i+2])*127/mean);
      pixels[o+i+3]=255;
    }
  }
  const [fabric]=await Promise.all([decode('tailoring',512),...names.map(async(k,i)=>pixels.set(await decode(k,768),i*stride)),
    bed(KARST_LAYER,cliffColour,cliffNormal),bed(EARTH_LAYER,soilColour,soilNormal),bed(FISSURE_LAYER,rockColour,rockNormal)]);
  pixels.set(patternSheet(),WEAVE_LAYER*768*768*4);
  return {stone:finish(new T.DataArrayTexture(pixels,768,768,layers)),cloth:finish(new T.DataTexture(new Uint8Array(fabric.buffer),512,512))};
}
// Sample before the joint transform, so the weave moves with the sleeve.
export function threads(map:T.DataTexture,cloth:any,leather:any,linen:any){
  const p=positionGeometry,uv=vec2(p.x.add(p.z.mul(.67)),p.y.add(p.z.mul(.26)));
  const tex=texture(map,uv.mul(2.26)).rgb.sub(.5);
  const fall=sin(p.x.mul(47).add(p.y.mul(6)).add(sin(p.z.mul(39)))).mul(.064);
  return float(1).add(mix(tex.r,tex.b,linen).mul(.93).add(fall).mul(cloth)).add(tex.g.mul(leather).mul(.78));
}
