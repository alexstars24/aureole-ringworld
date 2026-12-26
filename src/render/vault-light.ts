// Transport indirect light in plan through the actual headroom, rather
// than dimming the camera when a player crosses an arbitrary boundary.
// The same sample covers boots, rock, moving water and the undersides.
import * as T from 'three/webgpu';
import { If,abs,dot,float,length,mix,smoothstep,texture,vec2,vec3 } from 'three/tsl';
import { R } from '../ring/const.ts';
import { vault, vaultWater } from '../ring/formations.ts';
import type { Masonry } from '../ring/masonry.ts';
import { ss } from '../ring/noise.ts';

export function vaultLight(body:Masonry,ground:(s:number,z:number)=>number){
  const cap=body.strata.find(q=>q.origin===vault)!;
  const width=(cap.cols-1)*cap.step,height=(cap.rows-1)*cap.step;
  const pixels=new Uint8Array(width*height*4),loss=new Float32Array(width*height),distance=loss.slice();
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=j*width+i,s=i+.5-width/2+vault.s,z=j+.5-height/2+vault.z;
    const q=cap.at(s,z)!,floor=ground(s,z),gap=q.low-Math.max(vaultWater,floor);
    pixels[k*4]=Math.min(255,Math.round(q.high*4));
    // Only open air is a source. An edge buried in a hillside cannot
    // send light through a bank or along a flooded return.
    distance[k]=q.edge<0&&gap>.12?0:160;
    // A bilinear tap straddling an exposed wall must not borrow the
    // core's darkness. Transport still starts at the true open boundary.
    pixels[k*4+1]=Math.round(255*ss(.94,4.15,q.edge));
    loss[k]=gap<=0?160:.65+ss(8,1.9,gap)*.97+ss(.87,0,gap)*24;
    pixels[k*4+3]=Math.round(255*ss(3.2,-3,floor-vaultWater));
  }
  // A low turn costs more than a high air shaft. Do not transmit a sky
  // opening through the solid rib separating two adjoining passages.
  for(let pass=0;pass<6;pass++){
    const a=pass%2?1:-1,b=pass%2?width:-width;
    for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
      const k=pass%2?(height-j-1)*width+(width-1-i):j*width+i;
      const d=loss[k];
      distance[k]=Math.min(distance[k],distance[k+a]+d,distance[k+b]+d,
        distance[k+a+b]+1.414*d,distance[k-a+b]+1.414*d);
    }
  }
  for(let i=0;i<distance.length;i++)pixels[4*i+1]=Math.round(pixels[4*i+1]*(1-Math.exp(-distance[i]*.116)));
  for(const c of body.chimes){
    const u=c.s-vault.s+width/2,v=c.z-vault.z+height/2;
    for(let y=Math.floor(v)-8;y<v+8;y++)for(let x=Math.floor(u)-8;x<u+8;x++){
      const k=(x+y*width)*4+2;
      const d=(x+.5-u)**2+(y+.5-v)**2;
      pixels[k]=Math.max(pixels[k],Math.round(255*ss(52,0,d)/(1+d*.208)));
    }
  }
  const field=new T.DataTexture(pixels,width,height);
  field.magFilter=field.minFilter=T.LinearFilter;
  field.needsUpdate=true;
  const angle=vault.s/R,t=vec2(Math.cos(angle),Math.sin(angle));
  return (light:any,p:any,eye:any,depth:any,blow:any,time:any)=>{
    // In the opposite half of the ring a tangent projection alone would
    // give the same abscissa. Check the sign of the radial axis as well.
    const dz=p.z.sub(vault.z),tangent=dot(p.xy,t);
    If(abs(eye.z.sub(vault.z)).lessThan(1420).and(depth.lessThan(1480))
      .and(abs(dz).lessThan(height*.5)).and(abs(tangent).lessThan(width*.5))
      .and(p.y.lessThan(-1000)),()=>{
      const radius=length(p.xy),h=float(R).sub(radius),arc=tangent.mul(R).div(radius.max(1));
      const sample=texture(field,vec2(arc.div(width),dz.div(height)).add(.5)).level(float(0));
      const rim=sample.x.mul(63.75).sub(h);
      const shade=sample.y.mul(smoothstep(.17,4.8,rim));
      const near=smoothstep(.35,10,depth).oneMinus();
      const glint=sample.z.mul(smoothstep(1.88,6,abs(h.sub(vaultWater+4))).oneMinus());
      const d=length(p.sub(blow.xyz)),age=time.sub(blow.w).sub(d.mul(.023));
      const pulse=smoothstep(-.091,.116,age).mul(smoothstep(.11,1.56,age).oneMinus())
        .mul(smoothstep(3,41,d).oneMinus());
      const spill=glint.mul(pulse.mul(1.81).add(.36));
      const sky=mix(vec3(.071,.084,.112),vec3(.038,.093,.101),sample.w).add(near.mul(.19));
      const pool=vec3(.399,.826,.731).mul(spill);
      const fill=sky.add(pool);
      light.assign(light.mul(mix(vec3(1),fill,shade)).add(pool.mul(.021).mul(shade)));
    });
  };
}
