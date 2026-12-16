// Small woodland life shares the baked canopy and the walker's surface.
// Rebuild the local cast from fixed cells. Time, not entry to a cell,
// determines which end of a feeding run a returning visitor sees.
import * as T from 'three/webgpu';
import { attribute } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIRC,HW,R,stripToWorld } from '../ring/const.ts';
import { vault,gallery } from '../ring/formations.ts';
import { offset,wrap } from '../ring/country.ts';
import { hash,mulberry,ss } from '../ring/noise.ts';
import { NEAR_CASTER } from './shadows.ts';

type Sample=(s:number,z:number)=>number;
type Visitor={s:number;z:number;h:number};
type Trunk=Visitor&{r:number};
type Run={s:number;z:number;angle:number;yaw:number;phase:number;size:number;alarm:number};
export function woodland(scene:T.Scene,ground:Sample,water:Sample,cover:Sample,allow:(s:number,z:number)=>boolean){
  const parts:T.BufferGeometry[]=[];
  function paint(g:T.BufferGeometry,color:number){
    const t=new T.Color(color),n=g.attributes.position.count,data=new Float32Array(3*n);
    for(let i=0;i<n;i++)t.toArray(data,3*i);
    g.deleteAttribute('uv');g.setAttribute('color',new T.BufferAttribute(data,3));parts.push(g);
  }
  function ellipsoid(x:number,y:number,z:number,w:number,h:number,d:number,c:number,angle=0){
    paint(new T.SphereGeometry(1,8,5).scale(w,h,d).rotateX(angle).translate(x,y,z),c);
  }
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.95,vertexColors:true});
  mat.emissiveNode=attribute('color','vec3').mul(.147);
  function batch(limit:number,shadow=false){
    const mesh=new T.InstancedMesh(mergeGeometries(parts),mat,limit);
    for(const p of parts)p.dispose();parts.length=0;
    mesh.frustumCulled=false;mesh.count=0;
    mesh.receiveShadow=true;mesh.castShadow=shadow;
    mesh.layers.set(NEAR_CASTER);scene.add(mesh);return mesh;
  }
  // Bent blades, paired pinnae and frayed tips rather than camera-facing cards.
  const rand=mulberry(7027);
  for(let i=0;i<10;i++){
    const a=i*2.4,length=.44+rand()*.55,span=.27+rand()*.5;
    const p:number[]=[],idx:number[]=[];
    for(let j=0;j<=11;j++){
      const t=j/11,h=length*(1.48*t-1.06*t*t)-.077,z=t*span;
      const width=.063*Math.sqrt(Math.sin(Math.PI*t))*(j%2?.61:1);
      p.push(-width,h,z-.04,0,h+.028,z,width,h,z-.04);
      if(j)for(const m of [0,1]){
        const k=j*3+m;idx.push(k-3,k,k+1,k+1,k-2,k-3);
      }
    }
    const blade=new T.BufferGeometry();
    blade.setAttribute('position',new T.Float32BufferAttribute(p,3));blade.setIndex(idx);blade.computeVertexNormals();
    paint(blade.rotateY(a),[0x687a33,0x576835,0x849445,0x58642a][i%4]);
  }
  const ferns=batch(330);
  // The little fruiting bodies follow the edge of a decaying branch.
  paint(new T.CylinderGeometry(.069,.105,1.48,8).rotateZ(1.48).translate(0,.043,0),0x553720);
  for(let i=0;i<6;i++){
    const x=rand()-.5,z=.127+rand()*.25,h=.082+.19*rand();
    paint(new T.CylinderGeometry(.014,.023,h+.05,6).translate(x,h*.5-.026,z),0xdac699);
    ellipsoid(x,h,z,h*.46,h*.246,h*.46,i%3?0xb75220:0xd38b3a);
  }
  const branches=batch(68);
  // Russet backs, white scuts and paired black ear tips are legible down
  // a dim aisle. The haunches rise before an animal bolts into cover.
  ellipsoid(0,.254,-.026,.196,.217,.371,0x976140);
  ellipsoid(0,.341,.29,.152,.167,.163,0xa97148);
  ellipsoid(0,.288,.404,.113,.079,.108,0xe5bb87);
  ellipsoid(0,.319,.508,.025,.018,.021,0x34241a);
  ellipsoid(0,.304,-.381,.093,.102,.093,0xefe3cd);
  for(const k of [-1,1]){
    ellipsoid(k*.144,.217,-.171,.091,.188,.195,0x865439);
    ellipsoid(k*.128,.056,-.077,.074,.05,.158,0xb98e61);
    ellipsoid(k*.094,.122,.201,.05,.125,.07,0xce9865,.19);
    ellipsoid(k*.076,.573,.221,.052,.216,.048,0x65402a,-.28);
    ellipsoid(k*.076,.593,.254,.033,.147,.021,0xc28261,-.28);
    ellipsoid(k*.128,.387,.364,.034,.036,.033,0x1b1613);
    ellipsoid(k*.145,.401,.384,.009,.009,.009,0xf5e5cb);
  }
  const hares=batch(48,true);
  const matrix=new T.Matrix4(),scale=new T.Vector3(),axis=new T.Matrix4();
  function place(mesh:T.InstancedMesh,s:number,z:number,h:number,yaw:number,size:number,stretch=1){
    if(mesh.count>=mesh.instanceMatrix.count)return;
    matrix.makeRotationZ(s/R).multiply(axis.makeRotationY(Math.PI/2-yaw));
    matrix.scale(scale.set(size,size*stretch,size)).setPosition(...stripToWorld(s,h,z));
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  let a=Infinity,b=Infinity;
  const runs=new Map<number,Run>();
  const near:(Visitor&{size:number})[]=[];
  function refresh(s:number,z:number,trunks:Trunk[]){
    a=s;b=z;ferns.count=branches.count=0;
    const keep=new Set<number>();
    // Exact 3 m lattice around the ring including its seam.
    for(let u=Math.floor(s/3)-15;u<=Math.floor(s/3)+15;u++)for(let v=Math.floor(z/3)-15;v<=Math.floor(z/3)+15;v++){
      const i=(u+CIRC/3)%(CIRC/3),id=hash(i,v,973);
      const x=3*i+3*(id&65535)/65536,y=3*v+3*(id>>>16)/65536;
      if(Math.abs(y)>HW-12||Math.hypot(offset(x-s),y-z)>43)continue;
      const density=cover(x,y);
      if(density<.18)continue;
      const r=mulberry(id);
      if(r()>.59*density||!allow(x,y))continue;
      const h=ground(x,y),angle=r()*6.283;
      if(water(x,y)>h-.16)continue;
      const scale=.65+.77*r();
      if(r()<.18&&Math.abs(ground(x+.69*Math.sin(angle),y-.69*Math.cos(angle))-h)<.11)
        place(branches,x,y,h,angle,scale);
      else place(ferns,x,y,h,angle,scale);
      if(r()>.068)continue;
      const c=Math.cos(angle),f=Math.sin(angle);
      // Reject a blocked *run*, not the animal halfway through its hop.
      // The trunk list covers this disk plus the tree refresh distance.
      if(trunks.some(p=>{
        const dx=offset(p.s-x),dz=p.z-y,reach=p.r+.48;
        if(Math.abs(dx)>6+reach||Math.abs(dz)>6+reach)return false;
        const t=Math.max(-6,Math.min(6,dx*c+dz*f));
        return (dx-t*c)**2+(dz-t*f)**2<reach*reach;
      }))continue;
      let dry=true;
      for(let j=-6;j<=6&&dry;j++){
        const p=wrap(x+c*j),q=y+f*j,g=ground(p,q);
        dry=water(p,q)<g-.22&&Math.abs(g-h)<2.4&&allow(p,q);
      }
      if(!dry)continue;
      keep.add(id);
      if(!runs.has(id))runs.set(id,{s:x,z:y,angle,yaw:angle,phase:r()*18,size:.76+r()*.43,alarm:0});
    }
    if(Math.abs(s-vault.s)<272&&Math.abs(z-vault.z)<102){
      // Moisture persists between slabs at the two lower lips. The
      // fern colonies end at the drip line where the light runs out.
      for(const side of [-1,1])for(let n=0;n<110;n++){
        const r=mulberry(n*305+side*19);
        const dx=(171+r()*43)*side,x=vault.s+dx;
        const dz=(2.41+r()**2*8)*(n%2?1:-1),y=vault.z+gallery(dx)+dz;
        if(Math.hypot(s-x,z-y)>40)continue;
        const h=ground(x,y),size=.34+.59*r();
        if(h<12||Math.abs(ground(x,y+.41)-h)>.43)continue;
        place(ferns,x,y,h-.06,r()*6.28,size,1.3);
      }
    }
    for(const id of runs.keys())if(!keep.has(id))runs.delete(id);
    for(const mesh of [ferns,branches])mesh.instanceMatrix.needsUpdate=true;
  }
  let last=0;
  return {near,runs,ferns,branches,update(s:number,z:number,t:number,visitor:Visitor|null,trunks:Trunk[]){
    if(Math.hypot(offset(s-a),z-b)>8||!Number.isFinite(a))refresh(s,z,trunks);
    const dt=Math.max(0,Math.min(t-last,.1));last=t;hares.count=near.length=0;
    for(const run of runs.values()){
      const clock=(t+run.phase)%18,out=clock<9,phase=clock%9;
      const c=Math.cos(run.angle),v=Math.sin(run.angle);
      const along=(out?1:-1)*(ss(0,3,phase)*5.6-2.8);
      const dx=visitor?offset(visitor.s-run.s):99,dy=visitor?visitor.z-run.z:99;
      const alarm=visitor&&Math.abs(visitor.h-ground(run.s,run.z))<3.6&&Math.hypot(dx-c*along,dy-v*along)<5.7;
      const goal=alarm?Math.sign(along-c*dx-v*dy||1)*3.1:0;
      const delta=Math.max(-dt*4.6,Math.min(dt*4.6,goal-run.alarm));
      run.alarm+=delta;
      const x=wrap(run.s+c*(along+run.alarm)),y=run.z+v*(along+run.alarm);
      const hopping=Math.abs(delta)>.001||phase<3;
      const beat=hopping?Math.abs(Math.sin((Math.abs(delta)>.001?t*10:phase*Math.PI*2))):0;
      const yaw=run.angle+((delta?delta<0:phase>8.69?out:!out)?Math.PI:0);
      run.yaw+=(yaw-run.yaw)*(1-Math.exp(-dt*16));
      const h=ground(x,y)+beat*.169;
      place(hares,x,y,h,run.yaw,run.size,.96+.06*Math.sin(4*t+run.phase)+beat*.126);
      near.push({s:x,z:y,h,size:run.size});
    }
    if(hares.count)hares.instanceMatrix.needsUpdate=true;
  }};
}
