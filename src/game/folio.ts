import { clearJourney } from './shelf.ts';
import { type Pose,type RecordBook,type Stop,type Reading,objective,prologue,has,matched,households,trace,traced,reflections,recollection } from './journey.ts';
import { Controls,actions,labels,shortKey,defaults } from './controls.ts';
import { seats,wrap,gap } from '../ring/country.ts';
import { HW } from '../ring/const.ts';
import { circuit,pairedPage,surveySheet } from './palimpsest.ts';
import { drawMap,relief } from './atlas.ts';
import type { WorldData } from '../ring/field.ts';
export const $=(id:string)=>document.getElementById(id)!;
export const distance=(d:number)=>d>999?`${(d/1000).toFixed(1)} km`:`${Math.round(d)} m`;
type Sheet='map'|'journal'|'settings'|'read'|'break'|'confirm';
export function folio(world:WorldData,book:RecordBook,controls:Controls,pose:Pose,stops:Stop[],
 getSun:()=>number,save:()=>void,restore:()=>void,lock:()=>void,signal:(s:string)=>void){
 const stage=$('page'),o=controls.opts;
 let page:Sheet|null=null,old=false,wide=false,selection=0,back:Sheet|null=null,showing:Reading|null=null;
 let returnIndex=0,rest:(()=>void)|undefined;
 const cursor={s:pose.s,z:pose.z},layers:HTMLCanvasElement[]=[];
 function nav(){return Array.from((page?stage:$('entries')).querySelectorAll('button'));}
 function select(n:number){const list=nav();if(!list.length)return;selection=(n+list.length)%list.length;list.forEach((p,i)=>p.classList.toggle('selected',i===selection));list[selection].scrollIntoView({block:'nearest'});}
 function close(){
   if(controls.capture){controls.capture=null;open('settings',selection);return;}
   if(back&&page==='read'){const last=back;back=null;open(last,returnIndex);return;}
   page=null;back=null;controls.clear();$('panel').hidden=true;document.body.classList.remove('open');
   save();if(document.body.classList.contains('playing'))lock();else select(0);
 }
 function read(r:Reading,from:Sheet|null=null,onRest?:()=>void){
   returnIndex=selection;showing=r;back=from;rest=onRest;open('read');
 }
 function redraw(){
   if(page!=='map')return;
   const canvas=$('field') as HTMLCanvasElement;
   const base=layers[+old]??(layers[+old]=relief(world,old));
   if(wide){circuit(canvas,base,book,pose,old,getSun());$('range').textContent='Both roads from the harbor to the high lake  ·  12 km each';return;}
   drawMap(canvas,base,book,pose,stops,cursor,old,getSun());
   $('range').textContent=`${distance(gap(cursor,pose))} from Maren  ·  ${old?'Expedition sheet':'Present day'}`;
 }
 function transfer(){
   if(!trace(book))return;save();
   read({by:'Linden   /   The new shore',title:'A line through a town',plate:'linden',body:'The water crosses the square between the well and the turn. Three lanes are still dry. The fourth runs under the lake.\n\nI know their order. It is the walk from the well at Bellhaven to the guesthouse.',aside:'Hang both sheets above the desk in the Linden Guesthouse.'});
 }
 const action=new Map<string,()=>void>();
 const button=(name:string,fn:()=>void,value='',cls='')=>{const id='item'+action.size;action.set(id,fn);return `<button id="${id}" class="${cls}">${name}${value?`<span>${value}</span>`:''}</button>`;};
 const list=(content:string)=>`<div class="ledger">${content}</div>`;
 function open(next:Sheet,which=0){
   const first=next!==page;
   if(!page){document.exitPointerLock?.();controls.clear();}
   if(next!=='read')back=null;
   page=next;document.body.classList.add('open');$('panel').hidden=false;
   action.clear();
   const playing=document.body.classList.contains('playing');
   let html=playing&&page!=='read'&&page!=='confirm'?'<nav>'+([['break','Journey'],['map','Atlas'],['journal','Journal'],['settings','Controls']] as const).map(([p,name])=>button(name,()=>open(p),'',next===p?'active':'')).join('')+'</nav>':'';
   const exit=()=>button(playing?'Return to the ring':'Back to title',close);
   if(page==='break'){
     html+=`<h2>On the road</h2><p>${objective(book)}</p><div class="pageBreak"></div>`+list(exit()+button('Field atlas',()=>open('map'))+button('Journal',()=>open('journal'))+button('Settings & controls',()=>open('settings'))+button('Return to safe ground',()=>{restore();close();})+button('Save and return to title',()=>{save();document.body.classList.remove('playing');$('begin').textContent='Continue journey';close();})+button('Start over…',()=>open('confirm')));which=4;
   }else if(page==='confirm'){
     html+=`<small>Start over</small><h2>Clear this journey?</h2><p>This removes the local chart, travel notes and last resting place.</p><footer>${button('Keep my journey',()=>open('break'))}${button('Clear and restart',()=>{clearJourney();location.reload();})}</footer>`;
   }else if(page==='read'){
     const q=showing!;
     const plate=q.plate,canTrace=plate==='linden'&&matched(book)&&!traced(book);
     const art=plate?`<canvas id="evidence" class="map"></canvas>`:'';
     html+=`<section class="${plate?'illustrated':''}"><article><small>${q.by}</small><h2>${q.title}</h2><div class="pageBreak"></div><p>${q.body}</p><aside>${q.aside??''}</aside></article>${art}</section><footer>${button(back?'Back':'Continue',close)}${rest?button('Rest until morning',()=>{rest?.();close();}):''}${canTrace?button('Trace the shoreline',transfer):''}${plate==='pair'?button('Open journal',()=>open('journal')):''}</footer>`;
   }else if(page==='settings'){
     const adjust=(name:string,fn:()=>void,v:string)=>button(name,()=>{fn();open('settings',selection);},v);
     const flag=(k:'captions'|'guided'|'motion',str:string)=>adjust(str,()=>{o[k]=!o[k];},o[k]?'On':'Off');
     const scale=(k:'volume'|'music',label:string)=>adjust(label,()=>{o[k]=(Math.round(o[k]*10)+1)%11/10;save();},Math.round(o[k]*100)+'%');
     html+=`<h2>Settings & controls</h2><div class="controls">`+list(
       scale('volume','Master volume')+scale('music','Music')+adjust('Look speed',()=>{o.sensitivity=o.sensitivity>=2?.4:+(o.sensitivity+.2).toFixed(1);},o.sensitivity.toFixed(1)+'×')+flag('motion','Camera motion')+flag('guided','Trail guidance')+flag('captions','Sound captions')+button('Restore defaults',()=>{Object.assign(o,defaults());open('settings');})
     )+list(actions.map(a=>button(labels[a],()=>{controls.capture=a;open('settings',selection);},controls.capture===a?'Press a key…':shortKey(o.bind[a]))).join(''))+`<div><small>Xbox controller</small><aside>Left stick · Move<br>Right stick · Look<br>A · Jump, surface, brake<br>B · Dive, let go, back<br>X · Interact<br>Y · Open / fold wing<br>LB · Grip slope　RB · Sight<br>LT · Walk　RT · Sprint<br>View · Atlas　Menu · Pause<br>Press sticks · Guidance / journal<br>D-pad · Zoom / menu selection</aside><div class="legend">Select a keyboard action to change its key. Drag or use the mouse to look. Scroll to zoom.</div></div></div><footer>${exit()}</footer>`;
   }else if(page==='map'){
     if(first){cursor.s=pose.s;cursor.z=pose.z;}
     const pin=(name:string,s:number,z:number)=>{book.pin={name,s,z};close();signal('Pin set  ·  '+name);};
     const links=[...seats,...stops.filter(p=>(has(book,p.id)||book.heard.includes(p.id)||['roll','wing','house0'].includes(p.id))&&!p.id.startsWith('talk')),...book.sightings];
     html+=`<h2>Field atlas</h2><div class="spread"><div><canvas class="map" id="field"></canvas><div id="range" class="muted"></div><div class="legend">Dotted ink · travelled　 Ochre · road　 Shaded land · night<br>Click to centre, or pan with the left stick / WASD. Select a name to set a bearing.</div></div>`+list(links.map(p=>button(p.name,()=>pin(p.name,p.s,p.z),distance(gap(p,pose)))).join(''))+'</div>'+
       `<footer>${button(wide?'Field detail':'Whole circuit',()=>{wide=!wide;open('map',selection);})}${wide?'':button('Pin centre',()=>pin('Map mark',cursor.s,cursor.z))}${button('Opposite shore',()=>{wide=false;cursor.s=wrap(cursor.s+12000);open('map',selection);})}${button(old?'Present day':'Original chart',()=>{old=!old;open('map',selection);})}${button('Find Maren',()=>{wide=false;cursor.s=pose.s;cursor.z=pose.z;open('map',selection);})}${button('Clear pin',()=>{book.pin=null;close();})}${exit()}</footer>`;
     if(first)which=4;
   }else{
     const bound=has(book,'bound');
     const notes=reflections(book),hasMap=has(book,'house5'),canTrace=matched(book)&&!traced(book);
     const rows=book.ink.slice().reverse().map(id=>stops.find(q=>q.id===id)).filter((q):q is Stop=>!!q);
     const contents=(canTrace?button('Trace the shoreline',transfer):'')+
       (bound?button('The last page',()=>read({by:'Bellhaven   /   The two shores',plate:'pair',title:'A drawing in two hands',body:'I have put the two sheets together, Elin. There was room for the town.'},'journal')):'')+
       notes.map(n=>button(n.title,()=>read(n,'journal'),'Margin')).join('')+
       button('Before the descent',()=>read(prologue,'journal'))+
       rows.map(q=>button(q.story.title,()=>read({...recollection(book,q),plate:hasMap&&['house5','well','bend'].includes(q.id)?'linden':undefined},'journal'))).join('');
     html+=`<h2>${bound?'The two shores':'A drawing in two hands'}</h2><div class="spread"><div>${bound?'<canvas id="paired" class="map"></canvas>':`<small>The survey</small><p>${objective(book)}</p>${hasMap?'<canvas id="tracing" class="map"></canvas>':`<div class="pageBreak"></div><p>${prologue.body}</p>`}`}<aside>${bound?(households(book)?'Six names restored from the kitchen roll.':'The six missing names can still be restored.'):(canTrace?'Two fixed points. Trace the shore on your copy of the register.':'Sightings stay in the atlas. New connections appear in the margin.')}</aside></div>`+list(contents)+`</div><footer>${button('Field atlas',()=>open('map'))}${exit()}</footer>`;which=which||4;
   }
   stage.innerHTML=html;
   for(const [id,fn] of action.entries())$(id).onclick=()=>{selection=nav().indexOf($(id) as HTMLButtonElement);signal('turn');fn();};
   if(page==='map'){
     redraw();$('field').onclick=e=>{if(wide){const r=$('field').getBoundingClientRect();const dir=e.clientY-r.y<r.height/2?1:-1;cursor.s=wrap(1500+dir*12000*Math.min(1,Math.max(0,((e.clientX-r.x)/r.width*1536-98)/1340)));wide=false;open('map',4);return;}const r=$('field').getBoundingClientRect();cursor.s=wrap(cursor.s+(e.clientX-r.x-r.width/2)/r.width*5400);cursor.z=((e.clientY-r.y)/r.height-.5)*2*HW;redraw();};
   }
   const art=$('evidence') as HTMLCanvasElement|null;
   if(art&&showing){
     if(showing.plate==='original')circuit(art,layers[1]??(layers[1]=relief(world,true)),book,pose,true,getSun());
     if(showing.plate==='pair')pairedPage(art,book);
     if(showing.plate==='linden')surveySheet(art,book,traced(book));
   }
   if($('tracing'))surveySheet($('tracing') as HTMLCanvasElement,book,traced(book));
   if($('paired'))pairedPage($('paired') as HTMLCanvasElement,book);
   select(which);
 }
 let mapTick=0;
 function padFrame(edges:boolean[],dt:number){
   if(!page&&document.body.classList.contains('playing'))return;
   if(controls.capture){if(edges[1]||edges[9])close();return;}
   if(edges[12]||edges[14])select(selection-1);if(edges[13]||edges[15])select(selection+1);
   if(edges[0])nav()[selection]?.click();
   if(edges[1]&&page){close();return;}
   if(edges[11]&&page==='journal'){close();return;}
   if(page&&edges[9])close();else if(edges[8]){if(page==='map')close();else if(document.body.classList.contains('playing'))open('map');}
   if(page==='map'&&!wide){
     const {moveX,moveY}=controls.movement();if(moveX||moveY){mapTick+=dt;cursor.s=wrap(cursor.s+moveX*dt*2600);cursor.z=Math.max(-HW,Math.min(HW,cursor.z-moveY*dt*1350));if(mapTick>.044){mapTick=0;redraw();}}
   }
 }
 function key(code:string){
   if(controls.capture){controls.keyboard(code,true);open('settings',selection);return;}
   if(code==='Escape'||code===o.bind.menu||(page==='map'&&code===o.bind.atlas)||(page==='journal'&&code===o.bind.journal)){if(page)close();return;}
   if(code==='ArrowUp'||code==='ArrowLeft')select(selection-1);
   else if(code==='ArrowDown'||code==='ArrowRight')select(selection+1);
   else if(code==='Enter'||code==='Space'||code===o.bind.use)nav()[selection]?.click();
   else controls.keyboard(code,true);
 }
 return {open,read,close,key,padFrame,get active(){return !!page;},get page(){return page;}};
}
