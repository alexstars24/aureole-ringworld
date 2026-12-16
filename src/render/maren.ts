// Maren • block-print traveller, articulated rig and folding ash wing.
import * as T from 'three/webgpu';
import { attribute, uniform, dot, float, normalWorld, positionWorld, normalize, vec3 } from 'three/tsl';
import { firstPerson } from './first-person.ts';
import { blockTraveller } from './block-traveller.ts';
import { threads } from './surfaces.ts';
import { ambient,lampLight } from './light.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { R,stripToWorld } from '../ring/const.ts';
import type { Body } from '../game/player.ts';
import { NEAR_CASTER } from './shadows.ts';

const PI=Math.PI,sin=Math.sin,cos=Math.cos,clamp=T.MathUtils.clamp;
const C={brass:0xc89752,rust:0x54261d,leather:0x503328,edge:0x744530};
function joint(parent:T.Group,x:number,y:number,z:number){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;}
function tailoring(material:T.Material){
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
   piece(o,new T.SphereGeometry(1,14,10).scale(w,h,d).rotateX(tilt).rotateZ(roll).translate(x,y,z),c);
 }
 function seam(o:T.Group,c:number,rad:number,...pts:number[][]){
   const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
   piece(o,new T.TubeGeometry(curve,Math.max(4,4*pts.length),rad,5,false),c);
 }
 function finish(){for(const [j,gs] of batch){const m=new T.Mesh(mergeGeometries(gs),material);j.add(m);m.castShadow=m.receiveShadow=true;m.layers.set(NEAR_CASTER);}}
 return {piece,bead,seam,finish};
}

