import * as T from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { attribute, bumpMap, texture, uv, vec2, vec3, normalView, smoothstep, normalViewGeometry, normalize, dot, mat3,
  modelViewMatrix, positionViewDirection, diffuseColor, uniform, positionGeometry, positionLocal } from 'three/tsl';
import { NEAR_CASTER } from './shadows.ts';
import source from '../assets/character/maren.bin?url';

// Broaden the terminator on skin. Warm light travels farther under the
// surface. Only use the direct light remaining after scene shadowing.
class SkinLight extends T.PhysicalLightingModel {
  override direct(input:any,builder:T.NodeBuilder){
    super.direct(input,builder);
    const {lightDirection,lightColor,reflectedLight}=input;
    const facing=dot(normalView,lightDirection);
    const wrap=facing.add(.43).div(1.43).max(0).sub(facing.max(0));
    const colour=diffuseColor.rgb.mul(vec3(.254,.175,.131));
    reflectedLight.directDiffuse.addAssign(lightColor.mul(colour).mul(wrap).mul(skinChart()));
  }
}

function skinChart(){
  const front=uv().x.greaterThan(.667).and(uv().y.lessThan(.5));
  const sides=uv().x.lessThan(.46).and(uv().y.greaterThan(.58));
  return front.or(sides).select(1,0);
}

// Hair uses the same shadowed light input as the rest of the world. The
// painted colour follows the strand. The reflection moves across it.
class FibreLight extends T.PhysicalLightingModel {
  override direct({lightDirection:L,lightColor,reflectedLight}:any){
    const flow=attribute('_flow','vec4');
    const along=normalize(mat3(modelViewMatrix).mul(flow.xyz.mul(2).sub(1)));
    const V=positionViewDirection,H=normalize(L.add(V));
    // Double-sided ribbons have outward comb normals, independent of winding.
    const facing=dot(normalViewGeometry,L);
    const access=flow.w;
    const weight=facing.mul(.68).add(.32).clamp().mul(access.mul(.8).add(.39));
    const cross=dot(along,H);
    const glint=cross.add(.075).pow2().oneMinus().max(0).pow(34);
    const soft=cross.sub(.16).pow2().oneMinus().max(0).pow(10);
    const sheen=vec3(.023,.021,.019).mul(glint).add(vec3(.021,.015,.009).mul(soft));
    const fibre=diffuseColor.rgb;
    const through=dot(V,L).negate().max(0).pow(3).mul(access.pow2());
    const scatter=fibre.mul(vec3(.68,.45,.28)).mul(through);
    reflectedLight.directDiffuse.addAssign(lightColor.mul(fibre.mul(weight.mul(.26)).add(scatter)));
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
  const glint=sky.sub(vec2(-.24,.21)).mul(vec2(.86,1.16));
  const reflection=smoothstep(.045,.208,glint.length()).oneMinus();
  const vault=smoothstep(.04,.46,sky.y).mul(smoothstep(.48,1.1,sky.y).oneMinus());
  // Use the same horizon and lamp light as the face, including at night.
  const highlight=fill.mul(iris).mul(reflection.mul(.94).add(vault.mul(.078)));
  const pigment=texture(map).g;
  portrait.normalNode=bumpMap(pigment,skin.mul(.00029),normalViewGeometry);
  portrait.roughnessNode=skin.mul(pigment.mul(-.18).sub(.142)).add(.84).sub(iris.mul(.485));
  portrait.emissiveNode=bounce.mul(vec3(.97,1,1.03)).add(highlight);
  const hair=cloth.clone();
  hair.setupLightingModel=()=>new FibreLight();
  // In head space only the two locks in front of the ears reach this
  // low. The ponytail has its own origin at the tie, behind this mask.
  const drift=uniform(new T.Vector3());
  const loose=smoothstep(.024,.061,positionGeometry.z)
    .mul(smoothstep(.003,.111,positionGeometry.y).oneMinus());
  hair.positionNode=positionLocal.add(drift.mul(loose));
  hair.emissiveNode=bounce.mul(vec3(.92,1,1.1));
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
  return {root,spine,head,tail,limbs,expressionAt,drift:drift.value};
}

export type Limbs=Awaited<ReturnType<typeof traveller>>['limbs'];
