// Repeat the same circular pans at the threshold, beside the bed and in
// the corner. Measure boom cuts independently of machine frame rate; follow
// with a rendered turn through the same doorway at display speed.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const [out='captures/close',file='Ringworld.html']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:1060,height:648}}),issues=[];
p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,150))});
p.on('pageerror',e=>issues.push(e.message));
try{
 // Keep the bridge worker on the same daylight shift for the neighbour pass.
 await p.addInitScript(()=>{window.__quayStart=true;});
 await p.goto(pathToFileURL(file).href);
 await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 await p.click('#begin');
 const stats=await p.evaluate(()=>{
   const d=__dbg,{RS,orbit,controls}=d,pl=d.player(),st=pl.st;
   const q=RS.villages[0].houses.find(h=>h.room.fit?.trade==='cottage'&&h.d>4),f=q.heading;
   controls.opts.firstPerson=false;orbit.dist=5;
   const hero=d.hero();
   const results=[];
   const poses=[[0,0],[.37,q.d/2+.6],[q.w/2-.61,q.d/2-.62],[.14,q.d/2+1.15],[0,-q.d/2+1.37]];
   for(const [x,t] of poses)for(const pitch of [-.48,0,.42]){
     const s=q.s+x*Math.sin(f)+t*Math.cos(f),z=q.z-x*Math.cos(f)+t*Math.sin(f);
     pl.resetMotion();Object.assign(st,{s,z,h:d.solidGround(s,z,q.floor),mode:'ground'});
     orbit.pitch=pitch;
     let last=d.arm(),show=hero.group.visible,worst=0,count=0,flips=0,min=100,err=0;
     for(let i=-60;i<360;i++){
       orbit.yaw=f+i*Math.PI/180;d.stepPlayer(1/60);
       const b=d.arm(),a=hero.group.visible;
       if(i>=0){
         const fall=last-b;worst=Math.max(worst,fall);count+=+(fall>.19);flips+=+(a!==show);
         min=Math.min(min,d.cam.h-d.cameraLand(d.cam.s,d.cam.z));
         err=Math.max(err,Math.hypot(s-st.s,z-st.z));
       }
       last=b;show=a;
     }
     results.push({x,t,pitch,drop:+worst.toFixed(3),count,flips,min:+min.toFixed(3),drift:err});
   }
   return results;
 });
 console.table(stats);
 const summary={frames:stats.length*360,worst:Math.max(...stats.map(v=>v.drop)),cuts:stats.reduce((s,v)=>s+v.count,0),min:Math.min(...stats.map(v=>v.min))};
 console.log(summary);assert(summary.min>=.399);assert.equal(summary.cuts,0);
 const turns=await p.evaluate(()=>new Promise(done=>{
   let i=0,last=0,arm=0,worst=0;const ms=[];
   function step(t){
     const d=__dbg;d.orbit.yaw+=Math.PI/60;
     if(i>14){ms.push(t-last);worst=Math.max(worst,arm-d.arm());}
     last=t;arm=d.arm();
     if(++i<=134)requestAnimationFrame(step);
     else {ms.sort((a,b)=>a-b);done({median:ms[60],p95:ms[114],max:ms.at(-1),worst});}
   }
   requestAnimationFrame(step);
 }));
 console.log('Rendered sweep',turns);
 // Move next to a loaded body, then freeze the world's clock within
 // each sweep. The collision set is rebuilt by the normal frame loop.
 const neighbours=[];
 for(const animal of [false,true]){
   await p.evaluate(animal=>{
     const d=__dbg,R=d.RS,st=d.player().st;
     const q=animal?R.fauna.pastures.find(q=>q.beasts.some(b=>b.size>.98)):
       R.residents.people.find(w=>w.post==='span'&&Math.abs(w.s-12800)<1.9&&w.z>70&&w.z<171);
     if(!q)throw Error('No candidate for orbit');
     const b=animal?q.beasts.find(b=>b.size>.98):q;
     const s=b.s+(animal?-Math.sin(b.hd)*1.43:1.18),z=b.z+(animal?Math.cos(b.hd)*1.43:0);
     d.player().resetMotion();Object.assign(st,{s,z,h:animal?R.groundAt(s,z):272.15,mode:'ground'});
     Object.assign(d.orbit,{yaw:0,pitch:0});window.actor=b;
   },animal);
   await p.evaluate(()=>new Promise(done=>{let n=6;function frame(){if(--n)requestAnimationFrame(frame);else done();}frame()}));
   const sweep=await p.evaluate(animal=>{
     const d=__dbg,b=window.actor,st=d.player().st;
     let worst=0,longest=0,shortest=100,arm=0,depth=100;
     for(let i=-80;i<360;i++){
       d.orbit.yaw=i*Math.PI/180;d.stepPlayer(1/60);
       if(i>=0){
         worst=Math.max(worst,arm-d.arm());shortest=Math.min(shortest,d.arm());longest=Math.max(longest,d.arm());
         depth=Math.min(depth,d.cam.h-d.cameraLand(d.cam.s,d.cam.z));
       }
       arm=d.arm();
     }
     return {animal,worst,longest,shortest,depth,separation:Math.hypot(b.s-st.s,b.z-st.z)};
   },animal);
   console.log('Neighbour',sweep);neighbours.push(sweep);
   assert(sweep.depth>.398&&sweep.worst<.19&&sweep.separation<2.5);
   assert(sweep.longest-sweep.shortest<.1,'a neighbour changed the framing in the open');
 }
 fs.writeFileSync(out+'/stats.json',JSON.stringify({stats,summary,turns,neighbours}));
 assert.deepEqual(issues,[]);
}finally{await browser.close();}
