import * as T from 'three/webgpu';
import {attribute} from 'three/tsl';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {R,stripToWorld} from '../ring/const.ts';
import {boatways,course} from '../ring/boatways.ts';
import {blockResident} from './block-residents.ts';
import {NEAR_CASTER} from './shadows.ts';

// Port and starboard sweeps pivot in their own rowlocks. The boat, cargo and
// seated traveller have a shared local frame, even on the opposite shore.
export function createBoats(scene:T.Scene,water:(s:number,z:number)=>number){
  const material=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
  material.emissiveNode=attribute('color','vec3').mul(.18);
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
    for(const [aft,span] of [[0,0],[.152,0],[.147,.045+.033*Math.cos(i*3.4)]]){
      const t=distance+aft;
      points.push(k*(.84+t*.274+span+.043*Math.cos(t*5)),.049,-.45-t);
      tints.push(.7,.95,1,alpha);
    }
  }
  foam.setAttribute('position',new T.Float32BufferAttribute(points,3));
  foam.setAttribute('color',new T.Float32BufferAttribute(tints,4));
  const froth=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
  function skiff(colour:number){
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
    for(const z of [-1.34,.18,1.35])box(0,.384,z,z===.18?1.68:1.29,.087,.36,edge);
    for(const k of [-1,1]){
      box(k*.91,.505,-.22,.079,.21,.13,sole);
      for(const z of [-1.55,1.54])box(k*.38,.247,z,.41,.35,.6,oak);
      for(const z of [-1.66,-1.42,1.42,1.66])box(k*.38,.266,z,.44,.36,.036,edge);
    }
    batch(hull);
    // Re-pose the same cast mesh: bend the thighs at the seat and hang the
    // shins below the knees. Hands reach forward towards the oar grips.
    const resident=blockResident(0,2),g=new T.BufferGeometry();
    const {position:p,limb,slot,pigment}=resident.attributes;
    const palette=[colour,0x453831,0xd69a72,0x422d25,0x4b3429,0xebe0bf,0,0xe1b345,0,0xd6b06c];
    const rgb=new Float32Array(3*p.count);
    for(let i=0;i<p.count;i++){
      const joint=limb.getX(i),x=p.getX(i),y=p.getY(i),z=p.getZ(i),leg=joint===1||joint===2;
      const shin=leg&&y<=.475;
      const h=leg?(shin?y-.42:.535+z):y-.35;
      const d=leg?(shin?-.29-z:y-.695):joint>2?-.13-(1.34-y)*.39-z:.18-z;
      p.setXYZ(i,x,h,d);
      const id=slot.getX(i);
      if(id===13)rgb.set([pigment.getX(i),pigment.getY(i),pigment.getZ(i)],i*3);
      else new T.Color(palette[id]??sole).toArray(rgb,i*3);
    }
    g.setAttribute('position',p);g.setAttribute('color',new T.BufferAttribute(rgb,3));g.setIndex(resident.index);g.computeVertexNormals();
    parts.push(g);const rower=batch(hull);resident.dispose();
    const oars=[-1,1].map(k=>{
      box(k*.64,0,0,2.67,.057,.054,edge);box(k*1.76,0,0,.71,.073,.18,oak);
      box(k*1.96,0,0,.2,.076,.183,colour);box(-k*.54,0,0,.33,.071,.069,sole);
      const oar=batch(hull);oar.position.set(k*.9,.53,-.23);return oar;
    });
    const wake=new T.Mesh(foam,froth);root.add(wake);
    return {root,hull,oars,rower,wake};
  }
  const fleet=boatways.map((route,i)=>{
    const craft=skiff([0x24605d,0x9e422b,0x304c6a,0x946325][i%4]);
    scene.add(craft.root);return {...craft,route,s:0,z:0,h:0,yaw:0};
  });
  return {fleet,update(eye:T.Vector3,time:number){
    for(const craft of fleet){
      const {route,root,hull,oars,rower}=craft,{s,z,yaw}=course(route,time),h=water(s,z);
      craft.s=s;craft.z=z;craft.h=h;craft.yaw=yaw;
      root.position.set(...stripToWorld(s,h,z));root.visible=root.position.distanceToSquared(eye)<720**2;
      if(!root.visible)continue;
      const stroke=time*3.16+route[5]*17;
      root.rotation.z=s/R;hull.rotation.set(.016*Math.sin(stroke),Math.PI/2-yaw,.027*Math.sin(stroke*.73),'YXZ');
      craft.wake.rotation.y=Math.PI/2-yaw;
      craft.wake.scale.x=1+.051*Math.sin(stroke);
      hull.position.y=.018*Math.sin(stroke*1.6);rower.rotation.x=.09*Math.sin(stroke);
      for(const [i,oar] of oars.entries()){
        const k=i*2-1;oar.rotation.set(0,k*.45*Math.sin(stroke),-k*(.217+.142*Math.cos(stroke)),'YXZ');
      }
    }
  }};
}
