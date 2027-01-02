import * as T from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { attribute, bumpMap, texture, uv, vec2, vec3, normalView, smoothstep, normalViewGeometry, normalize, dot, mat3,
  modelViewMatrix, positionViewDirection, diffuseColor } from 'three/tsl';
import { NEAR_CASTER } from './shadows.ts';
import source from '../assets/character/maren.bin?url';

// Broaden the terminator on skin. Warm light travels farther under the
// surface. Only use the direct light remaining after scene shadowing.
class SkinLight extends T.PhysicalLightingModel {
  override direct(input:any,builder:T.NodeBuilder){
    const attenuation=skinChart().mul(.225).oneMinus();
    super.direct({...input,lightColor:input.lightColor.mul(attenuation)},builder);
    const {lightDirection,lightColor,reflectedLight}=input;
    const facing=dot(normalView,lightDirection);
    const wrap=facing.add(.59).div(1.59).max(0).sub(facing.max(0));
    const colour=diffuseColor.rgb.mul(vec3(.228,.177,.15));
    reflectedLight.directDiffuse.addAssign(lightColor.mul(colour).mul(wrap).mul(skinChart()));
  }
}

function skinChart(){
  const nape=uv().x.greaterThan(1250/3072).and(uv().x.lessThan(1490/3072))
    .and(uv().y.greaterThan(584/2048)).and(uv().y.lessThan(955/2048));
  const ear=uv().x.greaterThan(1824/3072).and(uv().x.lessThan(2032/3072))
    .and(uv().y.greaterThan(838/2048)).and(uv().y.lessThan(1153/2048));
  return uv().x.greaterThan(2/3).and(uv().y.lessThan(.5)).or(nape).or(ear).select(1,0);
}

// Hair uses the same shadowed light input as the rest of the world. The
// painted colour follows the strand. The reflection moves across it.
class FibreLight extends T.PhysicalLightingModel {
  override direct({lightDirection:L,lightColor,reflectedLight}:any){
    const flow=attribute('_flow','vec4');
    const along=normalize(mat3(modelViewMatrix).mul(flow.xyz.mul(2).sub(1)));
    const V=positionViewDirection,H=normalize(L.add(V));
    // The export aligns the winding of each ribbon with its comb normal.
    const facing=dot(normalViewGeometry,L);
    const access=flow.w;
    const weight=facing.mul(.78).add(.26).clamp().mul(access.mul(.8).add(.39));
    const cross=dot(along,H);
    const glint=cross.add(.075).pow2().oneMinus().max(0).pow(24);
    const soft=cross.sub(.16).pow2().oneMinus().max(0).pow(10);
    const sheen=vec3(.01,.009,.0075).mul(glint).add(vec3(.013,.010,.008).mul(soft));
    const fibre=diffuseColor.rgb;
    const through=dot(V,L).negate().max(0).pow(3).mul(access.pow2());
    const scatter=fibre.mul(vec3(.68,.45,.28)).mul(through);
    reflectedLight.directDiffuse.addAssign(lightColor.mul(fibre.mul(weight.mul(.32)).add(scatter)));
    reflectedLight.directSpecular.addAssign(lightColor.mul(sheen).mul(weight).mul(access));
  }
}

// One embedded GLB supplies both views. Only the garment spanning multiple
// joints needs skeletal skinning. The sole and palm keep their contact frames.
export async function loadTraveller(){
  const response=await fetch(source);
  const stream=response.body!.pipeThrough(new DecompressionStream('deflate'));
  const {scene}=await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'');
  return scene;
}

