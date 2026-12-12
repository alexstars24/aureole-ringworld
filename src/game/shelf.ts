import { blank,type RecordBook,type Pose } from './journey.ts';
import { defaults,type Options } from './controls.ts';
import { CIRC,HW } from '../ring/const.ts';
const BOOK='ringworld.two-shores.3',OPT='ringworld.settings.3';
export function resume():RecordBook {
  try {
    const v=JSON.parse(localStorage.getItem(BOOK)??'null');
    if(!v||v.edition!==3||!['ink','heard','towns','paths','sightings'].every(k=>Array.isArray(v[k])))return blank();
    if(![v.clock,v.duration].every(Number.isFinite))return blank();
    const situated=(p:Pose)=>p&&[p.s,p.z,p.h,p.yaw].every(Number.isFinite)&&p.s>=0&&p.s<CIRC&&Math.abs(p.z)<=HW&&p.h>-100&&p.h<=3700;
    if(!situated(v.rest))v.rest=null;
    if(!situated(v.previous))delete v.previous;
    const a=v.wingSave;if(!situated(a)||![a.vs,a.vz,a.vh,a.cam].every(Number.isFinite))delete v.wingSave;
    return {...blank(),...v};
  }catch{return blank();}
}
export function settings():Options {
  const fallback=defaults();
  try{const data=JSON.parse(localStorage.getItem(OPT)??'{}');return {...fallback,...data,bind:{...fallback.bind,...data.bind}};}catch{return fallback;}
}
export function store(b:RecordBook,o:Options){try{localStorage.setItem(BOOK,JSON.stringify(b));localStorage.setItem(OPT,JSON.stringify(o));return true;}catch{return false;}}
