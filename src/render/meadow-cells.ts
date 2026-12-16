// Reject cells outside the growing disc before dispatch. A cell can jitter
// up to half its diagonal, and the coarse grids can be half a cell out of
// phase with the main one. Round out, including at the inner edge.
export function meadowCells(n:number,step:number,outer:number,inner=0){
  const points:number[]=[];
  for(let y=-n/2;y<n/2;y++)for(let x=-n/2;x<n/2;x++){
    const d=Math.hypot(x+.5,y+.5)*step;
    if(d<=outer+Math.SQRT2*step&&d>=inner-Math.SQRT2*step)points.push(x,y);
  }
  return new Float32Array(points);
}
