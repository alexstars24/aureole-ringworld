// Metres, seconds, strip coordinates. Transport and wave propagation are
// distinct: a long crest can overtake a boat drifting with the water.
import {R} from './const.ts';
import {valley,wrap} from './country.ts';
import {ss} from './noise.ts';
import {airAt,crosswind} from './wind.ts';

export function currentAt(s:number,z:number,t:number,submerged=0){
  s=wrap(s);
  const {centre,width}=valley(s),q=(z-centre)/width;
  // Cross-section flux: a streamline keeps its fractional position q
  // as banks turn or pinch. Slow the boundary layer and spread into lakes.
  const profile=Math.max(0,1-q*q)*ss(180,83,width);
  const u=(s<13500?-12:12)*profile/width;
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
  mode(.31,.083,.014,.7),mode(.46,-.23,.009,1.9),mode(.64,.42,.006,4.2),
];
// Each group has two neighbouring directions and frequencies. Their
// interference gives a crest finite length and a slower travelling envelope.
// Keep both members of each pair in the low-resolution reflection pass.
export const ripples=[
  mode(.94,.62,.0072,2.1),mode(1.22,.23,.0064,4.48),
  mode(1.73,-.82,.0061,.54),mode(2.19,-.31,.0054,.3),
  mode(2.01,2.76,.0047,1.3),mode(2.96,2.29,.0043,5.7),
  mode(4.62,-2.14,.0039,2.8),mode(5.02,-3.91,.0031,.1),
  mode(7.43,3.59,.0027,1.6),mode(8.74,1.36,.0022,3.4),
  mode(7.13,11.29,.0018,4.1),mode(11.02,9.13,.00157,6.1),
  mode(18.44,-2.65,.0012,.42),mode(21.72,-9.99,.001,3.83),
];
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
