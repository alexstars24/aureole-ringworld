// Bedload travels in lenses, not as an even spacing of loose props.
// The same four-metre survey cells as pondweed own the close relief.
// These embedded stones are smaller than a walking step.
import * as T from 'three/webgpu';
import {attribute,positionGeometry,normalGeometry,cos,sin,vec2,vec3,normalize,texture,int,
  transformNormalToView,length,smoothstep,varying,float} from 'three/tsl';
import {bedWindow,wetCell} from './bed-window.ts';
import {NEAR_CASTER} from './shadows.ts';
import {HW,DX,NX} from '../ring/const.ts';
import {wrap} from '../ring/country.ts';
import {hash,mulberry,ss} from '../ring/noise.ts';
import {shingleAt} from '../ring/sediment.ts';
import {sampleField,type WorldData} from '../ring/field.ts';
import type {Masonry} from '../ring/masonry.ts';
import {ambient} from './light.ts';

type Floor=Pick<WorldData,'height'|'water'>;
type Emit=(s:number,h:number,z:number,r:number,a:number,width:number,rise:number,dye:number)=>void;
const limit=12;
export function bedload(world:Floor,x:number,y:number,emit:Emit,surface:Uint8Array){
  const i=((x%NX)+NX)%NX;
  const random=mulberry(hash(i,y,9723));
  const s=DX*(i+random()),z=DX*(y+random());
  if(Math.abs(z)>HW-3)return;
  const bed=(u:number,v:number)=>sampleField(world.height,u,v);
  const depth=sampleField(world.water,s,z)-bed(s,z);
  if(depth<-.64||depth>12)return;
  const gx=bed(s+.5,z)-bed(s-.5,z),gz=bed(s,z+.5)-bed(s,z-.5);
  const grade=Math.hypot(gx,gz);
  const coarse=shingleAt(surface,s,z);
  if(grade>.52||random()>(.09+.91*Math.sqrt(coarse))*ss(12,4,depth))return;
  const turn=Math.atan2(gx,-gz),c=Math.cos(turn),d=Math.sin(turn);
  // A bar follows a contour. Coarser beds hold broad plates, while
  // small fragments trail off across the slope. The cell budget is fixed.
  // Some lenses are exposed laminae rather than loose pebbles.
  // Spread across the contour without raising a new collision step.
  const plate=ss(.2,.85,depth)*ss(.18,.72,coarse)*ss(.41,.11,grade);
  const scale=(.085+.16*coarse+.31*plate)*(.74+.26*random()),dye=random();
  const count=3+Math.floor((coarse*.61+random()*.39)*(limit-2));
  const phase=random()*Math.PI*2;
  for(let j=0;j<Math.min(limit,count);j++){
    const a=phase+j*2.4+random()*.42,span=Math.sqrt(j)*scale;
    const along=span*Math.cos(a)*2.62,across=span*Math.sin(a)*1.46;
    const u=wrap(s+c*along-d*across),v=z+d*along+c*across;
    const h=bed(u,v),r=scale*(.68+.32*random())/(1+j*.077);
    const rise=Math.min(.168,r*(.43+.31*random()));
    if(Math.abs(v)>=HW||sampleField(world.water,u,v)-h<-.66)continue;
    const low=Math.min(bed(u+r,v),bed(u-r,v),bed(u,v+r),bed(u,v-r));
    if(h-low>rise*.81)continue;
    emit(u,(h+low)*.5,v,r,turn+(random()-.5)*1.37,r*(.57+random()*.36),rise,dye*.62+.38*random());
  }
}

