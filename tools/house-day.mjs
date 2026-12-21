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
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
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
   // Separate the upper court from its administrative village. A
   // household is not evidence that the street was occupied on a visit.
   const census=R.villages.map(({site})=>({name:site.name,homes:0,day:0,asleep:0,returning:0}));
   const locals=workers.filter(w=>w.post!=='steward'&&w.post!=='scribe');
   for(const w of locals)census[w.v.index].homes++;
   let carried=0,deliveredHome=0,furthest=0;
   const buyers=workers.filter(w=>w.post==='buyer'),returning=new Set();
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
           const [u,v]=R.masonry.push(s,y,w.post==='span'?272.15:w.post==='scribe'||w.post==='steward'?w.house.ground:R.groundAt(s,y),.23,1.72);
           if(Math.hypot(u-s,v-y)>.001)clipped++;
         }
       }
     }
   }
   const prev=workers.map(w=>[w.s,w.z]);
   for(let i=0;i<6800;i++){
     const dark=3300<=i&&i<5250;
     sim.update(.1,9000,+dark,988,false,i*.1);
     if(i===3200||i===5249||i===6799)for(const w of locals){
       const town=census[w.v.index];
       if(i===5249){if(w.sleep>.98)town.asleep++;continue;}
       if(w.task==='travel'&&w.pace>.1&&w.t>w.homeLife.porch.cum.at(-1))
         town[i===3200?'day':'returning']++;
     }
     for(const w of buyers){
       if(w.cargo&&w.task==='browse'&&w.handed&&!returning.has(w)){
         const reach=Math.min(...w.counters.map(q=>Math.hypot(w.s-q.s,w.z-q.z)));
         furthest=Math.max(reach,furthest);returning.add(w);carried++;
       }
       if(returning.has(w)&&!w.cargo){
         if(!w.t&&w.trip===w.homeLife.shift)deliveredHome++;
         returning.delete(w);
       }
     }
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
       if(w.task==='water'||w.task==='market'||w.task==='tally'||w.task==='visit'){
         const key=w.task==='water'?'well'+w.v.index:w.path.at(-1).join(':');
         if(occupied.has(key))conflicts++;
         occupied.add(key);towns.add(w.v.index);
       }
       if(i===5249&&w.task==='rest'&&w.sleep>.98&&Math.hypot(w.s-w.homeLife.pillow[0],w.z-w.homeLife.pillow[1])<.01)slept++;
     }
   }
   sim.update(.02,1500,0,-580);
   for(const [w,set] of tasks)if((set.has('water')||set.has('market')||set.has('tally'))&&set.has('rest')&&sim.people.includes(w))away++;
   const court=workers.filter(w=>w.post==='steward'||w.post==='scribe').map(w=>({
     name:w.name,post:w.post,worked:tasks.get(w).has('tally'),rested:tasks.get(w).has('rest')
   }));
   return {census,carried,deliveredHome,furthest,court,workers:workers.length,people:sim.people.length,addresses:new Set(workers.map(w=>w.house)).size,
      visits:workers.reduce((n,w)=>n+w.homeLife.porch.station.take,0),
      deliveries:sim.counters.reduce((n,q)=>n+q.station.put,0),collected:sim.counters.reduce((n,q)=>n+q.station.take,0),motion,stops,clipped,conflicts,jump,worst,towns:[...towns],away,slept,
      tasks:[...new Set([...tasks.values()].flatMap(s=>[...s]))],still:workers.filter(w=>w.task==='rest').length};
 });
 console.log(loom,report,errors);
 assert(report.census.length===8&&report.census.every(q=>q.homes&&q.asleep&&q.day&&q.returning));
 assert(report.carried>0&&report.deliveredHome>0&&report.furthest<1.2);
 assert(report.court.length===4&&report.court.every(w=>w.worked&&w.rested));
 assert.equal(report.people,report.workers);assert.equal(report.addresses,report.people);
 assert(report.tasks.includes('answer')&&report.visits>12&&report.deliveries>30&&report.collected>25);
 assert.equal(report.conflicts,0);assert.equal(report.clipped,0);assert(report.jump<.32);assert(report.away>20);
 assert(report.slept>=report.workers*.94);assert.equal(report.still,0);
 assert(report.towns.length===8&&report.stops.tally>0&&report.stops.market>15&&report.stops.water>15);
 // Reload, including the autosave on page hide, and compare with the exact
 // moment kept by that save rather than a clock read a few frames earlier.
 const clock=await p.evaluate(()=>{
   __dbg.save();
   const sim=__dbg.RS.residents,saved=sim.remember();
   const bad=structuredClone(saved);bad.people.at(-1)[0]=500;
   const reject=!sim.restore(bad)&&!sim.restore({...saved,layout:saved.layout+1})
     &&JSON.stringify(sim.remember())===JSON.stringify(saved);
   return {layout:saved.layout,reject};
 });
 assert(clock.reject);
 await p.reload();
 await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 const expected=await p.evaluate(()=>__dbg.book.wards);
 assert.equal(expected.layout,clock.layout);
 // Check the restored state before the first render advances the clock.
 const resume=await p.evaluate(expected=>{
   const sim=__dbg.RS.residents,restore=sim.restore;
   let exact=false;
   sim.restore=book=>{
     const success=restore.call(sim,book);
     exact=success&&JSON.stringify(sim.remember())===JSON.stringify(expected);
     return success;
   };
   document.querySelector('#begin').click();
   sim.restore=restore;
   const now=sim.remember();
   const same=now.people.filter((row,i)=>row[0]===expected.people[i][0]&&Math.abs(row[1]-expected.people[i][1])<.21);
   return {same:same.length,exact};
 },expected);
 console.log('resume',resume);
 assert(resume.same>.94*report.people&&resume.exact);
 assert.deepEqual(errors,[]);
}finally{await b.close();}
