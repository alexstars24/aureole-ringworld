import { wheelPeriod,bladeCount } from '../ring/workday.ts';
import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R,stripToWorld } from '../ring/const.ts';
import { NEAR_CASTER } from './shadows.ts';
import { crossing, type Masonry } from '../ring/masonry.ts';

// The pair of bascules is counterweighted. Lowering is persistent, including
// on a saved game where the approaches may already be occupied.
export function millWorks(scene:T.Scene,masonry:Masonry){
 const oak=new T.MeshStandardMaterial({color:0x885436,roughness:.89,emissive:0x2d1f15});
 const iron=new T.MeshStandardMaterial({color:0x455258,roughness:.64,emissive:0x161e21});
 const {s:centre,h,z,width,leaf:length,approach}=crossing;
 const span=new T.Group();span.position.set(...stripToWorld(centre,h,z));span.rotation.z=centre/R;scene.add(span);
 const leaves:T.Group[]=[];
 const batches=new Map<T.Group,Map<T.Material,T.BufferGeometry[]>>();
 function part(p:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,material=oak){
   if(!batches.has(p))batches.set(p,new Map());
   const batch=batches.get(p)!;
   if(!batch.has(material))batch.set(material,[]);
   batch.get(material)!.push(new T.BoxGeometry(w,h,d).translate(x,y,z));
 }
 for(const side of [-1,1]){
   const leaf=new T.Group();span.add(leaf);leaf.position.z=side*length;leaves.push(leaf);
   part(span,width,.47,approach,0,-.235,side*(length+approach/2));
   part(leaf,width,.48,length,0,-.24,-side*length/2);
   for(const edge of [-1,1]){
     part(leaf,.18,.46,length,2.37*edge,-.57,-side*length/2,iron);
     part(leaf,.14,.14,length,2.47*edge,1,-side*length/2);
     part(span,.14,.14,approach,2.47*edge,1,side*(length+approach/2));
     for(let j=0;j<5;j++){
       part(leaf,.15,1.05,.15,2.47*edge,.49,-side*(1+j*6));
       part(span,.15,1.05,.15,2.47*edge,.49,side*(length+2+j*6));
     }
   }
 }
 for(const [group,batch] of batches)for(const [material,parts] of batch){
   const m=new T.Mesh(mergeGeometries(parts),material);m.layers.set(NEAR_CASTER);
   m.receiveShadow=m.castShadow=true;group.add(m);
 }
 // Both rings, the paired spokes and twenty paddles share a pivot and
 // one draw. The bottom blade enters the mill river by sixty centimetres.
 const parts:T.BufferGeometry[]=[];
 for(let i=0;i<bladeCount;i++){
   const a=i*Math.PI*2/bladeCount;
   for(const side of [-1,1]){
     parts.push(new T.BoxGeometry(1.4,.29,.27).translate(0,4.23,side*1.36).rotateZ(a));
     if(i%2===0)parts.push(new T.BoxGeometry(.28,4.28,.21).translate(0,2.16,side*1.36).rotateZ(a));
   }
   parts.push(new T.BoxGeometry(.19,.94,3.14).translate(0,4.44,0).rotateZ(a));
 }
 parts.push(new T.CylinderGeometry(.93,.93,3.56,16).rotateX(Math.PI/2));
 const axle=new T.Group(),wheel=new T.Mesh(mergeGeometries(parts),oak);
 axle.position.set(...stripToWorld(4467,20.32,-19));axle.rotation.z=4467/R;
 wheel.castShadow=wheel.receiveShadow=true;wheel.layers.set(NEAR_CASTER);axle.add(wheel);scene.add(axle);
 return (s:number,time:number)=>{
   const theta=masonry.leafAngle;
   span.visible=axle.visible=Math.abs(s-centre)<1200;
   wheel.rotation.z=-time*2*Math.PI/wheelPeriod;
   leaves[0].rotation.x=-theta; leaves[1].rotation.x=theta;
 };
}
