import { Fn, dot, float, rtt, screenSize, screenUV, smoothstep, vec2, vec3, vec4 } from 'three/tsl';

// A bright core and a soft skirt. Extract before reducing the image:
// averaging a tiny sunlit edge with its dark neighbours before applying
// the threshold makes it switch on and off during a slow turn.
export function sunGlow(image:ReturnType<typeof rtt>){
  const quarter=rtt(Fn(()=>{
    const sum=vec3(0).toVar();
    for(const x of [-1,1])for(const y of [-1,1]){
      const c=image.sample(screenUV.add(vec2(x,y).mul(.25).div(screenSize))).rgb;
      const luma=dot(c,vec3(.2126,.7152,.0722));
      sum.addAssign(c.mul(smoothstep(1.95,3.35,luma)).mul(float(14).div(luma.max(14))));
    }
    return vec4(sum.mul(.25),1);
  })(),null,null,{depthBuffer:false,resolutionScale:.25});
  // Each bilinear tap filters four neighbours. Integrate a wider lobe
  // on an eighth-size target rather than building five blur pyramids.
  return rtt(Fn(()=>{
    const sum=quarter.sample(screenUV).rgb.mul(4).toVar();
    for(const x of [-1,1])for(const y of [-1,1]){
      const d=vec2(x,y).div(screenSize);
      sum.addAssign(quarter.sample(screenUV.add(d.mul(.57))).rgb.mul(2));
      sum.addAssign(quarter.sample(screenUV.add(d.mul(vec2(1.85,1.12)))).rgb);
      sum.addAssign(quarter.sample(screenUV.add(d.mul(vec2(1.12,1.85)))).rgb);
    }
    return vec4(sum.mul(.105/20),0);
  })(),null,null,{depthBuffer:false,resolutionScale:.125});
}
