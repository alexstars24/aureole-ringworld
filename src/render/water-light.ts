// Shared by the valley and the hanging lake. Each band completes an integer
// number of turns around the ring. Its slope, not a scrolling colour, breaks
// the reflected horizon into moving streaks. Retire unresolved crests first.
import {Fn,If,abs,cos,dFdx,dFdy,dot,float,length,max,mix,normalize,pow,smoothstep,vec2,vec3} from 'three/tsl';
import {R} from '../ring/const.ts';
import {ringNoise} from './land-grain.ts';
import {swell} from '../ring/wind.ts';

export function waveField(p:any,t:any,wind:any,bend:any){
  const pixel=max(length(dFdx(p)),length(dFdy(p)));
  const band=(k:number,z:number,rate:number,amp:number,warp:any)=>{
    const axis=vec2(Math.round(k*R)/R,z);
    const phase=dot(p,axis).sub(t.mul(rate)).add(warp);
    const fade=smoothstep(2.7,.48,pixel.mul(Math.hypot(k,z)));
    return axis.mul(cos(phase).mul(fade).mul(-amp));
  };
  const long=band(swell.s,swell.z,swell.time,swell.height,0).mul(wind);
  const swellSlope=band(1.43,.67,3.83,.021,bend.x.mul(2.64).add(bend.y))
    .add(band(2.36,-1.3,4.94,.012,bend.y.mul(3.46).sub(bend.x)));
  const short=band(5.48,4.28,8.15,.0071,bend.y.mul(4.23).add(bend.x))
    .add(band(10.71,-7.33,11.4,.0037,bend.x.mul(4.83).sub(bend.y)));
  // Wind tears up long parallel ridges into short-lived glints. The
  // smaller ripples travel more slowly than the long gravity waves.
  const chop=Fn(()=>{
    const gust=vec2(0).toVar();
    If(pixel.lessThan(.17),()=>{
      gust.assign(vec2(ringNoise(p,3.27,vec2(-1.94,-.67).mul(float(t))),
        ringNoise(p,4.73,vec2(-2.31,.73).mul(float(t)))).mul(smoothstep(.17,.019,pixel).mul(.129)));
    });
    return gust;
  })();
  const slope=long.add(swellSlope.add(short).add(chop).mul(wind.mul(.73).add(.68)));
  return {slope,blur:smoothstep(.045,1.52,pixel)};
}

// Direct sunlight is already evaluated by the shadowed material. A second
// sun in emissive light would show through roofs and pool cliffs.
export function waterSky(ray:any,up:any,sun:any,energy:any,day:any){
  const lit=day.mul(smoothstep(-.075,.16,dot(sun,up)));
  const horizon=pow(float(1).sub(abs(dot(ray,up)).min(1)),4);
  const low=smoothstep(.5,.04,dot(sun,up));
  const forward=dot(ray,sun).max(0).pow(5);
  const air=mix(vec3(.254,.365,.447),vec3(.82,.411,.156),low.mul(forward));
  const sky=mix(vec3(.046,.108,.191),air,horizon);
  const twilight=vec3(.013,.027,.055).mul(horizon.mul(.7).add(.58));
  return mix(twilight,sky,lit).mul(energy.mul(.2));
}

export function waterView(n:any,incident:any){
  const dir=normalize(vec3(incident)),mu=dot(n,dir);
  const cosv=abs(mu).clamp(.02,1);
  return {cosv,ray:dir.sub(n.mul(mu.mul(2))),fres:pow(cosv.oneMinus(),5).mul(.9796).add(.0204)};
}