export type StoneContext={bend:any;frame:any;uSun:any;uSunE:any;shadowFn:any;uCamPos:any;ground:T.DataArrayTexture;rock:number;mean:number[]};
export function bedStones(scene:T.Scene,masonry:Masonry,seat:(s:number,z:number)=>number,C:StoneContext,
  world:Floor,surface:Uint8Array){
  const g=new T.InstancedBufferGeometry(),pos:number[]=[],idx:number[]=[];
  const sides=8;
  for(const [y,r] of [[-.89,.62],[-.08,1],[.61,.78],[.93,.38]]){
    for(let k=0;k<sides;k++){
      const a=k*Math.PI*2/sides+.13*y,w=r*(1+.102*Math.sin(3*a+1.6*y));
      const i=pos.length/3;
      pos.push(Math.cos(a)*w+y*.13,y+.064*Math.sin(a*2),Math.sin(a)*w);
      if(i>=sides){
        const next=k===sides-1?i-sides+1:i+1;
        idx.push(i-sides,i,next,next,next-sides,i-sides);
      }
    }
  }
  const top=pos.length/3-1;
  for(let j=1;j<sides-1;j++)idx.push(top,top-j,top-j-1);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  // Five cells in each direction leave a full cell outside the fade.
  const data=new T.InstancedInterleavedBuffer(new Float32Array(121*limit*8),8).setUsage(T.DynamicDrawUsage);
  g.setAttribute('stoneBase',new T.InterleavedBufferAttribute(data,4,0));
  g.setAttribute('stoneForm',new T.InterleavedBufferAttribute(data,4,4));
  const b=attribute('stoneBase','vec4'),f=attribute('stoneForm','vec4');
  const axis=C.frame(b.x),base=C.bend(b.x,b.y,b.z),c=cos(f.x),s=sin(f.x);
  const place=(p:T.Node<'vec3'>)=>axis.t.mul(c.mul(p.x).sub(s.mul(p.z))).add(axis.up.mul(p.y)).add(vec3(0,0,s.mul(p.x).add(c.mul(p.z))));
  const size=vec3(b.w,f.z,f.y),fade=smoothstep(18,11,length(base.sub(C.uCamPos)));
  const m=new T.MeshStandardNodeMaterial({roughness:.73});
  // Vary bedding and fracture angle within the lens. Apply the
  // inverse transpose of the two shears to the smooth cut normal.
  const shear=sin(f.x.mul(7).add(f.w.mul(21))).mul(.34);
  const rake=f.w.sub(.5).mul(.57);
  const x=positionGeometry.x.add(positionGeometry.y.mul(shear));
  const p=vec3(x,positionGeometry.y.add(x.mul(rake)),positionGeometry.z).mul(size);
  const ny=normalGeometry.y.sub(normalGeometry.x.mul(shear));
  const n=vec3(normalGeometry.x.sub(ny.mul(rake)),ny,normalGeometry.z);
  m.positionNode=base.add(place(p).mul(fade));
  m.normalNode=transformNormalToView(normalize(varying(place(n.div(size)))));
  const tone=vec3(.108,.106,.096).add(vec3(.155,.118,.073).mul(f.w))
    .mul(smoothstep(-.31,.54,positionGeometry.y).mul(.61).add(.39));
  // Reuse the local rock scan at real grain scale without another
  // texture atlas. A little vertical shear carries grain onto the rim.
  const uv=varying(p.xz.add(vec2(.42,.29).mul(p.y)).mul(1.79).add(vec2(f.w,f.x)));
  const stone=texture(C.ground,uv).depth(int(C.rock)).rgb.div(vec3(C.mean[0],C.mean[1],C.mean[2]));
  m.colorNode=varying(tone).mul(stone.mul(.44).add(.56).clamp(.5,1.57));
  m.emissiveNode=varying(tone.mul(ambient(C.shadowFn({P:base,L:C.uSun}),float(.82),C.uSunE)));
  const mesh=new T.Mesh(g,m);
  mesh.layers.set(NEAR_CASTER);mesh.castShadow=true;
  mesh.name='Embedded shingle';mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh);
  let count=0,buffer:Float32Array;
  const put:Emit=(s,_h,z,r,a,w,rise,dye)=>{
    const bed=seat(s,z);
    if(masonry.eyeGap(s,z,bed,r)<=0)return;
    const k=count++*8,q=buffer;
    q[k]=s;q[k+1]=bed-(.09+.31*dye)*rise;q[k+2]=z;q[k+3]=r;q[k+4]=a;q[k+5]=w;q[k+6]=rise;q[k+7]=dye;
  };
  const gather=bedWindow(5,limit*8,(x,y,out)=>{
    if(!wetCell(world,x,y))return 0;
    count=0;buffer=out;
    bedload(world,x,y,put,surface);
    return count*8;
  });
  return {update(x:number,y:number){
    const length=gather(x,y,data.array);
    g.instanceCount=length/8;
    data.clearUpdateRanges();
    if(length){data.addUpdateRange(0,length);data.needsUpdate=true;}
  },mesh};
}
