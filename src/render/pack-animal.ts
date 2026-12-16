// A fitted road saddle on a shorn six-legged Woolback. One set of
// geometry per detail level. The travelling colours are dyed into the
// blanket and coat, not separate draw calls for each buckle or lock.
import * as T from 'three/webgpu';
import {attribute,positionWorld,positionGeometry,normalWorld,vec3,float,dot,normalize,mx_noise_float,varying} from 'three/tsl';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {NEAR_CASTER} from './shadows.ts';
import {ambient,lampLight} from './light.ts';
import {threads} from './surfaces.ts';
import {mulberry} from '../ring/noise.ts';
import {R,stripToWorld} from '../ring/const.ts';
import {gap, type Pose} from '../ring/country.ts';
import {relay,hooves,saddleHeight,strideLength,seatRise,type Mount} from '../ring/bridle.ts';

const {sin,cos,PI}=Math,{clamp}=T.MathUtils,axis=new T.Vector3(0,1,0);
const leather=0x633a22,edge=0x925735,metal=0xce9951,black=0x231923,hoof=0x30251d,bone=0xdec396;
const dyes=[[0xd7b887,0x257471],[0xac8061,0xa03923],[0xf3ddb4,0x36536a],[0x967866,0x317664],
 [0xdac7a7,0x8d2c28],[0xbb8051,0x394d7a],[0xf1d3ab,0x9c5523],[0x9d7967,0x397d81],[0xdfb877,0x7f3034]];
type V=[number,number,number];
const part=(parent:T.Group,name:string,x=0,y=0,z=0)=>{
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
};

// Indexed sections along the spine. Each row gives length, centre
// height, half breadth and depth. Adjacent rows share their normals.
function mantle(rows:number[][],sides=24){
  const p:number[]=[],idx:number[]=[];
  rows.forEach(([z,y,w,h],j)=>{
    for(let k=0;k<sides;k++){
      const a=k*2*PI/sides,r=1+.031*sin(5*a+z*9)+.025*cos(8*a+z*3);
      p.push(r*w*sin(a),y+h*cos(a)*r,z);
      if(j){
        const i=j*sides+k,t=j*sides+(k+1)%sides;
        idx.push(i-sides,i,t-sides,t-sides,i,t);
      }
    }
  });
  const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;
}

