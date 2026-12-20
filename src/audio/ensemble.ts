// Original orchestration, sampled instruments. The bank and redistribution
// notice travel with the offline build. See ASSETS.md for provenance.
import bank from '../assets/score/airs.bin?inline';

type Stop='Harp'|'Cello'|'Violin'|'Flute'|'Clarinet';
type Entry={stop:Stop;key:number;cents:number;a:number;b:number;size:number};
type Sample=Entry & {buffer:AudioBuffer};
export type Voice='bow'|'whistle'|'reed'|'harp';

async function decode(c:BaseAudioContext){
  const data=await (await fetch(bank)).arrayBuffer();
  const size=new DataView(data).getUint32(0,true);
  const entries:Entry[]=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
  const samples:Sample[]=[];
  // Sequential decoding bounds work in flight while the first view settles.
  let offset=4+size;
  for(const entry of entries){
    const buffer=await c.decodeAudioData(data.slice(offset,offset+entry.size));
    samples.push({...entry,buffer});
    offset+=entry.size;
  }
  return samples;
}

let cache:Promise<Sample[]>|undefined;
export function ensemble(c:BaseAudioContext,bus:AudioNode){
  let samples:Sample[]=[];
  const ready=(cache??=decode(c)).then(bank=>{samples=bank;return true;},error=>{
    cache=undefined;
    console.warn('Score samples unavailable',error);
    return false;
  });
  function play(m:number,start:number,dur:number,amp:number,voice:Voice,pos:number){
    const stop:Stop=voice==='bow'?(m<56?'Cello':'Violin'):voice==='harp'?'Harp':voice==='reed'?'Clarinet':'Flute';
    let take:Sample|undefined;
    for(const s of samples){
      if(s.stop===stop&&(!take||Math.abs(m-s.key)<Math.abs(m-take.key)))take=s;
    }
    if(!take)return;
    const src=c.createBufferSource(),env=c.createGain(),pan=c.createStereoPanner();
    src.buffer=take.buffer;
    const speed=2**((m-take.key+take.cents/100)/12);
    src.playbackRate.value=speed;
    const pluck=stop==='Harp',cut=dur<.09;
    if(!pluck){
      src.loop=true;
      src.loopStart=take.a;
      src.loopEnd=Math.min(take.b,take.buffer.duration);
    }
    // Let the pluck decay on its own. A grace cut borrows the speaking
    // part of a note, rather than playing just the breath before it.
    const offset=cut&&!pluck?.085:0;
    const duration=pluck?Math.min(dur+.25,take.buffer.duration/speed):dur+(cut?.012:voice==='bow'?.18:.085);
    const attack=Math.min(duration*.23,pluck?.003:cut?.006:voice==='bow'?.075:.027);
    const gain=amp*({Harp:2.5,Cello:1.6,Violin:1.45,Clarinet:1.35,Flute:1.7}[stop]);
    env.gain.setValueAtTime(0,start);
    env.gain.linearRampToValueAtTime(gain,start+attack);
    env.gain.linearRampToValueAtTime(gain*(pluck?1:.8),start+Math.max(attack,duration-(pluck?.09:duration*.24)));
    env.gain.linearRampToValueAtTime(0,start+duration);
    pan.pan.value=pos;
    src.connect(env).connect(pan).connect(bus);
    src.start(start,offset);
    src.stop(start+duration);
  }
  return {ready,play,loaded:()=>samples.length>0};
}
