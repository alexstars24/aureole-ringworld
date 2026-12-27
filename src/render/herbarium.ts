// Blender's Y-up strip export. One immutable vertex/index set per cut;
// instance attributes, shadows and the camera use the existing stand batches.
import * as T from 'three/webgpu';
import type {Limb,Joint} from '../game/scenery.ts';
import {forms,profile} from '../ring/stands.ts';
import {foliageLayers} from './tree-model.ts';
import {projections} from './branching.ts';

export const sprayStart=foliageLayers+projections*forms.length;
export const specimens=['Bower','Spire','Canopy','Briar','Hart','Tuft'] as const;
export type Specimen=typeof specimens[number];
export type Library=Record<Specimen,T.InstancedBufferGeometry[]>;
export function treeSpecimen(form:number){
  switch(profile(form)){
    case 0:case 2:return 'Spire';
    case 4:case 6:return 'Bower';
    case 7:return 'Canopy';
  }
}

// Format RW05: six named triples of indexed cuts. Only walking trees carry
// collision joints. All distances use the walking plant's physical scale.
export function readHerbarium(bytes:Uint8Array):Library {
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const library={} as Library;
  let at=0;
  const decoder=new TextDecoder();
  const chars=(n:number)=>{
    const text=decoder.decode(bytes.subarray(at,at+n)).trim();
    at+=n;
    return text;
  };
  if(chars(4)!=='RW05')throw Error('Unsupported plant library');
  const joint=(offset:number,trunk:boolean):Joint=>({
    x:data.getFloat32(offset,true),y:data.getFloat32(offset+4,true),
    z:data.getFloat32(offset+8,true),r:data.getFloat32(offset+12,true),fixed:false,trunk
  });
  for(const name of specimens){
    if(chars(8)!==name)throw Error('Plant record missing: '+name);
    library[name]=[];
    for(let level=0;level<3;level++){
      const n=data.getUint32(at,true),count=data.getUint32(at+4,true)*3,rods=data.getUint32(at+8,true);
      at+=12;
      const stride=level<2?21:15;
      if(!n||n>65535||!count||at+n*stride+count*2+33*rods>bytes.length)throw Error('Invalid cut '+name);
      const pos=new Float32Array(n*3),normal=new Float32Array(n*3),colour=new Float32Array(n*3);
      const uv=new Float32Array(n*4),indices=new Uint16Array(count);
      const shift=new Float32Array(n*3);
      for(let i=0;i<n;i++,at+=stride){
        const layer=bytes[at+9],tone=bytes[at+10]/255;
        if(layer>8)throw Error('Invalid leaf layer');
        for(let j=0;j<3;j++){
          pos[3*i+j]=data.getInt16(at+j*2,true)/20000;
          normal[3*i+j]=data.getInt8(at+6+j)/127;
          if(level<2)shift[3*i+j]=data.getInt16(at+15+2*j,true)/30000;
          colour[3*i+j]=tone*(layer ? .55 : j===0 ? .171 : j===1 ? .115 : .076);
        }
        uv[i*4]=data.getInt16(at+11,true)/4096;
        uv[i*4+1]=data.getInt16(at+13,true)/4096;
        uv[i*4+2]=layer?sprayStart+layer:0;
        uv[i*4+3]=2+level; // carried by a common bending centreline
      }
      for(let i=0;i<count;i++,at+=2){
        indices[i]=data.getUint16(at,true);
        if(indices[i]>=n)throw Error('Bad plant index');
      }
      const wood:Limb[]=[];
      for(let i=0;i<rods;i++,at+=33){
        const trunk=!!bytes[at+32];
        wood.push([joint(at,trunk),joint(at+16,trunk)]);
      }
      const geo=new T.InstancedBufferGeometry();
      geo.name=name+'_'+level;
      geo.setAttribute('position',new T.BufferAttribute(pos,3));
      geo.setAttribute('branchStep',new T.BufferAttribute(shift,3));
      geo.setAttribute('normal',new T.BufferAttribute(normal,3));
      geo.setAttribute('vcol',new T.BufferAttribute(colour,3));
      geo.setAttribute('uvc',new T.BufferAttribute(uv,4));
      geo.setIndex(new T.BufferAttribute(indices,1));
      // Conservative radii around 45% height, including tilt, crown flare,
      // tip motion and the common sun proxy. Width is instance-specific.
      if(name==='Spire')geo.userData.envelope={vertical:.61,radial:.60,lean:.17};
      if(name==='Bower')geo.userData.envelope={vertical:.62,radial:.76,lean:.19};
      if(name==='Canopy')geo.userData.envelope={vertical:.62,radial:.81,lean:.19};
      geo.userData.wood=wood;
      library[name].push(geo);
    }
  }
  if(at!==bytes.length)throw Error('Unexpected trailing plant data');
  return library;
}
