import * as T from 'three/webgpu';
import { R } from '../ring/const.ts';
import { localToStrip,type House } from '../ring/villages.ts';
import { ss } from '../ring/noise.ts';
import { type Builder, JOINERY, LINEN } from './masonry-kit.ts';

// A sliding shuttle belongs to its loom. The throw can be started by
// either the weaver or a visitor, never both on the same pass.
export function shuttle(B:Builder,q:House,key:number){
  const [l,r,,h,u,v]=q.room!.furniture[1];
  const x=(l+r)*.5+.061*Math.sign(l+r),z=(u+v)*.5,y=q.floor+h+.317;
  const [s,t]=localToStrip(q.s,q.z,q.heading,x,z);
  B.at(q.s,q.z,q.heading,key);B.room=q;
  const wood=[.381,.168,.043];
  B.box(x-.041,x+.041,y-.034,y+.034,z-.108,z+.108,wood,JOINERY);
  B.box(x-.049,x+.049,y-.039,y+.039,z-.045,z+.045,[.75,.57,.301],LINEN);
  B.room=undefined;
  const along=Math.cos(q.heading),theta=s/R;
  const axis=new T.Vector3(along*Math.cos(theta),along*Math.sin(theta),Math.sin(q.heading));
  const up=new T.Vector3(-Math.sin(theta),Math.cos(theta),0);
  let part:T.Mesh,elapsed=.82,sign=-1;
  return {s,z:t,y,key,
    attach(mesh:T.Mesh){part=mesh;mesh.matrixAutoUpdate=false;this.step(0);},
    get busy(){return elapsed<.82;},
    get side(){return sign;},
    reset(){elapsed=.82;sign=-1;this.step(0);},
    pass(){
      if(this.busy)return;
      elapsed=0;sign=-sign;
    },
    step(dt:number){
      elapsed=Math.min(.82,elapsed+Math.max(0,dt));
      const run=sign*(ss(.06,.53,elapsed)*2-1)*.239;
      const press=-.064*Math.sin(Math.PI*ss(.47,.82,elapsed));
      part.position.copy(axis).multiplyScalar(run).addScaledVector(up,press);
      part.updateMatrix();
    }
  };
}
