import { blank,type RecordBook } from './journey.ts';
import { defaults,type Options } from './controls.ts';
import { CIRC,HW } from '../ring/const.ts';
const BOOK='ringworld.two-shores.3',OPT='ringworld.settings.3';
export function resume():RecordBook {
  try {
    const v=JSON.parse(localStorage.getItem(BOOK)??'null');
    if(!v||v.edition!==3||!['ink','heard','towns','paths','sightings'].every(k=>Array.isArray(v[k])))return blank();
    if(![v.clock,v.duration].every(Number.isFinite))return blank();
    if(v.rest&&(![v.rest.s,v.rest.z,v.rest.h,v.rest.yaw].every(Number.isFinite)||v.rest.s<0||v.rest.s>=CIRC||Math.abs(v.rest.z)>HW))v.rest=null;
    return {...blank(),...v};
  }catch{return blank();}
}
export function settings():Options {
  const fallback=defaults();
  try{const data=JSON.parse(localStorage.getItem(OPT)??'{}');return {...fallback,...data,bind:{...fallback.bind,...data.bind}};}catch{return fallback;}
}
export function store(b:RecordBook,o:Options){try{localStorage.setItem(BOOK,JSON.stringify(b));localStorage.setItem(OPT,JSON.stringify(o));return true;}catch{return false;}}
