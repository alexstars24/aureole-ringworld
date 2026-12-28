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

it('only uploads changed visible rows after re-survey, including changes to tint alone',()=>{
  const scene=new T.Scene(),source=new T.InstancedBufferGeometry();
  const positions=new T.InstancedBufferAttribute(new Float32Array([1,2,0,4, 3,4,0,6, 5,6,0,7]),4);
  const dyes=new T.InstancedBufferAttribute(new Float32Array(12),4);
  source.setAttribute('ti',positions);source.setAttribute('tj',dyes);source.instanceCount=3;
  const {populate,trim}=visibleInstances(scene,source,new T.MeshBasicMaterial(),NEAR_CASTER,'ti','tj',undefined,'proxy');
  const eye=new T.Frustum();eye.intersectsSphere=()=>true;
  const survey=()=>{populate();trim(eye);};
  survey();
  const mesh=scene.children[0] as T.Mesh<T.InstancedBufferGeometry>;
  const tint=mesh.geometry.getAttribute('tj') as T.InstancedBufferAttribute;
  const uploaded=tint.version;
  survey();
  expect(tint.version).toBe(uploaded);
  dyes.setZ(1,.5);survey();
  expect(tint.version).toBe(uploaded+1);
  expect(tint.updateRanges).toEqual([{start:4,count:4}]);
  expect(tint.getZ(1)).toBe(.5);
});

it('culls near branches by the light column independently of the eye and the distant proxy',()=>{
  const scene=new T.Scene(),g=new T.InstancedBufferGeometry();
  for(const name of ['ti','tj'])g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array([20,8,0,4,20,210,0,3]),4));
  g.instanceCount=2;
  const tree=visibleInstances(scene,g,new T.MeshBasicMaterial(),NEAR_CASTER,'ti','tj',undefined,'proxy');
  const eye=new T.Frustum(),sun=new T.Frustum();
  eye.intersectsSphere=b=>b.center.z>80;sun.intersectsSphere=b=>b.center.z<80;
  tree.populate();tree.trim(eye,sun);
  const [view,near]=scene.children as T.Mesh<T.InstancedBufferGeometry>[];
  expect(view.geometry.getAttribute('ti').getY(0)).toBe(210);
  expect(near.geometry.getAttribute('ti').getY(0)).toBe(8);
  expect(near.geometry.instanceCount).toBe(1);
  sun.intersectsSphere=()=>false;tree.trim(null,sun);
  expect(near.visible).toBe(false);
  expect(view.visible).toBe(true);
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
  const v=visibleInstances(scene,source,new T.MeshBasicMaterial(),MID_CASTER,'bi','bj',{cuts,bands:bellBands,caster:cuts[0]},'column');
  const eye=new T.Frustum(),near=new T.Frustum(),mid=new T.Frustum();
  eye.intersectsSphere=()=>true;near.intersectsSphere=b=>b.center.z<50;mid.intersectsSphere=b=>b.center.z>50;
  const camera=new T.Vector3(0,-R,100);
  v.populate();
  const counts=(zoom:number)=>{
    v.trim(eye,near,camera,mid,zoom);
    return (scene.children as T.Mesh<T.InstancedBufferGeometry>[]).map(a=>a.geometry.instanceCount);
  };
  expect(counts(1)).toEqual([0,1,1,0,1,1]);
  expect(counts(3)).toEqual([0,0,1,1,1,1]);
  expect(counts(1)).toEqual([0,1,1,0,1,1]);
  const middle=scene.children.at(-1) as T.Mesh<T.InstancedBufferGeometry>;
  expect(middle.geometry.index).toBe(cuts[0].index);
  camera.z=1200;
  expect(counts(1)).toEqual([2,0,0,0,1,1]);
  expect(source.index!.count).toBeLessThan(cuts[0].index!.count/3);
  expect(middle.geometry.getAttribute('bi').getY(0)).toBe(300);
});

it('keeps distant depth grids fixed on a turn and invalidates both endpoints on a cut',()=>{
  const sh=createSunShadows(new T.Scene(),new T.DirectionalLight(),new T.PerspectiveCamera(),null,null);
  const {far,farPartner,mid,midPartner}=sh.layers;
  const eye=new T.Vector3(0,-R,0),front=new T.Vector3(1,0,0);
  function aim(fov=62){
    for(const l of Object.values(sh.layers))l.s.needsUpdate=false;
    sh.update(new T.Vector3(1,0,.7).normalize(),eye,front,fov);
    return [mid,midPartner,far,farPartner].map(m=>m.s.needsUpdate);
  }
  const all=[true,true,true,true],none=all.map(()=>false);
  expect(aim()).toEqual(all);
  const held=mid.l.position.clone();
  front.negate();eye.z+=4;
  expect(aim()).toEqual(none);
  expect(mid.l.position.equals(held)).toBe(true);
  eye.z+=75;
  expect(aim()).toEqual([true,true,false,false]);
  expect(aim(23)).toEqual(all);
  eye.z+=250;
  expect(aim(23)).toEqual(all);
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

it('staggered distant grids reuse one endpoint at a time, including across the seam',()=>{
  const sh=createSunShadows(new T.Scene(),new T.DirectionalLight(),new T.PerspectiveCamera(),null,null);
  const {mid,midPartner,far,farPartner}=sh.layers;
  const aim=(cell:number)=>{
    const a=cell*2*Math.PI/8192;
    for(const m of Object.values(sh.layers))m.s.needsUpdate=false;
    sh.update(new T.Vector3(Math.cos(a),Math.sin(a),.7).normalize(),new T.Vector3(0,-R,0),new T.Vector3(1,0,0),62);
    return [mid,midPartner,far,farPartner].filter(m=>m.s.needsUpdate);
  };
  expect(aim(4095.4)).toHaveLength(4);
  expect(aim(4095.6)).toEqual([farPartner]);
  expect(sh.farPhase.value).toBeCloseTo(.1);
  const same=mid.l.position.clone();
  expect(aim(4096.1)).toEqual([midPartner]);
  expect(mid.l.position.equals(same)).toBe(true);
  expect(sh.midPhase.value).toBeCloseTo(.1);
  expect(aim(4096.6)).toEqual([far]);
  expect(aim(4096.6)).toHaveLength(0);
  expect(aim(4095.9)).toHaveLength(2);
  expect(aim(2700)).toHaveLength(4);
});

it('keeps a common depth endpoint through solar crossings and view turns',()=>{
  const s=createSunShadows(new T.Scene(),new T.DirectionalLight(),new T.PerspectiveCamera(),null,null);
  const {near,partner}=s.layers;
  const eye=new T.Vector3(0,-R,0);
  function aim(t:number,yaw=0){
    near.s.needsUpdate=partner.s.needsUpdate=false;
    const a=t*2*Math.PI/2048;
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
