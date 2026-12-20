// Stereo renders of the live audio engine in controlled conditions.
// Render the same inputs with and without the mix bus. No microphone, scene
// capture or network; all suspends are scheduled before the offline render.
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { bars } from '../src/audio/score.ts';
import { soundDefaults } from '../src/game/controls.ts';
import { homes } from '../src/ring/homes.ts';
const out=process.argv[2]||'captures/audio';mkdirSync(out,{recursive:true});
const v=await build({configFile:false,assetsInclude:['**/*.bin'],logLevel:'error',build:{write:false,lib:{entry:'src/audio/valleys.ts',name:'AudioTest',formats:['iife']}}});
const b=await chromium.launch({channel:'chrome',headless:true});
const rate=44100, sceneTime=10;
try{
  const p=await b.newPage();await p.addScriptTag({content:v[0].output[0].code});
  // Same recording, same seed. Include the tail: a muted heel or
  // sole must not reach the listener through a separate room send.
  const levels=await p.evaluate(async defaults=>{
    const take=async(footsteps,water,step)=>{
      let seed=118;
      Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
      const c=new OfflineAudioContext(2,44100,44100);
      const game=AudioTest.soundscape(c,()=>({canopy:0,ground:4.1,paved:false}));
      game.levels({...defaults,footsteps,water});
      if(step)game.step(1);else game.cue('water');
      game.update({s:1500,z:-432,h:4.1,speed:3.5,vh:0,groundS:0,groundZ:0,submerged:0,mode:'ground'},0,0,.92,false,.8,0);
      const samples=(await c.startRendering()).getChannelData(0);
      return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);
    };
    return [await take(1,0,true),await take(defaults.footsteps,0,true),await take(0,1,true),
      await take(0,1,false),await take(1,0,false)];
  },soundDefaults);
  console.log('step full/default/mute, water on/off',levels);
  assert(levels[0]>0&&levels[1]/levels[0]>.45&&levels[1]/levels[0]<.58&&levels[2]===0);
  assert(levels[3]>0&&levels[4]===0);
  // Stream each completed take separately. One combined base64 message
  // for all full-length movements can exceed a browser transport limit.
  const raw=[];
  await p.exposeFunction('onTrack',({raw:pcm,...row})=>{raw.push({...row,raw:Buffer.from(pcm,'base64')});});
  await p.evaluate(async({rate,sceneTime,home,bars})=>{
    const scenes=[['port',0,1500,-432,4.1,'ground'],['fire',0,home.s-1.5,home.z,27.18,'ground'],
      ['forest',2,7740,-307,140,'ground'],['gallery',5,16361,-30,150,'ground'],
      ['lake',4,13503,-333,254.8,'swim'],['under',4,13503,-333,252,'swim'],['still',0,1500,-432,4.1,'ground'],['dry-chamber',1,2874,-805.6,13.5,'ground'],['river',1,2944,-776.6,8.75,'swim'],
      ['brook',4,13606,163,516.5,'ground'],['lip',4,13518,94,516,'swim'],['impact',4,13524,93,256,'swim'],['sand',4,14330,1062,299,'ground'],['porch',0,1500,-580,27,'ground'],['closed',0,1500,-580,27,'ground'],['crossing',3,10600,0,530,'glide'],['music',5,16361,-30,150,'ground'],['muted',0,1500,-432,4.1,'ground']];
    for(const [name,area,s,z,h,mode] of scenes){
      let seed=6241;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
      const music=name==='music'||name==='crossing', duration=music?168:sceneTime;
      const c=new OfflineAudioContext(2,rate*duration,rate);
      const game=AudioTest.soundscape(c,()=>({ground:h,canopy:name==='forest'?.86:0,paved:false,soffit:name==='dry-chamber'?16.74:name==='river'?18:Infinity}));
      const pose={s,z,h,mode,speed:0,groundS:0,groundZ:0,submerged:name==='under'?2:0,vh:0};
      let length=duration;
      if(music){
        // Isolate the complete original air for the camera study. Use the
        // same note scheduling as the game, without the waterfall bed.
        if(!await game.ready)throw Error('Score bank unavailable');
        game.mix(false,.82,.65);
        let time=.18;
        for(let bar=0;bar<bars;bar++)time=game.barAt(time,bar,area,name==='crossing'?'crossing':'water');
        if(time<120||time>duration-3)throw Error('unexpected duration '+time);
        length=Math.ceil(time+3);
      }else{
        const adjust=t=>{
          if(name==='porch'||name==='closed'||name==='muted'){
            game.mix(false,name==='muted'?0:.82,0);
            const say={12:'call',26:'reply',44:'aside',52:'load',61:'hello',73:'say',89:'shuttle'}[Math.round(t*10)];
            if(say){
              const left=say==='call'||say==='aside'||say==='say';
              game.street(pose,0,{s:s+1.23,z:z+(left?-1.4:1.4),height:h,seed:left?.21:.87,phase:t,pace:0,scale:1},say,name==='closed');
            }
            if(name!=='muted')return;
          }
          pose.speed=t<3.3&&mode==='ground'&&name!=='still'?3.55:0;
          if(pose.speed&&Math.round(t*10)%4===0)game.step(Math.round(t*10)%8===0?1:-1);
          if((name==='lake'||name==='under')&&Math.round(t*10)===21)game.cue('water');
          game.update(pose,-1.47+t*.19,area,.92,false,name==='muted'?0:.82,0,undefined,t,name!=='still');
        };
        adjust(0);
        for(let n=1;n<duration*10;n++)c.suspend(n*.1).then(()=>{adjust(n*.1);return c.resume();});
      }
      const track=await c.startRendering(),l=track.getChannelData(0),r=track.getChannelData(1);
      let max=0,energy=0,lr=0,hi=0,lo=0,m=0,prev=0;
      const pcm=new Int16Array(rate*length*2);
      for(let i=0;i<rate*length;i++){
        const x=(l[i]+r[i])*.5;
        if(!Number.isFinite(x))throw Error(`invalid sample in ${name}`);
        if(i>rate){
          max=Math.max(max,Math.abs(l[i]),Math.abs(r[i]));energy+=x*x;lr+=(l[i]-r[i])**2;
          hi+=(x-prev)**2;m+=(x-m)*(1-Math.exp(-2*Math.PI*150/rate));lo+=m*m;
        }
        prev=x;
        const k=32766*Math.min(1,i/3000,(rate*length-i)/13000);
        pcm[2*i]=k*l[i];pcm[2*i+1]=k*r[i];
      }
      const bytes=new Uint8Array(pcm.buffer);let str='';
      for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
      await window.onTrack({name,length,peak:+max.toFixed(4),dB:+(10*Math.log10(Math.max(1e-16,energy/(rate*(length-1))))).toFixed(2),
        diff:+(lr/(energy||1)).toFixed(4),low:+(lo/(energy||1)).toFixed(4),high:+(hi/(energy||1)).toFixed(5),raw:btoa(str)});
    }
  },{rate,sceneTime,bars,home:homes[0]});
  console.table(raw.map(({raw,...row})=>row));
  function wav(tracks,file){
  const track=Buffer.concat(tracks.map(q=>q.raw)),hdr=Buffer.alloc(44);
  hdr.write('RIFF');hdr.writeUInt32LE(track.length+36,4);hdr.write('WAVEfmt ',8);hdr.writeUInt32LE(16,16);
  hdr.writeUInt16LE(1,20);hdr.writeUInt16LE(2,22);hdr.writeUInt32LE(rate,24);hdr.writeUInt32LE(rate*4,28);
  hdr.writeUInt16LE(4,32);hdr.writeUInt16LE(16,34);hdr.write('data',36);hdr.writeUInt32LE(track.length,40);
  writeFileSync(`${out}/${file}.wav`,Buffer.concat([hdr,track]));
  }
  const named=Object.fromEntries(raw.map(s=>[s.name,s]));
  wav(raw.slice(0,6),'Field-sound'); wav([named.music],'Across-the-water');
  wav([named.brook,named.lip,named.impact],'Brook-lip-and-impact');
  assert(named.impact.low>named.lip.low);
  wav([named.crossing],'Long-crossing');
  wav([named.porch],'At-the-door');
  assert(named.porch.dB>named.closed.dB+12&&named.porch.diff>.25);
  wav([named['dry-chamber'],named.river,named.sand],'Limestone-and-sand');
  assert(named.still.dB< -82,'automatic shore noise');
  for(const q of raw.slice(0,-1))if(q!==named.still)assert(q.peak<.9&&q.dB> -68&&q.low<.6,JSON.stringify([q.name,q.peak,q.dB,q.low]));
  assert(named.gallery.dB>named.forest.dB);
  assert(named.under.high<named.lake.high&&named.under.dB<named.lake.dB-4);assert.equal(named.muted.peak,0);
  assert.notEqual(named.sand.high,named['dry-chamber'].high);
}finally{await b.close();}
