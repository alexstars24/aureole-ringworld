// Independent eye and sun lists. A tree behind the shoulder can still throw a
// shadow into the street. Keep one static vertex/index buffer and one material.
import * as T from 'three/webgpu';
import { R } from '../ring/const.ts';
import { NEAR_CASTER, SUN_NEAR, SUN_MID } from './shadows.ts';
export function visibleInstances(scene:T.Scene,source:T.InstancedBufferGeometry,mat:T.Material,layer:number,first:string,second:string){
  const caster=new T.Mesh(source,mat);caster.layers.set(layer===NEAR_CASTER?SUN_NEAR:SUN_MID);
  caster.castShadow=true;caster.frustumCulled=false;scene.add(caster);
  const geo=new T.InstancedBufferGeometry();geo.setIndex(source.index);
  for(const [key,attr] of Object.entries(source.attributes))geo.setAttribute(key,attr);
  const mesh=new T.Mesh(geo,mat);mesh.layers.set(layer);mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh);
  const input=source.getAttribute(first).array,input2=source.getAttribute(second).array;
  const sphere=new T.Sphere(),isTree=first==='ti';
  // Fixed bindings for the life of the world. Each new population invalidates
  // even unused slots: the first thing seen after an empty frame may be index 0.
  const bounds=new Float32Array(input.length),seen=new Int32Array(input.length/4);
  const a=new T.InstancedBufferAttribute(new Float32Array(input.length),4);
  const b=new T.InstancedBufferAttribute(new Float32Array(input2.length),4);
  geo.setAttribute(first,a);geo.setAttribute(second,b);
  function populate(){
    const count=source.instanceCount;seen.fill(-1,0,count);
    for(let j=0;j<count*4;j+=4){
      const angle=input[j]/R,h=input[j+3],radius=R-input[j+2]-(isTree?h*.45:0);
      bounds[j]=radius*Math.sin(angle);bounds[j+1]=-radius*Math.cos(angle);bounds[j+2]=input[j+1];
      bounds[j+3]=.4+h*(isTree?1.32:1.63);
    }
  }
  function trim(frustum:T.Frustum){
    let n=0,start=Infinity,end=0;
    for(let i=0;i<source.instanceCount;i++){
      const j=i*4;sphere.center.fromArray(bounds,j);sphere.radius=bounds[j+3];
      if(!frustum.intersectsSphere(sphere))continue;
      if(seen[n]!==i){
        start=Math.min(start,n*4);end=n*4+4;seen[n]=i;
        for(let k=0;k<4;k++){a.array[n*4+k]=input[j+k];b.array[n*4+k]=input2[j+k];}
      }
      n++;
    }
    if(end)for(const attr of [a,b]){attr.clearUpdateRanges();attr.addUpdateRange(start,end-start);attr.needsUpdate=true;}
    geo.instanceCount=n;mesh.visible=n>0;
  }
  return {populate,trim};
}
