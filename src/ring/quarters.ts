// The old quarters grew in rows along the contour. A plot includes the
// projecting eaves. Its apron is kept clear of crops, trees and other houses.
import { seats } from './country.ts';
import { mulberry } from './noise.ts';
export type Trade='terrace'|'loft'|'bell'|'malt'|'truss'|'byre'|'court'|'cloister'|'stone'|'slip';
export interface Plot {town:number;s:number;z:number;w:number;d:number;storeys:number;trade:Trade;seed:number}
export const quarters:Plot[][]=seats.map(()=>[]);
// One survey line for the cut, the walking surface and the houses above it.
// Leave room behind each door for the whole building, not just its front wall.
export function upperLane(s:number){
  const town=seats[4],x=s-town.s;
  return {z:town.z-127+4*Math.cos(x*.049),h:town.h+8+.084*(Math.hypot(x,9)-9)+.022*x};
}
// The accounting table belongs to the upper lane, above the well square.
export const assize={s:12766,z:upperLane(12766).z+4.6};
const random=mulberry(9407);
function put(town:number,x:number,z:number,w:number,d:number,storeys:number,trade:Trade){
  quarters[town].push({town,s:seats[town].s+x,z:seats[town].z+z,w,d,storeys,trade,seed:random()});
}
for(const side of [-1,1]){
  // Bellhaven: leave two stair streets from the lake, and a cross lane
  // between the granaries. The empty middle belongs to the guesthouse.
  for(const [z,n] of [[-98,3],[-65,2],[-34,2],[35,2],[57,2],[82,2]]){
    for(let j=0;j<6;j++) {
      if((z===35&&j===3)||(z===-98&&j===0&&side<0)||(z===-34&&j===0))continue;
      const x=side*(21+j*11.65+(j>2?7:0));
      put(0,x,z+(random()-.5)*5,8+random()*2,10+random()*3,n+Math.floor(random()*1.4),z>35?'loft':'terrace');
    }
  }
  put(0,side*17,-39,11,12,side<0?8:5,'bell');
  for(let j=0;j<3;j++){
    put(1,side*(30+17*j),-51-j*5,13,23,2+(j===1?2:0),'malt');
    // Narrow the throat at the end of the timber run; open out again
    // between the flanking sheds, where a long beam can be turned.
    put(2,side*[18,42,68][j],[-67,-52,-47][j],16,[42,29,33][j],j===0?3:2,'truss');
    // Deep-set middle bays leave two sheltered pens on the hill side.
    put(3,side*[24,43,64][j],[-47,-64,-44][j],14,[26,21,29][j],1,'byre');
    put(6,side*(29+20*j),67,16,27,2+j,'stone');
    put(7,side*(41+21*j),181,14,36,1,'slip');
  }
  // On both rims of the gorge the water office and its scribes overlook
  // the road. Preserve the full central span and the dam at s=13000.
  for(let j=0;j<6;j++){
    const x=side*(39+16.5*j);
    for(const [z,n] of [[-72,3],[83,2],[124,2],[623,2],[655,2]]){
      put(4,x,z+random()*3,12+random()*2,18+random()*4,n+Math.floor(random()*1.45),'court');
    }
  }
  for(let j=0;j<4;j++)put(5,side*(23+j*17),-53,13.5,24,2+Math.floor(j/2),'cloister');
}
export function onPlot(p:Plot,s:number,z:number,gap=0){
  return Math.abs(s-p.s)<p.w/2+gap&&Math.abs(z-p.z)<p.d/2+gap;
}
