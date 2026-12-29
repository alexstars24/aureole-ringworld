import {it, expect} from 'vitest';
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {Frustum, Vector3, PerspectiveCamera} from 'three/webgpu';
import {CIRC, HW, R, DX, NX, NZ, stripToWorld} from '../src/ring/const.ts';
import {parseWorld} from '../src/ring/field.ts';
import {PatchBound, gradedRelief, terrainCuts, cutReach, nearSpacing, GRID, BED_DEPTH, MAX_TILES, tileBatch} from '../src/render/terrain-cuts.ts';
import {bedWidth,seedBedWidth,outerStand,meadowCells,plantingGrid,tuftGeometry} from '../src/render/meadow-cells.ts';
import {flowerPlots,stalk} from '../src/render/wildflowers.ts';

const world=parseWorld(inflateSync(readFileSync('src/assets/world.bin')));
const select=terrainCuts(world);
const full=new Frustum();
for(const plane of full.planes)plane.constant=1e5;

it('preserves one complete cover including overhead, both rims and every wet cell',()=>{
  const step=nearSpacing*GRID;
  for(const [s,h,z,fov] of [[1,60,-HW+1,64],[14700,355,710,24],[22410,1230,610,24]]){
    const leaves=select(new Vector3(...stripToWorld(s,h,z)),full,fov);
    expect(leaves.length).toBeLessThanOrEqual(MAX_TILES);
    const seen=new Uint8Array(CIRC*HW*2/(step*step));
    let lost=0,miss=0,under=Infinity;
    for(const q of leaves){
      const end=q.s+q.size,far=q.z+q.size;
      for(let t=q.s;t<end;t+=step)for(let y=q.z;y<far;y+=step)seen[(y+HW)/step*CIRC/step+t/step]++;
      if(q.s<=s&&s<end&&q.z<=z&&z<far)under=q.size;
      for(let j=Math.max(0,Math.ceil((q.z+HW)/DX-.5));j<NZ&&(j+.5)*DX<far+HW;j++){
        for(let i=Math.max(0,Math.ceil(q.s/DX-.5));i<NX&&(i+.5)*DX<end;i++){
          const k=j*NX+i;
          if(!q.sediment&&world.water[k]-world.height[k]>BED_DEPTH)lost++;
          if(!world.wet[k])continue;
          if(!q.water){lost++;continue;}
          if((i+j)%43===0&&!q.water.containsPoint(new Vector3(...stripToWorld((i+.5)*DX,world.water[k],(j+.5)*DX-HW))))miss++;
        }
      }
    }
    expect(seen.every(n=>n===1)).toBe(true);
    expect(lost+miss).toBe(0);
    if(h<100)expect(under).toBe(step);
  }
});
it('skips dry shading only over fully covered sediment, including the filter halo',()=>{
  let deep=0;
  for(const s of [0,16462,23999]){
    for(const q of select(new Vector3(...stripToWorld(s,148,5)),full,62)){
      if(!q.deep)continue;
      deep++;
      expect(q.water).toBeTruthy();
      for(let y=Math.max(0,Math.floor((q.z+HW)/DX-.5));y<=Math.min(NZ-1,Math.ceil((q.z+HW+q.size)/DX-.5));y++){
        for(let x=Math.floor(q.s/DX-.5);x<=Math.ceil((q.s+q.size)/DX-.5);x++){
          const i=y*NX+(x+NX)%NX;
          if(world.water[i]-world.height[i]<=BED_DEPTH)throw Error('Uncovered bed at '+[x,y]);
        }
      }
    }
  }
  expect(deep).toBeGreaterThan(0);
});

