import { type Pose,type RecordBook,type Stop,type Reading,objective,prologue,has,matched,households } from './journey.ts';
import { Controls,actions,labels,shortKey,defaults } from './controls.ts';
import { seats,wrap,gap } from '../ring/country.ts';
import { HW } from '../ring/const.ts';
import { drawMap,pairedPage,relief } from './atlas.ts';
import type { WorldData } from '../ring/field.ts';
export const $=(id:string)=>document.getElementById(id)!;
export const distance=(d:number)=>d>999?`${(d/1000).toFixed(1)} km`:`${Math.round(d)} m`;
type Sheet='map'|'journal'|'settings'|'read'|'break'|'confirm';
export function folio(world:WorldData,book:RecordBook,controls:Controls,pose:Pose,stops:Stop[],
 getSun:()=>number,save:()=>void,restore:()=>void,lock:()=>void,signal:(s:string)=>void){
 const stage=$('page'),o=controls.opts;
 let page:Sheet|null=null,old=false,selection=0,back:Sheet|null=null,showing:Reading|null=null;
 const cursor={s:pose.s,z:pose.z},layers:HTMLCanvasElement[]=[];
 function nav(){return Array.from((page?stage:$('entries')).querySelectorAll('button'));}
 function select(n:number){const list=nav();if(!list.length)return;selection=(n+list.length)%list.length;list.forEach((p,i)=>p.classList.toggle('selected',i===selection));list[selection].scrollIntoView({block:'nearest'});}
 function close(){
   if(controls.capture){controls.capture=null;open('settings',selection);return;}
   if(back&&page==='read'){const last=back;back=null;open(last);return;}
   page=null;back=null;controls.clear();$('panel').hidden=true;document.body.classList.remove('open');
   save();if(document.body.classList.contains('playing'))lock();else select(0);
 }
 function read(r:Reading,from:Sheet|null=null){showing=r;back=from;open('read');}
 function redraw(){
   if(page!=='map')return;
   const canvas=$('field') as HTMLCanvasElement;
   const base=layers[+old]??(layers[+old]=relief(world,old));
   drawMap(canvas,base,book,pose,stops,cursor,old,getSun());
   $('range').textContent=`${distance(gap(cursor,pose))} from Maren  ·  ${old?'Expedition sheet':'Present day'}`;
 }
 const action=new Map<string,()=>void>();
 const button=(name:string,fn:()=>void,value='',cls='')=>{const id='item'+action.size;action.set(id,fn);return `<button id="${id}" class="${cls}">${name}${value?`<span>${value}</span>`:''}</button>`;};
 const list=(content:string)=>`<div class="ledger">${content}</div>`;
 function open(next:Sheet,which=0){
   const first=next!==page;
   if(!page){document.exitPointerLock?.();controls.clear();}
   page=next;document.body.classList.add('open');$('panel').hidden=false;
   action.clear();
   const playing=document.body.classList.contains('playing');
   let html=playing&&page!=='read'&&page!=='confirm'?'<nav>'+([['break','Journey'],['map','Atlas'],['journal','Journal'],['settings','Controls']] as const).map(([p,name])=>button(name,()=>open(p),'',next===p?'active':'')).join('')+'</nav>':'';
   const exit=()=>button(playing?'Return to the ring':'Back to title',close);
   if(page==='break'){
     html+=`<h2>On the road</h2><p>${objective(book)}</p><div class="pageBreak"></div>`+list(exit()+button('Field atlas',()=>open('map'))+button('Journal',()=>open('journal'))+button('Settings & controls',()=>open('settings'))+button('Return to safe ground',()=>{restore();close();})+button('Save and return to title',()=>{document.body.classList.remove('playing');$('begin').textContent='Continue journey';close();})+button('Start over…',()=>open('confirm')));which=4;
   }else if(page==='confirm'){
     html+=`<small>Start over</small><h2>Clear this journey?</h2><p>This removes the local chart, travel notes and last resting place.</p><footer>${button('Keep my journey',()=>open('break'))}${button('Clear and restart',()=>{localStorage.removeItem('ringworld.two-shores.3');location.reload();})}</footer>`;
   }else if(page==='read'){
     const q=showing!;
     html+=`<article><small>${q.by}</small><h2>${q.title}</h2><div class="pageBreak"></div><p>${q.body}</p><aside>${q.aside??''}</aside></article><footer>${button(back?'Back':'Continue',close)}${q.title===prologue.title&&has(book,'bound')?button('See the paired drawing',()=>open('journal')):''}</footer>`;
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
     const links=[...seats,...stops.filter(p=>(has(book,p.id)||book.heard.includes(p.id)||['wing','roll','well','bend','house5','house0'].includes(p.id))&&!p.id.startsWith('talk')),...book.sightings];
     html+=`<h2>Field atlas</h2><div class="spread"><div><canvas class="map" id="field"></canvas><div id="range" class="muted"></div><div class="legend">Dotted ink · travelled　 Ochre · road　 Shaded land · night<br>Click to centre, or pan with the left stick / WASD. Select a name to set a bearing.</div></div>`+list(links.map(p=>button(p.name,()=>pin(p.name,p.s,p.z),distance(gap(p,pose)))).join(''))+'</div>'+
       `<footer>${button('Pin centre',()=>pin('Map mark',cursor.s,cursor.z))}${button('Opposite shore',()=>{cursor.s=wrap(cursor.s+12000);redraw();})}${button(old?'Present day':'Original chart',()=>{old=!old;open('map',selection);})}${button('Find Maren',()=>{cursor.s=pose.s;cursor.z=pose.z;redraw();})}${button('Clear pin',()=>{book.pin=null;close();})}${exit()}</footer>`;
     if(first)which=4;
   }else{
     const bound=has(book,'bound');
     const rows=book.ink.slice().reverse().map(id=>stops.find(q=>q.id===id)).filter((q):q is Stop=>!!q);
     html+=`<h2>${bound?'The two shores':'A drawing in two hands'}</h2><div class="spread"><div>${bound?'<canvas id="paired" class="map"></canvas>':`<small>The survey</small><p>${objective(book)}</p><div class="pageBreak"></div><p>${prologue.body}</p>`}<aside>${bound?(households(book)?'Six names restored from the kitchen roll.':'The six missing names can still be restored.'):(matched(book)?'The well and the turn fit the same drawing.':'Sightings stay in the atlas. Conversations and field notes are kept here.')}</aside></div>`+list(button('Before the descent',()=>read(prologue,'journal'))+rows.map(q=>button(q.story.title,()=>read(q.story,'journal'))).join(''))+`</div><footer>${button('Field atlas',()=>open('map'))}${exit()}</footer>`;which=4;
   }
   stage.innerHTML=html;
   for(const [id,fn] of action.entries())$(id).onclick=()=>{selection=nav().indexOf($(id) as HTMLButtonElement);signal('turn');fn();};
   if(page==='map'){
     redraw();$('field').onclick=e=>{const r=$('field').getBoundingClientRect();cursor.s=wrap(cursor.s+(e.clientX-r.x-r.width/2)/r.width*5400);cursor.z=((e.clientY-r.y)/r.height-.5)*2*HW;redraw();};
   }
   if($('paired'))pairedPage($('paired') as HTMLCanvasElement,book);
   select(which);
 }
 let mapTick=0;
 function padFrame(edges:boolean[],dt:number){
   if(!page&&document.body.classList.contains('playing'))return;
   if(edges[12]||edges[14])select(selection-1);if(edges[13]||edges[15])select(selection+1);
   if(edges[0])nav()[selection]?.click();
   if(edges[1]&&page)close();
   if(page&&edges[9])close();else if(edges[8]){if(page==='map')close();else if(document.body.classList.contains('playing'))open('map');}
   if(page==='map'){
     const {moveX,moveY}=controls.movement();if(moveX||moveY){mapTick+=dt;cursor.s=wrap(cursor.s+moveX*dt*2600);cursor.z=Math.max(-HW,Math.min(HW,cursor.z-moveY*dt*1350));if(mapTick>.044){mapTick=0;redraw();}}
   }
 }
 function key(code:string){
   if(controls.capture){controls.keyboard(code,true);open('settings',selection);return;}
   if(code==='Escape'||code==='Tab'||(page==='map'&&code===o.bind.atlas)||(page==='journal'&&code===o.bind.journal)){if(page)close();return;}
   if(code==='ArrowUp'||code==='ArrowLeft')select(selection-1);
   else if(code==='ArrowDown'||code==='ArrowRight')select(selection+1);
   else if(code==='Enter'||code==='Space'||code===o.bind.use)nav()[selection]?.click();
   else controls.keyboard(code,true);
 }
 return {open,read,close,key,padFrame,get active(){return !!page;},get page(){return page;}};
}
