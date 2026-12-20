// Original orchestration, sampled instruments. The bank and redistribution
// notice travel with the offline build. See ASSETS.md for provenance.
import bank from '../assets/score/airs.bin?inline';

type Stop='Harp'|'Cello'|'Violin'|'Flute'|'Clarinet';
type Entry={stop:Stop;key:number;cents:number;a:number;b:number;size:number};
type Sample=Entry & {buffer:AudioBuffer};
const stops={cello:'Cello',violin:'Violin',harp:'Harp',reed:'Clarinet',whistle:'Flute'} as const;
export type Voice=keyof typeof stops;

// Vorbis decoders can trim the last few milliseconds. Clamping only the
// end detunes short loops. Slide both markers and blend into the original
// waveform just before the loop entrance, once per decoded mono sample.
function sustain(entry:Entry,buffer:AudioBuffer){
  const rate=buffer.sampleRate;
  const span=(entry.b-entry.a)*rate;
  const end=Math.min(Math.round(entry.b*rate),buffer.length-1);
  const start=end-span;
  const fade=Math.min(Math.floor(start),Math.floor(span),Math.round(.006*rate));
  const pcm=buffer.getChannelData(0);
  for(let i=1;i<=fade;i++){
    const from=start-i,j=Math.floor(from);
    const target=pcm[j]+(pcm[j+1]-pcm[j])*(from-j);
    pcm[end-i]+=(target-pcm[end-i])*(1-i/fade);
  }
  return {...entry,a:start/rate,b:end/rate,buffer};
}

async function decode(c:BaseAudioContext){
  const data=await (await fetch(bank)).arrayBuffer();
  const size=new DataView(data).getUint32(0,true);
  const entries:Entry[]=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
  const samples:Sample[]=[];
  // Sequential decoding bounds work in flight while the first view settles.
  let offset=4+size;
  for(const entry of entries){
    const buffer=await c.decodeAudioData(data.slice(offset,offset+entry.size));
    samples.push(entry.stop==='Harp'?{...entry,buffer}:sustain(entry,buffer));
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
  function play(m:number,start:number,dur:number,amp:number,voice:Voice,pos:number,taper=false){
    const stop=stops[voice];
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
      src.loopEnd=take.b;
    }
    // Let the pluck decay on its own. A grace cut borrows the speaking
    // part of a note, rather than playing just the breath before it.
    const strings=stop==='Violin'||stop==='Cello';
    const wind=!strings&&!pluck;
    const offset=cut&&!pluck?.085:wind&&dur<.32?.045:0;
    const duration=pluck?Math.min(dur+.25,take.buffer.duration/speed):dur+(cut?.012:strings?.16:taper?0:.085);
    const attack=Math.min(duration*.24,pluck?.003:cut?.006:stop==='Violin'?.31:strings?.12:.042);
    const gain=amp*({Harp:2.5,Cello:1.5,Violin:1.06,Clarinet:1.35,Flute:1.7}[stop]);
    env.gain.setValueAtTime(0,start);
    if(wind&&!cut){
      // Carry the air across a change of fingering. Save the long
      // diminuendo for a written breath instead of clipping every note.
      const swell=dur>.65;
      env.gain.linearRampToValueAtTime(gain*(swell?.64:1),start+attack);
      if(swell)env.gain.linearRampToValueAtTime(gain,start+dur*(taper?.28:.48));
      env.gain.linearRampToValueAtTime(gain*(taper?.32:.86),start+dur*(taper?.83:.98));
    }else{
      env.gain.linearRampToValueAtTime(gain*(strings?.55:1),start+attack);
      if(strings)env.gain.linearRampToValueAtTime(gain,start+duration*.52);
      const decay=pluck?1:strings?.67:.9;
      env.gain.linearRampToValueAtTime(gain*decay,start+Math.max(attack,duration-(pluck?.09:duration*.2)));
    }
    env.gain.linearRampToValueAtTime(0,start+duration);
    pan.pan.value=pos;
    src.connect(env).connect(pan).connect(bus);
    src.start(start,offset);
    src.stop(start+duration);
  }
  return {ready,play,loaded:()=>samples.length>0};
}
