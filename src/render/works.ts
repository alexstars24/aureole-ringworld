import { wheelPeriod,bladeCount } from '../ring/workday.ts';
import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R,stripToWorld } from '../ring/const.ts';
import { MID_CASTER } from './shadows.ts';
import { crossing, type Masonry } from '../ring/masonry.ts';

import { vec3 } from 'three/tsl';
import { movingLight } from './light.ts';
import { movingFinish } from './surfaces.ts';

// Fixed approach, two leaves and geared hand wheels. All wood and
// metal is cut in local coordinates so the grain turns with each board.
export function millWorks(scene:T.Scene,masonry:Masonry,surface:T.DataArrayTexture){
 const oak=new T.MeshStandardNodeMaterial({color:0x885436,roughness:.89});
 oak.emissiveNode=movingLight().mul(vec3(oak.color.r,oak.color.g,oak.color.b));
 const {s:centre,h,z,width,leaf:length,approach,rail,winches}=crossing;
 const span=new T.Group();span.position.set(...stripToWorld(centre,h,z));span.rotation.z=centre/R;scene.add(span);
 const leaves:T.Group[]=[],cranks:T.Group[]=[];
 const batches=new Map<T.Group,T.BufferGeometry[]>(),finish=movingFinish(surface,T.FrontSide);
 const iron=0x424b4c,bronze=0xd29a51,heart=0x77432a,edge=0xa17147;
 function cut(group:T.Group,g:T.BufferGeometry,tint:number,axis='z'){
   if(!batches.has(group))batches.set(group,[]);
   const batch=batches.get(group)!,p=g.attributes.position;
   const rgb=new Float32Array(3*p.count),grain=new Float32Array(3*p.count);
   const color=new T.Color(tint),seed=batch.length*.618034%1;
   for(let i=0;i<p.count;i++){
     color.toArray(rgb,3*i);
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
     const u=axis==='x'?z+y:axis==='y'?x+z:x+y;
     grain[3*i]=u/1.12+seed;
     grain[3*i+1]=(axis==='x'?x:axis==='y'?y:z)/4.6+seed*.51;
     grain[3*i+2]=tint===iron||tint===bronze?-1:1;
   }
   g.setAttribute('color',new T.BufferAttribute(rgb,3));
   g.setAttribute('skin',new T.BufferAttribute(grain,3));batch.push(g);
 }
 function part(group:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,tint:number,angle=0){
   cut(group,new T.BoxGeometry(w,h,d).rotateX(angle).translate(x,y,z),tint,w>Math.max(h,d)?'x':h>d?'y':'z');
 }
 const axleCap=(group:T.Group,x:number,y:number,z:number,r:number,l:number,tint:number)=>
   cut(group,new T.CylinderGeometry(r,r,l,16).rotateZ(Math.PI/2).translate(x,y,z),tint);
 function deck(group:T.Group,origin:number,dir:number,run:number){
   const count=Math.round(run/.334),pitch=run/count,mid=origin+dir*run/2;
   part(group,width-.05,.16,run,0,-.223,mid,heart);
   for(let i=0;i<count;i++){
     // Caulked board joints: at grazing angles a deep open slit
     // showed the dark core along a whole row of subpixel samples.
     const plank=new T.BoxGeometry(width,.158,pitch);
     // Adjacent planks share a cut. Keep only the two exposed end
     // faces of the run, with identical rounded coordinates at joins.
     const p=plank.attributes.position;
     for(let j=0;j<p.count;j++){
       const along=dir*p.getZ(j)>0?i+1:i;
       p.setZ(j,origin+dir*(along*pitch));
       p.setY(j,p.getY(j)-.079);
     }
     const index=plank.index!.array;
     const keep=Array.from(index.slice(0,24));
     for(const end of [24,30]){
       const normal=plank.attributes.normal.getZ(index[end]);
       if(i===(normal*dir>0?count-1:0))keep.push(...index.slice(end,end+6));
     }
     plank.setIndex(keep);
     cut(group,plank,[0x996c47,0xa3744d,0x976944,0x9f6e47,0xa87650][(i*7+Math.floor(i/7))%5],'x');
   }
   for(const k of [-1,1]){
     const x=k*rail;
     part(group,.26,.32,run,x,-.39,mid,iron);
     part(group,.27,.26,run,k*.93,-.37,mid,heart);
     part(group,.17,.16,run,x,1.07,mid,edge);
     part(group,.11,.12,run,x,.17,mid,heart);
     const bays=9,step=(run-.24)/bays;
     for(let j=0;j<=bays;j++){
       const d=origin+dir*(.12+j*step);
       part(group,.18,1.25,.19,x,.443,d,heart);
       part(group,.205,.27,.23,x,.18,d,iron);
       part(group,.209,.07,.242,x,.304,d,bronze);
       axleCap(group,x,.17,d,.046,.24,bronze);
       if(j===bays)continue;
       // A timber lattice rests on the stringer, with iron shoes.
       for(const sign of [-1,1])part(group,.12,.128,Math.hypot(.82,step*.5),x,.614,
         d+dir*step*(.5+sign*.25),edge,dir*sign*Math.atan2(.82,step*.5));
       part(group,.414,.032,.17,k*2.19,.008,d,iron);
       part(group,.096,.032,.092,k*2.08,.028,d,bronze);
     }
   }
 }
 for(const side of [-1,1]){
   const leaf=new T.Group();span.add(leaf);leaf.position.z=side*length;leaves.push(leaf);
   deck(span,side*length,side,approach);
   deck(leaf,0,-side,length);
   for(const k of [-1,1]){
     // The pivot turns beside the walking surface, never across it.
     axleCap(leaf,k*2.79,0,0,.34,.93,iron);
     axleCap(leaf,k*2.33,0,0,.21,.086,bronze);
     axleCap(leaf,k*4.78,0,0,.96,.21,iron);
     axleCap(leaf,k*4.92,0,0,.31,.17,bronze);
     for(let i=0;i<20;i++){
       const a=i*Math.PI/10;
       part(leaf,.19,.21,.19,k*4.78,Math.cos(a),Math.sin(a),bronze,a);
     }
     for(const d of winches){
       const crank=new T.Group();span.add(crank);cranks.push(crank);
       crank.position.set(k*2.22,.793,side*d);
       axleCap(span,k*2.58,.793,side*d,.225,.29,iron);
       axleCap(span,k*2.43,.793,side*d,.183,.055,bronze);
       axleCap(crank,k*.25,0,0,.114,.75,iron);
       cut(crank,new T.TorusGeometry(.451,.052,7,28).rotateY(Math.PI/2),bronze);
       for(let i=0;i<4;i++)part(crank,.064,.063,1.13,0,0,0,heart,i*Math.PI/4);
       axleCap(crank,-k*.087,0,.45,.045,.224,bronze);
     }
   }
 }
 for(const [group,batch] of batches){
   const m=new T.Mesh(mergeGeometries(batch),finish);
   m.layers.set(MID_CASTER);m.receiveShadow=m.castShadow=true;group.add(m);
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
 wheel.castShadow=wheel.receiveShadow=true;wheel.layers.set(MID_CASTER);axle.add(wheel);scene.add(axle);
 return (s:number,time:number)=>{
   const theta=masonry.leafAngle;
   span.visible=axle.visible=Math.abs(s-centre)<1200;
   wheel.rotation.z=-time*2*Math.PI/wheelPeriod;
   for(const crank of cranks)crank.rotation.x=Math.sign(crank.position.z)*theta*6;
   leaves[0].rotation.x=-theta; leaves[1].rotation.x=theta;
 };
}
