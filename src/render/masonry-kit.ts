// Shared geometry in the tangent frame of a house, bent onto the ring on emission.
import type { Sheet } from './cloth.ts';
import { hash } from '../ring/noise.ts';
import { R } from '../ring/const.ts';
import { localToStrip, type House } from '../ring/villages.ts';

// vertex kinds (col.w = kind + 8 * pattern)
export const COPPER_PAN=.872;
export const WALL = 0, FRONT = 1, ROOF = 2, WOOD = 3, GLOW = 4, STONE = 5;
export const GLASS = GLOW+8, ROSE = GLOW+32, LANTERN = GLOW+40, CALCITE = STONE+32, KARST = STONE+40, EARTH = STONE+48, TREAD = STONE+56;
// Flexible stems are neither mortar nor solid roof boards.
export const SHOOT=ROOF+48;
export const JOINERY = 6, CLOTH = 7, EMBER=GLOW+16, WICK=GLOW+24;
export const DECK=WOOD+16, ENDGRAIN=WOOD+8, METAL=STONE+16, GLAZE=STONE+24, LINEN=CLOTH+24, PAPER=CLOTH+32;

// Append directly into fixed-size typed pages. At city scale, growing five
// arrays of JS doubles and then copying all five into GPU attributes made
// architectural detail particularly expensive during startup.
const PAGE = 16384;
// Normalised four-lane vertex formats. Keep positions, texture metres and
// room IDs at full precision. Pigment has headroom above white; its spare
// lane holds the exact material number. 48 rather than 60 bytes per vertex.
const pigment=(v:number)=>Math.round(Math.min(2,Math.max(0,v))*32767.5);
const signed=(v:number)=>Math.round(Math.min(1,Math.max(-1,v))*32767);
function page(n:number){
  return {pos:new Float32Array(3*n),nrm:new Int16Array(4*n),col:new Uint16Array(4*n),
    meta:new Float32Array(2*n),meta2:new Float32Array(2*n),indoor:new Int8Array(4*n)};
}
export function nearKey(s:number,z:number){return -1000000-Math.floor(s/40)*64-Math.floor((z+1200)/40);}
export class Builder {
  constructor(private readonly bodies?:import('../ring/masonry.ts').Masonry){}
  // Rotated street fittings share the exact local frame of the visible box.
  bearing(x:number,z:number,w:number,d:number,low:number,high:number){
    const [s,t]=localToStrip(this.s0,this.z0,this.f,x,z);
    this.bodies?.beam(s,t,w,d,low,high,this.f-Math.PI/2);
  }
  solidBox(x0:number,x1:number,low:number,high:number,z0:number,z1:number,c:number[],code:number,soffit=true){
    this.box(x0,x1,low,high,z0,z1,c,code,soffit);
    this.bearing((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,low,high);
  }
  arch(x:number,z:number,width:number,depth:number,mid:number,rise:number,top:number,skirt=0){
    const [s,d]=localToStrip(this.s0,this.z0,this.f,x,z);
    if(this.f===0||this.f===Math.PI/2)
      this.bodies?.arch(s,d,!this.f,width,depth,mid,rise,top,skirt);
    else this.bodies?.archBeam(s,d,this.f,width,depth,mid,rise,top,skirt);
  }
  spindle(x:number,z:number,base:number,top:number,r:number){
    const [s,d]=localToStrip(this.s0,this.z0,this.f,x,z);
    this.bodies?.add(s,d,2*r,2*r,base,top,true);
  }
  cloth:Sheet[]=[];
  // Light maps on raised decks need their own floor, not the valley
  // underneath. Fixtures register the actual wick, in the builder frame.
  lights:{s:number;z:number;y:number;I:number}[]=[];
  lamp(x:number,y:number,d:number,I:number){
    const [s,z]=localToStrip(this.s0,this.z0,this.f,x,d);
    this.lights.push({s,z,y,I});
  }
  // Emit the final spatial batches directly. Returning to an earlier
  // room appends to its existing list, including animated fittings.
  readonly batches=new Map<number,number[]>();
  idx:number[]=[];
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
  room?:House;
  bays=new Map<House,number[]>();
  plans=new Map<House,number>();

  private sf=0; private cf=1;
  private finishSeed=0;
  private s0 = 0; private z0 = 0; private f = 0;
  at(s: number, z: number, f: number, roomKey?:number) {
    const key=roomKey??Math.floor((s+60)/120)*32+Math.floor((z+1250)/100);
    let indices=this.batches.get(key);
    if(!indices)this.batches.set(key,indices=[]);
    this.idx=indices;
    this.s0 = s; this.z0 = z; this.f = f;this.sf=Math.sin(f);this.cf=Math.cos(f);
    this.finishSeed=hash(Math.round(s*20),Math.round(z*20),714)/4294967296;
  }
  /** one vertex in the current local frame: X right, Y absolute height, Z forward */
  v(X: number, Y: number, Z: number, n: number[], c: number[], u: number, vv: number, code: number, len = 0, seed = 0) {
    const {sf,cf}=this;
    const s=this.s0+X*sf+Z*cf,z=this.z0-X*cf+Z*sf;
    const th = s / R, r = R - Y, ct = Math.cos(th), st = Math.sin(th);
    const index=this.count++,j=index%PAGE;
    if(!j)this.pages.push(page(PAGE));
    const {pos,nrm,col,meta,meta2,indoor}=this.pages[this.pages.length-1];
    const q=this.room;
    // A lamp in a closed room must not shine through the outer skin.
    // Keep the flag constant over a face (including a triangle split).
    const outside=q&&(Math.abs(n[0])===1&&n[0]*X>q.w*.5-.024||
      Math.abs(n[2])===1&&n[2]*Z>(q.round?q.room!.fit!.front:q.d*.5)-.024);
    if(q&&!outside){
      const plan=q.room!;
      // Four small plans share a floor-shade layer. Negative seeds are
      // reserved for this lookup; no outside wall uses a negative seed.
      if(!this.plans.has(q))this.plans.set(q,this.plans.size);
      seed=-1-this.plans.get(q)!;
      indoor[j*4]=Math.round(127*X*10/(6*q.w));
      indoor[j*4+1]=Math.round(127*Math.max(-1,(Y-q.floor)/4));
      indoor[j*4+2]=Math.round(127*Z*8/(6*q.d));
      indoor[j*4+3]=Math.round(127*(plan.fit?(plan.fit.stove?-.5:-.25):plan.domestic?plan.plan!/8:-1));
    }else if(!len&&!seed)seed=this.finishSeed;
    const i=j*3;
    pos[i]=r*st;pos[i+1]=-r*ct;pos[i+2]=z;
    const ns = n[0] * sf + n[2] * cf, nz = -n[0] * cf + n[2] * sf, nh = n[1];
    const k=j*4;
    nrm[k]=signed(ct*ns-st*nh);nrm[k+1]=signed(st*ns+ct*nh);nrm[k+2]=signed(nz);
    col[k]=pigment(c[0]);col[k+1]=pigment(c[1]);col[k+2]=pigment(c[2]);col[k+3]=code;
    meta[j*2]=u;meta[j*2+1]=vv;
    meta2[j*2]=len;meta2[j*2+1]=seed;
    return index;
  }
  /** quad a-b-c-d (local points), flat normal, uv per corner */
  quad(p: number[][], uv: number[][], n: number[], c: number[], code: number, len = 0, seed = 0) {
    const i=this.count;
    for(let k=0;k<4;k++){
      const q=p[k];
      this.v(q[0],q[1],q[2],n,c,uv[k][0],uv[k][1],code,len,seed);
    }
    this.idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  tri(p: number[][], uv: number[][], n: number[], c: number[], code: number, len = 0, seed = 0) {
    const i=this.count;
    for(let k=0;k<3;k++){
      const q=p[k];
      this.v(q[0],q[1],q[2],n,c,uv[k][0],uv[k][1],code,len,seed);
    }
    this.idx.push(i,i+1,i+2);
  }
  // Timber uses meta2.x for a single cut of the board. Opposite faces
  // share the cut, including in rooms where meta2.y belongs to lighting.
  saw(x:number,y:number,z:number){
    return hash(Math.round((this.s0+x)*100),Math.round((this.z0+z)*100),Math.round(y*100))/4294967296;
  }
  // A sloping member cut plumb at both ends. The broad face and its
  // underside stay visible when walking beneath a verge or a truss.
  solidRake(x:number,y:number,X:number,Y:number,z:number,Z:number,h:number,c:number[],code=JOINERY){
    this.rake(x,y,X,Y,z,Z,h,c,code);
    const [s,d]=localToStrip(this.s0,this.z0,this.f,x,(z+Z)/2);
    this.bodies?.rail(s,d,y-h,(X-x)*this.sf,-(X-x)*this.cf,Y-y,Z-z,h);
  }
  rake(x:number,y:number,X:number,Y:number,z:number,Z:number,h:number,c:number[],code=JOINERY){
    const d=Math.hypot(X-x,Y-y),dy=(Y-y)*Math.sign(X-x)/d,dx=Math.abs(X-x)/d;
    const wood=code===WOOD||code===JOINERY;
    const id=wood?this.saw(x,y,z):0;
    const face=(points:number[][],n:number[],w:number)=>{
      const uv=wood?[[0,0],[0,d],[w,d],[w,0]]:[[0,0],[d,0],[d,w],[0,w]];
      this.quad(points,uv,n,c,wood?WOOD:code,id);
    };
    for(const t of [z,Z])face([[x,y-h,t],[X,Y-h,t],[X,Y,t],[x,y,t]],[0,0,t===z?-1:1],h);
    for(const j of [0,1])face([[x,y-j*h,z],[X,Y-j*h,z],[X,Y-j*h,Z],[x,y-j*h,Z]],j?[dy,-dx,0]:[-dy,dx,0],Z-z);
    for(const [u,v] of [[x,y],[X,Y]])this.quad([[u,v-h,z],[u,v-h,Z],[u,v,Z],[u,v,z]],
      [[0,0],[Z-z,0],[Z-z,h],[0,h]],[(u===x?-1:1)*Math.sign(X-x),0,0],c,wood?ENDGRAIN:code,id);
  }
  /** Close the soffit of overhanging members. Omit hidden foundation bottoms. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number[], code: number, soffit=false) {
    const W=x1-x0,D=z1-z0,H=y1-y0;
    const wood=code===WOOD||code===JOINERY;
    // Preserve negative room seeds. A structural block uses one cut
    // across all faces and floor subdivisions, not one per building.
    const mark=wood||code===WALL+8||code===STONE||code===STONE+8||code===METAL?this.saw(x0,y0,z0):0;
    // A single cut has mineral grain, not another wall of small bricks.
    // Negative face length is available only on solid masonry (no windows).
    const cut=(code===WALL+8||code===STONE||code===STONE+8)&&
      Math.min(W,D,H)<=.48&&Math.max(W,D,H)<=4;
    const floor=this.room&&y1===this.room.floor&&Math.max(W,D)>8;
    // Use one direction throughout the cut, not the longest dimension
    // on each separate face. A floor keeps its pitch across subdivisions.
    const axis=floor?2:H>=W&&H>=D?1:W>=D?0:2;
    const face=(p:number[][],uv:number[][],n:number[])=>{
      if(!wood){this.quad(p,uv,n,c,code,cut?-1-mark:0,mark);return;}
      const cross=axis===0?(n[1]!==0?2:1):axis===1?(n[0]!==0?2:0):n[1]!==0?0:1;
      const width=cross===0?W:cross===1?H:D;
      const end=n[axis]!==0;
      const mat=end?ENDGRAIN:width>.34&&code===JOINERY?JOINERY:WOOD;
      if(!end)for(let i=0;i<4;i++){
        const xyz=p[i];
        uv[i][0]=xyz[cross]-(cross===0?x0:cross===1?y0:z0);
        uv[i][1]=xyz[axis]-(axis===0?x0:axis===1?y0:z0);
      }
      this.quad(p,uv,n,c,mat,mark);
    };
    // Every edge uses the same subdivision. Otherwise a 45 m ceiling
    // bows through its joists and leaves a crack along the straight sides.
    const alongX=Math.abs(this.sf)*W,alongZ=Math.abs(this.cf)*D;
    const split=floor||alongX+alongZ>8;
    const nx=split?Math.max(1,Math.ceil((floor?W:alongX)/5)):1;
    const nz=split?Math.max(1,Math.ceil((floor?D:alongZ)/5)):1;
    const side=(l:number,r:number)=>[[l,0],[r,0],[r,H],[l,H]];
    for(let j=0;j<nz;j++){
      const t=j*D/nz,b=(j+1)*D/nz;
      face([[x1,y0,z1-t],[x1,y0,z1-b],[x1,y1,z1-b],[x1,y1,z1-t]],side(t,b),[1,0,0]);
      face([[x0,y0,z0+t],[x0,y0,z0+b],[x0,y1,z0+b],[x0,y1,z0+t]],side(t,b),[-1,0,0]);
    }
    for(let i=0;i<nx;i++){
      const l=i*W/nx,r=(i+1)*W/nx;
      face([[x0+l,y0,z1],[x0+r,y0,z1],[x0+r,y1,z1],[x0+l,y1,z1]],side(l,r),[0,0,1]);
      face([[x1-l,y0,z0],[x1-r,y0,z0],[x1-r,y1,z0],[x1-l,y1,z0]],side(l,r),[0,0,-1]);
      for(let j=0;j<nz;j++){
        const t=j*D/nz,b=(j+1)*D/nz;
        if(soffit)face([[x0+l,y0,z0+t],[x0+r,y0,z0+t],[x0+r,y0,z0+b],[x0+l,y0,z0+b]],
          [[l,t],[r,t],[r,b],[l,b]],[0,-1,0]);
        face([[x0+l,y1,z1-t],[x0+r,y1,z1-t],[x0+r,y1,z1-b],[x0+l,y1,z1-b]],
          [[l,t],[r,t],[r,b],[l,b]],[0,1,0]);
      }
    }
  }
  // A structural shaft has a continuous normal around its skin, but
  // separate planar end faces. Keep cyl for open bores and thin shells.
  shaft(x:number,z:number,r:number,y0:number,y1:number,n:number,c:number[],code:number){
    // Turn structural stock according to diameter. Roll a narrow
    // shoulder into the cap instead of ending the shaft at a knife edge.
    // Keep small fittings cheap and the load-bearing radius unchanged.
    const dressed=r>=.35&&y1-y0>=1.2;
    if(dressed)n=Math.max(n,Math.min(32,Math.ceil(Math.sqrt(r)*8)*2));
    const turn=Math.PI*2/n;
    const lip=dressed?Math.min(.037,r*.056,(y1-y0)*.09):0;
    const profile=lip?[
      [y0,r-lip,-.82],[y0+lip,r,0],[y1-lip,r,0],[y1,r-lip,.82]
    ]:[[y0,r,0],[y1,r,0]];
    for(const [h,radius,tilt] of profile){
      const radial=Math.sqrt(1-tilt*tilt),start=this.count;
      for(let i=0;i<=n;i++){
        const a=i*turn,u=Math.cos(a),v=Math.sin(a);
        const j=this.v(x+radius*u,h,z+radius*v,[u*radial,tilt,v*radial],c,r*a,h-y0,code,-1);
        if(h!==y0&&j>start){
          const k=j-n-1;
          this.idx.push(k-1,j-1,k,k,j-1,j);
        }
      }
    }
    for(const side of [-1,1]){
      const cap=this.count;
      for(let i=0;i<n;i++){
        const a=-side*i*turn,u=(r-lip)*Math.cos(a),v=(r-lip)*Math.sin(a);
        this.v(x+u,side>0?y1:y0,z+v,[0,side,0],c,u,v,code);
        if(i>1)this.idx.push(cap,cap+i-1,cap+i);
      }
    }
  }
  cyl(x: number, z: number, r: number, y0: number, y1: number, n: number, c: number[], code: number, len = 0, seed = 0) {
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      this.quad([[p1[0], y0, p1[1]], [p0[0], y0, p0[1]], [p0[0], y1, p0[1]], [p1[0], y1, p1[1]]], [[a1 * r, 0], [a0 * r, 0], [a0 * r, y1 - y0], [a1 * r, y1 - y0]], [Math.cos(am), 0, Math.sin(am)], c, code, len, seed);
    }
  }
}
