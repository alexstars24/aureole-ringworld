// Local, repeatable patches on the same submerged shelf as the swimmer.
// Only the stream bends the leaves. Roots and stones stay on the bed.
import * as T from 'three/webgpu';
import {attribute,cos,sin,vec3,vec2,normalGeometry,positionGeometry,transformNormalToView,
  mix,normalize,smoothstep,cameraPosition,length,varying,float} from 'three/tsl';
import {bedWindow,wetCell} from './bed-window.ts';
import {nearSpacing} from './terrain-cuts.ts';
import {bedStones,type StoneContext} from './bed-stones.ts';
import {CIRC,HW,NX,DX} from '../ring/const.ts';
import {wrap} from '../ring/country.ts';
import {hash,fbm,mulberry,ss} from '../ring/noise.ts';
import {shingleAt} from '../ring/sediment.ts';
import {sampleField,triangleSampler,type WorldData} from '../ring/field.ts';
import {vault,rockMargin} from '../ring/formations.ts';
import {currentAt} from '../ring/water.ts';
import {ambient} from './light.ts';
import type {Masonry} from '../ring/masonry.ts';

const pitch=DX,radius=8;
export function roots(world:Pick<WorldData,'height'|'water'>,x:number,y:number,emit:
 (s:number,h:number,z:number,size:number,angle:number,lean:number,side:number,dye:number)=>void,surface:Uint8Array){
  const i=((x%NX)+NX)%NX;
  const random=mulberry(hash(i,y,394));
  const s=(i+random())*pitch,z=(y+random())*pitch;
  if(Math.abs(z)>HW-3)return;
  const bed=(s:number,z:number)=>sampleField(world.height,s,z);
  const depth=sampleField(world.water,s,z)-bed(s,z);
  if(depth<.28||depth>7.5||Math.abs(s-16360)<38&&Math.abs(z)<69)return;
  // No photosynthetic meadow below the buried limestone. A fast run
  // and a deep pool both interrupt a colony, even on a soft substrate.
  if(Math.abs(s-vault.s)<201&&rockMargin(s-vault.s,z-vault.z)>-5)return;
  const shelf=ss(.28,1.15,depth)*ss(7.5,2.4,depth);
  const coarse=shingleAt(surface,s,z);
  const flow=currentAt(s,z,0,depth);
  const stress=ss(.11,.59,Math.hypot(flow.s,flow.z));
  const bankX=bed(s+2,z)-bed(s-2,z),bankZ=bed(s,z+2)-bed(s,z-2);
  const tilt=Math.hypot(bankX,bankZ)*.25;
  const habitat=shelf*(1-.91*coarse)*(1-.88*stress)*ss(.4,.08,tilt);
  const colony=ss(-.17,.22,fbm(s,z,491,3,811)+.41*fbm(s,z,1548,2,250));
  const cover=colony*habitat;
  if(random()>cover)return;
  // Branching runners follow the contour or bow downstream. Gaps are
  // shared across cells instead of disc-shaped bundles at every seed.
  const direction=stress>.22?Math.atan2(flow.z,flow.s):Math.atan2(bankX,-bankZ);
  const dx=Math.cos(direction),dz=Math.sin(direction),dye=random();
  const n=Math.min(9,3+Math.floor(cover*7)),span=.44+random()*1.34;
  for(let j=0;j<n;j++){
    const t=(j/(n-1)-.5)*2;
    const along=t*span,across=(random()-.5)*.67+.49*t*t;
    const u=wrap(s+along*dx-across*dz),v=z+along*dz+across*dx;
    if(Math.abs(v)>=HW-1)continue;
    const h=bed(u,v),d=sampleField(world.water,u,v)-h;
    const size=Math.min(d*.68,(.27+.86*random())*(1-.52*t*t)*(.55+.67*cover))*ss(7.5,3,d);
    if(size<.14||Math.hypot(bed(u+1,v)-bed(u-1,v),bed(u,v+1)-bed(u,v-1))>.8)continue;
    const stream=currentAt(u,v,0,d);
    emit(u,h,v,size,random()*Math.PI*2,stream.s,stream.z,dye*.71+random()*.29);
  }
}

