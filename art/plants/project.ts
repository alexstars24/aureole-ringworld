// Orthographic canopy prints from the same upright and overhanging limbs
// as the playable meshes. Resolve four subpixels offline, not in the game.
import type {InstancedBufferGeometry} from 'three/webgpu';
import {sprayStart,spraySize} from '../../src/render/herbarium.ts';

export function projectTree(g:InstancedBufferGeometry,atlas:Uint8Array,size:number,
    map:(p:number[])=>number[],cs:number,sn:number,top:boolean){
  const {position:p,normal:n,uvc:tex,vcol:colour}=g.attributes;
  const indices=g.index!.array;
  const width=2*size;
  const pixels=new Uint8ClampedArray(width*width*4);
  const depth=new Float32Array(width*width).fill(-Infinity);
  const points=Array.from({length:p.count},(_,i)=>{
    const [x,y,d]=map([p.getX(i),p.getY(i),p.getZ(i)]);
    return {x:2*x,y:2*y,d,u:tex.getX(i),v:tex.getY(i),layer:tex.getZ(i)-sprayStart-1,
      side:n.getX(i)*cs-n.getZ(i)*sn,up:top?n.getX(i)*sn+n.getZ(i)*cs:n.getY(i),
      tone:colour.getX(i)};
  });
  for(let i=0;i<indices.length;i+=3){
    const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
    const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-6)continue;
    const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(width,Math.ceil(Math.max(a.x,b.x,c.x)));
    const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(width,Math.ceil(Math.max(a.y,b.y,c.y)));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const u=x+.5-a.x,v=y+.5-a.y,t=(u*ey-v*ex)/det,h=(v*dx-u*dy)/det,r=1-t-h;
      if(t<0||h<0||r<0)continue;
      const k=x+width*y,z=a.d*r+b.d*t+c.d*h;
      if(z<=depth[k])continue;
      const side=a.side*r+b.side*t+c.side*h,up=a.up*r+b.up*t+c.up*h;
      let value=a.tone*r+b.tone*t+c.tone*h;
      if(a.layer>=0){
        const s=Math.floor(spraySize*(a.u*r+b.u*t+c.u*h)),q=Math.floor(spraySize*(a.v*r+b.v*t+c.v*h));
        const o=4*(Math.min(s,spraySize-1)+spraySize*(Math.min(q,spraySize-1)+spraySize*a.layer));
        if(atlas[o+3]<76)continue;
        value*=atlas[o+1]/75;
      }else value*=4.5;
      depth[k]=z;
      pixels[k*4]=255*value;
      pixels[k*4+1]=128+101*side;
      pixels[k*4+2]=a.layer<0?4:143+78*up;
      pixels[k*4+3]=255;
    }
  }
  const out=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)for(let c=0;c<4;c++){
    const j=(x+y*width)*8+c;
    out[(x+y*size)*4+c]=(pixels[j]+pixels[j+4]+pixels[j+width*4]+pixels[j+width*4+4])*.25;
  }
  return out;
}
