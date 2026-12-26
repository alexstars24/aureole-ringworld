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

export function sequencer(cycle:ReturnType<typeof readCycle>,
  play:(key:number,at:number,length:number,gain:number,voice:Voice,pan:number)=>void){
  let index=0,origin=0,until:number|undefined;
  // Schedule only the next fraction of a second. Pauses and a sleeping tab
  // resume from the next unscheduled instant rather than dumping a backlog.
  return (now:number,span=.42)=>{
    if(until===undefined)origin=now+.035;
    else if(now>until)origin+=now-until+.035;
    until=now+span;
    while(origin+cycle.notes[index].at<until){
      const n=cycle.notes[index++], [voice,pan,gain]=parts[n.program];
      play(n.key,origin+n.at,n.duration,gain*n.velocity/80,voice,pan);
      if(index===cycle.notes.length){index=0;origin+=cycle.duration;}
    }
  };
}
