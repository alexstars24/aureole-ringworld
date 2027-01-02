import * as T from 'three/webgpu';
import {R,CIRC,HW} from '../ring/const.ts';
import {ringUV} from './land-grain.ts';
import {blown} from './wind.ts';
import {cameraProjectionMatrix,cameraProjectionMatrixInverse,positionView,transformNormalToView,frontFacing,
  viewportTexture,context,refract} from 'three/tsl';
import {texture,Break,Fn,If,Loop,rtt,mx_atan2,screenUV,min,abs,cos,dFdx,dFdy,dot,float,length,mix,normalize,output,positionWorld,pow,sin,smoothstep,vec2,vec3,vec4} from 'three/tsl';
import {swells,chop,catspaw,crossChop,crossRipples,rippleBands} from '../ring/water.ts';

function phase(p:any,t:any,w:typeof swells[number]){
  return dot(p,vec2(w.s,w.z)).sub(t.mul(w.rate)).add(w.phase);
}

// Short waves bend in the orbital motion of the longer trains. q is
// the advected coordinate, with its two derivative columns. Use the
// same phase and Jacobian for the reflection and the lit interface.
function carried(p:any,t:any){
  let q=p, long:any=vec2(0), ds:any=vec2(1,0), dz:any=vec2(0,1);
  for(const w of swells){
    const a=phase(p,t,w), axis=vec2(w.s/w.k,w.z/w.k);
    const travel=axis.mul(w.amplitude);
    const tilt=cos(a).mul(w.amplitude);
    long=long.sub(vec2(w.s,w.z).mul(tilt));
    q=q.add(axis.mul(tilt));
    const shear=travel.mul(sin(a));
    ds=ds.sub(shear.mul(w.s));dz=dz.sub(shear.mul(w.z));
  }
  return {q,ds,dz,long};
}

export function lift(p:any,t:any,wind:any){
  let h:any=float(0);
  for(const w of swells)h=h.add(sin(phase(p,t,w)).mul(w.amplitude));
  return h.mul(wind.mul(.46).add(.54));
}

// Solve the two propagating fields once per frame, not once for every
// shaded pixel and again for each reflection. RG and BA store -grad(h),
// never colour. Mips integrate the slope under a growing pixel footprint.
// At least three cells across each shortest projected wavelength.
const GRID=192;
export function waveSpectrum(t:any,noise:T.DataTexture){
  const solve=({waves}:typeof chop)=>{
    const p=screenUV.mul(2*Math.PI),slope=vec2(0).toVar();
    for(const w of waves){
      const theta=dot(p,vec2(w.a,w.b)).sub(t.mul(w.rate)).add(w.phase);
      slope.subAssign(vec2(w.s,w.z).mul(w.amplitude).mul(cos(theta)));
    }
    return slope;
  };
  function pair(a:typeof chop,b:typeof chop,size:number){
    const field=rtt(Fn(()=>vec4(solve(a),solve(b)))(),size,size,{
      depthBuffer:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
    });
    field.name='Wave slopes '+a.period;
    return {field,a,b,size};
  }
  return {noise,bands:[pair(chop,catspaw,GRID),pair(crossChop,crossRipples,168)]};
}

type Spectrum=ReturnType<typeof waveSpectrum>;

function surfaceSlope(field:Spectrum,p:any,t:any,wind:any,fetch:any,width:any){
  // At range a fragment can cover whole wave groups. Avoid the slope
  // solver and four tiled reads once even the longest crest is lost.
  return Fn(()=>{
    const slope=vec2(0).toVar();
    If(width.lessThan(7),()=>{slope.assign(resolvedSlope(field,p,t,wind,fetch,width));});
    return slope;
  })();
}

