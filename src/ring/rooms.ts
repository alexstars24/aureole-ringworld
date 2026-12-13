// The public rooms share one physical plan with their rendered fittings. Coordinates are
// relative to the floor, with the front at +z. The central aisle is always unobstructed.
import type { House,Style } from './villages.ts';
import { CIRC } from './const.ts';
export const DOOR = 1.12, LINTEL = 2.65, CEILING = 3.35;
export type Box = [number, number, number, number, number, number]; // x0,x1,y0,y1,z0,z1
export interface Room { partition?:boolean; plan?:number; domestic?: boolean; pitch: number; hip: boolean; name: string; walls: Box[]; furniture: Box[] }
export function makeRoom(w: number, d: number, name: string, pitch = 0, hip = false): Room {
  const x = w/2, z = d/2, t = 0.16;
  return { name, pitch, hip, walls: [[-x,-x+t,0,CEILING,-z,z],[x-t,x,0,CEILING,-z,z],[-x,x,0,CEILING,-z,-z+t],
    [-x,-DOOR,0,CEILING,z-t,z],[DOOR,x,0,CEILING,z-t,z],[-DOOR,DOOR,LINTEL,CEILING,z-t,z]],
    furniture: [[-x+0.25,-x+0.79,0,0.49,-z+0.6,z-0.6],[-1.24,1.24,0,0.92,-z+0.26,-z+1.14],
      [x-0.91,x-0.25,0,0.8,-z+0.48,-z+1.72]] };
}
// Furniture is specified in local metres. Tall fixed fixtures go with the
// walls: they must stop the camera as well as the body, not act as steps.
export function furnished(name:string,pitch:number,hip:boolean,domestic=false,area=0):Room {
  const room=makeRoom(10,8,name,pitch,hip);
  room.domestic=domestic;
  if(domestic){
    room.plan=area+1;
    // Sleeping alcove on the quieter side. The joiner, binder and weaver
    // need a wall bench; the lock keeper has a second narrow cot.
    const side=[1,-1,-1,1,-1,1,1,-1][area];
    const set=(x:number,z:number,w:number,d:number,h:number):Box=>[side*x-w/2,side*x+w/2,0,h,z-d/2,z+d/2];
    const tableZ=[1.52,.61,1.24,-.24,.33,.24,1.81,.28][area];
    const bx=[2,3,5].includes(area)?3.42:2.76;
    room.furniture=[set(-3.74,2.02,1.6,2.8,.74),[-1.24,1.24,0,.92,-3.74,-2.86],
      set(bx,tableZ,1.46,2.2,.81),set(bx-1.14,tableZ,.41,1.84,.45)];
    if(area===4)room.furniture.push(set(-2.1,2.35,1.18,1.77,.57));
    room.partition=[2,3,5,7].includes(area);
    if(room.partition)room.walls.push(set(-3.74,.67,1.67,.13,2.44));
    room.walls.push([-4.6,-2.39,0,3.35,-3.85,-2.72],[2.53,4.54,0,2.35,-3.84,-3.23]);
  }else{
    room.walls.push([-4.61,-2.20,0,2.77,-3.84,-3.46]);
  }
  // A demonstration frame, loom, book press or model stands on this dresser.
  if(!domestic)room.walls.push([1.65,3.96,0,2.28,-3.84,-3.03]);
  return room;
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
// Like the renderer, closed houses have their ridge along local X. The
// circular reed dwellings have a pitched conical cap, not a square collider.
export function roofHeight(q:House,style:Style,x:number,z:number){
  const wall=q.floor+(q.loft?3.9:2.35),width=q.w*.5,depth=q.d*.5;
  if(q.round){
    const r=Math.hypot(x,z),e=width+.6;
    return r>e?-Infinity:wall+(e-r)*Math.tan(style.pitch)-.25*r/e;
  }
  const o=[1,2,4].includes(style.roofPat)?.7:.45;
  const dx=width-Math.abs(x),dz=depth-Math.abs(z);
  if(dx< -o||dz< -o)return -Infinity;
  if(style.roofKind==='flat')return wall+.15;
  // Interpolate the side triangle even on the narrower hipped cottages.
  const run=style.roofKind==='hip'?Math.min(dz,(dx+o)*(depth+o)/(Math.min(width,depth)+o)-o):dz;
  return wall+run*Math.tan(style.pitch*(q.loft?1.1:1));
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
