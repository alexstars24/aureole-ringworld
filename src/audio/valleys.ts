// Schedule the same score one bar ahead in play or in the listening study.
import { bars, programme, unfold, type Air } from './score.ts';
import { bell as registry, dispatchNumber } from '../ring/dispatch.ts';
import { vents, discharge } from '../ring/formations.ts';
import { cascadeAt, springSteps } from '../ring/sky-islands.ts';
import { waveAt } from '../ring/water.ts';
import { airAt } from '../ring/wind.ts';
import { valley, gap, offset } from '../ring/country.ts';
import { workday,market } from '../ring/workday.ts';
import { seats } from '../ring/country.ts';
import { acoustics, resonances, type GroundProbe } from './landscape.ts';
import { voices as streetVoices } from './voices.ts';
import type { StreetNoise } from '../ring/conversation.ts';
import type { Walker } from '../ring/townsfolk.ts';
import type { Body } from '../game/player.ts';
const tune=[ [69,2,72,1,74,3],[76,1,77,2,76,1,72,2],[74,2,69,2,67,2],[65,3,64,1,62,2],
 [62,1,65,1,69,1,72,2,74,1],[79,3,77,1,76,2],[72,1,74,2,69,1,67,2],[65,2,64,1,62,3] ];
// A second air for upland travel. The whistle waits through the harp's
// pickup; the two trade the rising fourth, then leave the last beat bare.
const reply=[[0,1,65,1,69,2,72,2],[74,3,72,1,69,2],[67,2,70,1,74,2,72,1],[69,4,0,2],
 [0,1,72,1,74,1,77,2,76,1],[74,2,69,1,67,2,65,1],[64,2,67,1,69,2,64,1],[62,5,0,1]];
