// Maren • sewn indigo coat, ochre lining, turned boots, compass satchel and a
// folding ash wing. All profiles are drawn in metres around the articulated rig.
import * as T from 'three/webgpu';
import { attribute, uniform, dot, float, sin as wave, smoothstep, fwidth, normalWorld, positionWorld, normalize, vec3 } from 'three/tsl';
import { blockStudy } from '../game/edition.ts';
import { blockTraveller } from './block-traveller.ts';
import { face,expression } from './face.ts';
import { threads } from './surfaces.ts';
import { ambient,lampLight } from './light.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { R,stripToWorld } from '../ring/const.ts';
import type { createPlayer } from '../game/player.ts';
import { NEAR_CASTER } from './shadows.ts';

type Body=ReturnType<typeof createPlayer>['st'];
const PI=Math.PI,sin=Math.sin,cos=Math.cos,clamp=T.MathUtils.clamp;
const color={skin:0xdaa17e, cheek:0xb86550, flush:0xf3bb82, hair:0x302322, curl:0x58322b,thread:0x915438,
 iris:0x255558,eye:0x160e1c,cream:0xffedc9,linen:0xcac5b3,brass:0xc89752,red:0x8d4132,rust:0x54261d,
 lapis:0x344252,blue:0x495c68,night:0x142735,leather:0x503328,edge:0x744530,pants:0x293440,sole:0x271c20};
