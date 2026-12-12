// Original score: the same eight-bar air is played in two metres. Resonators and
// envelopes are generated locally. Schedule a bar ahead against the audio clock.
import { valley, gap } from '../ring/country.ts';
import type { createPlayer } from '../game/player.ts';
const tune=[ [69,2,72,1,74,3],[76,1,77,2,76,1,72,2],[74,2,69,2,67,2],[65,3,64,1,62,2],
 [62,1,65,1,69,1,72,2,74,1],[79,3,77,1,76,2],[72,1,74,2,69,1,67,2],[65,2,64,1,62,3] ];
const bass=[50,53,43,46,50,48,45,50],f=(m:number)=>440*2**((m-69)/12);
type State=ReturnType<typeof createPlayer>['st'];
export function soundscape(c:BaseAudioContext){
 const master=c.createGain(),bed=c.createGain(),score=c.createGain(),tone=c.createBiquadFilter(),limiter=c.createDynamicsCompressor();
 bed.connect(tone);tone.type='lowpass';tone.Q.value=.4;tone.frequency.value=16000;tone.connect(master);score.connect(master);
 master.gain.value=.66;master.connect(limiter).connect(c.destination);limiter.threshold.value=-14;limiter.ratio.value=3.5;
 const buffer=c.createBuffer(1,c.sampleRate*4,c.sampleRate),noise=buffer.getChannelData(0);
 for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1;
 const ir=c.createBuffer(2,Math.round(c.sampleRate*2.7),c.sampleRate),verb=c.createConvolver();
 for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**3.65*(i<.024*c.sampleRate?.05:1);}
 verb.buffer=ir;const reflected=c.createGain();reflected.gain.value=.18;verb.connect(reflected).connect(master);
 const send=c.createGain();send.gain.value=.52;score.connect(send).connect(verb);
 function noiseLayer(hz:number,q:number){
   const src=c.createBufferSource(),bp=c.createBiquadFilter(),g=c.createGain(),pan=c.createStereoPanner();src.buffer=buffer;src.loop=true;
   bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;g.gain.value=0;src.connect(bp).connect(g).connect(pan).connect(bed);src.start(0,Math.random()*3);
   return (v:number,p:number,t:number)=>{g.gain.setTargetAtTime(v,t,.39);pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,p)),t,.24);};
 }
 const wind=noiseLayer(386,.83),rush=noiseLayer(1060,.82),river=noiseLayer(2580,.57),cloth=noiseLayer(684,2.02);
 function tick(hz:number,loud:number,duration:number,q=1,delay=0){
   const t=c.currentTime+.01+delay,src=c.createBufferSource(),bp=c.createBiquadFilter(),env=c.createGain();
   src.buffer=buffer;bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(loud,t+.008);env.gain.exponentialRampToValueAtTime(.0001,t+duration);
   src.connect(bp).connect(env);env.connect(bed);env.connect(verb);src.start(t,Math.random()*2,duration);
 }
 function note(m:number,start:number,dur:number,amp:number,type:'bow'|'reed'|'harp'|'bell',pos=0){
   const o=c.createOscillator(),g=c.createGain(),pan=c.createStereoPanner();
   const string=type==='bow',pluck=type==='harp'||type==='bell';
   const partials=string?[0,1,.46,.24,.21,.08,.059,.032,.023,.025]:type==='reed'?[0,1,.05,.19,.06,.044]:type==='harp'?[0,1,.34,.17,.08]:[0,1,.23,.048,.14,.1];
   o.setPeriodicWave(c.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials)));o.frequency.value=f(m);
   const a=pluck?.011:string?.186:.098;
   g.gain.setValueAtTime(.00001,start);g.gain.linearRampToValueAtTime(amp,start+a);
   if(!pluck){g.gain.linearRampToValueAtTime(amp*.76,start+Math.max(a,dur*.84));
     const vib=c.createOscillator(),depth=c.createGain();vib.frequency.value=4.78+pos;depth.gain.value=f(m)*.0024;vib.connect(depth).connect(o.frequency);vib.start(start);vib.stop(start+dur+.7);
   }
   g.gain.exponentialRampToValueAtTime(.00001,start+dur+(pluck?.27:.62));pan.pan.value=pos;
   o.connect(g).connect(pan).connect(type==='bell'?bed:score);o.start(start);o.stop(start+dur+.72);
 }
 let beat=0,bar=0,begin=-1,night=false,lastStep=0,lastSound=-1,nextPhrase=0;
 function play(area:number){begin=area;bar=0;beat=c.currentTime+.18;}
 function cue(tag:string){
   if(tag==='wing'){tick(680,.46,.66);tick(2260,.19,.34,.88,.1);}
   if(tag==='water')tick(1136,.65,.84,.55);
   if(tag==='turn')tick(2860,.108,.16);
   if(tag==='mark'){note(81,c.currentTime,.72,.046,'bell');note(74,c.currentTime+.128,.62,.045,'bell');}
   if(tag==='mill'){for(let j=0;j<7;j++)tick(224+j*57,.37,.44,2,j*.22);tick(130,.87,.89,.8,1.74);}
   if(tag==='bound')play(4);
 }
 function barAt(at:number,index:number,area:number){
    const march=area===4,beatLen=march?.328:area===0?.481:.415;
    const base=bass[index],line=tune[index];
    note(base,at,beatLen*6,.061,'bow',-.24);note(base+7,at+beatLen*.24,beatLen*5.6,.032,'bow',.14);
    for(let i=0;i<6;i++)if(i!==3||march)note(base+[12,19,24,19,12,19][i],at+beatLen*i,beatLen*4,.041/(1+i*.18),'harp',.38);
    let t=at;
    for(let k=0;k<line.length;k+=2){
      const length=line[k+1]*beatLen;note(line[k]+(area===2?-12:0),t,length*.99,.071,march||area===5?'bow':'reed',-.07);
      if(march||index>4)note(line[k]-12,t+.024,length*.93,.032,'bow',.21);t+=length;
    }
    return t;
 }
 let noteRegion=-1;
 return {play,cue,barAt,update(st:State,yaw:number,area:number,day:number,muted:boolean,volume:number,music:number){
   const now=c.currentTime,elapsed=Math.min(.25,now-lastSound);
   if(elapsed<.064)return;lastSound=now;
   master.gain.setTargetAtTime((muted?.22:.77)*volume,now,.12);score.gain.setTargetAtTime(music,now,.18);
   const flying=st.mode==='glide',swim=st.mode==='swim',v=valley(st.s);
   const d=Math.max(0,Math.abs(st.z-v.centre)-v.width),falls=gap(st,{s:16356,z:0});
   const pan=Math.cos(yaw)*Math.sign(v.centre-st.z)*.75;
   wind((.071+.015*Math.sin(now*.64)+(flying?.16:.0))*(.69+.31*day),.18*sin(now*.18),now);
   rush((flying?.039+Math.max(0,-st.vh)*.006:0)+.22/(1+falls/67),pan,now);
   river(.082/(1+d/21)+.124/(1+falls/47),pan,now);cloth(flying?.058+.024*Math.sin(6*now):0,-.24,now);
   tone.frequency.setTargetAtTime(st.submerged>.32?580:15000,now,.09);
   if((st.mode==='ground'||swim||st.mode==='climb')&&st.speed>.65&&now>lastStep){
     const step=swim?.48:Math.min(.62,Math.max(.228,.48-st.speed*.043));lastStep=now+step;
     tick(swim?894:area===4?412:248,swim?.144:.204,swim?.48:.19);tick(swim?2390:1140,.05,.13,1,.028);
   }
   if(noteRegion!==area&&now>nextPhrase){noteRegion=area;play(area);}
   if(begin<0&&now>nextPhrase)play(area);
   while(begin>=0&&beat<now+.66){beat=barAt(Math.max(beat,now+.02),bar++,begin);if(bar>=8){begin=-1;nextPhrase=beat+29+Math.random()*47;}}
   if(day<.15&&!night){night=true;note(57,now+.04,3,.069,'bell');}
   if(day>.35)night=false;
 }};
}
const sin=Math.sin;
