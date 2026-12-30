import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {it,expect} from 'vitest';
import {readHerbarium,specimens,spraySize,sprayStart,treeSpecimen} from '../src/render/herbarium.ts';
import {canopyCaster} from '../src/render/tree-model.ts';
import {timber,woodContact} from '../src/game/scenery.ts';
import {understoryForm} from '../src/ring/understory.ts';
import {forms,PLANTED} from '../src/ring/stands.ts';

const bytes=inflateSync(readFileSync('src/assets/surfaces/plants.bin'));
const library=readHerbarium(bytes);

it('retains native leaf tiles without inflating distant crowns',()=>{
  const dimensions=(name:string)=>{
    const png=readFileSync('src/assets/surfaces/'+name+'.png');
    return [png.readUInt32BE(16),png.readUInt32BE(20)];
  };
  expect(spraySize).toBe(512);
  expect(dimensions('sprays')).toEqual([spraySize,8*spraySize]);
  expect(dimensions('branching')).toEqual([256,256*PLANTED*3]);
});

it('rejects truncated plants instead of interpreting the next cut as vertices',()=>{
  expect(()=>readHerbarium(bytes.subarray(0,64))).toThrow();
  expect(()=>readHerbarium(bytes.subarray(1))).toThrow();
});

it('keeps one scale, continuous UV layers and progressive spray edges on all field cuts',()=>{
  for(const name of specimens){
    let cost=Infinity;
    for(const [level,g] of library[name].entries()){
      const {position,normal,uvc,branchStep}=g.attributes;
      const index=g.index!.array;
      expect(index.length).toBeLessThan(cost);
      cost=index.length;
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y).toBeLessThan(0);
      expect(g.boundingBox!.max.y).toBeCloseTo(1,1);
      expect(normal.count).toBe(position.count);
      expect(branchStep.count).toBe(position.count);
      expect(branchStep.array.some(v=>v!==0)).toBe(level<2);
      for(let i=0;i<index.length;i+=3){
        const a=uvc.getZ(index[i]);
        if(a!==uvc.getZ(index[i+1])||a!==uvc.getZ(index[i+2])||
            (a!==0&&(a<=sprayStart||a>sprayStart+8)))throw Error(g.name+' UV layer crosses a triangle');
      }
      if(level>0||['Tuft','Briar','Hart'].includes(name))expect(g.userData.wood).toEqual([]);
    }
  }
});

it('keeps tree contact on the walking skeleton across wild and planted forms',()=>{
  for(const [id] of forms.entries()){
    const key=treeSpecimen(id);
    expect(treeSpecimen(id+PLANTED)).toBe(key);
    if(!key)continue;
    const [walk,,far]=library[key];
    const shade=canopyCaster(walk,far,key==='Spire');
    expect(shade.index!.count).toBeLessThan(far.index!.count);
    const plan=timber(100,0,0,14,.42,1,.55,id,walk.userData.wood);
    const rods=plan.build();
    expect(rods.some(v=>woodContact(v,100,0,0,1.75,.25).distance<=0)).toBe(true);
    expect(rods.some(v=>woodContact(v,100,3,0,1.75,.25).distance<=0)).toBe(false);
  }
});

it('changes low growth with shade and wetness, not with the observer',()=>{
  expect(understoryForm(false,.75,.8,0,.3,.4)).toBe(2);
  expect(understoryForm(false,.1,0,.5,1,.4)).toBe(0);
  expect(understoryForm(true,.1,.1,.8,1,.4)).toBe(1);
  expect(understoryForm(true,.1,.1,.8,1,.9)).toBe(3);
});

it('folds each close nine-point leaf to a single socket on the next cut',()=>{
  for(const name of ['Bower','Canopy','Briar'] as const){
    const {position:p,uvc:u,branchStep:step}=library[name][0].attributes;
    // The right gutter of the last layer is reserved for single leaves.
    let blades=0,error=0;
    for(let i=0;i<u.count;i++){
      if(u.getZ(i)!==sprayStart+8||u.getX(i)<.8)continue;
      for(let j=0;j<9;j++){
        if(u.getZ(i+j)!==u.getZ(i)||u.getX(i+j)<.8)throw Error('Broken leaf '+name);
        for(let axis=0;axis<3;axis++){
          const end=(k:number)=>p.array[3*k+axis]+step.array[3*k+axis];
          error=Math.max(error,Math.abs(end(i+j)-end(i)));
        }
      }
      blades++;i+=8;
    }
    expect(blades).toBeGreaterThan(0);
    // One complete quantisation step in each of position and shift.
    expect(error).toBeLessThan(1/20000+1/30000+1e-6);
  }
});