function model(mat:T.Material,far:boolean){
  const root=new T.Group(),rnd=mulberry(704),body=part(root,'back'),list:T.BufferGeometry[]=[];
  // Surface kinds: fleece, leather, blanket, brass. Undyed parts carry
  // their own colour. All small pieces of a moving joint are one mesh.
  function paint(g:T.BufferGeometry,tint:number,kind=0){
    g.deleteAttribute('uv');
    const p=g.attributes.position,c=new T.Color(tint),data=new Float32Array(3*p.count);
    const tags=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const light=kind===1?.91+.09*cos(19*p.getZ(i)+5*p.getY(i))+.025*sin(p.getX(i)*28):1;
      data[i*3]=c.r*light;data[i*3+1]=c.g*light;data[i*3+2]=c.b*light;
      tags[i]=tint===metal?4:tint===leather||tint===edge?2:kind;
    }
    g.setAttribute('color',new T.BufferAttribute(data,3));g.setAttribute('hide',new T.BufferAttribute(tags,1));list.push(g);
  }
  function bind(group:T.Group){
    if(!list.length)return;
    const mesh=new T.Mesh(mergeGeometries(list),mat);
    mesh.layers.set(NEAR_CASTER);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    list.length=0;
  }
  function curve(c:number,r:number,...v:V[]){
    const line=new T.CatmullRomCurve3(v.map(p=>new T.Vector3(...p)));
    paint(new T.TubeGeometry(line,Math.max(3,v.length*2),r,5,false),c);
  }
  function form(c:number,p:V,r:V,tilt=0,roll=0,k=0,steps=8){
    const n=far?5:steps;
    paint(new T.SphereGeometry(1,n,Math.max(3,n-2)).scale(...r).rotateX(tilt).rotateZ(roll).translate(...p),c,k);
  }
  function block(c:number,p:V,d:V,k=0){
    paint(new T.BoxGeometry(...d).translate(...p),c,k);
  }
  function loop(p:V,r:number,wire:number){
    paint(new T.TorusGeometry(r,wire,5,14).rotateY(PI/2).translate(...p),metal);
  }
  paint(mantle([[-1.17,1.07,.01,.08],[-1.11,1.06,.263,.29],[-.91,1.04,.443,.43],
    [-.66,1.03,.518,.49],[-.34,1.06,.456,.445],[0,1.04,.413,.405],[.34,1.05,.439,.43],
    [.69,1.06,.506,.47],[.91,1.08,.437,.424],[1.09,1.13,.318,.316],[1.17,1.16,.043,.087]],far?9:24),0xfff2dc,1);
  // A dark countershade under the chin and belly. Locks turn down over
  // each shoulder and stop where the saddle has rubbed the coat short.
  for(const k of [-1,1]){
    if(!far)for(let j=0;j<3;j++)for(let i=0;i<23;i++){
      const z=i*.088-1+rnd()*.053,shoulder=Math.abs(z);
      if(shoulder<.39&&j>0)continue;
      const x=(.306+.126*Math.sin(shoulder*2.63)-.124*Math.max(0,shoulder-.85)*5)+.018*j;
      form(j===0?0xd9c4ac:0xfaf1dd,[k*x,.752+.158*j+rnd()*.043,z],[.092,.135+.139*rnd(),.098],.26,k*(.097-rnd()*.52),1,6);
    }
    // The breast band takes the load from both panniers.
    curve(leather,.039,[k*.269,1.517,.227],[k*.47,1.344,.435],[k*.514,1.211,.808],[k*.374,1.012,1.104],[0,.908,1.24]);
    if(!far){
      loop([k*.48,1.337,.439],.051,.012);
      curve(edge,.024,[k*.457,1.351,.403],[k*.464,1.216,.378],[k*.394,.766,.333],[0,.593,.346]);
      curve(metal,.008,[k*.49,1.34,.421],[k*.505,1.292,.605],[k*.528,1.218,.826]);
    }
    curve(edge,.045,[k*.319,1.426,-.31],[k*.465,1.148,-.291],[k*.409,.78,-.291],[0,.584,-.293]);
    if(!far)for(const side of [-1,1]){
      curve(metal,.008,[k*.491,1.268+side*.024,.791],[k*.455,1.104+side*.024,1.013],[k*.33,1.012+side*.024,1.135]);
    }
    // Coarse woven pad with a herringbone border, a rolled felt pocket,
    // copper hasps and two long foot leathers.
    block(0xffffff,[k*.437,1.211,-.163],[.09,.53,1.013],3);
    if(!far){
      for(const h of [.989,1.057,1.4])block(bone,[k*.485,h,-.163],[.016,.021,1.017]);
      for(let j=-5;j<6;j++)for(const side of [-1,1]){
        paint(new T.BoxGeometry(.014,.048,.019).rotateX(side*.79).translate(k*.486,1.022,j*.087-.163+side*.016),0xe5b467);
      }
      for(let i=0;i<22;i++)form(bone,[k*.468,.931,-.634+i*.045],[.015,.052,.013],.13,k*.21,0,5);
    }
    // The stiff hide sides are folded around the loads; a softer
    // flap closes over the straps. Leave room by the knee.
    const pocket=(rows:number[][],x:number,col:number)=>{
      const g=mantle(rows,far?8:20),pos=g.attributes.position;
      for(let j=0;j<pos.count;j++){
        const a=(j%(far?8:20))*2*PI/(far?8:20);
        pos.setXY(j,pos.getX(j)*Math.pow(Math.max(.15,Math.abs(sin(a))),-.48),
          pos.getY(j)*Math.pow(Math.max(.15,Math.abs(cos(a))),-.48));
      }
      g.computeVertexNormals();
      paint(g.rotateX(-PI/2).rotateZ(-k*.086).translate(k*x,1.169,-.68),col);
    };
    pocket([[-.262,0,.031,.14],[-.228,0,.153,.262],[-.174,0,.186,.285],[.041,0,.182,.295],
      [.171,0,.153,.282],[.212,0,.112,.19],[.22,0,.049,.084]],.544,leather);
    pocket([[.01,0,.18,.282],[.019,0,.2,.317],[.155,0,.192,.308],[.219,0,.17,.28],
      [.261,0,.118,.233],[.267,0,.014,.12]],.555,edge);
    if(!far){
      curve(0x39241b,.011,[k*.608,1.178,-.996],[k*.739,1.174,-.949],[k*.759,1.153,-.682],[k*.739,1.179,-.419],[k*.611,1.191,-.373]);
      for(let j=0;j<14;j++)block(bone,[k*.762,1.209,-.907+j*.035],[.006,.005,.02]);
      for(const d of [-.82,-.55]){
        curve(leather,.025,[k*.428,1.46,d],[k*.701,1.412,d],[k*.759,1.235,d],[k*.724,1.007,d]);
        block(metal,[k*.766,1.14,d],[.021,.071,.085]);
        block(black,[k*.78,1.14,d],[.009,.046,.057]);
        block(metal,[k*.79,1.14,d],[.01,.048,.01]);
        form(metal,[k*.757,1.053,d],[.011,.01,.012]);
      }
      curve(leather,.028,[k*.22,1.58,.061],[k*.485,1.343,.148],[k*.505,.928,.129]);
      curve(metal,.018,[k*.504,.981,.144],[k*.505,.884,.024],[k*.51,.81,.053],[k*.513,.817,.292],[k*.51,.9,.279],[k*.505,.981,.144]);
    }
  }
  form(0xffffff,[0,1.442,-.116],[.477,.114,.555],0,0,3,12);
  form(leather,[0,saddleHeight-.078,0],[.347,.087,.431],0,0,0,14);
  for(const z of [-.341,.331])form(edge,[0,1.565,z],[.321,.139,.104],0,0,0,11);
  form(0xffffff,[0,1.538,-.793],[.513,.131,.17],0,0,3,12);
  if(!far)for(const x of [-.28,.28]){
    paint(new T.TorusGeometry(.149,.025,6,17).rotateY(PI/2).translate(x,1.54,-.793),leather);
    block(metal,[x,1.713,-.793],[.071,.019,.067]);
  }
  bind(body);
  const tail=part(body,'tail',0,1.21,-1.046);
  form(0xe6d6bf,[0,-.19,-.14],[.127,.308,.11],.52,0,1);
  form(0xa4816a,[0,-.45,-.253],[.11,.177,.102],.23,0,1);
  bind(tail);

  const neck=part(body,'neck',0,1.163,.767);
  paint(mantle([[-.22,.036,.266,.267],[.08,.096,.364,.403],[.27,.209,.327,.372],
    [.398,.303,.26,.31],[.57,.435,.183,.196],[.66,.464,.088,.143]],far?8:19),0xfff0cf,1);
  if(!far)for(let j=0;j<36;j++){
    const a=rnd()*PI*2,d=rnd()*.495;
    form(j%3?0xfff2df:0xe4d6be,[sin(a)*(.356-d*.259),d*.71+cos(a)*(.38-d*.17)+.127,d],
      [.072,.123,.08],-.34,.08,1,6);
  }
  bind(neck);
  const head=part(neck,'head',0,.467,.568);
  paint(mantle([[-.186,.026,.025,.06],[-.113,.034,.178,.156],[.016,.027,.227,.221],
    [.135,.009,.208,.192],[.216,-.037,.166,.159],[.347,-.105,.129,.098],[.42,-.105,.101,.088],
    [.449,-.11,.011,.045]],far?7:22),0x744b38);
  form(0xe3c398,[0,-.109,.352],[.148,.105,.137],.17,0,0,12);
  form(0x3e2723,[0,-.091,.452],[.105,.056,.048],.22,0,0,11);
  if(!far){
    curve(0xf9e8c0,.062,[0,.186,-.08],[0,.193,.101],[0,.102,.203],[0,.011,.299]);
    curve(black,.007,[-.105,-.141,.404],[0,-.161,.464],[.105,-.141,.404]);
    curve(leather,.018,[-.146,-.132,.314],[-.119,-.015,.334],[0,.013,.348],[.119,-.015,.334],[.146,-.132,.314]);
  }
  for(const k of [-1,1]){
    form(0x2d201e,[k*.19,.051,.137],[.028,.039,.059],0,0,0,11);
    form(0x8a491f,[k*.211,.052,.141],[.015,.031,.039],0,0,0,10);
    form(black,[k*.222,.052,.142],[.01,.022,.03]);
    if(!far){
      form(0xfff3d8,[k*.228,.071,.156],[.007,.008,.009]);
      form(black,[k*.067,-.078,.484],[.025,.016,.01]);
      form(0x905638,[k*.193,.084,.139],[.03,.025,.083],.113,k*.177);
      curve(0x31201a,.006,[k*.217,.057,.091],[k*.227,.079,.122],[k*.211,.06,.179]);
      loop([k*.173,-.083,.239],.044,.009);
      curve(leather,.017,[k*.153,.167,-.108],[k*.222,.023,.021],[k*.203,-.055,.143],[k*.168,-.083,.238],[k*.146,-.071,.349]);
      curve(metal,.008,[k*.187,.16,-.09],[k*.216,.072,-.05],[k*.223,.023,.023]);
    }
    // Two swept hooks frame the view from the saddle.
    const horn:V[]=[[k*.136,.2,-.041],[k*.236,.307,-.119],[k*.265,.332,-.241],[k*.223,.31,-.313],[k*.17,.26,-.324]];
    for(let i=0;i<4;i++){
      const a=new T.Vector3(...horn[i]),v=new T.Vector3(...horn[i+1]).sub(a);
      const r=.062-i*.014;
      paint(new T.CylinderGeometry(r-.013,r,v.length()+.022,far?5:9).translate(0,v.length()/2,0)
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,v.normalize())).translate(a.x,a.y,a.z),i<2?0x9d7b50:bone);
    }
  }
  bind(head);
  for(const k of [-1,1]){
    const ear=part(head,'ear'+k,k*.165,.124,-.042);
    form(0xbf9d74,[k*.123,.034,-.069],[.169,.07,.064],.1,k*.28,1);
    form(0x804635,[k*.153,.041,-.02],[.106,.036,.022],0,k*.28);
    bind(ear);
  }
  if(!far){
    const lids=part(head,'lids',0,.091,.14);
    for(const k of [-1,1])form(0x734636,[k*.209,-.038,0],[.03,.056,.059]);
    bind(lids);
  }
  for(let i=0;i<6;i++){
    const {row,side}=hooves[i],thigh=part(body,'thigh'+i,side*.292,.892,row);
    form(0xcbb9a4,[0,-.143,0],[.136,.286,.148],0,0,1);
    form(0x7c5141,[0,-.33,0],[.076,.14,.08]);
    bind(thigh);
    const knee=part(thigh,'knee'+i,0,-.438,0);
    form(0x604330,[0,-.163,.003],[.067,.266,.079]);
    form(0xbaa184,[0,-.309,0],[.079,.081,.087],.31);
    bind(knee);
    const shoe=part(knee,'shoe'+i,0,-.419,0);
    for(const j of [-1,1])form(hoof,[j*.043,0,.033],[.045,.069,.115],.09);
    bind(shoe);
  }
  return root;
}

