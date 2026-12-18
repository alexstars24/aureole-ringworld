import * as T from 'three/webgpu';
import {R,CIRC,HW} from '../ring/const.ts';
import {blown} from './wind.ts';
import {Fn,If,Loop,mx_atan2,screenUV,min,abs,cos,dFdx,dFdy,dot,float,length,max,mix,normalize,output,positionWorld,pow,sin,smoothstep,vec2,vec3,vec4} from 'three/tsl';
import {swells,ripples} from '../ring/water.ts';

function phase(p:any,t:any,w:typeof swells[number]){
  return dot(p,vec2(w.s,w.z)).sub(t.mul(w.rate)).add(w.phase);
}

export function lift(p:any,t:any,wind:any){
  let h:any=float(0);
  for(const w of swells)h=h.add(sin(phase(p,t,w)).mul(w.amplitude));
  return h.mul(wind.mul(.46).add(.54));
}

// Match the gradient to the displaced surface. Short waves contribute to
// the normal until unresolved; transfer their variance to the specular lobe.
export function waveField(p:any,t:any,wind:any,fetch:any){
  const dx:any=dFdx(p),dy:any=dFdy(p);
  const band=(waves:typeof swells)=>{
    let slope:any=vec2(0);
    for(const w of waves){
      const axis=vec2(w.s,w.z);
      const footprint=max(abs(dot(dx,axis)),abs(dot(dy,axis)));
      const resolve=smoothstep(2.85,.62,footprint);
      slope=slope.add(axis.mul(cos(phase(p,t,w)).mul(resolve).mul(-w.amplitude)));
    }
    return slope;
  };
  const long=band(swells).mul(wind.mul(.46).add(.54)).mul(fetch);
  const short=band(ripples).mul(wind.mul(.69).add(.405));
  return {slope:long.add(short),blur:smoothstep(.04,.82,max(length(dx),length(dy)))};
}

// Roll off sub-pixel solar reflections before the bloom pass. Preserve
// hue and leave shadow, transmitted light and ordinary sky untouched.
export function waterHighlights(){
  const y=dot(output.rgb,vec3(.2126,.7152,.0722)),excess=y.sub(.15).max(0);
  // Compress the entire solar lobe, including its core. A rational
  // shoulder on sqrt radiance retains separation between bright facets.
  const shoulder=excess.mul(3).add(1).sqrt().sub(1);
  const mapped=y.sub(excess).add(shoulder.div(shoulder.mul(3.85).add(1.5)));
  return vec4(output.rgb.mul(mapped.div(y.max(.00001))),output.a);
}

// Direct sunlight is already evaluated by the shadowed material. A second
// sun in emissive light would show through roofs and pool cliffs.
export function waterSky(ray:any,up:any,sun:any,energy:any,day:any){
  const lit=day.mul(smoothstep(-.075,.16,dot(sun,up)));
  const horizon=pow(float(1).sub(abs(dot(ray,up)).min(1)),4);
  const low=smoothstep(.5,.04,dot(sun,up));
  const forward=dot(ray,sun).max(0).pow(5);
  const air=mix(vec3(.254,.365,.447),vec3(.82,.411,.156),low.mul(forward));
  // A narrow, luminous horizon changes rapidly when a crest tips.
  const sky=mix(vec3(.039,.098,.187),air,horizon)
    .add(vec3(.19,.218,.235).mul(horizon.mul(horizon)));
  const twilight=vec3(.009,.021,.047).add(vec3(.091,.122,.174).mul(horizon));
  // At night a rising ray can still see daylight on the opposite
  // strip. Intersect the ring cylinder and soften the finite rim by
  // the width of a ripple's reflection cone. Do not light the gaps.
  const p=positionWorld;
  const distance=dot(p.xy,ray.xy).mul(-2).div(dot(ray.xy,ray.xy).max(.001));
  const hit=p.add(ray.mul(distance));
  const inside=smoothstep(HW+160,HW-160,abs(hit.z)).mul(smoothstep(250,670,distance));
  const along=smoothstep(-.03,.32,dot(vec3(hit.xy.negate().div(R),0),sun));
  const arch=vec3(.128,.152,.164).mul(inside.mul(along));
  return mix(twilight.add(arch),sky,lit).mul(energy.mul(.2));
}

