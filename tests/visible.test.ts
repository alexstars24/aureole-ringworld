import {expect,it} from 'vitest';
import * as T from 'three/webgpu';
import {bellBands,bellCuts} from '../src/render/bellcap';
import {R,CIRC} from '../src/ring/const';
import {printBuckets} from '../src/render/meadow-cells';
import {visibleInstances} from '../src/render/visible';
import {createSunShadows,NEAR_CASTER,MID_CASTER} from '../src/render/shadows';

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

it('keeps the cap, gills and stem joined on their parent and at full relief',()=>{
  for(const mesh of bellCuts()){
    const {position:p,normal:n,rest:r}=mesh.attributes,tri=mesh.index!.array;
    const step=16*mesh.userData.n+1;
    const point=(a:typeof p,i:number)=>new T.Vector3(a.getX(i),a.getY(i),a.getZ(i));
    let gap=0,orientation=Infinity;
    for(const a of [p,r]){
      for(let i=0;i<p.count;i+=step){
        gap=Math.max(gap,point(a,i).distanceTo(point(a,i+step-1)));
      }
      for(const start of mesh.userData.first.slice(1)){
        for(let i=start;i<start+step;i++)gap=Math.max(gap,point(a,i).distanceTo(point(a,i-step)));
      }
    }
    for(let i=0;i<tri.length;i+=3){
      const a=tri[i],b=tri[i+1],c=tri[i+2],v=point(p,a);
      const face=point(p,b).sub(v).cross(point(p,c).sub(v));
      const outward=point(n,a).add(point(n,b)).add(point(n,c));
      orientation=Math.min(orientation,face.dot(outward));
    }
    expect(gap).toBeLessThan(1e-6);
    expect(orientation).toBeGreaterThan(0);
  }
});

it('refines the eye in the glass without refining either sunlight column',()=>{
  const scene=new T.Scene(),[source,...cuts]=bellCuts();
  source.setAttribute('bi',new T.InstancedBufferAttribute(new Float32Array([0,0,0,10,0,300,0,10]),4));
  source.setAttribute('bj',new T.InstancedBufferAttribute(new Float32Array(8),4));source.instanceCount=2;
  const v=visibleInstances(scene,source,new T.MeshBasicMaterial(),MID_CASTER,'bi','bj',{cuts,bands:bellBands},'column');
  const eye=new T.Frustum(),near=new T.Frustum(),mid=new T.Frustum();
  eye.intersectsSphere=()=>true;near.intersectsSphere=b=>b.center.z<50;mid.intersectsSphere=b=>b.center.z>50;
  const camera=new T.Vector3(0,-R,100);
  v.populate();
  const counts=(zoom:number)=>{
    v.trim(eye,near,camera,mid,zoom);
    return (scene.children as T.Mesh<T.InstancedBufferGeometry>[]).map(a=>a.geometry.instanceCount);
  };
  expect(counts(1)).toEqual([1,1,0,1,1]);
  expect(counts(3)).toEqual([0,1,1,1,1]);
  expect(counts(1)).toEqual([1,1,0,1,1]);
  const middle=scene.children.at(-1) as T.Mesh<T.InstancedBufferGeometry>;
  expect(middle.geometry.getAttribute('bi').getY(0)).toBe(300);
});

it('holds distant shadow cameras with their depth until the sun or the view actually changes',()=>{
  const shadows=createSunShadows(new T.Scene(),new T.DirectionalLight(),new T.PerspectiveCamera(),null);
  const {far,mid,near,partner}=shadows.layers;
  const eye=new T.Vector3(0,-R,0),front=new T.Vector3(1,0,0);
  const aim=(angle:number,fov=62)=>{
    for(const l of [near,partner,mid,far])l.s.needsUpdate=false;
    shadows.update(new T.Vector3(Math.sin(angle),Math.cos(angle),.7).normalize(),eye,front,fov);
    return [near.s.needsUpdate||partner.s.needsUpdate,mid.s.needsUpdate,far.s.needsUpdate];
  };
  expect(aim(0)).toEqual([true,true,true]);
  const where=far.l.position.clone();
  for(let i=0;i<64;i++)expect(aim(.00004)).toEqual([true,false,false]);
  expect(far.l.position.equals(where)).toBe(true);
  expect(aim(.0005)).toEqual([true,true,false]);
  expect(aim(.002)).toEqual([true,true,true]);
  expect(aim(.002,23)).toEqual([true,true,true]);
  eye.z+=250;
  expect(aim(.002,23)).toEqual([true,true,true]);
});

