import * as T from 'three/webgpu';
import {vec3,float,uniformArray} from 'three/tsl';
import {distantCrowns,treeCut,treeReach} from '../src/render/crowns.ts';
import {woodland} from '../src/render/woodland.ts';
import {brushSurvey,brushRadius} from '../src/ring/understory.ts';
import { expect, it } from 'vitest';
import sharp from 'sharp';
import {WALK,BANK,RIDGE,broadleaf,conifer,bush,foliageLayers} from '../src/render/tree-model.ts';
import {spruceSeed,oakSeed,thornSeeds,alderSeed,projections} from '../src/render/branching.ts';
import { CIRC, HW, NX, NZ, stripToWorld } from '../src/ring/const.ts';
import { ALDER, BROAD, FIR, PLANTED, crownCount, forms, habit, range2, shadeRoot, treeForm } from '../src/ring/stands.ts';
import { FX, FZ, forestSampler } from '../src/ring/forest.ts';
it('keeps both representations at the same root while crossing the last tree cut',()=>{
  for(const lens of [1,1.25,1.58])for(const form of [0,1,2,3,4,5,6,7,8,9,PLANTED-1,PLANTED]){
    const end=treeReach(13,.6,form,lens);
    const sample=(d:number)=>treeCut(range2(CIRC-.2,0,30,.2,0,30+d),end);
    const cuts=[end-20,end-16,end-9,end-1,end+1].map(sample);
    expect(cuts).toEqual(['near','overlap','overlap','overlap','far']);
    expect(treeReach(99,1,form,lens)).toBeLessThanOrEqual(462);
  }
  expect(treeReach(11,.4,PLANTED,1)-treeReach(11,.4,0,1)).toBeCloseTo(44);
});

it('allocates whole texture rows, including a complete far rim',()=>{
  expect(Number.isInteger(FX) && Number.isInteger(FZ)).toBe(true);
});
it('matches the texture cell centres, wraps the seam and clamps both rims',()=>{
  const a = new Uint8Array(FX*FZ), at=forestSampler(a);
  for(let y=0;y<FZ;y++) for(let x=0;x<FX;x++) a[y*FX+x]=(7*y+3*x)%256;
  const row=Math.ceil(FZ)-1;
  for(const x of [0,FX>>1,FX-1]) {
    const s=(x+.5)*CIRC/FX;
    for(const y of [0,1,row-1,row]) expect(at(s,-HW+(y+.5)*2*HW/FZ)).toBeCloseTo(((7*y+3*x)%256)/255,8);
    expect(at(s,HW+50)).toBeCloseTo(((7*row+3*x)%256)/255,8); expect(at(s,-HW-50)).toBeCloseTo(((3*x)%256)/255,8);
  }
  const seam=(((3*(FX-1))%256)+0)/510;
  for(const s of [-CIRC,0,CIRC]) expect(at(s,-HW)).toBeCloseTo(seam,8);
});

it('uses the actual chord even directly overhead and across the map cut',()=>{
  for(const [s,z,h] of [[2,30,8],[CIRC-1,0,11],[CIRC/2,-120,446],[9600,30,2800]]){
    const a=stripToWorld(s,h,z),b=stripToWorld(2,103,30);
    expect(Math.sqrt(range2(s,z,h,2,30,103))).toBeCloseTo(Math.hypot(...a.map((v,i)=>v-b[i])),7);
  }
});
it('lets light under actual crowns cross the seam but not the glass',()=>{
  const a=new Uint8Array(NX*NZ*4);
  shadeRoot(a,0,-HW+1,9);
  const edge=a[1];
  expect(edge).toBeGreaterThan(0);
  expect(a[(NX-1)*4+1]).toBe(edge);
  expect(a[(NZ-1)*NX*4+1]).toBe(0);
  expect([a[0],a[2],a[3],a[4*5+1]]).toEqual([0,0,0,0]);
  for(let i=0;i<12;i++)shadeRoot(a,0,-HW+1,9);
  expect(a[1]).toBe(255);
});
it('uses all growth habits without changing family across the three tree ranges',()=>{
  const used=new Set<number>();
  for(const fir of [true,false])for(const bank of ['dry','wet','spring']){
    for(const open of [.1,.9])for(const age of [.1,.75])for(const roll of [.05,.33,.54,.74,.96]){
      const form=habit(fir,bank==='wet',bank==='spring',open,age,roll);
      used.add(form);
      const family=treeForm(form);
      if(bank==='wet')expect(family).toBe(ALDER);
      if(bank==='dry')expect(family).toBe(fir?FIR:BROAD);
      expect(treeForm(form+PLANTED)).toBe(family);
    }
  }
  expect(used.size).toBe(forms.length);
});
it('keeps the tallest distant silhouettes and brings back smaller ones through the glass',()=>{
  const ranked=new Float32Array([31,18,13,9,4,2,1]);
  expect(crownCount(ranked,160,60)).toBe(ranked.length);
  const distant=crownCount(ranked,4100,60);
  expect(distant).toBe(2);
  expect(crownCount(ranked,4100,24)).toBeGreaterThan(distant);
  expect(crownCount(ranked,4700,60)).toBeLessThanOrEqual(distant);
  expect(crownCount(new Float32Array(0),40,60)).toBe(0);
});

