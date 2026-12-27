// One survey for construction, planted roots, the sward and distant ground.
import * as THREE from 'three/webgpu';
import {Fn,If,abs,dFdx,dFdy,float,fract,instancedArray,int,length,max,mix,select,
  smoothstep,step,texture,uint,uniformArray,vec2,vec4} from 'three/tsl';
import {DX,HW,NX,NZ} from '../ring/const.ts';
import {longFields} from '../ring/fields.ts';
import {REGION_LEN} from '../ring/regions.ts';
import {towpath} from '../ring/trails.ts';
import {MASK,type Village} from '../ring/villages.ts';

export function createLandUse(villages:readonly Village[],crofts:ReturnType<typeof longFields>){
  const NV = Math.max(1, villages.length);
  // A crop is area, not a nearest byte ID. The same mip chain supplies
  // individual roots, the top of the sward and distant ground. Pack
  // wheat, leaf and tilth into RGB; alpha is their combined coverage.
  const size=MASK*MASK;
  const vData=new Uint8Array(size*4*(2*NV+1));
  const sow=(i:number,code:number,weight:number)=>{
    if(!weight)return;
    vData[4*i+(code>>6)-1]=weight;
    vData[4*i+3]=weight;
  };
  villages.forEach((v,k)=>{
    const offset=k*size;
    vData.set(v.mask,4*offset);
    for(let i=0;i<size;i++){
      const code=v.mask[i*4+2];
      if(!code)continue;
      vData[4*(offset+i)+2]=255;
      sow((NV+1+k)*size+i,code,255);
    }
  });
  for(let y=0;y<NZ;y++)for(let x=0;x<crofts.width;x++){
    const src=2*(y*crofts.width+x);
    sow(NV*size+y*MASK+x,crofts.data[src+1],crofts.data[src]);
  }
  const villTex = new THREE.DataArrayTexture(vData, MASK, MASK, 2*NV+1);
  villTex.format = THREE.RGBAFormat; villTex.type = THREE.UnsignedByteType; villTex.colorSpace = THREE.NoColorSpace;
  villTex.wrapS = villTex.wrapT = THREE.ClampToEdgeWrapping; villTex.magFilter = THREE.LinearFilter; villTex.minFilter = THREE.LinearMipmapLinearFilter; villTex.generateMipmaps = true; villTex.needsUpdate = true;
  const roadLine=instancedArray(towpath,'float').toReadOnly();
  const uVill = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(villages[k].site.s, villages[k].site.z, villages[k].half, villages[k].style.wallPat) : new THREE.Vector4(0, 0, 1, 0)), 'vec4');
  const uRoofC = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(...villages[k].style.roof, 0) : new THREE.Vector4()), 'vec4');
  const uPathC = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(...villages[k].style.path, 0) : new THREE.Vector4()), 'vec4');
  const roadCentre=(s:any)=>{
    const x=s.div(DX).sub(.5),index=uint(x.floor().add(NX)).mod(uint(NX));
    return mix(roadLine.element(index),roadLine.element(index.add(uint(1)).mod(uint(NX))),fract(x));
  };
  /** village ground at strip (s, z): { m: path, yard, field, roof; plots: crop areas } */
  const villageAt = (s: any, z: any, lod = false, crops=true) => {
    const vi = s.div(REGION_LEN).floor().add(NV).mod(NV), ii = int(vi);
    const P = (uVill as any).element(ii);
    const uv = vec2(s.sub(P.x), z.sub(P.y)).div(P.z.mul(2)).add(0.5);
    const inside = step(0.0, uv.x).mul(step(uv.x, 1.0)).mul(step(0.0, uv.y)).mul(step(uv.y, 1.0));
    // A village occupies only part of its district. Do not sample
    // the edge texel across the remaining kilometres (including on
    // the grass sheet). Take the derivatives before either branch.
    const footprint=lod?null:vec4(dFdx(vec2(s,z)),dFdy(vec2(s,z)));
    const sample=(coord:any,layer:any,metres:any,active:any)=>Fn(()=>{
      const value=vec4(0).toVar();
      if(footprint)footprint.toConst();
      If(active,()=>{
        const t=texture(villTex,coord).depth(layer);
        value.assign(footprint?t.grad(footprint.xy.div(metres),footprint.zw.div(metres)):t.level(float(0)));
      });
      return value;
    })();
    const base=sample(uv,ii,P.z.mul(2),inside.greaterThan(0));
    // Same half-cell origin and seam as roadAt().
    const pathZ=roadCentre(s);
    // Integrate the four-metre strip across the projected pixel. At
    // grazing angles a single sample would toggle a whole distant lane.
    const delta=z.sub(pathZ);
    const width=lod?float(.65):max(.65,abs(dFdx(delta)).add(abs(dFdy(delta))).mul(.5));
    const road=smoothstep(width.negate(),width,delta.add(2))
      .sub(smoothstep(width.negate(),width,delta.sub(2)));
    const fieldUV=vec2(s.sub(crofts.start),z.add(HW)).div(DX*MASK);
    const onFarm=s.greaterThan(crofts.start).and(s.lessThan(crofts.start+crofts.width*DX));
    const valley=sample(fieldUV,int(NV),DX*MASK,onFarm);
    const gardens=sample(uv,ii.add(int(NV+1)),P.z.mul(2),base.b.greaterThan(0));
    // Shape the metre-scale verge only while it is resolved. At
    // distance retain area, even when a pixel straddles two fields.
    const raw=valley.a;
    const resolved=footprint?float(1).sub(smoothstep(.8,6,
      max(length(footprint.xy),length(footprint.zw)))):float(1);
    const vergeArea=mix(raw,smoothstep(.29,.71,raw),resolved);
    const m=vec4(max(base.r,road),base.g,crops?max(base.b,vergeArea):base.b,base.a);
    const fields=select(vergeArea.greaterThan(base.b),valley.rgb.mul(vergeArea.div(raw.max(.001))),gardens.rgb);
    // The wider footprint sees the path shoulder and connected
    // gardens, not merely the stamped soil under the blades.
    const verge=texture(villTex,uv).depth(ii).level(float(3.6)).mul(inside);
    const tended=smoothstep(.045,.38,max(base.g,max(verge.g,verge.r.mul(.81))))
      .max(smoothstep(4.4,2.25,abs(delta)).mul(.63));
    return { m, localPath:base.r, plots:fields, pathZ,tended, masonry:P.w.lessThan(3).or(inside.lessThan(.5)), rc: (uRoofC as any).element(ii).xyz };
  };
  // The stone on the road changes with the nearest quarries, not at
  // a district line. The two banks also meet through the last district.
  const pathColour=(s:any)=>{
    const t=s.div(REGION_LEN).add(.5),b=t.floor();
    const path=(i:any)=>(uPathC as any).element(int(i.mod(NV))).xyz;
    return mix(path(b.add(NV-1)),path(b),smoothstep(.39,.61,t.sub(b)));
  };
  return {villTex,villageAt,pathColour};
}