type Contact=(side:number)=>T.Object3D|undefined;
type Ground=(s:number,z:number,h?:number)=>number;
function rig(prototype:T.Group,index:number){
  const root=prototype.clone(),[coat,blanket]=dyes[index].map(t=>new T.Color(t));
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    // Share all vertex data except dye. Avoid material and pipeline
    // variants for the differently coloured partners at each relay.
    const src=o.geometry as T.BufferGeometry,g=new T.BufferGeometry();
    g.setIndex(src.index);
    for(const k in src.attributes)g.setAttribute(k,src.attributes[k]);
    const ink=src.attributes.hide,col=src.attributes.color.clone();
    for(let j=0;j<ink.count;j++){
      const kind=ink.getX(j),dye=kind===1?coat:kind===3?blanket:null;
      if(dye)col.setXYZ(j,col.getX(j)*dye.r,col.getY(j)*dye.g,col.getZ(j)*dye.b);
    }
    g.setAttribute('color',col);o.geometry=g;
  });
  const get=(name:string)=>root.getObjectByName(name)!;
  const legs=hooves.map((leg,i)=>({...leg,thigh:get('thigh'+i),knee:get('knee'+i),shoe:get('shoe'+i)}));
  return {root,legs,lids:root.getObjectByName('lids'),back:get('back'),tail:get('tail'),neck:get('neck'),head:get('head'),ears:[get('ear-1'),get('ear1')]};
}

