import * as T from 'three/webgpu';
import {attribute,positionGeometry,vec3,mx_noise_float} from 'three/tsl';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {R,stripToWorld} from '../ring/const.ts';
import {boatways,course,launches} from '../ring/boatways.ts';
import {blockResident} from './block-residents.ts';
import {NEAR_CASTER} from './shadows.ts';

// Port and starboard sweeps pivot in their own rowlocks. The boat, cargo and
// seated traveller have a shared local frame, even on the opposite shore.
export function createBoats(scene:T.Scene,water:(s:number,z:number)=>number){
  const material=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
  const grain=mx_noise_float(positionGeometry.mul(vec3(42,56,3.2))).mul(.17).add(1);
  material.colorNode=vec3(grain);
  material.emissiveNode=attribute('color','vec3').mul(grain).mul(.18);
  const parts:T.BufferGeometry[]=[];
  function paint(g:T.BufferGeometry,c:number){
    g.deleteAttribute('uv');
    const n=g.attributes.position.count,rgb=new Float32Array(n*3),col=new T.Color(c);
    for(let i=0;i<n;i++)col.toArray(rgb,3*i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(g);
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,tint:number){
    paint(new T.BoxGeometry(w,h,d).translate(x,y,z),tint);
  }
  const oak=0x774629,edge=0xd29959,sole=0x482f24;
  function batch(parent:T.Group){
    const mesh=new T.Mesh(mergeGeometries(parts),material);
    for(const g of parts)g.dispose();parts.length=0;
    mesh.layers.set(NEAR_CASTER);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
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
  const froth=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
  function skiff(colour:number,empty=false){
    const root=new T.Group(),hull=new T.Group();root.add(hull);
    const ribs=[[-2.43,.07,.71],[-1.9,.58,.55],[-1.1,.86,.48],[0,.96,.46],[1.1,.88,.48],[1.91,.6,.59],[2.62,.045,.91]];
    for(const k of [-1,1])for(let i=1;i<ribs.length;i++){
      const rib=([z,w,h]:number[])=>[[0,-.12,z],[k*w*.76,-.1,z],[k*w*.95,h-.23,z],[k*w,h-.066,z],[k*w,h,z],[k*(w-.09),h,z],[k*w*.69,.05,z],[0,.05,z]];
      const a=rib(ribs[i-1]),b=rib(ribs[i]);
      for(const [j,c] of [sole,oak,colour,edge,edge,oak,sole].entries()){
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a[j],...a[j+1],...b[j+1],...b[j]],3));
        g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();paint(g,c);
      }
    }
    // Stem, sternpost, bronze bands and a caulked plank bottom.
    for(const [z,h] of [[2.55,.894],[-2.39,.696]]){
      box(0,h*.43,z,.154,h*1.18,.17,oak);
      for(const f of [.44,.93])box(0,h*f,z,.17,.045,.192,edge);
    }
    for(let j=-3;j<=3;j++)box(.168*j,.062,0,.16,.033,4.13-.36*Math.abs(j),j%2?oak:0x895233);
    for(const z of [-1.34,.18,1.35])box(0,.384,z,z===.18?1.68:1.29,.087,.36,edge);
    for(const k of [-1,1]){
      box(k*.91,.505,empty?.61:-.22,.079,.21,.13,sole);
      for(const z of [-1.55,1.54])box(k*.38,.247,z,.41,.35,.6,oak);
      for(const z of [-1.66,-1.42,1.42,1.66])box(k*.38,.266,z,.44,.36,.036,edge);
    }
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
      g.setIndex(index);g.computeVertexNormals();parts.push(g);return batch(hull);
    };
    if(empty)batch(hull);
    const legs=part(1);legs.visible=!empty;
    const rower=part(0);rower.position.set(0,.53,.18);
    rower.visible=!empty;
    const arms=[2,4].map(id=>({upper:part(id),fore:part(id+1)}));
    if(empty)for(const a of arms)a.upper.visible=a.fore.visible=false;
    const oars=[-1,1].map(k=>{
      box(k*.64,0,0,2.67,.057,.054,edge);box(k*1.76,0,0,.71,.073,.18,oak);
      box(k*1.96,0,0,.2,.076,.183,colour);box(-k*.54,0,0,.33,.071,.069,sole);
      const oar=batch(hull);oar.position.set(k*.9,.53,empty?.61:-.23);return oar;
    });
    const wake=new T.Mesh(foam,froth);root.add(wake);
    return {root,hull,oars,rower,arms,wake};
  }
  const fleet=boatways.map((route,i)=>{
    const craft=skiff([0x24605d,0x9e422b,0x304c6a,0x946325][i%4]);
    scene.add(craft.root);return {...craft,route,s:0,z:0,h:0,yaw:0};
  });
  const dinghies=launches().map(route=>{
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
  return {fleet,dinghies,all,update(eye:T.Vector3,time:number){
    for(const craft of all){
      const {route,root,hull,oars,rower}=craft;
      const {s,z,yaw}=Array.isArray(route)?course(route,time):route,h=water(s,z);
      craft.s=s;craft.z=z;craft.h=h;craft.yaw=yaw;
      root.position.set(...stripToWorld(s,h,z));root.visible=root.position.distanceToSquared(eye)<720**2;
      if(!root.visible)continue;
      const stroke=Array.isArray(route)?time*3.16+route[5]*17:route.stroke;
      craft.wake.visible=Array.isArray(route)||route.speed>1.4;
      root.rotation.z=s/R;hull.rotation.set(.016*Math.sin(stroke),Math.PI/2-yaw,.027*Math.sin(stroke*.73),'YXZ');
      craft.wake.rotation.y=Math.PI/2-yaw;
      craft.wake.scale.x=1+.051*Math.sin(stroke);
      hull.position.y=.018*Math.sin(stroke*1.6);rower.rotation.x=.26*Math.sin(stroke)-.105;
      for(const [i,oar] of oars.entries()){
        const k=i*2-1;oar.rotation.set(0,k*.45*Math.sin(stroke),-k*(.217+.142*Math.cos(stroke)),'YXZ');
        if(!Array.isArray(route))continue;
        const {upper,fore}=craft.arms[i],shoulder=upper.position;
        shoulder.set(k*.237,.485,0).applyQuaternion(rower.quaternion).add(rower.position);
        palm.set(-k*.54,0,0).applyQuaternion(oar.quaternion).add(oar.position);
        const half=axis.subVectors(palm,shoulder).length()*.5;axis.normalize();
        pole.set(k*.75,-1,.82);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        fore.position.lerpVectors(shoulder,palm,.5).addScaledVector(pole,Math.sqrt(Math.max(0,.326**2-half*half)));
        link(upper,fore.position,.235);link(fore,palm,.312);
      }
    }
  }};
}
