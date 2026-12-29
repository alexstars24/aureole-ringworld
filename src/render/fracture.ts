// A fragment comes from two sets of joints and one bedding plane. Sample
// the same cut on nested cube faces. The coarse triangle, including its
// normal and staining, is the last pose of each finer patch as it recedes.
import * as T from 'three/webgpu';
import { mulberry, ss } from '../ring/noise.ts';

export const rockBands=[40,10] as const; // eye distance in fragment radii

function fracture(seed:number){
  const next=mulberry(seed),turn=next()*Math.PI,tilt=.67*(next()-.5);
  const shift=next()*.71,split=next()*.6-.3;
  const beds=.21+next()*.26;
  const squash=.52+.38*next(),roundness=.053+next()*.059;
  const bite=next()*.41+.04,lip=next()*.46-.24;
  const planes:number[][]=[];
  // Broad paired breaks carry the silhouette. The smaller bevels on the
  // corners keep a cracked block from looking like a clipped sphere.
  for(let j=0;j<12;j++){
    const a=j*Math.PI*.5+turn+(j>=4?.74:0)+.41*(next()-.5);
    const y=(j<4?.33:1)*(next()-.5)+(j<4?0:j<8?.69:-.69);
    const k=1/Math.hypot(1,y);
    planes.push([k*Math.cos(a),y*k,k*Math.sin(a),.58+next()*.402]);
  }
  planes.push([tilt,1,.16,.448+next()*.28],[-.14,-1,tilt,.42+next()*.25],
    [.92,.61,.41,bite+.34],[-.79,-.26,.56,.69]);
  return (x:number,y:number,z:number)=>{
    const r=1/Math.hypot(x,y,z);
    x*=r;y*=r;z*=r;
    let limit=1.18;
    for(const [a,b,c,d] of planes){
      const q=x*a+y*b+z*c;
      if(q<=0)continue;
      const cut=d/q;
      const e=Math.max(0,roundness-Math.abs(cut-limit));
      limit=Math.min(cut,limit)-e*e/(4*roundness);
    }
    const u=limit*(x*Math.cos(turn)+z*Math.sin(turn)),v=limit*y,w=limit*(z*Math.cos(turn)-x*Math.sin(turn));
    const fault=u+.57*v+.18*w-split;
    const chip=.031*Math.sin(8*w+shift)*Math.cos(12*v-4.3*u)+.015*Math.sin(19*u-9*v)*Math.sin(17*w+shift);
    const cleft=ss(.038,-.014,v+.49*w+lip+chip*.5)*ss(.12,.64,u);
    const line=fault+chip*.61;
    const crack=ss(.093,.006,Math.abs(line))*ss(-.38,.37,v+.64*w);
    const bed=(v+tilt*w+.071*u+.37*chip+shift)/beds;
    const seam=ss(.21,.016,Math.abs(bed-Math.round(bed)));
    const joint=ss(.13,.017,Math.abs(w+.21*v-.17*u+.135+chip))*ss(-.54,.69,u);
    const edge=ss(.28,.81,Math.hypot(x,z));
    const stain=.047*Math.sin(14*v+5*u)+.13*ss(.33,.54,bed-Math.floor(bed));
    const wear=.049*Math.sin(3*u+shift)*Math.cos(5*w-3*v)+chip+.023*Math.sin(8*u+v+w)-bite*.71*cleft;
    // Soften exposed shoulders without rounding the whole joint into a ball.
    // These broad weathered hollows survive sampling on the middle grid.
    const scoop=.055*Math.sin(3.9*w+1.4*u+shift)*Math.cos(4.7*v-1.9*u);
    // A joint continues through a rounded shoulder, not all the way
    // across an untouched plane. Undercut the softer bed and retain a
    // broken rim on the hard one. Evaluate on the ray at every cut.
    const brow=ss(.05,.74,v+.31*w-.16*u);
    const pocket=Math.sin(6.3*u+3.1*w+turn)*Math.sin(5.7*v-2.6*w+shift);
    const shelf=ss(.13,.73,pocket)*(.035+.068*brow);
    const rim=ss(.39,.86,Math.abs(u+.45*w))*ss(.72,.11,Math.abs(v));
    // Keep the bearing surface where a boot lands, weather the flanks.
    const flank=ss(.36,.74,Math.hypot(x,z));
    const erosion=flank*(.043*pocket-shelf-.046*rim+.029*Math.sin(7*w-3*u+tilt)*brow);
    const scale=limit*(1+wear+scoop+erosion-.195*crack-.121*joint-.078*seam*edge);
    const shade=(.95+stain+.52*wear-.57*crack-.38*joint-.34*seam*edge)*(.72+.28*ss(-.34,.13,v));
    return [scale*x,scale*y,scale*z*squash,shade];
  };
}