const C=color;
type Row=[number,number,number,number?,number?];
function joint(parent:T.Group,x:number,y:number,z:number){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;}
function tailoring(material:T.Material){
 const batch=new Map<T.Group,T.BufferGeometry[]>();
 function piece(parent:T.Group,g:T.BufferGeometry,c:number){
   const geo=g;
   geo.deleteAttribute('uv');const col=new T.Color(c),data=new Float32Array(geo.attributes.position.count*3);
   for(let j=0;j<data.length;j+=3)col.toArray(data,j);
   if(!geo.attributes.color)geo.setAttribute('color',new T.BufferAttribute(data,3));
   const plain=[C.red,C.rust,0x862525,0xd2713f,0xc54929,0xab3727].includes(c);
   const textile=plain||[C.lapis,C.blue,C.night,C.pants].includes(c);
   const leather=[C.leather,C.edge,C.sole].includes(c);
   const surface=new Float32Array(data.length);
   for(let i=0;i<data.length;i+=3){surface[i]=+textile;surface[i+1]=+leather;surface[i+2]=+plain;}
   geo.setAttribute('fabric',new T.BufferAttribute(surface,3));
   if(!geo.attributes.trim)geo.setAttribute('trim',new T.BufferAttribute(new Float32Array(surface.length/3*2).fill(c===C.brass?-1:0),2));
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
     const t=k*PI*2/N;
     // The wool gathers along the waist, with softer creases over the hip.
     const tailored=c===C.lapis||c===C.blue||c===C.pants;
     const fold=tailored?1+.028*cos(7*t+4*y)+.014*sin(13*t+7*y):1;
     const crease=tailored&&x<.1?.006*sin(3*t+14*y)+.004*cos(4*t-11*y):0;
     const drape=(c===C.red||c===C.rust)&&x>.08?.021*cos(t+.44)+.009*sin(t*3.0+y*14):0;
     p.push(m+x*cos(t)*fold,y+drape+crease,n+z*sin(t)*fold);
     if(!i)continue;
     const a=N*(i-1)+k,b=N*(i-1)+(k+1)%N;idx.push(a,a+N,b,b,a+N,b+N);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();piece(o,g,c);
 }
 function finish(){for(const [j,gs] of batch){const m=new T.Mesh(mergeGeometries(gs),material);j.add(m);m.castShadow=m.receiveShadow=true;m.layers.set(NEAR_CASTER);}}
 return {piece,bead,panel,seam,cloth,finish};
}
// The two art studies share only the joint contract, movement and wing.
function sewnTraveller(group:T.Group,kit:ReturnType<typeof tailoring>){
 const {bead,panel,seam,cloth,piece}=kit;
 const root=joint(group,0,0,0),spine=joint(root,0,.88,0),head=joint(spine,0,.602,.013),eyes=joint(head,0,.076,0),tail=joint(head,0,.183,-.165);
 head.scale.set(.862,.866,.86);
 cloth(spine,C.lapis,[[-.102,.218,.173,0,-.011],[-.041,.208,.156],[.014,.19,.135],[.033,.16,.117],[.081,.144,.111],[.103,.149,.106],[.12,.14,.109],[.138,.148,.114],[.151,.141,.11],[.19,.152,.111],[.285,.17,.119,0,.009],[.415,.187,.106],[.473,.14,.096],[.493,.074,.07]],36);
 cloth(spine,C.night,[[-.117,.225,.18,0,-.011],[-.087,.228,.182,0,-.011]],32);
 cloth(spine,C.brass,[[-.11,.23,.184,0,-.011],[-.105,.23,.184,0,-.011]],32);
 cloth(spine,C.leather,[[.025,.182,.141],[.031,.178,.139],[.085,.162,.125],[.094,.162,.126]],32);
 panel(spine,C.brass,0,.058,.134,.086,.049,.018);panel(spine,C.leather,0,.058,.145,.062,.029,.009);
 for(const k of [-1,1]){
   seam(spine,C.brass,.0033,[.028*k,.08,.126],[.035*k,.26,.124],[.045*k,.34,.116],[.108*k,.46,.068]);
   for(let i=0;i<3;i++)bead(spine,C.brass,.029*k,.159+i*.069,.123,.009,.009,.006);
 }
 cloth(spine,C.skin,[[.47,.069,.066],[.517,.056,.055],[.564,.05,.053,0,.008],[.614,.062,.061,0,.009]],24);
 // Split travelling mantle, high collar and leather shoulder strap.
 cloth(spine,C.night,[[.308,.247,.163,0,-.018],[.342,.25,.163,0,-.018],[.365,.241,.158,0,-.013],[.39,.24,.15,0,-.012],[.45,.218,.132],[.475,.172,.126],[.51,.11,.104]],36);
 cloth(spine,C.brass,[[.306,.248,.165,0,-.018],[.313,.248,.165,0,-.018]],32);
 cloth(spine,C.rust,[[.43,.139,.138],[.464,.151,.14],[.53,.11,.099]],32);
 cloth(spine,C.red,[[.44,.143,.148],[.455,.159,.151],[.47,.158,.156],[.477,.148,.147],[.488,.151,.158],[.503,.14,.146],[.506,.124,.132],[.519,.127,.131],[.532,.115,.124],[.548,.085,.084],[.548,.056,.054]],36);
 bead(spine,C.brass,-.095,.453,.142,.025,.026,.012);
 bead(spine,0x495b54,-.095,.453,.154,.017,.018,.006);
 bead(spine,C.brass,-.095,.453,.16,.007,.007,.004);
 // A flat, stitched baldric rather than a round cord. Each edge follows the
 // chest and shoulder independently; a raised welt catches grazing light.
 function strap(points:number[][],width:number){
   const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
   const vertices:number[]=[],indices:number[]=[],left:number[][]=[],right:number[][]=[];
   const N=24;
   for(let i=0;i<=N;i++){
     const t=i/N,pt=curve.getPointAt(t),across=curve.getTangentAt(t).cross(new T.Vector3(0,0,1)).normalize();
     for(const k of [-1,1]){
       const v=pt.clone().addScaledVector(across,k*width*.5).toArray();
       vertices.push(...v);(k<0?left:right).push(v);
     }
     if(i){const a=i*2;indices.push(a-2,a,a-1,a-1,a,a+1);}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();piece(spine,g,C.leather);
   for(const edge of [left,right])seam(spine,C.edge,.0026,...edge.filter((_,i)=>i%3===0));
 }
 strap([[-.101,.457,.139],[-.083,.384,.148],[-.015,.308,.155],[.026,.271,.136],[.117,.178,.089],[.16,.135,.043],[.169,.101,-.021]],.041);
 strap([[.169,.101,-.021],[.147,.133,-.08],[.061,.226,-.132],[.007,.291,-.186],[-.053,.36,-.187],[-.123,.451,-.127]],.04);
 for(const k of [-1,1]){
   panel(spine,C.edge,k*.084,.06,.114,.017,.078,.014,k*.04);
   bead(spine,C.brass,k*.084,.062,.124,.0046,.0046,.003);
   for(let j=0;j<4;j++)bead(spine,C.brass,k*(.112+.012*j),.055,.102-j*.014,.0033,.0033,.003);
 }
 panel(spine,C.brass,0,.057,.152,.047,.006,.005);
 // A soft satchel, its curved flap, straps, clasp and stitched return.
 const bag=joint(spine,.143,.005,-.117);bag.rotation.set(-.08,-.22,-.17);
 cloth(bag,C.leather,[[-.076,.055,.021],[-.064,.077,.043],[.024,.082,.048],[.07,.068,.035],[.078,.037,.011]],28);
 cloth(bag,C.edge,[[.006,.065,.029,0,-.027],[.016,.079,.043,0,-.017],[.049,.081,.045,0,-.007],[.074,.075,.041],[.084,.056,.01]],28);
 for(const k of [-1,1]){
   panel(bag,C.leather,k*.039,-.002,-.052,.017,.105,.011);
   panel(bag,C.brass,k*.039,-.014,-.059,.024,.015,.006);
   bead(bag,C.brass,k*.039,.018,-.061,.004,.004,.003);
 }
 seam(bag,0xb5885b,.0016,[-.066,.016,-.042],[0,.009,-.056],[.066,.016,-.042]);
 // Sewn chart case: built on a true spindle with closed caps, leather
 // suspension loops, two pairs of ferrules and a pin through the lid.
 const tube=joint(spine,0,.176,-.197);tube.rotation.z=-.833;
 cloth(tube,C.leather,[[-.285,.0001,.0001],[-.284,.036,.036],[.283,.036,.036],[.284,.0001,.0001]],24);
 for(const k of [-1,1]){
   for(const [a,b,r] of [[.217,.223,.038],[.23,.25,.041],[.274,.287,.038]]){
     const y=k<0?-b:a;
     cloth(tube,C.brass,[[y,r,r],[y+b-a,r,r]],24);
   }
   cloth(tube,C.edge,[[k*.125-.012,.041,.041],[k*.125+.012,.041,.041]],20);
   bead(tube,C.brass,0,k*.125,-.042,.005,.005,.003);
   bead(tube,C.edge,0,k*.285,0,.036,.007,.036);
 }
 seam(tube,C.edge,.002,[.017,-.225,-.032],[.017,0,-.032],[.017,.225,-.032]);
 for(let j=0;j<8;j++){
   const a=j*PI*.25;
   bead(spine,C.brass,-.095+cos(a)*.02,.453+sin(a)*.02,.15,.0025,.0025,.002);
 }
 // A split coat lining, scalloped shoulder cape, and two ends of a woven scarf.
 for(const k of [-1,1]){
   seam(spine,C.rust,.011,[k*.144,.46,-.047],[k*.15,.457,.035],[k*.079,.448,.129],[0,.447,.147]);
 }
 cloth(spine,0x779393,[[.326,.252,.166,0,-.018],[.33,.252,.166,0,-.018]],36);
 const scarf=joint(spine,-.104,.468,-.117);
 for(const k of [-1,1]){
   const len=k>0?.4:.54;
   for(let i=0;i<10;i++){
     const pt=(j:number,a:number)=>[k*.023+k*j*.0025+a*.038+.016*sin(j*.69),-len*(j/10)+.019*a*(j===10?1:0),-.092*sin(j*PI*.089)-.014*j+.014*a*a];
     for(const a of [-1,0]){
       const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([pt(i,a),pt(i+1,a),pt(i+1,a+1),pt(i,a+1)].flat(),3));
       g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();piece(scarf,g,i===8?C.brass:k>0?C.red:0x862525);
     }
   }
 }
 const features=expression();
 function sculpt(parent:T.Group,{pos,idx,wash}:ReturnType<typeof face>){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('color',new T.Float32BufferAttribute(wash,3));g.setIndex(idx);g.computeVertexNormals();
   if(parent===eyes)g.translate(0,-.076,0);
   piece(parent,g,C.skin);
 }
 sculpt(head,face(74,84));sculpt(head,features.lips);sculpt(head,features.brows);sculpt(eyes,features.eyes);
 for(const k of [-1,1]){
   bead(head,C.skin,k*.105,.05,-.004,.016,.03,.021);
   bead(head,C.brass,k*.115,.025,.006,.0055,.008,.006);
   bead(head,0x50827e,k*.115,.012,.006,.005,.012,.005);
 }
 // Wind-swept locks are tapered along each curve, rather than a cap of
 // intersecting spheres. Flyaway strands taper to a point beside the jaw.
 function lock(parent:T.Group,c:number,w:number,...path:number[][]){
   const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z)));
   const g=new T.TubeGeometry(curve,14,w,7,false),v=g.attributes.position,tmp=new T.Vector3();
   for(let j=0;j<=14;j++){
     const u=j/14,o=curve.getPointAt(u),size=Math.max(.046,Math.sin(PI*(.13+.87*u))**.78);
     for(let k=0;k<8;k++){
       const i=j*8+k;tmp.fromBufferAttribute(v,i).sub(o).multiplyScalar(size).add(o);v.setXYZ(i,tmp.x,tmp.y,tmp.z);
     }
   }
   g.computeVertexNormals();
   const tones=new Float32Array(v.count*3),fibres=new Float32Array(v.count*2),base=new T.Color(c);
   for(let j=0;j<v.count;j++){
     const u=Math.floor(j/8)/14;
     fibres[2*j]=(j%8)*PI*8/7+1.8*sin(9*u)+c%19;fibres[2*j+1]=1;
     const l=.84+.21*sin(PI*u)+.035*cos((j%8)*PI*4/7);
     tones.set([base.r*l,base.g*l,base.b*l],3*j);
   }
   g.setAttribute('trim',new T.BufferAttribute(fibres,2));g.setAttribute('color',new T.BufferAttribute(tones,3));piece(parent,g,c);
 }
 bead(head,C.hair,0,.125,-.044,.124,.138,.146);
 bead(head,0x362721,0,.174,-.032,.095,.06,.117);
 // Combed arc across the crown, gathered into the braid at the nape.
 for(let j=-12;j<=12;j++){
   const f=j/12,h=Math.sqrt(1-.68*f*f),x=f*.115;
   const path=[[-.022+x*.41,.171+.024*h,.116-.014*f*f],
     [x*.66-.008,.15+.107*h,.078-.035*f*f],[x,.142+.132*h,-.018],
     [x*.94,.135+.112*h,-.107],[x*.55,.15+.052*h,-.169],[0,.18,-.2]];
   lock(head,[0x493025,0x563a2b,0x472e25,0x53392b][(j+12)%4],.0091,...path);
   if(j%2===0)lock(head,0x74503b,.00145,...path.map(([a,b,c])=>[a*1.05,b+.007,c]));
 }
 // Hair follows the part over the crown into the braid. Fine ridges
 // lie across broader locks, rather than tubes ending above the forehead.
 for(const k of [-1,1]){
   for(let j=0;j<20;j++){
     const t=j/19,high=sin(t*PI/2),line=cos(t*PI/2);
     const path=[[-.022-.023*high,.175+.096*high,.117*line-.006],
      [k*(.049+.022*high),.142+.104*high+.004*sin(t*9),.112*line-.006],
      [k*(.108-.021*high),.116+.114*high,.064*line-.057*high],
      [k*(.121-.052*high),.122+.087*high,-.055-.059*high],
      [k*.058,.15+.054*high,-.154-.016*high],[0,.182,-.205]];
     lock(head,[0x51362a,0x4b3127,0x482d24,0x533428][j%4],.013-.004*t,...path);
     if(j%2===0)lock(head,j%3?0x694636:0x784733,.0022,...path.map(([x,y,z])=>[x*1.056,y+.007,z*1.046]));
   }
   for(let j=0;j<6;j++){
     const a=j*.0018;
     lock(head,j%2?0x493025:0x573624,.004,[-.022,.183+a,.114],[k*.047,.142+a,.112],[k*.092,.116+a,.076],[k*(.107+a),.074,.054],[k*(.105+a),.014-.009*cos(j),.052+a]);
   }
   lock(head,C.hair,.006,[k*.102,.154,.055],[k*.112,.106,.054],[k*.109,.061,.052],[k*.11,.024,.065],[k*.109,-.015,.078]);
   lock(head,C.curl,.0034,[k*.102,.124,.057],[k*.117,.063,.063],[k*.116,.037,.073],[k*.098,.01,.076]);
   seam(head,C.brass,.0024,[k*.099,.113,.05],[k*.111,.123,.02],[k*.118,.122,-.02]);
 }
 bead(tail,C.hair,0,-.023,-.042,.063,.061,.068);
 cloth(tail,C.brass,[[-.092,.051,.054,0,-.057],[-.064,.057,.059,0,-.058]]);
 for(let j=0;j<7;j++)for(const k of [-1,1]){
   const y=-.084-.039*j;
   lock(tail,k===1?0x462c23:0x382621,.03-j*.002,[k*.023,y+.026,-.063],[k*.024,y,-.078],[0,y-.027,-.103],[-k*.017,y-.041,-.086]);
 }
 bead(tail,C.red,0,-.355,-.086,.028,.017,.024);
 lock(tail,C.curl,.022,[0,-.35,-.083],[.008,-.388,-.093],[.031,-.423,-.071]);
 const limbs=[-1,1].map(k=>{
   const thigh=joint(root,k*.092,.874,0),knee=joint(thigh,0,-.396,0),foot=joint(knee,0,-.388,0);
   cloth(thigh,C.pants,[[-.427,.049,.05],[-.38,.069,.064],[-.22,.078,.093],[-.05,.089,.1],[.041,.074,.076]]);
   bead(knee,C.pants,0,0,0,.069,.073,.068);
   cloth(knee,C.leather,[[-.403,.045,.055],[-.282,.048,.061],[-.17,.062,.074,0,-.009],[-.068,.063,.07],[-.045,.069,.07]]);
   cloth(knee,C.edge,[[-.096,.071,.077],[-.052,.079,.082]]);cloth(knee,C.brass,[[-.085,.075,.08],[-.074,.076,.08]]);
   bead(foot,C.leather,0,-.014,.031,.061,.073,.11);bead(foot,C.sole,0,-.062,.043,.063,.026,.12);bead(foot,C.edge,0,-.037,.079,.062,.044,.085);
   for(const q of [-1,1]){
     seam(foot,C.leather,.003,[q*.049,-.049,-.029],[q*.061,-.044,.057],[q*.044,-.041,.143],[0,-.046,.162]);
     for(let n=0;n<3;n++)seam(foot,C.sole,.0025,[q*.039,.014,.067+n*.018],[0,.032-.006*n,.085+n*.018],[-q*.035,.01,.081+n*.018]);
   }
   cloth(knee,C.leather,[[-.351,.053,.066],[-.343,.054,.066],[-.323,.051,.064],[-.31,.054,.065],[-.299,.05,.063]],20);
   panel(knee,C.brass,k*.056,-.329,.012,.009,.023,.037);
   const arm=joint(spine,k*.183,.389,0),elbow=joint(arm,0,-.288,0),hand=joint(elbow,0,-.245,0);
   // Set-in sleeve and elbow gusset with compression folds below the cuff.
   cloth(arm,C.blue,[[-.297,.054,.057],[-.261,.067,.066],[-.243,.062,.062],[-.22,.07,.072],[-.175,.065,.073],[-.138,.068,.075],[-.083,.07,.078],[-.047,.071,.077],[.012,.065,.073],[.05,.043,.049],[.071,.004,.005]]);
   cloth(arm,C.lapis,[[-.308,.055,.058],[-.27,.067,.07],[-.25,.066,.066],[-.219,.074,.075]]);
   cloth(arm,C.night,[[-.218,.074,.076],[-.201,.073,.075]]);
   bead(elbow,C.lapis,0,0,0,.057,.06,.059);cloth(elbow,C.blue,[[-.248,.039,.04],[-.154,.053,.056],[-.146,.056,.059],[-.134,.05,.055],[-.098,.062,.063],[-.019,.057,.06],[0,.053,.055]]);
   cloth(elbow,C.edge,[[-.252,.043,.043],[-.154,.061,.063],[-.15,.061,.063]]);cloth(elbow,C.brass,[[-.177,.059,.06],[-.165,.061,.063]]);
   for(const u of [-.235,-.192]){
     const r=u<-.2?.049:.057;
     cloth(elbow,C.leather,[[u,r,r+.002],[u+.012,r+.002,r+.003]],20);
     panel(elbow,C.brass,k*r,u+.006,.007,.006,.009,.015);
   }
   bead(hand,C.leather,0,-.041,.006,.029,.057,.042);
   for(let j=0;j<4;j++){
     const z=.035-j*.02,len=[.034,.043,.039,.029][j];
     bead(hand,C.leather,-k*.003,-.071-len*.46,z,.015,len*.77,.011,.04,-.24*k);
     bead(hand,C.leather,-k*.017,-.073-len*1.24,z,.012,len*.45,.010,.02,-.74*k);
     seam(hand,C.edge,.0019,[k*.026,-.03,z],[k*.028,-.056,z],[k*.017,-.079,z]);
   }
   bead(hand,C.leather,-k*.024,-.041,.037,.019,.045,.019,-.48);
   return {thigh,knee,foot,arm,elbow,hand,k};
 });
 return {root,spine,head,eyes,tail,bag,scarf,limbs};
}

