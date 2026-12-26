import type { RecordBook } from './shelf.ts';
import { Controls,defaults,mapPad,soundDefaults } from './controls.ts';
import { preferenceRows, bindings, type Direction, type MenuButton } from '../ui/preferences.ts';
import { seats,wrap,gap,type Point,type Pose } from '../ring/country.ts';
import { CIRC } from '../ring/const.ts';
import { changeScale,mapPointer,panMap,type fieldAtlas } from './atlas.ts';
import type { View } from './camera.ts';
import { house,houseApproach } from '../ring/dispatch.ts';
import { skyStations } from '../ring/sky-islands.ts';
import { locality } from '../ring/atlas.ts';
import { $,distance } from '../ui/hud.ts';
import { applyTitleLang, formatPinSet, tr } from '../ui/i18n.ts';
import { questEntries } from './quests.ts';
type Sheet='sound'|'map'|'journal'|'settings'|'break'|'confirm'|'keys'|'pad';
const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export function folio(book:RecordBook,controls:Controls,game:{
   chart:ReturnType<typeof fieldAtlas>;
   pose:()=>Pose; flying:()=>boolean; sun:()=>number;
   restart:()=>void; save:()=>void; savePreferences:()=>void; restore:()=>void; lock:()=>void; signal:(message:string)=>void;
   fly:(point?:Point|View)=>void; leave:()=>void;
 }){
 const {save,savePreferences,restore,lock,signal}=game;
 const stage=$('page'),o=controls.opts;
 let page:Sheet|null=null,wide=false,selection=0,cursorAction=0;
 const cursor={s:0,z:0,level:0};
 const nav=()=>(page?stage:$('entries')).querySelectorAll<HTMLButtonElement>('button:not([hidden])');
 function select(n:number,scroll=true){
   const list=nav();
   if(!list.length)return;
   selection=(n+list.length)%list.length;
   list.forEach((p,i)=>p.classList.toggle('selected',i===selection));
   if(scroll)list[selection].scrollIntoView({block:'nearest'});
 }
 function switchFlight(){
   if(game.flying())game.leave();else game.fly();
   close();
 }
 function close(){
   if(controls.capture){controls.capture=null;open('keys',selection);return;}
   if(page==='sound'){open('settings',soundIndex);return;}
   if(page==='keys'||page==='pad'){open('settings',bindingsIndex);return;}
   const confirming=page==='confirm';
   page=null;controls.releaseHeld();$('panel').hidden=true;document.body.classList.remove('open');
   if(!confirming)save();
   if(document.body.classList.contains('playing'))lock();else select(0);
 }
 function redraw(){
   if(page!=='map')return;
   const eye=game.pose();
   const canvas=$('field') as HTMLCanvasElement;
   game.chart(canvas,eye,wide?null:cursor,game.sun());
   if(wide)return;
   $('district').textContent=tr(o.lang,locality(cursor).name);
   $('range').textContent=distance(gap(cursor,eye));
 }
 // Confirm a moved cursor rather than the first town in the list.
 function moved(scroll=true){
   if(selection!==cursorAction)select(cursorAction,scroll);
   redraw();
 }
 function detail({s,z}:Point){
   wide=false;cursor.s=s;cursor.z=z;
   open('map',cursorAction);
 }
 function zoom(step:number){changeScale(cursor,step);redraw();}
 function fly(point:Point|View){game.fly('pitch' in point?point:{s:point.s,z:point.z});close();}
 function flyHere(){fly(cursor);}
 function pin(name:string,p:Point & {h?:number}){
   const {s,z}=p;
   book.pin=book.sightings.some(mark=>mark===p)?{name,s,z,h:p.h}:{name,s,z};
   close();signal(formatPinSet(o.lang,name));
 }
 function pinHere(){pin(locality(cursor).name,cursor);}
 let bindingsIndex=0,soundIndex=0;
 // The button order is the navigation order for mouse, keyboard and pad.
 const actions:Array<(direction:Direction)=>void>=[];
 const button:MenuButton=(name,fn,value='',cls='')=>{
   actions.push(fn);
   return `<button class="${cls}">${name}${value?`<span>${value}</span>`:''}</button>`;
 };
 const list=(content:string)=>`<div class="ledger">${content}</div>`;
 function open(next:Sheet,which=0){
   const flying=game.flying();
   const first=next!==page;
   if(!page){document.exitPointerLock?.();controls.releaseHeld();}
   page=next;stage.dataset.sheet=next;document.body.classList.add('open');$('panel').hidden=false;
   actions.length=0;
   if(first){controls.capture=null;$('panel').scrollTop=0;}
   const t=(s:string)=>tr(o.lang,s);
   const playing=document.body.classList.contains('playing');
   const tabs=[['break',t('Pause')],['map',t('Map')],['journal',t('Journal')],['settings',t('Settings')]] as const;
   let html=playing&&(page==='map'||page==='journal')?'<nav>'+tabs.map(([p,name])=>button(name,()=>open(p),'',next===p?'active':'')).join('')+'</nav>':'';
   const firstItem=html?tabs.length:0;
   const exit=()=>button(t(playing?'Resume':'Back'),close);
   if(page==='break'){
     let rows=exit()+button(t('Map'),()=>open('map'),controls.name('atlas'))+
       button(t('Journal'),()=>open('journal'))+
       button(t('Settings'),()=>open('settings'))+
       button(t(flying?'Exit flight here':'Free flight'),switchFlight,controls.name('survey'));
     if(!flying)rows+=button(t('Return to safe ground'),()=>{restore();close();})+
       button(t('Save & quit'),()=>{save();document.body.classList.remove('playing');applyTitleLang(o.lang,true);$('new-game').hidden=false;close();})+
       button(t('Start over…'),()=>open('confirm'));
     html+=`<h2>${t(flying?'Free flight':'Paused')}</h2>`+list(rows);
   }else if(page==='confirm'){
     const cancel=()=>playing?open('break'):close();
     html+=`<h2>${t('Replace this save?')}</h2><footer>${button(t('Cancel'),cancel)}${button(t('Start new game'),()=>{
       document.body.classList.remove('playing');
       close();game.restart();
     })}</footer>`;
   }else if(page==='sound'){
     const rows=preferenceRows(o,button,()=>{savePreferences();open('sound',selection);},true);
     html+=`<h2>${t('Sound')}</h2>`+list(rows)+`<footer>${button(t('Back'),close)}${button(t('Reset sound'),()=>{
       Object.assign(o,soundDefaults);savePreferences();open('sound');
     })}</footer>`;
   }else if(page==='settings'){
     const syncTitle=()=>applyTitleLang(o.lang,book.duration>0||!!book.rest);
     const rows=preferenceRows(o,button,()=>{savePreferences();syncTitle();open('settings',selection);});
     soundIndex=actions.length;
     const sound=button(t('Sound'),()=>open('sound'),'›');
     bindingsIndex=actions.length;
     html+=`<h2>${t('Settings')}</h2>`+list(rows+sound+button(t('Controls'),()=>open(controls.pad?'pad':'keys'),'›'))+
       `<footer>${exit()}${button(t('Restore defaults'),()=>{Object.assign(o,defaults());savePreferences();syncTitle();open('settings');})}</footer>`;
   }else if(page==='keys'||page==='pad'){
     const pad=page==='pad';
     html+=`<h2>${t('Controls')}</h2><nav>${button(t('Keyboard'),()=>open('keys'),'',pad?'':'active')}${button(t('Xbox'),()=>open('pad'),'',pad?'active':'')}</nav>`;
     html+=bindings(controls,pad,button,()=>open('keys',selection));
     const back=button(t('Back'),close);
     const reset=pad?'':button(t('Reset keys'),()=>{
       controls.capture=null;o.bind=defaults().bind;savePreferences();open('keys',2);
     });
     html+=`<footer>${back}${reset}</footer>`;
     if(first)which=pad?1:2;
   }else if(page==='map'){
     const eye=game.pose();
     if(first){cursor.s=eye.s;cursor.z=eye.z;wide=false;}
     const target=book.pin;
     const current=target?button(t('Show pin'),()=>detail(target),target.h===undefined?distance(gap(target,eye)):''):'';
     const arrivals=flying?[...skyStations.map(({arrival,name})=>({...arrival,name})),{...houseApproach,name:house.name}]:[];
     const places=[...seats,...arrivals,...book.sightings].map(p=>button(t(p.name),()=>flying?fly(p):pin(p.name,p),book.sightings.includes(p)?'':distance(gap(p,eye))));
     const bar=wide?'':`<div class="chartbar"><span id="district"></span><span id="range"></span>`+
       button('−',()=>zoom(-1),'','zoom')+button('+',()=>zoom(1),'','zoom')+'</div>';
     if(!first&&!which)which=actions.length;
     let footer=button(t(wide?'Detail':'Whole ring'),()=>{wide=!wide;open('map');});
     if(!wide){
       footer+=button(t('Fly here'),flyHere)+button(t('Pin centre'),pinHere);
       cursorAction=actions.indexOf(flying?flyHere:pinHere);
     }
     footer+=button(t('Opposite shore'),()=>detail({s:wrap(cursor.s+CIRC/2),z:cursor.z}));
     footer+=button(t('Centre'),()=>detail(eye));
     if(book.pin)footer+=button(t('Clear pin'),()=>{book.pin=null;close();});
     html+=`<div class="spread"><canvas class="map" id="field" aria-label="${t('Field map')}"></canvas>`+
       list(current+places.join(''))+bar+'</div><footer>'+footer+exit()+'</footer>';
     if(first)which=firstItem;
   }else if(page==='journal'){
     const entries=questEntries(book.ink,o.lang);
     const body=entries.length?list(entries.map(e=>{
       const badge=t(e.status==='done'?'Completed':'Active');
       const note=e.note?`<blockquote style="margin:.65em 0 .1em;padding:.6em .95em;border-left:2px solid var(--brass);color:var(--linen);font-style:italic;line-height:1.5;font-size:.9em;background:#0a181c77">${esc(e.note)}</blockquote>`:'';
       return `<article style="padding-block:.72em;border-bottom:1px solid #eadcb52b">`+
         `<div style="display:flex;justify-content:space-between;gap:1em;align-items:baseline">`+
         `<strong style="font-weight:600;color:var(--linen)">${esc(e.title)}</strong>`+
         `<span style="color:${e.status==='done'?'var(--paper)':'var(--brass)'};font-size:.86em;white-space:nowrap">${esc(badge)}</span></div>`+
         `<p style="margin:.35em 0 0;color:var(--paper);font-size:.92em;line-height:1.45">${esc(e.summary)}</p>${note}</article>`;
     }).join('')):`<aside>${esc(t('No field notes yet. Speak with Bellhaven folk to pick up errands and leads.'))}</aside>`;
     html+=`<h2>${t('Journal')}</h2>${body}<footer>${exit()}${button(t('Map'),()=>open('map'))}</footer>`;
     if(first)which=firstItem;
   }
   stage.innerHTML=html;
   nav().forEach((el,index)=>{
     el.onclick=e=>{
       select(index,false);signal('turn');
       const value=el.querySelector('span');
       // The chevrons step without wrapping. A row click still cycles.
       const bounds=value?.getBoundingClientRect();
       const side=bounds&&el.classList.contains('adjust')&&e.detail&&e.clientX>=bounds.left
         ?(e.clientX-bounds.left<bounds.width/2?-1:1):0;
       actions[index](side);
     };
   });
   if(page==='map'){
     redraw();
     const canvas=$('field') as HTMLCanvasElement;
     mapPointer(canvas,cursor,()=>moved(false),wide?point=>{
       cursor.level=Math.min(cursor.level,2);detail(point);
     }:undefined);
   }
   select(which);
 }
 function vertical(direction:-1|1){
   // On a short screen the read-only controller table can run off the page.
   // Traverse it a half-screen at a time before selecting the footer.
   if(page==='pad'){
     const panel=$('panel');
     const remaining=direction>0?panel.scrollHeight-panel.clientHeight-panel.scrollTop:panel.scrollTop;
     if(remaining>1&&selection===1){panel.scrollTop+=direction*panel.clientHeight*.52;return;}
   }
   select(selection+direction);
 }
 function lateral(direction:-1|1){
   const el=nav()[selection];
   if(el?.classList.contains('adjust')){signal('turn');actions[selection](direction);}
   else select(selection+direction);
 }

 function padFrame(edges:boolean[],dt:number){
   if(!page&&document.body.classList.contains('playing'))return;
   if(controls.capture){if(edges[1]||edges[9])close();return;}
   if(edges[12])vertical(-1);else if(edges[13])vertical(1);
   else if(edges[14])lateral(-1);else if(edges[15])lateral(1);
   if(edges[0])nav()[selection]?.click();
   if(edges[1]&&page){close();return;}
   if(page&&edges[9])close();else if(edges[8]){if(page==='map')close();else if(document.body.classList.contains('playing'))open('map');}
   if(page==='map'&&!wide){
     if(edges[mapPad.mark]){pinHere();return;}
     if(edges[mapPad.survey]){flyHere();return;}
     if(edges[mapPad.out]||edges[mapPad.in])zoom(edges[mapPad.in]?1:-1);
     const {moveX,moveY}=controls.movement();
     if(moveX||moveY){
       panMap(cursor,moveX,moveY,dt);moved();
     }
   }
 }
 function key(code:string){
   if(controls.capture){controls.keyboard(code,true);savePreferences();open('keys',selection);return;}
   if(code==='Escape'||code===o.bind.menu||(page==='map'&&code===o.bind.atlas)){if(page)close();return;}
   if(page==='break'&&code===o.bind.atlas){open('map');return;}
   if(page==='break'&&code===o.bind.survey){switchFlight();return;}
   if(page==='map'&&!wide){
     if(code===o.bind.in||code===o.bind.out){zoom(code===o.bind.in?1:-1);return;}
     if(code===o.bind.mark){pinHere();return;}
     if(code===o.bind.survey){flyHere();return;}
   }
   if(code==='ArrowUp')vertical(-1);
   else if(code==='ArrowDown')vertical(1);
   else if(code==='ArrowLeft')lateral(-1);
   else if(code==='ArrowRight')lateral(1);
   else if(code==='Enter'||code==='Space'||code===o.bind.use)nav()[selection]?.click();
   else if(page==='map')controls.keyboard(code,true);
 }
 return {open,close,key,padFrame,get active(){return !!page;},get page(){return page;}};
}
