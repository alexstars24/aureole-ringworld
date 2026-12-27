// Packed scans. Each architectural sample carries its tangent normal XY and
// dye-neutral value in one fetch. Tailoring has one grain per colour channel.
import {movingLight} from './light.ts';
import * as T from 'three/webgpu';
import { patternSheet } from './weavings.ts';
import { cameraViewMatrix, cameraPosition, positionWorld, abs, fract, smoothstep, vec4, positionGeometry, texture, vec2, vec3, sin, float, mix, int, attribute, select, dFdx, dFdy, normalViewGeometry, positionView, cross, dot, max, normalize } from 'three/tsl';
import {readHerbarium} from './herbarium.ts';
import fieldSource from '../assets/surfaces/plants.bin?inline';
import spraySource from '../assets/surfaces/sprays.png?inline';
import crownSource from '../assets/surfaces/branching.png?inline';
import rockColour from '../assets/ground/rock_face_c.jpg?inline';
import rockNormal from '../assets/ground/rock_face_n.jpg?inline';
import cliffColour from '../assets/ground/cliff_side_c.jpg?inline';
import cliffNormal from '../assets/ground/cliff_side_n.jpg?inline';
import soilColour from '../assets/ground/grass_ground_c.jpg?inline';
import soilNormal from '../assets/ground/grass_ground_n.jpg?inline';

// Integrate the physical line over a pixel before it wraps. When several
// joints share a pixel, keep their mean rather than a flashing black rule.
export function seam(p:any,period:number,width:number,span:any){
  const d=abs(fract(p.div(period).add(.5)).sub(.5)).mul(period);
  const w=span.max(.00025);
  const amount=float(width).add(w).mul(.5).sub(d).div(w).clamp(0,1).min(float(width).div(w));
  return mix(amount,width/period,smoothstep(.29*period,.91*period,w));
}

// For batches whose position node already emits bent world coordinates.
// Subtract the eye before rotation: cancelling two kilometre-scale terms
// after a turn used to move a nearby tread by a fraction of a pixel.
export function stripView(){
  return cameraViewMatrix.mul(vec4(positionWorld.sub(cameraPosition),0)).xyz;
}
// Shade the covered samples of a leaf, not the entire pixel. Single-sample
// light maps still need an explicit silhouette; they have no coverage mask.
export function leafCoverage(m:T.NodeMaterial,ink:any,threshold:any,weight?:any){
  m.alphaToCoverage=true;
  m.maskShadowNode=ink.greaterThan(threshold);
  const width=threshold.min(.27);
  const coverage=ink.sub(threshold).div(width.mul(2)).add(.5).clamp(0,1);
  // Cut only the fully empty parts of the spray before shading. Retain
  // hardware sample coverage at every partial edge.
  const area=weight?coverage.mul(weight):coverage;
  m.maskNode=area.greaterThan(0);
  m.opacityNode=area;
}
export const WEAVE_LAYER=6, KARST_LAYER=7, EARTH_LAYER=8, FISSURE_LAYER=9;
export const HEARTWOOD=10, SLATE=11, REED=12, WEATHER=13, FABRICS=14, ROSE_LAYER=15, RIND=16, CAP=17, GILLS=18, SOD=19;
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
async function loadPlants(){
  const response=await fetch(fieldSource);
  const stream=response.body!.pipeThrough(new DecompressionStream('deflate'));
  return readHerbarium(new Uint8Array(await new Response(stream).arrayBuffer()));
}
async function decodeLayers(source:string){
  const bitmap=await createImageBitmap(await (await fetch(source)).blob(),{colorSpaceConversion:'none'});
  const {width,height}=bitmap;
  const ctx=new OffscreenCanvas(width,height).getContext('2d')!;
  ctx.drawImage(bitmap,0,0);bitmap.close();
  return ctx.getImageData(0,0,width,height).data;
}
export async function loadSurfaces(){
  const names=['white_sandstone_blocks_02','castle_wall_slates','cobblestone_floor_03','rough_wood','roof_tiles','brick_wall_02'];
  const stride=768*768*4,layers=SOD+1,pixels=new Uint8Array(stride*layers);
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
  const finishes=['heartwood','split_slate','bound_reed','rainwash','tailoring','west_light','rind','cap_skin','gill_fan','cut_sod'];
  const [fabric,crowns,plants,sprays]=await Promise.all([
    decode('tailoring',512),decodeLayers(crownSource),loadPlants(),decodeLayers(spraySource),
    ...finishes.map(async(k,i)=>pixels.set(await decode(k,768),(HEARTWOOD+i)*stride)),
    ...names.map(async(k,i)=>pixels.set(await decode(k,768),i*stride)),
    bed(KARST_LAYER,cliffColour,cliffNormal),bed(EARTH_LAYER,soilColour,soilNormal),bed(FISSURE_LAYER,rockColour,rockNormal)]);
  pixels.set(patternSheet(),WEAVE_LAYER*768*768*4);
  return {crowns,plants,sprays,stone:finish(new T.DataArrayTexture(pixels,768,768,layers)),cloth:finish(new T.DataTexture(new Uint8Array(fabric.buffer),512,512))};
}
// Sample before the joint transform, so the weave moves with the sleeve.
export function threads(map:T.DataTexture,cloth:any,leather:any,linen:any){
  const p=positionGeometry,uv=vec2(p.x.add(p.z.mul(.67)),p.y.add(p.z.mul(.26)));
  const tex=texture(map,uv.mul(2.26)).rgb.sub(.5);
  const fall=sin(p.x.mul(47).add(p.y.mul(6)).add(sin(p.z.mul(39)))).mul(.064);
  return float(1).add(mix(tex.r,tex.b,linen).mul(.93).add(fall).mul(cloth)).add(tex.g.mul(leather).mul(.78));
}

