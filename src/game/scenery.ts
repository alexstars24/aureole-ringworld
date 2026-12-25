// Structural wood and fractured stone use the walking mesh, not the eye's
// current cut. All positions are in strip metres. Keep foliage permeable.
import {offset} from '../ring/country.ts';
import {forms} from '../ring/stands.ts';
import {ss} from '../ring/noise.ts';

export type Joint={x:number;y:number;z:number;r:number;fixed:boolean};
export type Limb=[Joint,Joint];
type Rod={s:number;z:number;h:number;x:number;y:number;d:number;r:number;dr:number;low:number;high:number};
export type Timber={s:number;z:number;h:number;r:number;top:number;extent:number;build:()=>Rod[];rods?:Rod[]};

// Same growth transform as trees.ts. Generate only within contact range,
// once per nearby stand refresh. Flexible shoots are not rigid barriers.
export function timber(s:number,z:number,h:number,H:number,angle:number,width:number,tint:number,id:number,
  plan:Limb[],bush=false):Timber {
  const f=forms[id],fir=f.kind===0;
  const build=()=>{
    const c=Math.cos(angle),a=Math.sin(angle);
    function grow(p:Joint){
      const y=Math.min(1,Math.max(0,p.y));
      const g=bush||p.fixed?0:fir?ss(0,.17,y):ss(.01,.286,y);
      const lift=p.y+(f.y+(tint-.5)*.124)*g*(1-y);
      const spread=bush?1:1+f.f*y,skew=.17*Math.sin(angle*7+p.y*8)*g;
      const twist=(tint-.5)*.92*y*g;
      const u=(p.x-p.z*twist)*width*(spread+skew)+(bush?0:lift*f.b*(tint*.46+.77));
      const v=(p.z+p.x*twist)*width*(spread-skew);
      return {s:s+H*(c*u-a*v),z:z+H*(a*u+c*v),h:h+H*lift,
        r:p.r*H*width*(spread+Math.abs(skew)*.65)};
    }
    const rods:Rod[]=[];
    for(const [base,tip] of plan){
      if(Math.max(base.r,tip.r)*width*H<(bush?.043:.058)&&base.r<.018)continue;
      const p=grow(base),q=grow(tip);
      if(bush&&p.r<.043)continue;
      rods.push({...p,x:q.s-p.s,y:q.h-p.h,d:q.z-p.z,dr:q.r-p.r,
        low:Math.min(p.h-p.r,q.h-q.r),high:Math.max(p.h+p.r,q.h+q.r)});
    }
    return rods;
  };
  return {s,z,h,top:H,r:H*width*(bush?.11:fir?.036:.061),extent:H*(.68*width+.24),build};
}

// A tapered capsule is a sweep of linearly changing balls. Minimise
// squared separation minus squared radius on the portion beside the body.
export function woodContact(v:Rod,s:number,z:number,h:number,height:number,r:number){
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
export function woodHeight(v:Rod,s:number,z:number,sign:1|-1){
  const x=offset(s-v.s),z0=z-v.z;
  const a=v.x*v.x+v.d*v.d-v.dr*v.dr,b=x*v.x+z0*v.d+v.r*v.dr;
  const c=v.r*v.r-x*x-z0*z0;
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

// One index per rock cut, shared by all instances. Index along Z, which
// does not change under the local rake. Transform only candidate faces.
export function rockIndex(p:ArrayLike<number>,idx:ArrayLike<number>){
  const rows:number[][]=Array.from({length:128},()=>[]);
  const bin=(z:number)=>Math.min(127,Math.max(0,Math.floor(z*55+64)));
  for(let i=0;i<idx.length;i+=3){
    const a=p[idx[i]*3+2],b=p[idx[i+1]*3+2],c=p[idx[i+2]*3+2];
    for(let j=bin(Math.min(a,b,c));j<=bin(Math.max(a,b,c));j++)rows[j].push(i);
  }
  return (s:number,z:number,h:number,size:number,yaw:number,squash:number,tilt:number)=>{
    const ca=Math.cos(yaw),sa=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    const r=size*1.45;
    function at(u:number,v:number){
      const ds=offset(u-s),dz=v-z;
      if(ds*ds+dz*dz>r*r)return;
      const x=(ca*ds+sa*dz)/size,y=(ca*dz-sa*ds)/size;
      let low=Infinity,high=-Infinity;
      for(const i of rows[bin(y)]){
        const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
        const za=p[a+2],zb=p[b+2],zc=p[c+2];
        if(y<Math.min(za,zb,zc)-1e-7||y>Math.max(za,zb,zc)+1e-7)continue;
        const xa=p[a]*ct-p[a+1]*squash*st,xb=p[b]*ct-p[b+1]*squash*st,xc=p[c]*ct-p[c+1]*squash*st;
        if(x<Math.min(xa,xb,xc)-1e-7||x>Math.max(xa,xb,xc)+1e-7)continue;
        const det=(xb-xa)*(zc-za)-(xc-xa)*(zb-za);
        if(Math.abs(det)<1e-12)continue;
        const j=((x-xa)*(zc-za)-(y-za)*(xc-xa))/det;
        const k=((y-za)*(xb-xa)-(x-xa)*(zb-za))/det;
        if(j<-.00001||k<-.00001||j+k>1.00001)continue;

        const height=h+size*(st*((1-j-k)*p[a]+j*p[b]+k*p[c])+ct*squash*((1-j-k)*p[a+1]+j*p[b+1]+k*p[c+1]));
        low=Math.min(low,height);high=Math.max(high,height);
      }
      return low<=high?{low,high}:undefined;
    }
    return {s,z,h,r,top:size*1.5,at};
  };
}
export type Stone=ReturnType<ReturnType<typeof rockIndex>>;