export async function traveller(group:T.Group,fill:any,model?:T.Group){
  const scene=model??await loadTraveller();
  const joint=(name:string)=>{
    const bone=scene.getObjectByName(name);
    if(!(bone instanceof T.Bone))throw new Error('Missing Maren joint '+name);
    return bone;
  };
  const root=joint('Pelvis'),spine=joint('Spine'),head=joint('Head'),tail=joint('Tie');
  const face=head.getObjectByName('HeadMesh');
  if(!(face instanceof T.Mesh)||face.morphTargetInfluences?.length!==5)throw new Error('Missing Maren facial targets');
  const expression=face.morphTargetInfluences;
  const map=(face.material as T.MeshStandardMaterial).map!;
  map.anisotropy=4;
  const cloth=new T.MeshStandardNodeMaterial({map,vertexColors:true,roughness:.84,side:T.DoubleSide});
  const bounce=texture(map).rgb.mul(attribute('color','vec4').rgb).mul(fill);
  cloth.emissiveNode=bounce;
  const portrait=cloth.clone();
  const disc=uv().sub(vec2(2432/3072,1152/2048)).mul(vec2(24,16));
  const iris=smoothstep(.89,.96,disc.length()).oneMinus();
  const skin=skinChart();
  portrait.setupLightingModel=()=>new SkinLight();
  // The corneal surface turns with the eye. Move the sky reflection with
  // the viewing ray and keep the iris pigment attached to the globe.
  const sky=normalViewGeometry.xy.mul(2).sub(positionViewDirection.xy);
  const glint=sky.sub(vec2(.19,.266)).mul(vec2(.87,1.16));
  const reflection=smoothstep(.01,.194,glint.length()).oneMinus();
  const secondary=smoothstep(.006,.126,sky.sub(vec2(-.115,.178)).length()).oneMinus();
  const vault=smoothstep(.05,.53,sky.y).mul(smoothstep(.48,1.1,sky.y).oneMinus());
  // Use the same horizon and lamp light as the face, including at night.
  const highlight=fill.mul(iris).mul(reflection.mul(.495).add(secondary.mul(.086)).add(vault.mul(.061)));
  const pigment=texture(map).g;
  portrait.normalNode=bumpMap(pigment,skin.mul(.000018),normalViewGeometry);
  portrait.roughnessNode=skin.mul(pigment.mul(-.065).sub(.042)).add(.84).sub(iris.mul(.25));
  portrait.emissiveNode=bounce.mul(vec3(.956,1.036,1.084)).add(highlight);
  const hair=cloth.clone();
  hair.setupLightingModel=()=>new FibreLight();
  // The root and the exposed ridge of each lock collect different amounts of skylight.
  const comb=attribute('_flow','vec4');
  const fibreAxis=normalize(mat3(modelViewMatrix).mul(comb.xyz.mul(2).sub(1)));
  const across=dot(fibreAxis,positionViewDirection).pow2().oneMinus().max(0);
  const skySheen=across.pow(6).mul(comb.w.pow2()).mul(fill);
  hair.emissiveNode=bounce.mul(comb.w.mul(.63).add(.68))
    .add(skySheen.mul(vec3(.067,.054,.042)));
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    o.material=o===face?portrait:o.geometry.hasAttribute('_flow')?hair:cloth;
    o.receiveShadow=o.castShadow=true;
    o.layers.set(NEAR_CASTER);
    // The camera follows the player. Avoid reskinning the garment on the CPU
    // to recalculate a changing bounding sphere for every pose.
    if(o instanceof T.SkinnedMesh)o.frustumCulled=false;
  });
  group.add(scene);
  const limbs=[-1,1].map(k=>{
    const s=k<0?'R':'L';
    const hand=joint('Hand'+s);
    const fingers=hand.getObjectByName(hand.name+'Mesh');
    if(!(fingers instanceof T.Mesh)||!fingers.morphTargetInfluences?.length)throw new Error('Missing finger pose');
    return {k,fingers,thigh:joint('Thigh'+s),knee:joint('Knee'+s),foot:joint('Foot'+s),
      arm:joint('Arm'+s),elbow:joint('Elbow'+s),hand};
  });
  function expressionAt(close:number,x:number,y:number,smile:number,effort:number){
    // Ease the horizontal rotation under the lid only at the end of
    // closure, where the oblique rim can otherwise cross the lid.
    expression[0]=close;
    expression[1]=x*(1-T.MathUtils.smoothstep(close,.8,1));
    expression[2]=y*(1-close);
    expression[3]=smile;expression[4]=effort;
  }
  return {root,spine,head,tail,limbs,expressionAt};
}

export type Limbs=Awaited<ReturnType<typeof traveller>>['limbs'];
