// Scene and sound share a single phase even after menus or a late frame.
export const wheelPeriod=24,bladeCount=20;
export function workday(time:number){
  const period=4.8,stroke=.38,t=Math.max(0,time-.16);
  const cycle=Math.floor(t/period),within=t-cycle*period;
  const swing=Math.min(3,within/stroke);
  const strike=cycle*3+Math.floor(swing);
  const rest=Math.max(0,Math.min(1,(within-1.32)*2.5,(period-within)*2.5));
  return {strike,rest,raise:Math.sin(swing*Math.PI)**2,paddle:Math.floor(time*bladeCount/wheelPeriod)};
}

// All measurements are relative to the green. The counter, worn ground,
// work sounds and the stopping points for customers share this layout.
export const market={back:10.98,counter:9.45,worker:10.36,customer:8.18,delivery:8.54,rack:1.67,z:-4,width:5.3};
type Point=[number,number];
export function marketPath(s:number,z:number):Point[]{
  return [[s-market.customer,z+market.z],[s+market.customer,z+market.z]];
}
export function marketWear(x:number,z:number){
  const {back,counter,width}=market;
  const d=Math.abs(z-market.z),u=Math.abs(x);
  const apron=Math.max(u-back-.18,counter-u-2.14,d-width*.51);
  const track=d-.42-.17*Math.cos(x*1.3);
  const well=Math.hypot(x+5.8,z-2)-1.71;
  return Math.min(apron,Math.max(track,u-counter),well);
}
// Turn to the display, pause, then turn away before taking the first step.
export function browsingAngle(direction:number,pause:number,phase:number){
  const out=direction>0?0:Math.PI;
  return pause>.34?out+Math.PI+.31*Math.sin(phase*.85):out;
}
// Metres from the common. Leave clearance for the width of a walker and
// their lane offset on both sides of the well, two awnings and barrel racks.
const yards=[[-12.4,-7,-8.25,.05],[7,12.4,-8.25,.05],[-8.32,-3.28,-.52,4.52],[-11.7,-6.1,3.3,8],[6.1,11.7,3.3,8]];
const corners:Point[]=yards.flatMap(([l,r,b,t])=>[[l,b],[r,b],[r,t],[l,t]] as Point[]);
function clear([x,z]:Point,[u,v]:Point){
  return !yards.some(([l,r,b,t])=>{
    const dx=u-x||1e-10,dz=v-z||1e-10;
    const a=(l+.0001-x)/dx,c=(r-.0001-x)/dx,d=(b+.0001-z)/dz,e=(t-.0001-z)/dz;
    return Math.max(0,Math.min(a,c),Math.min(d,e))<Math.min(1,Math.max(a,c),Math.max(d,e));
  });
}
// Route the first leg once, before measuring stride distance. Subsequent
// segments are already outside the common. Never push a walker across a stall.
export function walkLane(path:Point[],s:number,z:number):Point[]{
  if(path.length<2||path[0][0]!==s||path[0][1]!==z)return path;
  const start:Point=[0,0],end:Point=[path[1][0]-s,path[1][1]-z];
  if(clear(start,end))return path;
  const nodes=[start,...corners,end],distance=nodes.map(()=>Infinity),via=nodes.map(()=>-1);
  const visited=new Set<number>();distance[0]=0;
  while(visited.size<nodes.length){
    let i=-1;
    for(let j=0;j<nodes.length;j++)if(!visited.has(j)&&distance[j]<(i<0?Infinity:distance[i]))i=j;
    if(i<0||i===nodes.length-1)break;
    visited.add(i);
    for(const [j,p] of nodes.entries())if(!visited.has(j)&&clear(nodes[i],p)){
      const d=distance[i]+Math.hypot(nodes[i][0]-p[0],nodes[i][1]-p[1]);
      if(d<distance[j]){distance[j]=d;via[j]=i;}
    }
  }
  const turns:Point[]=[];
  for(let j=via.at(-1)!;j>0;j=via[j])turns.unshift([s+nodes[j][0],z+nodes[j][1]]);
  return [path[0],...turns,...path.slice(1)];
}