export function pondweed(scene:T.Scene,world:WorldData,masonry:Masonry,groundAt:(s:number,z:number)=>number,surface:Uint8Array,C:StoneContext&{uTime:any}){
  // Stones and weeds sit on the drawn triangles, not on a separate
  // bilinear water grid. Cache vertices only for this cell update.
  const {at:seat,clear}=triangleSampler(nearSpacing,groundAt);
  const stones=bedStones(scene,masonry,seat,C,world,surface);
  const g=new T.InstancedBufferGeometry(),pos:number[]=[],idx:number[]=[],tint:number[]=[];
  const random=mulberry(9781);
  for(let j=0;j<8;j++){
    const az=j*2.4,h=.48+.52*random(),spread=.08+.38*random(),w=.014+random()*.022;
    for(let k=0;k<=5;k++){
      const t=k/5,angle=az+t*(j%2?.77:-.56),r=t*t*spread,wide=w*Math.sqrt(1.01-t)*(.64+1.4*t);
      const i=pos.length/3;
      for(const side of [-1,0,1]){
        const l=r+(side===0?.012:0);
        pos.push(Math.cos(angle)*l-side*wide*Math.sin(angle),t*h-.087,Math.sin(angle)*l+side*wide*Math.cos(angle));
        tint.push((.26+.74*t)*(side===0?1.23:.83)*(.61+h*.45));
      }
      if(k)for(const l of [i,i+1])idx.push(l-3,l,l+1,l+1,l-2,l-3);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('tip',new T.Float32BufferAttribute(tint,1));
  g.setIndex(idx);g.computeVertexNormals();
  const data=new T.InstancedInterleavedBuffer(new Float32Array((radius*2+1)**2*9*9),9).setUsage(T.DynamicDrawUsage);
  g.setAttribute('root',new T.InterleavedBufferAttribute(data,4,0));
  g.setAttribute('flow',new T.InterleavedBufferAttribute(data,4,4));
  g.setAttribute('column',new T.InterleavedBufferAttribute(data,1,8));
  const root:any=attribute('root','vec4'),flow:any=attribute('flow','vec4');
  const p:any=positionGeometry,angle=flow.x,c=cos(angle),s=sin(angle);
  const rotate=(x:any,z:any)=>vec2(x.mul(c).sub(z.mul(s)),x.mul(s).add(z.mul(c)));
  const base=C.bend(root.x,root.y,root.z);
  const size=root.w.mul(smoothstep(29,22,length(base.sub(cameraPosition))));
  const t=p.y.max(0),time=C.uTime;
  const speed=length(flow.yz).min(1);
  const phase=time.mul(speed.mul(1.37).add(.42).add(flow.w.mul(.39))).add(angle)
    .add(root.z.mul(.57)).sub(root.x.mul(2000*Math.PI/CIRC)).sub(t.mul(2.9));
  const sway=vec2(.076,.043).mul(speed.mul(.87).add(.13));
  const drift=flow.yz.mul(.81).add(sway.mul(sin(phase)));
  const slope=drift.mul(t.mul(2)).sub(sway.mul(cos(phase)).mul(t.mul(t)).mul(2.9));
  const habit=flow.w.mul(1.08).add(.91);
  const reach=flow.w.mul(-.38).add(1.03);
  const local=rotate(p.x,p.z).mul(habit).add(drift.mul(t.mul(t))).mul(size);
  const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.86});
  m.positionNode=C.bend(root.x.add(local.x),root.y.add(p.y.mul(reach).mul(size)),root.z.add(local.y));
  const axis=C.frame(root.x),n=normalGeometry,nxz=rotate(n.x,n.z).div(habit);
  const normal=axis.t.mul(nxz.x).add(axis.up.mul(n.y.sub(nxz.x.mul(slope.x)).sub(nxz.y.mul(slope.y)).div(reach))).add(vec3(0,0,nxz.y));
  m.normalNode=transformNormalToView(normalize(varying(normal)));
  const color=mix(vec3(.042,.079,.028),vec3(.194,.201,.067),flow.w).mul(attribute('tip','float'))
    .mul(vec3(.17,.082,.053).mul(attribute('column','float').sub(t.mul(size)).max(0)).add(1).reciprocal());
  const light=C.shadowFn({P:base,L:C.uSun});
  m.colorNode=varying(color);
  m.emissiveNode=varying(color.mul(ambient(light,float(.83),C.uSunE)).mul(.94));
  const mesh=new T.Mesh(g,m);
  mesh.name='Pondweed';mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh);
  let count=0,buffer:Float32Array;
  const put=(u:number,_a:number,v:number,k:number,b:number,ds:number,dz:number,dye:number)=>{
    const a=seat(u,v),depth=sampleField(world.water,u,v)-a;
    if(depth<k||masonry.eyeGap(u,v,a+.4*k,.62*k)<=0)return;
    buffer.set([u,a,v,k,b,ds,dz,dye,depth],9*count++);
  };
  const gather=bedWindow(radius,9*9,(x,y,out)=>{
    if(!wetCell(world,x,y))return 0;
    count=0;buffer=out;
    roots(world,x,y,put,surface);
    return count*9;
  });
  let lastX=NaN,lastY=NaN;
  return (s:number,z:number,h:number,bank:number)=>{
    const x=Math.floor(s/pitch),y=Math.floor(z/pitch);
    // Keep a generous guard for chamfer error, radial contraction and
    // cell jitter. No underwater work in the interior of a dry district.
    mesh.visible=bank<46&&h-sampleField(world.height,s,z)<47;
    stones.mesh.visible=mesh.visible;
    if(!mesh.visible||x===lastX&&y===lastY)return;
    lastX=x;lastY=y;clear();
    stones.update(x,y);
    const length=gather(x,y,data.array);
    g.instanceCount=length/9;
    data.clearUpdateRanges();
    if(length){data.addUpdateRange(0,length);data.needsUpdate=true;}
  };
}
