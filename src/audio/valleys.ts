// Schedule the same score one bar ahead in play or in the listening study.
import { bearing, spatialBus, type Point } from './spatial.ts';
import { ensemble } from './ensemble.ts';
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
import {soundDefaults,type SoundLevels} from '../game/controls.ts';
import type { Body } from '../game/player.ts';
const f=(m:number)=>440*2**((m-69)/12);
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
 // One gain per source family, upstream of both room paths. A mute
 // must also silence scheduled notes and their sends, not just new hits.
 function channel(gain:number,send=false){
   const node=c.createGain();node.gain.value=gain;node.connect(bed);
   if(send)node.connect(verb);
   return node;
 }
 const groups={
   footsteps:channel(soundDefaults.footsteps,true),water:channel(soundDefaults.water),
   ambience:channel(soundDefaults.ambience),residents:channel(soundDefaults.residents,true),
   effects:channel(soundDefaults.effects,true)
 };
 function levels(o:SoundLevels){
   for(const key of Object.keys(groups) as (keyof typeof groups)[]){
     const gain=groups[key].gain;
     if(c.currentTime===0)gain.value=o[key];
     else gain.setTargetAtTime(o[key],c.currentTime,.025);
   }
 }
 function noiseLayer(hz:number,q:number,out=groups.ambience){
   const src=c.createBufferSource(),bp=c.createBiquadFilter(),g=c.createGain(),pan=c.createStereoPanner();src.buffer=buffer;src.loop=true;src.playbackRate.value=.85+.3*Math.random();
   bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;g.gain.value=0;src.connect(bp).connect(g).connect(pan).connect(out);src.start(0,Math.random()*3);
   return (v:number,p:number,t:number)=>{g.gain.setTargetAtTime(v,t,.39);pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,p)),t,.24);};
 }
 const ring=resonances(c,groups.effects),footRing=resonances(c,groups.footsteps),drip=resonances(c,groups.water);
 const space=spatialBus(c,groups.effects);
 const ear={s:0,z:0,h:0,yaw:0};
 let openness=1;
 function toll(source:Point,range:number,duration:number){
   const path=space.track(()=>bearing(ear,source),c.currentTime+duration,
     d=>openness/(1+(d/range)**1.68));
   return resonances(c,path);
 }
 const runnel=noiseLayer(1160,1.08,groups.water),spindrift=noiseLayer(4870,.73);
 const leaves=noiseLayer(3320,1.06),branches=noiseLayer(764,1.77),fire=noiseLayer(546,1.3),thunder=noiseLayer(216,1.22,groups.water);
 let lastRuling:number|undefined;
 let nextLap=0;
 let nextDrop=0,nextSpark=0,nextBell=5;
 const rush=noiseLayer(1060,.82,groups.water),river=noiseLayer(2580,.57,groups.water),cloth=noiseLayer(684,2.02,groups.effects);
 const taps=(out:GainNode)=>(hz:number,loud:number,duration:number,q=1,delay=0,direction=0)=>{
   const t=c.currentTime+.01+delay,src=c.createBufferSource(),bp=c.createBiquadFilter(),env=c.createGain();
   src.buffer=buffer;bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(loud,t+.008);env.gain.exponentialRampToValueAtTime(.0001,t+duration);
   const stereo=c.createStereoPanner();stereo.pan.value=direction;src.connect(bp).connect(env).connect(stereo);stereo.connect(out);src.start(t,Math.random()*2,duration);
 }
 const tick=taps(groups.effects),townHit=taps(groups.residents),footfall=taps(groups.footsteps);
 const splash=taps(groups.water),rustling=taps(groups.ambience);
 const players=ensemble(c,score);
 // The local signal bell is a world sound, independent of the music bus.
 const bell=c.createPeriodicWave(new Float32Array(6),Float32Array.from([0,1,.23,.048,.14,.1]));
 function signalBell(m:number,start:number,dur:number,amp:number,pos=0){
   const o=c.createOscillator(),g=c.createGain(),pan=c.createStereoPanner();
   o.setPeriodicWave(bell);o.frequency.value=f(m);
   g.gain.setValueAtTime(.00001,start);g.gain.linearRampToValueAtTime(amp,start+.011);
   g.gain.exponentialRampToValueAtTime(.00001,start+dur+.27);pan.pan.value=pos;
   o.connect(g).connect(pan).connect(groups.effects);o.start(start);o.stop(start+dur+.28);
 }
 let beat=0,bar=0,begin=-1,night=false,lastStep=0,lastSound=-1,contact=0,wading=false;
 const programmeClock=programme();
 let previousHit=-1,previousPaddle=-1,side=1,announced='',inMenu=false;
 const orient=(s:number,z:number,yaw:number,at:Listener)=>{
   const a=offset(s-at.s),b=z-at.z;
   return (b*Math.cos(yaw)-a*Math.sin(yaw))/(Math.hypot(a,b)||1);
 };
 const speak=streetVoices(c,groups.residents,buffer);
 function street(at:Listener,yaw:number,w:Pick<Walker,'s'|'z'|'height'|'seed'|'phase'|'pace'|'scale'>,kind:StreetNoise,wall:boolean){
   const d=Math.hypot(gap(w,at),w.height-at.h),radius=kind==='step'?7:kind==='draw'?18:15;
   if(d>=radius)return;
   const pan=.84*orient(w.s,w.z,yaw,at);
   const a=(wall?.138:1)*Math.min(1,(radius-d)*.28)/(1+(d/(kind==='step'?2.7:4.84))**2);
   const hit=(hz:number,gain:number,duration:number,q:number,delay=0)=>townHit(hz,gain*a,duration,q,delay,pan);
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
   return unfold(players.play,at,bar,theme,area);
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
   if(tag==='water')splash(1136,.65,.84,.55);
   if(tag==='turn')tick(2860,.108,.16);
   if(tag==='mark'){signalBell(81,c.currentTime,.72,.046);signalBell(74,c.currentTime+.128,.62,.045);}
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
   if(tag==='land'){footfall(185,.37,.24,.98);footfall(835,.15,.15,.84,.04);}
   if(tag==='bound'){signalBell(62,c.currentTime+.04,1.9,.051);signalBell(69,c.currentTime+.26,2.24,.044);}
   if(tag==='dawn'){signalBell(74,c.currentTime,1.9,.034,.38);signalBell(72,c.currentTime+.51,1.5,.034,-.34);}
   if(tag==='paper'){tick(2860,.094,.24,.66);tick(1680,.127,.27,.66,.081);}
 }
 let lastVolume=-1,lastMusic=-1;
 function mix(paused:boolean,volume:number,music:number){
   if(paused===inMenu&&volume===lastVolume&&music===lastMusic)return;
   lastVolume=volume;lastMusic=music;
   if(paused!==inMenu){inMenu=paused;if(!paused&&beat<c.currentTime)beat=c.currentTime+.075;}
   master.gain.setTargetAtTime(volume*(paused?.29:.84),c.currentTime,.07);
   bed.gain.setTargetAtTime(paused?.25:1,c.currentTime,.089);
   score.gain.setTargetAtTime(music*1.64,c.currentTime,.13);
 }
 return {levels,ready:players.ready,cue,barAt,mix,hoof,street,step(side:number,wet=false){contact=side;wading=wet;},update(st:Listener,yaw:number,area:number,day:number,muted:boolean,volume:number,music:number,caption?:(s:string)=>void,clock=c.currentTime,working=day>.46){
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
   ear.s=st.s;ear.z=st.z;ear.h=st.h+1.5;ear.yaw=yaw;openness=outside;
   space.update();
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
     splash(2790,.027,.061,1.36,.005,pan);
     drip(now+.021,712+Math.random()*460,.24,.011,pan);
     if(env.torrent>.31){
       splash(1270,.042*brook,.143,.84,.053,pan);
       drip(now+.089,437+Math.random()*220,.19,.006*brook,pan);
     }
   }
   const hearth=env.hearth;
   const firePan=hearth?orient(hearth.s,hearth.z,yaw,st):0;
   const heat=hearth?1/(1+(distance(hearth.s,hearth.z,hearth.h)/3.9)**2):0;
   leaves(rustle*outside*canopy*.062,.68*sin(clock*.33),now);
   branches(rustle*outside*canopy*.071,-.61*sin(clock*.37+.34),now);
   fire(heat*(.102+.036*sin(clock*5.7)),firePan,now);
   const harbour={s:1517,z:-619,h:43};
   if(now>nextBell&&working&&!under&&bearing(ear,harbour).dist<314){
     const strike=toll(harbour,89,9);
     strike(now+.01,293.67,6.8,.073,0,true);
     strike(now+1.72,220,7.2,.073*.83,0,true);
     nextBell=now+78;caption?.('Two bells over the water');
   }
   // A single low stroke when the new ruling reaches the public desk.
   // Advance the stamp even out of earshot; returning is not a delivery.
   const stamp=dispatchNumber({upper:false,reply:true},clock);
   if(lastRuling!==undefined&&stamp!==lastRuling&&!under){
     const range=distance(registry.s,registry.z,registry.h);
     if(range<360){
       toll(registry,118,8.5)(now+.02,164.81,8.4,.092,0,true);
       caption?.('The registry bell');
     }
   }
   lastRuling=stamp;
   if(now>nextSpark&&heat>0){
     nextSpark=now+.089+Math.random()**2*.61;
     const flicker=.028+Math.random()*.139;
     rustling(670+Math.random()*1160,flicker*heat,.034+Math.random()*.101,1.55,0,firePan);
     if(flicker>.14)rustling(3430,.083*heat,.049,.97,.046,firePan);
   }
   const message=env.domestic?'A fire crackles on the hearth':nearSky<110?(footDistance<54?'Water breaks across the reservoir':'Water rushes over the island edge'):lowFall<110?'Water thunders through the seven arches':spring<28?'Water pulses beneath the stone':wheel<26?'The wheel dips into the millrace':shop<21&&working?'A mallet strikes the workbench':vault&&st.mode==='ground'&&st.speed>.65?'Footsteps echo inside the bridge':'';
   if(message!==announced){announced=message;if(message)caption?.(message);}
   if(working&&shop<66&&previousHit>=0&&strike!==previousHit){
     const pitch=[431,321,616,336,572,493,936,316][area],j=(strike+2)%3;
     townHit(pitch*(1+.029*j),str*(j===2?.18:.34),.388,6,0,workPan);
     townHit(2600,str*.12,.092,1.8,0,workPan);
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
   rush((.18*violence+.31*steam)*outside,source,now);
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
         splash(524,level,.49,.58,0,pan);splash(1880,level*.66,.71,.63,.086,pan);
         splash(934,level*.41,.69,.59,.42,pan);
         nextLap=now+2.8+Math.random()*2.4;break;
       }
     }
   }
   const rising=Math.min(1,Math.max(0,(72-spring)/26))*(.12+.092*Math.cos(clock*2.41))/(1+(spring/12)**2);
   river((.104*violence+rising)*outside,rising>0?orient(14480,-76,yaw,st):fallsPan,now);
   const glide=(.029+.045*air)*(.45+.55*flightAir)*(1-.59*(st.trim??0));
   cloth(st.mode==='glide'?glide:flying?.04*flightAir+Math.max(0,-st.vh)*.005:0,0,now);
   tone.frequency.setTargetAtTime(under?540:inRoom?6270+8430*env.aperture:cave?5790+chamber*5360:15900,now,.09);
   immersion.gain.setTargetAtTime(sink,now,.1);
   const foot=contact;contact=0;
   const stroke=(swim||st.mode==='climb')&&st.speed>.65&&now>lastStep;
   if((st.mode==='ground'&&foot)||stroke){
     if(foot)side=foot;
     else{side*=-1;lastStep=now+(swim?.48:.42);}
     const hit=swim?splash:footfall;
     const gain=Math.min(1.12,.46+st.speed*.135), shoe=side*.13;
     // Heel, sole, toe. Contact sounds belong to the surface underfoot.
     const [body,attack,scuff,level]={wood:[336,.189,1024,.052],wool:[247,.113,689,.02],stone:[489,.233,2136,.101],
       ice:[676,.137,3813,.092],sand:[259,.136,2674,.063],mud:[151,.19,746,.093],grit:[411,.157,3210,.084],
       grass:[223,.168,1656,.061],snow:[377,.121,2195,.073],needles:[348,.154,1833,.074],water:[894,.163,2360,.097]}[surface];
     hit(body*(.96+Math.random()*.096),attack*gain,swim?.48:.193,surface==='wood'?2.2:.92,0,shoe);
     hit(scuff*(.94+.12*Math.random())*(1+.62*env.straw),level*gain,swim?.43:.19-.075*env.straw,1,.039,shoe*1.28);
     if(surface==='wood')footRing(now+.027,173+side*9,.265,.027*gain,shoe);
     if(surface==='mud')hit(516,.067*gain,.134,.87,.109,shoe);
     if(surface==='grit'||surface==='sand')hit(1840+Math.random()*690,.075*gain,.214,surface==='sand'?.53:1.57,.074,shoe);
     if(surface==='ice')footRing(now+.027,473+side*13,.148,.021*gain,shoe);
     if(surface==='stone')hit(1109,.094*gain,.079,2,.061,shoe);
     if(cave&&surface==='stone'){
       // A short reflected slap from the side opposite the foot.
       hit(730+side*48,.061*gain,.089,1.53,.026+.043*chamber,side*-.57);
     }
     if(surface==='sand'){
       hit(461,.091*gain,.137,.49,.062,shoe);
       hit(3089,.028*gain*(1+env.drift),.29,.71,.13,-shoe);
     }
     if(surface==='needles'||surface==='snow'||surface==='grass'){
       for(let i=0;i<3;i++)hit(1200+Math.random()*2000+1100*env.straw,level*gain*(i===0?.7:.38),.088-.041*env.straw,1.6,.044+i*.019,shoe);
     }
   }
   if(begin<0&&players.loaded()&&!muted&&music>0&&volume>0){
     const water=day<.35||area===5||area===7||d<19&&area!==0;
     const choice=programmeClock.listen(elapsed,st.speed>.42||Math.abs(st.vh)>.5,st.mode==='glide',
       water,area===2||area===3||area===6);
     if(choice){begin=area;theme=choice;bar=0;beat=now+.18;}
   }
   while(begin>=0&&!muted&&beat<now+.66){
     beat=barAt(Math.max(beat,now+.02),bar++,begin,theme);
     if(bar===bars){begin=-1;programmeClock.finish(beat-now);}
   }
   if(day<.15&&!night){night=true;signalBell(57,now+.04,3,.069);}
   if(day>.35&&night){night=false;cue('dawn');}
 }};
}
const sin=Math.sin;
