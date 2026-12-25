import {offset} from './country.ts';
export type Rod={s:number;z:number;h:number;x:number;y:number;d:number;r:number;dr:number;low:number;high:number};

// A tapered capsule is a sweep of linearly changing balls. Minimise
// squared separation minus squared radius on the portion beside the body.
export function sweepContact(v:Rod,s:number,z:number,h:number,height:number,r:number){
  const x=offset(s-v.s),d=z-v.z;
  const k=v.x*v.x+v.d*v.d-v.dr*v.dr,b=x*v.x+d*v.d+(v.r+r)*v.dr;
  // Between crossings of the two end planes the objective is quadratic.
  // Clamp each minimum to its own interval: a short stem may start
  // *inside* the body, where projecting to the end plane is incorrect.
  const y0=v.y<0?h+height:h,y1=v.y<0?h:h+height;
  const lo=v.y?Math.min(1,Math.max(0,(y0-v.h)/v.y)):0;
  const hi=v.y?Math.min(1,Math.max(0,(y1-v.h)/v.y)):1;
  let t=k>0?Math.min(hi,Math.max(lo,b/k)):2*b>=k*(lo+hi)?hi:lo;
  const q=k+v.y*v.y;
  if(lo>0||hi<1){
    const score=(u:number)=>u*(k*u-2*b)+Math.max(0,h-v.h-v.y*u,v.h+v.y*u-h-height)**2;
    if(lo>0){
      const a=b+(y0-v.h)*v.y;
      const u=q>0?Math.min(lo,Math.max(0,a/q)):2*a>=q*lo?lo:0;
      if(score(u)<score(t))t=u;
    }
    if(hi<1){
      const a=b+(y1-v.h)*v.y;
      const u=q>0?Math.min(1,Math.max(hi,a/q)):2*a>=q*(1+hi)?1:hi;
      if(score(u)<score(t))t=u;
    }
  }
  const u=x-v.x*t,w=d-v.d*t,y=v.h+t*v.y;
  const rise=Math.max(0,h-y,y-h-height),radius=v.r+t*v.dr;
  return {u,w,radius,rise,y,distance:Math.hypot(u,w,rise)-radius-r};
}

// Intersect a vertical ray with the same sweep. A horizontal limb can
// support feet without filling in the passage below it.
export function sweepHeight(v:Rod,s:number,z:number,sign:1|-1,clearance=0){
  const x=offset(s-v.s),z0=z-v.z;
  // For head clearance sweep the centre of a sphere against the
  // limb. Both endpoints grow equally, so the taper is unchanged.
  const radius=v.r+clearance;
  const a=v.x*v.x+v.d*v.d-v.dr*v.dr,b=x*v.x+z0*v.d+radius*v.dr;
  const c=radius*radius-x*x-z0*z0;
  const end=c+2*b-a;
  let y=Math.max(c>=0?sign*v.h+Math.sqrt(c):-Infinity,end>=0?sign*(v.h+v.y)+Math.sqrt(end):-Infinity);
  // Interior maximum of sign*height + sqrt(c + 2bt - at²).
  // a may be negative on an almost vertical, rapidly tapering trunk.
  const q=a+v.y*v.y,det=b*b+a*c;
  if(q>0&&det>0){
    const slope=sign*v.y;
    const t=Math.abs(a)>1e-12?(b+slope*Math.sqrt(det/q))/a:
      b*slope<0?(b*b/(slope*slope)-c)/(2*b):-1;
    if(t>0&&t<1)y=Math.max(y,sign*(v.h+t*v.y)+Math.sqrt(Math.max(0,c+t*(2*b-a*t))));
  }
  return y*sign;
}
