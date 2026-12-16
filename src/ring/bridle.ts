// The courier's Woolback. Six contacts, one saddle. The rigid volume is
// tested over the whole stride, including a turn with no forward movement.
import { offset, seats, wrap, type Pose } from './country.ts';
import { HW } from './const.ts';
import { roadAt } from './trails.ts';
import { blueIce } from './formations.ts';

export const saddleHeight=1.57;
export const hooves=[.72,0,-.72].flatMap((row,i)=>[-1,1].map(side=>({
  row,side,phase:((side>0?.5:0)+[.12,.56,0][i])%1,
})));
export const strideLength=(v:number)=>1.67+.257*Math.min(12,Math.abs(v));
export const seatRise=(beast:Mount)=>.023*Math.min(1,Math.abs(beast.speed)/4)*Math.sin(4*Math.PI*beast.stride);
const headed=(s:number,z:number,yaw:number)=>({s,z,h:0,yaw,speed:0,stride:0,pitch:0,turn:0,attention:0});
export type Mount=ReturnType<typeof headed>;
export function relay(){
  const posts=seats.map(({s,r},i)=>{
    s+=r+35;
    const verge=i===3?-3.31:i===1?-2.12:3.16;
    return headed(s,roadAt(s)+verge,Math.atan2(roadAt(s+6)-roadAt(s-6),12));
  });
  return [headed(1497.96,-479.42,-1.546),...posts];
}

export interface Path {
  ground(s:number,z:number,h?:number):number;
  water(s:number,z:number):number;
  blocked(s:number,z:number,h:number,r:number,height:number,fromS:number,fromZ:number):boolean;
}
type Aid={moveX:number;moveY:number;sprint:boolean;walk:boolean;down:boolean};
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const toe=(m:Pose,along:number,side=0)=>{
  const c=Math.cos(m.yaw),v=Math.sin(m.yaw);
  return {s:wrap(m.s+c*along-v*side),z:m.z+v*along+c*side};
};
// A drop out of free flight can be vertical over the place where
// the rider left a saddle. Never settle inside the parked animal.
export function saddleTop(stock:Mount[],s:number,z:number,h:number){
  for(const m of stock){
    const dz=z-m.z;
    if(Math.abs(dz)>2||h<m.h+1.26)continue;
    const dx=offset(s-m.s);
    if(Math.abs(dx)>2)continue;
    const c=Math.cos(m.yaw),t=Math.sin(m.yaw),u=c*dx+t*dz,v=c*dz-t*dx;
    if(u< -1.25||u>1.82||Math.abs(v)>(u>1?.34:.566))continue;
    const level=m.h+(u>1?1.94:1.637)+Math.sin(m.pitch)*u;
    if(h>=level-.42)return level;
  }
  return -Infinity;
}

// Return the actual ground and its pitch under the three pairs of feet.
// A step is possible, a drop or a sudden climb over the parapet is not.
export function footing(path:Path,p:Pose,from:Pose=p){
  if(Math.abs(p.z)>HW-2)return;
  const h=path.ground(p.s,p.z,from.h);
  if(!Number.isFinite(h)||Math.abs(h-from.h)>.39||path.water(p.s,p.z)>h+.3)return;
  let grade=0;
  for(const a of [0,.81,-.81,1.54]){
    const {s,z}=toe(p,a),old=toe(from,a);
    if(Math.abs(z)>HW-2)return;
    const y=a?path.ground(s,z,h):h;
    const head=a>1;
    if(!head){
      if(Math.abs(y-h)>.64||path.water(s,z)>y+.36)return;
      grade+=(y-h)*Math.sign(a);
    }
    const r=head?.266:a?.483:.58;
    if(path.blocked(s,z,head?h+.83:y+.045,r,head?1.14:a?1.55:2.78,old.s,old.z))return;
  }
  if(Math.abs(grade)>1.07)return;
  return {h,pitch:Math.atan(grade/1.62)};
}

// Test the path of the boot as well as its destination. Otherwise a
// perfectly dry dismount can put the traveller on the far side of a wall.
export function alight(path:Path,m:Mount,look:number):Pose|undefined{
  const prefer=Math.sin(look-m.yaw)<0?-1:1;
  for(const along of [0,-.79,.79,-2.13])for(const sign of [prefer,-prefer]){
    const side=sign*(along===-2.13?.37:1.36);
    let safe=true,y=m.h,previous={s:m.s,z:m.z};
    for(let i=1;i<=6;i++){
      const q=toe(m,along*i/6,side*i/6);
      y=path.ground(q.s,q.z,y);
      if(Math.abs(q.z)>HW-2||Math.abs(y-m.h)>.81||path.water(q.s,q.z)>y+.12||
         path.blocked(q.s,q.z,y+.016,.35,1.84,previous.s,previous.z)){safe=false;break;}
      previous=q;
    }
    if(safe)return {...previous,h:y,yaw:look};
  }
}

// The walk runs as a ripple from rear to fore. At speed it approaches
// two alternating tripods. Footprints, saddle motion and hooves all use
// distance along the ground, never a second free-running animation clock.
export function ride(m:Mount,dt:number,aid:Aid,path:Path,print:(s:number,z:number,yaw:number,side:number,row:number)=>void){
  const n=Math.ceil(dt*60),step=dt/Math.max(1,n);
  for(let i=0;i<n;i++){
    const frost=blueIce(m.s,m.z);
    const speed=aid.moveY<0?2.41:aid.walk?2.6:aid.sprint?12.4:7.36;
    const target=aid.down?0:speed*aid.moveY*(1-.48*frost)*Math.cos(m.pitch*1.89);
    const brake=aid.down||m.speed*target<0;
    const accel=(brake?17:Math.abs(target)<Math.abs(m.speed)?8.8:6.8)*(1-.56*frost);
    const before=m.speed;
    m.speed+=clamp(target-m.speed,-accel*step,accel*step);
    const travel=(before+m.speed)*.5*step*Math.cos(m.pitch);
    m.turn+=(aid.moveX-m.turn)*(1-Math.exp(-step*14));
    const yaw=m.yaw+step*m.turn*(2.03-.079*Math.abs(m.speed));
    if(!travel&&Math.abs(yaw-m.yaw)<1e-6)continue;
    const set=(angle:number,distance:number)=>{
      const s=wrap(m.s+Math.cos(angle)*distance),z=m.z+Math.sin(angle)*distance;
      const land=footing(path,{s,z,h:m.h,yaw:angle},m);
      if(!land)return false;
      m.s=s;m.z=z;m.h=land.h;m.yaw=angle;
      m.pitch+=(land.pitch-m.pitch)*(1-Math.exp(-step*11));
      return true;
    };
    // A free turn can get a balked head out of a corner. A blocked
    // rotation must not prevent backing straight out of a narrow lane.
    if(!set(yaw,travel)){
      if(yaw===m.yaw||!travel||!set(m.yaw,travel)){
        if(yaw!==m.yaw)set(yaw,0);
        m.speed=0;continue;
      }
    }
    const old=m.stride,L=strideLength(m.speed);
    m.stride+=travel/L;
    for(const {row,side,phase} of hooves){
      if(Math.floor(old+phase)===Math.floor(m.stride+phase))continue;
      const f=toe(m,row+L*.167,-side*.292);
      print(f.s,f.z,m.yaw,side,row);
    }
  }
}
