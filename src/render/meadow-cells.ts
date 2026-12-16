import { hash, uint, vec2 } from 'three/tsl';
import { CIRC, HW } from '../ring/const.ts';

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

// Give each plant the same address whichever side of zero the eye is on.
// A signed, floating seed is unsafe here: converting a negative value to
// unsigned can collapse a hillside of different plants to a single one.
export function plantingGrid(pitch:number){
  const cols=Math.round(CIRC/pitch);
  return {cols,step:CIRC/cols,zeroRow:Math.ceil((HW+64)/pitch)};
}

export function meadowPoint(camera:any,offset:any,pitch:number){
  const {cols,step,zeroRow}=plantingGrid(pitch);
  const size=vec2(step,pitch);
  const cell=camera.div(size).round().add(offset);
  const x=cell.x.sub(cell.x.add(.5).div(cols).floor().mul(cols));
  // Pack first, then hash as unsigned integers. At the closest spacing
  // all three samples for every plant fit comfortably within 32 bits.
  const index=cell.y.add(zeroRow).toUint().mul(uint(cols)).add(x.toUint()).mul(uint(3));
  const r1=hash(index),r2=hash(index.add(uint(1))),r3=hash(index.add(uint(2)));
  const jitter=vec2(r1,r2);
  const gs=vec2(x,cell.y).add(jitter).mul(size);
  // Only distance and camera-facing petals use the local, unrolled copy.
  const toCam=cell.add(jitter).mul(size).sub(camera);
  return {r1,r2,r3,gs,toCam};
}
