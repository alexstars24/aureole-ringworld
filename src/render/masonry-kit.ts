// Shared geometry in the tangent frame of a house, bent onto the ring on emission.
import { R } from '../ring/const.ts';
import { localToStrip, type House } from '../ring/villages.ts';

// vertex kinds (meta.z = kind + 8 * pattern)
export const WALL = 0, FRONT = 1, ROOF = 2, WOOD = 3, GLOW = 4, STONE = 5;
export const GLASS = GLOW+8;
export const JOINERY = 6, CLOTH = 7, EMBER=GLOW+16;

export class Builder {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; meta: number[] = []; meta2: number[] = []; idx: number[] = [];
  // Split batches at frame boundaries, never through a face. Each range gets
  // bounds in bent world space: opposite-shore silhouettes still cast shadows.
  ranges:{key:number;start:number;end:number}[]=[];
  room?:House;
  plans=new Map<House,number>();
  // Only a small fraction of the vertices belong to rooms. Pack signed
  // local space after building so the exterior kit keeps its normal UVs.
  inside:number[]=[];
  private s0 = 0; private z0 = 0; private f = 0;
  at(s: number, z: number, f: number, roomKey?:number) {
    const key=roomKey??Math.floor((s+150)/300)*32+Math.floor((z+1250)/250),last=this.ranges.at(-1);
    if(last?.key!==key){
      if(last)last.end=this.idx.length;
      this.ranges.push({key,start:this.idx.length,end:0});
    }
    this.s0 = s; this.z0 = z; this.f = f; }
  /** one vertex in the current local frame: X right, Y absolute height, Z forward */
  v(X: number, Y: number, Z: number, n: number[], c: number[], u: number, vv: number, code: number, len = 0, seed = 0) {
    const [s, z] = localToStrip(this.s0, this.z0, this.f, X, Z);
    const th = s / R, r = R - Y, ct = Math.cos(th), st = Math.sin(th);
    if(this.room){
      const q=this.room,plan=q.room!;
      // Four small plans share a floor-shade layer. Negative seeds are
      // reserved for this lookup; no outside wall uses a negative seed.
      if(plan.fit){
        if(!this.plans.has(q))this.plans.set(q,this.plans.size);
        seed=-1-this.plans.get(q)!;
      }
      this.inside.push(this.pos.length/3,X*10/(6*q.w),Math.max(-1,(Y-q.floor)/4),Z*8/(6*q.d),plan.fit?(plan.fit.stove?-.5:-.25):plan.domestic?plan.plan!/8:-1);
    }
    this.pos.push(r * st, -r * ct, z);
    const sf = Math.sin(this.f), cf = Math.cos(this.f);
    const ns = n[0] * sf + n[2] * cf, nz = -n[0] * cf + n[2] * sf, nh = n[1];
    this.nrm.push(ct * ns - st * nh, st * ns + ct * nh, nz);
    this.col.push(c[0], c[1], c[2]); this.meta.push(u, vv, code); this.meta2.push(len, seed);
    return this.pos.length / 3 - 1;
  }
  /** quad a-b-c-d (local points), flat normal, uv per corner */
  quad(p: number[][], uv: number[][], n: number[], c: number[], code: number, len = 0, seed = 0) {
    const i = p.map((q, k) => this.v(q[0], q[1], q[2], n, c, uv[k][0], uv[k][1], code, len, seed));
    this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  }
  tri(p: number[][], uv: number[][], n: number[], c: number[], code: number, len = 0, seed = 0) {
    const i = p.map((q, k) => this.v(q[0], q[1], q[2], n, c, uv[k][0], uv[k][1], code, len, seed));
    this.idx.push(i[0], i[1], i[2]);
  }
  /** Close the soffit of overhanging members. Omit hidden foundation bottoms. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number[], code: number, soffit=false) {
    const W = x1 - x0, D = z1 - z0, H = y1 - y0;
    if(soffit)this.quad([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[[0,0],[W,0],[W,D],[0,D]],[0,-1,0],c,code);
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, 1], c, code);
    this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, -1], c, code);
    this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[0, 0], [D, 0], [D, H], [0, H]], [1, 0, 0], c, code);
    this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[0, 0], [D, 0], [D, H], [0, H]], [-1, 0, 0], c, code);
    this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[0, 0], [W, 0], [W, D], [0, D]], [0, 1, 0], c, code);
  }
  cyl(x: number, z: number, r: number, y0: number, y1: number, n: number, c: number[], code: number, len = 0, seed = 0) {
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      this.quad([[p1[0], y0, p1[1]], [p0[0], y0, p0[1]], [p0[0], y1, p0[1]], [p1[0], y1, p1[1]]], [[a1 * r, 0], [a0 * r, 0], [a0 * r, y1 - y0], [a1 * r, y1 - y0]], [Math.cos(am), 0, Math.sin(am)], c, code, len, seed);
    }
  }
}
