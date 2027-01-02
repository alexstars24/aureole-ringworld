import {DX,NX,NZ,R} from '../../src/ring/const.ts';

// A compact diffuse sky integral at 16 m spacing. Sample eight vertical
// sections in local tangent space. A ridge contributes its angular extent,
// not its distance or the mean altitude of the surrounding rectangle.
// Store blocked solid angle, its two horizontal moments and the loss for
// an upward-facing diffuse surface. Linear filtering preserves all four.
export function horizonMap(height:Float32Array,nx=NX,nz=NZ){
  if(nx%4||nz%4||height.length!==nx*nz)throw new Error('Invalid horizon grid');
  const out=new Uint8Array(nx*nz/4);
  const rays=Array.from({length:8},(_,i)=>{
    const a=i*Math.PI/4,u=Math.cos(a),v=Math.sin(a);
    const steps=[1,2,3,5,8,12,18,26,38,56,82,120,174].map(d=>{
      const x=Math.round(u*d),y=Math.round(v*d);
      return {x,y,run:Math.hypot(x,y)*DX,curve:(x*DX)**2/(2*R)};
    });
    return {u,v,steps};
  });
  let o=0;
  for(let z=2;z<nz;z+=4)for(let s=2;s<nx;s+=4){
    let mass=0,along=0,across=0,loss=0;
    const k=z*nx+s;
    const h=(height[k]+height[k-1]+height[k-nx]+height[k-nx-1])*.25;
    for(const {u,v,steps} of rays){
      let slope=0;
      for(const {x,y,run,curve} of steps){
        if(z+y<0||z+y>=nz)break;
        const i=(z+y)*nx+((s+x)%nx+nx)%nx,j=i+(i%nx?-1:nx-1);
        const top=z+y===0?(height[i]+height[j])*.5:
          (height[i]+height[j]+height[i-nx]+height[j-nx])*.25;
        slope=Math.max(slope,(top+curve-h-.48)/run);
      }
      const blocked=slope/Math.sqrt(1+slope*slope);
      mass+=blocked;along+=u*blocked;across+=v*blocked;loss+=blocked*blocked;
    }
    out[o++]=Math.round(mass*255/8);
    out[o++]=Math.round(128+along*48);
    out[o++]=Math.round(128+across*48);
    out[o++]=Math.round(loss*255/8);
  }
  return out;
}
