import { expect, it } from 'vitest';
import { Box3, DirectionalLight, Frustum, PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import { createSunShadows, shellLayers } from '../src/render/shadows.ts';
import { sunDir } from '../src/ring/const.ts';

it('keeps the light-space grid across district boundaries and zoom cuts',()=>{
  const shadows=createSunShadows(new Scene(),new DirectionalLight(),new PerspectiveCamera(),null,null);
  const eye=new Vector3(3110,-1230,30),sun=new Vector3(...sunDir(.75)),forward=new Vector3(1,0,0);
  const {near,partner,mid,midPartner}=shadows.layers;
  shadows.update(sun,eye,forward,64);
  const maps=[near,partner,mid,midPartner];
  const origins=maps.map(m=>m.l.target.position.clone());
  // Move across two districts by walking, not by teleporting. Zoom on the way.
  for(let k=1;k<=32;k++){
    eye.z+=5;
    shadows.update(sun,eye,forward,k===14?24:64);
    maps.forEach(({l,size,half},i)=>{
      const ray=l.position.clone().sub(l.target.position).normalize();
      const x=new Vector3(-ray.y,ray.x,0).normalize(),y=new Vector3().crossVectors(ray,x);
      const travel=l.target.position.clone().sub(origins[i]);
      for(const axis of [x,y]){
        const pixels=travel.dot(axis)*size/(2*half);
        expect(pixels).toBeCloseTo(Math.round(pixels),6);
      }
    });
  }
});

it('pairs the near maps during a stride without refreshing a stationary district',()=>{
  const shadows=createSunShadows(new Scene(),new DirectionalLight(),new PerspectiveCamera(),null,null);
  const {near,partner,mid,midPartner,far,farPartner}=shadows.layers;
  const eye=new Vector3(3100,-1200,32),forward=new Vector3(1,0,0),sun=new Vector3(...sunDir(.44));
  function step(z:number){
    for(const m of Object.values(shadows.layers))m.s.needsUpdate=false;
    eye.z=z;
    shadows.update(sun,eye,forward,64);
    return [near,partner,mid,midPartner,far,farPartner].map(m=>m.s.needsUpdate);
  }
  step(32);
  expect(step(32.05).filter(Boolean)).toHaveLength(1);
  for(const z of [32.55,32.05])expect(step(z)).toEqual([true,true,false,false,false,false]);
  expect(step(32.05).filter(Boolean)).toHaveLength(1);
});

it('spreads optional animation across far refreshes without delaying a camera cut',()=>{
  const shadows=createSunShadows(new Scene(),new DirectionalLight(),new PerspectiveCamera(),null,null);
  const eye=new Vector3(3100,-1200,30),forward=new Vector3(1,0,0);
  const {near,partner,mid,midPartner,far,farPartner}=shadows.layers;
  function step(cell:number){
    for(const m of Object.values(shadows.layers))m.s.needsUpdate=false;
    shadows.update(new Vector3(...sunDir(cell*2*Math.PI/8192)),eye,forward,64);
    return [near,partner,mid,midPartner,far,farPartner].map(m=>m.s.needsUpdate);
  }
  expect(step(.1)).toEqual(Array(6).fill(true));
  const crossing=step(.6);
  expect(crossing.slice(0,2)).toEqual([false,false]);
  expect(crossing.slice(4).some(Boolean)).toBe(true);
  const second=step(1.1);
  expect(second.slice(0,2).filter(Boolean)).toHaveLength(1);
  expect(second.slice(2,4).some(Boolean)).toBe(true);
  expect(step(1.2).slice(0,2)).toEqual(second.slice(0,2).reverse());
  eye.z+=220;
  expect(step(1.6)).toEqual(Array(6).fill(true));
});

it('keeps a rigid shell in either sun endpoint even behind the eye',()=>{
  const camera=new PerspectiveCamera();
  const {layers}=createSunShadows(new Scene(),new DirectionalLight(),camera,null,null);
  const wall=new Box3(new Vector3(-80,-2,-3),new Vector3(80,2,3));
  const hit=new Frustum(),miss=new Frustum();
  for(const plane of [...hit.planes,...miss.planes])plane.constant=100;
  miss.planes[0].normal.set(0,1,0);
  miss.planes[0].constant=-4;
  expect(miss.intersectsBox(wall)).toBe(false);
  for(let mask=0;mask<32;mask++){
    const view=(i:number)=>mask&(1<<i)?hit:miss;
    const bits=shellLayers(wall,view(0),view(1),view(2),view(3),view(4));
    expect(!!(camera.layers.mask&bits)).toBe(!!(mask&1));
    for(const l of [layers.near,layers.partner])expect(!!(l.s.camera.layers.mask&bits)).toBe(!!(mask&6));
    for(const l of [layers.mid,layers.midPartner])expect(!!(l.s.camera.layers.mask&bits)).toBe(!!(mask&24));
    expect(layers.far.s.camera.layers.mask&bits).toBe(0);
  }
});