export function createMaren(scene:T.Scene,energy:any,fabric:T.DataTexture){
 const mat=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide});
 // Vertex colours in the indirect light preserve the embroidered silhouette at dusk.
 const sunlight=uniform(1);
 const upright=normalize(vec3(positionWorld.x.negate(),positionWorld.y.negate(),0));
 const skyView=dot(normalWorld,upright).mul(.4).add(.6);
 const tag=attribute('fabric','vec3'),weave=threads(fabric,tag.x,tag.y,tag.x);
 const metal=tag.z.greaterThan(.5);
 mat.roughnessNode=metal.select(.36,float(.91).sub(tag.y.mul(.23)));
 mat.metalnessNode=metal.select(.57,0);
 mat.colorNode=vec3(weave);
 mat.emissiveNode=attribute('color','vec3').mul(weave).mul(ambient(sunlight,skyView,energy).add(lampLight(positionWorld,sunlight,float(.5))).add(.045));
 const kit=tailoring(mat),{bead,seam,finish,piece}=kit;
 const group=new T.Group();group.name='Maren';group.matrixAutoUpdate=false;scene.add(group);
 const {root,spine,head,eyes,tail,bag,scarf,limbs}=blockTraveller(group,kit);
 // Each rib carries a curved, two-tone silk panel, with ivory edge binding.
 const wing=joint(root,0,1.68,-.13);
 for(const k of [-1,1]){
   const point=(u:number,v:number)=>[k*(u*2.48+.025),.28*sin(u*PI)-.22*u*u+.125*sin(v*PI)*(1-u*.63),.48-.78*u-v*(1.43-.94*u)];
   const N=10;
   for(let j=0;j<N;j++){
     const u=j/N,w=(j+1)/N;
     for(let t=0;t<6;t++){
       const a=t/6,b=(t+1)/6;
       const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([point(u,a),point(w,a),point(w,b),point(u,b)].flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
       piece(wing,g,t===5?C.rust:t===0?0xd2713f:j%3?0xc54929:0xab3727);
     }
     seam(wing,C.edge,.012,point(u,0),point(u,.5),point(u,1));
     for(const v of [0,.87,1])seam(wing,v===0?C.leather:C.brass,v===0?.024:.012,point(u,v),point((u+w)/2,v),point(w,v));
   }
   seam(wing,C.leather,.018,[0,-.44,0],point(.4,.3),point(.88,.35));
   seam(wing,C.brass,.007,[k*.16,-.43,.08],point(.76,.1));
 }
 // Fit the bridle after posing so the palms stay on the grips through banks.
 const lineDir=new T.Vector3(),anchor=new T.Vector3(),axis=new T.Vector3(0,1,0);
 const rig=limbs.map(({hand,k})=>{
   const grip=joint(hand,0,-.056,.026);
   seam(grip,C.edge,.017,[0,0,-.103],[0,0,.101]);
   for(const i of [-1,1])bead(grip,C.brass,0,0,i*.091,.021,.021,.016);
   const cords=[.12,.61].map((u,j)=>{
     const cord=joint(root,0,0,0),v=.25;
     piece(cord,new T.CylinderGeometry(.007,.012,1,6).translate(0,.5,0),C.edge);
     const end=new T.Vector3(k*(u*2.48+.025),.28*sin(u*PI)-.22*u*u+.125*sin(v*PI)*(1-u*.63),.48-.78*u-v*(1.43-.94*u));
     return {cord,end,offset:j?.094:-.094};
   });
   return {grip,cords};
 });
 finish();
 const pitch=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),fwd=new T.Vector3(),pt=new T.Vector3();
 let phase=0,fast=0,gait=0,lean=0,opened=0,wet=0,bank=0,breath=0,turn=0,priorYaw=NaN,runPitch=0;
 const hands=firstPerson(scene,limbs);
 let rowing:number|undefined;
 let progress=1,wave=false,reachHand=0;
 function gesture(greeting:boolean){progress=0;wave=greeting;}
 return {hand:(side:number)=>hands.frame.visible?hands.hand(side):group.visible?limbs.find(v=>v.k===side)?.hand:undefined,
   step:()=>Math.floor(phase/PI),group,wing,head,limbs,root,rig,hands,gesture,eye(camera:T.PerspectiveCamera,visible:boolean,dt:number,st:Body,now:number,motion:boolean){
   hands.update(camera,visible,dt,st,phase,now,motion,reachHand,wave,rowing);
 },update(dt:number,st:Body,time:number,day=1,seated=false,oars?:number){
   sunlight.value=day;rowing=oars;
   const mode=st.mode,ground=mode==='ground',climb=mode==='climb',float=mode==='glide',swim=mode==='swim';
   const lerp=(from:number,to:number,rate:number)=>from+(to-from)*(1-Math.exp(-rate*dt));
   progress=ground?Math.min(1,progress+dt/(wave?.94:.46)):1;
   reachHand=sin(PI*progress)**2;
   const speed=st.speed,flight=mode==='flight',wind=flight?clamp(speed/22,0,1):0;
   if(flight)opened=0;
   if(climb)phase=st.climbPhase*2*PI;
   else if(ground||swim)phase+=dt*2*PI*(swim?.53+speed*.26:speed/(1.23+Math.min(5,speed)*.335));
   gait=lerp(gait,ground?Math.min(1,speed/1.2):0,18);fast=lerp(fast,ground?clamp((speed-1.9)*.42,0,1):0,9);
   opened=lerp(opened,float?1:0,10);wet=lerp(wet,swim?1:0,9);
   const pull=mode==='mantle'?sin(PI*st.pull):0;
   lean=lerp(lean,pull?.48*pull:swim?clamp(speed*.69,.08,1.23):float?.59+clamp(-st.vh*.03,-.2,.4):climb?.17:flight?.14*wind:gait*.138*fast,9);
   const rotation=Number.isFinite(priorYaw)?st.yaw-priorYaw:0;priorYaw=st.yaw;
   const turning=clamp(Math.atan2(sin(rotation),cos(rotation))/Math.max(.001,dt),-5,5);
   turn=lerp(turn,ground&&speed>.35?turning*.2:0,13);
   runPitch=lerp(runPitch,ground?clamp(st.groundS*cos(st.yaw)+st.groundZ*sin(st.yaw),-.45,.55):0,11);
   bank=lerp(bank,st.bank||0,8);breath=sin(time*2.36);
   const yaw=st.yaw,th=st.s/R;
   up.set(-sin(th),cos(th),0);pitch.set(cos(th),sin(th),0);
   fwd.copy(pitch).multiplyScalar(cos(yaw));fwd.z=sin(yaw);right.crossVectors(up,fwd);
   pt.fromArray(stripToWorld(st.s,st.h,st.z));if(climb)pt.addScaledVector(fwd,-.276);
   group.matrix.makeBasis(right,up,fwd).setPosition(pt);group.matrixWorldNeedsUpdate=true;
   // Solve ankle positions in the ground plane. During the support part of a
   // stride the planted boot travels backwards at the speed of the body.
   const incline=clamp(st.groundS*cos(yaw)+st.groundZ*sin(yaw),-.64,.64);
   const lateral=clamp(st.groundS*sin(yaw)-st.groundZ*cos(yaw),-.67,.67);
   const bob=-gait*(.032+.013*fast+(.029+.032*fast)*cos(phase*2))
     -(ground?Math.abs(lateral)*.08+Math.abs(incline)*.12*gait+(.083+.22*st.stagger)*Math.exp(-st.landed*15):0);
   root.position.y=.863+bob+wet*(-.119+.6*(1-cos(lean))+.024*breath)+opened*.03;
   const riding=mode==='ride';
   if(seated){root.position.y=.105;lean=riding?.059+.095*clamp(speed/12,0,1):oars===undefined?.032:.08+.123*sin(oars);}
   root.rotation.set(lean,0,bank,'ZXY');
   for(const l of limbs)l.thigh.position.y=0;
   spine.position.y=.006+.004*breath;wing.position.y=.81;
   spine.rotation.y=.174*gait*cos(phase-.16)-turn*.131+wet*.19*sin(phase);
   spine.rotation.x=runPitch*.21*gait+(ground?.097*Math.exp(-st.landed*9):0);
   spine.rotation.z=.043*gait*sin(phase)+turn*(.056+.085*fast)+wet*.093*sin(phase);
   bag.rotation.x=-.08+.091*gait*sin(phase*2-.46)+.167*opened;
   bag.rotation.z=-.17-.042*gait*sin(phase-.21)-turn*.052;
   const look=ground?(1-gait)*Math.sin(time*.87)*Math.max(0,Math.cos(time*.63)):0;
   head.rotation.set(-lean*(.73+.28*wet)-spine.rotation.x*.54+.023*breath-(climb?.18:0),
     .037*sin(time*1.36)-spine.rotation.y*.61-.21*turn+.128*look,-bank*.32-.072*turn-.033*look);
   const breeze=.047*sin(time*3.9)+.036*sin(time*6.1+.3);
   tail.rotation.set(.12+(.1*sin(phase-.54)+.17*fast)*gait+opened*.64+wet*.56+wind*.35,0,.085*sin(time*2.6)+gait*.17*sin(phase-.36)-turn*.28);
   scarf.rotation.set(.008+gait*(.2+.28*fast)+opened*1.04+wind*.72-wet*.085+breeze, .11*sin(time*3.8),-.27+.15*sin(time*3.3)+.11*gait*sin(phase)-.34*turn);
   const blink=clamp(1-Math.abs(time%4.56-1.77)*13,0,1);
   eyes.scale.y=1-.965*blink;eyes.position.y=.076-.0035*blink;
   wing.visible=opened>.018;wing.scale.set(Math.max(.001,opened),opened,opened);wing.rotation.x=-lean+.036*sin(4*time);
   for(const {k,thigh,knee,foot,arm,elbow,hand} of limbs){
     const q=phase+(k>0?PI:0),c=cos(q),lift=Math.max(0,sin(q));
     let upper=-.09+gait*(-c*(.51+.36*fast)-.08),bend=.16+gait*(lift*(.71+.75*fast)+.04);
     let reach=gait*c*(.33+.29*fast)+.04,fold=-.21-gait*(.21+.63*fast),out=.128;
     if(climb){upper=-.86-.47*c;bend=1.24+.36*c;reach=-2.19+.58*c;fold=-.67+sin(q)*.25;out=.31;}
     if(mode==='mantle'){
       // Hands find the lip, elbows flex and the leading knee comes over first.
       reach=-2.12*(1-st.pull);fold=-.21-.96*pull;out=.23;
       upper=-.09-pull*(k>0?1.65:.66);bend=.16+pull*(k>0?1.58:1.09);
     }
     if(swim){
       const stroke=clamp(speed*.85,0,1);
       upper=.28+.28*c;bend=.53-.35*sin(q);
       reach=-.39-.22*c-stroke*(1.03+1.12*c);fold=-.59+.25*sin(q);out=.82+.37*sin(q);
     }
     if(flight){
       upper=-.11+.095*k+.12*wind+.028*sin(time*2.2+k);bend=.32-.12*k+.23*wind;
       reach=.11+.26*wind;fold=-.26;out=.19+.18*wind+.039*sin(time*1.64);
     }
     if(mode==='air'){
       // Extend into a drop. Keep the lead knee high on take-off and draw
       // both feet back underneath the hips before the landing is resolved.
       const rise=clamp((st.vh+3)/7,0,1),fall=clamp(-st.vh*.19,0,1);
       upper=-.28+rise*(.54*k-.17)+fall*.19;bend=.47+rise*(.45-.22*k)-fall*.22;
       reach=-.18-rise*(.36+.54*k)+fall*.16;fold=-.38-.43*rise;out=.42+fall*.52;
     }
     if(seated){
       upper=-1.58;bend=1.39;out=.13;
       reach=oars===undefined?-.41:-.94-.32*sin(oars);fold=oars===undefined?-.82:-.64+.4*sin(oars);
     }
     if(riding){
       upper=-.91;bend=1.22;out=.105;
       reach=-.54;fold=-1.1;
     }
     thigh.rotation.order='YXZ';
     thigh.position.x=k*(riding?.165:.092);
     thigh.rotation.z=riding?k*.92:0;
     knee.rotation.z=riding?-k*.88:0;
     hand.rotation.x=lerp(hand.rotation.x,climb?.43:float?.34:swim?-.16:.08+.06*k,13);
     hand.rotation.z=lerp(hand.rotation.z,k*(float?-.35:swim?.17:-.058),12);
     upper=lerp(thigh.rotation.x,upper*(1-opened)+.23*opened,22);
     thigh.rotation.x=upper;knee.rotation.x=lerp(knee.rotation.x,bend*(1-opened)+.47*opened,24);
     foot.rotation.x=lerp(foot.rotation.x,riding?-.32:ground?-upper-knee.rotation.x+lift*.26:.36,24);
     if(ground&&!seated&&opened<.12&&wet<.15){
       const t=((q/(2*PI)%1)+1)%1, stride=1.23+Math.min(5,speed)*.335;
       const hold=.46-.23*fast, u=clamp((t-hold)/(1-hold),0,1);
       const forward=gait*stride*(t<hold?hold*.5-t:hold*(u*u*(3-2*u)-.5));
       const arc=sin(PI*u)*gait;
       const raise=arc*(.096+.164*fast)*(.96+.42*cos(PI*u));
       const down=root.position.y-.089-raise-lateral*k*.092-forward*incline;
       const full=clamp(Math.hypot(down,forward),.31,.7839);
       const flex=Math.acos(clamp((full*full-.396**2-.388**2)/(2*.396*.388),-1,1));
       thigh.rotation.x=-Math.atan2(forward,down)-Math.atan2(.388*sin(flex),.396+.388*cos(flex))-lean;
       knee.rotation.x=flex;
       foot.rotation.x=-lean-thigh.rotation.x-flex-Math.atan(incline)+arc*(.28+.49*fast)*cos(PI*u);
       foot.rotation.z=Math.atan(lateral);
       // Lead the boot change by a fraction of a beat; the elbow extends
       // behind the body and folds as the hand passes the waist.
       reach=gait*(cos(q-.36)*(.37+.45*fast)+.04+.22*fast)+.096+(1-gait)*k*(.047+.016*breath);
       fold=-.33-gait*(.17+.67*fast-.23*fast*cos(q-.63));
       out=.112+gait*(.047+.043*fast);
     } else foot.rotation.z*=Math.exp(-14*dt);
     if(k>0&&reachHand>.001){
       reach+=(-1.28-reach)*reachHand;
       fold+=((wave?-1.18+.19*sin(progress*19):-.34)-fold)*reachHand;
       out+=((wave?.43:.16)-out)*reachHand;
     }
     arm.rotation.order='ZXY';arm.rotation.x=lerp(arm.rotation.x,reach*(1-opened)-.34*opened,20);
     arm.rotation.z=lerp(arm.rotation.z,k*(out*(1-opened)+1.48*opened),20);elbow.rotation.x=lerp(elbow.rotation.x,fold*(1-opened)-.29*opened,19);
   }
   for(const {grip,cords} of rig){
     grip.visible=opened>.66;
     if(grip.visible){
       wing.updateMatrix();grip.scale.setScalar((opened-.66)/.34);
       for(let o:T.Object3D=grip;o!==root;o=o.parent!)o.updateMatrix();
     }
     for(const {cord,end,offset} of cords){
       cord.visible=grip.visible;if(!cord.visible)continue;
       anchor.set(0,0,offset);
       for(let o:T.Object3D=grip;o!==root;o=o.parent!)anchor.applyMatrix4(o.matrix);
       lineDir.copy(end).applyMatrix4(wing.matrix).sub(anchor);
       cord.position.copy(anchor);cord.scale.y=lineDir.length();cord.quaternion.setFromUnitVectors(axis,lineDir.normalize());
     }
   }
 }};
}
