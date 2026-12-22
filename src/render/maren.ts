// Maren • block-print traveller, articulated rig and folding ash wing.
import * as T from 'three/webgpu';
import { attribute, uniform, dot, float, normalWorld, positionWorld, normalize, vec3 } from 'three/tsl';
import { strideLength } from './heroMotion.ts';
import { stroke, swimPitch } from './swimming.ts';
import { firstPerson } from './first-person.ts';
import { blockTraveller } from './block-traveller.ts';
import { threads } from './surfaces.ts';
import { ambient,lampLight } from './light.ts';
import {ashWing,tailoring} from './wing.ts';
import { R,stripToWorld } from '../ring/const.ts';
import type { Body } from '../game/player.ts';
import { loom } from '../ring/boatways.ts';

const PI=Math.PI,sin=Math.sin,cos=Math.cos,clamp=T.MathUtils.clamp;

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
 const kit=tailoring(mat),{finish}=kit;
 const group=new T.Group();group.name='Maren';group.matrixAutoUpdate=false;scene.add(group);
 const {root,spine,head,eyes,tail,bag,scarf,limbs}=blockTraveller(group,kit);
 const sail=ashWing(root,limbs,kit),{wing,rig}=sail;
 finish();
 const collar=spine.children.filter(o=>o instanceof T.Mesh);
 const pitch=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),fwd=new T.Vector3(),pt=new T.Vector3();
 let weight=0;
 let phase=0,fast=0,gait=0,lean=0,opened=0,wet=0,drive=0,bank=0,breath=0,turn=0,priorYaw=NaN,runPitch=0;
 const hands=firstPerson(scene,limbs);
 let rowing:number|undefined,sitting=false;
 const down=new T.Vector3(0,-1,0),delta=new T.Vector3(),target=new T.Vector3(),hinge=new T.Vector3(),pole=new T.Vector3();
 const inverse=new T.Quaternion();
 function takeOars(oars:T.Mesh[]){
   // Fit each glove between the actual collars. Solve in the shoulder
   // frame after posing the hull so even a single backing oar stays held.
   for(const [i,{arm,elbow,hand,k}] of limbs.entries()){
     target.set(-k*loom,0,0);
     spine.worldToLocal(oars[i].localToWorld(target));
     delta.subVectors(target,arm.position);const d=delta.length();delta.normalize();
     const extension=Math.max(1,d/.59),a=.288*extension,b=.302*extension;
     const along=(a*a-b*b+d*d)/(2*Math.max(d,.001));
     pole.set(k*.58,-1,-.56);pole.addScaledVector(delta,-pole.dot(delta)).normalize();
     hinge.copy(arm.position).addScaledVector(delta,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
     arm.quaternion.setFromUnitVectors(down,delta.subVectors(hinge,arm.position).normalize());
     arm.scale.setScalar(extension);
     elbow.quaternion.setFromUnitVectors(down,delta.subVectors(target,hinge).normalize()).premultiply(inverse.copy(arm.quaternion).invert());
     hand.rotation.set(0,0,0);
   }
 }
 let progress=1,wave=false,reachHand=0;
 function gesture(greeting:boolean){progress=0;wave=greeting;}
 return {takeOars,hand:(side:number)=>hands.frame.visible?hands.hand(side):group.visible?limbs.find(v=>v.k===side)?.hand:undefined,
   weight:()=>weight,step:()=>Math.floor(phase/PI),group,wing,head,limbs,root,rig,hands,gesture,eye(camera:T.PerspectiveCamera,visible:boolean,dt:number,st:Body,now:number,motion:boolean,look=0){
   // The same moving hands and knees are visible at a seated eye.
   // Only the head would intersect the near plane. In the field glass
   // the traveller stays hidden, as on foot.
   const present=sitting&&visible;
   head.visible=bag.visible=scarf.visible=!present;
   for(const c of collar)c.visible=!present;
   if(present)group.visible=true;
   hands.update(camera,visible&&!present,dt,st,phase,now,motion,reachHand,wave,drive,gait,fast,look);
 },update(dt:number,st:Body,time:number,day=1,seated=false,oars?:number,distance=st.speed*dt,resting=false,gaze=0){
   if(rowing!==undefined&&oars===undefined)for(const {arm,elbow} of limbs){
     arm.scale.setScalar(1);arm.rotation.set(-.68,0,0);elbow.rotation.set(-.42,0,0);
   }
   sunlight.value=day;rowing=oars;sitting=seated&&st.mode!=='ride';
   const mode=st.mode,ground=mode==='ground',climb=mode==='climb',float=mode==='glide',swim=mode==='swim';
   const lerp=(from:number,to:number,rate:number)=>from+(to-from)*(1-Math.exp(-rate*dt));
   progress=ground?Math.min(1,progress+dt/(wave?.94:.46)):1;
   reachHand=sin(PI*progress)**2;
   const walked=ground&&!seated?Math.min(distance,dt*(st.speed+1)):0;
   const speed=ground?walked/Math.max(dt,.001):st.speed,flight=mode==='flight',wind=flight?clamp(speed/22,0,1):0;
   const pace=swim?Math.hypot(speed,st.vh):0;
   drive=lerp(drive,clamp(pace/1.24,0,1),7);
   const grade=Math.abs(st.groundS*cos(st.yaw)+st.groundZ*sin(st.yaw));
   const stride=strideLength(speed,grade);
   if(flight)opened=0;
   if(climb)phase=st.climbPhase*2*PI;
   else if(swim)phase+=dt*2*PI*(.45+pace*.181);
   else phase+=2*PI*walked/stride;
   gait=lerp(gait,ground?Math.min(1,speed/1.2):0,18);fast=lerp(fast,ground?clamp((speed-1.9)*.42,0,1):0,9);
   opened=lerp(opened,float?1:0,10);wet=lerp(wet,swim?1:0,9);
   const pull=mode==='mantle'?sin(PI*st.pull):0;
   // Follow the weight, not the full bounce of the hips. No roll or
   // sideways offset; the same half-stride drives prints and shoes.
   const tuck=mode==='mantle'?st.tuck:0;
   const dip=ground?.03*Math.exp(-st.landed*15):0;
   // On a stair the support already lifts the eye. Absorb the extra
   // vertical impulse in the knees and let the sleeves carry the step.
   const heave=gait*(.013+.007*fast)/(1+2*grade);
   weight=pull?-.57*tuck:!ground?0:lerp(weight,-heave*cos(phase*2-.22)-dip,27);
   const beat=stroke(phase,drive),deep=swim?clamp(st.submerged/1.06,0,1):0;
   lean=lerp(lean,pull?.96*tuck+.1*pull:swim?swimPitch(speed,st.vh,st.submerged,drive,beat.pull):float?.59+clamp(-st.vh*.03,-.2,.4):climb?.17:flight?.14*wind:gait*.138*fast,pull?31:9);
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
   // Keep the chin above the water while treading or drawing breath.
   // Below the surface rotate around the chest, not around the feet.
   const hips=1.321-(.54-.31*deep)*cos(lean)+.014*breath+.036*beat.pull*drive;
   root.position.y=.863+bob-.49*tuck+wet*(hips-.863)+opened*.03;
   const riding=mode==='ride';
   if(seated){root.position.y=.105;lean=riding?.059+.095*clamp(speed/12,0,1):oars===undefined?.032:.08+.123*sin(oars);}
   if(resting){root.position.y=.173;lean=-PI/2;bank=0;}
   root.rotation.set(lean,0,bank,'ZXY');
   for(const l of limbs)l.thigh.position.y=0;
   spine.position.y=.006+.004*breath;
   spine.rotation.y=.174*gait*cos(phase-.16)-turn*.131+wet*.053*(1-drive)*sin(phase);
   spine.rotation.x=runPitch*.21*gait+(ground?.097*Math.exp(-st.landed*9):0);
   spine.rotation.z=.043*gait*sin(phase)+turn*(.056+.085*fast)+wet*.04*sin(phase);
   bag.rotation.x=-.08+.091*gait*sin(phase*2-.46)+.167*opened;
   bag.rotation.z=-.17-.042*gait*sin(phase-.21)-turn*.052;
   const look=ground?(1-gait)*Math.sin(time*.87)*Math.max(0,Math.cos(time*.63)):0;
   head.rotation.set(-lean*.73*(1-wet)-wet*Math.min(lean*.9,.99-.65*deep)-spine.rotation.x*.54+.023*breath-(climb?.18:0),
     .037*sin(time*1.36)-spine.rotation.y*.61-.21*turn+.128*look,-bank*.32-.072*turn-.033*look);
   if(!wet&&!climb&&st.mode!=='glide')head.rotation.x-=.64*Math.sin(gaze);
   if(resting){head.rotation.set(.06,.16,0);spine.rotation.set(0,0,0);}
   const breeze=.047*sin(time*3.9)+.036*sin(time*6.1+.3);
   tail.rotation.set(.12+(.1*sin(phase-.54)+.17*fast)*gait+opened*.64+wet*.56+wind*.35,0,.085*sin(time*2.6)+gait*.17*sin(phase-.36)-turn*.28);
   scarf.rotation.set(.008+gait*(.2+.28*fast)+opened*1.04+wind*.72-wet*.085+breeze, .11*sin(time*3.8),-.27+.15*sin(time*3.3)+.11*gait*sin(phase)-.34*turn);
   const blink=clamp(1-Math.abs(time%4.56-1.77)*13,0,1);
   eyes.scale.y=resting?.062:1-.965*blink;eyes.position.y=.076-.0035*blink;
   for(const {k,thigh,knee,foot,arm,elbow,hand} of limbs){
     const q=phase+(k>0?PI:0),c=cos(q),lift=Math.max(0,sin(q));
     let upper=-.09+gait*(-c*(.51+.36*fast)-.08),bend=.16+gait*(lift*(.71+.75*fast)+.04);
     let reach=gait*c*(.33+.29*fast)+.04,fold=-.21-gait*(.21+.63*fast),out=.128;
     if(climb){upper=-.86-.47*c;bend=1.24+.36*c;reach=-2.19+.58*c;fold=-.67+sin(q)*.25;out=.31;}
     if(mode==='mantle'){
       // Hands find the lip, elbows flex and the leading knee comes over first.
       const forward=k*pull*(.119+.09*Math.abs(cos(PI*st.pull)));
       const down=root.position.y-.09-tuck*(k>0?.066:.026);
       const flexion=Math.acos(clamp((down*down+forward*forward-.396**2-.388**2)/(2*.396*.388),-1,1));
       upper=-Math.atan2(forward,down)-Math.atan2(.388*sin(flexion),.396+.388*cos(flexion))-lean;
       bend=flexion;
       // Solve in the sagittal plane, reaching only as far as the arm
       // allows. Release as the shoulder passes the contact.
       const y=st.handHeight+.054-root.position.y,z=st.handReach;
       const a=cos(lean)*z-sin(lean)*y,b=.37-cos(lean)*y-sin(lean)*z;
       const l=clamp(Math.hypot(a,b),.13,.59);
       const flex=Math.acos(clamp((l*l-.288**2-.302**2)/(2*.288*.302),-1,1));
       const plant=clamp(st.pull*8,0,1)*clamp((.85-st.pull)*6,0,1)*clamp((z+.27)*4,0,1);
       reach=-.18+plant*(.18-Math.atan2(a,b)+Math.atan2(.302*sin(flex),.288+.302*cos(flex)));
       fold=-.32+plant*(.32-flex);out=.14-.092*plant;
     }
     if(swim){
       const tread=1-drive;
       upper=tread*(-.34-.23*c)-drive*(.094+.67*beat.kick);
       bend=tread*(.72+.31*sin(q))+drive*(.14+1.24*beat.kick);
       reach=tread*(-.7-.16*c)-drive*(2.83-1.95*beat.pull);
       fold=tread*(-.63-.18*sin(q))-drive*(.11+1.32*beat.pull);
       out=.087+.97*beat.sweep;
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
       upper=-1.72-lean;bend=1.31;out=.13;
       reach=oars===undefined?-.41:-.94-.32*sin(oars);fold=oars===undefined?-.82:-.64+.4*sin(oars);
     }
     if(resting){upper=-.09;bend=.15;out=.1;reach=-.07;fold=-.19;}
     if(riding){
       upper=-.91;bend=1.22;out=.105;
       reach=-.54;fold=-1.1;
     }
     thigh.rotation.order='YXZ';
     thigh.position.x=k*(riding?.165:.092);
     thigh.rotation.z=riding?k*.92:k*wet*(.12+.36*beat.kick);
     knee.rotation.z=riding?-k*.88:-k*wet*.19*beat.kick;
     hand.rotation.x=lerp(hand.rotation.x,climb?.43:float?.34:swim?-.16:.08+.06*k,13);
     hand.rotation.z=lerp(hand.rotation.z,k*(float?-.35:swim?.17:-.058),12);
     upper=lerp(thigh.rotation.x,upper*(1-opened)+.23*opened,pull?60:22);
     thigh.rotation.x=upper;knee.rotation.x=lerp(knee.rotation.x,bend*(1-opened)+.47*opened,pull?60:24);
     foot.rotation.x=resting?.13:pull?-lean-upper-knee.rotation.x:lerp(foot.rotation.x,riding?-.32:swim?.41+drive*(.42-.61*beat.kick):ground?-upper-knee.rotation.x+lift*.26:.36,24);
     if(ground&&!seated&&opened<.12&&wet<.15){
       const t=((q/(2*PI)%1)+1)%1;
       const hold=.46-.23*fast, u=clamp((t-hold)/(1-hold),0,1);
       const forward=gait*stride*(t<hold?hold*.5-t:hold*(u*u*(3-2*u)-.5));
       const arc=sin(PI*u)*gait;
       // Draw up the toe earlier on an ascent; leave room to
       // straighten the leg before the downhill heel strike.
       const rise=clamp(incline,-.45,.55);
       const raise=arc*(.096+.164*fast+.12*Math.abs(rise))*(.96+(.42+.42*rise)*cos(PI*u));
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
     arm.rotation.order=swim?'XYZ':'ZXY';arm.rotation.x=lerp(arm.rotation.x,reach*(1-opened)-.34*opened,pull?47:20);
     arm.rotation.z=lerp(arm.rotation.z,k*(out*(1-opened)+1.48*opened),20);elbow.rotation.x=lerp(elbow.rotation.x,fold*(1-opened)-.29*opened,pull?47:19);
   }
   sail.update(st,opened,lean,time);
 }};
}
