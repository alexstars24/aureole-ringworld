// Metres, seconds, strip coordinates. Transport and wave propagation are
// distinct: a long crest can overtake a boat drifting with the water.
import {R} from './const.ts';
import {valley,wrap} from './country.ts';
import {mulberry,ss} from './noise.ts';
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
  mode(.31,.083,.010,.7),mode(.46,-.23,.006,1.9),mode(.64,.42,.004,4.2),
  mode(.185,-.29,.005,3.7),mode(.83,.054,.004,5.31),
];
// Two independent wavelength bands. Sample log frequency strata, not
// mirrored pairs. Integer wave counts close each band on both axes and
// both periods divide the strip. The combined pattern spans 1.6 km before
// swell transport and wind. Budget slope variance rather than wave height.
function rippleBand(period:number,low:number,high:number,count:number,rms:number,seed:number){
  const random=mulberry(seed),unit=2*Math.PI/period;
  const waves=Array.from({length:count},(_,i)=>{
    const k=low*(high/low)**((i+random())/count);
    const angle=.22+(random()+random()-1)*1.74;
    const x=Math.round(k*Math.cos(angle)/unit)*unit;
    const z=Math.round(k*Math.sin(angle)/unit)*unit;
    return mode(x,z,rms*Math.sqrt(2/count)/Math.hypot(x,z),random()*Math.PI*2);
  });
  return {period,waves};
}
export const chop=rippleBand(50,1.04,7.3,32,.029,314);
export const catspaw=rippleBand(12.8,7.3,32,40,.039,159);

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
