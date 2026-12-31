import {MeshoptSimplifier as reducer} from 'meshoptimizer/simplifier';

// Once at load, never on the frame that crosses a distance threshold.
// Positions are shared across blocks by structured clone. Compact only
// the active indices, keep hard seams and return references into the
// original attributes, never another copy of a world-sized vertex buffer.
export type Shell={positions:Float32Array;index:Uint32Array;shore:boolean;building:boolean};
// Bubble asynchronous failures back to the loader. A rejected promise
// in a worker does not trigger the parent's normal error handler.
self.onmessage=({data}:MessageEvent<Shell[]>)=>{
  build(data).catch(error=>self.postMessage(String(error)));
};
async function build(data:Shell[]){
  await reducer.ready;
  // All town shells share one large position attribute. The simplifier
  // copies its entire input into WASM on every call, even in Sparse mode.
  // Gather only referenced vertices, retaining distinct seam indices.
  let remap=new Uint32Array(0);
  const levels=data.map(({positions,index,shore,building})=>{
    const original=building?new Uint32Array(index.length):null;
    if(original){
      if(remap.length<positions.length/3)remap=new Uint32Array(positions.length/3);
      let count=0;
      for(let i=0;i<index.length;i++){
        const id=index[i];
        if(!remap[id]){original[count]=id;remap[id]=++count;}
        index[i]=remap[id]-1;
      }
      const local=new Float32Array(count*3);
      for(let i=0;i<count;i++){
        const id=original[i];
        remap[id]=0;
        local[3*i]=positions[3*id];
        local[3*i+1]=positions[3*id+1];
        local[3*i+2]=positions[3*id+2];
      }
      positions=local;
    }
    const reduce=(error:number,source:Uint32Array)=>{
      const [cut]=reducer.simplify(source,positions,3,3*Math.floor(source.length/18),
        error,shore?['Sparse','ErrorAbsolute','LockBorder']:['Sparse','ErrorAbsolute','Prune']);
      return cut.length<source.length*.88&&cut.length?cut:null;
    };
    const far=reduce(shore?.24:.49,index);
    // The smallest detached fittings only disappear once their error
    // is subpixel. Never merge vertices across a material seam.
    const remote=building?reduce(1.46,far??index):null;
    const cuts=[far,remote];
    if(original)for(const cut of cuts)if(cut)for(let i=0;i<cut.length;i++)cut[i]=original[cut[i]];
    return cuts;
  });
  self.postMessage(levels,{transfer:levels.flat().flatMap(cut=>cut?[cut.buffer]:[])});
}
