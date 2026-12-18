import {abs,cos,dFdx,dFdy,dot,float,length,max,mix,normalize,output,pow,sin,smoothstep,vec2,vec3,vec4} from 'three/tsl';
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
  const short=band(ripples).mul(wind.mul(1.09).add(.83));
  return {slope:long.add(short),blur:smoothstep(.04,.82,max(length(dx),length(dy)))};
}

// Roll off sub-pixel solar reflections before the bloom pass. Preserve
// hue and leave shadow, transmitted light and ordinary sky untouched.
export function waterHighlights(){
  const y=dot(output.rgb,vec3(.2126,.7152,.0722)),excess=y.sub(.48).max(0);
  const mapped=y.sub(excess).add(excess.div(excess.mul(.49).add(1)));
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
  const twilight=vec3(.013,.027,.055).mul(horizon.mul(.7).add(.58));
  return mix(twilight,sky,lit).mul(energy.mul(.2));
}

export function waterView(n:any,incident:any){
  const dir=normalize(vec3(incident)),mu=dot(n,dir);
  const cosv=abs(mu).clamp(.02,1);
  return {cosv,ray:dir.sub(n.mul(mu.mul(2))),fres:pow(cosv.oneMinus(),5).mul(.9796).add(.0204)};
}