it('keeps roots below grade and registers bark and leaf coordinates on every cut',()=>{
  for(const cut of [WALK,BANK,RIDGE]){
    const wood=[...spruceSeed.map(q=>conifer(q,cut)),...[...oakSeed,...thornSeeds].map(q=>broadleaf(q,cut)),
      broadleaf(alderSeed,cut,true),bush(5,cut),bush(43,cut,true)];
    for(const [i,g] of wood.entries()){
      const {position,normal,uvc}=g.attributes;
      expect([position.count,normal.count]).toEqual([uvc.count,uvc.count]);
      for(const a of [position,normal,uvc])expect(a.array.every(Number.isFinite)).toBe(true);
      const indices=g.index!.array;
      expect(Math.max(...indices)).toBeLessThan(position.count);
      let stem=0,green=0;
      for(let i=0;i<indices.length;i+=3){
        const layer=uvc.getZ(indices[i]);
        if(uvc.getZ(indices[i+1])!==layer||uvc.getZ(indices[i+2])!==layer)
          throw Error('Interpolating a texture layer across a limb');
        if(layer===0)stem++;
        else if(layer>=1&&layer<=foliageLayers)green++;
        else throw Error('Invalid branch texture');
      }
      expect(green).toBeGreaterThan(0);
      if(i>=wood.length-2){
        expect(stem).toBe(0);
        expect(g.userData.wood).toHaveLength(0);
      }else expect(stem).toBeGreaterThan(0);
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y).toBeLessThan(0);
      expect(g.boundingBox!.max.y).toBeGreaterThan(.86);
      expect(g.boundingBox!.max.y).toBeLessThan(1.22);
      g.dispose();
    }
  }
});
it('keeps the same broadleaf fans when individual twigs retire',()=>{
  for(const seed of [...oakSeed,...thornSeeds,alderSeed]){
    const fans=(cut:number)=>{
      const g=broadleaf(seed,cut,seed===alderSeed);
      const {uvc,position}=g.attributes;
      const shared:number[]=[],bank:number[]=[];
      for(let i=0;i<uvc.count;i++){
        const layer=uvc.getZ(i);
        if(layer!==3&&!(layer===1&&uvc.getW(i)===-2))continue;
        const out=layer===3?shared:bank;
        out.push(position.getX(i),position.getY(i),position.getZ(i));
      }
      g.dispose();
      return {shared,bank};
    };
    const near=fans(WALK),mid=fans(BANK),far=fans(RIDGE);
    expect(mid.bank.length).toBeGreaterThan(0);
    expect(near.bank).toEqual(mid.bank);
    expect(near.shared).toEqual(mid.shared);
    expect(mid.shared).toEqual(far.shared);
    expect(far.bank).toHaveLength(0);
  }
});

