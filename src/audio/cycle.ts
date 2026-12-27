// Playback of the supplied type-1 sequence, not a general MIDI importer.
// One conductor track, one fixed program per part, note velocities, no CCs.
import type { Voice } from './ensemble.ts';

const parts:Record<number,[Voice,number,number]>={
  73:['flute',-.22,.071],74:['whistle',.21,.062],21:['accordion',.13,.043],
  46:['harp',-.37,.061],24:['guitar',.36,.064],8:['bells',-.08,.049],
  42:['cello',-.17,.046],43:['bass',.08,.042]
};
type Note={at:number;duration:number;key:number;velocity:number;program:number};
export function readCycle(bytes:Uint8Array){
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const ppq=data.getUint16(12),tempos:{tick:number;at:number;rate:number}[]=[],notes:Note[]=[];
  let cursor=14;
  const variable=()=>{
    let n=0;
    for(let i=0;i<4;i++){
      const b=data.getUint8(cursor++);n=n*128+(b&127);
      if(b<128)return n;
    }
    throw Error('Invalid MIDI delta');
  };
  let duration=0;
  for(let track=0;track<data.getUint16(10);track++){
    const end=cursor+8+data.getUint32(cursor+4);cursor+=8;
    const active=new Map<number,Note[]>();
    let tick=0,status=0,program=-1,tempo=0;
    while(cursor<end){
      tick+=variable();
      if(bytes[cursor]>=128)status=bytes[cursor++];
      const kind=status>>4;
      if(status===255){
        const tag=bytes[cursor++],len=variable();
        if(tag===81){
          const rate=(data.getUint32(cursor-1)&0xffffff)/(ppq*1e6);
          const prev=tempos.at(-1);
          tempos.push({tick,rate,at:prev?prev.at+(tick-prev.tick)*prev.rate:0});
        }
        cursor+=len;continue;
      }
      if(kind===12){program=bytes[cursor++];continue;}
      if((kind!==8&&kind!==9)||!parts[program])throw Error('Unexpected event in Bellhaven');
      while(tempo+1<tempos.length&&tempos[tempo+1].tick<=tick)tempo++;
      const t=tempos[tempo],at=t.at+(tick-t.tick)*t.rate;
      const key=bytes[cursor++],velocity=bytes[cursor++];
      if(kind===9&&velocity){
        const note={at,key,velocity,program,duration:0};
        if(!active.has(key))active.set(key,[]);
        active.get(key)!.push(note);notes.push(note);
      }else{
        const note=active.get(key)?.shift();
        if(!note)throw Error('Unpaired release');
        note.duration=at-note.at;duration=Math.max(duration,at);
      }
    }
  }
  if(!duration||notes.some(n=>n.duration<=0))throw Error('Incomplete Bellhaven sequence');
  return {notes:notes.sort((a,b)=>a.at-b.at),duration,tempos};
}

type Cycle=ReturnType<typeof readCycle>;
type Play=(key:number,at:number,length:number,gain:number,voice:Voice,pan:number)=>void;

// Bellhaven's six named movements coincide with the conductor changes.
// All parts release before each boundary. Preserve complete movements
// and note lengths; taper the players' attacks, not the ambience bus.
export function listeningPlan(cycle:Cycle,random:()=>number,previous=-1){
  const {tempos,notes,duration}=cycle;
  // Vary the opening; do not repeat the previous closing movement.
  const pick=Math.floor(random()*(tempos.length-(previous>=0?1:0)));
  const first=previous>=0&&pick>=previous?pick+1:pick;
  const start=tempos.map(t=>notes.findIndex(n=>n.at>=t.at));
  let at=12+random()*18;
  const sections=tempos.map((_,i)=>{
    const k=(first+i)%tempos.length;
    const from=tempos[k].at,to=tempos[k+1]?.at??duration;
    const end=at+to-from;
    const section={movement:k,at,end,from,start:start[k],stop:start[k+1]??notes.length};
    // Six independent gaps of 6–11 minutes: about 32% music across
    // the complete programme, including the 400-second final movement.
    at=end+360+random()*300;
    return section;
  });
  return {sections,duration:at};
}

export function sequencer(cycle:Cycle,play:Play,random?:()=>number){
  // Offline previews retain the uninterrupted source for listening tests.
  const plan=(last=-1)=>random?listeningPlan(cycle,random,last):{
    sections:[{movement:0,at:0,end:cycle.duration,from:0,start:0,stop:cycle.notes.length}],duration:cycle.duration};
  let programme=plan(),part=0,index=programme.sections[0].start;
  let origin=0,until:number|undefined;
  const ease=(t:number)=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
  return (now:number,span=.42)=>{
    if(until===undefined)origin=now+.035;
    else if(now>until)origin+=now-until+.035;
    until=now+span;
    for(;;){
      const section=programme.sections[part],note=cycle.notes[index];
      const offset=note.at-section.from,at=section.at+offset;
      if(origin+at>=until)break;
      const [voice,pan,gain]=parts[note.program];
      const swell=random ? .08+.92*ease(offset/6)*ease((section.end-at)/9):1;
      play(note.key,origin+at,note.duration,gain*note.velocity/80*swell,voice,pan);
      if(++index===section.stop){
        if(++part===programme.sections.length){
          origin+=programme.duration;
          programme=plan(section.movement);part=0;
        }
        index=programme.sections[part].start;
      }
    }
  };
}
