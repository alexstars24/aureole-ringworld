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
  const levels=data.map(({positions,index,shore,building})=>{
    const reduce=(error:number,source:Uint32Array)=>{
      const [cut]=reducer.simplify(source,positions,3,3*Math.floor(source.length/18),
        error,shore?['Sparse','ErrorAbsolute','LockBorder']:['Sparse','ErrorAbsolute','Prune']);
      return cut.length<source.length*.88&&cut.length?cut:null;
    };
    const far=reduce(shore?.24:.49,index);
    // The smallest detached fittings only disappear once their error
    // is subpixel. Never merge vertices across a material seam.
    const remote=building?reduce(1.46,far??index):null;
    return [far,remote];
  });
  self.postMessage(levels,{transfer:levels.flat().flatMap(cut=>cut?[cut.buffer]:[])});
}
