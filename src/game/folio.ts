import { clearJourney,type RecordBook } from './shelf.ts';
import { Controls,defaults } from './controls.ts';
import { preferenceRows, bindings, type Direction, type MenuButton } from '../ui/preferences.ts';
import { seats,wrap,gap,type Point,type Pose } from '../ring/country.ts';
import { CIRC,HW } from '../ring/const.ts';
import { circuit,circuitPoint,drawMap,detailPoint,relief } from './atlas.ts';
import type { WorldData } from '../ring/field.ts';
import { $,distance } from '../ui/hud.ts';
type Sheet='map'|'settings'|'break'|'confirm'|'keys'|'pad';
export function folio(world:WorldData,book:RecordBook,controls:Controls,game:{
   pose:()=>Pose; flying:()=>boolean; sun:()=>number;
   save:()=>void; restore:()=>void; lock:()=>void; signal:(message:string)=>void;
   fly:(point?:Point)=>void; leave:()=>void;
 }){
 const {save,restore,lock,signal}=game;
 const stage=$('page'),o=controls.opts;
 let page:Sheet|null=null,wide=false,selection=0;
 let base:HTMLCanvasElement|undefined;
 const cursor={s:0,z:0};
 const nav=()=>(page?stage:$('entries')).querySelectorAll('button');
 function select(n:number){
   const list=nav();
   if(!list.length)return;
   selection=(n+list.length)%list.length;
   list.forEach((p,i)=>p.classList.toggle('selected',i===selection));
   list[selection].scrollIntoView({block:'nearest'});
 }
 function switchFlight(){
   if(game.flying())game.leave();else game.fly();
   close();
 }
 function close(){
   if(controls.capture){controls.capture=null;open('keys',selection);return;}
   if(page==='keys'||page==='pad'){open('settings',bindingsIndex);return;}
   page=null;controls.releaseHeld();$('panel').hidden=true;document.body.classList.remove('open');
   save();if(document.body.classList.contains('playing'))lock();else select(0);
 }
 function redraw(){
   if(page!=='map')return;
   const eye=game.pose();
   const canvas=$('field') as HTMLCanvasElement;
   base??=relief(world);
   if(wide){circuit(canvas,base,book,eye,game.sun());$('range').textContent='';return;}
   drawMap(canvas,base,book,eye,cursor,game.sun());
   $('range').textContent=distance(gap(cursor,eye));
 }
 let bindingsIndex=0;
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
   if(!page){document.exitPointerLock?.();controls.clear();}
   page=next;stage.dataset.sheet=next;document.body.classList.add('open');$('panel').hidden=false;
   actions.length=0;
   if(first){controls.capture=null;$('panel').scrollTop=0;}
   const playing=document.body.classList.contains('playing');
   const tabs=[['break','Pause'],['map','Map'],['settings','Settings']] as const;
   let html=playing&&page==='map'?'<nav>'+tabs.map(([p,name])=>button(name,()=>open(p),'',next===p?'active':'')).join('')+'</nav>':'';
   const firstItem=html?tabs.length:0;
   const exit=()=>button(playing?'Resume':'Back',close);
   if(page==='break'){
     let rows=exit()+button('Map',()=>open('map'),controls.name('atlas'))+
       button('Settings',()=>open('settings'))+
       button(flying?'Exit flight here':'Free flight',switchFlight,controls.name('survey'));
     if(!flying)rows+=button('Return to safe ground',()=>{restore();close();})+
       button('Save & quit',()=>{save();document.body.classList.remove('playing');$('begin').textContent='Continue';close();})+
       button('Start over…',()=>open('confirm'));
     html+=`<h2>${flying?'Free flight':'Paused'}</h2>`+list(rows);
   }else if(page==='confirm'){
     html+=`<h2>Delete this save?</h2><footer>${button('Cancel',()=>open('break'))}${button('Delete & restart',()=>{clearJourney(book);location.reload();})}</footer>`;
   }else if(page==='settings'){
     const rows=preferenceRows(o,button,()=>{save();open('settings',selection);});
     bindingsIndex=actions.length;
     html+=`<h2>Settings</h2>`+list(rows+button('Controls',()=>open(controls.pad?'pad':'keys'),'›'))+
       `<footer>${exit()}${button('Restore defaults',()=>{Object.assign(o,defaults());save();open('settings');})}</footer>`;
   }else if(page==='keys'||page==='pad'){
     const pad=page==='pad';
     html+=`<h2>Controls</h2><nav>${button('Keyboard',()=>open('keys'),'',pad?'':'active')}${button('Xbox',()=>open('pad'),'',pad?'active':'')}</nav>`;
     html+=bindings(controls,pad,button,()=>open('keys',selection));
     html+=`<footer>${button('Back',close)}</footer>`;
     if(first)which=pad?1:2;
   }else if(page==='map'){
     const eye=game.pose();
     if(first){cursor.s=eye.s;cursor.z=eye.z;}
     const fly=(point:Point)=>{game.fly(point);close();};
     const pin=(name:string,{s,z}:Point)=>{book.pin={name,s,z};close();signal('Pin set  ·  '+name);};
     const links=[...seats,...book.sightings];
     const places=links.map(p=>button(p.name,()=>flying?fly(p):pin(p.name,p),distance(gap(p,eye))));
     const detail=({s,z}:Point)=>{wide=false;Object.assign(cursor,{s,z});open('map',selection);};
     let footer=button(wide?'Detail':'Whole ring',()=>{wide=!wide;open('map',selection);});
     if(!wide)footer+=button('Fly here',()=>fly(cursor));
     if(!wide&&!flying)footer+=button('Pin centre',()=>pin('Map mark',cursor));
     footer+=button('Opposite shore',()=>detail({s:wrap(cursor.s+CIRC/2),z:cursor.z}));
     footer+=button('Centre',()=>detail(eye));
     if(!flying&&book.pin)footer+=button('Clear pin',()=>{book.pin=null;close();});
     html+='<div class="spread"><div><canvas class="map" id="field"></canvas><div id="range" class="muted"></div></div>'+
       list(places.join(''))+'</div><footer>'+footer+exit()+'</footer>';
     if(first)which=firstItem;
   }
   stage.innerHTML=html;
   nav().forEach((el,index)=>{
     el.onclick=e=>{
       selection=index;signal('turn');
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
     canvas.onclick=e=>{
       const box=canvas.getBoundingClientRect();
       const x=(e.clientX-box.left)*canvas.width/box.width;
       const y=(e.clientY-box.top)*canvas.height/box.height;
       const point=wide?circuitPoint(x,y):detailPoint(x,y,cursor.s);
       if(!point)return;
       Object.assign(cursor,point);
       if(wide){wide=false;open('map',firstItem);}else redraw();
     };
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
     const {moveX,moveY}=controls.movement();
     if(moveX||moveY){
       cursor.s=wrap(cursor.s+moveX*dt*2600);
       cursor.z=Math.max(-HW,Math.min(HW,cursor.z-moveY*dt*1350));
       redraw();
     }
   }
 }
 function key(code:string){
   if(controls.capture){controls.keyboard(code,true);save();open('keys',selection);return;}
   if(code==='Escape'||code===o.bind.menu||(page==='map'&&code===o.bind.atlas)){if(page)close();return;}
   if(page==='break'&&code===o.bind.atlas){open('map');return;}
   if(page==='break'&&code===o.bind.survey){switchFlight();return;}
   if(code==='ArrowUp')vertical(-1);
   else if(code==='ArrowDown')vertical(1);
   else if(code==='ArrowLeft')lateral(-1);
   else if(code==='ArrowRight')lateral(1);
   else if(code==='Enter'||code==='Space'||code===o.bind.use)nav()[selection]?.click();
   else if(page==='map')controls.keyboard(code,true);
 }
 return {open,close,key,padFrame,get active(){return !!page;},get page(){return page;}};
}
