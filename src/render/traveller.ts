import * as T from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { attribute, texture, uv, vec2, vec3, normalView, smoothstep } from 'three/tsl';
import { NEAR_CASTER } from './shadows.ts';
import source from '../assets/character/maren.bin?url';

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
  if(!(face instanceof T.Mesh)||!face.morphTargetInfluences?.length)throw new Error('Missing Maren eyelids');
  const eyelids=face.morphTargetInfluences;
  const map=(face.material as T.MeshStandardMaterial).map!;
  map.anisotropy=4;
  const cloth=new T.MeshStandardNodeMaterial({map,vertexColors:true,roughness:.84,side:T.DoubleSide});
  const bounce=texture(map).rgb.mul(attribute('color','vec4').rgb).mul(fill);
  cloth.emissiveNode=bounce;
  // The iris is a recessed disc. Its normals follow the corneal bulge,
  // so a small reflection of the sky moves with the view, even in shade.
  const portrait=cloth.clone();
  const disc=uv().sub(vec2(2432/3072,1152/2048)).mul(vec2(24,16));
  const radius=disc.length();
  const iris=smoothstep(.89,.96,radius).oneMinus();
  const reflection=smoothstep(.054,.215,disc.sub(vec2(-.31,-.31)).add(normalView.xy.mul(vec2(1.1,-1.1))).length()).oneMinus();
  portrait.roughnessNode=iris.mul(-.48).add(.81);
  portrait.emissiveNode=bounce.add(fill.add(vec3(.36,.39,.43)).mul(iris).mul(reflection));
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    o.material=o===face?portrait:cloth;
    o.receiveShadow=o.castShadow=true;
    o.layers.set(NEAR_CASTER);
    // The camera follows the player. Avoid reskinning the garment on the CPU
    // to recalculate a changing bounding sphere for every pose.
    if(o instanceof T.SkinnedMesh)o.frustumCulled=false;
  });
  group.add(scene);
  const limbs=[-1,1].map(k=>{
    const s=k<0?'R':'L';
    return {k,thigh:joint('Thigh'+s),knee:joint('Knee'+s),foot:joint('Foot'+s),
      arm:joint('Arm'+s),elbow:joint('Elbow'+s),hand:joint('Hand'+s)};
  });
  function blink(amount:number){eyelids[0]=amount;}
  return {root,spine,head,tail,limbs,blink};
}

export type Limbs=Awaited<ReturnType<typeof traveller>>['limbs'];