export function waterView(n:any,incident:any){
  const dir=normalize(vec3(incident)),mu=dot(n,dir);
  const cosv=abs(mu).clamp(.02,1);
  return {cosv,ray:dir.sub(n.mul(mu.mul(2))),fres:pow(cosv.oneMinus(),5).mul(.9796).add(.0204)};
}

// Keep normal colour blending. Mark the interface in unused scene alpha
// so the air pass can trace through its existing depth and radiance
// buffers. No framebuffer copies and no mirrored second scene.
export function waterBlend(m:T.Material){
  m.blending=T.CustomBlending;
  m.blendSrc=T.SrcAlphaFactor;
  m.blendDst=T.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha=T.ZeroFactor;
  m.blendDstAlpha=T.ZeroFactor;
}

// The reflected segment is straight in screen space, including reversed
// depth. Refine the first crossing; reject silhouettes and other water.
// A miss retains the light from the surveyed shore and open sky.
export function reflectBanks(col:any,dep:any,project:any,eye:any,rd:any,distance:any,depth:any,time:any,under:any){
  return Fn(()=>{
    const result=vec4(0).toVar();
    If(col.a.lessThan(.5).and(under.lessThan(.01)).and(distance.lessThan(340)).and(depth.greaterThan(0)),()=>{
      const p=eye.add(rd.mul(distance)),up:any=normalize(vec3(p.xy.negate(),0));
      const raw=float(mx_atan2(p.x,p.y.negate()) as any).mul(R);
      const s=raw.lessThan(0).select(raw.add(CIRC),raw);
      const q=vec2(s,p.z);
      // Resolve the optical slope from the same dispersion modes as the
      // lit surface. Long waves die out with the displaced grid.
      const wind=blown(s,p.z,time);
      const band=(waves:typeof swells)=>{
        let v:any=vec2(0);
        for(const w of waves)v=v.add(vec2(w.s,w.z).mul(cos(phase(q,time,w)).mul(-w.amplitude)));
        return v;
      };
      // The optical footprint lengthens at grazing incidence. Preserve
      // the glints in the direct BRDF, not as disjoint reflected pixels.
      const footprint=distance.div(abs(dot(up,rd)).max(.035));
      const slope=band(swells).mul(wind.mul(.46).add(.54)).mul(smoothstep(105,45,distance))
        .add(band(ripples.slice(0,4)).mul(wind.mul(.69).add(.405)).mul(smoothstep(420,61,footprint)));
      const normal=normalize(vec3(up.x.add(up.y.mul(slope.x)),up.y.sub(up.x.mul(slope.x)),float(slope.y)));
      const {ray,fres}=waterView(normal,rd);
      const rise=dot(ray,up);
      If(fres.greaterThan(.024).and(rise.greaterThan(.001)),()=>{
        const a=vec3(screenUV,depth);
        const start=project.mul(vec4(p,1)),dir=project.mul(vec4(ray,0));
        const clip=start.add(dir.mul(min(510,start.w.mul(.93).div(dir.w.negate().max(.001)))));
        const b=clip.xyz.div(clip.w).mul(vec3(.5,-.5,1)).add(vec3(.5,.5,0));
        const lo=float(0).toVar(),hi=float(2).toVar(),hit=vec3(0).toVar();
        Loop(9,({i})=>{
          const u=float(i).add(1).div(6).min(1);
          const f=hi.lessThanEqual(1).select(lo.add(hi).mul(.5),u);
          const at=mix(a,b,f).toVar();
          const z=dep.sample(at.xy).level(0).r;
          const diff=z.sub(at.z);
          If(diff.greaterThan(0),()=>{
            hit.assign(vec3(at.xy,diff.div(z.max(.000001))));
            hi.assign(f);
          }).Else(()=>{lo.assign(f);});
        });
        const border=min(hit.xy,hit.xy.oneMinus());
        const sample=col.sample(hit.xy).level(0);
        const confidence=smoothstep(0,.045,min(border.x,border.y)).mul(smoothstep(.29,.033,hit.z))
          .mul(smoothstep(295,92,distance)).mul(smoothstep(.008,.063,rise)).mul(sample.a.clamp(0,1));
        const strength=fres.mul(1.12).min(.94).mul(confidence).mul(col.a.oneMinus());
        result.assign(vec4(sample.rgb.min(vec3(.69)).mul(strength),strength));
      });
    });
    return result;
  })();
}