function resolvedSlope(field:Spectrum,p:any,t:any,wind:any,fetch:any,width:any){
  const {q,ds,dz,long}=carried(p,t);
  // A train has finite coherence. Drift the two crossing groups through
  // different parts of a common gust field, rather than letting a single
  // Fourier mode rule a whole reach as the short waves retire. The two
  // transforms close at the ring seam; both optical passes use this map.
  const swell=texture(field.noise,ringUV(p,191,.8,-.6).sub(t.mul(vec2(.005,.001)))).level(width.mul(1.4).max(1).log2()).sub(.5);
  const eddy=texture(field.noise,ringUV(p,53,.6,.8).add(swell.rg.mul(.079))
    .sub(t.mul(vec2(.003,.005)))).level(width.mul(5).max(1).log2()).sub(.5);
  const shift=swell.mul(4.8).add(eddy.mul(1.19));
  // Each pair integrates separate directions and dispersion rates.
  // Sample continuous derivatives, not a repeating colour or normal map.
  function slopes({field,a,b,size}:Spectrum["bands"][number],q:any){
    const sample=({u,v,period}:typeof chop)=>{
      const uv=q.x.mul(vec2(u/CIRC,-v/CIRC)).add(q.y.mul(vec2(v/CIRC,u/CIRC)));
      return field.sample(uv).level(width.mul(size/period).max(1).log2());
    };
    return sample(a).xy.add(sample(b).zw);
  }
  const small=slopes(field.bands[0],q.add(shift.xy)).mul(swell.w.mul(.82).add(1))
    .add(slopes(field.bands[1],q.add(shift.zw)).mul(swell.x.mul(.82).add(1)));
  const gradient=vec2(dot(small,ds),dot(small,dz));
  // Do not cut reflected swells at the vertex tessellation limit.
  // Filter the last crests too once a pixel covers several metres.
  // Short oblique ripples break the long reflected bands across
  // the channel. Both the resolved surface and reflection rays see
  // the same current. Average out wavelengths smaller than the pixel.
  const reach=smoothstep(7430,7660,p.x).mul(smoothstep(8460,8150,p.x))
    .mul(smoothstep(206,93,p.y)).mul(smoothstep(-141,-19,p.y));
  const run=vec2(q).add(shift.xy.mul(.53));
  const a=dot(run,vec2(7.4,2.68)).add(t.mul(3.08));
  const b=dot(run,vec2(3.74,-4.15)).add(t.mul(1.82));
  const wave=sin(a.add(sin(b).mul(.61))).mul(.022);
  const riffle=vec2(wave.add(cos(b).mul(.018)),wave.mul(.36).sub(cos(b).mul(.019)));
  const current=riffle.mul(smoothstep(1.32,.07,width)).add(eddy.gb.mul(.045));
  return long.mul(wind.mul(.46).add(.54)).mul(fetch)
    .add(current.mul(reach))
    .add(gradient.mul(wind.mul(.98).add(.38))).mul(smoothstep(7,.72,width));
}

export function waveField(field:Spectrum,p:any,t:any,wind:any,fetch:any){
  // Filter by projected area, not the long axis alone: a grazing
  // pixel still resolves waves across the river. Carry the missing
  // slope variance into the reflected cone instead of a flat mirror.
  const x=dFdx(vec2(p)),y=dFdy(vec2(p));
  const area=abs(x.x.mul(y.y).sub(x.y.mul(y.x)));
  const width=area.add(dot(x,x).add(dot(y,y)).mul(.057)).sqrt();
  const blur=smoothstep(.04,.82,width);
  const spread=blur.mul(.074);
  // A resolved capillary crest is a small mirror. Widen the GGX lobe
  // as those slopes disappear into the filtered spectrum, not before.
  const roughness=mix(float(.064),float(.143),smoothstep(.02,.23,width)).add(blur.mul(.103));
  return {slope:surfaceSlope(field,p,t,wind,fetch,width),roughness,spread};
}

// Subsample the same spectrum analytically. Wet ground has no spare
// texture binding; fine curvature disperses rapidly at depth.
const focusing=rippleBands.flatMap(({waves},band)=>waves.filter((_,i)=>
  band%2===0?i%11===5:i<10&&i%5===2));

// Follow a sun ray from a shallow bed back to the refracting surface.
// To first order, variations in irradiance are minus the divergence of
// horizontal ray displacement. A crest concentrates light, a trough
// spreads it. Discard unresolved wavelengths and deep, scattered light.
// This is a weak-lens approximation, not a texture projected on the bed.
export function bedFocus(p:any,t:any,depth:any,sun:any,frame:any,range:any,visibility:any=float(1)){
  const mu=dot(sun,frame.up);
  return Fn(()=>{
    const gain=float(1).toVar();
    If(visibility.greaterThan(0).and(depth.lessThan(8)).and(range.lessThan(38)).and(mu.greaterThan(.12)),()=>{
      const eta=1/1.333;
      const vertical=mu.mul(mu).sub(1).mul(eta*eta).add(1).sqrt();
      const intercept=p.add(vec2(dot(sun,frame.t),sun.z).mul(depth.mul(eta).div(vertical)));
      const drift=carried(intercept,t);
      const wind=blown(intercept.x,intercept.y,t);
      let curvature:any=float(0);
      for(const w of focusing){
        const theta=phase(drift.q,t,w);
        const spread=depth.mul(w.k*.028);
        curvature=curvature.add(sin(theta).mul(w.amplitude*w.k*w.k).div(spread.mul(spread).add(1)));
      }
      const focus=curvature.mul(depth).mul(mu.mul(eta).div(vertical).oneMinus())
        .mul(wind.mul(.98).add(.38));
      const visible=smoothstep(38,19,range).mul(smoothstep(8,3.3,depth)).mul(smoothstep(.12,.43,mu));
      gain.addAssign(visible.mul(visibility).mul(focus.div(abs(focus).mul(1.6).add(1))));
    });
    return gain;
  })();
}

