// Metres, seconds, strip coordinates. Transport and wave propagation are
// distinct: a long crest can overtake a boat drifting with the water.
import {R} from './const.ts';
import {valley,wrap} from './country.ts';
import {mulberry,ss} from './noise.ts';
import {airAt,crosswind} from './wind.ts';

// Mean along-channel speed (m/s). The bed survey excludes surface gusts.
export function channelSpeed(width:number,q:number){
  return 12*Math.max(0,1-q*q)*ss(180,83,width)/width;
}

export function currentAt(s:number,z:number,t:number,submerged=0){
  s=wrap(s);
  const {centre,width}=valley(s),q=(z-centre)/width;
  // Cross-section flux: a streamline keeps its fractional position q
  // as banks turn or pinch. Slow the boundary layer and spread into lakes.
  const u=(s<13500?-1:1)*channelSpeed(width,q);
  const a=valley(s-6),b=valley(s+6);
  const v=u*(b.centre-a.centre+q*(b.width-a.width))/12;
  // The wind-driven layer persists in disconnected ponds but dies out
  // underwater. Average over several seconds rather than echoing gusts.
  const drift=(.029+.092*(airAt(s,z,t)+airAt(s,z,t-3))*.5)*Math.exp(-submerged*.62);
  return {s:u+drift,z:v+drift*crosswind(s,z,t-1.5)};
}

// Integer longitudinal modes close exactly at the map seam. Deep-water
// dispersion; only wavelengths resolved by the 1.56 m grid lift the hull.
function mode(x:number,z:number,amplitude:number,phase:number){
  const s=Math.round(x*R)/R,k=Math.hypot(s,z);
  return {s,z,k,rate:Math.sqrt(9.81*k),amplitude,phase};
}
export const swells=[
  // Close frequencies travel at different speeds: crests build, split
  // and subside instead of each dominant front crossing the entire lake.
  mode(.31,.083,.006,.7),mode(.364,.029,.004,2.4),
  mode(.46,-.23,.0036,1.9),mode(.404,-.29,.0024,4.73),mode(.64,.42,.004,4.2),
  mode(.185,-.29,.005,3.7),mode(.83,.054,.004,5.31),
];
// Quantise in four independent, oblique bases. Translating by CIRC
// advances each axis by an integer, but travelling along a bank no
// longer replays a complete band every few metres. Local phase lives
// on the solver grid; physical derivatives remain in strip metres.
function rippleBand(u:number,v:number,low:number,high:number,count:number,rms:number,seed:number,heading:number){
  const turns=Math.hypot(u,v),period=2*Math.PI*R/turns;
  const random=mulberry(seed),unit=turns/R;
  const waves=Array.from({length:count},(_,i)=>{
    const k=low*(high/low)**((i+random())/count);
    const angle=heading-Math.atan2(v,u)+(random()+random()-1)*1.46;
    const a=Math.round(k*Math.cos(angle)/unit),b=Math.round(k*Math.sin(angle)/unit);
    const x=(a*u-b*v)/R,z=(a*v+b*u)/R;
    return {...mode(x,z,rms*Math.sqrt(2/count)/Math.hypot(x,z),random()*Math.PI*2),a,b};
  });
  return {u,v,period,waves};
}
export const chop=rippleBand(479,151,1.04,7.3,44,.029*Math.SQRT1_2,314,.56);
export const catspaw=rippleBand(4141,-1829,7.3,65,28,.039*Math.SQRT1_2,159,.54);
export const crossChop=rippleBand(433,-416,1.04,7.3,44,.029*Math.SQRT1_2,853,-.27);
export const crossRipples=rippleBand(4391,3077,7.3,65,28,.039*Math.SQRT1_2,371,-.31);
export const rippleBands=[chop,catspaw,crossChop,crossRipples];

// Finite-depth gravity waves. The group carries the impulse envelope,
// the phase carries its crests. Evaluate once when a blade enters water.
export function impactWaves(depth:number,force:number){
  const k=12/(.72+.38*Math.min(1.5,Math.max(0,force)));
  const kh=k*Math.min(12,Math.max(.025,depth));
  const phase=Math.sqrt(9.81*Math.tanh(kh)/k);
  const group=.5*phase*(1+2*kh/Math.sinh(2*kh));
  const broad=Math.sqrt(9.81*Math.tanh(kh/k*1.42)/1.42);
  return {k,phase,group,broad};
}

export function waveAt(s:number,z:number,time:number){
  const energy=.54+.46*airAt(s,z,time);
  let h=0,ds=0,dz=0;
  for(const w of swells){
    const a=s*w.s+z*w.z-time*w.rate+w.phase;
    h+=Math.sin(a)*w.amplitude;
    const slope=Math.cos(a)*w.amplitude;
    ds+=slope*w.s;dz+=slope*w.z;
  }
  return {h:h*energy,ds:ds*energy,dz:dz*energy};
}
