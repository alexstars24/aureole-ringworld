// Shared geometry in the tangent frame of a house, bent onto the ring on emission.
import type { Sheet } from './cloth.ts';
import { R } from '../ring/const.ts';
import { localToStrip, type House } from '../ring/villages.ts';

// vertex kinds (meta.z = kind + 8 * pattern)
export const WALL = 0, FRONT = 1, ROOF = 2, WOOD = 3, GLOW = 4, STONE = 5;
export const GLASS = GLOW+8, CALCITE = STONE+32, KARST = STONE+40, EARTH = STONE+48;
export const JOINERY = 6, CLOTH = 7, EMBER=GLOW+16, WICK=GLOW+24;

// Append directly into fixed-size typed pages. At city scale, growing five
// arrays of JS doubles and then copying all five into GPU attributes made
// architectural detail particularly expensive during startup.
const PAGE = 16384;
function page(n:number){
  return {pos:new Float32Array(3*n),nrm:new Float32Array(3*n),col:new Float32Array(3*n),
    meta:new Float32Array(3*n),meta2:new Float32Array(2*n),indoor:new Int8Array(4*n)};
}
export function nearKey(s:number,z:number){return -1000000-Math.floor(s/40)*64-Math.floor((z+1200)/40);}
export class Builder {
  cloth:Sheet[]=[];
  idx: number[] = [];
  private pages:ReturnType<typeof page>[]=[];
  private count=0;
  finish(){
    const out=page(this.count);
    for(const [i,chunk] of this.pages.entries()){
      for(const id of Object.keys(out) as (keyof typeof out)[]){
        const start=i*chunk[id].length;
        out[id].set(chunk[id].subarray(0,out[id].length-start),start);
      }
    }
    this.pages=[];this.count=0;
    return out;
  }
  // Split batches at frame boundaries, never through a face. Each range gets
  // bounds in bent world space: opposite-shore silhouettes still cast shadows.
  ranges:{key:number;start:number;end:number}[]=[];
  room?:House;
  plans=new Map<House,number>();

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
    const index=this.count++,j=index%PAGE;
    if(!j)this.pages.push(page(PAGE));
    const {pos,nrm,col,meta,meta2,indoor}=this.pages[this.pages.length-1];
    if(this.room){
      const q=this.room,plan=q.room!;
      // Four small plans share a floor-shade layer. Negative seeds are
      // reserved for this lookup; no outside wall uses a negative seed.
      if(!this.plans.has(q))this.plans.set(q,this.plans.size);
      seed=-1-this.plans.get(q)!;
      indoor[j*4]=Math.round(127*X*10/(6*q.w));
      indoor[j*4+1]=Math.round(127*Math.max(-1,(Y-q.floor)/4));
      indoor[j*4+2]=Math.round(127*Z*8/(6*q.d));
      indoor[j*4+3]=Math.round(127*(plan.fit?(plan.fit.stove?-.5:-.25):plan.domestic?plan.plan!/8:-1));
    }
    const i=j*3;
    pos[i]=r*st;pos[i+1]=-r*ct;pos[i+2]=z;
    const sf = Math.sin(this.f), cf = Math.cos(this.f);
    const ns = n[0] * sf + n[2] * cf, nz = -n[0] * cf + n[2] * sf, nh = n[1];
    nrm[i]=ct*ns-st*nh;nrm[i+1]=st*ns+ct*nh;nrm[i+2]=nz;
    col[i]=c[0];col[i+1]=c[1];col[i+2]=c[2];
    meta[i]=u;meta[i+1]=vv;meta[i+2]=code;
    meta2[j*2]=len;meta2[j*2+1]=seed;
    return index;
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
  // A sloping member cut plumb at both ends. The broad face and its
  // underside stay visible when walking beneath a verge or a truss.
  rake(x:number,y:number,X:number,Y:number,z:number,Z:number,h:number,c:number[],code=JOINERY){
    const d=Math.hypot(X-x,Y-y),dy=(Y-y)*Math.sign(X-x)/d,dx=Math.abs(X-x)/d;
    const uv=[[0,0],[d,0],[d,h],[0,h]];
    for(const t of [z,Z])this.quad([[x,y-h,t],[X,Y-h,t],[X,Y,t],[x,y,t]],uv,[0,0,t===z?-1:1],c,code);
    for(const j of [0,1])this.quad([[x,y-j*h,z],[X,Y-j*h,z],[X,Y-j*h,Z],[x,y-j*h,Z]],
      [[0,0],[d,0],[d,Z-z],[0,Z-z]],j?[dy,-dx,0]:[-dy,dx,0],c,code);
    for(const [u,v] of [[x,y],[X,Y]])this.quad([[u,v-h,z],[u,v-h,Z],[u,v,Z],[u,v,z]],
      [[0,0],[Z-z,0],[Z-z,h],[0,h]],[(u===x?-1:1)*Math.sign(X-x),0,0],c,code);
  }
  /** Close the soffit of overhanging members. Omit hidden foundation bottoms. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number[], code: number, soffit=false) {
    const W = x1 - x0, D = z1 - z0, H = y1 - y0;
    if(soffit)this.quad([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[[0,0],[W,0],[W,D],[0,D]],[0,-1,0],c,code);
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, 1], c, code);
    this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, -1], c, code);
    this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[0, 0], [D, 0], [D, H], [0, H]], [1, 0, 0], c, code);
    this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[0, 0], [D, 0], [D, H], [0, H]], [-1, 0, 0], c, code);
    // A 39 m chord can hide even a thick carpet at its centre. Tessellate
    // the support at the same datum as the walking surface and its inlays.
    if(this.room&&y1===this.room.floor&&Math.max(W,D)>8){
      const nx=Math.ceil(W/5),nz=Math.ceil(D/5);
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
        const l=i*W/nx,r=(i+1)*W/nx,t=j*D/nz,b=(j+1)*D/nz;
        this.quad([[x0+l,y1,z1-t],[x0+r,y1,z1-t],[x0+r,y1,z1-b],[x0+l,y1,z1-b]],
          [[l,t],[r,t],[r,b],[l,b]],[0,1,0],c,code);
      }
    }else this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[0, 0], [W, 0], [W, D], [0, D]], [0, 1, 0], c, code);
  }
  cyl(x: number, z: number, r: number, y0: number, y1: number, n: number, c: number[], code: number, len = 0, seed = 0) {
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      this.quad([[p1[0], y0, p1[1]], [p0[0], y0, p0[1]], [p0[0], y1, p0[1]], [p1[0], y1, p1[1]]], [[a1 * r, 0], [a0 * r, 0], [a0 * r, y1 - y0], [a1 * r, y1 - y0]], [Math.cos(am), 0, Math.sin(am)], c, code, len, seed);
    }
  }
}
