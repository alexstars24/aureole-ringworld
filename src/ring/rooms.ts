// The public rooms share one physical plan with their rendered fittings. Coordinates are
// relative to the floor, with the front at +z. The central aisle is always unobstructed.
import type { House } from './villages.ts';
import { CIRC } from './const.ts';
export const DOOR = 1.12, LINTEL = 2.65, CEILING = 3.35;
export type Box = [number, number, number, number, number, number]; // x0,x1,y0,y1,z0,z1
export interface Room { pitch: number; hip: boolean; name: string; walls: Box[]; furniture: Box[] }
export function makeRoom(w: number, d: number, name: string, pitch = 0, hip = false): Room {
  const x = w/2, z = d/2, t = 0.16;
  return { name, pitch, hip, walls: [[-x,-x+t,0,CEILING,-z,z],[x-t,x,0,CEILING,-z,z],[-x,x,0,CEILING,-z,-z+t],
    [-x,-DOOR,0,CEILING,z-t,z],[DOOR,x,0,CEILING,z-t,z],[-DOOR,DOOR,LINTEL,CEILING,z-t,z]],
    furniture: [[-x+0.25,-x+0.79,0,0.49,-z+0.6,z-0.6],[-1.24,1.24,0,0.92,-z+0.26,-z+1.14],
      [x-0.91,x-0.25,0,0.8,-z+0.48,-z+1.72]] };
}
export const delta = (a: number) => a > CIRC/2 ? a-CIRC : a < -CIRC/2 ? a+CIRC : a;
export function roomLocal(q: House,s: number,z: number) {
  const ds = delta(s-q.s), dz = z-q.z, sf = Math.sin(q.heading), cf = Math.cos(q.heading);
  return [ds*sf-dz*cf,ds*cf+dz*sf];
}
export function nearRoom(q: House,s: number,z: number,pad = 8) { return Math.abs(delta(s-q.s)) < pad && Math.abs(z-q.z) < pad; }
export function roomFloor(q: House,x: number,z: number,foot = -Infinity) {
  if (Math.abs(x) <= q.w/2 && Math.abs(z) <= q.d/2) {
    for (const [l,r,,height,a,b] of q.room!.furniture) {
      const top = q.floor+height;
      if (foot >= top-1e-5 && x >= l && x <= r && z >= a && z <= b) return top;
    }
    return q.floor;
  }
  if (Math.abs(x) <= DOOR && z > q.d/2 && z < q.d/2+0.85) return q.floor-0.1;
  return -Infinity;
}
// Above the eaves, land on the roof. From inside, the floor remains the support.
export function roomRoof(q: House,x: number,z: number,h: number) {
  const side = q.w/2-Math.abs(x), end = q.d/2-Math.abs(z);
  if (side < 0 || end < 0 || h < q.floor+CEILING-0.4) return -Infinity;
  return q.floor+CEILING+(q.room!.pitch ? Math.min(end,q.room!.hip ? side : Infinity)*Math.tan(q.room!.pitch) : 0.15);
}
export function pushRoom(q: House,x: number,z: number,r: number,y: number,bodyHeight: number) {
  const solve = (boxes: Box[]) => { for (const [x0,x1,y0,y1,z0,z1] of boxes) {
    if (y >= y1-1e-5 || y + bodyHeight <= y0 || x <= x0-r || x >= x1+r || z <= z0-r || z >= z1+r) continue;
    const dx = x-(x0-r) < x1+r-x ? x0-r-x : x1+r-x, dz = z-(z0-r) < z1+r-z ? z0-r-z : z1+r-z;
    if (Math.abs(dx) < Math.abs(dz)) x += dx; else z += dz;
  } };
  solve(q.room!.walls); solve(q.room!.furniture); return [x,z];
}
// First point at which a shoulder-to-camera segment enters the expanded box, not just its endpoint.
export function hitBox(box: Box, start: number[], end: number[], pad: number) {
  let lo = 0, hi = 1;
  for (let k = 0; k < 3; k++) {
    const d = end[k]-start[k], a = box[k*2]-pad-start[k], b = box[k*2+1]+pad-start[k];
    if (Math.abs(d)<1e-8) { if (a>0 || b<0) return 1; continue; }
    lo = Math.max(lo, Math.min(a/d,b/d)); hi = Math.min(hi, Math.max(a/d,b/d)); if (lo>hi) return 1;
  }
  return lo;
}
