// Moving parts share the street material and the geometry buffers. Transform
// only the three short batches, in their own well's bent tangent frame.
import * as T from 'three/webgpu';
import { R,stripToWorld } from '../ring/const.ts';
import { ss } from '../ring/noise.ts';

export function well(s:number,z:number,h:number,index:number){
  const base=-3000000-index*3;
  const parts:T.Mesh[]=[];
  const pivot=new T.Vector3(...stripToWorld(s,h+1.828,z));
  const up=new T.Vector3(-Math.sin(s/R),Math.cos(s/R),0);
  const down=new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z);
  const back=new T.Matrix4().makeTranslation(pivot.x,pivot.y,pivot.z);
  const turn=new T.Matrix4().makeRotationZ(s/R);
  const inverse=turn.clone().invert();
  const local=new T.Matrix4();
  let elapsed=3;
  return {
    s,z,h,base,
    get busy(){return elapsed<3;},
    draw(){if(!this.busy)elapsed=0;},
    attach(key:number,mesh:T.Mesh){
      if(key>base||key<base-2)return;
      parts[base-key]=mesh;
      mesh.matrixAutoUpdate=false;
    },
    step(dt:number){
      if(!this.busy)return;
      elapsed=Math.min(3,elapsed+Math.max(0,dt));
      const lift=-.54*ss(0,.88,elapsed)+.82*ss(1.02,2.25,elapsed)-.28*ss(2.5,3,elapsed);
      const [drum,rope,bucket]=parts;
      drum.matrix.copy(back).multiply(local.makeRotationZ(lift/.18)).multiply(down);
      rope.matrix.copy(back).multiply(turn).multiply(local.makeScale(1,1-lift/.598,1))
        .multiply(inverse).multiply(down);
      bucket.matrix.makeTranslation(up.x*lift,up.y*lift,0);
      for(const mesh of parts)mesh.matrixWorldNeedsUpdate=true;
    },
  };
}
