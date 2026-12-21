import type {Input} from './player.ts';

// One row per action, used for input, settings, help and on-screen hints.
// Movement uses the stick axes rather than a numbered button.
export const layout = {
  north: { key:'KeyW', pad:-1, label:'Forward' },
  south: { key:'KeyS', pad:-1, label:'Back' },
  left: { key:'KeyA', pad:-1, label:'Left' },
  right: { key:'KeyD', pad:-1, label:'Right' },
  jump: { key:'Space', pad:0, label:'Jump / vault / rise' },
  wing: { key:'KeyV', pad:3, label:'Glide / fold in air' },
  grab: { key:'KeyR', pad:4, label:'Grip slope / grapple & reel' },
  slack: { key:'KeyX', pad:-1, label:'Pay out grapple rope' },
  down: { key:'KeyC', pad:1, label:'Dive / descend / release' },
  sprint: { key:'ShiftLeft', pad:7, label:'Sprint / fast stroke' },
  walk: { key:'AltLeft', pad:6, label:'Walk / slow' },
  use: { key:'KeyE', pad:2, label:'Interact / speak' },
  mark: { key:'KeyQ', pad:5, label:'Field glass' },
  atlas: { key:'KeyM', pad:8, label:'Field atlas' },
  guide: { key:'KeyG', pad:10, label:'Toggle bearings' },
  menu: { key:'Tab', pad:9, label:'Pause / settings' },
  in: { key:'Equal', pad:12, label:'Zoom in' },
  out: { key:'Minus', pad:13, label:'Zoom out' },
  perspective: { key:'KeyP', pad:14, label:'Switch camera view' },
  survey: { key:'KeyF', pad:15, label:'Free flight' },
} as const;
export type Action=keyof typeof layout;
// The D-pad navigates menu rows. On the atlas use the shoulders to zoom.
export const mapPad={out:4,in:5,mark:2,survey:3} as const;
export const padLabels=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→'];
export const actions=Object.keys(layout) as Action[];
export const shortKey=(code:string)=>code.replace(/^Key|^Digit/,'').replace(/(Shift|Alt|Control)(Left|Right)/,'$1').replace('Equal','+').replace('Minus','−');
export const soundDefaults={volume:.8,music:.65,footsteps:.5,water:1,ambience:1,wildlife:1,residents:1,effects:1};
export type SoundLevels=typeof soundDefaults;
export const soundKeys=Object.keys(soundDefaults) as (keyof SoundLevels)[];
export type Options=SoundLevels & {firstPerson:boolean;sensitivity:number;motion:boolean;captions:boolean;guided:boolean;bind:Record<Action,string>};
export const defaults=():Options=>({firstPerson:true,sensitivity:1,motion:true,captions:false,...soundDefaults,guided:true,
  bind:Object.fromEntries(actions.map(a=>[a,layout[a].key])) as Options['bind'],
});
// Circular sticks should deliver the same speed at the rim in every direction.
// A narrow axial notch helps hold a path, but no square dead zone catches turns.
function stick(x=0,y=0,notch=0){
  if(!Number.isFinite(x)||!Number.isFinite(y))return [0,0];
  const soften=(v:number)=>v*Math.min(1,Math.max(0,(Math.abs(v)-notch)/.07));
  if(notch){x=soften(x);y=soften(y);}
  const d=Math.hypot(x,y);if(d<=.145)return [0,0];
  const k=Math.min(1,(d-.145)/.855)/d;return [x*k,y*k];
}
type Pad={buttons:readonly Pick<GamepadButton,'pressed'|'value'>[];axes:readonly number[]};
const pressed=(b:Pad['buttons'][number])=>b.pressed||b.value>.4;

export class Controls {
  held=new Set<string>();tap=new Set<Action|'sight'|'grapple'>();pad=false;buttons:boolean[]=[];axes=[0,0,0,0];
  private activePad=-1;
  private blocked=new Set<number>();
  private parked:number[]=[];

