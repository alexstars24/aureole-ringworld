// Local, repeatable patches on the same submerged shelf as the swimmer.
// Only the stream bends the leaves. Roots and stones stay on the bed.
import * as T from 'three/webgpu';
import {attribute,cos,sin,vec3,vec2,normalGeometry,positionGeometry,transformNormalToView,
  mix,normalize,smoothstep,cameraPosition,length,varying,float} from 'three/tsl';
import {CIRC,HW} from '../ring/const.ts';
import {wrap} from '../ring/country.ts';
import {hash,fbm,mulberry,ss} from '../ring/noise.ts';
import {sampleField,type WorldData} from '../ring/field.ts';
import {currentAt} from '../ring/water.ts';
import {ambient} from './light.ts';
import type {Masonry} from '../ring/masonry.ts';

const pitch=4,radius=8;
export function roots(world:Pick<WorldData,'height'|'water'>,x:number,y:number,emit:
 (s:number,h:number,z:number,size:number,angle:number,lean:number,side:number,dye:number)=>void){
  const i=(x+CIRC/pitch)%(CIRC/pitch);
  const random=mulberry(hash(i,y,394));
  const s=(i+random())*pitch,z=(y+random())*pitch;
  if(Math.abs(z)>HW-3)return;
  const bed=(s:number,z:number)=>sampleField(world.height,s,z);
  const depth=sampleField(world.water,s,z)-bed(s,z);
  if(depth<.25||depth>10||Math.abs(s-16360)<38&&Math.abs(z)<69)return;
  // Daughter shoots occupy gaps around the parent below low water.
  // Larger beds flourish in the light on the quiet shelf, not in rapids.
  const shelf=ss(.36,1.6,depth)*ss(8,3,depth);
  const cover=ss(-.39,.23,fbm(s,z,1260,2,811))*ss(10,4,depth);
  if(random()>cover)return;
  const flow=currentAt(s,z,0,depth);
  const n=3+Math.min(6,Math.floor(cover*5+shelf*3)),dye=random();
  for(let j=0;j<n;j++){
    const a=random()*Math.PI*2,r=(1.78+.69*shelf)*Math.sqrt(random());
    const u=wrap(s+r*Math.cos(a)),v=z+r*Math.sin(a),h=bed(u,v),d=sampleField(world.water,u,v)-h;
    const size=Math.min(d*.71,.37+.71*random()+shelf*.61)*ss(10,4,d);
    if(size<.23||Math.hypot(bed(u+1,v)-bed(u-1,v),bed(u,v+1)-bed(u,v-1))>.88)continue;
    emit(u,h,v,size,random()*Math.PI*2,flow.s,flow.z,dye*.74+random()*.26);
  }
}

export function pondweed(scene:T.Scene,world:WorldData,masonry:Masonry,C:{bend:any;frame:any;uTime:any;uSun:any;uSunE:any;shadowFn:any}){
  const g=new T.InstancedBufferGeometry(),pos:number[]=[],idx:number[]=[],tint:number[]=[];
  const random=mulberry(9781);
  for(let j=0;j<8;j++){
    const az=j*2.4,h=.48+.52*random(),spread=.08+.38*random(),w=.014+random()*.022;
    for(let k=0;k<=5;k++){
      const t=k/5,angle=az+t*.77,r=t*t*spread,wide=w*Math.sqrt(1.01-t)*(.64+1.4*t);
      const i=pos.length/3;
      for(const side of [-1,0,1]){
        const l=r+(side===0?.012:0);
        pos.push(Math.cos(angle)*l-side*wide*Math.sin(angle),t*h-.087,Math.sin(angle)*l+side*wide*Math.cos(angle));
        tint.push((.26+.74*t)*(side===0?1.23:.83));
      }
      if(k)for(const l of [i,i+1])idx.push(l-3,l,l+1,l+1,l-2,l-3);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('tip',new T.Float32BufferAttribute(tint,1));
  g.setIndex(idx);g.computeVertexNormals();
  const data=new T.InstancedInterleavedBuffer(new Float32Array((radius*2+1)**2*9*8),8).setUsage(T.DynamicDrawUsage);
  g.setAttribute('root',new T.InterleavedBufferAttribute(data,4,0));
  g.setAttribute('flow',new T.InterleavedBufferAttribute(data,4,4));
  const root:any=attribute('root','vec4'),flow:any=attribute('flow','vec4');
  const p:any=positionGeometry,angle=flow.x,c=cos(angle),s=sin(angle);
  const rotate=(x:any,z:any)=>vec2(x.mul(c).sub(z.mul(s)),x.mul(s).add(z.mul(c)));
  const base=C.bend(root.x,root.y,root.z);
  const size=root.w.mul(smoothstep(29,22,length(base.sub(cameraPosition))));
  const t=p.y.max(0),time=C.uTime;
  const flutter=sin(time.mul(1.84).add(root.z.mul(.57)).sub(root.x.mul(2000*Math.PI/CIRC)).sub(t.mul(2.9)));
  const bend=flow.yz.mul(.81).add(vec2(.075,.044).mul(flutter)).mul(t.mul(t));
  const local=rotate(p.x,p.z).add(bend).mul(size);
  const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.86});
  m.positionNode=C.bend(root.x.add(local.x),root.y.add(p.y.mul(size)),root.z.add(local.y));
  const axis=C.frame(root.x),n=normalGeometry,nxz=rotate(n.x,n.z);
  const normal=axis.t.mul(nxz.x).add(axis.up.mul(n.y)).add(vec3(0,0,nxz.y));
  m.normalNode=transformNormalToView(normalize(varying(normal)));
  const color=mix(vec3(.032,.122,.046),vec3(.238,.318,.065),flow.w).mul(attribute('tip','float'));
  const light=C.shadowFn({P:base,L:C.uSun});
  m.colorNode=varying(color);
  m.emissiveNode=varying(color.mul(ambient(light,float(.83),C.uSunE)).mul(.94));
  const mesh=new T.Mesh(g,m);
  mesh.name='Pondweed';mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh);
  let lastX=NaN,lastY=NaN;
  return (s:number,z:number,h:number)=>{
    const x=Math.floor(s/pitch),y=Math.floor(z/pitch);
    mesh.visible=h-sampleField(world.height,s,z)<47;
    if(!mesh.visible||x===lastX&&y===lastY)return;
    lastX=x;lastY=y;
    let count=0;
    const put=(u:number,a:number,v:number,k:number,b:number,ds:number,dz:number,dye:number)=>{
      // Keep the foliage off submerged flagstones and clear of the
      // well, bridge piers and low arches, even while the tips bend.
      if(masonry.local(u,v)&&masonry.eyeGap(u,v,a+.4*k,.62*k)<=0)return;
      data.array.set([u,a,v,k,b,ds,dz,dye],8*count++);
    };
    for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++)roots(world,x+i,y+j,put);
    g.instanceCount=count;
    data.clearUpdateRanges();
    if(count){data.addUpdateRange(0,count*8);data.needsUpdate=true;}
  };
}
