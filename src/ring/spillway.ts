// Seven Wells. The upper channel is carried on a roof above a dry
// passage. It cannot be represented by the single bed map beneath it.
export const inlet=16352, brink=16368, raceFloor=199.52;
const piers=[[-69,-55],[-45.75,-41.75],[-28,-22],[-16,-13],[3.5,6.5],[14,21],[32.5,41.5],[53,63]];
const throws=[6,7,5,10,4,8,5];
export const dividers=piers.map(([lo,hi])=>[(lo+hi)/2,hi-lo]);
export const races=throws.map((reach,j)=>{
  const lo=piers[j][1],hi=piers[j+1][0];
  return [(lo+hi)/2,hi-lo,reach];
});

// Meet the pool under the inflow, clear the apron, draw down to the lip.
export function raceLevel(s:number){
  return s<inlet+2?199.98+.055*(s-inlet):200.09-.012*(s-inlet-2);
}

export function channelAt(s:number,z:number,h:number){
  if(s<inlet||s>brink||h<raceFloor-.35)return;
  for(const [centre,width] of races)if(Math.abs(z-centre)<width/2)return raceLevel(s);
}
