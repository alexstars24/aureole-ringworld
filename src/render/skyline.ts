import * as T from 'three/webgpu';
import SkylineWorker from './skyline.worker.ts?worker&inline';
import type {Shell} from './skyline.worker.ts';

// Only rigid architectural shells, island strata and the lake grid.
// The contact model is independent. Never simplify doors, people,
// rotating machinery, planted stands or a traversable near surface.
export function skyline(shells:T.Mesh[],islands:T.Group[]){
  const meshes:T.Mesh[]=[],jobs:Shell[]=[];
  function add(mesh:T.Mesh,building:boolean){
    const {index,attributes:a}=mesh.geometry;
    if(!index||index.count<12000)return;
    meshes.push(mesh);
    jobs.push({positions:a.position.array as Float32Array,index:new Uint32Array(index.array),shore:!!a.aPool,building});
  }
  for(const child of shells)add(child,true);
  for(const group of islands)for(const child of group.children){
    if(!(child instanceof T.Mesh))continue;
    const a=child.geometry.attributes;
    if(a.aPool||a.aInfo)add(child,false);
  }
  return new Promise<(eye:T.Vector3,pixel:number)=>void>((resolve,reject)=>{
    const worker=new SkylineWorker();
    worker.onerror=worker.onmessageerror=(e:Event)=>{worker.terminate();reject(e);};
    worker.onmessage=({data}:MessageEvent<(Uint32Array|null)[][]|string>)=>{
      worker.terminate();
      if(typeof data==='string')return reject(new Error(data));
      const levels=data.flatMap(([mid,low],i)=>{
        if(!mid&&!low)return [];
        const mesh=meshes[i],near=mesh.geometry;
        function variant(index:Uint32Array|null){
          if(!index)return null;
          const g=new T.BufferGeometry();
          g.attributes=near.attributes;
          g.boundingBox=near.boundingBox;g.boundingSphere=near.boundingSphere;
          g.userData=near.userData;
          g.setIndex(new T.BufferAttribute(index,1));
          return g;
        }
        return [{mesh,near,far:variant(mid)??near,remote:variant(low)}];
      });
      resolve((eye,pixel)=>{
        for(const {mesh,near,far,remote} of levels){
          const d=near.boundingSphere!.distanceToPoint(eye);
          const footprint=d*pixel;
          // Nearest possible receiver, including a zoomed lens. Keep a
          // margin between entering and leaving each coarser level.
          if(remote&&footprint>(mesh.geometry===remote?2.55:2.86))mesh.geometry=remote;
          else mesh.geometry=d>420&&footprint>(mesh.geometry===near?.94:.83)?far:near;
        }
      });
    };
    try{worker.postMessage(jobs,jobs.map(q=>q.index.buffer));}
    catch(error){worker.terminate();reject(error);}
  }).catch(error=>{
    console.warn('Full geometry fallback',error);
    return ()=>{};
  });
}
