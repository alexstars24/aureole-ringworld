import { gap, seats, wrap, type Pose, type Point } from '../ring/country.ts';
import { P, type Body, type Player, type World } from './player.ts';
import { actions,defaults,soundKeys,type Options } from './controls.ts';
import { CIRC,HW } from '../ring/const.ts';

// Edition 3 also carries the parked journal. Loading a walking save does not
// require the narrative, and writing one preserves its existing entries.
export type Pin = Point & {name:string;h?:number};
export type Checkpoint = Pose & {pitch?:number};
export type RecordBook = {
  edition:number; clock:number; duration:number;
  unlit?:string[];
  shutters?:string[];
  bridgeDown?:boolean;
  boats?:Pose[];
  delays?:number[];
  wards?:import('../ring/townsfolk.ts').TownClock;
  stock?:Pose[];
  saddle?:{index:number;yaw:number;pitch:number};
  passage?:{index:number;yaw:number;pitch:number};
  ink:string[]; heard:string[]; towns:number[]; paths:[number,number][];
  pin:Pin|null; sightings:Pin[];
  rest:Checkpoint|null; previous?:Checkpoint;
  wingSave?:Checkpoint & {mode?:'air'|'swim'|'glide';cam:number;vh:number;vs:number;vz:number};
};
export const blank=():RecordBook=>({
  edition:3, clock:0, duration:0, ink:[], heard:[], towns:[], paths:[], pin:null, sightings:[], rest:null,
});
export const opening:Checkpoint={s:1500,z:-470.7,yaw:-Math.PI/2,h:6};
type Look = {yaw:number;pitch:number};

function rememberGround(book:RecordBook,st:Body,look:Look,water:number){
  if(st.mode!=='ground'||st.stagger>0||Math.hypot(st.groundS,st.groundZ)>=.58||st.h<=water)return false;
  if(book.rest&&(!book.previous||gap(book.previous,st)>24))book.previous=book.rest;
  book.rest={s:st.s,z:st.z,h:st.h,yaw:look.yaw,pitch:look.pitch};
  return true;
}

// Sample the actual traveller only. Flying over a town does not visit it,
// advance the trail, reach a pin, or replace the last safe footing.
export function recordTravel(book:RecordBook,st:Body,look:Look,water:number,town:number){
  // A map pin is a surface location. Passing above it on a wing or
  // falling towards it after leaving free flight isn't an arrival.
  if(st.mode!=='ground'&&st.mode!=='swim'&&st.mode!=='climb'&&st.mode!=='ride')return false;
  if(town>=0&&!book.towns.includes(town)&&Math.abs(st.h-seats[town].h)<105)book.towns.push(town);
  const prev=book.paths.at(-1);
  if(!prev||gap(st,{s:prev[0],z:prev[1]})>12){
    book.paths.push([Math.round(st.s),Math.round(st.z)]);
    if(book.paths.length>8500)book.paths.splice(0,512);
  }
  rememberGround(book,st,look,water);
  if(!book.pin||gap(book.pin,st)>=5)return false;
  // A meadow in the air and a valley below it share a map address.
  if(book.pin.h!==undefined&&Math.abs(book.pin.h-st.h)>=5)return false;
  book.pin=null;
  return true;
}

export function checkpoint(book:RecordBook,st:Body,look:Look,water:number){
  // An airborne save must not overwrite the safe return point.
  const {s,z,h,yaw,vs,vz,vh,mode}=st;
  book.wingSave=rememberGround(book,st,look,water)?undefined:{
    s,z,h,yaw,vs,vz,vh,mode:mode==='glide'||mode==='swim'?mode:'air',cam:look.yaw,pitch:look.pitch,
  };
}

// A changed overhang must not resume a flight inside stone. Work from
// the surface underneath the save, not the top of the new overhang.
function walled(world:World,s:number,z:number,floor:number,h:number){
  return !!world.soffit&&world.soffit(s,z,floor)<h+1.8;
}

