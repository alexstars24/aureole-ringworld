import {expect,it} from 'vitest';
import * as T from 'three/webgpu';
import {visibleInstances} from '../src/render/visible';
import {NEAR_CASTER,MID_CASTER} from '../src/render/shadows';

it('refreshes slot zero on repopulation even if the previous frame saw nothing',()=>{
  const scene=new T.Scene(),source=new T.InstancedBufferGeometry(),mat=new T.MeshBasicMaterial();
  const location=new T.InstancedBufferAttribute(new Float32Array([1500,-490,14,6]),4);
  const dye=new T.InstancedBufferAttribute(new Float32Array([1,2,3,4]),4);
  source.setAttribute('ti',location);source.setAttribute('tint',dye);source.instanceCount=1;
  const {populate,trim}=visibleInstances(scene,source,mat,NEAR_CASTER,'ti','tint');
  const [sun,eye]=scene.children as T.Mesh<T.InstancedBufferGeometry>[];
  const f=new T.Frustum();let seen=true;f.intersectsSphere=()=>seen;
  populate();trim(f);expect(eye.geometry.getAttribute('ti').getX(0)).toBe(1500);
  seen=false;trim(f);expect(eye.visible).toBe(false);expect(sun.geometry.instanceCount).toBe(1);
  location.setX(0,1520);dye.setY(0,33);populate();trim(f);
  seen=true;trim(f);expect(eye.visible).toBe(true);
  expect(eye.geometry.getAttribute('ti').getX(0)).toBe(1520);
  expect(eye.geometry.getAttribute('tint').getY(0)).toBe(33);
});

it('casts off-camera trees into the local sun column without submitting the entire wood',()=>{
  const scene=new T.Scene(),g=new T.InstancedBufferGeometry(),mat=new T.MeshBasicMaterial();
  g.setAttribute('ti',new T.InstancedBufferAttribute(new Float32Array([20,8,0,4,20,210,0,3]),4));
  g.setAttribute('tj',new T.InstancedBufferAttribute(new Float32Array(8),4));g.instanceCount=2;
  const {populate,trim}=visibleInstances(scene,g,mat,MID_CASTER,'ti','tj');
  const eye=new T.Frustum(),sun=new T.Frustum();
  eye.intersectsSphere=()=>false;sun.intersectsSphere=b=>b.center.z<80;
  populate();trim(eye,sun);
  const [mid,view,near]=scene.children as T.Mesh<T.InstancedBufferGeometry>[];
  expect(mid.geometry.instanceCount).toBe(2);
  expect(view.geometry.instanceCount).toBe(0);
  expect(near.geometry.instanceCount).toBe(1);
  expect(near.geometry.getAttribute('ti').getY(0)).toBe(8);
});