export const REFRACTION_RANGE=68;
const bedColour=new T.FramebufferTexture(1,1);
bedColour.magFilter=bedColour.minFilter=T.LinearFilter;
const opaque:any=viewportTexture(screenUV,null,bedColour);

// One resolved colour snapshot carries the depth of the very same surface.
// A second viewport copy would interrupt the multisampled pass again and
// copy four depth samples per pixel. Linear eye depth also interpolates
// across the colour filter instead of choosing one side of a stair or reed.
// Keep the extra depth in the low fraction of opaque alpha (a half
// float step below 32 m is 31 mm). Water clears it to 0. Leave transparent
// blending, coverage masks and shadow draws alone.
export const refractionContext=context({
  getOutput(colour:any,{material:m}:any){
    if(m.transparent||m.alphaToCoverage||m.isShadowPassMaterial||!m.depthWrite)return colour;
    return vec4(colour.rgb,positionView.z.negate().clamp(0,REFRACTION_RANGE+16).mul(1/32).add(1));
  }
});

function reflectedLight(){
  // Keep the reflected banks linear. Roll off only luminous facets,
  // leaving room between the broad sky and a direct solar glint.
  const y=dot(output.rgb,vec3(.2126,.7152,.0722)),excess=y.sub(.181).max(0);
  const mapped=y.sub(excess).add(excess.div(excess.mul(3.43).add(1)));
  return output.rgb.mul(mapped.div(y.max(.00001)));
}

// A viewport binding copies the whole target even if a shader branch
// never executes. Omit it entirely outside transmission range.
export function farSurface(material:T.MeshPhysicalNodeMaterial){
  // Share only the actual water nodes. Cloning a generic physical
  // material reads obsolete iridescence fields and couples both passes
  // to unrelated defaults.
  const far=waterSurface();
  far.setupPositionView=material.setupPositionView;
  far.positionNode=material.positionNode;
  far.receivedShadowPositionNode=material.receivedShadowPositionNode;
  far.normalNode=material.normalNode;
  far.colorNode=material.colorNode;
  far.roughnessNode=material.roughnessNode;
  far.emissiveNode=material.emissiveNode;
  far.opacityNode=material.opacityNode;
  far.maskNode=material.maskNode;
  far.outputNode=vec4(reflectedLight(),output.a);
  return far;
}

// Follow Snell's ray to the local bed plane, correct for the measured
// relief and reject foreground silhouettes, edges and deep misses.
export function waterHighlights(n:any,up:any,depth:any){
  const surface=reflectedLight();
  const normal=transformNormalToView(n),vertical=transformNormalToView(up);
  return Fn(()=>{
    const result=vec4(surface,output.a).toVar();
    const range=length(positionView);
    If(frontFacing.and(range.lessThan(REFRACTION_RANGE)).and(depth.greaterThan(.025)).and(depth.lessThan(5)).and(output.a.lessThan(.975)),()=>{
      const ray=refract(normalize(positionView),normal,1/1.333);
      const down=dot(ray,vertical).negate().max(.34);
      const project=(d:any)=>{
        const clip=cameraProjectionMatrix.mul(vec4(positionView.add(ray.mul(d.div(down))),1));
        return clip.xy.mul(vec2(.5,-.5)).div(clip.w.max(.01)).add(.5);
      };
      const probe=(uv:any,sample:any)=>{
        const ndc=uv.mul(vec2(2,-2)).add(vec2(-1,1));
        const axis=cameraProjectionMatrixInverse.mul(vec4(ndc,1,1)).xyz;
        const point=axis.mul(sample.a.sub(1).mul(32).div(axis.z.negate()));
        return dot(positionView.sub(point),vertical);
      };
      const first=project(depth);
      const step=probe(first,opaque.sample(first).level(0)).clamp(0,8);
      const uv=project(mix(depth,step,.74)),bed=opaque.sample(uv).level(0).toVar();
      const actual=probe(uv,bed),border=min(uv,uv.oneMinus());
      const weight=smoothstep(0,.056,min(border.x,border.y)).mul(smoothstep(.015,.18,actual))
        .mul(smoothstep(.73,.12,abs(actual.sub(step)).div(depth.add(.38))))
        .mul(smoothstep(REFRACTION_RANGE,35,range)).mul(smoothstep(5,2.5,depth)).mul(smoothstep(.025,.1,depth));
      // Retain ordinary source-alpha blending for a miss. Only replace
      // the transmitted fraction, without attenuating the reflection.
      const incoming=weight.mul(output.a.oneMinus()).mul(smoothstep(.975,.92,output.a));
      const alpha=output.a.add(incoming);
      const colour=surface.mul(output.a).add(bed.rgb.mul(incoming));
      result.assign(vec4(colour.div(alpha.max(.00001)),alpha));
    });
    return result;
  })();
}

