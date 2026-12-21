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
   const test=q=>{
     const [l,r,,,a,b]=q.room.furniture[0],x=(l+r)/2,t=(a+b)/2;
     const k=Math.sign(x),f=q.heading,yaw=f-k*Math.PI/2;
     for(const along of [0,-.94,.9,-.52,.56]){
       const u=x-k*((r-l)/2+.81),v=t+along;
       const s=q.s+u*Math.sin(f)+v*Math.cos(f),z=q.z-u*Math.cos(f)+v*Math.sin(f);
       const h=q.floor,[i,j]=d.collideHouses(s,z,.35,h);
       if(Math.hypot(i-s,j-z)>.001||Math.abs(d.solidGround(s,z,h)-h)>.01)continue;
       player.resetMotion();Object.assign(st,{s,z,h,mode:'ground',yaw});
       Object.assign(d.orbit,{pitch:-.6,yaw});
       if(d.action()?.label==='Lie down')return {s,z,h,yaw};
     }
   };
   const all=R.villages.map(v=>test(v.houses.find(q=>q.room?.domestic)));
   const privateRooms=R.residents.people.filter(w=>!w.house.room.stairs&&test(w.house)).length;
   const pos=all[0];Object.assign(st,pos);Object.assign(d.orbit,{pitch:-.6,yaw:pos.yaw});d.sky(Math.PI);
   return {all,privateRooms};
 });
 console.log('Guest rooms',approaches.all.map(Boolean),'private offered',approaches.privateRooms);
 assert.equal(approaches.privateRooms,0);assert(approaches.all.every(Boolean));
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
