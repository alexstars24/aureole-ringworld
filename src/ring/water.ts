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
export const ripples=[
  // Spread the low band around the prevailing direction. The several
  // crests that still resolve from a distant bank form short packets,
  // rather than leaving a single train of parallel lines.
  mode(1.29,-.39,.0047,2.1),mode(.91,.76,.0051,4.48),mode(1.64,.19,.0039,.54),
  mode(2.24,1.51,.0042,.3),mode(3.91,-2.43,.0035,5.7),
  mode(6.73,1.78,.0029,2.8),mode(8.12,6.34,.0021,1.6),mode(13.6,-4.32,.0015,3.4),
  mode(19.24,7.62,.0012,4.1),mode(22.21,-15.65,.00087,6.1),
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