function cutGrid(cut:ReturnType<typeof fracture>,n:number,band:number,parent?:T.InstancedBufferGeometry){
  const mesh=new T.InstancedBufferGeometry();
  const positions:number[]=[],index:number[]=[],shade:number[]=[],previous:number[]=[],smooth:number[]=[];
  const byRay=new Map<number,number>();
  const vertex=(a:number,b:number,c:number)=>{
    const key=(a+32)*4096+(b+32)*64+c+32,old=byRay.get(key);
    if(old!==undefined)return old;
    const i=positions.length/3,[x,y,z,s]=cut(a,b,c);
    positions.push(x,y,z);shade.push(s);byRay.set(key,i);
    return i;
  };
  for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
    const grid:number[]=[];
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const v=[0,0,0];
      v[axis]=side*n;v[(axis+1)%3]=side*(i*2-n);v[(axis+2)%3]=j*2-n;
      const id=vertex(v[0],v[1],v[2]);grid.push(id);
      if(parent&&previous[4*id]===undefined){
        const width=n/3,x=Math.min(width-1,Math.floor(i/3)),z=Math.min(width-1,Math.floor(j/3));
        const u=i/3-x,t=j/3-z,other=u+t>1;
        const offset=((axis*2+Number(side>0))*width*width+z*width+x)*6+(other?3:0);
        const ids=parent.index!.array,weights=other?[1-t,u+t-1,1-u]:[1-u-t,u,t];
        const combine=(field:string,k:number)=>weights.reduce((sum,f,p)=>{
          const attr=parent.getAttribute(field);
          return sum+f*attr.array[ids[offset+p]*attr.itemSize+k];
        },0);
        for(let k=0;k<3;k++){
          previous[4*id+k]=combine('position',k);
          smooth[4*id+k]=combine('normal',k);
        }
        previous[4*id+3]=combine('parentN',3);
        smooth[4*id+3]=shade[id];
      }
      if(i*j===0)continue;
      const a=grid[j*(n+1)+i-n-2],b=grid[j*(n+1)+i-n-1],c=grid[j*(n+1)+i-1];
      index.push(a,b,c,b,id,c);
    }
  }
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  mesh.setIndex(index);
  mesh.computeVertexNormals();
  if(!parent){
    const nrm=mesh.getAttribute('normal');
    for(let i=0;i<shade.length;i++){
      previous.push(positions[3*i],positions[3*i+1],positions[3*i+2],shade[i]);
      smooth.push(nrm.getX(i),nrm.getY(i),nrm.getZ(i),shade[i]);
    }
  }
  mesh.setAttribute('parentP',new T.Float32BufferAttribute(previous,4));
  mesh.setAttribute('parentN',new T.Float32BufferAttribute(smooth,4));
  mesh.setAttribute('cutRange',new T.Float32BufferAttribute(new Float32Array(shade.length).fill(band),1));
  return mesh;
}

export function rockCuts(seed:number){
  const shape=fracture(seed),far=cutGrid(shape,3,0);
  const middle=cutGrid(shape,9,rockBands[0],far);
  return [far,middle,cutGrid(shape,27,rockBands[1],middle)];
}
