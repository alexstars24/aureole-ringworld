import type { Controls, Action } from '../game/controls.ts';
import { P, type Body } from '../game/player.ts';
import type { StreetTalk } from '../ring/conversation.ts';
import type { Pin } from '../game/shelf.ts';
import { gap, offset, type Point } from '../ring/country.ts';

export const $=(id:string)=>document.getElementById(id)!;
export const distance=(d:number)=>d>999?`${(d/1000).toFixed(1)} km`:`${Math.round(d)} m`;

type Hint = 'swim'|'climb'|'slope'|'seat';

// Use play time. A pause cannot eat the hint, nor can a momentary loss of
// footing restart it over and over on the same bank.
export function travelHints(){
  const expires=new Map<Hint,number>();
  let previous:Hint|null=null;
  return (time:number,hint:Hint|null)=>{
    if(hint&&hint!==previous&&time>(expires.get(hint)??-Infinity)+30)expires.set(hint,time+3.2);
    previous=hint;
    return hint&&time<(expires.get(hint)??0)?hint:null;
  };
}

export function createHud(input:Controls){
  const hints=travelHints(),place=$('place'),bearing=$('bearing'),stamina=$('stamina'),sight=$('sight');
  let lastPrompt='',toastTimer=0,captionTimer=0;
  const key=(a:Action)=>`<kbd>${input.name(a)}</kbd>`;

  function toast(text:string,duration=2200){
    $('toast').textContent=text;
    clearTimeout(toastTimer);
    if(text)toastTimer=window.setTimeout(()=>$('toast').textContent='',duration);
  }
  function caption(text:string){
    if(!input.opts.captions)return;
    $('subtitle').textContent=text;
    clearTimeout(captionTimer);
    captionTimer=window.setTimeout(()=>$('subtitle').textContent='',2200);
  }
  function crossing(name:string){
    if(!input.opts.guided)name='';
    if(place.textContent===name)return;
    place.textContent=name;
    place.getAnimations().forEach(a=>a.cancel());
    if(name)place.animate([{opacity:0},{opacity:1,offset:.13},{opacity:1,offset:.69},{opacity:0}],3000);
  }
  function direction(p:Point & {h?:number},yaw:number,pin:Pin|null){
    if(!input.opts.guided||!pin){
      if(bearing.firstChild){bearing.replaceChildren();bearing.removeAttribute('aria-label');}
      return;
    }
    const ds=offset(pin.s-p.s),dz=pin.z-p.z,range=Math.hypot(ds,dz);
    if(!bearing.firstChild)bearing.append(document.createElement('i'),document.createElement('span'));
    // Turn with the eye every frame. Do not reflow the numerals on every turn.
    const arrow=bearing.firstElementChild as HTMLElement,readout=bearing.lastElementChild!;
    const above=pin.h!==undefined&&p.h!==undefined?pin.h-p.h:0;
    const label=range>=5?distance(range):Math.abs(above)>=5?(above>0?'↑ ':'↓ ')+distance(Math.abs(above)):'';
    arrow.hidden=range<5;
    arrow.style.transform=label?`rotate(${Math.atan2(dz,ds)-yaw}rad)`:'';
    if(readout.textContent!==label)readout.textContent=label;
    if(bearing.getAttribute('aria-label')!==pin.name)bearing.setAttribute('aria-label',pin.name);
  }
  function prompt(html:string){
    if(html===lastPrompt)return;
    $('prompt').innerHTML=lastPrompt=html;
  }
  function update(time:number,st:Body,action:string|undefined,aim:boolean,focus:(Point & {h?:number})|null){
    // The way out is always available, but it should not sit across
    // the view for the entire crossing, ride or rest.
    const seated=action==='Dismount'||action==='Leave skiff'||action==='Stand up';
    const hint=hints(time,!input.opts.guided||aim?null:seated?'seat':action?null:
      st.mode==='swim'||st.mode==='climb'?st.mode:
      st.mode==='ground'&&Math.hypot(st.groundS,st.groundZ)>.9?'slope':null);
    if(aim){
      // A rangefinder, not a promise of a clear path. Read the vertical
      // allowance at steady trimmed speed; banks and launch cost extra.
      const range=focus?gap(st,focus):0;
      let label=focus?distance(range):'';
      if(focus?.h!==undefined&&range>55&&st.h>focus.h&&
          (st.mode==='ground'||st.mode==='glide')&&input.opts.guided&&!seated){
        const spare=Math.floor(st.h-focus.h-range*P.trimSink/P.glideFwd);
        label+='  ·  Trim '+(spare>=0?'+':'')+spare+' m';
      }
      prompt(label);
    }
    else if(action&&(!seated||hint==='seat')&&(input.opts.guided||action==='Lower bridge'||action==='Raise bridge'||action==='Cancel lift'))prompt(key('use')+action);
    else if(hint==='swim')prompt(key('down')+'Dive　'+key('jump')+'Rise');
    else if(hint==='climb')prompt(key('down')+'Let go');
    else if(hint==='slope')prompt(key('grab')+'Grip slope');
    else prompt('');
  }
  function meters(st:Body,aim:boolean){
    sight.hidden=!aim;
    stamina.hidden=st.stamina>99.4;
    if(!stamina.hidden)stamina.style.transform=`scaleX(${st.stamina/100})`;
    if(!input.opts.captions&&$('subtitle').textContent)$('subtitle').textContent='';
  }
  const exchange=$('exchange');
  let spoken='',device=false;
  function conversation(chat:StreetTalk['active']){
    if(!chat){if(!exchange.hidden)exchange.hidden=true;return;}
    if(!exchange.hidden&&chat.line===spoken&&device===input.pad)return;
    exchange.hidden=false;device=input.pad;
    $('speaker').textContent=chat.person.name;
    $('reply').textContent=spoken=chat.line;
    const choices=$('questions');
    choices.replaceChildren();
    const offer=(action:Action,text:string)=>{
      const span=document.createElement('span'),key=document.createElement('kbd');
      key.textContent=input.name(action);span.append(key,text);choices.append(span);
    };
    if(chat.topics[0])offer('use',chat.topics[0][0]);
    if(chat.topics[1])offer('grab',chat.topics[1][0]);
    offer(chat.topics.length?'down':'use','Farewell');
  }
  function reset(){
    conversation(null);
    sight.hidden=stamina.hidden=true;
    bearing.replaceChildren();bearing.removeAttribute('aria-label');
    $('subtitle').textContent='';prompt('');toast('');crossing('');
  }
  return {toast,caption,crossing,direction,update,meters,reset,conversation};
}