// A pre-survey footing can be buried under a narrower lip. Try a
// nearby walkable point on the same level first, then the top of that
// column. Never discard the journal, pins or the previous safe place.
function recoverFloor(world:World,p:Checkpoint){
  const h=world.ground(p.s,p.z,p.h);
  if(!walled(world,p.s,p.z,h,h))return {s:p.s,z:p.z,h};
  for(let r=.5;r<=18;r+=.5){
    const n=Math.ceil(6.28*r/.85);
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n,s=wrap(p.s+Math.cos(a)*r),z=p.z+Math.sin(a)*r;
      if(Math.abs(z)>world.halfWidth-.7)continue;
      const floor=world.ground(s,z,p.h);
      if(Math.abs(floor-p.h)>4.8||world.water(s,z)>floor||walled(world,s,z,floor,floor+.26))continue;
      const [x,y]=world.collide?.(s,z,.37,floor,s,z)??[s,z];
      if(Math.hypot(x-s,y-z)<.01)return {s,z,h:floor};
    }
  }
  return {s:p.s,z:p.z,h:world.ground(p.s,p.z,Infinity)};
}

export function restorePosition(book:RecordBook,player:Player,world:World,look:Look,recover=false){
  const st=player.st;
  const rest=book.rest??opening;
  const home=recover&&book.previous&&gap(st,rest)<4?book.previous:rest;
  if(recover)book.wingSave=undefined;
  player.resetMotion();
  // Copy only travel data. Never assign an entire saved object to the live body.
  Object.assign(st,recoverFloor(world,home));
  st.yaw=look.yaw=home.yaw;look.pitch=home.pitch??look.pitch;
  st.stamina=P.stamina;st.exhausted=false;
  const air=book.wingSave;
  if(!air)return;
  const {s,z,h,yaw,vs,vz,vh}=air, floor=world.ground(s,z,h);
  if(h<floor-.05||walled(world,s,z,floor,h))return;
  const water=world.water(s,z);
  // Before mode was saved explicitly, wingSave always meant a glide.
  const mode=air.mode==='swim'&&water>=floor+P.swimDepth?'swim':
    air.mode==='glide'||air.mode===undefined?'glide':'air';
  Object.assign(st,{s,z,h,yaw,vs,vz,mode,speed:Math.hypot(vs,vz),
    vh:mode==='glide'?Math.min(-.65,vh):vh, submerged:mode==='swim'?Math.max(0,water-h-P.swimDepth):0});
  look.yaw=air.cam;look.pitch=air.pitch??look.pitch;
}

