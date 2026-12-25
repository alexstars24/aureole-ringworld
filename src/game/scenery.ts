// Structural wood and fractured stone use the walking mesh, not the eye's
// current cut. All positions are in strip metres. Keep foliage permeable.
import {offset} from '../ring/country.ts';
import {forms} from '../ring/stands.ts';
import {ss} from '../ring/noise.ts';

export type Joint={x:number;y:number;z:number;r:number;fixed:boolean;trunk?:boolean};
export type Limb=[Joint,Joint];
import type {Rod} from '../ring/sweep.ts';
export {sweepContact as woodContact,sweepHeight as woodHeight} from '../ring/sweep.ts';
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
        // Enclose the wider axis after the shader's unnormalised twist.
        r:p.r*H*width*(spread+Math.abs(skew))*Math.sqrt(1+twist*twist)};
    }
    const rods:Rod[]=[];
    for(const [base,tip] of plan){
      if(!base.trunk&&Math.max(base.r,tip.r)*width*H<(bush?.035:.045)&&base.r<.018)continue;
      const p=grow(base),q=grow(tip);
      if(bush&&Math.max(p.r,q.r)<.035)continue;
      rods.push({...p,x:q.s-p.s,y:q.h-p.h,d:q.z-p.z,dr:q.r-p.r,
        low:Math.min(p.h-p.r,q.h-q.r),high:Math.max(p.h+p.r,q.h+q.r)});
    }
    return rods;
  };
  return {s,z,h,top:H,r:H*width*(bush?.11:fir?.036:.061),extent:H*(.68*width+.24),build};
}

// One index per rock cut, shared by all instances. Index along Z, which
// does not change under the local rake. Transform only candidate faces.
export function rockIndex(p:ArrayLike<number>,idx:ArrayLike<number>,bins=128){
  const rows:number[][]=Array.from({length:bins},()=>[]);
  const bin=(z:number)=>Math.min(bins-1,Math.max(0,Math.floor((z*.43+.5)*bins)));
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