// Direct sunlight is already evaluated by the shadowed material. A second
// sun in emissive light would show through roofs and pool cliffs.
export function waterSky(ray:any,up:any,sun:any,energy:any,day:any){
  // Local shade cuts the direct beam, not the entire sky hemisphere.
  const lit=day.mul(.46).add(.54).mul(smoothstep(-.075,.16,dot(sun,up)));
  const horizon=pow(float(1).sub(abs(dot(ray,up)).min(1)),4);
  const low=smoothstep(.5,.04,dot(sun,up));
  const forward=dot(ray,sun).max(0).pow(5);
  const air=mix(vec3(.218,.326,.437),vec3(.82,.411,.156),low.mul(forward));
  // A narrow, luminous horizon changes rapidly when a crest tips.
  const sky=mix(vec3(.038,.102,.206),air,horizon)
    .add(vec3(.19,.218,.235).mul(horizon.mul(horizon)));
  const twilight=vec3(.009,.021,.047).add(vec3(.091,.122,.174).mul(horizon));
  // At night a rising ray can still see daylight on the opposite
  // strip. Intersect the ring cylinder and soften the finite rim by
  // the width of a ripple's reflection cone. Do not light the gaps.
  const p=positionWorld;
  const distance=dot(p.xy,ray.xy).mul(-2).div(dot(ray.xy,ray.xy).max(.001));
  const hit=p.add(ray.mul(distance));
  const inside=smoothstep(HW+240,HW-240,abs(hit.z)).mul(smoothstep(-210,1320,distance));
  const along=smoothstep(-.03,.32,dot(vec3(hit.xy.negate().div(R),0),sun));
  // Looking along the strip, the low sky is occupied by the rising
  // valley. Its dark side reflects too. At the rim the sky opens up.
  const arch=mix(vec3(.011,.024,.038),vec3(.139,.176,.202),along);
  const airPath=smoothstep(300,5400,distance);
  const open=mix(twilight,sky,lit);
  return mix(open,arch,inside.mul(airPath.mul(-.47).add(.69))).mul(energy.mul(.2));
}

export function waterView(n:any,incident:any,spread:any=float(0)){
  const dir=normalize(vec3(incident)),mu=dot(n,dir);
  const cosv=mu.mul(mu).add(spread.mul(spread)).sqrt().clamp(.02,1);
  return {cosv,ray:dir.sub(n.mul(mu.mul(2))),fres:pow(cosv.oneMinus(),5).mul(.9796).add(.0204)};
}

// Refract the path through the column, then partition incident light.
// The renderer multiplies the fragment by opacity during compositing;
// un-premultiply first, or shallow reflections are attenuated twice.
export function column(depth:any,cosv:any,fres:any,density:any){
  const transmitted=cosv.mul(cosv).sub(1).div(1.333**2).add(1).sqrt();
  const path=depth.max(0).div(transmitted);
  // Suspended sediment is concentrated close to the bed. Integrate a
  // decaying layer instead of setting a minimum alpha: at zero depth it
  // vanishes, and the open-water extinction length stays independent.
  const silt=path.div(path.add(.132)).mul(cosv.oneMinus().mul(.39).add(.68).add(density.mul(.68)));
  const scatter=path.mul(density).add(silt).negate().exp().oneMinus().mul(fres.oneMinus());
  const alpha=scatter.add(fres).max(.001);
  return {path,alpha,body:scatter.div(alpha),mirror:fres.div(alpha)};
}

// Keep normal colour blending. Mark the interface in unused scene alpha
// so the air pass can trace through its existing depth and radiance
// buffers. No mirrored second scene.
export function waterSurface(){
  const m=new T.MeshPhysicalNodeMaterial({ior:1.333,transparent:true,side:T.DoubleSide});
  m.forceSinglePass=true;
  m.metalnessNode=float(0);
  m.blending=T.CustomBlending;
  m.blendSrc=T.SrcAlphaFactor;
  m.blendDst=T.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha=T.ZeroFactor;
  m.blendDstAlpha=T.ZeroFactor;
  return m;
}