// Cotangent frame from metre coordinates, including mirrored courses.
// Avoid normalising a singular mapping (the point of a fan or a cap).
export function reliefNormal(du:any,dv:any,tilt:any,N:any=normalViewGeometry){
  const dx=cross(dFdy(positionView),N),dy=cross(N,dFdx(positionView));
  const u=dx.mul(du.x).add(dy.mul(dv.x)),v=dx.mul(du.y).add(dy.mul(dv.y));
  const norm=max(dot(u,u),dot(v,v)).max(1e-13).sqrt();
  return normalize(N.add(u.mul(tilt.x).add(v.mul(tilt.y)).div(norm)));
}

// Fixed to the cut piece, including when an oar pivots or a shutter
// slides. Use the same oak, ageing and roughness on both moving kits.
export function movingFinish(map:T.DataArrayTexture,side:T.Side){
  const material=new T.MeshStandardNodeMaterial({vertexColors:true,side});
  const cut=attribute('skin','vec3'),xy=cut.xy,wear=texture(map,xy.mul(vec2(.23,.56))).depth(int(WEATHER));
  const metal=cut.z.lessThan(0),fabric=cut.z.equal(0);
  const scan=texture(map,xy).depth(int(select(fabric,FABRICS,HEARTWOOD)));
  const stain=wear.r.sub(.5),value=scan.b.sub(.5);
  const colour=select(metal,mix(vec3(.713,.82,.864),vec3(1.05,.99,.876),wear.g),
    vec3(value.mul(select(fabric,.79,1.535)).add(1).clamp(.39,1.47))).mul(stain.mul(.326).add(1));
  material.normalNode=reliefNormal(dFdx(xy),dFdy(xy),scan.rg.sub(.5).mul(cut.z.max(0)));
  material.colorNode=colour;
  material.roughnessNode=select(metal,stain.mul(.18).add(.44),float(.79).sub(value.mul(.29)));
  material.metalnessNode=select(metal,.56,0);
  material.emissiveNode=attribute('color','vec3').mul(colour).mul(movingLight());
  return material;
}
