// The two desks at each end hold the latest petition and the latest
// sealed reply. The same elapsed world time drives all four copies.
import { DAY_LENGTH } from './const.ts';
import { seats } from './country.ts';
import { courtSite } from './sky-islands.ts';

const letters = [
  ['The grain boats are aground. Can we have a longer release?', 'Keep the sluice half open until the last boat clears.'],
  ['Three ovens share a dry store. May we raise its floor?', 'Use the old mill beams. Leave room for the flood beneath.'],
  ['The south span needs two straight cedars.', 'Take the marked pair. Plant four above the cut.'],
  ['The lower pasture is wet. Where can the flock sleep?', 'Open the wool yard. Leave the west gate clear for carts.'],
  ['Who pays the crew while the bridge street is closed?', 'Pay from the grain store. The crossing stays free.'],
  ['The upper gauge has slipped. Which mark stands?', 'Use the lower cut until both keepers witness a new mark.'],
  ['May we borrow the hoist for a cracked quay stone?', 'The hoist goes downriver after the morning load.'],
  ['The reed beds need a dry day before cutting.', 'Hold the second release. Send word to the boat crews.'],
];

export const house = {s:12739,z:0,h:272.32,name:'House of the Eight'};
// Above the return walk, facing the front arch. Dropping out of flight
// here lands on the walk, not on a roof or the reservoir below it.
export const houseApproach = {s:house.s,z:house.z-41,h:house.h+4.4,yaw:Math.PI/2,pitch:.11};
export const bell = {s:house.s,z:house.z,h:310};
const court=courtSite();
export const registers = [false,true].flatMap(upper=>[-1,1].map(k=>({
  upper, reply:k>0,
  s:upper?court.s+89:house.s+k*1.94, z:upper?court.z+k*9:house.z-17.7,
  h:upper?court.h:house.h, yaw:upper?Math.PI:-Math.PI/2,
})));
export type Register=typeof registers[number];

export function dispatchNumber({upper,reply}:Pick<Register,'upper'|'reply'>,time:number){
  // One satchel each quarter turn. The bridge keeps a copy while the
  // original travels up; the ruling arrives back with the next descent.
  const shift=DAY_LENGTH/4;
  const delay=reply?(upper?165:270):(upper?105:0);
  return Math.floor((time-delay)/shift);
}

export function dispatchAt(desk:Pick<Register,'upper'|'reply'>,time:number){
  const index=(dispatchNumber(desk,time)+letters.length)%letters.length;
  return seats[index].name+'  ·  '+letters[index][desk.reply?1:0];
}