it('keeps curved extremes and bounds every grazing receiver across the seam',()=>{
  const view=new Frustum(),eye=new Vector3(),p=new Vector3();
  for(const size of [37.5,150,600,2400])for(const s of [0,8150,CIRC-size]){
    const bounds=new PatchBound(s,-1200,size,-82,934);
    for(const plane of view.planes)plane.constant=1e5;
    for(const t of [0,.17,.5,.89,1])for(const z of [-1200,-1200+size])for(const h of [-82,20,934]){
      p.set(...stripToWorld(s+size*t,h,z));
      eye.set(...stripToWorld(s+size*.85,-213,z+181));
      expect(bounds.lowerBound(eye)).toBeLessThanOrEqual(eye.distanceTo(p));
      const plane=view.planes[0];
      plane.normal.set(.4-t,t+.3,.76-t).normalize();
      plane.constant=-plane.normal.dot(p);
      expect(bounds.visible(view)).toBe(true);
    }
  }
  const shelf=new PatchBound(0,0,600,12,13);
  eye.set(...stripToWorld(300,165,300));
  expect(shelf.distanceToPoint(eye)).toBeLessThan(0);
  expect(shelf.lowerBound(eye)).toBeGreaterThan(100);
  view.planes[0].normal.set(0,1,0);
  view.planes[0].constant=-eye.y;
  expect(view.intersectsSphere(shelf)).toBe(true);
  expect(shelf.visible(view)).toBe(false);
});

it('allocates more intermediate cuts to a broken ridge than a uniform ramp of the same rise',()=>{
  const reach=(bend:number)=>cutReach(300,gradedRelief(18,bend),false,1);
  expect(reach(.1)).toBeLessThan(cutReach(300,18,false,1));
  expect(reach(3)).toBeGreaterThan(cutReach(300,18,false,1));
  expect(reach(1)).toBeGreaterThan(reach(.1));
});

it('refines relief and shores before flat country and returns to the identical cut',()=>{
  const flat=cutReach(300,0,false,1);
  expect(cutReach(300,0,true,1)).toBeGreaterThan(flat);
  expect(cutReach(300,19,false,1)).toBeGreaterThan(flat);
  const at=(s:number,fov:number)=>select(new Vector3(...stripToWorld(s,355,680)),full,fov)
    .map(q=>[q.s,q.z,q.size,q.morph]);
  const first=at(14421,66);
  expect(at(14421,18).length).toBeGreaterThan(first.length);
  at(1,50);at(11125,48);
  expect(at(14421,66)).toEqual(first);
});
it('fits complete, distinct growing cells around the ring, even against the cold wall',()=>{
  for(const pitch of [.27,.30,.45,.55,.60]){
    const {cols,step,zeroRow}=plantingGrid(pitch);
    expect(step*cols).toBeCloseTo(CIRC,8);
    const seed=(x:number,y:number)=>((zeroRow+y)*cols+(x+cols)%cols)*3;
    const rows=Math.ceil((HW+44)/pitch);
    expect(seed(0,-rows)).toBeGreaterThan(0);
    expect(seed(cols-1,rows)+2).toBeLessThan(2**32);
    const ids=new Set<number>();
    for(let i=-70;i<70;i++){
      for(let j=-rows;j< -rows+80;j++){
        const key=seed(i,j);
        if(key!==seed(i+cols,j))throw Error('Different seed after one turn');
        ids.add(key);ids.add(key+1);ids.add(key+2);
      }
    }
    expect(ids.size).toBe(140*80*3);
  }
});
it('excludes only meadow cells wholly outside the sampled annulus after jitter',()=>{
  const step=.42,n=128,outer=24,inner=11;
  const cells=meadowCells(n,step,outer,inner), kept=new Set<number>();
  for(let i=0;i<cells.length;i+=2)kept.add(cells[i]+cells[i+1]*n);
  expect(kept.size).toBeLessThan(n*n*.7);
  let missing=0;
  for(let y=-n/2;y<n/2;y++)for(let x=-n/2;x<n/2;x++){
    const a=Math.abs(x+.5),b=Math.abs(y+.5);
    if(Math.hypot(Math.max(a-1,0),Math.max(b-1,0))*step<=outer&&Math.hypot(a+1,b+1)*step>=inner&&!kept.has(x+y*n))missing++;
  }
  expect(missing).toBe(0);
});