// Across the water. A descending four-note call floats above a held fifth;
// the answer arrives on the other bank an eighth note before the downbeat.
const stillWater=[
  [50,57,65,76,74,0], [46,53,62,72,69,65], [48,55,64,67,69,72], [43,50,62,70,0,0],
  [46,53,62,77,76,74], [41,48,60,72,69,0], [45,52,62,64,67,64], [50,57,65,62,0,0],
];
// A long crossing: the low whistle enters after the turn, leaving two
// complete bars for the rigging and the sound of the valley below.
const crossing=[
 [50,57,0,0],[48,55,69,74],[46,53,77,76],[43,50,74,0],
 [41,48,0,0],[43,50,69,72],[45,52,71,69],[50,57,62,0],
];
const roots=[53,50,43,46,53,43,45,50];
const bass=[50,53,43,46,50,48,45,50],f=(m:number)=>440*2**((m-69)/12);
type Listener=Pick<Body,'s'|'z'|'h'|'mode'|'speed'|'vh'|'submerged'|'groundS'|'groundZ'> & {trim?:number};
export function soundscape(c:BaseAudioContext,probe?:GroundProbe){
 const immersion=c.createGain();
 const master=c.createGain(),bed=c.createGain(),score=c.createGain(),tone=c.createBiquadFilter(),limiter=c.createDynamicsCompressor();
 bed.connect(tone);tone.type='lowpass';tone.Q.value=.4;tone.frequency.value=16000;tone.connect(immersion).connect(master);score.connect(master);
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
   const src=c.createBufferSource(),bp=c.createBiquadFilter(),g=c.createGain(),pan=c.createStereoPanner();src.buffer=buffer;src.loop=true;src.playbackRate.value=.85+.3*Math.random();
   bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;g.gain.value=0;src.connect(bp).connect(g).connect(pan).connect(bed);src.start(0,Math.random()*3);
   return (v:number,p:number,t:number)=>{g.gain.setTargetAtTime(v,t,.39);pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,p)),t,.24);};
 }
 const ring=resonances(c,bed);
 const runnel=noiseLayer(1160,1.08),spindrift=noiseLayer(4870,.73);
 const leaves=noiseLayer(3320,1.06),branches=noiseLayer(764,1.77),fire=noiseLayer(546,1.3),thunder=noiseLayer(216,1.22);
 let lastRuling:number|undefined;
 let nextLap=0;
 let nextDrop=0,nextSpark=0,nextBell=5;
 const rush=noiseLayer(1060,.82),river=noiseLayer(2580,.57),cloth=noiseLayer(684,2.02);
 function tick(hz:number,loud:number,duration:number,q=1,delay=0,direction=0){
   const t=c.currentTime+.01+delay,src=c.createBufferSource(),bp=c.createBiquadFilter(),env=c.createGain();
   src.buffer=buffer;bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(loud,t+.008);env.gain.exponentialRampToValueAtTime(.0001,t+duration);
   const stereo=c.createStereoPanner();stereo.pan.value=direction;src.connect(bp).connect(env).connect(stereo);stereo.connect(bed);stereo.connect(verb);src.start(t,Math.random()*2,duration);
 }
 // Reuse periodic waves instead of rebuilding their octave tables on each note.
 function wave(partials:number[]){return c.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials));}
 const voices={bow:wave([0,1,.43,.218,.154,.069,.049,.029,.012,.009]),whistle:wave([0,1,.182,.044,.019,.009]),reed:wave([0,1,.076,.158,.061,.031]),harp:wave([0,1,.326,.149,.068]),bell:wave([0,1,.23,.048,.14,.1])};
 function note(m:number,start:number,dur:number,amp:number,type:keyof typeof voices,pos=0){
   const o=c.createOscillator(),g=c.createGain(),pan=c.createStereoPanner();
   const string=type==='bow',pluck=type==='harp'||type==='bell';
   o.setPeriodicWave(voices[type]);o.frequency.value=f(m);
   const pipe=type==='whistle',cut=dur<.09;
   // Let a short cut close before the principal note. Delay vibrato
   // until after the whistle player has settled into a sustained note.
   o.detune.setValueAtTime(pluck?6:string?-3:-8,start);
   o.detune.linearRampToValueAtTime(pos*3.1,start+Math.min(dur*.48,pluck?.038:.115));
   const a=Math.min(dur*.24,pluck?.011:string?.186:pipe?.065:.098);
   g.gain.setValueAtTime(.00001,start);g.gain.linearRampToValueAtTime(amp,start+a);
   if(!pluck){g.gain.linearRampToValueAtTime(amp*.76,start+Math.max(a,dur*.84));
     if(!cut&&(!pipe||dur>.55)){
       const vib=c.createOscillator(),depth=c.createGain();
       vib.frequency.value=4.78+pos;
       depth.gain.setValueAtTime(0,start+(pipe?.26:0));
       depth.gain.linearRampToValueAtTime(f(m)*(pipe?.003:.0022),start+Math.min(pipe?.67:.39,dur*.75));
       vib.connect(depth).connect(o.frequency);vib.start(start);vib.stop(start+dur+.7);
     }
   }
   g.gain.exponentialRampToValueAtTime(.00001,start+dur+(cut?.018:pluck?.27:pipe?.14:.62));pan.pan.value=pos;
   if(string){
     const air=c.createBiquadFilter();air.type='lowpass';air.Q.value=.29;
     air.frequency.setValueAtTime(795+f(m),start);air.frequency.exponentialRampToValueAtTime(1760+f(m),start+a);
     air.frequency.exponentialRampToValueAtTime(620+f(m),start+dur+.29);o.connect(air).connect(g);
   }else if(type==='harp'){
     // A plucked string loses its upper partials well before the fundamental.
     const soundboard=c.createBiquadFilter();soundboard.type='lowpass';soundboard.Q.value=.46;
     soundboard.frequency.setValueAtTime(f(m)*5,start);
     soundboard.frequency.exponentialRampToValueAtTime(f(m)*1.22,start+dur*.78);
     o.connect(soundboard).connect(g);
   }else o.connect(g);
   g.connect(pan).connect(type==='bell'?bed:score);o.start(start);o.stop(start+dur+.72);
 }
 let beat=0,bar=0,begin=-1,night=false,lastStep=0,lastSound=-1,contact=0,wading=false;
 const programmeClock=programme();
 let previousHit=-1,previousPaddle=-1,side=1,announced='',inMenu=false;
 const orient=(s:number,z:number,yaw:number,at:Listener)=>{
   const a=offset(s-at.s),b=z-at.z;
   return (b*Math.cos(yaw)-a*Math.sin(yaw))/(Math.hypot(a,b)||1);
 };
 const speak=streetVoices(c,bed,buffer);
 function street(at:Listener,yaw:number,w:Pick<Walker,'s'|'z'|'height'|'seed'|'phase'|'pace'|'scale'>,kind:StreetNoise,wall:boolean){
   const d=Math.hypot(gap(w,at),w.height-at.h),radius=kind==='step'?7:kind==='draw'?18:15;
   if(d>=radius)return;
   const pan=.84*orient(w.s,w.z,yaw,at);
   const a=(wall?.138:1)*Math.min(1,(radius-d)*.28)/(1+(d/(kind==='step'?2.7:4.84))**2);
   const hit=(hz:number,gain:number,duration:number,q:number,delay=0)=>tick(hz,gain*a,duration,q,delay,pan);
   switch(kind){
     case 'step':
       hit(215/w.scale,.084*w.pace,.091,1.1);
       hit(1364+Math.cos(w.phase)*168,.039*w.pace,.108,.63,.024);break;
     case 'turn':
       hit(682,.122,.48,3);hit(1620,.063,.45,1.75,.15);break;
     case 'bind':
       hit(3181,.083,.24,.72);hit(1913,.092,.16,1,.21);break;
     case 'measure':
       hit(614,.15,.092,2);hit(418,.094,.12,1.5,.26);break;
     case 'load':
       hit(221,.26,.183,1);hit(942,.096,.216,.7,.03);break;
     case 'shuttle':case 'draw':mechanism(kind,hit);break;
     default:speak(kind,w.seed,Math.floor(w.phase),a*.52,pan,wall);
   }
 }
 function mechanism(kind:'shuttle'|'draw',hit:(hz:number,gain:number,duration:number,q:number,delay?:number)=>void){
   if(kind==='shuttle'){
     hit(738,.164,.086,1.8,.048);hit(1640,.092,.38,.38,.103);
     hit(535,.211,.073,.84,.51);hit(296,.188,.13,1.5,.638);
   }else{
     for(const t of [0,.19,.38,.57,1.15,1.39,1.63,1.87,2.11])hit(352+59*Math.sin(5*t),.13,.18,4,t);
     hit(780,.29,.43,.46,.74);hit(374,.23,.37,.72,.91);hit(244,.19,.21,1.2,2.89);
   }
 }
 let theme:Air='quay';
 function barAt(at:number,bar:number,area:number,theme:Air){
   const section=Math.floor(bar/8),index=bar%8;
   if(section%2===0)return unfold(note,at,bar,theme,area);
   const contrast:Air=theme==='quay'?'upland':theme==='upland'?'water':theme==='crossing'?'upland':'quay';
   // Reprise in a different register with a sustained answer to the theme.
   const air=section===3?contrast:theme;
   const next=airAtBar(at,index,area,air);
   if(section===5){
     const root=air==='quay'?bass[index]:air==='upland'?roots[index]:air==='water'?stillWater[index][0]:crossing[index][0];
     note(root-12,at,(next-at)*1.03,.034,'bow',-.35);
     note(root+19,at+(next-at)*.39,(next-at)*.62,.031,'reed',.45);
   }
   return next;
 }
 let footing:ReturnType<typeof acoustics>['surface']='grass';
 function hoof(side:number,row:number,speed:number){
   const force=(.54+.46*Math.min(1,speed/8))*(.82+row*.25);
   const hard=footing==='stone'||footing==='wood'||footing==='ice';
   tick((hard?368:137)*(1+.15*row),.111*force,.132,hard?2.72:1.18,0,-.17*side);
   tick(hard?1551:697,(hard?.076:.036)*force,.089,1.3,.012,-.25*side);
   if(row>0&&side>0)tick(3442,.031*force,.165,2.21,.068,.23);
 }
 function cue(tag:string,size=1){
   if(tag==='tack'){
     tick(297,.13,.173,1.76);tick(992,.077,.142,2.7,.16);ring(c.currentTime+.09,1283,.226,.012,.21);
   }
   if(tag==='crystal'){
     const root=987/Math.sqrt(size);
     tick(1934,.073,.113,2.43);
     ring(c.currentTime+.008,root,2.31,.071,0);
     ring(c.currentTime+.012,root*2.032,.87,.024,.1);
     ring(c.currentTime+.197,root*.994,1.42,.023,-.74);
     ring(c.currentTime+.452,root*1.003,1.29,.012,.61);
   }
   if(tag==='strike'){tick(3130,.17,.064,1.21);tick(1130,.15,.36,.5,.061);}
   if(tag==='snuff'){tick(1320,.14,.21,.42);tick(410,.15,.083,1.4,.078);}
   if(tag==='shuttle'||tag==='draw')mechanism(tag,tick);
   if(tag==='wing'){tick(680,.46,.66);tick(2260,.19,.34,.88,.1);}
   if(tag==='water')tick(1136,.65,.84,.55);
   if(tag==='turn')tick(2860,.108,.16);
   if(tag==='mark'){note(81,c.currentTime,.72,.046,'bell');note(74,c.currentTime+.128,.62,.045,'bell');}
   if(tag==='mill'){for(let j=0;j<7;j++)tick(224+j*57,.37,.44,2,j*.22);tick(130,.87,.89,.8,1.74);}
   if(tag==='cap'){
     ring(c.currentTime,227,1.38,.082,0);
     ring(c.currentTime+.62,456,2.72,.037,-.39);
     ring(c.currentTime+1.73,339,3.15,.029,.54);
   }
   if(tag==='shutter'){
     tick(361,.12,.19,.64);tick(298,.097,.57,.7,.11);
     ring(c.currentTime+.81,186,.28,.041,.2);
   }
   if(tag==='oar'){
     ring(c.currentTime,159,.22,.028,-.28);
     tick(612,.12,.27,.43,.042,-.65);tick(807,.14,.35,.46,.092,.69);
   }
   if(tag==='land'){tick(185,.37,.24,.98);tick(835,.15,.15,.84,.04);}
   if(tag==='bound'){note(62,c.currentTime+.04,1.9,.051,'bell');note(69,c.currentTime+.26,2.24,.044,'bell');}
   if(tag==='dawn'){note(74,c.currentTime,1.9,.034,'bell',.38);note(72,c.currentTime+.51,1.5,.034,'bell',-.34);}
   if(tag==='paper'){tick(2860,.094,.24,.66);tick(1680,.127,.27,.66,.081);}
 }
 function airAtBar(at:number,index:number,area:number,answer:Air){
    if(answer==='crossing'){
      const [base,fifth,call,fall]=crossing[index],beat=.47;
      note(base,at,beat*6.35,.042,'bow',-.28);
      note(fifth,at+beat*.34,beat*5.8,.026,'bow',.24);
      note(base+24,at+beat*.5,beat*3.1,.038,'harp',-.47);
      if(call)note(call,at+beat,beat*(fall?2.7:4.39),.046,'whistle',.16);
      if(fall)note(fall,at+beat*3.9,beat*2.63,.045,'whistle',.12);
      if(index===3||index===6)note(fifth+12,at+beat*4.82,beat*2.19,.032,'harp',.52);
      return at+beat*6;
    }
    if(answer==='water'){
      const [bass,fifth,middle,call,reply,tail]=stillWater[index],beat=area===5?.424:area===7?.477:.456;
      const low=area===2||area===3||area===4;
      note(bass,at,beat*6.36,.053,'bow',-.35);
      note(fifth,at+.085,beat*5.84,.031,'bow',.22);
      note(middle,at+beat*.4,beat*4.2,.032,'reed',-.12);
      for(const [i,pitch] of [[0,bass+12],[1.5,fifth+12],[2,middle],[4.5,bass+24]]){
        if(i>2&&(index===3||index===7))break;
        note(pitch,at+beat*i,beat*2.36,.047-i*.005,'harp',-.56+i*.15);
      }
      note(call,at+beat*.52,beat*(reply?2.48:4.7),.061,low?'bow':'whistle',.22);
      if(reply)note(reply,at+beat*3,beat*(tail?1.9:2.7),.055,'bow',.07);
      if(tail)note(tail,at+beat*5.5,beat*1.38,.049,'harp',-.43);
      if(index>3&&index<7)note(call-12,at+beat*.57,beat*3.18,.035,'bow',-.26);
      return at+beat*6;
    }
    if(answer==='upland'){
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
        if(m)note(m,at+beat*pos,beat*len*.91,.069,echo?'bow':'whistle',echo?-.18:.19);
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
 return {cue,barAt,mix,hoof,street,step(side:number,wet=false){contact=side;wading=wet;},update(st:Listener,yaw:number,area:number,day:number,muted:boolean,volume:number,music:number,caption?:(s:string)=>void,clock=c.currentTime,working=day>.46){
   const now=c.currentTime,elapsed=Math.min(.25,now-lastSound);
   if(elapsed<.064&&!contact)return;lastSound=now;
   mix(muted,volume,music);
   const flying=st.mode==='glide'||st.mode==='flight',swim=st.mode==='swim',v=valley(st.s);
   const distance=(s:number,z:number,h:number)=>Math.hypot(gap(st,{s,z}),st.h-h);
   const d=Math.hypot(Math.max(0,Math.abs(st.z-v.centre)-v.width),Math.max(0,st.h-v.level));
   const skyFall=cascadeAt(clock,st.h);
   const nearSky=distance(skyFall.s,skyFall.z,skyFall.h);
   const impact=cascadeAt(clock);
   const footDistance=distance(impact.s,impact.z,impact.h);
   const impactPan=orient(impact.s,impact.z,yaw,st);
   const lowFall=distance(16356,0,Math.max(150,Math.min(st.h,200)));
   const falls=Math.min(lowFall,nearSky);
   const wheel=distance(4467,-19,20),spring=distance(14480,-76,260);
   const fallsPan=nearSky<lowFall?orient(skyFall.s,skyFall.z,yaw,st):orient(16368,0,yaw,st);
   const env=acoustics(st,area,probe);
   const {room:inRoom,vault,gallery,cave,canopy}=env;
   const surface=contact&&wading?'water':env.surface;
   footing=surface;
   const town=seats[area],shop=distance(town.s+market.counter,town.z+market.z,town.h+1),workPan=orient(town.s+market.counter,town.z+market.z,yaw,st);
   const chamber=Math.min(1,Math.max(0,(env.headroom-2.5)/7.5));
   const outside=inRoom?.19+.64*env.aperture:cave?.104+.2*chamber:gallery?.65:1;
   const str=outside/(1+(shop/12)**2);
   const {strike,paddle}=workday(clock);
   const stoneHall=vault||gallery||cave,under=st.submerged>.32;
   echo.delayTime.setTargetAtTime(inRoom?.029:cave?.027+.084*chamber:gallery?.077:vault?.149:.224,now,.12);
   echoGain.gain.setTargetAtTime(under?.004:cave?.146+.168*chamber:stoneHall?.28:falls<60?.16:inRoom?.074:.02,now,.22);
   reflected.gain.setTargetAtTime(under?.065:cave?.149+.242*chamber:stoneHall?.266:inRoom?.089:.144,now,.47);
   const air=airAt(st.s,st.z,clock),rustle=Math.max(0,(air-.43)/.57)**2;
   // A moving underground watercourse is still audible from the upper
   // path. Its position follows the lower meander when the head turns.
   let headwater=0,panSum=0;
   for(const q of springSteps){
     const gain=1/(1+(distance(q.s,q.z,q.h)/6)**2);
     if(gain<.01)continue;
     headwater+=gain;
     panSum+=gain*orient(q.s,q.z,yaw,st);
   }
   const brook=env.torrent+headwater*outside*.85;
   runnel((.071+.018*sin(clock*1.6)+.007*sin(clock*.74))*brook,
     headwater>0?.84*panSum/headwater:brook>0?.84*orient(st.s,env.channel,yaw,st):0,now);
   const skim=Math.max(0,air-.62)*env.drift;
   spindrift(skim*.066*outside,.73*sin(.34-yaw),now);
   if(cave&&now>nextDrop&&!under){
     nextDrop=now+.35+Math.random()*2.18;
     const pan=Math.random()*1.6-.8;
     tick(2790,.027,.061,1.36,.005,pan);
     ring(now+.021,712+Math.random()*460,.24,.011,pan);
     if(env.torrent>.31){
       tick(1270,.042*brook,.143,.84,.053,pan);
       ring(now+.089,437+Math.random()*220,.19,.006*brook,pan);
     }
   }
   const hearth=env.hearth;
   const firePan=hearth?orient(hearth.s,hearth.z,yaw,st):0;
   const heat=hearth?1/(1+(distance(hearth.s,hearth.z,hearth.h)/3.9)**2):0;
   leaves(rustle*outside*canopy*.062,.68*sin(clock*.33),now);
   branches(rustle*outside*canopy*.071,-.61*sin(clock*.37+.34),now);
   fire(heat*(.102+.036*sin(clock*5.7)),firePan,now);
   const bell=distance(1517,-619,43), bellPan=orient(1517,-619,yaw,st);
   if(bell<314&&now>nextBell&&working&&!under){
     const strength=.073*outside/(1+(bell/89)**1.65);
     ring(now+.01,293.67,6.8,strength,bellPan,true);
     ring(now+1.72,220,7.2,strength*.83,bellPan,true);
     nextBell=now+78;caption?.('Two bells over the water');
   }
   // A single low stroke when the new ruling reaches the public desk.
   // Advance the stamp even out of earshot; returning is not a delivery.
   const stamp=dispatchNumber({upper:false,reply:true},clock);
   if(lastRuling!==undefined&&stamp!==lastRuling&&!under){
     const range=distance(registry.s,registry.z,registry.h);
     if(range<360){
       const power=.092*(inRoom?.55:outside)/(1+(range/118)**1.68);
       ring(now+.02,164.81,8.4,power,orient(registry.s,registry.z,yaw,st),true);
       caption?.('The registry bell');
     }
   }
   lastRuling=stamp;
   if(now>nextSpark&&heat>0){
     nextSpark=now+.089+Math.random()**2*.61;
     const flicker=.028+Math.random()*.139;
     tick(670+Math.random()*1160,flicker*heat,.034+Math.random()*.101,1.55,0,firePan);
     if(flicker>.14)tick(3430,.083*heat,.049,.97,.046,firePan);
   }
   const message=env.domestic?'A fire crackles on the hearth':nearSky<110?(footDistance<54?'Water breaks across the reservoir':'Water rushes over the island edge'):lowFall<110?'Water thunders through the seven arches':spring<28?'Water pulses beneath the stone':wheel<26?'The wheel dips into the millrace':shop<21&&working?'A mallet strikes the workbench':vault&&st.mode==='ground'&&st.speed>.65?'Footsteps echo inside the bridge':'';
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
   const flightAir=flying?Math.min(1,Math.hypot(st.speed,st.vh)/23):0;
   const fallGain=(d:number)=>Math.min(1,Math.max(0,(240-d)/96))/(1+(d/62)**2);
   const violence=fallGain(falls),sink=under?.29:1;
   let steam=0,plume=0;
   for(const v of vents){
     const range=distance(v.s,v.z,v.h);
     if(range>210)continue;
     const force=discharge(clock-range/340,v.delay)*Math.sqrt(v.jet/32)/(1+(range/42)**2);
     if(force>steam){steam=force;plume=orient(v.s,v.z,yaw,st);}
   }
   const source=steam>violence?plume:fallsPan;
   rush((flying?.04*flightAir+Math.max(0,-st.vh)*.005:0)+(.18*violence+.31*steam)*outside,source,now);
   // The hiss follows the falling sheet. The low impact belongs to
   // the plunge pool, heard much more faintly up at the lip.
   const impactPower=fallGain(Math.min(footDistance,lowFall));
   const rumblePan=steam>impactPower?plume:footDistance<lowFall?impactPan:fallsPan;
   thunder((.17*impactPower+.21*steam)*outside*(.9+.1*sin((clock-Math.min(footDistance,lowFall)/340)*1.61)),rumblePan*.47,now);
   // Sample two swash points on the actual bank. A rising crest
   // presses into gravel; the quieter return drains through it.
   if(probe&&!inRoom&&!cave&&!under&&now>nextLap&&Math.abs(env.bank)<9){
     nextLap=now+.18;
     const edge=(s:number,z:number)=>probe(s,z,st.h).bank??0;
     const a=edge(st.s+2,st.z)-edge(st.s-2,st.z),b=edge(st.s,st.z+2)-edge(st.s,st.z-2);
     const len=Math.hypot(a,b),d=env.bank;
     if(len>.5){
       const x=st.s-a*d/len,z=st.z-b*d/len;
       for(const sign of [-1,1]){
         const u=x+sign*b*3/len,v=z-sign*a*3/len;
         const bed=probe(u,v,st.h);
         if(Math.abs(bed.ground-st.h)>4||Math.abs(bed.bank??99)>3)continue;
         const crest=waveAt(u,v,clock).h;
         if(crest<.014||waveAt(u,v,clock-.19).h>=crest)continue;
         const level=(.024+crest*2.4)/(1+.055*d*d),pan=orient(u,v,yaw,st);
         tick(524,level,.49,.58,0,pan);tick(1880,level*.66,.71,.63,.086,pan);
         tick(934,level*.41,.69,.59,.42,pan);
         nextLap=now+2.8+Math.random()*2.4;break;
       }
     }
   }
   const rising=Math.min(1,Math.max(0,(72-spring)/26))*(.12+.092*Math.cos(clock*2.41))/(1+(spring/12)**2);
   river((.104*violence+rising)*outside,rising>0?orient(14480,-76,yaw,st):fallsPan,now);
   cloth(st.mode==='glide'?(.029+.045*air)*(.45+.55*flightAir)*(1-.59*(st.trim??0)):0,0,now);
   tone.frequency.setTargetAtTime(under?540:inRoom?6270+8430*env.aperture:cave?5790+chamber*5360:15900,now,.09);
   immersion.gain.setTargetAtTime(sink,now,.1);
   const foot=contact;contact=0;
   const stroke=(swim||st.mode==='climb')&&st.speed>.65&&now>lastStep;
   if((st.mode==='ground'&&foot)||stroke){
     if(foot)side=foot;
     else{side*=-1;lastStep=now+(swim?.48:.42);}
     const gain=Math.min(1.12,.46+st.speed*.135), shoe=side*.13;
     // Heel, sole, toe. Contact sounds belong to the surface underfoot.
     const [body,attack,scuff,level]={wood:[336,.189,1024,.052],wool:[247,.113,689,.02],stone:[489,.233,2136,.101],
       ice:[676,.137,3813,.092],sand:[259,.136,2674,.063],mud:[151,.19,746,.093],grit:[411,.157,3210,.084],
       grass:[223,.168,1656,.061],snow:[377,.121,2195,.073],needles:[348,.154,1833,.074],water:[894,.163,2360,.097]}[surface];
     tick(body*(.96+Math.random()*.096),attack*gain,swim?.48:.193,surface==='wood'?2.2:.92,0,shoe);
     tick(scuff*(.94+.12*Math.random()),level*gain,swim?.43:.19,1,.039,shoe*1.28);
     if(surface==='wood')ring(now+.027,173+side*9,.265,.027*gain,shoe);
     if(surface==='mud')tick(516,.067*gain,.134,.87,.109,shoe);
     if(surface==='grit'||surface==='sand')tick(1840+Math.random()*690,.075*gain,.214,surface==='sand'?.53:1.57,.074,shoe);
     if(surface==='ice')ring(now+.027,473+side*13,.148,.021*gain,shoe);
     if(surface==='stone')tick(1109,.094*gain,.079,2,.061,shoe);
     if(cave&&surface==='stone'){
       // A short reflected slap from the side opposite the foot.
       tick(730+side*48,.061*gain,.089,1.53,.026+.043*chamber,side*-.57);
     }
     if(surface==='sand'){
       tick(461,.091*gain,.137,.49,.062,shoe);
       tick(3089,.028*gain*(1+env.drift),.29,.71,.13,-shoe);
     }
     if(surface==='needles'||surface==='snow'||surface==='grass'){
       for(let i=0;i<3;i++)tick(1200+Math.random()*2000,level*gain*(i===0?.7:.38),.088,1.6,.044+i*.019,shoe);
     }
   }
   if(begin<0&&!muted&&music>0&&volume>0){
     const water=day<.35||area===5||area===7||d<19&&area!==0;
     const choice=programmeClock.listen(elapsed,st.speed>.42||Math.abs(st.vh)>.5,st.mode==='glide',
       water,area===2||area===3||area===6);
     if(choice){begin=area;theme=choice;bar=0;beat=now+.18;}
   }
   while(begin>=0&&!muted&&beat<now+.66){
     beat=barAt(Math.max(beat,now+.02),bar++,begin,theme);
     if(bar===bars){begin=-1;programmeClock.finish(beat-now);}
   }
   if(day<.15&&!night){night=true;note(57,now+.04,3,.069,'bell');}
   if(day>.35&&night){night=false;cue('dawn');}
 }};
}
const sin=Math.sin;
