// Both halves flex on the same ash yoke. Cords have a fixed eye in each
// sail and a moving eye in the grip. No part of this rig supplies thrust.
import * as T from 'three/webgpu';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {NEAR_CASTER} from './shadows.ts';
import {airAt} from '../ring/wind.ts';
import type {Body} from '../game/player.ts';
import type {blockTraveller} from './block-traveller.ts';
const {sin,cos,PI}=Math;
const C={brass:0xc89752,rust:0x54261d,leather:0x503328,edge:0x744530};
function joint(parent:T.Group,x:number,y:number,z:number){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;}
export function tailoring(material:T.Material){
 const batch=new Map<T.Group,T.BufferGeometry[]>();
 function piece(parent:T.Group,g:T.BufferGeometry,c:number){
   const geo=g, count=geo.attributes.position.count;
   geo.deleteAttribute('uv');
   // The traveller already carries hand-painted colours. Only the wing and rig
   // need a flat colour and a material tag for silk, leather or brass.
   const surface=new Float32Array(count*3);
   if(!geo.attributes.color){
     const col=new T.Color(c),data=new Float32Array(count*3);
     const brass=c===C.brass,leather=c===C.leather||c===C.edge;
     for(let i=0;i<data.length;i+=3){
       col.toArray(data,i);
       surface[i]=+(!brass&&!leather);surface[i+1]=+leather;surface[i+2]=+brass;
     }
     geo.setAttribute('color',new T.BufferAttribute(data,3));
   }
   geo.setAttribute('fabric',new T.BufferAttribute(surface,3));
   if(!batch.has(parent))batch.set(parent,[]);batch.get(parent)!.push(geo);
 }
 function bead(o:T.Group,c:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0,roll=0){
   piece(o,new T.SphereGeometry(1,10,7).scale(w,h,d).rotateX(tilt).rotateZ(roll).translate(x,y,z),c);
 }
 function seam(o:T.Group,c:number,rad:number,...pts:number[][]){
   const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
   piece(o,new T.TubeGeometry(curve,Math.max(4,Math.ceil(pts.length*1.7)),rad,5,false),c);
 }
 function finish(){for(const [j,gs] of batch){const m=new T.Mesh(mergeGeometries(gs),material);j.add(m);m.castShadow=m.receiveShadow=true;m.layers.set(NEAR_CASTER);}}
 return {piece,bead,seam,finish};
}


