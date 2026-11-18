import survey from '../assets/atlas.json';
import { CIRC } from './const.ts';

// Recognition at surveyed water, crest and headland: no quest, checklist or map unlock.
const stations = [
  { p:survey.summit, r:110, name:'The White Nail' },
  { p:survey.range.mark, r:120, name:'The Red Selvage' },
  { p:survey.lake.mark, r:155, name:'Needlewater' },
  { p:survey.lake.from, r:80, name:'Needlewater' },
  { p:survey.lake.to, r:80, name:'Needlewater' },
];
const dx = (a: number) => a>CIRC/2 ? a-CIRC : a < -CIRC/2 ? a+CIRC : a;
export function atlasLabel(s: number,z: number) {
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