it('keeps every possible jittered root inside the shared bed, including its three support points',()=>{
  const {cells,near}=flowerPlots(),known=new Set<string>();
  for(let i=0;i<cells.length;i+=2){
    const x=cells[i],y=cells[i+1];
    known.add(x+':'+y);
    // The head has flattened before changing batches, including the
    // contraction of longitude on high ground and half a snapped cell.
    if(i>=near*2&&(Math.hypot(x+.5,y+.5)*.45-Math.SQRT2*.6)*(1-450/R)<3.55)throw Error('Fold still visible');
  }
  expect(near).toBeGreaterThan(0);expect(near).toBeLessThan(420);
  expect(known.size).toBe(cells.length/2);
  const edge=(bedWidth/2-1)*nearSpacing;
  for(const [step,grid] of [[.45,cells],[.27,meadowCells(36,.27,4.6)],[.3,meadowCells(112,.3,16.5)],
    [.55,meadowCells(156,.55,42,9.5)],[.88,meadowCells(116,.88,51.04)]] as const){
    const span=grid.reduce((v,i)=>Math.max(v,Math.abs(i+.5)),0);
    expect((span+1)*Math.max(plantingGrid(step).step,step)).toBeLessThan(edge);
  }
});
it('keeps green and dry outer stands inside the unfurled triangle survey',()=>{
  const {grid,pitch,reach:radius}=outerStand;
  const points=meadowCells(grid,pitch,radius);
  // A vertical flight surveys roots inside the former ground annulus.
  expect(points.some((x,i)=>!(i%2)&&x===0&&points[i+1]===0)).toBe(true);
  expect(radius+nearSpacing*2).toBeLessThan(cutReach(75,0,false,1)*.71);
  expect((grid/2-1)*plantingGrid(pitch).step).toBeGreaterThan(radius);
  expect((seedBedWidth-bedWidth)%2).toBe(0);
  const safe=(seedBedWidth/2-1)*nearSpacing;
  let reach=0;
  for(const c of points)reach=Math.max(reach,(Math.abs(c)+1.5)*Math.max(pitch,plantingGrid(pitch).step));
  expect(reach).toBeGreaterThan(radius);
  expect(reach).toBeLessThan(safe);
  expect(points.length/2).toBeLessThan(8300);
});
it('spreads the outer patch over the bed without multiplying its triangles',()=>{
  const patch=tuftGeometry(9,1,.144,true),p=patch.getAttribute('position');
  expect(patch.index!.count).toBe(27);
  let radius2=0;
  for(let i=0;i<p.count;i+=3){
    const x=(p.getX(i)+p.getX(i+1))*.5,z=(p.getZ(i)+p.getZ(i+1))*.5;
    expect(p.getY(i)).toBe(0);
    expect(p.getY(i+1)).toBe(0);
    expect(Math.hypot(x,z)*1.23).toBeLessThan(.74);
    radius2+=x*x+z*z;
  }
  expect(radius2/9).toBeGreaterThan(.075);
});
it('joins the flower heads and blade tips without a crossing card, under the old flower budget',()=>{
  const {cells,near}=flowerPlots();
  const fine=stalk(true),far=stalk(false);
  const tris=(near*fine.index!.count+(cells.length/2-near)*far.index!.count)/3;
  expect(tris).toBeLessThan(62000);
  for(const g of [fine,far,tuftGeometry(11,2,.014),tuftGeometry(4,2,.032),tuftGeometry(3,1,.067),tuftGeometry(5,1,.064)]){
    const a=g.getAttribute('position'),index=g.index!.array,ids=new Set(index);
    expect(ids.size).toBe(a.count);
    expect(Math.max(...ids)).toBe(a.count-1);
    for(let i=0;i<index.length;i+=3){
      const p=(j:number)=>new Vector3().fromBufferAttribute(a,index[i+j]);
      expect(p(1).sub(p(0)).cross(p(2).sub(p(0))).lengthSq()).toBeGreaterThan(1e-11);
    }
  }
  expect(far.getAttribute('organ').count).toBe(8);
});

