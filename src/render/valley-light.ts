// Image formation for broad daylight in a steep valley. The local
// illuminant and contact term have distinct footprints. Never bake
// either one into the underlying reflectance of the material.
import {Fn, If, dot, float, getViewPosition, mix, rtt, screenUV, smoothstep, textureSize, vec2, vec3, vec4} from 'three/tsl';

const luma=vec3(.2126,.7152,.0722);
const lowPass={depthBuffer:false,resolutionScale:.125};
export function valleyPrint(source:any,amount:any){
  // Estimate the slowly varying illumination in log space. A bright
  // aperture beside a dark tree has large variance. Use the pixel's
  // own exposure there to avoid a bright fringe on the silhouette.
  const moments=rtt(Fn(()=>{
    const texel=vec2(1).div(vec2(textureSize(source) as any));
    const sum=vec2(0).toVar();
    for(const x of [-2,2])for(const y of [-2,2]){
      const pixel=source.sample(screenUV.add(texel.mul(vec2(x,y)))).rgb;
      const v=dot(pixel,luma).max(.0003).log2().clamp(-10,4);
      sum.addAssign(vec2(v,v.mul(v)));
    }
    return vec4(sum.mul(.25),0,1);
  })(),null,null,lowPass);
  function filter(image:any,axis:number){
    return rtt(Fn(()=>{
      const step=vec2(1-axis,axis).div(vec2(textureSize(image) as any));
      const pair=(d:number)=>image.sample(screenUV.add(step.mul(d))).rg.add(image.sample(screenUV.sub(step.mul(d))).rg);
      const mu=image.rg.mul(.18).add(pair(1.43).mul(.23)).add(pair(3.34).mul(.13)).add(pair(5.18).mul(.05));
      if(!axis)return vec4(mu,0,1);
      const variance=mu.y.sub(mu.x.mul(mu.x)).max(0);
      const weight=float(1.73).div(variance.add(1.73));
      return vec4(mu.x.mul(weight),weight.oneMinus(),0,1);
    })(),null,null,lowPass);
  }
  const horizontal=filter(moments,0);
  const fit=filter(horizontal,1);
  const colour=source.rgb.max(0);
  const L=dot(colour,luma).max(.0003);
  const stops=L.log2().clamp(-10,4);
  const base=fit.x.add(fit.y.mul(stops));
  const detail=stops.sub(base).clamp(-1.5,1.5);
  const exposure=base.add(2.85).mul(.126).sub(.04).add(detail.mul(.23)).clamp(-.58,.42);
  // Green foliage reflects less red in the shade. Retain cool shadow
  // light, warm highlights and lose chroma as highlights approach white.
  const warm=smoothstep(-4.3,-.55,stops);
  const balance=mix(vec3(.90,1.005,1.10),vec3(1.125,1.014,.87),warm);
  const dye=mix(vec3(L),colour,.78).mul(balance);
  const graded=dye.mul(exposure.exp2());
  return {colour:vec4(mix(colour,graded,amount),1),passes:[moments,horizontal,fit]};
}

// Obscurance from pairs of opposing rays. Use the angle above the
// tangent plane implicit in a pair. Both sides of a flat slope cancel.
// Reject a foreground branch across a depth discontinuity.
export function bankOcclusion(depth:any,inverse:any){
  return rtt(Fn(()=>{
    const step=vec2(1).div(vec2(textureSize(depth) as any));
    const uv=screenUV.div(step).floor().add(.5).mul(step);
    const read=(u:any)=>getViewPosition(u,depth.sample(u).x.max(.0000001),inverse);
    const centre=read(uv).toVar();
    const z=centre.z.negate().max(.1);
    const radius=float(.56).add(z.mul(.043)).min(5);
    const sum=float(0).toVar();
    const ray=(delta:any)=>{
      const v=read(uv.add(delta)).sub(centre).toVar();
      const d=v.length().max(.0001);
      return v.z.div(d).mul(smoothstep(radius,radius.mul(.29),d));
    };
    If(z.lessThan(116),()=>{
      for(const [u,v] of [[2,0],[0,2],[6,5],[-5,6]]){
        const delta=vec2(u,v).mul(step);
        sum.addAssign(ray(delta).add(ray(delta.negate())).sub(.065).clamp(0,1));
      }
    });
    const occ=sum.mul(.211).min(.67).mul(smoothstep(116,42,z));
    return vec4(occ,z.min(250),0,1);
  })(),null,null,{depthBuffer:false,resolutionScale:.375});
}
