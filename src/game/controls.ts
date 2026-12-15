export const keys={north:'KeyW',south:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',wing:'KeyV',grab:'KeyR',down:'KeyC',sprint:'ShiftLeft',walk:'AltLeft',use:'KeyE',mark:'KeyQ',atlas:'KeyM',guide:'KeyG',menu:'Tab',in:'Equal',out:'Minus',perspective:'KeyP',survey:'KeyF'};
export type Action=keyof typeof keys;
export const labels:Record<Action,string>={north:'Forward',south:'Back',left:'Left',right:'Right',jump:'Jump / vault / rise',wing:'Glide / fold in air',grab:'Grip a steep slope',down:'Dive / descend / let go',sprint:'Sprint / fast stroke',walk:'Walk / brake',use:'Use crossing',mark:'Look closer / mark',atlas:'Field atlas',guide:'Toggle bearings',menu:'Pause / settings',in:'Zoom in',out:'Zoom out',perspective:'Switch camera view',survey:'Free flight'};
export const button:Partial<Record<Action,number>>={jump:0,down:1,use:2,wing:3,grab:4,mark:5,walk:6,sprint:7,atlas:8,menu:9,guide:10,in:12,out:13,perspective:14,survey:15};
export const padLabels=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→'];
export const actions=Object.keys(keys) as Action[];
export const shortKey=(code:string)=>code.replace(/^Key|^Digit/,'').replace(/(Shift|Alt|Control)(Left|Right)/,'$1').replace('Equal','+').replace('Minus','−');
export type Options={firstPerson:boolean;sensitivity:number;motion:boolean;captions:boolean;volume:number;music:number;guided:boolean;bind:typeof keys};
export const defaults=():Options=>({firstPerson:true,sensitivity:1,motion:true,captions:false,volume:.8,music:.65,guided:true,bind:{...keys}});
// Circular sticks should deliver the same speed at the rim in every direction.
// A narrow axial notch helps hold a path, but no square dead zone catches turns.
function stick(x=0,y=0,notch=0){
  if(!Number.isFinite(x)||!Number.isFinite(y))return [0,0];
  const soften=(v:number)=>v*Math.min(1,Math.max(0,(Math.abs(v)-notch)/.07));
  if(notch){x=soften(x);y=soften(y);}
  const d=Math.hypot(x,y);if(d<=.145)return [0,0];
  const k=Math.min(1,(d-.145)/.855)/d;return [x*k,y*k];
}
export class Controls {
  held=new Set<string>();tap=new Set<Action>();pad=false;buttons:boolean[]=[];axes=[0,0,0,0];prev:number[]=[];
  private blocked=new Set<number>();
  private parked:number[]=[];
  private exitKey=false;
  private jumpAt=-Infinity;
  private press(a:Action){
    // Time physical edges, not rendered frames: two quick taps can land in one frame.
    if(a==='jump'){
      const now=performance.now();
      if(now-this.jumpAt<=360){this.tap.add('wing');this.jumpAt=-Infinity;}
      else this.jumpAt=now;
    }
    this.tap.add(a);
  }
  opts:Options; capture:Action|null=null;
  constructor(o:Options){this.opts=o;}
  clear(){this.exitKey=false;this.jumpAt=-Infinity;this.held.clear();this.tap.clear();this.axes.fill(0);}
  releaseFlight(){
    // Only quarantine the inputs crossing the mode boundary. A resting thumb
    // on RT must never lock out looking around, the menu, or another action.
    this.buttons.forEach((held,i)=>{if(held)this.blocked.add(i);});
    if(this.axes[0]||this.axes[1])this.parked=this.axes.slice(0,2);
    if(!this.exitKey)this.clear();
    this.exitKey=false;this.axes.fill(0);this.buttons=[];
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
    // Key events have an order even when the display misses a frame. Drop
    // old flight keys at F-down; keep a fresh run or jump pressed after F.
    if(surveying&&code===this.opts.bind.survey){this.clear();this.exitKey=true;}
    this.held.add(code);
    const a=actions.find(a=>this.opts.bind[a]===code);if(a)this.press(a);
  }
  poll(p?:{buttons:readonly Pick<GamepadButton,'pressed'|'value'>[];axes:readonly number[]}|null){
    const b=p?.buttons.map(x=>x.pressed||x.value>.4)??[];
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
    for(const a of actions)if(edges[button[a]??-1])this.press(a);
    this.buttons=b;return edges;
  }
  down(a:Action){return this.held.has(this.opts.bind[a])||!!this.buttons[button[a]??-1];}
  name(a:Action){return this.pad?padLabels[button[a]??-1]??'Left stick':shortKey(this.opts.bind[a]);}
  take(a:Action){return this.tap.delete(a);}
  movement(){
    // A deliberate nudge can begin and end between two display frames.
    // Consume directional edges even when held, so they never replay on release.
    const axis=(a:Action)=>Number(this.take(a)||this.down(a));
    return {moveX:Math.max(-1,Math.min(1,this.axes[0]+axis('right')-axis('left'))),
      moveY:Math.max(-1,Math.min(1,-this.axes[1]+axis('north')-axis('south')))};
  }
}