const BOOK='ringworld.two-shores.3',OPT='ringworld.settings.3';
// Restart triggers pagehide and sometimes visibilitychange. Do not let either
// handler write the just-deleted book back while the next page loads.
let discarded:RecordBook|undefined;
export function clearJourney(book:RecordBook){localStorage.removeItem(BOOK);discarded=book;}
export function resume():RecordBook {
  try {
    const v=JSON.parse(localStorage.getItem(BOOK)??'null');
    if(!v||v.edition!==3||!['ink','heard','towns','paths','sightings'].every(k=>Array.isArray(v[k])))return blank();
    if(![v.clock,v.duration].every(Number.isFinite))return blank();
    const situated=(p:Pose)=>p&&[p.s,p.z,p.h,p.yaw].every(Number.isFinite)&&p.s>=0&&p.s<CIRC&&Math.abs(p.z)<=HW&&p.h>-100&&p.h<=3700;
    if(!Array.isArray(v.boats)||v.boats.length>12||!v.boats.every(situated))delete v.boats;
    if(!Array.isArray(v.delays)||v.delays.length>32||!v.delays.every((n:number)=>Number.isFinite(n)&&n>=0&&n<=v.duration))delete v.delays;
    if(!Array.isArray(v.stock)||v.stock.length>16||!v.stock.every(situated))delete v.stock;
    for(const key of ['passage','saddle']){
      const ride=v[key];
      if(!ride||!Number.isInteger(ride.index)||ride.index<0||!Number.isFinite(ride.yaw)||
         !Number.isFinite(ride.pitch)||Math.abs(ride.pitch)>Math.PI/2)delete v[key];
    }
    if(!v.stock?.[v.saddle?.index]||v.passage)delete v.saddle;
    if(typeof v.bridgeDown!=='boolean')delete v.bridgeDown;
    if(!situated(v.rest))v.rest=null;
    if(!situated(v.previous))delete v.previous;
    for(const p of [v.rest,v.previous,v.wingSave]){
      if(p&&(!Number.isFinite(p.pitch)||Math.abs(p.pitch)>Math.PI/2))delete p.pitch;
    }
    const validPin=(p:RecordBook['pin'])=>p&&typeof p.name==='string'&&(p.h===undefined||Number.isFinite(p.h))&&Number.isFinite(p.s)&&Number.isFinite(p.z)&&Math.abs(p.z)<=HW&&p.s>=0&&p.s<CIRC;
    if(!validPin(v.pin))v.pin=null;
    if(!Array.isArray(v.shutters))delete v.shutters;
    else v.shutters=v.shutters.filter((k:unknown)=>typeof k==='string'&&k.length<36).slice(0,512);
    if(!Array.isArray(v.unlit))delete v.unlit;
    else v.unlit=v.unlit.filter((k:unknown)=>typeof k==='string'&&/^\d+:-?\d+$/.test(k)).slice(0,1024);
    v.sightings=v.sightings.filter(validPin).slice(0,20);
    v.towns=v.towns.filter((n:number)=>Number.isInteger(n)&&n>=0&&n<seats.length);
    v.paths=v.paths.filter((p:number[])=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)).slice(-8500);
    v.ink=v.ink.filter((p:unknown)=>typeof p==='string');v.heard=v.heard.filter((p:unknown)=>typeof p==='string');
    const a=v.wingSave;if(!situated(a)||![a.vs,a.vz,a.vh,a.cam].every(Number.isFinite)||Math.hypot(a.vs,a.vz,a.vh)>100)delete v.wingSave;
    return {...blank(),...v};
  }catch{return blank();}
}
export function settings():Options {
  const fallback=defaults();
  try{
    const data=JSON.parse(localStorage.getItem(OPT)??'{}');
    for(const k of [...soundKeys,'sensitivity'] as const)if(Number.isFinite(data[k])){
      fallback[k]=k==='sensitivity'?Math.max(.4,Math.min(2,data[k])):Math.max(0,Math.min(1,data[k]));
    }
    if(data.lang==='en'||data.lang==='zh')fallback.lang=data.lang;
    for(const k of ['motion','guided','captions','firstPerson'] as const)if(typeof data[k]==='boolean')fallback[k]=data[k];
    const bind={...fallback.bind};
    for(const k of actions)if(data.bind?.[k]!==undefined)bind[k]=data.bind[k];
    // A legacy binding can already own F, P or X. Only move a new action,
    // never the user's existing key. Reserve the other new default as well.
    if(data.bind?.reel===undefined&&data.bind?.slack!==undefined)bind.reel=data.bind.slack;
    for(const addition of ['perspective','survey','reel'] as const){
      if(data.bind?.[addition]!==undefined)continue;
      if(actions.some(k=>k!==addition&&bind[k]===bind[addition])){
        bind[addition]=Object.values(fallback.bind).find(code=>!actions.some(k=>bind[k]===code))!;
      }
    }
    if(actions.every(k=>typeof bind[k]==='string'&&/^[A-Za-z][A-Za-z0-9]{0,28}$/.test(bind[k])&&bind[k]!=='Escape')&&new Set(actions.map(k=>bind[k])).size===actions.length)fallback.bind=bind;
  }catch{/* Storage is optional. */}
  return fallback;
}
export function store(b:RecordBook|null,o:Options){
  if(b&&b===discarded)return true;
  try{
    if(b)localStorage.setItem(BOOK,JSON.stringify(b));
    localStorage.setItem(OPT,JSON.stringify(o));
    return true;
  }catch{return false;}
}