export const BANK_RANGE=660;

// The reflected segment is straight in screen space, including reversed
// depth. Refine the first crossing; reject silhouettes and other water.
// A miss retains the light from the surveyed shore and open sky.
export function reflectBanks(field:Spectrum,pixel:any,uv:any,col:any,dep:any,project:any,eye:any,rd:any,distance:any,depth:any,time:any,under:any){
  return Fn(()=>{
    const result=vec4(0).toVar();
    If(col.a.lessThan(.5).and(under.lessThan(.01)).and(distance.lessThan(BANK_RANGE)).and(depth.greaterThan(0)),()=>{
      const p=eye.add(rd.mul(distance)),up:any=normalize(vec3(p.xy.negate(),0));
      const raw=float(mx_atan2(p.x,p.y.negate()) as any).mul(R);
      const s=raw.lessThan(0).select(raw.add(CIRC),raw);
      const q=vec2(s,p.z);
      // Resolve the optical slope from the same dispersion modes as the
      // lit surface, even beyond the displaced grid.
      const wind=blown(s,p.z,time);
      // The half-rate ray spans two screen pixels. Use the same
      // area + long-axis footprint as waveField, including the severe
      // foreshortening close to the horizon.
      const stretch=abs(dot(up,rd)).max(.012).reciprocal();
      const width=distance.mul(pixel).mul(2).mul(stretch.add(stretch.mul(stretch).add(1).mul(.057)).sqrt());
      const slope=surfaceSlope(field,q,time,wind,float(1),width);
      const normal=normalize(vec3(up.x.add(up.y.mul(slope.x)),up.y.sub(up.x.mul(slope.x)),float(slope.y)));
      const scatter=smoothstep(.04,.82,width);
      const {ray,fres}=waterView(normal,rd,scatter.mul(.074));
      const rise=dot(ray,up);
      If(fres.greaterThan(.024).and(rise.greaterThan(.001)),()=>{
        const a=vec3(uv,depth);
        const start=project.mul(vec4(p,1)),dir=project.mul(vec4(ray,0));
        const clip=start.add(dir.mul(min(510,start.w.mul(.93).div(dir.w.negate().max(.001)))));
        const b=clip.xyz.div(clip.w).mul(vec3(.5,-.5,1)).add(vec3(.5,.5,0));
        const lo=float(0).toVar(),hi=float(2).toVar(),hit=vec4(0).toVar();
        const span=length(b.xy.sub(a.xy));
        Loop(9,({i})=>{
          If(hi.lessThanEqual(1).and(hi.sub(lo).mul(span).lessThan(.00043)),()=>{Break();});
          // Dense first steps catch the foot of the bank; uniform
          // strides can jump straight from water to sky over a low spit.
          const u=float(i).add(1).div(6).min(1).pow(2);
          const f=hi.lessThanEqual(1).select(lo.add(hi).mul(.5),u);
          const at=mix(a,b,f).toVar();
          // The segment cannot return after leaving the screen.
          // Keep refining a bracket even when its far end lies outside.
          const margin=min(at.xy,at.xy.oneMinus());
          If(hi.greaterThan(1).and(min(margin.x,margin.y).lessThan(0)),()=>{Break();});
          const z=dep.sample(at.xy).level(0).r;
          const diff=z.sub(at.z);
          If(diff.greaterThan(0),()=>{
            hit.assign(vec4(at.xy,diff.div(z.max(.000001)),z));
            hi.assign(f);
          }).Else(()=>{
            lo.assign(f);
            If(f.greaterThanEqual(1),()=>{Break();});
          });
        });
        const border=min(hit.xy,hit.xy.oneMinus());
        // A miss, a silhouette rejection and a source beyond the fade
        // contribute exactly zero. Do not fetch colour at the zero UV
        // of a missed ray or read through the far bank.
        const sourceDistance=distance.mul(depth).div(hit.w.max(.000001));
        const confidence=smoothstep(0,.045,min(border.x,border.y)).mul(smoothstep(.29,.033,hit.z))
          .mul(smoothstep(BANK_RANGE,530,distance).mul(smoothstep(910,440,sourceDistance))).mul(smoothstep(.001,.033,rise));
        If(confidence.greaterThan(0),()=>{
          const sample=col.sample(hit.xy).level(0).toVar();
          const strength=fres.mul(1.12).min(.94).mul(confidence).mul(sample.a.clamp(0,1)).mul(col.a.oneMinus());
          result.assign(vec4(sample.rgb.min(vec3(.69)).mul(strength),strength));
        });
      });
    });
    return result;
  })();
}
