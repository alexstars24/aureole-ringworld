import { Fn, abs, dot, float, rtt, screenSize, screenUV, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';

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

// Resolve thin detail in display space. A binary choice of edge axis and
// the endpoint search both flipped on tiny changes to the input light.
// Use continuous weights, symmetric about the actual pixel. A smooth
// ramp cancels; stronger curvature across a single pixel is unresolved.
export function resolveEdges(colour:any){
  const image=rtt(colour,null,null,{depthBuffer:false,type:T.UnsignedByteType});
  return Fn(()=>{
    const tap=(x:number,y:number)=>image.sample(screenUV.add(vec2(x,y).div(screenSize))).rgb;
    const c=image.rgb, l=tap(-1,0),r=tap(1,0),u=tap(0,-1),d=tap(0,1);
    const luma=vec3(.299,.587,.114);
    const dx=l.add(r).mul(.5).sub(c),dy=u.add(d).mul(.5).sub(c);
    const x=abs(dot(dx,luma)),y=abs(dot(dy,luma));
    // Resolved silhouettes tend to change along one axis. A pixel
    // alternating with its neighbours in both directions (speckled
    // leaves and highlights) needs more support, even at low contrast.
    // The symmetric term is bounded and continuous at an axis change.
    const across=x.mul(y).mul(4).div(x.add(y).add(.012).pow(2));
    const weight=(bend:any,endpoints:any)=>{
      const contrast=bend.add(abs(dot(endpoints,luma)).mul(.5));
      // Preserve resolved low-contrast grain. MSAA already integrates
      // covered edges; reserve the stronger filter for isolated sparkle.
      return contrast.mul(across.mul(.255).add(.119)).div(contrast.add(.076));
    };
    const filtered=c.add(dx.mul(weight(x,l.sub(r)))).add(dy.mul(weight(y,u.sub(d))));
    return vec4(filtered,1);
  })();
}
