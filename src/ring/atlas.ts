import { house } from './dispatch.ts';
import { landmarks } from './habitats.ts';
import { court, courtSite, skyStations } from './sky-islands.ts';
import survey from '../assets/atlas.json';
import { CIRC } from './const.ts';
import { gap, seats, type Point } from './country.ts';
import { regionAt } from './regions.ts';

// Recognition at surveyed water, crest and headland: no quest, checklist or map unlock.
const stations = [
  ...landmarks,
  { p:survey.summit, r:110, name:'The White Nail' },
  { p:survey.range.mark, r:120, name:'The Red Selvage' },
  { p:survey.lake.mark, r:155, name:'Needlewater' },
  { p:survey.lake.from, r:80, name:'Needlewater' },
  { p:survey.lake.to, r:80, name:'Needlewater' },
];
const dx = (a: number) => a>CIRC/2 ? a-CIRC : a < -CIRC/2 ? a+CIRC : a;
// The map, field glass and travel captions should agree at a town boundary.
export function locality(p:Point & {h?:number}){
  const town=seats.findIndex(q=>gap(p,q)<q.r+20);
  return {town,name:seats[town]?.name||atlasLabel(p.s,p.z,p.h)||regionAt(p.s).name};
}
export function atlasLabel(s: number,z: number,h?:number) {
  // A map cursor sees the projected site. A walker beneath it sees the valley.
  if ((h===undefined||h>=house.h-1) && Math.abs(s-house.s)<23 && Math.abs(z-house.z)<26) return house.name;
  const site=courtSite();
  if ((h===undefined || h>=site.h-court.rise-1) && s-site.s>=48 && s-site.s<=177 && Math.abs(z-site.z)<70) return court.name;
  for(const island of skyStations)if((h===undefined||h>island.p.h-115)&&dx(s-island.p.s)**2+(z-island.p.z)**2<island.r**2)return island.name;
  for (const {p,r,name} of stations) if (dx(s-p.s)**2+(z-p.z)**2 < r*r) return name;
  // Sampled points follow the receiver path (up to 126 m apart); label the river corridor, not a whole region.
  const line = survey.reach.course;
  for (let i=1;i<line.length;i++) {
    const a=line[i-1],b=line[i],x=dx(s-a.s),y=z-a.z;
    if (Math.abs(x)>172 || Math.abs(y)>172) continue;
    const u=dx(b.s-a.s),v=b.z-a.z,t=Math.max(0,Math.min(1,(x*u+y*v)/(u*u+v*v || 1)));
    if ((x-u*t)**2+(y-v*t)**2<45**2) return 'The Longwater';
  }
  return '';
}
