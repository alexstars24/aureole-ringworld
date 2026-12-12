import * as T from 'three/webgpu';
import { R,stripToWorld } from '../ring/const.ts';
import { NEAR_CASTER } from './shadows.ts';
import type { Masonry } from '../ring/masonry.ts';

// The pair of bascules is counterweighted. Lowering is persistent, including
// on a saved game where the approaches may already be occupied.
export function millWorks(scene:T.Scene,masonry:Masonry){
 const oak=new T.MeshStandardMaterial({color:0x885436,roughness:.89,emissive:0x2d1f15});
 const iron=new T.MeshStandardMaterial({color:0x455258,roughness:.64,emissive:0x161e21});
 const span=new T.Group(); span.position.set(...stripToWorld(4500,22.1,0));span.rotation.z=4500/R;scene.add(span);
 const leaves:T.Group[]=[];
 function part(p:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,material=oak){
   const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.layers.set(NEAR_CASTER);m.receiveShadow=m.castShadow=true;p.add(m);
 }
 for(const side of [-1,1]){
   const leaf=new T.Group();span.add(leaf);leaf.position.z=side*26;leaves.push(leaf);
   part(span,5.3,.47,27,0,-.235,side*39.5);
   part(leaf,5.3,.48,26,0,-.24,-side*13);
   for(const edge of [-1,1]){
     part(leaf,.18,.46,26,2.37*edge,-.57,-side*13,iron);
     part(leaf,.14,.14,26,2.47*edge,1,-side*13);
     part(span,.14,.14,27,2.47*edge,1,side*39.5);
     for(let j=0;j<5;j++){
       part(leaf,.15,1.05,.15,2.47*edge,.49,-side*(1+j*6));
       part(span,.15,1.05,.15,2.47*edge,.49,side*(28+j*6));
     }
   }
 }
 let theta=-1;
 return (dt:number,s:number)=>{
   if(theta<0)theta=masonry.bridge?0:1.17;
   theta=masonry.bridge?Math.max(0,theta-dt*.61):1.17;
   span.visible=Math.abs(s-4500)<1200;
   leaves[0].rotation.x=-theta; leaves[1].rotation.x=theta;
 };
}
