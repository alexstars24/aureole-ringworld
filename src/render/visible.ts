// Independent lists for the eye and the local sun. Population and curved
// bounds are shared. Only the middle-distance sun needs the whole stand.
import * as T from 'three/webgpu';
import { R } from '../ring/const.ts';
import { NEAR_CASTER, SUN_NEAR, SUN_MID } from './shadows.ts';
export function visibleInstances(scene:T.Scene,source:T.InstancedBufferGeometry,mat:T.Material,layer:number,first:string,second:string,
  closer?:{cuts:T.InstancedBufferGeometry[];bands:readonly number[];caster?:T.InstancedBufferGeometry;active?:(s:number,z:number,size:number,h:number)=>boolean},mid:'stand'|'proxy'|'column'='stand'){
  if(mid==='stand'){
    const caster=new T.Mesh(source,mat);caster.layers.set(layer===NEAR_CASTER?SUN_NEAR:SUN_MID);
    caster.castShadow=true;caster.frustumCulled=false;scene.add(caster);
  }
  const input=source.getAttribute(first).array,input2=source.getAttribute(second).array;
  const sphere=new T.Sphere(),upright=first==='ti'||first==='bi',bounds=new Float32Array(input.length);
  function view(shadow=0,base=source){
    const seen=new Int32Array(input.length/4).fill(-1);
    const geo=new T.InstancedBufferGeometry();geo.setIndex(base.index);
    for(const [key,attr] of Object.entries(base.attributes))geo.setAttribute(key,attr);
    const mesh=new T.Mesh(geo,mat);mesh.name=base.name;mesh.layers.set(shadow||layer);mesh.frustumCulled=false;mesh.receiveShadow=!shadow;mesh.castShadow=!!shadow;scene.add(mesh);
    const a=new T.InstancedBufferAttribute(new Float32Array(input.length),4);
    const b=new T.InstancedBufferAttribute(new Float32Array(input2.length),4);
    geo.setAttribute(first,a);geo.setAttribute(second,b);
    let n=0,start=Infinity,end=0;
    function append(i:number){
      if(seen[n]!==i){
        // A new survey invalidates indices, not necessarily the packed
        // values. Keep unchanged prefixes and suffixes on the GPU.
        seen[n]=i;
        for(let k=0;k<4;k++){
          const dst=n*4+k,src=i*4+k;
          if(a.array[dst]===input[src]&&b.array[dst]===input2[src])continue;
          start=Math.min(start,n*4);end=n*4+4;
          a.array[dst]=input[src];b.array[dst]=input2[src];
        }
      }
      n++;
    }
    function submit(){
      if(end)for(const attr of [a,b]){attr.clearUpdateRanges();attr.addUpdateRange(start,end-start);attr.needsUpdate=true;}
      geo.instanceCount=n;mesh.visible=n>0;
      n=end=0;start=Infinity;
    }
    return {seen,append,submit};
  }
  const eyes=[view(),...(closer?.cuts.map(q=>view(0,q))??[])];
  // A small stand can cast directly from its one source. A tree with
  // a separate distant proxy only needs its near cut inside the beam.
  const near=layer===NEAR_CASTER&&mid==='stand'?null:view(SUN_NEAR,closer?.caster);
  const middle=mid==='column'?view(SUN_MID,closer?.caster):null;
  // All cuts and the caster must fit. The former 1.32-height sphere
  // included several rows behind the eye in tall conifer stands.
  const envelope=source.userData.envelope;
  function populate(){
    const count=source.instanceCount;
    for(const a of eyes)a.seen.fill(-1,0,count);
    near?.seen.fill(-1,0,count);middle?.seen.fill(-1,0,count);
    for(let j=0;j<count*4;j+=4){
      const angle=input[j]/R,h=input[j+3],radius=R-input[j+2]-(upright?h*.45:0);
      bounds[j]=radius*Math.sin(angle);bounds[j+1]=-radius*Math.cos(angle);bounds[j+2]=input[j+1];
      const width=input2[j+1];
      const factor=envelope?Math.hypot(envelope.vertical,envelope.radial*width+envelope.lean):upright?1.32:1.63;
      bounds[j+3]=.4+h*factor;
    }
  }
  return {populate,trim(frustum:T.Frustum|null,column?:T.Frustum,camera?:T.Vector3,midColumn?:T.Frustum,zoom=1){
    if(!frustum&&!(near&&column)&&!(middle&&midColumn))return;
    // Scan each population once. Shadows use the parent regardless
    // of where the viewer is looking. Only visible objects need a cut.
    for(let i=0;i<source.instanceCount;i++){
      const j=i*4;
      if(closer?.active&&!closer.active(input[j],input[j+1],input[j+3],input[j+2]))continue;
      sphere.center.fromArray(bounds,j);sphere.radius=bounds[j+3];
      if(near&&column?.intersectsSphere(sphere))near.append(i);
      if(middle&&midColumn?.intersectsSphere(sphere))middle.append(i);
      if(!frustum?.intersectsSphere(sphere))continue;
      let level=0;
      if(closer&&camera){
        const d2=camera.distanceToSquared(sphere.center),r=input[j+3]*zoom;
        for(const band of closer.bands){
          if(d2>=r*r*band*band)break;
          level++;
        }
      }
      eyes[level].append(i);
    }
    if(frustum)for(const eye of eyes)eye.submit();
    if(column)near?.submit();
    if(midColumn)middle?.submit();
  }};
}