export function ashWing(root:T.Group,limbs:ReturnType<typeof blockTraveller>['limbs'],kit:ReturnType<typeof tailoring>){
 const {piece,seam,bead}=kit,wing=joint(root,0,.81,-.13);
 const ivory=0xe7b974,indigo=0x1f4953,poppy=0xbd4023,N=11;
 seam(wing,C.leather,.029,[0,-.414,0],[0,-.055,.442],[0,.041,.56]);
 seam(wing,C.edge,.026,[0,.011,.538],[0,.131,-.134],[0,.021,-.994]);
 for(const z of [-.961,.491])bead(wing,C.brass,0,.012,z,.048,.039,.045);
 const rig=limbs.map(({hand,k})=>{
   const sail=joint(wing,0,0,0);
   const point=(u:number,v:number)=>{
     // The trailing edge is cut between battens. Each panel lifts a little
     // under load; the stitching, binding and ferrules share the same cut.
     const panel=sin(u*N*PI)**2;
     return [k*u*2.57,.293*sin(u*PI)-.189*u*u+(.155+.037*panel)*sin(v*PI)*(1-.62*u),
       .512-.79*u-v*(1.48-.72*u-.39*u*u)+panel*.119*v**4];
   };
   for(let j=0;j<N;j++){
     const u=j/N,r=(j+1)/N;
     const rib=(v:number)=>point(u,v);
     seam(sail,C.edge,.011,...[0,.19,.46,.73,1].map(rib));
     for(const v of [0,.948]){
       const [x,y,z]=rib(v);
       bead(sail,C.brass,x,y,z,.019,.019,.026);
     }
     const bar=(t:number)=>{
       const a=.28+.419*t-.108*sin(PI*t);
       return [0,.047,.08,a-.017,a,a+.069,a+.09,.846,.884,.954,1];
     };
     const warm=j%3===0?0xd4562a:j%3===2?0xba3b21:poppy;
     const dyes=[indigo,ivory,warm,C.rust,ivory,0x923023,warm,ivory,indigo,C.rust];
     for(let l=0;l<4;l++){
       const a=u+(r-u)*l/4,b=a+(r-u)/4,left=bar(a),right=bar(b);
       for(let i=0;i<dyes.length;i++){
         const ps=[point(a,left[i]),point(b,right[i]),point(b,right[i+1]),point(a,left[i+1])];
         const g=new T.BufferGeometry();
         g.setAttribute('position',new T.Float32BufferAttribute(ps.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
         piece(sail,g,dyes[i]);
       }
     }
   }
   for(const v of [0,.954,1]){
     const n=v?N*4:N;
     seam(sail,v===.954?ivory:C.leather,v===0?.026:.009,...Array.from({length:n+1},(_,i)=>point(i/n,v)));
   }
   seam(sail,C.edge,.014,point(1,0),point(1,.5),point(1,1));
   // Two straight struts carry the root. Nothing floats in front of the face.
   const brace=[0,-.406,0];
   for(const u of [3/N,8/N]){
     seam(sail,C.leather,.014,brace,point(u,.08));
     const [x,y,z]=point(u,.08);
     bead(sail,C.brass,x,y,z,.026,.024,.026);
   }
   const grip=joint(hand,0,-.056,.026);
   seam(grip,C.edge,.017,[0,0,-.106],[0,0,.106]);
   for(const i of [-1,1]){
     bead(grip,C.brass,0,0,i*.102,.021,.021,.013);
     for(const z of [.064,.077,.088])piece(grip,new T.CylinderGeometry(.018,.018,.007,10).rotateX(PI*.5).translate(0,0,z*i),z===.077?indigo:C.leather);
   }
   const cords=[1/N,7/N].map((u,j)=>{
     const cord=joint(root,0,0,0),v=j?.355:.191;
     piece(cord,new T.CylinderGeometry(.005,.009,1,6).translate(0,.5,0),C.edge);
     const end=new T.Vector3(...point(u,v));
     bead(sail,C.brass,end.x,end.y,end.z,.024,.021,.028);
     return {cord,end,offset:j?.102:-.102};
   });
   return {k,sail,grip,cords};
 });
 const lineDir=new T.Vector3(),anchor=new T.Vector3(),axis=new T.Vector3(0,1,0);
 function update(st:Body,opened:number,lean:number,time:number){
   wing.visible=opened>.018;
   wing.scale.setScalar(Math.max(.001,opened));
   const pressure=airAt(st.s,st.z,time),load=Math.min(st.speed/28,1);
   wing.rotation.x=-lean+.016*sin(4*time)+pressure*.028;
   if(wing.visible)wing.updateMatrix();
   for(const {k,sail,grip,cords} of rig){
     grip.visible=opened>.66;
     if(wing.visible){
       // Straighten the swept leading edges about their root. Rigging
       // below follows the two moving eyes, even during a bank.
       sail.rotation.y=-k*.247*st.trim;
       sail.rotation.z=k*(.009+.049*load+.053*(pressure-.5)+.013*cos(5.1*time+1.2*k))-.073*st.bank;
       sail.updateMatrix();
     }
     if(grip.visible){
       grip.scale.setScalar((opened-.66)/.34);
       for(let o:T.Object3D=grip;o!==root;o=o.parent!)o.updateMatrix();
     }
     for(const {cord,end,offset} of cords){
       cord.visible=grip.visible;if(!cord.visible)continue;
       anchor.set(0,0,offset);
       for(let o:T.Object3D=grip;o!==root;o=o.parent!)anchor.applyMatrix4(o.matrix);
       lineDir.copy(end).applyMatrix4(sail.matrix).applyMatrix4(wing.matrix).sub(anchor);
       cord.position.copy(anchor);cord.scale.y=lineDir.length();cord.quaternion.setFromUnitVectors(axis,lineDir.normalize());
     }
   }
 }
 return {wing,rig,update};
}
