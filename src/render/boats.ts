import * as T from 'three/webgpu';
import {movingLight} from './light.ts';
import {boatwright} from './boatwright.ts';
import {R,stripToWorld} from '../ring/const.ts';
import {boatways,passing,launches,loom,sweep,afloat,rippleAtBlade,passenger,type Voyage,type Launch} from '../ring/boatways.ts';
import {blockResident} from './block-residents.ts';
import {NEAR_CASTER} from './shadows.ts';

// Port and starboard sweeps pivot in their own rowlocks. The boat, cargo and
// seated traveller have a shared local frame, even on the opposite shore.
export function createBoats(scene:T.Scene,water:(s:number,z:number)=>number,boards=new T.DataArrayTexture(),
    bank?:(s:number,z:number,h:number)=>number){
  const yard=boatwright(boards);
  // A broken V of foam; fade the tips and leave a narrow channel astern.
  const foam=new T.BufferGeometry(),points:number[]=[],tints:number[]=[];
  for(const k of [-1,1])for(let i=0;i<36;i++){
    const distance=i/6,alpha=.43*(1-distance/6);
    for(const [aft,span] of [[0,0],[1/6,0],[1/6,.067],[0,0],[1/6,.067],[0,.067]]){
      const t=distance+aft;
      points.push(k*(.84+t*.274+span+.043*Math.cos(t*5)),.049,-.45-t);
      tints.push(.7,.95,1,alpha);
    }
  }
  foam.setAttribute('position',new T.Float32BufferAttribute(points,3));
  foam.setAttribute('color',new T.Float32BufferAttribute(tints,4));
  foam.computeVertexNormals();
  const froth=new T.MeshStandardNodeMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
  froth.forceSinglePass=true;
  froth.emissiveNode=movingLight().mul(.68);
  function skiff(colour:number,empty=false){
    const root=new T.Group(),hull=new T.Group();root.add(hull);
    const {shell,fittings,oars}=yard.build(colour,empty);
    hull.add(shell,fittings,...oars);
    const wake=new T.Mesh(foam,froth);wake.receiveShadow=true;root.add(wake);
    return {root,hull,oars,wake,fittings,bankLift:[0,0],last:NaN};
  }
  function crew(hull:T.Group,colour:number){
    // Use the street cast's rigid panels, split at authored joints, not at
    // an arbitrary vertex height. Seat the legs on the thwart and pivot the
    // rest of the rower about the hips, not about the hull's waterline.
    const resident=blockResident(0,2);
    const {position:p,limb,slot,pigment,hinge}=resident.attributes;
    const palette=[colour,0x453831,0xd69a72,0x422d25,0x4b3429,0xebe0bf,0,0xe1b345,0,0xd6b06c].map(c=>new T.Color(c));
    const joints=Array.from({length:6},()=>({pos:[] as number[],rgb:[] as number[],index:[] as number[]}));
    const indices=new Uint32Array(p.count),bone=new Uint8Array(p.count);
    for(let i=0;i<p.count;i++){
      const joint=limb.getX(i),lower=hinge.getX(i),x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const id=bone[i]=joint<3?+!!joint:2+(joint-3)*2+lower;
      const {pos,rgb}=joints[id];indices[i]=pos.length/3;
      if(id===0)pos.push(x,y-.86,-z);
      else if(id===1)pos.push(x,lower?y+.052:.52+z,lower?-.205-z:y-.68);
      else pos.push(x-(joint===3?-.237:.237),y-(lower?1.11:1.345),-z);
      const color=slot.getX(i);
      if(color===13)rgb.push(pigment.getX(i),pigment.getY(i),pigment.getZ(i));
      else palette[color].toArray(rgb,rgb.length);
    }
    for(const i of resident.index!.array)joints[bone[i]].index.push(indices[i]);
    resident.dispose();
    const part=(id:number)=>{
      const {pos,rgb,index}=joints[id],g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setAttribute('skin',new T.BufferAttribute(new Float32Array(rgb.length),3));
      g.setIndex(index);g.computeVertexNormals();
      const m=new T.Mesh(g,yard.material);m.layers.set(NEAR_CASTER);m.castShadow=m.receiveShadow=true;
      hull.add(m);return m;
    };
    part(1);
    const rower=part(0);rower.position.set(0,.53,.18);
    const arms=[2,4].map(id=>({upper:part(id),fore:part(id+1)}));
    return {rower,arms};
  }
  const loans=launches();
  const fleet=boatways.map((route,i)=>{
    const dye=[0x24605d,0x9e422b,0x304c6a,0x946325][i%4],craft=skiff(dye);
    scene.add(craft.root);return {...craft,...crew(craft.hull,dye),route,pilot:passing(route,loans),s:0,z:0,h:0,yaw:0};
  });
  const dinghies=loans.map(route=>{
    const craft=skiff(0x29615a,true);
    scene.add(craft.root);return {...craft,route,s:route.s,z:route.z,h:water(route.s,route.z),yaw:route.yaw};
  });
  const all=[...fleet,...dinghies];
  // Solve each elbow in the boat frame. The bend pole points outwards
  // and aft of the shoulder. Each palm follows the actual moving handle.
  const down=new T.Vector3(0,-1,0),axis=new T.Vector3(),pole=new T.Vector3(),palm=new T.Vector3();
  function link(mesh:T.Mesh,to:T.Vector3,rest:number){
    axis.subVectors(to,mesh.position);mesh.scale.y=axis.length()/rest;
    mesh.quaternion.setFromUnitVectors(down,axis.normalize());
  }
  const pilots=new Map(fleet.map(v=>[v.route,v.pilot]));
  const at=(boat:Voyage,time:number)=>Array.isArray(boat)?pilots.get(boat)!.at(time):boat;
  const motion=(boat:Voyage,time:number)=>afloat(boat,at(boat,time),Array.isArray(boat)?time-pilots.get(boat)!.late():time);
  function highBank(b:Launch,k:number,level:number){
    if(!bank)return false;
    for(const r of [2.09,1.29]){
      const {s,z}=rippleAtBlade(b,k,r);
      if(bank(s,z,level)>.07+level)return true;
    }
    return false;
  }
  const seat=(boat:Voyage,time:number,side=0)=>passenger(boat,time,side,at(boat,time));
  return {fleet,dinghies,all,seat,at,motion,highBank,update(eye:T.Vector3,time:number){
    for(const craft of all){
      const {route,root,hull,oars}=craft;
      const {s,z,yaw,speed}=at(route,time),h=water(s,z);
      craft.s=s;craft.z=z;craft.h=h;craft.yaw=yaw;
      root.position.set(...stripToWorld(s,h,z));root.visible=root.position.distanceToSquared(eye)<720**2;
      if(!root.visible)continue;
      const {stroke,effort,heave,pitch,roll}=motion(route,time);
      craft.fittings.visible=eye.distanceToSquared(root.position)<63**2;
      craft.wake.visible=speed>1.4;
      root.rotation.z=s/R;
      hull.rotation.set(pitch,Math.PI/2-yaw,roll,'YXZ');hull.position.y=heave;
      craft.wake.rotation.y=Math.PI/2-yaw;
      craft.wake.scale.x=1+.051*Math.sin(stroke);
      if('rower' in craft)craft.rower.rotation.x=.205*Math.sin(stroke)-.087;
      const dt=time-craft.last;
      craft.last=time;
      for(const [i,oar] of oars.entries()){
        const k=i*2-1,force=Array.isArray(route)?effort:route.pull+k*route.turn;
        const pose=sweep(k,stroke,force);
        const raised=!Array.isArray(route)&&highBank(route,k,h);
        const lift=craft.bankLift[i]+=((+raised)-craft.bankLift[i])*(!Number.isFinite(dt)||dt<0?1:1-Math.exp(-dt*21));
        oar.rotation.set((1-lift)*pose.feather,pose.yaw,k*(lift*.104-(1-lift)*pose.angle),'YZX');
        if(!('rower' in craft))continue;
        const {rower}=craft;
        const {upper,fore}=craft.arms[i],shoulder=upper.position;
        shoulder.set(k*.237,.485,0).applyQuaternion(rower.quaternion).add(rower.position);
        palm.set(-k*loom,0,0).applyQuaternion(oar.quaternion).add(oar.position);
        const half=axis.subVectors(palm,shoulder).length()*.5;axis.normalize();
        pole.set(k*.75,-1,.82);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        fore.position.lerpVectors(shoulder,palm,.5).addScaledVector(pole,Math.sqrt(Math.max(0,.326**2-half*half)));
        link(upper,fore.position,.235);link(fore,palm,.312);
      }
    }
  }};
}
