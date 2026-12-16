// Exercise a local action with actual keys, then advance the same households
// in view and far away. This is a staged clock test, not a recorded day.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
const out=process.argv[2]??'captures/day';mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
try{
 const p=await b.newPage({viewport:{width:1120,height:692}}),errors=[];
 p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text().slice(0,160));});
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL('Ringworld.html').href);
 await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');
 const loom=await p.evaluate(()=>{
   const d=__dbg,st=d.player().st,R=d.RS;
   for(const [q,l] of R.looms){
     if(l.busy||R.residents.people.some(w=>w.house===q))continue;
     const [a,b,,,u,v]=q.room.furniture[1],x=(a+b)*.5-Math.sign(a+b)*1.36,z=(u+v)/2,f=q.heading;
     Object.assign(st,{s:q.s+x*Math.sin(f)+z*Math.cos(f),z:q.z-x*Math.cos(f)+z*Math.sin(f),h:q.floor,mode:'ground'});
     Object.assign(d.orbit,{yaw:Math.atan2(l.z-st.z,l.s-st.s),pitch:-.36});
     if(d.action()?.label==='Pass shuttle'){
       window.loom=l;d.sky(.38);return {count:R.looms.size,side:l.side};
     }
   }
 });
 assert(loom);
 await p.waitForFunction(()=>__dbg.action()?.label==='Pass shuttle');
 await p.keyboard.press('e');await p.waitForFunction(side=>window.loom.side===-side,loom.side);
 await p.screenshot({path:out+'/shuttle.png'});await p.waitForFunction(()=>!window.loom.busy);
 const report=await p.evaluate(()=>{
   const R=__dbg.RS,sim=R.residents,workers=sim.people.filter(w=>w.house);
   sim.visitor=null;
   const tasks=new Map(workers.map(w=>[w,new Set()])),motion=Array(8).fill(0),stops={},towns=new Set();
   let jump=0,worst=null,clipped=0,away=0,slept=0,conflicts=0;
   for(const w of workers){
     if(w.homeLife.trips.length)motion[w.v.index]++;
     for(const t of w.homeLife.trips){
       stops[t.stop]=(stops[t.stop]??0)+1;
       for(let i=w.homeLife.porch.path.length;i<t.path.length;i++){
         const [a,b]=t.path[i-1],[x,z]=t.path[i];
         const steps=Math.ceil(Math.hypot(x-a,z-b)*4);
         for(let k=1;k<=steps;k++){
           const s=a+(x-a)*k/steps,y=b+(z-b)*k/steps;
           const [u,v]=R.masonry.push(s,y,R.groundAt(s,y),.23,1.72);
           if(Math.hypot(u-s,v-y)>.001)clipped++;
         }
       }
     }
   }
   const prev=workers.map(w=>[w.s,w.z]);
   for(let i=0;i<6800;i++){
     const dark=3300<=i&&i<5250;
     sim.update(.1,9000,+dark,988,false,i*.1);
     const occupied=new Set();
     for(const [j,w] of workers.entries()){
       const point=prev[j];
       const step=Math.hypot(w.s-point[0],w.z-point[1]);
       if(i>5&&step>jump){
         jump=step;
         if(jump>.32)worst={step,i,s:w.house.s,z:w.house.z,at:[w.s,w.z],prev:[...point],t:w.t,path:w.path,task:w.task};
       }
       point[0]=w.s;point[1]=w.z;
       tasks.get(w).add(w.task);
       if(w.task==='water'||w.task==='market'||w.task==='tally'){
         const key=w.task==='water'?'well'+w.v.index:w.path.at(-1).join(':');
         if(occupied.has(key))conflicts++;
         occupied.add(key);towns.add(w.v.index);
       }
       if(i===5249&&w.task==='rest')slept++;
     }
   }
   sim.update(.02,1500,0,-580);
   for(const [w,set] of tasks)if((set.has('water')||set.has('market')||set.has('tally'))&&set.has('rest')&&w.onStreet&&sim.people.includes(w))away++;
   return {workers:workers.length,people:sim.people.length,motion,stops,clipped,conflicts,jump,worst,towns:[...towns],away,slept,
      tasks:[...new Set([...tasks.values()].flatMap(s=>[...s]))],still:workers.filter(w=>w.task==='rest').length};
 });
 console.log(loom,report,errors);
 assert.equal(report.conflicts,0);assert.equal(report.clipped,0);assert(report.jump<.32);assert(report.away>20);
 assert(report.slept>=report.workers*.94);assert.equal(report.still,0);
 assert(report.towns.length===8&&report.stops.tally>0&&report.stops.market>15&&report.stops.water>15);
 assert.deepEqual(errors,[]);
}finally{await b.close();}
