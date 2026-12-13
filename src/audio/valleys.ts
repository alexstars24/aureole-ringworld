// Original score: the same eight-bar air is played in two metres. Resonators and
// envelopes are generated locally. Schedule a bar ahead against the audio clock.
import { valley, gap, offset } from '../ring/country.ts';
import { workday } from '../ring/workday.ts';
import { seats } from '../ring/country.ts';
import type { createPlayer } from '../game/player.ts';
const tune=[ [69,2,72,1,74,3],[76,1,77,2,76,1,72,2],[74,2,69,2,67,2],[65,3,64,1,62,2],
 [62,1,65,1,69,1,72,2,74,1],[79,3,77,1,76,2],[72,1,74,2,69,1,67,2],[65,2,64,1,62,3] ];
// A second air for upland travel. The reed waits through the harp's
// pickup; the two trade the rising fourth, then leave the last beat bare.
const reply=[[0,1,65,1,69,2,72,2],[74,3,72,1,69,2],[67,2,70,1,74,2,72,1],[69,4,0,2],
 [0,1,72,1,74,1,77,2,76,1],[74,2,69,1,67,2,65,1],[64,2,67,1,69,2,64,1],[62,5,0,1]];
const roots=[53,50,43,46,53,43,45,50];
const bass=[50,53,43,46,50,48,45,50],f=(m:number)=>440*2**((m-69)/12);
type State=ReturnType<typeof createPlayer>['st'];
export function soundscape(c:BaseAudioContext){
 const master=c.createGain(),bed=c.createGain(),score=c.createGain(),tone=c.createBiquadFilter(),limiter=c.createDynamicsCompressor();
 bed.connect(tone);tone.type='lowpass';tone.Q.value=.4;tone.frequency.value=16000;tone.connect(master);score.connect(master);
 master.gain.value=.66;master.connect(limiter).connect(c.destination);limiter.threshold.value=-14;limiter.ratio.value=3.5;
 // Early reflections are much shorter than the hall tail. The wet level
 // follows the listener rather than individual footsteps, so a vaulted road
 // and a reed bed do not sound like the same room.
 const echo=c.createDelay(.5),echoGain=c.createGain(),stone=c.createBiquadFilter();
 echo.delayTime.value=.132;echoGain.gain.value=0;stone.type='lowpass';stone.frequency.value=2300;
 bed.connect(echo).connect(stone).connect(echoGain).connect(master);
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
 function tick(hz:number,loud:number,duration:number,q=1,delay=0,direction=0){
   const t=c.currentTime+.01+delay,src=c.createBufferSource(),bp=c.createBiquadFilter(),env=c.createGain();
   src.buffer=buffer;bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(loud,t+.008);env.gain.exponentialRampToValueAtTime(.0001,t+duration);
   const stereo=c.createStereoPanner();stereo.pan.value=direction;src.connect(bp).connect(env).connect(stereo);stereo.connect(bed);stereo.connect(verb);src.start(t,Math.random()*2,duration);
 }
 // Reuse periodic waves instead of rebuilding their octave tables on each note.
 function wave(partials:number[]){return c.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials));}
 const voices={bow:wave([0,1,.43,.218,.154,.069,.049,.029,.012,.009]),reed:wave([0,1,.076,.158,.061,.031]),harp:wave([0,1,.326,.149,.068]),bell:wave([0,1,.23,.048,.14,.1])};
 function note(m:number,start:number,dur:number,amp:number,type:keyof typeof voices,pos=0){
   const o=c.createOscillator(),g=c.createGain(),pan=c.createStereoPanner();
   const string=type==='bow',pluck=type==='harp'||type==='bell';
   o.setPeriodicWave(voices[type]);o.frequency.value=f(m);
   // The reed settles into pitch, the strings have four-millisecond bow
   // offsets, and the harp has an initial, slightly sharp, string transient.
   o.detune.setValueAtTime(pluck?6:string?-3:-8,start);
   o.detune.linearRampToValueAtTime(pos*3.1,start+(pluck?.038:.115));
   const a=pluck?.011:string?.186:.098;
   g.gain.setValueAtTime(.00001,start);g.gain.linearRampToValueAtTime(amp,start+a);
   if(!pluck){g.gain.linearRampToValueAtTime(amp*.76,start+Math.max(a,dur*.84));
     const vib=c.createOscillator(),depth=c.createGain();vib.frequency.value=4.78+pos;depth.gain.setValueAtTime(0,start);depth.gain.linearRampToValueAtTime(f(m)*.0022,start+Math.min(.39,dur*.6));vib.connect(depth).connect(o.frequency);vib.start(start);vib.stop(start+dur+.7);
   }
   g.gain.exponentialRampToValueAtTime(.00001,start+dur+(pluck?.27:.62));pan.pan.value=pos;
   if(string){
     const air=c.createBiquadFilter();air.type='lowpass';air.Q.value=.29;
     air.frequency.setValueAtTime(795+f(m),start);air.frequency.exponentialRampToValueAtTime(1760+f(m),start+a);
     air.frequency.exponentialRampToValueAtTime(620+f(m),start+dur+.29);o.connect(air).connect(g);
   }else o.connect(g);
   g.connect(pan).connect(type==='bell'?bed:score);o.start(start);o.stop(start+dur+.72);
 }
 let beat=0,bar=0,begin=-1,night=false,lastStep=0,lastSound=-1,nextPhrase=0;
 let previousHit=-1,previousPaddle=-1,side=1,announced='',inMenu=false;
 const orient=(s:number,z:number,yaw:number,at:State)=>{
   const a=offset(s-at.s),b=z-at.z;
   return (b*Math.cos(yaw)-a*Math.sin(yaw))/(Math.hypot(a,b)||1);
 };
 let answering=false,phrase=0;
 function play(area:number,answer=false){begin=area;answering=answer;bar=0;beat=c.currentTime+.18;}
 function cue(tag:string){
   if(tag==='wing'){tick(680,.46,.66);tick(2260,.19,.34,.88,.1);}
   if(tag==='water')tick(1136,.65,.84,.55);
   if(tag==='turn')tick(2860,.108,.16);
   if(tag==='mark'){note(81,c.currentTime,.72,.046,'bell');note(74,c.currentTime+.128,.62,.045,'bell');}
   if(tag==='mill'){for(let j=0;j<7;j++)tick(224+j*57,.37,.44,2,j*.22);tick(130,.87,.89,.8,1.74);}
   if(tag==='land'){tick(185,.37,.24,.98);tick(835,.15,.15,.84,.04);}
   if(tag==='bound'){note(62,c.currentTime+.04,1.9,.051,'bell');note(69,c.currentTime+.26,2.24,.044,'bell');play(4);}
   if(tag==='dawn'){note(74,c.currentTime,1.9,.034,'bell',.38);note(72,c.currentTime+.51,1.5,.034,'bell',-.34);}
   if(tag==='paper'){tick(2860,.094,.24,.66);tick(1680,.127,.27,.66,.081);}
 }
 function barAt(at:number,index:number,area:number,answer=false){
    if(answer){
      const beat=[.482,.37,.512,.431,.353,.46,.408,.5][area],base=roots[index],line=reply[index];
      const echo=(area===2||area===6||index>3);
      note(base,at+.011,beat*5.3,.056,'bow',-.24);
      note(base+19,at+beat*.5,beat*4.5,.025,'bow',.33);
      for(const [i,pitch] of [[0,12],[1,19],[2.5,24],[4.5,19]]){
        if(index===7&&i>2)break;
        note(base+pitch,at+beat*i,beat*2.75,.044-i*.004,'harp',-.52+i*.14);
      }
      let pos=0;
      for(let k=0;k<line.length;k+=2){
        const m=line[k],len=line[k+1];
        if(m)note(m,at+beat*pos,beat*len*.91,.069,echo?'bow':'reed',echo?-.18:.19);
        pos+=len;
      }
      if(index===3||index===5)for(const [i,n] of [62,65,69].entries())note(n,at+(3+i)*beat,beat*1.32,.036,'harp',.47);
      return at+beat*6;
    }
    const march=area===4,beatLen=march?.328:area===0?.481:.415;
    const base=bass[index],line=tune[index];
    if(march){
      // The court version steps in pairs; the harbor takes a longer breath.
      for(const i of [0,3]){
        note(base+12,at+i*beatLen,beatLen*1.31,.055,'harp',-.38);
        note(base+19,at+i*beatLen+.042,beatLen*1.5,.034,'reed',-.26);
      }
    }else if(area===0||area===7){
      note(base+24,at+beatLen*3.5,beatLen*2.8,.027,'harp',-.55);
      if(index%2===1)note(base+19,at+beatLen*4.25,beatLen*2,.028,'bow',.48);
    }
    note(base,at,beatLen*6,.061,'bow',-.24);note(base+7,at+beatLen*.24,beatLen*5.6,.032,'bow',.14);
    for(let i=0;i<6;i++)if(i!==3||march)note(base+[12,19,24,19,12,19][i],at+beatLen*i,beatLen*4,.041/(1+i*.18),'harp',.38);
    let t=at;
    for(let k=0;k<line.length;k+=2){
      const length=line[k+1]*beatLen;note(line[k]+(area===2?-12:0),t,length*.99,.071,march||area===5?'bow':'reed',-.07);
      if(march||index>4)note(line[k]-12,t+.024,length*.93,.032,'bow',.21);t+=length;
    }
    return t;
 }

 function mix(paused:boolean,volume:number,music:number){
   if(paused!==inMenu){inMenu=paused;if(!paused&&beat<c.currentTime)beat=c.currentTime+.075;}
   master.gain.setTargetAtTime(volume*(paused?.29:.84),c.currentTime,.07);
   bed.gain.setTargetAtTime(paused?.25:1,c.currentTime,.089);
   score.gain.setTargetAtTime(music*1.64,c.currentTime,.13);
 }
 return {play,cue,barAt,mix,update(st:State,yaw:number,area:number,day:number,muted:boolean,volume:number,music:number,caption?:(s:string)=>void,clock=c.currentTime,working=day>.46){
   const now=c.currentTime,elapsed=Math.min(.25,now-lastSound);
   if(elapsed<.064)return;lastSound=now;
   mix(muted,volume,music);
   const flying=st.mode==='glide',swim=st.mode==='swim',v=valley(st.s);
   const distance=(s:number,z:number,h:number)=>Math.hypot(gap(st,{s,z}),st.h-h);
   const d=Math.hypot(Math.max(0,Math.abs(st.z-v.centre)-v.width),Math.max(0,st.h-v.level));
   const falls=distance(16356,0,Math.max(150,Math.min(st.h,200)));
   const wheel=distance(4467,-19,20),spring=distance(14480,-76,260);
   const pan=Math.cos(yaw)*Math.sign(v.centre-st.z)*.75;
   const fallsPan=orient(16368,0,yaw,st),vault=Math.abs(st.s-12800)<24&&Math.abs(st.z)<228&&Math.abs(st.h-272)<8;
   const town=seats[area],shop=distance(town.s+9.4,town.z-4,town.h+1),workPan=orient(town.s+9.4,town.z-4,yaw,st);
   const inRoom=distance(town.s,town.z-17,town.h)<5;
   const str=1/(1+(shop/12)**2);
   const {strike,paddle}=workday(clock);
   const slate=vault||inRoom||falls<65;
   echoGain.gain.setTargetAtTime(vault?.32:falls<60?.16:inRoom?.12:.009,now,.22);
   reflected.gain.setTargetAtTime(slate?.27:.147,now,.47);
   const message=falls<110?'Water thunders through the seven arches':spring<28?'Water pulses beneath the stone':wheel<26?'The wheel dips into the millrace':shop<21&&working?'A mallet strikes the workbench':vault&&st.mode==='ground'&&st.speed>.65?'Footsteps echo inside the bridge':d<13&&!swim?'Water close by':'';
   if(message!==announced){announced=message;if(message)caption?.(message);}
   if(working&&shop<66&&previousHit>=0&&strike!==previousHit){
     const pitch=[431,321,616,336,572,493,936,316][area],j=(strike+2)%3;
     tick(pitch*(1+.029*j),str*(j===2?.18:.34),.388,6,0,workPan);
     tick(2600,str*.12,.092,1.8,0,workPan);
   }
   if(wheel<78&&previousPaddle>=0&&paddle!==previousPaddle){
     const wood=orient(4467,-19,yaw,st),level=1/(1+(wheel/19)**2);
     tick(285+13*(paddle%3),.26*level,.52,7,0,wood);
     tick(1290,.31*level,.85,.63,.055,wood);tick(2980,.12*level,.59,1.1,.21,wood);
   }
   previousHit=strike;previousPaddle=paddle;
   wind((.071+.015*Math.sin(now*.64)+(flying?.16:.0))*(.69+.31*day),.18*sin(now*.18),now);
   rush((flying?.039+Math.max(0,-st.vh)*.006:0)+.19/(1+(falls/72)**2),fallsPan,now);
   const rising=(.12+.092*Math.cos(clock*2.41))/(1+(spring/12)**2);
   river(.082/(1+d/21)+.125/(1+(falls/47)**2)+rising,spring<38?orient(14480,-76,yaw,st):falls<90?fallsPan:pan,now);cloth(flying?.058+.024*Math.sin(6*now):0,-.24,now);
   tone.frequency.setTargetAtTime(st.submerged>.32?580:15000,now,.09);
   if((st.mode==='ground'||swim||st.mode==='climb')&&st.speed>.65&&now>lastStep){
     const step=swim?.48:Math.min(.67,(1.23+Math.min(5,st.speed)*.335)/(2*st.speed));lastStep=now+step;side*=-1;
     const timber=!swim&&(inRoom||Math.abs(st.s-4500)<3&&Math.abs(st.z)<53||Math.abs(st.s-22500)<24&&Math.abs(st.z+111)<52);
     if(timber)tick(182+side*16,.13,.38,4.1,.012,side*.1);
     tick((swim?894:timber?335:slate?482:248)*(1+Math.random()*.096),swim?.162:.227,swim?.48:.214,timber?2.2:.88,0,side*.09);
     tick(swim?2390:slate?1740:1024,slate?.081:.049,.15,1,.028,side*.16);
   }
   if(begin<0&&now>nextPhrase)play(area,(phrase++%2===1)!==(area===2||area===3||area===6));
   while(begin>=0&&beat<now+.66){
     beat=barAt(Math.max(beat,now+.02),bar++,begin,answering);
     if(bar>=8){begin=-1;nextPhrase=beat+29+Math.random()*47;}
   }
   if(day<.15&&!night){night=true;note(57,now+.04,3,.069,'bell');}
   if(day>.35&&night){night=false;cue('dawn');}
 }};
}
const sin=Math.sin;
