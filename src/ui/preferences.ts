import { actions, layout, mapPad, padLabels, shortKey, type Controls, type Options, type SoundLevels } from '../game/controls.ts';

// A single adjustment path for mouse, cursor keys and the directional pad.
// Activation cycles, but directional adjustments stop at the ends of a scale.
export type Direction = -1 | 0 | 1;
export type MenuButton = (name:string,activate:(direction:Direction)=>void,value?:string,style?:string)=>string;
export function preferenceRows(o:Options,button:MenuButton,refresh:()=>void,sound=false){
  function row(label:string,value:string,change:(direction:Direction)=>void){
    return button(label,direction=>{change(direction);refresh();},value,'adjust');
  }
  function toggle(key:'firstPerson'|'motion'|'guided'|'captions',label:string,on='On',off='Off'){
    return row(label,o[key]?on:off,()=>{o[key]=!o[key];});
  }
  function scale(key:keyof SoundLevels|'sensitivity',label:string,min=0,max=100,step=10){
    const value=Math.round(100*o[key]);
    return row(label,key==='sensitivity'?o[key].toFixed(1)+'×':value+'%',direction=>{
      const n=(value-min)/step;
      const next=min+((direction<0?Math.ceil(n):Math.floor(n))+(direction||1))*step;
      o[key]=(!direction&&next>max?min:Math.min(max,Math.max(min,next)))/100;
    });
  }
  if(sound)return scale('volume','Master volume')+scale('music','Music')+
    scale('footsteps','Footsteps')+scale('water','Water')+scale('ambience','Ambience')+
    scale('wildlife','Wildlife')+scale('residents','Residents')+scale('effects','Effects');
  return toggle('firstPerson','Camera view','First person','Third person')+
    scale('sensitivity','Look speed',40,200,20)+toggle('motion','Camera motion')+
    toggle('guided','Bearings & hints')+toggle('captions','Sound captions');
}

// Display the actual bindings including swapped keys. The controller sheet is
// read-only: selecting a button there must never start keyboard capture.
export function bindings(c:Controls,pad:boolean,button:MenuButton,refresh:()=>void){
  const entry=(name:string,key:string)=>`<div class="binding">${name}<span>${key}</span></div>`;
  let rows=pad?entry('Move','Left stick')+entry('Look','Right stick'):entry('Look','Mouse');
  for(const action of actions){
    const {label,pad:code}=layout[action];
    if(pad){
      if(code>=0)rows+=entry(label,code>=12?'D-pad '+padLabels[code]:padLabels[code]);
    }else{
      rows+=button(label,()=>{c.capture=action;refresh();},
        c.capture===action?'Press a key…':shortKey(c.opts.bind[action]));
    }
  }
  const binding=(a:keyof typeof layout)=>pad?padLabels[layout[a].pad]:shortKey(c.opts.bind[a]);
  const key=(a:keyof typeof mapPad)=>pad?padLabels[mapPad[a]]:shortKey(c.opts.bind[a]);
  return `<div class="bindings">${rows}</div><aside>Press ${binding('jump')} in the air to glide or fold.<br>`+
    `${binding('grab')} hooks straight ahead. Walk away to feed rope on foot.<br>`+
    `Map: ${key('out')} / ${key('in')} zoom · ${key('mark')} pin · ${key('survey')} fly here</aside>`;
}
