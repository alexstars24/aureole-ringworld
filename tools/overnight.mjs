// Visit a room with a real traveller and use the same interaction as in play.
import sharp from 'sharp';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=process.argv[2]||'captures/beds';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try{
 const p=await browser.newPage({viewport:{width:960,height:600}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/GPUValidationError|Error while parsing/.test(m.text()))errors.push(m.text().slice(0,300));});
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
 await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 await p.click('#begin');await p.waitForFunction(()=>__dbg.frames()>50);
 const approaches=await p.evaluate(()=>{
   const d=__dbg,R=d.RS,player=d.player(),st=player.st;
   const test=(q,owner,cot=false)=>{
     const room=q.room,rise=room.stairs?.rise??0;
     const [l,r,,,a,b]=rise?[-q.w/2+.39,-q.w/2+1.39,0,0,-1.08,1.08]:room.furniture[cot?4:0];
     const x=(l+r)/2,t=(a+b)/2,k=Math.sign(x),f=q.heading;
     for(const gap of [.87,.59,1.11])for(const along of [0,-.94,.9,-.52,.56,1.35,-1.35]){
       const u=x-k*((r-l)/2+gap),v=t+along,yaw=f-Math.atan2(k*((r-l)/2+gap),-along);
       const s=q.s+u*Math.sin(f)+v*Math.cos(f),z=q.z-u*Math.cos(f)+v*Math.sin(f);
       const h=q.floor+rise,[i,j]=d.collideHouses(s,z,.35,h);
       if(Math.hypot(i-s,j-z)>.001||Math.abs(d.solidGround(s,z,h)-h)>.03)continue;
       player.resetMotion();Object.assign(st,{s,z,h,mode:'ground',yaw});
       Object.assign(d.orbit,{pitch:-.69,yaw});
       const action=d.action();
       if(action?.label==='Lie down'&&action.owner===owner&&
          Math.hypot(action.bed.s-q.s-x*Math.sin(f)-t*Math.cos(f),action.bed.z-q.z+x*Math.cos(f)-t*Math.sin(f))<.2)
         return {s,z,h,yaw};
     }
   };
   const all=R.villages.map(v=>test(v.houses.find(q=>q.room?.domestic)));
   const cot=test(R.villages[4].houses.find(q=>q.room?.domestic),undefined,true);
   const people=R.residents.people,places=people.map(w=>test(w.house,w));
   const failed=people.flatMap((w,i)=>places[i]?[]:[[i,w.house.s,w.house.room.stairs?.rise]]);
   const pos=all[0];Object.assign(st,pos);Object.assign(d.orbit,{pitch:-.69,yaw:pos.yaw});d.sky(Math.PI);
   return {all,cot,places,failed};
 });
 console.log('Guest rooms',approaches.all.map(Boolean),'cot',!!approaches.cot,'private',approaches.places.length,'misses',approaches.failed.slice(0,8));
 assert(approaches.all.every(Boolean)&&approaches.cot);
 assert.equal(approaches.failed.length,0);
 const label=label=>p.waitForFunction(label=>__dbg.action()?.label===label,label,{timeout:15000});
 await label('Lie down');await p.screenshot({path:out+'/approach.png'});
 await p.keyboard.press('e');await label('Sleep until morning');
 await p.keyboard.press('p');await p.waitForFunction(()=>!__dbg.controls.opts.firstPerson);
 await p.waitForTimeout(650);await p.screenshot({path:out+'/rest.png'});
 await p.keyboard.down('w');await p.waitForFunction(()=>!__dbg.sitting());await p.keyboard.up('w');
 await p.evaluate(pos=>{const d=__dbg;d.player().resetMotion();Object.assign(d.player().st,pos);Object.assign(d.orbit,{pitch:-.6,yaw:pos.yaw})},approaches.all[0]);
 await label('Lie down');await p.keyboard.press('e');await label('Sleep until morning');
 const start=await p.evaluate(()=>__dbg.book.duration);
 await p.keyboard.press('e');await label('Wake up');
 await p.keyboard.press('e');await label('Lie down');
 assert(await p.evaluate(start=>!__dbg.sitting()&&__dbg.book.duration-start<300,start));
 await p.keyboard.press('e');await label('Sleep until morning');
 await p.keyboard.press('e');await label('Wake up');
 await p.waitForFunction(()=>!__dbg.sitting(),null,{timeout:60000});
 const report=await p.evaluate(start=>{
   const d=__dbg,{s,z,h}=d.player().st;
   d.save();
   return {elapsed:d.book.duration-start,s,z,h,sun:Math.cos(d.book.clock-d.skyFor(s,0)),rest:d.book.rest};
 },start);
 console.log(report,errors);
 assert(report.elapsed>510&&report.elapsed<535&&report.sun>.6);
 await p.screenshot({path:out+'/morning.png'});
 await p.reload();await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 await p.click('#begin');await p.waitForFunction(()=>__dbg.frames()>45);
 const after=await p.evaluate(()=>{const d=__dbg,{s,z,h}=d.player().st;return {s,z,h,time:d.book.duration};});
 assert(Math.hypot(after.s-report.s,after.z-report.z,after.h-report.h)<.2);
 assert(Math.abs(after.time-report.elapsed-start)<8);
 // Change the local sun, then allow the real household to finish its
 // return route. No artificial sleep flag, relocation of the tenant or UI tap.
 const loft=await p.evaluate(places=>{
   const d=__dbg,sim=d.RS.residents;
   const index=sim.people.findIndex(w=>w.house.room.stairs&&w.v.index===0);
   const w=sim.people[index],pos=places[index];
   d.sky(Math.PI);
   const phi=d.skyFor(pos.s,Math.PI);
   for(let i=0;i<2600&&w.sleep<1;i++)d.RS.advance(.1,phi,d.book.duration+i*.1,9000,988);
   if(w.sleep!==1)throw Error('Loft resident never came home');
   d.player().resetMotion();Object.assign(d.player().st,pos,{mode:'ground'});
   Object.assign(d.orbit,{pitch:-.69,yaw:pos.yaw});
   return {index,pos};
 },approaches.places);
 const tenant=()=>p.evaluate(i=>{
   const d=__dbg,sim=d.RS.residents,w=sim.people[i];
   return {sleep:w.sleep,guest:sim.guestOf===w,lying:d.sitting(),action:d.action()?.label,h:d.player().st.h};
 },loft.index);
 if(!await p.evaluate(()=>__dbg.controls.opts.firstPerson))await p.keyboard.press('p');
 await label('Wake resident');
 await p.screenshot({path:out+'/tenant.png'});
 await p.keyboard.press('e');
 await p.waitForFunction(i=>{const w=__dbg.RS.residents.people[i];return w.sleep>.26&&w.sleep<.6;},loft.index,{timeout:3500});
 await p.screenshot({path:out+'/rising.png'});
 await label('Lie down');
 assert.equal((await tenant()).sleep,0);
 await p.keyboard.press('e');await label('Sleep until morning');
 assert((await tenant()).guest);
 await p.keyboard.press('e');await label('Wake up');
 const then=await p.evaluate(()=>__dbg.book.duration);
 await p.waitForFunction(t=>__dbg.book.duration>t+22,then);
 const sleeping=await tenant();
 console.log('Borrowed loft',sleeping);
 assert(sleeping.guest&&sleeping.lying&&sleeping.sleep===0);
 await p.keyboard.press('Space');await p.waitForFunction(()=>!__dbg.sitting());
 assert(Math.abs((await tenant()).h-loft.pos.h)<.05);
 await p.evaluate(()=>{
   const d=__dbg;
   const phi=d.skyFor(d.player().st.s,Math.PI);
   for(let i=0;i<650;i++)d.RS.advance(.1,phi,d.book.duration+i*.1,9000,988);
 });
 const returned=await p.evaluate(i=>{
   const d=__dbg,w=d.RS.residents.people[i],st=d.player().st;
   return {sleep:w.sleep,task:w.task,t:w.t,end:w.b,dir:w.dir,ds:w.ds,dz:w.dz,
     distance:Math.hypot(w.s-st.s,w.z-st.z),pause:w.pause,wait:w.bedWait};
 },loft.index);
 console.log('Owner after the visitor stands',returned);
 assert.equal(returned.sleep,1);
 // Save with the visitor still lying on a private mattress. Resume on
 // the same landing, without a stale reservation or a second sleeper.
 await label('Wake resident');await p.keyboard.press('e');await label('Lie down');
 await p.keyboard.press('e');await label('Sleep until morning');
 await p.evaluate(()=>__dbg.save());
 await p.reload();await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 await p.click('#begin');await p.waitForFunction(()=>__dbg.frames()>45);
 const resumed=await tenant();
 console.log('Resumed at loft',resumed);
 assert(!resumed.guest&&!resumed.lying);
 assert(await p.evaluate(pos=>{
   const st=__dbg.player().st;
   return Math.hypot(st.s-pos.s,st.z-pos.z,st.h-pos.h)<.25;
 },loft.pos));
 // A daytime nap ends at local evening, not the following morning.
 await p.evaluate(pos=>{
   const d=__dbg;d.player().resetMotion();Object.assign(d.player().st,pos,{mode:'ground'});
   Object.assign(d.orbit,{pitch:-.69,yaw:pos.yaw});d.sky(0);
 },approaches.cot);
 await label('Lie down');await p.keyboard.press('e');await label('Sleep until evening');
 const noon=await p.evaluate(()=>__dbg.book.duration);
 await p.keyboard.press('e');await label('Wake up');
 await p.waitForFunction(()=>!__dbg.sitting(),null,{timeout:60000});
 const elapsed=await p.evaluate(n=>__dbg.book.duration-n,noon);
 console.log('Noon to evening',elapsed);
 assert(elapsed>330&&elapsed<345);
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');
 await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 await p.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
 const count=await p.evaluate(()=>{
   const sim=__dbg.RS.residents,people=sim.people;
   const samples=[...__dbg.RS.villages.map(v=>people.find(w=>w.v===v&&!w.house.room.stairs&&!w.house.round)),
     people.find(w=>w.house.round),people.find(w=>w.house.room.stairs),
     people.find(w=>w.post==='span'),people.find(w=>w.post==='scribe')];
   if(new Set(samples).size!==samples.length)throw Error('Duplicate sleep check');
   window.survey=samples;
   return samples.length;
 });
 for(let j=0;j<count;j++){
   const info=await p.evaluate(async j=>{
     const d=__dbg,R=d.RS,sim=R.residents,w=survey[j],q=w.house;
     // Keep the visitor away. Advance actual local twilight thresholds
     // under the night sky at this address, not a global "dark" flag.
     const phi=d.skyFor(q.s,Math.PI);
     for(let i=0;i<2300&&w.sleep<1;i++)R.advance(.1,phi,j*230+i*.1,9000,988);
     if(!sim.restore(sim.remember()))throw Error('Invalid night save');
     R.advance(.1,phi,(j+1)*230,9000,988);
     const r=q.room,[s,z]=w.homeLife.pillow;
     if(w.sleep!==1||Math.hypot(w.s-s,w.z-z)>.001)throw Error('Missing sleeper at '+q.s);
     const dir=Math.sign((s-q.s)*Math.sin(q.heading)-(z-q.z)*Math.cos(q.heading));
     const a=q.heading-dir*Math.PI/2,b=r.stairs?.rise??0;
     d.setSky(d.skyFor(s,Math.PI));d.setView(s-1.67*Math.cos(a),z-1.67*Math.sin(a),0,a*180/Math.PI,-27);
     d.setHeight(q.floor+b+1.57);await d.renderShot(3,230);
     return [w.post,w.sleep,(w.height-q.floor).toFixed(2),b,w.homeLife.span.toFixed(2),Math.cos(w.f-q.heading).toFixed(2),q.s.toFixed()];
   },j);
   const pic=async hide=>{
     await p.evaluate(async hide=>{
       const d=__dbg;d.RS.scene.traverse(m=>{if(m.geometry?.attributes.pose&&m.geometry.attributes.pi)m.visible=!hide});
       await d.renderShot(1,230);
     },hide);
     return sharp(await p.screenshot(hide?{}:{path:out+'/'+j+'.png'})).greyscale().raw().toBuffer();
   };
   const a=await pic(false),b=await pic(true);
   const pixels=a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>10),0);
   console.log(j,info.join(' '),pixels);
   assert(pixels>1000,'Sleeping mesh not visible at '+info.at(-1));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