it('preserves bark, normals, open sky and uncut silhouettes in the distant prints',async()=>{
  const {data,info}=await sharp('src/assets/surfaces/branching.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const size=info.width,n=size*size;
  expect(info.height).toBe(size*forms.length*projections);
  for(let i=0;i<forms.length*projections;i++){
    const values=new Set<number>(),slopes=new Set<number>();
    let clipped=0,solid=0;
    for(let k=0;k<n;k++){
      const p=4*(i*n+k);
      if(data[p+3]<80)continue;
      solid++;
      if(k%size===0||k%size===size-1||k>=n-size)clipped++;
      if(data[p+2]<32&&data[p+3]>240)values.add(data[p]);
      if(data[p+2]>76&&data[p+3]>240)slopes.add(data[p+1]);
    }
    expect(clipped).toBe(0);
    expect(solid/n).toBeGreaterThan(.11);
    expect(solid/n).toBeLessThan(.62);
    expect(slopes.size).toBeGreaterThan(10);
    if(i<2*forms.length)expect(values.size).toBeGreaterThan(2);
  }
});

it('keeps folded leaves on the exposed walking shoots only',()=>{
  for(const cut of [WALK,BANK,RIDGE])for(const g of [broadleaf(oakSeed[0],cut),bush(5,cut)]){
    const {uvc,position}=g.attributes;
    let leaves=0;
    for(let i=0;i<uvc.count;i++)if(uvc.getZ(i)===foliageLayers){
      const height=position.getY(i+2)-(position.getY(i+1)+position.getY(i+3))/2;
      expect(height).toBeGreaterThan(.001);
      i+=4;leaves++;
    }
    expect(leaves>0).toBe(cut===WALK);
  }
});

it('surveys only new shrub cells when walking, even through the map seam',()=>{
  let reads=0;
  const height=new Float32Array(NX*NZ).fill(12);
  const water=new Float32Array(NX*NZ).fill(10);
  const survey=brushSurvey({height,water,flow:new Uint8Array(NX*NZ)},()=>{reads++;return .4;},()=>0,()=>true);
  function sample(s:number){
    const sites:number[]=[];
    reads=0;
    survey(s,0,12,p=>sites.push(p.s,p.z,p.height,p.width));
    return sites;
  }
  const first=sample(CIRC-20);
  expect(first.length).toBeGreaterThan(20);
  const initial=reads;
  sample(0);
  expect(reads).toBe(5*(1+2*brushRadius/4));
  expect(reads).toBeLessThan(initial*.1);
  expect(sample(CIRC-20)).toEqual(first);
  sample(7500);
  expect(sample(CIRC-20)).toEqual(first);
});

it('streams one address per crown and keeps overlap out of the shadow list',()=>{
  const scene=new T.Scene(),eye=new T.Vector3(),all=new T.Frustum();
  const survey={total:4,stands:[0,1].map(i=>({
    centre:[i*10,0,0],radius:1,trees:new Float32Array(16),scores:new Float32Array([2,1])
  }))};
  const ctx={cover:new T.DataTexture(),frame:()=>({up:vec3(0,1,0),t:vec3(1,0,0)}),bend:()=>vec3(0),
    uSun:vec3(0,1,0),uSunE:float(1),shadowFn:()=>float(1)};
  const list=distantCrowns(scene,new T.DataArrayTexture(),ctx as any,survey as any,
    uniformArray([new T.Vector4()],'vec4'),uniformArray([new T.Vector3()],'vec3'),float(1));
  const ids=(name:string)=>{
    const g=(scene.getObjectByName(name) as T.Mesh<T.InstancedBufferGeometry>).geometry;
    const a=g.getAttribute('crownAddress');
    expect(a.itemSize).toBe(1);
    return [...a.array.slice(0,g.instanceCount)];
  };
  list.split(eye,5,(_,i)=>i===0?'overlap':'near');
  list.trim(all,all,eye,62);
  expect(ids('Distant crowns')).toEqual([-1,3,4]);
  expect(ids('Woodland shade')).toEqual([1,2,3,4]);
  all.planes[0].setComponents(1,0,0,-4);
  list.trim(all,null,eye,62);
  expect(ids('Distant crowns')).toEqual([3,4]);
  list.split(eye,5,()=> 'far');
  list.trim(new T.Frustum(),null,eye,62);
  expect(ids('Distant crowns')).toEqual([1,2,3,4]);
});

it('restores exactly the same fronds after looking away and crossing a survey cell',()=>{
  const floor=woodland(new T.Scene(),()=>60,()=>0,()=>1,()=>true);
  const cam=new T.PerspectiveCamera(78,1,.1,90);
  const view=new T.Frustum(),clip=new T.Matrix4();
  function look(s:number,dir:number){
    cam.position.set(...stripToWorld(s,61,0));
    cam.lookAt(...stripToWorld(s,61,dir));
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    floor.update(s,0,1,null,[],[0,1,0]);
    floor.trim(view,cam.position);
    const {instanceMatrix,count}=floor.ferns;
    return instanceMatrix.array.slice(0,count*16);
  }
  const front=look(7750,1);
  expect(front.length).toBeGreaterThan(0);
  expect(look(7750,-1)).not.toEqual(front);
  expect(look(7750,1)).toEqual(front);
  expect(look(7770,1)).not.toEqual(front);
  expect(look(7750,1)).toEqual(front);
  cam.position.multiplyScalar(2);
  floor.trim(view,cam.position);
  expect(floor.ferns.count).toBe(0);
});