it('restores a shrinking rock to the eye and both sun lists without repopulating',()=>{
  const scene=new T.Scene(),g=new T.InstancedBufferGeometry(),f=new T.Frustum();
  g.setAttribute('ri',new T.InstancedBufferAttribute(new Float32Array([44,2,5,1,96,5,2,1]),4));
  g.setAttribute('rj',new T.InstancedBufferAttribute(new Float32Array(8),4));
  g.instanceCount=2;
  let edge=0;
  const v=visibleInstances(scene,g,new T.MeshBasicMaterial(),MID_CASTER,'ri','rj',
    {cuts:[],bands:[],active:s=>s>edge},'column');
  f.intersectsSphere=()=>true;
  v.populate();
  for(edge of [0,70,100,0]){
    v.trim(f,f,undefined,f);
    for(const m of scene.children as T.Mesh<T.InstancedBufferGeometry>[]){
      const list=[44,96].filter(s=>s>edge);
      expect(m.geometry.instanceCount).toBe(list.length);
      expect(m.visible).toBe(!!list.length);
      list.forEach((s,i)=>expect(m.geometry.getAttribute('ri').getX(i)).toBe(s));
    }
  }
});

it('bounds a mark on both sides of the seam and retires it after eighty seconds',()=>{
  const bits=Array(64).fill(0),marks=[{x:CIRC-.04,y:-.09,w:10},{x:.06,y:.04,w:12}];
  printBuckets(marks,15,bits);
  for(const slot of [0,7,56,63])expect(bits[slot]).toBe(3);
  expect(bits.filter(Boolean)).toHaveLength(4);
  printBuckets(marks,91,bits);expect(bits[0]).toBe(2);
  printBuckets(marks,93,bits);expect(bits.some(Boolean)).toBe(false);
});

it('spreads coincident depth refreshes without moving a cached far camera',()=>{
  const s=createSunShadows(new T.Scene(),new T.DirectionalLight(),new T.PerspectiveCamera(),null);
  const {mid,far}=s.layers;
  const aim=(x:number)=>{
    mid.s.needsUpdate=far.s.needsUpdate=false;
    s.update(new T.Vector3(x,1,.7).normalize(),new T.Vector3(0,-R,0),new T.Vector3(1,0,0),62);
    return [mid.s.needsUpdate,far.s.needsUpdate];
  };
  expect(aim(0)).toEqual([true,true]);
  aim(.00042);aim(.00084);
  const last=far.l.position.clone();
  expect(aim(.00126)).toEqual([true,false]);
  expect(far.l.position.equals(last)).toBe(true);
  expect(aim(.00136)).toEqual([false,true]);
});

it('keeps a common depth endpoint through solar crossings and view turns',()=>{
  const s=createSunShadows(new T.Scene(),new T.DirectionalLight(),new T.PerspectiveCamera(),null);
  const {near,partner}=s.layers;
  const eye=new T.Vector3(0,-R,0);
  function aim(t:number,yaw=0){
    near.s.needsUpdate=partner.s.needsUpdate=false;
    const a=t*2*Math.PI/4096;
    s.update(new T.Vector3(Math.cos(a),Math.sin(a),.7).normalize(),eye,new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),64);
    return [near.s.needsUpdate,partner.s.needsUpdate];
  }
  expect(aim(-.25)).toEqual([true,true]);
  expect(s.phase.value).toBeCloseTo(.25);
  const shared=near.l.position.clone();
  expect(aim(.25)).toEqual([false,true]);
  expect(s.phase.value).toBeCloseTo(.25);
  expect(near.l.position.equals(shared)).toBe(true);
  expect(aim(.5,Math.PI)).toEqual([true,false]);
  expect(near.l.position.distanceTo(shared)).toBeLessThan(1e-8);
  expect(s.phase.value).toBeCloseTo(.5);
  const odd=partner.l.position.clone();
  expect(aim(1.01)[0]).toBe(true);
  expect(partner.l.position.equals(odd)).toBe(true);
  expect(s.phase.value).toBeCloseTo(.99);
  expect(aim(132)).toEqual([true,true]);
  eye.z+=300;
  expect(aim(132)).toEqual([true,true]);
});
