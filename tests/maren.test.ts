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
  st.mode='ground';
  hero.eye(camera,true,1/60,st,3,true);
  expect(hero.hands.frame.visible).toBe(false);
});
