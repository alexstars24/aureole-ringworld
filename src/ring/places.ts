import { offset as wrapD } from './country.ts';
export interface Ember {id:string;s:number;z:number;h:number}
import { sampleField, type WorldData } from './field.ts';
import { roadAt } from './trails.ts';
export type SiteKind='bridge'|'lookout'|'outpost'|'camp'|'shrine'|'ruin'|'landing'|'gallery'|'oldtown'|'hospice'|'hall'|'quarry'|'spring'|'rest'|'crossing'|'mews';
export interface Place { id:string;name:string;kind:SiteKind;s:number;z:number;h:number;heading:number;len?:number;h2?:number }
export const traces: [string,string,SiteKind,number,number][] = [
 ['roll','The First Landing','landing',1500,-474],['gallery','The Outer Gallery','gallery',1690,-1170],
 ['well','Linden','oldtown',13500,-332],['pass','The Ridge Hospice','hospice',11418,-467],
 ['grove','The Timber Hall','hall',6880,-166],['haul','The Inclined Way','quarry',18800,-305],
 ['mill','Millers’ Crossing','crossing',4500,-47],['mews','Dawn Ledges','mews',22220,-196],
 ['spring','The First Spring','spring',14480,-76],
];
export function layoutPlaces(w:WorldData){
 const places:Place[]=[];
 function add(id:string,name:string,kind:SiteKind,s:number,z:number){
  places.push({id,name,kind,s,z,h:sampleField(w.height,s,z),heading:Math.PI/2});
 }
 for(const a of traces)add(...a);
 for(const [i,s] of [370,2950,5540,8510,9590,12030,13990,15300,17700,20900,23790].entries()) {
   add(`way${i}`,['Tern Reach','Two Stones','The Barley Mile','Red Moss','Ram’s Saddle','The West Approach','Water’s End','Last Light','The Weir','The Deep Steps','The Reed Watch'][i],'rest',s,roadAt(s)-8);
 }
 return {places,embers:[]};
}
// Legacy deck helpers remain usable by the renderer until the new buildings are loaded.
export function standOn(places: Place[], s: number, z: number, h: number) {
  let g = -Infinity;
  for (const p of places) {
    const ds = wrapD(s - p.s), dz = z - p.z;
    if (p.kind === 'bridge') {
      const L = p.len!, ux = Math.cos(p.heading), uz = Math.sin(p.heading);
      if (Math.abs(ds) > L + 10 || Math.abs(dz) > L + 10) continue;
      const t = ds * ux + dz * uz, x = -ds * uz + dz * ux;
      if (t < -4 || t > L + 4 || Math.abs(x) > DECK / 2) continue;
      const y = deckY(p, t);
      if (h >= y - 1.2) g = Math.max(g, y);
    } else if (p.kind === 'lookout') {
      if (Math.abs(ds) > 4 || Math.abs(dz) > 4) continue;
      const y = p.h + TOWER;
      if (Math.hypot(ds, dz) < 2.4 && h >= y - 1.2) g = Math.max(g, y);
    }
  }
  return g;
}
export const DECK = 7, TOWER = 9;
/** the bridge's parapets: a body on the deck stays between them */
export function keepOnDeck(places: Place[], s: number, z: number, h: number, r: number): [number, number] {
  for (const p of places) {
    if (p.kind !== 'bridge') continue;
    const L = p.len!, ux = Math.cos(p.heading), uz = Math.sin(p.heading), ds = wrapD(s - p.s), dz = z - p.z;
    const t = ds * ux + dz * uz, x = -ds * uz + dz * ux, lim = DECK / 2 - 0.4 - r;
    if (t < 0 || t > L || Math.abs(x) > DECK / 2 + 0.6 || h < deckY(p, t) - 0.5 || h > deckY(p, t) + 1.1 || Math.abs(x) <= lim) continue;
    const xc = Math.sign(x) * lim;
    s = p.s + ux * t - uz * xc; z = p.z + uz * t + ux * xc;
  }
  return [s, z];
}
/** the deck's walking height at distance t along a bridge: level with each rim, a slight rise in the middle */
export function deckY(p: Place, t: number) {
  const L = p.len!, u = Math.max(0, Math.min(1, t / L));
  return p.h + 1.0 + (p.h2! - p.h) * u + Math.sin(u * Math.PI) * Math.min(6, L * 0.02);
}
