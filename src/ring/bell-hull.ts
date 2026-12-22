import { offset } from './country.ts';
import { ss } from './noise.ts';

// Project the actual gill and cap triangles once, only when approached.
// The grid is just a lookup: heights come from the triangle, not a cell.
// The small opening where the gills meet the stalk is filled by the stalk.
const N=32;
const bin=(v:number)=>Math.floor((v+.99)*N/1.98);
export class BellHull {
  private cells:number[][]=[];
  private vertices:Float32Array;
  constructor(readonly s:number,readonly z:number,readonly base:number,readonly size:number,
    angle:number,width:number,lean:number,positions:ArrayLike<number>,private indices:ArrayLike<number>,panels:ArrayLike<number>){
    const c=Math.cos(angle),d=Math.sin(angle),v=this.vertices=new Float32Array(positions.length);
    for(let i=0;i<v.length;i+=3){
      const y=positions[i+1],w=1+(width-1)*ss(.487,.637,y);
      const x=positions[i]*w+y*y*lean,k=positions[i+2]*w;
      v[i]=c*x-d*k;v[i+1]=y;v[i+2]=c*k+d*x;
    }
    for(let i=0;i<indices.length;i+=3){
      if(panels[indices[i]*2]===0)continue;
      const a=3*indices[i],b=3*indices[i+1],e=3*indices[i+2];
      const left=bin(Math.min(v[a],v[b],v[e])),right=bin(Math.max(v[a],v[b],v[e]));
      const back=bin(Math.min(v[a+2],v[b+2],v[e+2])),front=bin(Math.max(v[a+2],v[b+2],v[e+2]));
      for(let x=left;x<=right;x++)for(let y=back;y<=front;y++)(this.cells[y*N+x]??=[]).push(i);
    }
  }
  at(s:number,z:number){
    const x=offset(s-this.s)/this.size,y=(z-this.z)/this.size;
    if(Math.abs(x)>.98||Math.abs(y)>.98)return;
    const list=this.cells[bin(y)*N+bin(x)];
    if(!list)return;
    const v=this.vertices,idx=this.indices;
    let low=Infinity,high=-Infinity;
    for(const i of list){
      const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
      const bx=v[b]-v[a],by=v[b+2]-v[a+2],cx=v[c]-v[a],cy=v[c+2]-v[a+2];
      const area=bx*cy-by*cx;
      if(Math.abs(area)<1e-11)continue;
      const u=((x-v[a])*cy-(y-v[a+2])*cx)/area,w=((y-v[a+2])*bx-(x-v[a])*by)/area;
      if(u<-.00001||w<-.00001||u+w>1.00001)continue;
      const h=this.base+this.size*(v[a+1]*(1-u-w)+u*v[b+1]+w*v[c+1]);
      low=Math.min(low,h);high=Math.max(high,h);
    }
    if(high===-Infinity)return;
    return {low:high-low<1e-6?this.base+.61*this.size:low,high};
  }
}
