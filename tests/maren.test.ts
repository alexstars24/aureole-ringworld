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
  expect(body.isSkinnedMesh).toBe(true);
  const {skinIndex,skinWeight}=body.geometry.attributes;
  let worst=0;
  for(let i=0;i<skinIndex.count;i++){
    const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
    worst=Math.max(worst,Math.abs(sum-1));
  }
  expect(worst).toBeLessThan(1e-5);
  expect(Math.max(...skinIndex.array)).toBeLessThan(body.skeleton.bones.length);
  st.landed=1;
  hero.update(1/60,st,1.77);
  expect(face.morphTargetInfluences![0]).toBeCloseTo(1);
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
    poses.sort((a,b)=>a.lead-b.lead);
    for(const sign of [-1,1]){
      const p=sign<0?poses[0]:poses.at(-1)!;
      expect(sign*p.lead).toBeGreaterThan(.3);
      expect(sign*p.shoulder).toBeLessThan(0);
      expect(sign*p.wrist).toBeLessThan(-.08);
    }
  }
});
