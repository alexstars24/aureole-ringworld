import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import * as T from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createMaren } from '../src/render/maren.ts';
import { createPlayer } from '../src/game/player.ts';
import source from '../src/assets/character/maren.bin?url';

afterEach(()=>vi.unstubAllGlobals());

it('poses the shipping GLB, closes the lids and reuses both wrists in first person',async()=>{
  // Only image decoding and Vite's URL handling need browser substitutes.
  const data=readFileSync(new URL('../src/assets/character/maren.bin',import.meta.url));
  const request=globalThis.fetch;
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('createImageBitmap',async(blob:Blob)=>{
    expect(blob.type).toBe('image/jpeg');
    expect(blob.size).toBeGreaterThan(0);
    return {width:3072,height:2048};
  });
  vi.stubGlobal('fetch',(url:string,options?:RequestInit)=>url===source?new Response(data):request(url,options));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const hero=await createMaren(scene,uniform(1),new T.DataTexture());
  const {st}=createPlayer({ground:()=>0,water:()=>-1,circ:24000,halfWidth:1000},0,0);
  const body=hero.group.getObjectByName('BodyMesh') as T.SkinnedMesh;
  const face=hero.head.getObjectByName('HeadMesh') as T.Mesh;
  const crown=hero.head.getObjectByName('CrownMesh') as T.Mesh;
  expect(crown.parent).toBe(hero.head);
  // GLTFLoader normalises the byte channels and lowercases the custom attribute.
  const tail=hero.head.getObjectByName('TieMesh') as T.Mesh;
  expect(crown.material).toBe(tail.material);
  expect(crown.material).not.toBe(body.material);
  expect(face.material).not.toBe(crown.material);
  for(const mesh of [crown,tail]){
    const flow=mesh.geometry.getAttribute('_flow');
    expect(flow.itemSize).toBe(4);
    expect(flow.normalized).toBe(true);
    expect(flow.count).toBe(mesh.geometry.getAttribute('position').count);
    let error=0,min=1,max=0;
    for(let i=0;i<flow.count;i++){
      const length=Math.hypot(flow.getX(i)*2-1,flow.getY(i)*2-1,flow.getZ(i)*2-1);
      error=Math.max(error,Math.abs(length-1));
      min=Math.min(min,flow.getW(i));max=Math.max(max,flow.getW(i));
    }
    expect(error).toBeLessThan(.008);
    expect(min).toBeLessThan(.1);
    expect(max).toBeGreaterThan(.75);
  }
  expect(crown.geometry.morphAttributes.position).toBeUndefined();
  expect(face.geometry.attributes.position.count).toBeLessThan(crown.geometry.attributes.position.count);
  expect(body.isSkinnedMesh).toBe(true);
  const {skinIndex,skinWeight}=body.geometry.attributes;
  let worst=0;
  for(let i=0;i<skinIndex.count;i++){
    const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
    worst=Math.max(worst,Math.abs(sum-1));
  }
  expect(worst).toBeLessThan(1e-5);
  expect(Math.max(...skinIndex.array)).toBeLessThan(body.skeleton.bones.length);
  // Positions and surface normals must follow all five facial poses.
  const normalTargets=face.geometry.morphAttributes.normal!;
  expect(normalTargets).toHaveLength(5);
  for(const target of normalTargets){
    expect(target.count).toBe(face.geometry.attributes.normal.count);
    let peak=0;
    for(let i=0;i<target.count;i++){
      peak=Math.max(peak,Math.hypot(target.getX(i),target.getY(i),target.getZ(i)));
    }
    expect(peak).toBeGreaterThan(.01);
    expect(peak).toBeLessThan(2.001);
  }

  // Follow the iris centres through refits. Their shared atlas patch is
  // also used by the corneal reflection in traveller.ts.
  const {position,uv}=face.geometry.attributes;
  const irises=[new T.Box3(),new T.Box3()];
  for(let i=0;i<position.count;i++){
    if(Math.abs(uv.getX(i)*3072-2432)>128||Math.abs(uv.getY(i)*2048-1152)>128)continue;
    const point=new T.Vector3().fromBufferAttribute(position,i);
    irises[point.x<0?0:1].expandByPoint(point);
  }
  const centres=irises.map(box=>{
    const size=box.getSize(new T.Vector3());
    expect(size.x).toBeGreaterThan(.01);
    expect(size.x).toBeLessThan(.016);
    expect(size.y).toBeGreaterThan(.01);
    expect(size.y).toBeLessThan(.016);
    return box.getCenter(new T.Vector3());
  });
  expect(centres[1].x-centres[0].x).toBeGreaterThan(.05);
  expect(centres[1].x-centres[0].x).toBeLessThan(.07);

  // Look straight along the head axis. At rest the neck or head should
  // hide both edges of the ponytail, including the ends below the jaw.
  hero.group.updateMatrixWorld(true);
  const outline=new Map<number,{left:T.Vector3,right:T.Vector3}>();
  const local=new T.Matrix4().copy(face.matrixWorld).invert().multiply(tail.matrixWorld);
  const vertex=new T.Vector3();
  for(let i=0;i<tail.geometry.attributes.position.count;i++){
    tail.getVertexPosition(i,vertex).applyMatrix4(local);
    const row=Math.floor(vertex.y*100);
    const pair=outline.get(row);
    if(!pair)outline.set(row,{left:vertex.clone(),right:vertex.clone()});
    else if(vertex.x<pair.left.x)pair.left.copy(vertex);
    else if(vertex.x>pair.right.x)pair.right.copy(vertex);
  }
  expect(outline.size).toBeGreaterThan(8);
  const front=new T.Raycaster();
  front.layers.mask=face.layers.mask;
  const towardsViewer=new T.Vector3(0,0,1).transformDirection(face.matrixWorld);
  for(const {left,right} of outline.values()){
    for(const edge of [left,right]){
      front.set(face.localToWorld(edge),towardsViewer);
      expect(front.intersectObject(face,false).length).toBeGreaterThan(0);
    }
  }

  // Test the visible eye surface through the eyelids. A blink weight
  // of one alone doesn't rule out a crescent of exposed sclera.
  function visibleEyes(){
    // Only the globe and iris rotate with horizontal gaze. This identifies
    // both surfaces even though lashes and sclera share a white texel.
    const horizontal=face.geometry.morphAttributes.position![1];
    const v=new T.Vector3();
    face.updateWorldMatrix(true,false);
    const eyes=[0,0];
    const ray=new T.Raycaster();
    ray.layers.mask=face.layers.mask;
    const rotation=face.getWorldQuaternion(new T.Quaternion());
    const dir=new T.Vector3(0,0,-1).applyQuaternion(rotation);
    for(let side=0;side<2;side++){
      for(let dx=-10;dx<=10;dx+=2)for(let dy=-3;dy<=3;dy+=1.5){
        v.set(centres[side].x+.001*dx,centres[side].y+.001*dy,.16);
        ray.set(face.localToWorld(v),dir);
        const hit=ray.intersectObject(face,false)[0];
        if(!hit?.face)throw new Error('Missing eye socket');
        const {a,b,c}=hit.face;
        if([a,b,c].some(i=>horizontal.getX(i)!==0||horizontal.getZ(i)!==0))eyes[side]++;
      }
    }
    return eyes;
  }
  st.landed=1;
  hero.update(1/60,st,1.77);
  expect(face.morphTargetInfluences![0]).toBeCloseTo(1);
  expect(visibleEyes()).toEqual([0,0]);
  const weights=face.morphTargetInfluences!;
  const blink=weights.slice();
  for(const side of [-1,1]){
    weights[1]=side;
    weights[3]=side>0?1:0;
    weights[4]=side<0?1:0;
    expect(visibleEyes()).toEqual([0,0]);
  }
  weights.splice(0,weights.length,...blink);
  hero.update(1/60,st,2.1);
  for(const count of visibleEyes())expect(count).toBeGreaterThan(22);
  for(const limb of hero.limbs){
    const sole=limb.foot.children[0] as T.Mesh;
    sole.geometry.computeBoundingBox();
    expect(sole.geometry.boundingBox!.min.y).toBeCloseTo(-.088,3);
    const wrist=hero.hands.frame.getObjectByName(limb.hand.name)!;
    const name=limb.hand.name+'Mesh';
    expect((wrist.getObjectByName(name) as T.Mesh).geometry).toBe((limb.hand.getObjectByName(name) as T.Mesh).geometry);
  }
  st.mode='glide';
  for(let i=0;i<30;i++)hero.update(1/60,st,2+i/60);
  hero.eye(camera,true,1/60,st,2.5,true);
  expect(hero.hands.frame.visible).toBe(true);
  expect(hero.wing.visible).toBe(true);
  expect(face.morphTargetInfluences![0]).toBe(0);
  scene.updateMatrixWorld(true);
  for(const {hand,k,fingers} of hero.limbs){
    const first=hero.hand(k)!;
    expect(first.name).toBe(hand.name);
    expect(first.getWorldPosition(new T.Vector3()).x*k).toBeLessThan(0);
    const palm=first.getObjectByName(fingers.name) as T.Mesh;
    expect(palm.morphTargetInfluences![0]).toBeGreaterThan(.98);
    expect(palm.morphTargetInfluences).toEqual(fingers.morphTargetInfluences);
    // A line can be attached perfectly while the hand is wide open.
    // Measure the closed surface around the shaft in its own frame.
    const grip=hand.getObjectByName('Grip')!;
    const v=new T.Vector3(),sectors=new Set<number>();
    let clearance=Infinity;
    for(let i=0;i<fingers.geometry.attributes.position.count;i++){
      fingers.getVertexPosition(i,v);
      grip.worldToLocal(fingers.localToWorld(v));
      if(Math.abs(v.z)>.05)continue;
      const radius=Math.hypot(v.x,v.y);
      clearance=Math.min(clearance,radius);
      if(radius<.028)sectors.add(Math.floor((Math.atan2(v.y,v.x)+Math.PI)*4/Math.PI));
    }
    expect(clearance).toBeGreaterThan(.016);
    expect(clearance).toBeLessThan(.021);
    expect(sectors.size).toBeGreaterThanOrEqual(7);
  }
  st.mode='ground';
  hero.eye(camera,true,1/60,st,3,true);
  expect(hero.hands.frame.visible).toBe(false);

  // Land after immersion. A decaying fraction never reaches exactly zero.
  for(const mode of ['swim','ground'] as const){
    st.mode=mode;
    for(let i=0;i<70;i++)hero.update(1/60,st,3+i/60,1,false,undefined,0,false,.7);
  }
  expect(hero.head.rotation.x).toBeLessThan(-.31);
  expect(face.morphTargetInfluences![2]).toBeGreaterThan(.2);
  for(let i=0;i<50;i++)hero.update(1/60,st,5.4+i/60);
  expect(face.morphTargetInfluences![1]).toBeLessThan(-.38);

  // Check the deformed lip corners in head space, including the return to rest.
  const corners=[-1,1].map(sign=>{
    const p=new T.Vector3(),target=new T.Vector3((centres[0].x+centres[1].x)/2+sign*.02,.046,.1);
    let vertex=0,best=Infinity;
    for(let i=0;i<face.geometry.attributes.position.count;i++){
      face.getVertexPosition(i,p);
      const d=p.distanceTo(target);
      if(d<best){vertex=i;best=d;}
    }
    expect(best).toBeLessThan(.005);
    return ()=>{face.getVertexPosition(vertex,p);return p.y;};
  });
  const rest=corners.map(y=>y());
  camera.fov=72;camera.updateProjectionMatrix();
  hero.gesture(true);
  const sleeve=hero.hands.frame.getObjectByName('ElbowR')!;
  const checkSleeve=()=>{
    if(hero.hands.frame.visible){
      expect(sleeve.getWorldPosition(new T.Vector3()).project(camera).y).toBeLessThan(-1);
    }
  };
  for(let i=0;i<31;i++){
    hero.update(1/60,st,7+i/60);
    hero.eye(camera,true,1/60,st,7+i/60,true);
    checkSleeve();
  }
  const nearWrist=hero.hand(-1)!;
  const nearDirection=new T.Vector3(0,-1,0).applyQuaternion(nearWrist.getWorldQuaternion(new T.Quaternion()));
  expect(nearDirection.y).toBeGreaterThan(.75);
  corners.forEach((y,i)=>expect(y()-rest[i]).toBeGreaterThan(.0015));
  const right=hero.limbs.find(limb=>limb.k<0)!;
  hero.group.updateMatrixWorld(true);
  const wrist=hero.head.worldToLocal(right.hand.getWorldPosition(new T.Vector3()));
  expect(wrist.x).toBeLessThan(-.12);
  expect(wrist.y).toBeGreaterThan(-.08);
  for(let i=0;i<110;i++){
    hero.update(1/60,st,7.52+i/60);
    hero.eye(camera,true,1/60,st,7.52+i/60,true);
    checkSleeve();
  }
  hero.eye(camera,false,1/60,st,9.36,true);
  corners.forEach((y,i)=>expect(y()).toBeCloseTo(rest[i],3));
  expect(right.elbow.rotation.y).toBeCloseTo(0);
  expect(right.elbow.rotation.z).toBeCloseTo(0);

  // Use the shipping bones in actor space. As each boot leads, the
  // opposite shoulder and wrist should both be further forward.
  const forward=(joint:T.Object3D)=>hero.group.worldToLocal(joint.getWorldPosition(new T.Vector3())).z;
  for(const speed of [1.7,4.7]){
    Object.assign(st,{speed,landed:5,groundS:0,groundZ:0});
    const [a,b]=hero.limbs;
    const poses=[];
    for(let i=0;i<160;i++){
      hero.update(1/60,st,3+i/60);
      if(i<70)continue;
      hero.group.updateMatrixWorld(true);
      poses.push({lead:forward(a.foot)-forward(b.foot),shoulder:forward(a.arm)-forward(b.arm),
        wrist:forward(a.hand)-forward(b.hand)});
    }
    expect(face.morphTargetInfluences![4]).toBeCloseTo(speed>4?1:0,2);
    poses.sort((a,b)=>a.lead-b.lead);
    for(const sign of [-1,1]){
      const p=sign<0?poses[0]:poses.at(-1)!;
      expect(sign*p.lead).toBeGreaterThan(.3);
      expect(sign*p.shoulder).toBeLessThan(0);
      expect(sign*p.wrist).toBeLessThan(-.08);
    }
  }
});
