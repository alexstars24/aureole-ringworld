import { clearJourney } from './shelf.ts';
import { type Point,type Pose,type RecordBook } from './journey.ts';
import { Controls,defaults } from './controls.ts';
import { preferenceRows, bindings, type Direction, type MenuButton } from '../ui/preferences.ts';
import { seats,wrap,gap } from '../ring/country.ts';
import { HW } from '../ring/const.ts';
import { circuit } from './palimpsest.ts';
import { drawMap,relief } from './atlas.ts';
import type { WorldData } from '../ring/field.ts';
import { $,distance } from '../ui/hud.ts';
type Sheet='map'|'settings'|'break'|'confirm'|'keys'|'pad';
export function folio(world:WorldData,book:RecordBook,controls:Controls,pose:Pose,
 getSun:()=>number,save:()=>void,restore:()=>void,lock:()=>void,signal:(s:string)=>void,
 survey:{eye:()=>Pose|null;fly:(point?:Point)=>void;leave:()=>void}){
 const stage=$('page'),o=controls.opts;
 let page:Sheet|null=null,wide=false,selection=0;
 const cursor={s:pose.s,z:pose.z},layers:HTMLCanvasElement[]=[];
 function nav(){return Array.from((page?stage:$('entries')).querySelectorAll('button'));}
 function select(n:number){const list=nav();if(!list.length)return;selection=(n+list.length)%list.length;list.forEach((p,i)=>p.classList.toggle('selected',i===selection));list[selection].scrollIntoView({block:'nearest'});}
 function close(){
   if(controls.capture){controls.capture=null;open('keys',selection);return;}
   if(page==='keys'||page==='pad'){open('settings',bindingsIndex);return;}
   page=null;controls.releaseFlight();$('panel').hidden=true;document.body.classList.remove('open');
   save();if(document.body.classList.contains('playing'))lock();else select(0);
 }
 function redraw(){
   if(page!=='map')return;
   const eye=survey.eye()??pose;
   const canvas=$('field') as HTMLCanvasElement;
   const base=layers[0]??(layers[0]=relief(world));
   if(wide){circuit(canvas,base,book,eye,false,getSun());$('range').textContent='';return;}
   drawMap(canvas,base,book,eye,[],cursor,false,getSun());
   $('range').textContent=distance(gap(cursor,eye));
 }
 let bindingsIndex=0;
 const action=new Map<string,(direction:Direction)=>void>();
 const button:MenuButton=(name,fn,value='',cls='')=>{const id='item'+action.size;action.set(id,fn);return `<button id="${id}" class="${cls}">${name}${value?`<span>${value}</span>`:''}</button>`;};
 const list=(content:string)=>`<div class="ledger">${content}</div>`;
 function open(next:Sheet,which=0){
   const flying=survey.eye();
   const first=next!==page;
   const fly=(point?:Point)=>{survey.fly(point);close();};
   const resumeJourney=()=>{survey.leave();close();};
   if(!page){document.exitPointerLock?.();controls.clear();}
   page=next;stage.dataset.sheet=next;document.body.classList.add('open');$('panel').hidden=false;
   action.clear();
   if(first){controls.capture=null;$('panel').scrollTop=0;}
   const playing=document.body.classList.contains('playing');
   const tabs=[['break','Pause'],['map','Map'],['settings','Settings']] as const;
   let html=playing&&page==='map'?'<nav>'+tabs.map(([p,name])=>button(name,()=>open(p),'',next===p?'active':'')).join('')+'</nav>':'';
   const firstItem=html?tabs.length:0;
   const exit=()=>button(playing?'Resume':'Back',close);
   if(page==='break'&&flying){
     const key=(a:Parameters<Controls['name']>[0])=>controls.name(a);
     html+=`<h2>Free flight</h2>`+
       list(exit()+button('Map',()=>open('map'),key('atlas'))+button('Settings',()=>open('settings'))+button('Exit flight here',resumeJourney,key('survey')));
   }else if(page==='break'){
     html+=`<h2>Paused</h2>`+list(exit()+button('Map',()=>open('map'),controls.name('atlas'))+
       button('Settings',()=>open('settings'))+button('Free flight',()=>fly(),controls.name('survey'))+
       button('Return to safe ground',()=>{restore();close();})+
       button('Save & quit',()=>{save();document.body.classList.remove('playing');$('begin').textContent='Continue';close();})+
       button('Start over…',()=>open('confirm')));
   }else if(page==='confirm'){
     html+=`<h2>Delete this save?</h2><footer>${button('Cancel',()=>open('break'))}${button('Delete & restart',()=>{clearJourney(book);location.reload();})}</footer>`;
   }else if(page==='settings'){
     const rows=preferenceRows(o,button,()=>{save();open('settings',selection);});
     bindingsIndex=action.size;
     html+=`<h2>Settings</h2>`+list(rows+button('Controls',()=>open(controls.pad?'pad':'keys'),'›'))+
       `<footer>${exit()}${button('Restore defaults',()=>{Object.assign(o,defaults());save();open('settings');})}</footer>`;
   }else if(page==='keys'||page==='pad'){
     const pad=page==='pad';
     html+=`<h2>Controls</h2><nav>${button('Keyboard',()=>open('keys'),'',pad?'':'active')}${button('Xbox',()=>open('pad'),'',pad?'active':'')}</nav>`;
     html+=bindings(controls,pad,button,()=>open('keys',selection));
     html+=`<footer>${button('Back',close)}</footer>`;
     if(first)which=pad?1:2;
   }else if(page==='map'){
     const eye=flying??pose;
     if(first){cursor.s=eye.s;cursor.z=eye.z;}
     const pin=(name:string,s:number,z:number)=>{book.pin={name,s,z};close();signal('Pin set  ·  '+name);};
     const links=[...seats,...book.sightings];
     html+=`<div class="spread"><div><canvas class="map" id="field"></canvas><div id="range" class="muted"></div></div>`+
       list(links.map(p=>button(p.name,()=>flying?fly(p):pin(p.name,p.s,p.z),distance(gap(p,eye)))).join(''))+'</div>'+
       `<footer>${button(wide?'Detail':'Whole ring',()=>{wide=!wide;open('map',selection);})}${wide?'':button('Fly here',()=>fly(cursor))}${wide||flying?'':button('Pin centre',()=>pin('Map mark',cursor.s,cursor.z))}${button('Opposite shore',()=>{wide=false;cursor.s=wrap(cursor.s+12000);open('map',selection);})}${button('Centre',()=>{wide=false;cursor.s=eye.s;cursor.z=eye.z;open('map',selection);})}${flying||!book.pin?'':button('Clear pin',()=>{book.pin=null;close();})}${exit()}</footer>`;
     if(first)which=firstItem;
   }
   stage.innerHTML=html;
   for(const [id,fn] of action){
     const el=$(id);
     el.onclick=e=>{
       selection=nav().indexOf(el as HTMLButtonElement);signal('turn');
       const value=el.querySelector('span');
       // The chevrons step without wrapping. A row click still cycles.
       const bounds=value?.getBoundingClientRect();
       const side=bounds&&el.classList.contains('adjust')&&e.detail&&e.clientX>=bounds.left
         ?(e.clientX-bounds.left<bounds.width/2?-1:1):0;
       fn(side);
     };
   }
   if(page==='map'){
     redraw();$('field').onclick=e=>{if(wide){const r=$('field').getBoundingClientRect();const dir=e.clientY-r.y<r.height/2?1:-1;cursor.s=wrap(1500+dir*12000*Math.min(1,Math.max(0,((e.clientX-r.x)/r.width*1536-98)/1340)));wide=false;open('map',firstItem);return;}const r=$('field').getBoundingClientRect();cursor.s=wrap(cursor.s+(e.clientX-r.x-r.width/2)/r.width*5400);cursor.z=((e.clientY-r.y)/r.height-.5)*2*HW;redraw();};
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
   if(el?.classList.contains('adjust')){signal('turn');action.get(el.id)?.(direction);}
   else select(selection+direction);
 }
 let mapTick=0;
 function padFrame(edges:boolean[],dt:number){
   if(!page&&document.body.classList.contains('playing'))return;
   if(controls.capture){if(edges[1]||edges[9])close();return;}
   if(edges[12])vertical(-1);else if(edges[13])vertical(1);
   else if(edges[14])lateral(-1);else if(edges[15])lateral(1);
   if(edges[0])nav()[selection]?.click();
   if(edges[1]&&page){close();return;}
   if(page&&edges[9])close();else if(edges[8]){if(page==='map')close();else if(document.body.classList.contains('playing'))open('map');}
   if(page==='map'&&!wide){
     const {moveX,moveY}=controls.movement();if(moveX||moveY){mapTick+=dt;cursor.s=wrap(cursor.s+moveX*dt*2600);cursor.z=Math.max(-HW,Math.min(HW,cursor.z-moveY*dt*1350));if(mapTick>.044){mapTick=0;redraw();}}
   }
 }
 function key(code:string){
   if(controls.capture){controls.keyboard(code,true);save();open('keys',selection);return;}
   if(code==='Escape'||code===o.bind.menu||(page==='map'&&code===o.bind.atlas)){if(page)close();return;}
   if(code==='ArrowUp')vertical(-1);
   else if(code==='ArrowDown')vertical(1);
   else if(code==='ArrowLeft')lateral(-1);
   else if(code==='ArrowRight')lateral(1);
   else if(code==='Enter'||code==='Space'||code===o.bind.use)nav()[selection]?.click();
   else if(page==='map')controls.keyboard(code,true);
 }
 return {open,close,key,padFrame,get active(){return !!page;},get page(){return page;}};
}
