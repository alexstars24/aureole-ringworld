import { blank,type RecordBook,type Pose } from './journey.ts';
import { actions,defaults,type Options } from './controls.ts';
import { CIRC,HW } from '../ring/const.ts';
import { blockStudy } from './edition.ts';
const suffix=blockStudy?'.blocks':'';
const BOOK='ringworld.two-shores.3'+suffix,OPT='ringworld.settings.3'+suffix;
export function clearJourney(){localStorage.removeItem(BOOK);}
export function resume():RecordBook {
  try {
    const v=JSON.parse(localStorage.getItem(BOOK)??'null');
    if(!v||v.edition!==3||!['ink','heard','towns','paths','sightings'].every(k=>Array.isArray(v[k])))return blank();
    if(![v.clock,v.duration].every(Number.isFinite))return blank();
    const situated=(p:Pose)=>p&&[p.s,p.z,p.h,p.yaw].every(Number.isFinite)&&p.s>=0&&p.s<CIRC&&Math.abs(p.z)<=HW&&p.h>-100&&p.h<=3700;
    if(!situated(v.rest))v.rest=null;
    if(!situated(v.previous))delete v.previous;
    const validPin=(p:RecordBook['pin'])=>p&&typeof p.name==='string'&&Number.isFinite(p.s)&&Number.isFinite(p.z)&&Math.abs(p.z)<=HW&&p.s>=0&&p.s<CIRC;
    if(!validPin(v.pin))v.pin=null;
    v.sightings=v.sightings.filter(validPin);
    v.towns=v.towns.filter((n:number)=>Number.isInteger(n)&&n>=0&&n<8);
    v.paths=v.paths.filter((p:number[])=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)).slice(-8500);
    v.ink=v.ink.filter((p:unknown)=>typeof p==='string');v.heard=v.heard.filter((p:unknown)=>typeof p==='string');
    const a=v.wingSave;if(!situated(a)||![a.vs,a.vz,a.vh,a.cam].every(Number.isFinite))delete v.wingSave;
    return {...blank(),...v};
  }catch{return blank();}
}
export function settings():Options {
  const fallback=defaults();
  try{
    const data=JSON.parse(localStorage.getItem(OPT)??'{}');
    for(const k of ['music','volume','sensitivity'] as const)if(Number.isFinite(data[k])){
      fallback[k]=k==='sensitivity'?Math.max(.4,Math.min(2,data[k])):Math.max(0,Math.min(1,data[k]));
    }
    for(const k of ['motion','guided','captions'] as const)if(typeof data[k]==='boolean')fallback[k]=data[k];
    const bind={...fallback.bind,...data.bind};
    if(actions.every(k=>typeof bind[k]==='string'&&/^[A-Za-z][A-Za-z0-9]{0,28}$/.test(bind[k])&&bind[k]!=='Escape')&&new Set(actions.map(k=>bind[k])).size===actions.length)fallback.bind=bind;
  }catch{/* Storage is optional. */}
  return fallback;
}
export function store(b:RecordBook,o:Options){try{localStorage.setItem(BOOK,JSON.stringify(b));localStorage.setItem(OPT,JSON.stringify(o));return true;}catch{return false;}}