// Work from the actual instance attributes, independently of the cut
// selection. Opposing sides must emit exactly the same non-empty segments.
// This catches both T-junctions and disagreement within a single resolution.
it('pairs every submitted edge through a change of lens, the rims and longitude zero',()=>{
  const batch=tileBatch(),g=batch.geometry;
  const tiles=g.getAttribute('tile'),folds=g.getAttribute('folds');
  const view=new Frustum(),cam=new PerspectiveCamera(66,1.7,.2,12000);
  let joined=0,folding=0;
  for(const [s,z,h,angle] of [[1,-1199,58,0],[23997,1140,105,1.3],[366,966,440,-.5],
    [11022,-934,521,.22],[14421,712,318,-1.6],[15800,810,1317,3.1],[2600,20,3300,.6]]){
    cam.position.set(...stripToWorld(s,h,z));
    cam.up.set(-Math.sin(s/R),Math.cos(s/R),0);
    cam.lookAt(...stripToWorld(s+470*Math.cos(angle),h-164,z+470*Math.sin(angle)));
    cam.updateMatrixWorld();
    for(const fov of [66,35,18]){
      cam.fov=fov;cam.updateProjectionMatrix();
      view.setFromProjectionMatrix(cam.projectionMatrix.multiply(cam.matrixWorldInverse));
      const leaves=select(cam.position,view,fov);
      leaves.forEach(batch.add);batch.submit();
      expect(g.instanceCount).toBe(leaves.length);
      // All segment endpoints are positive in units of nearSpacing, with
      // before/after vertices on the same side of the longitude wrap.
      const ends=new Map<number,number>();
      for(let i=0;i<g.instanceCount;i++){
        const x=tiles.getX(i)/nearSpacing,y=(tiles.getY(i)+HW)/nearSpacing;
        const stride=tiles.getZ(i)/(GRID*nearSpacing);
        for(let side=0;side<4;side++){
          const vertical=side<2,positive=side%2===1;
          const start=vertical?y:x,span=GRID*stride;
          let line=(vertical?x:y)+(positive?span:0);
          if(vertical)line%=CIRC/nearSpacing;
          else if(line===0||line===2*HW/nearSpacing)continue;
          const weight=folds.getComponent(i,side);
          if(weight>0&&weight<1)folding++;
          let a=start;
          for(let k=1;k<=GRID;k++){
            const b=start+(k-weight*(k%2))*stride;
            if(b===a)continue;
            const key=(line+1)*32768+a;
            const id=vertical?key:-key,sign=positive?1:-1;
            if(ends.has(id)){
              if(ends.get(id)!==-sign*b)throw new Error('Unpaired segment at '+[s,z,h,fov,i,side,a,b]);
              ends.delete(id);joined++;
            }else ends.set(id,sign*b);
            a=b;
          }
        }
      }
      expect(ends.size).toBe(0);
    }
  }
  expect(joined).toBeGreaterThan(100000);
  expect(folding).toBeGreaterThan(500);
});

it('reuses identical packed shadow rows but uploads changed folds and underground spans',()=>{
  const b=tileBatch(),tile=b.geometry.getAttribute('tile');
  if(!('data' in tile))throw Error('Expected an interleaved tile stream');
  const q={s:112.5,z:0,size:37.5,morph:.3,west:0,east:1,south:.5,north:.1} as Parameters<typeof b.add>[0];
  const submit=(lower=false)=>{
    if(lower)b.subsurface(q);else b.add(q);
    b.submit();
    return tile.data.version;
  };
  const version=submit();
  expect(submit()).toBe(version);
  q.north+=1e-12;expect(submit()).toBe(version);
  q.east=.1;expect(submit()).toBe(version+1);
  expect(submit(true)).toBe(version+2);
  b.submit();expect(b.geometry.instanceCount).toBe(0);
  expect(submit(true)).toBe(version+2);
  expect(b.geometry.instanceCount).toBe(1);
});

it('keeps pending rows across a shorter batch before the next draw',()=>{
  const b=tileBatch(),tile=b.geometry.getAttribute('tile');
  if(!('data' in tile))throw Error('Expected an interleaved tile stream');
  const add=(x:number)=>b.channel(x,0,1,1,1,1,1,1);
  add(0);add(1);b.submit();
  add(2);b.submit();
  expect(tile.data.updateRanges).toEqual([{start:0,count:16}]);
});