export function packStock(scene:T.Scene,cloth:T.DataTexture,energy:any,shadow:any,sun:any){
  const animals=relay(),mat=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide});
  const tag=attribute('hide','float'),fleece=tag.equal(1),wool=tag.equal(3),skin=tag.equal(2),brass=tag.equal(4);
  const fibre=threads(cloth,float(fleece.or(wool)),float(skin),float(fleece));
  const curl=mx_noise_float(positionGeometry.mul(vec3(36,17,38))).mul(.47).add(.98);
  const clothLight=fibre.mul(fleece.select(curl,1));
  const up=normalize(vec3(positionWorld.x.negate(),positionWorld.y.negate(),0));
  const day=varying(shadow({P:positionWorld,L:sun}),'vPackDay');
  mat.colorNode=vec3(clothLight);
  mat.roughnessNode=brass.select(.39,skin.select(.68,.902));
  mat.metalnessNode=brass.select(.52,0);
  mat.emissiveNode=attribute('color','vec3').mul(clothLight).mul(
    ambient(day,dot(normalWorld,up).mul(.4).add(.6),energy).add(lampLight(positionWorld,day)).add(.024));
  const close=model(mat,false),far=model(mat,true);
  const line=new T.CylinderGeometry(.007,.009,1,5).translate(0,.5,0);
  const cord=new T.MeshStandardMaterial({color:leather,roughness:.71});
  const rides=animals.map((q,i)=>{
    const fine=rig(close,i),rough=rig(far,i);
    const frame=new T.Group();frame.name='Road Woolback '+i;frame.matrixAutoUpdate=false;
    frame.add(fine.root,rough.root);scene.add(frame);
    const reins=[-1,1].map(side=>{
      const mesh=new T.Mesh(line,cord);
      mesh.receiveShadow=true;scene.add(mesh);mesh.visible=false;
      return {side,mesh};
    });
    return {q,i,fine,rough,frame,reins};
  });
  const f=new T.Vector3(),right=new T.Vector3(),out=new T.Vector3(),end=new T.Vector3(),origin=new T.Vector3();
  function update(time:number,seen:Pose,mounted:Mount|null,ground:Ground,grip:Contact){
    for(const {q,i,frame,reins,fine,rough} of rides){
      const dist=gap(seen,q),on=q===mounted;
      frame.visible=dist<256;
      for(const r of reins)r.mesh.visible=frame.visible&&dist<36;
      if(!frame.visible)continue;
      const near=on||dist<36;
      fine.root.visible=near;rough.root.visible=!near;
      const {back,tail,neck,head,legs,ears,lids}=near?fine:rough;
      const a=q.s/R,cs=cos(a),sn=sin(a),c=cos(q.yaw),s=sin(q.yaw);
      f.set(cs*c,sn*c,s);out.set(-sn,cs,0);right.crossVectors(out,f);
      frame.matrix.makeBasis(right,out,f).setPosition(origin.fromArray(stripToWorld(q.s,q.h,q.z)));
      frame.matrixWorldNeedsUpdate=true;
      const t=time+i*19.2,move=Math.min(1,Math.abs(q.speed)/2.4),phase=2*PI*q.stride;
      const bounce=seatRise(q),tilt=q.pitch,u=sin(tilt),v=cos(tilt);
      back.position.set(0,saddleHeight*(1-v)+bounce,saddleHeight*u);
      back.rotation.set(-tilt,0,.016*sin(phase)*move+.018*q.turn);
      tail.rotation.y=sin(t*2.48)*(.22+.54*Math.max(0,cos(t*.63))**7);
      const closeBy=dist<4.1,quiet=on?0:clamp((time-q.attention)*1.93,0,1);
      const feed=quiet*(closeBy?.09:1)*clamp(.33+1.53*sin(t*.41),0,1);
      neck.rotation.x=feed*1.45+.041*sin(t*1.78)+move*.069*cos(phase*2+.28);
      const glance=Math.atan2(seen.z-q.z,seen.s-q.s)-q.yaw;
      neck.rotation.y=on?-.19*q.turn:closeBy?clamp(-sin(glance)*.68,-.59,.59):.17*sin(.7*t);
      head.rotation.x=.13+.17*feed+.043*sin(t*2.1)-(on?0:.29*(1-quiet));
      head.rotation.z=.062*sin(t*1.49);
      if(lids)lids.scale.y=.016+.984*clamp(1-Math.abs(t%5.77-2.46)*9,0,1);
      for(let j=0;j<2;j++)ears[j].rotation.z=(j?1:-1)*(.22+.24*sin(t*1.89+j)+.48*Math.max(0,sin(t*3.17+j*2))**11);
      for(const {thigh,knee,shoe,row,side,phase:shift} of legs){
        const step=(q.stride+shift)%1+1,b=step%1,hold=.334;
        const swing=clamp((b-hold)/(1-hold),0,1);
        const dz=move*strideLength(q.speed)*(b<hold?.5*hold-b:hold*(swing*swing*(3-2*swing)-.5));
        const lift=sin(PI*swing)*move*.214;
        // Solve the knee against the actual ground at the planted hoof.
        const depth=row+dz,z=v*depth+u*(saddleHeight-.064),x=side*.292;
        const local=near?ground(q.s+c*z+s*x,q.z+s*z-c*x,q.h)-q.h:u*depth;
        const dy=clamp((local-back.position.y-u*depth)/v,-.11,.29);
        const down=.826-dy-lift;
        const bend=Math.acos(clamp((down*down+dz*dz-.438**2-.419**2)/(2*.438*.419),-1,1))*(row<0?-1:1);
        thigh.rotation.x=-Math.atan2(dz,down)-Math.atan2(.419*sin(bend),.438+.419*cos(bend));
        knee.rotation.x=bend;shoe.rotation.x=-thigh.rotation.x-bend+.1*lift;
      }
      if(!near)continue;
      frame.updateMatrixWorld(true);
      for(const {side,mesh} of reins){
        mesh.position.set(side*.173,-.083,.24);
        mesh.position.applyMatrix4(head.matrixWorld);
        const hand=on?grip(side):undefined;
        if(hand){hand.updateWorldMatrix(true,false);end.set(0,-.067,.021).applyMatrix4(hand.matrixWorld);}
        else end.set(side*.244,1.61,.291).applyMatrix4(back.matrixWorld);
        end.sub(mesh.position);mesh.scale.y=end.length();
        mesh.quaternion.setFromUnitVectors(axis,end.normalize());
      }
    }
  }
  return {animals,update};
}
