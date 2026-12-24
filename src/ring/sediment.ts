import {ss} from './noise.ts';
import {sampleField} from './field.ts';

// A sorting proxy, not a fluid simulation. Higher transport energy
// winnows fines. Sheltered concavities and deep still water trap them.
// Slope is rise/run, speed in m/s, local relief and depth in metres.
export function coarseFraction(slope:number,speed:number,relief:number,depth:number){
  const lee=ss(-.15,-1.6,relief);
  const scour=.51*ss(.07,.38,slope)+.46*ss(.075,.58,speed);
  const still=ss(1.8,8,depth)*ss(.24,.04,speed);
  return ss(.04,.93,.12+scour+.38*ss(0,1.14,relief)-.33*lee-.24*still);
}

// Red is the coarse fraction, green the built footprint. The same
// interleaved survey goes to the ground, roots and streamed stone cells.
export function shingleAt(surface:Uint8Array,s:number,z:number){
  return sampleField(surface,s,z,2,0)/255;
}
