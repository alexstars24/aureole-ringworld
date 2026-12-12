// Maren • sewn indigo coat, ochre lining, turned boots, compass satchel and a
// folding ash wing. All profiles are drawn in metres around the articulated rig.
import * as T from 'three/webgpu';
import { attribute, uniform, dot, float, normalWorld, positionWorld, normalize, vec3 } from 'three/tsl';
import { ambient,lampLight } from './light.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { R,stripToWorld } from '../ring/const.ts';
import type { createPlayer } from '../game/player.ts';
import { NEAR_CASTER } from './shadows.ts';

type Body=ReturnType<typeof createPlayer>['st'];
const PI=Math.PI,sin=Math.sin,cos=Math.cos,clamp=T.MathUtils.clamp;
const color={skin:0xd99269, cheek:0xb86550, flush:0xf3bb82, hair:0x311d23, curl:0x58322b,thread:0x915438,
 iris:0x255558,eye:0x160e1c,cream:0xffedc9,linen:0xcac5b3,brass:0xe7ad51,red:0xb83926,rust:0x72251b,
 lapis:0x304972,blue:0x456387,night:0x17283e,leather:0x5c3224,edge:0x8d5034,pants:0x293440,sole:0x271c20};
const C=color;
type Row=[number,number,number,number?,number?];
function joint(parent:T.Group,x:number,y:number,z:number){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;}
function tailoring(material:T.Material){
 const batch=new Map<T.Group,T.BufferGeometry[]>();
 function piece(parent:T.Group,g:T.BufferGeometry,c:number){
   const geo=g.index?g.toNonIndexed():g;
   geo.deleteAttribute('uv');const col=new T.Color(c),data=new Float32Array(geo.attributes.position.count*3);
   for(let j=0;j<data.length;j+=3)col.toArray(data,j);
   geo.setAttribute('color',new T.BufferAttribute(data,3));
   if(!batch.has(parent))batch.set(parent,[]);batch.get(parent)!.push(geo);
 }
 function bead(o:T.Group,c:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0,roll=0){
   piece(o,new T.SphereGeometry(1,14,10).scale(w,h,d).rotateX(tilt).rotateZ(roll).translate(x,y,z),c);
 }
 function panel(o:T.Group,c:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
   piece(o,new T.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z),c);
 }
 function seam(o:T.Group,c:number,rad:number,...pts:number[][]){
   const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
   piece(o,new T.TubeGeometry(curve,Math.max(4,4*pts.length),rad,5,false),c);
 }
 function cloth(o:T.Group,c:number,rows:Row[],N=16){
   const p:number[]=[],idx:number[]=[];
   for(const [i,[y,x,z,m=0,n=0]] of rows.entries())for(let k=0;k<N;k++){
     const t=k*PI*2/N;p.push(m+x*cos(t),y,n+z*sin(t));
     if(!i)continue;
     const a=N*(i-1)+k,b=N*(i-1)+(k+1)%N;idx.push(a,a+N,b,b,a+N,b+N);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();piece(o,g,c);
 }
 function finish(){for(const [j,gs] of batch){const m=new T.Mesh(mergeGeometries(gs),material);j.add(m);m.castShadow=m.receiveShadow=true;m.layers.set(NEAR_CASTER);}}
 return {piece,bead,panel,seam,cloth,finish};
}
export function createMaren(scene:T.Scene,energy:any){
 const mat=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide});
 // Vertex colours in the indirect light preserve the embroidered silhouette at dusk.
 const sunlight=uniform(1);
 const upright=normalize(vec3(positionWorld.x.negate(),positionWorld.y.negate(),0));
 const skyView=dot(normalWorld,upright).mul(.4).add(.6);
 mat.emissiveNode=attribute('color','vec3').mul(ambient(sunlight,skyView,energy).add(lampLight(positionWorld,sunlight,float(.5))).add(.045));
 const {bead,panel,seam,cloth,finish,piece}=tailoring(mat);
 const group=new T.Group();group.name='Maren';group.matrixAutoUpdate=false;scene.add(group);
 const root=joint(group,0,0,0),spine=joint(root,0,.88,0),head=joint(spine,0,.584,.017),eyes=joint(head,0,.086,0),tail=joint(head,0,.145,-.127);
 cloth(spine,C.lapis,[[-.16,.21,.147,0,-.018],[-.055,.178,.13],[.033,.15,.112],[.13,.133,.096],[.285,.166,.119,0,.009],[.415,.187,.106],[.473,.14,.096],[.493,.074,.07]]);
 cloth(spine,C.brass,[[-.168,.211,.149,0,-.018],[-.151,.209,.148,0,-.018]]);
 cloth(spine,C.leather,[[.029,.16,.123],[.092,.15,.113]]);
 panel(spine,C.brass,0,.058,.117,.086,.049,.018);panel(spine,C.leather,0,.058,.128,.061,.027,.009);
 for(const k of [-1,1]){
   seam(spine,C.brass,.0033,[.028*k,.08,.112],[.035*k,.26,.124],[.045*k,.34,.116],[.108*k,.46,.068]);
   for(let i=0;i<3;i++)bead(spine,C.brass,.029*k,.159+i*.069,.123,.009,.009,.006);
 }
 bead(spine,C.skin,0,.494,.01,.066,.11,.06);
 // Split travelling mantle, high collar and leather shoulder strap.
 cloth(spine,C.night,[[.308,.245,.162,0,-.018],[.39,.24,.15,0,-.012],[.46,.205,.129],[.51,.11,.104]]);
 cloth(spine,C.brass,[[.306,.246,.163,0,-.018],[.319,.246,.162,0,-.018]]);
 cloth(spine,C.rust,[[.43,.143,.154],[.464,.161,.14],[.53,.11,.099]]);
 cloth(spine,C.red,[[.442,.153,.146],[.483,.163,.155],[.527,.105,.103],[.534,.081,.078]]);
 bead(spine,C.brass,-.095,.453,.125,.026,.027,.012);
 seam(spine,C.edge,.019,[-.145,.43,.081],[.005,.29,.138],[.17,.128,.043],[.165,.104,-.068],[.035,.29,-.176],[-.122,.457,-.106]);
 panel(spine,C.leather,.146,.01,-.089,.146,.145,.087,-.17);panel(spine,C.edge,.15,.044,-.139,.141,.07,.021,-.17);bead(spine,C.brass,.151,.022,-.153,.012,.012,.006);
 // A chart tube with paired gilded ferrules worn diagonally across the back.
 seam(spine,C.leather,.042,[-.218,-.014,-.155],[-.002,.176,-.189],[.209,.365,-.169]);
 for(const k of [-1,1])seam(spine,C.brass,.045,[k*.18,.175+k*.161,-.17],[k*.197,.175+k*.176,-.168]);
 // Face planes, inset eyes, irises, lids, parted fringe, hair gathered at the nape.
 cloth(head,C.skin,[[-.051,.016,.015,0,.069],[-.038,.061,.075,0,.036],[.007,.102,.098,0,.019],[.072,.127,.119,0,.011],[.143,.128,.126],[.205,.1,.089],[.236,.026,.028]],24);
 bead(head,C.skin,0,.044,.13,.017,.024,.017);bead(head,C.cheek,0,.006,.117,.028,.0058,.006);
 bead(head,C.hair,0,.134,-.034,.146,.144,.152);
 for(const k of [-1,1]){
   bead(head,C.skin,k*.123,.053,0,.022,.037,.023);
   bead(head,C.brass,k*.138,.011,.01,.009,.019,.008);
   bead(eyes,C.cream,k*.054,-.012,.117,.033,.015,.011);
   bead(eyes,C.iris,k*.052,-.012,.125,.013,.015,.006);bead(eyes,C.eye,k*.052,-.011,.13,.008,.012,.003);
   bead(eyes,0xffffff,k*.05-.004,-.005,.134,.0038,.0038,.0038);
   seam(eyes,C.hair,.0035,[k*.023,-.009,.129],[k*.055,.004,.127],[k*.089,-.007,.112]);
   seam(head,C.hair,.005,[k*.022,.112,.128],[k*.067,.119,.117],[k*.09,.108,.105]);
   bead(head,C.curl,k*.116,.12,.029,.035,.098,.082,.31,-k*.12);
   seam(head,C.hair,.012,[k*.094,.18,.072],[k*.119,.082,.088],[k*.114,.016,.063],[k*.122,-.02,.055]);
   for(let j=0;j<5;j++)seam(head,j%2?C.hair:C.curl,.009,[k*(.02+j*.017),.238-j*.008,.066],[k*(.054+j*.017),.244-j*.018,-.051],[k*.088,.166,-.144],[0,.15,-.16]);
 }
 bead(head,C.hair,-.05,.184,.081,.102,.061,.057,0,.34);
 bead(head,C.curl,.081,.187,.068,.067,.055,.061,0,-.61);
 bead(tail,C.hair,0,-.027,-.064,.076,.096,.07,.48);
 cloth(tail,C.brass,[[-.109,.044,.047,0,-.082],[-.081,.057,.054,0,-.079]]);
 for(let j=0;j<6;j++)for(const k of [-1,1])bead(tail,k===1?C.curl:C.hair,k*.013,-.122-.043*j,-.09,.033-j*.002,.044,.037-j*.003,0,k*.64);
 bead(tail,C.red,0,-.369,-.09,.027,.018,.024);
 const limbs=[-1,1].map(k=>{
   const thigh=joint(root,k*.092,.874,0),knee=joint(thigh,0,-.396,0),foot=joint(knee,0,-.388,0);
   cloth(thigh,C.pants,[[-.427,.049,.05],[-.38,.069,.064],[-.22,.078,.093],[-.05,.089,.1],[.041,.074,.076]]);
   bead(knee,C.pants,0,0,0,.069,.073,.068);
   cloth(knee,C.leather,[[-.403,.045,.055],[-.282,.048,.061],[-.17,.062,.074,0,-.009],[-.068,.063,.07],[-.045,.069,.07]]);
   cloth(knee,C.edge,[[-.096,.071,.077],[-.052,.079,.082]]);cloth(knee,C.brass,[[-.085,.075,.08],[-.074,.076,.08]]);
   bead(foot,C.leather,0,-.014,.031,.061,.073,.11);bead(foot,C.sole,0,-.062,.043,.063,.026,.12);bead(foot,C.edge,0,-.037,.079,.062,.044,.085);
   const arm=joint(spine,k*.189,.389,0),elbow=joint(arm,0,-.288,0),hand=joint(elbow,0,-.245,0);
   bead(arm,C.blue,0,-.096,0,.073,.167,.078);cloth(arm,C.lapis,[[-.307,.053,.056],[-.18,.068,.066],[-.08,.061,.072]]);
   bead(elbow,C.lapis,0,0,0,.054,.06,.056);cloth(elbow,C.blue,[[-.248,.039,.04],[-.13,.054,.056],[0,.053,.055]]);
   cloth(elbow,C.edge,[[-.252,.043,.043],[-.154,.055,.056]]);cloth(elbow,C.brass,[[-.177,.055,.055],[-.165,.057,.057]]);
   bead(hand,C.leather,0,-.054,.01,.038,.081,.046);bead(hand,C.leather,-k*.024,-.034,.042,.024,.048,.022,-.35);
   return {thigh,knee,foot,arm,elbow,hand,k};
 });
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
 finish();
 const pitch=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),fwd=new T.Vector3(),pt=new T.Vector3();
 let phase=0,fast=0,gait=0,lean=0,opened=0,wet=0,bank=0,breath=0;
 return {group,wing,head,limbs,root,update(dt:number,st:Body,time:number,day=1){
   sunlight.value=day;
   const mode=st.mode,ground=mode==='ground',climb=mode==='climb',float=mode==='glide',swim=mode==='swim';
   const lerp=(from:number,to:number,rate:number)=>from+(to-from)*(1-Math.exp(-rate*dt));
   const speed=st.speed;
   if(climb)phase=st.climbPhase*2*PI;
   else phase+=dt*2*PI*(swim?.53+speed*.26:speed/(1.23+Math.min(5,speed)*.335));
   gait=lerp(gait,ground?Math.min(1,speed/1.2):0,18);fast=lerp(fast,clamp((speed-1.9)*.42,0,1),9);
   opened=lerp(opened,float?1:0,10);wet=lerp(wet,swim?1:0,9);
   lean=lerp(lean,swim?clamp(speed*.69,.08,1.23):float?.59+clamp(-st.vh*.03,-.2,.4):climb?.17:gait*.138*fast,9);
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
     -(ground?Math.abs(lateral)*.08+Math.abs(incline)*.12*gait+.083*Math.exp(-st.landed*15):0);
   root.position.y=.863+bob+wet*(-.119+.6*(1-cos(lean))+.024*breath)+opened*.03;
   root.rotation.set(lean,0,bank,'ZXY');
   for(const l of limbs)l.thigh.position.y=0;
   spine.position.y=.006+.004*breath;wing.position.y=.81;
   spine.rotation.y=.154*gait*cos(phase);spine.rotation.z=.033*gait*sin(phase);
   head.rotation.set(-lean*.73+.027*breath,.051*sin(time*1.36)-spine.rotation.y*.6,-bank*.32);
   tail.rotation.set(.13+.04*sin(phase)*gait+.1*fast+opened*.42,0,.16*sin(time*2.6)*(.3+gait));
   eyes.scale.y=Math.max(.07,Math.min(1,Math.abs(time%4.56-1.42)*18));
   wing.visible=opened>.018;wing.scale.set(Math.max(.001,opened),opened,opened);wing.rotation.x=-lean+.036*sin(4*time);
   for(const {k,thigh,knee,foot,arm,elbow} of limbs){
     const q=phase+(k>0?PI:0),c=cos(q),lift=Math.max(0,sin(q));
     let upper=-.09+gait*(-c*(.51+.36*fast)-.08),bend=.16+gait*(lift*(.71+.75*fast)+.04);
     let reach=gait*c*(.33+.29*fast)+.04,fold=-.21-gait*(.21+.63*fast),out=.128;
     if(climb){upper=-.86-.47*c;bend=1.24+.36*c;reach=-2.19+.58*c;fold=-.67+sin(q)*.25;out=.31;}
     if(swim){upper=.4+.25*c;bend=.42+.24*sin(q);reach=-1.72+1.21*c;fold=-.6;out=.78+.38*sin(q);}
     if(mode==='air'){upper=-.39+.29*k;bend=.75;reach=-.29;fold=-.36;out=.77;}
     upper=lerp(thigh.rotation.x,upper*(1-opened)+.23*opened,22);
     thigh.rotation.x=upper;knee.rotation.x=lerp(knee.rotation.x,bend*(1-opened)+.47*opened,24);
     foot.rotation.x=lerp(foot.rotation.x,ground?-upper-knee.rotation.x+lift*.26:.36,24);
     if(ground&&opened<.12&&wet<.15){
       const t=q/(2*PI)%1, stride=1.23+Math.min(5,speed)*.335;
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
       reach=(forward*1.43+gait*.04)+.02;
     } else foot.rotation.z*=Math.exp(-14*dt);
     arm.rotation.order='ZXY';arm.rotation.x=lerp(arm.rotation.x,reach*(1-opened)-.72*opened,20);
     arm.rotation.z=lerp(arm.rotation.z,k*(out*(1-opened)+1.75*opened),20);elbow.rotation.x=lerp(elbow.rotation.x,fold-.36*opened,19);
   }
 }};
}
