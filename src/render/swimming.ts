// Both views follow the same breaststroke. Hands lead the catch; heels
// gather after the pull, then drive back while the arms reach forward.
const pulse=(phase:number,centre:number)=>Math.max(0,.5-.5*Math.cos(phase-centre))**2;
export function stroke(phase:number,drive:number){
  const pull=pulse(phase,0),spread=pulse(phase,-.93),kick=pulse(phase,1.08);
  const lift=.5+.5*Math.sin(phase);
  return {
    pull, kick,
    reach:drive*(1-pull)+(1-drive)*(.22+.12*lift),
    sweep:spread*drive+(1-drive)*(.51+.25*lift),
  };
}

export function swimPitch(speed:number,vertical:number,depth:number,drive:number,pull:number){
  // Pitch is measured from upright. Only turn head down once the water
  // is deep enough for the back and boots to follow under the surface.
  const deep=Math.min(1,depth/1.06);
  const along=Math.atan2(Math.max(speed,.24),vertical);
  const dive=Math.max(.16,Math.min(2.82,along));
  const level=1.27-.14*pull;
  return .18+drive*(level+(dive-level)*deep-.18);
}