  private jumpAt=-Infinity;
  private press(a:Action){
    // Time physical edges, not rendered frames: two quick taps can land in one frame.
    if(a==='jump'){
      const now=performance.now();
      if(now-this.jumpAt<=360){this.tap.add('wing');this.jumpAt=-Infinity;}
      else this.jumpAt=now;
    }
    // Capture the chord at the edge, even if the glass is lowered before the frame.
    if(a==='use'&&this.down('mark'))this.tap.add('sight');
    else if(a==='grab'&&this.down('mark'))this.tap.add('grapple');
    else this.tap.add(a);
  }
  capture:Action|null=null;
  opts:Options;
  constructor(o:Options){this.opts=o;}
  clear(){this.jumpAt=-Infinity;this.held.clear();this.tap.clear();this.axes.fill(0);}
  releaseHeld(){
    // Only quarantine the inputs crossing the mode boundary. A resting thumb
    // on RT must never lock out looking around, the menu, or another action.
    this.buttons.forEach((held,i)=>{if(held)this.blocked.add(i);});
    if(this.axes[0]||this.axes[1])this.parked=this.axes.slice(0,2);
    this.clear();this.buttons=[];
  }
  // Keep steering, pace and look live. Only flight thrust must be released
  // before it can become a jump or dive. Menus still require a neutral stick.
  endFlight(){
    for(const action of ['jump','down'] as const){
      const i=layout[action].pad;
      if(this.buttons[i]){this.blocked.add(i);this.buttons[i]=false;this.tap.delete(action);}
    }
    this.jumpAt=-Infinity;
  }
  keyboard(code:string,pressed:boolean,surveying=false){
    if(!pressed){this.held.delete(code);return;}
    this.pad=false;
    if(this.capture){
      if(code!=='Escape'){
        const old=this.opts.bind[this.capture],other=actions.find(a=>this.opts.bind[a]===code);
        if(other)this.opts.bind[other]=old;this.opts.bind[this.capture]=code;
      }
      this.capture=null;return;
    }
    if(this.held.has(code))return;
    // Filter before the exit edge, not at frame end: a new jump or wing
    // press may already have followed the toggle by the time we step.
    if(surveying&&code===this.opts.bind.survey){
      this.jumpAt=-Infinity;
      for(const a of ['jump','down','wing'] as const){
        this.held.delete(this.opts.bind[a]);this.tap.delete(a);
      }
    }
    this.held.add(code);
    const a=actions.find(a=>this.opts.bind[a]===code);if(a)this.press(a);
  }
  // An idle first controller must not hide the one the player is using.
  pollPads(pads:readonly (Gamepad|null)[]){
    const active=(p:Gamepad|null)=>p?.connected&&(p.buttons.some(pressed)||
      Math.hypot(p.axes[0],p.axes[1])>.145||Math.hypot(p.axes[2],p.axes[3])>.145);
    const previous=pads[this.activePad];
    const next=active(previous)?this.activePad:pads.findIndex(active);
    if(next>=0||!previous?.connected){
      if(this.activePad!==next){
        this.buttons=[];this.blocked.clear();this.parked=[];
        if(this.pad)this.jumpAt=-Infinity;
      }
      this.activePad=next;
    }
    return this.poll(pads[this.activePad]);
  }
  poll(p?:Pad|null){
    const b=p?.buttons.map(pressed)??[];
    this.axes=p?[...stick(p.axes[0],p.axes[1],.081),...stick(p.axes[2],p.axes[3])]:[0,0,0,0];
    for(const i of this.blocked){
      if(!b[i])this.blocked.delete(i);else b[i]=false;
    }
    if(this.parked.length){
      const [x,y]=this.axes,[a,b]=this.parked;
      if(Math.hypot(x,y)<.05||x*a+y*b<.7*Math.hypot(x,y)*Math.hypot(a,b))this.parked=[];
      else this.axes[0]=this.axes[1]=0;
    }
    const edges=b.map((v,i)=>v&&!this.buttons[i]);
    if(edges.some(Boolean)||this.axes.some(x=>Math.abs(x)>.05))this.pad=true;
    if(!p)this.pad=false;
    this.buttons=b;
    for(const a of actions)if(edges[layout[a].pad])this.press(a);
    return edges;
  }
  down(a:Action){return this.held.has(this.opts.bind[a])||!!this.buttons[layout[a].pad];}
  name(a:Action){return this.pad?padLabels[layout[a].pad]??'Left stick':shortKey(this.opts.bind[a]);}
  take(a:Action|'sight'|'grapple'){return this.tap.delete(a);}
  active(a:Action){return this.take(a)||this.down(a);}
  travel(look:{yaw:number;pitch:number}):Input{
    return {...this.movement(),camYaw:look.yaw,pitch:look.pitch,
      sprint:this.down('sprint'),walk:this.down('walk'),grab:this.down('grab'),slack:this.down('slack'),
      jump:this.down('jump'),jumpPressed:this.take('jump'),
      down:this.down('down'),downPressed:this.take('down'),wing:this.take('wing')};
  }
  movement(){
    // A deliberate nudge can begin and end between two display frames.
    // Consume directional edges even when held, so they never replay on release.
    const axis=(a:Action)=>Number(this.active(a));
    return {moveX:Math.max(-1,Math.min(1,this.axes[0]+axis('right')-axis('left'))),
      moveY:Math.max(-1,Math.min(1,-this.axes[1]+axis('north')-axis('south')))};
  }
}
