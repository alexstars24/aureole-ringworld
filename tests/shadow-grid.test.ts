import { expect, it } from 'vitest';
import { DirectionalLight, PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import { createSunShadows } from '../src/render/shadows.ts';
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