export function createMaren(scene:T.Scene,energy:any,fabric:T.DataTexture){
 const mat=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide});
 // Vertex colours in the indirect light preserve the embroidered silhouette at dusk.
 const sunlight=uniform(1);
 const upright=normalize(vec3(positionWorld.x.negate(),positionWorld.y.negate(),0));
 const skyView=dot(normalWorld,upright).mul(.4).add(.6);
 const tag=attribute('fabric','vec3'),weave=threads(fabric,tag.x,tag.y,tag.z);
 // Fine, tapered fibres run along the locks. Fade them below pixel size.
 const trim=attribute('trim','vec2'),strand=trim.x;
 const comb=wave(strand).mul(.19).add(wave(strand.mul(.433)).mul(.13));
 const sheen=comb.mul(smoothstep(0,.5,trim.y)).mul(float(1).sub(smoothstep(.9,3.2,fwidth(strand)))).add(1);
 const metal=trim.y.lessThan(0);
 mat.roughnessNode=metal.select(.36,trim.y.greaterThan(0).select(.5,float(.91).sub(tag.y.mul(.23))));
 mat.metalnessNode=metal.select(.57,0);
 mat.colorNode=vec3(weave.mul(sheen));
 mat.emissiveNode=attribute('color','vec3').mul(weave).mul(ambient(sunlight,skyView,energy).add(lampLight(positionWorld,sunlight,float(.5))).add(.045));
 const kit=tailoring(mat),{bead,seam,finish,piece}=kit;
 const group=new T.Group();group.name='Maren';group.matrixAutoUpdate=false;scene.add(group);
 const makeFigure=blockStudy?blockTraveller:sewnTraveller;
 const {root,spine,head,eyes,tail,bag,scarf,limbs}=makeFigure(group,kit);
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
 return {group,wing,head,limbs,root,rig,update(dt:number,st:Body,time:number,day=1){
   sunlight.value=day;
   const mode=st.mode,ground=mode==='ground',climb=mode==='climb',float=mode==='glide',swim=mode==='swim';
   const lerp=(from:number,to:number,rate:number)=>from+(to-from)*(1-Math.exp(-rate*dt));
   const speed=st.speed;
   if(climb)phase=st.climbPhase*2*PI;
   else phase+=dt*2*PI*(swim?.53+speed*.26:speed/(1.23+Math.min(5,speed)*.335));
   gait=lerp(gait,ground?Math.min(1,speed/1.2):0,18);fast=lerp(fast,clamp((speed-1.9)*.42,0,1),9);
   opened=lerp(opened,float?1:0,10);wet=lerp(wet,swim?1:0,9);
   lean=lerp(lean,swim?clamp(speed*.69,.08,1.23):float?.59+clamp(-st.vh*.03,-.2,.4):climb?.17:gait*.138*fast,9);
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
     -(ground?Math.abs(lateral)*.08+Math.abs(incline)*.12*gait+.083*Math.exp(-st.landed*15):0);
   root.position.y=.863+bob+wet*(-.119+.6*(1-cos(lean))+.024*breath)+opened*.03;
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
   tail.rotation.set(.12+(.1*sin(phase-.54)+.17*fast)*gait+opened*.64+wet*.56,0,.085*sin(time*2.6)+gait*.17*sin(phase-.36)-turn*.28);
   scarf.rotation.set(.008+gait*(.2+.28*fast)+opened*1.04-wet*.085+breeze, .11*sin(time*3.8),-.27+.15*sin(time*3.3)+.11*gait*sin(phase)-.34*turn);
   const blink=clamp(1-Math.abs(time%4.56-1.77)*13,0,1);
   eyes.scale.y=1-.965*blink;eyes.position.y=.076-.0035*blink;
   wing.visible=opened>.018;wing.scale.set(Math.max(.001,opened),opened,opened);wing.rotation.x=-lean+.036*sin(4*time);
   for(const {k,thigh,knee,foot,arm,elbow,hand} of limbs){
     const q=phase+(k>0?PI:0),c=cos(q),lift=Math.max(0,sin(q));
     let upper=-.09+gait*(-c*(.51+.36*fast)-.08),bend=.16+gait*(lift*(.71+.75*fast)+.04);
     let reach=gait*c*(.33+.29*fast)+.04,fold=-.21-gait*(.21+.63*fast),out=.128;
     if(climb){upper=-.86-.47*c;bend=1.24+.36*c;reach=-2.19+.58*c;fold=-.67+sin(q)*.25;out=.31;}
     if(swim){
       const stroke=clamp(speed*.85,0,1);
       upper=.28+.28*c;bend=.53-.35*sin(q);
       reach=-.39-.22*c-stroke*(1.03+1.12*c);fold=-.59+.25*sin(q);out=.82+.37*sin(q);
     }
     if(mode==='air'){
       // Extend into a drop. Keep the lead knee high on take-off and draw
       // both feet back underneath the hips before the landing is resolved.
       const rise=clamp((st.vh+3)/7,0,1),fall=clamp(-st.vh*.19,0,1);
       upper=-.28+rise*(.54*k-.17)+fall*.19;bend=.47+rise*(.45-.22*k)-fall*.22;
       reach=-.18-rise*(.36+.54*k)+fall*.16;fold=-.38-.43*rise;out=.42+fall*.52;
     }
     hand.rotation.x=lerp(hand.rotation.x,climb?.43:float?.34:swim?-.16:.08+.06*k,13);
     hand.rotation.z=lerp(hand.rotation.z,k*(float?-.35:swim?.17:-.058),12);
     upper=lerp(thigh.rotation.x,upper*(1-opened)+.23*opened,22);
     thigh.rotation.x=upper;knee.rotation.x=lerp(knee.rotation.x,bend*(1-opened)+.47*opened,24);
     foot.rotation.x=lerp(foot.rotation.x,ground?-upper-knee.rotation.x+lift*.26:.36,24);
     if(ground&&opened<.12&&wet<.15){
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
