// A standard-mapping controller, injected at the browser boundary. No writes to
// game internals, no teleport. Follow the valley road all the way from landing.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const out=process.argv[2]||'captures/pad';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text());if(e.text().startsWith('trip '))console.log(e.text());});
await p.addInitScript(()=>{
 const pad=window.pad={mapping:'standard',id:'Synthetic Xbox',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 Object.defineProperty(navigator,'getGamepads',{value:()=>[pad,null,null,null]});
});
const wait=(fn,timeout=9000)=>p.waitForFunction(fn,null,{timeout});
const act=(n,hold=135)=>p.evaluate(async([n,hold])=>{const k=pad.buttons[n];k.pressed=true;k.value=1;await new Promise(r=>setTimeout(r,hold));k.pressed=false;k.value=0;await new Promise(r=>setTimeout(r,115));},[n,hold]);
const photo=name=>p.screenshot({path:`${out}/${name}.png`});
try{
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);await wait(()=>window.__dbg?.ready,90000);
 await act(0);await wait(()=>__dbg.menus.page==='read');await photo('original');await act(0);
 await act(2);await wait(()=>__dbg.book.ink.includes('roll'));await act(0);
 await p.evaluate(()=>{pad.axes[1]=-.85;});await wait(()=>__dbg.player().st.z< -492);await p.evaluate(()=>{pad.axes[1]=0;});
 await act(2);await wait(()=>__dbg.book.ink.includes('wing'));await act(0);await photo('pad');
 await act(8);await wait(()=>__dbg.menus.page==='map');await act(1);await act(11);await wait(()=>__dbg.menus.page==='journal');await act(11);
 await act(9);await wait(()=>__dbg.menus.page==='break');await act(1);await wait(()=>!__dbg.menus.active);
 if(!process.argv.includes('--short')){
   await act(3);await wait(()=>__dbg.player().st.mode==='glide');
   const trip=await p.evaluate(()=>new Promise(done=>{
     const d=__dbg,st=d.player().st,t0=performance.now();let last=0,next=1800,peak=0,landed=0;
     // Choose a right turn while lifting above the green; the left stick is
     // camera-relative, the right stick is used for the look. Four route bends.
     const road=[[1500,-538],[1700,-573],[2150,-495],[2530,-286],[2900,-120],[3260,-220],[3780,-46],[4300,-148],[4500,-148]];
     const loop=now=>{
       const t=(now-t0)*.001;
       if(st.s>4480||t>202){pad.axes.fill(0);done({elapsed:t,s:st.s,z:st.z,h:st.h,peak,landed,mode:st.mode});return;}
       const [x,z]=road.find(q=>q[0]>st.s+42)??road.at(-1);
       const angle=t<1.67?-1.57:Math.atan2(z-st.z,x-st.s),r=angle-d.orbit.yaw;
       pad.axes[0]=Math.sin(r);pad.axes[1]=-Math.cos(r);pad.axes[2]=Math.min(.93,Math.max(-.93,Math.atan2(Math.sin(r),Math.cos(r))*.71));
       peak=Math.max(peak,st.h);
       if(st.s>=next){console.log('trip '+[st.s,st.z,st.h,t].map(Math.round).join(' '));next+=400;}
       const y=pad.buttons[3];y.pressed=false;y.value=0;
       if(st.mode==='ground'&&t-last>2){last=t;landed++;y.pressed=true;y.value=1;}
       requestAnimationFrame(loop);
     };requestAnimationFrame(loop);
   }));
   console.log(trip);await photo('barleyford');assert(trip.s>4480&&Math.abs(trip.z+148)<110);
   await act(9);await p.reload();await wait(()=>window.__dbg?.ready,90000);await act(0);
   const [s,mode]=await p.evaluate(()=>[__dbg.player().st.s,__dbg.player().st.mode]);console.log('resume',s,mode);
   assert(s>=trip.s-12&&s<trip.s+40);assert.equal(mode,'glide');
 }
 assert.deepEqual(errors,[]);console.log('Standard controller checks passed.');
} catch(e){await photo('failure');console.error(await p.evaluate(()=>[window.__dbg?.player().st,window.__dbg?.menus.page]),errors.slice(0,2));throw e;}
finally{await b.close();}
