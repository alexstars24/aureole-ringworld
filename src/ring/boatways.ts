// Closed routes on broad, navigable stretches. The two long sides of each run
// are joined by half circles so speed is continuous even at the landing.
export const boatways=[
  // centre along/across, half straight, turn radius, cruise m/s, initial phase
  [1500,-351,68,15,2.45,.17], [1382,-261,94,26,3.15,.49], [1745,-218,84,34,2.8,.81],
  [4538,0,53,8,2.1,.72], [12570,0,44,10,2.55,.56], [13595,-20,91,26,3.2,.06],
  [16596,22,71,18,2.45,.42], [19504,-124,83,21,2.83,.73],
  [22492,-32,72,13,2.13,.74], [22571,68,87,21,2.55,.22],
];
export function course([s,z,a,r,speed,phase]:number[],time:number){
  const half=2*a+Math.PI*r,arc=(time*speed+phase*2*half)%(2*half);
  const k=arc<half?1:-1,d=arc%half,t=Math.max(0,(d-2*a)/r);
  const along=d<2*a?d-a:a+r*Math.sin(t);
  return {s:s+k*along,z:z-k*r*Math.cos(t),yaw:t+(k<0?Math.PI:0)};
}

// The waterline is an oval in the boat's own frame. A diver can pass under
// the keel. Do not add moving vessels to the permanent masonry grid.
export function clearHull(s:number,z:number,h:number,r:number,height:number,
  boat:{s:number;z:number;h:number;yaw:number}):[number,number]{
  if(h+height<boat.h-.16||h>boat.h+.65||Math.abs(s-boat.s)>3.4||Math.abs(z-boat.z)>3.4)return [s,z];
  const c=Math.cos(boat.yaw),u=Math.sin(boat.yaw),dx=s-boat.s,dz=z-boat.z;
  const along=dx*c+dz*u,side=dz*c-dx*u,a=2.46+r,b=.89+r;
  if(Math.abs(along)>=a)return [s,z];
  const width=b*Math.sqrt(1-(along/a)**2);
  if(Math.abs(side)>=width)return [s,z];
  const delta=Math.sign(side||1)*width-side;
  return [s-u*delta,z+c*delta];
}
