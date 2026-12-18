// All offsets are measured from the same pavement as the hearing hall.
// The two wings have different work but share the eastern service lane.
import { courtSite } from './sky-islands.ts';
import { seats } from './country.ts';

export const wingRise=18, wingStair={from:148,to:115,z:46.4,width:4.45};
const site=courtSite();
export const lodgings=[-1,1].flatMap(side=>[0,1].map(i=>({
  s:site.s+151,z:site.z+side*(5.5+i*11.5),h:site.h+.14,seed:(side<0?[.237,.679]:[.134,.827])[i],
  post:side<0?'scribe' as const:'steward' as const,
  // The central desk faces a pier. Enter through the next bay instead.
  stops:[107+30*i,122].map(x=>({s:site.s+x,z:site.z+side*33.64,via:site.s+(x===122?127:x)})),
  lane:site.s+145.3,turn:site.z+side*28,face:side*Math.PI/2,
})));

const records=[
  'The first harbour bell cracked in the flood. The smaller bell carries its old tongue.',
  'Bread for the dam crews. Forty loaves struck out, then restored in a second hand: children at the cutting.',
  'Two trees spared above the saw road. Both mark the ground where the old spring runs.',
  'Wool received wet, weighed again dry. The toll keeper returned the difference in grain.',
  'The bridge toll ended at noon. A thumbprint in tar stands for the last carter to pay.',
  'Bread list from Linden. The last sheet folds out twice. None of those names appear on the deed.',
  'One block refused for a hairline split. Cut into steps instead. The mason was paid in full.',
  'Borrowed a dozen reed mats to dry the drowned books. Returned eleven. The last still holds these pages.',
];
// Each case displays an older, settled entry, never a future ruling.
export const archive=seats.map(({name},i)=>({
  s:site.s+96+i*7,z:site.z-39,h:site.h,name,entry:records[i],
}));
