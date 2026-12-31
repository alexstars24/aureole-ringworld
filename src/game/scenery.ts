// Structural wood and fractured stone use the walking mesh, not the eye's
// current cut. All positions are in strip metres. Keep foliage permeable.
import {offset} from '../ring/country.ts';
import {forms} from '../ring/stands.ts';
import {roomIndex,roomLocal,pushRoom,nearRoom} from '../ring/rooms.ts';
import type {House} from '../ring/villages.ts';
import type {Masonry} from '../ring/masonry.ts';
import {ss} from '../ring/noise.ts';

export type Joint={x:number;y:number;z:number;r:number;fixed:boolean;trunk?:boolean};
export type Limb=[Joint,Joint];
import type {Rod} from '../ring/sweep.ts';
export {sweepContact as woodContact,sweepHeight as woodHeight} from '../ring/sweep.ts';
type TimberRod=Rod&{flexible?:boolean};
export type Timber={s:number;z:number;h:number;r:number;top:number;extent:number;build:()=>TimberRod[];rods?:TimberRod[]};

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
    const rods:TimberRod[]=[];
    for(const [base,tip] of plan){
      if(!base.trunk&&Math.max(base.r,tip.r)*width*H<(bush?.035:.07))continue;
      const p=grow(base),q=grow(tip);
      if(bush&&Math.max(p.r,q.r)<.035&&base.r<.018)continue;
      rods.push({...p,flexible:!base.trunk&&Math.max(p.r,q.r)<.13,x:q.s-p.s,y:q.h-p.h,d:q.z-p.z,dr:q.r-p.r,
        low:Math.min(p.h-p.r,q.h-q.r),high:Math.max(p.h+p.r,q.h+q.r)});
    }
    return rods;
  };
  return {s,z,h,top:H,r:H*width*(bush?.11:fir?.036:.061),extent:H*(.68*width+.24),build};
}

// Far from construction, skip building the walking skeleton entirely.
// Near a wall, inspect the actual angled branches, not a tree-sized
// exclusion disc: a high bough can legitimately overhang a low wall.
export function timberClearance(m:Masonry,houses:House[]){
  // Each candidate list covers the whole crown, including the room query
  // margin (at least 8 m). Keep the large index out of everyday foot probes.
  const rooms=roomIndex(houses.concat(m.rooms),64);
  return (s:number,z:number,h:number,H:number,width:number,make?:()=>Timber)=>{
    const reach=H*(.68*width+.24)+.3;
    const plots=rooms(s,z);
    const wide=reach>56;
    const built=m.nearConstruction(s,z,reach);
    const nearby=plots.length?plots.filter(q=>nearRoom(q,s,z,reach+Math.max(8,Math.hypot(q.d,q.w)*.5+2))):plots;
    if(!wide&&!nearby.length&&!built)return true;
    // Soft foliage has no limbs. Check its planting envelope against
    // walls without adding that envelope to the player's collision set.
    if(!make){
      const radius=.46*H*width,y=h+.42*H;
      if(m.eyeGap(s,z,y,radius,true)<=0)return false;
      for(const q of plots)if(nearRoom(q,s,z)){
        const [x,d]=roomLocal(q,s,z);
        const [a,b]=pushRoom(q,x,d,radius,h-q.floor,H);
        if(a!==x||b!==d)return false;
      }
      return true;
    }
    for(const v of make().build()){
      const half=Math.max(Math.abs(v.x),Math.abs(v.d))*.5;
      const x=v.s+v.x*.5,d=v.z+v.d*.5;
      const walls=built&&m.nearConstruction(x,d,half);
      const candidates=wide?plots:nearby;
      if(!wide&&!walls&&!candidates.some(q=>nearRoom(q,x,d,half+Math.max(8,Math.hypot(q.d,q.w)*.5+2))))continue;
      const n=Math.max(1,Math.ceil(Math.hypot(v.x,v.d,v.y)/.19));
      for(let j=0;j<=n;j++){
        const t=j/n,y=v.h+v.y*t;
        if(y<h)continue;
        const u=v.s+v.x*t,w=v.z+v.d*t,r=v.r+v.dr*t+.065;
        if(walls&&m.eyeGap(u,w,y,r,true)<=0)return false;
        for(const q of wide?rooms(u,w):nearby)if(nearRoom(q,u,w)){
          const [x,d]=roomLocal(q,u,w);
          const [a,b]=pushRoom(q,x,d,r,y-r-q.floor,2*r);
          if(a!==x||b!==d)return false;
        }
      }
    }
    return true;
  };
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
