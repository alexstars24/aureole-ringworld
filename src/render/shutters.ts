// Two sliding boards hang inside each upper light. Local dusk and dawn
// reset the latch; a visitor's choice survives walking out of draw range.
import * as T from 'three/webgpu';
import { movingFinish } from './surfaces.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R,stripToWorld } from '../ring/const.ts';
import { NEAR_CASTER } from './shadows.ts';
import { boardTravel,type Shutter } from '../ring/masonry.ts';

export function shutters(scene:T.Scene,windows:Shutter[],surface:T.DataArrayTexture){
  const pieces:T.BufferGeometry[]=[];
  function board(x:number,y:number,z:number,w:number,h:number,d:number,tint:number){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z),color=new T.Color(tint);
    const p=g.attributes.position,rgb=new Float32Array(p.count*3),skin=new Float32Array(p.count*3);
    const across=w>h,phase=pieces.length*.618034%1;
    for(let i=0;i<p.count;i++){
      color.toArray(rgb,i*3);
      const u=p.getX(i),v=p.getY(i);
      skin[3*i]=((across?v:u)+p.getZ(i)*.92)/1.36+phase;
      skin[3*i+1]=(across?u:v)/4.4+phase*.82;
      skin[3*i+2]=tint===0x302f29?-1:1;
    }
    g.setAttribute('skin',new T.BufferAttribute(skin,3));
    g.setAttribute('color',new T.BufferAttribute(rgb,3));pieces.push(g);
  }
  for(let j=0;j<7;j++)board((j-3)*.277,0,0,.274,1.49,.057,j%2?0x8b6241:0x9b7657);
  for(const k of [-1,1]){
    board(0,k*.53,0,1.946,.095,.108,0x553624);
    for(const j of [-1,1])board(j*.82,k*.53,0,.054,.048,.134,0x302f29);
  }
  const mat=movingFinish(surface,T.FrontSide);
  if(!windows.length)throw new Error('Missing upper windows');
  const mesh=new T.InstancedMesh(mergeGeometries(pieces),mat,2*windows.length);
  mesh.layers.set(NEAR_CASTER);mesh.receiveShadow=mesh.castShadow=true;
  mesh.frustumCulled=false;scene.add(mesh);
  const m=new T.Matrix4();
  return {windows,update(s:number,z:number,dt:number,dark:number[]){
    mesh.count=0;
    for(const w of windows){
      const night=dark[Math.floor(w.s/3000)]>w.threshold;
      if(w.night!==night){
        w.open=!night;
        if(w.night===undefined)w.slide=+w.open;
        w.night=night;
      }
      w.slide+=Math.sign(+w.open-w.slide)*Math.min(Math.abs(+w.open-w.slide),Math.max(0,dt)*1.17);
      if(Math.abs(s-w.s)>167||Math.abs(z-w.z)>167)continue;
      for(const k of [-1,1]){
        const x=w.s+k*(.972+boardTravel(w));
        m.makeRotationZ(x/R).setPosition(...stripToWorld(x,w.h,w.z));
        mesh.setMatrixAt(mesh.count++,m);
      }
    }
    if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
  }};
}
