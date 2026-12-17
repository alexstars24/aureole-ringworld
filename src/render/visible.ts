// Independent lists for the eye and the local sun. Population and curved
// bounds are shared. Only the middle-distance sun needs the whole stand.
import * as T from 'three/webgpu';
import { R } from '../ring/const.ts';
import { NEAR_CASTER, SUN_NEAR, SUN_MID } from './shadows.ts';
export function visibleInstances(scene:T.Scene,source:T.InstancedBufferGeometry,mat:T.Material,layer:number,first:string,second:string,
  closer?:{cuts:T.InstancedBufferGeometry[];bands:readonly number[]},mid:'stand'|'proxy'|'column'='stand'){
  if(mid==='stand'||layer===NEAR_CASTER){
    const caster=new T.Mesh(source,mat);caster.layers.set(layer===NEAR_CASTER?SUN_NEAR:SUN_MID);
    caster.castShadow=true;caster.frustumCulled=false;scene.add(caster);
  }
  const input=source.getAttribute(first).array,input2=source.getAttribute(second).array;
  const sphere=new T.Sphere(),upright=first==='ti'||first==='bi',bounds=new Float32Array(input.length);
  // The sun always uses the parent cut. Only the eye needs extra facets.
  const split=closer?new Uint8Array(input.length/4):null;
  function view(shadow=0,base=source,level=0){
    const seen=new Int32Array(input.length/4);
    const geo=new T.InstancedBufferGeometry();geo.setIndex(base.index);
    for(const [key,attr] of Object.entries(base.attributes))geo.setAttribute(key,attr);
    const mesh=new T.Mesh(geo,mat);mesh.layers.set(shadow||layer);mesh.frustumCulled=false;mesh.receiveShadow=!shadow;mesh.castShadow=!!shadow;scene.add(mesh);
    const a=new T.InstancedBufferAttribute(new Float32Array(input.length),4);
    const b=new T.InstancedBufferAttribute(new Float32Array(input2.length),4);
    geo.setAttribute(first,a);geo.setAttribute(second,b);
    function trim(frustum:T.Frustum){
      let n=0,start=Infinity,end=0;
      for(let i=0;i<source.instanceCount;i++){
        if(!shadow&&split&&split[i]!==level)continue;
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
    return {seen,trim};
  }
  const eyes=[view(),...(closer?.cuts.map((q,i)=>view(0,q,i+1))??[])];
  const near=layer===NEAR_CASTER?null:view(SUN_NEAR);
  const middle=mid==='column'?view(SUN_MID):null;
  function populate(){
    const count=source.instanceCount;
    for(const a of eyes)a.seen.fill(-1,0,count);
    near?.seen.fill(-1,0,count);middle?.seen.fill(-1,0,count);
    for(let j=0;j<count*4;j+=4){
      const angle=input[j]/R,h=input[j+3],radius=R-input[j+2]-(upright?h*.45:0);
      bounds[j]=radius*Math.sin(angle);bounds[j+1]=-radius*Math.cos(angle);bounds[j+2]=input[j+1];
      bounds[j+3]=.4+h*(upright?1.32:1.63);
    }
  }
  return {populate,trim(frustum:T.Frustum,column?:T.Frustum,camera?:T.Vector3,midColumn?:T.Frustum,zoom=1){
    if(closer&&camera&&split)for(let i=0;i<source.instanceCount;i++){
      const j=i*4,x=camera.x-bounds[j],y=camera.y-bounds[j+1],z=camera.z-bounds[j+2];
      const d2=x*x+y*y+z*z,r=input[j+3]*zoom;
      let level=0;
      for(const band of closer.bands){
        if(d2>=r*r*band*band)break;
        level++;
      }
      split[i]=level;
    }
    for(const eye of eyes)eye.trim(frustum);
    if(column)near?.trim(column);
    if(midColumn)middle?.trim(midColumn);
  }};
}
