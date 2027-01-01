// Compare a repeated walking turn in the real disk build, then exercise the
// body flight on keyboard and standard controller. Temporary browser profile.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const [out='captures/look-flight',file='Ringworld.html']=process.argv.slice(2);
const baseline=process.argv.includes('--baseline');
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
await p.addInitScript(()=>{
 const pad=window.pad={mapping:'standard',id:'Synthetic Xbox',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
});
const until=(fn,timeout=8000)=>p.waitForFunction(fn,null,{timeout});
const shot=name=>p.screenshot({path:`${out}/${name}.jpg`,quality:85});
const frames=n=>p.evaluate(n=>new Promise(done=>{const start=__dbg.frames();function tick(){if(__dbg.frames()>=start+n)done();else requestAnimationFrame(tick);}tick();}),n);
const press=async key=>{await p.keyboard.press(key);await frames(3);};
const padButton=async i=>{await p.evaluate(i=>pad.buttons[i].pressed=true,i);await frames(3);await p.evaluate(i=>pad.buttons[i].pressed=false,i);await frames(3);};
// Measure flight from a real key edge in simulation seconds. An extra browser
// round-trip between two readings can otherwise add several metres of coast.
async function thrust(key,code,seconds){
 await p.evaluate(({code,seconds})=>{
   window.stroke=new Promise(resolve=>{
     const sample=()=>({...__dbg.cam,vh:__dbg.player().st.vh,t:__dbg.book.duration});
     function start(e){
       if(e.code!==code)return;
       window.removeEventListener('keydown',start,true);
       const edge=sample();
       function tick(){
         const end=sample();
         if(end.t-edge.t>=seconds-1e-6)resolve({edge,end,dt:end.t-edge.t});
         else requestAnimationFrame(tick);
       }
       requestAnimationFrame(tick);
     }
     window.addEventListener('keydown',start,true);
   });
 },{code,seconds});
 await p.keyboard.down(key);
 try{
   return await p.evaluate(()=>Promise.race([window.stroke,
     new Promise((_,fail)=>setTimeout(()=>fail(Error('No flight stroke')),5000))]));
 }finally{await p.keyboard.up(key);}
}
const checkView=async first=>{
 const v=await p.evaluate(()=>{
   const {cam,controls,hero,player,RS}=__dbg,st=player().st,c=RS.camera.position,R=24000/(2*Math.PI);
   return {first:controls.opts.firstPerson,visible:hero().group.visible,eye:cam.h-st.h,
     centre:Math.hypot(cam.s-st.s,cam.z-st.z),rendered:Math.hypot(c.x-(R-cam.h)*Math.sin(cam.s/R),c.y+(R-cam.h)*Math.cos(cam.s/R),c.z-cam.z)};
 });
 assert.equal(v.first,first);assert.equal(v.visible,!first);assert(v.rendered<.001);
 if(first){assert.equal(v.centre,0);assert(Math.abs(v.eye-1.59)<.03);}
};
try{
 await p.addInitScript(()=>{window.__quayStart=true;});
 await p.goto(pathToFileURL(file).href);await until(()=>window.__dbg?.ready,90000);
 if(!baseline){
   await p.click('#options');const view=p.locator('button').filter({hasText:/^Camera view/});
   assert.match(await view.textContent(),/First person/);await shot('settings');
   await view.click();assert.match(await view.textContent(),/Third person/);
   await p.reload();await until(()=>window.__dbg?.ready,90000);
   assert.equal(await p.evaluate(()=>__dbg.controls.opts.firstPerson),false);
 }
 await p.click('#begin');await frames(10);
 if(!baseline){
   await checkView(false);await shot('third-person');
   await press('Tab');await p.getByRole('button',{name:'Settings'}).click();
   await p.locator('button').filter({hasText:/^Camera view/}).click();await press('Tab');await frames(6);
   await checkView(true);await shot('first-person');
   const dist=await p.evaluate(()=>__dbg.orbit.dist);
   await p.evaluate(()=>document.querySelector('#gl').dispatchEvent(new WheelEvent('wheel',{deltaY:500})));
   await padButton(13);assert.equal(await p.evaluate(()=>__dbg.orbit.dist),dist);
   await padButton(14);await checkView(false);await padButton(14);await checkView(true);
   await press('p');await checkView(false);
   await p.keyboard.down('q');await frames(22);
   assert(await p.evaluate(()=>!__dbg.hero().group.visible&&!__dbg.hero().hands.frame.visible&&__dbg.RS.camera.fov<25));
   await shot('unobstructed');await p.keyboard.up('q');await frames(21);await checkView(false);
   await press('f');await p.keyboard.down('w');await frames(4);await press('f');await frames(5);
   assert(await p.evaluate(()=>!__dbg.surveying()&&__dbg.controls.down('north')&&__dbg.player().st.speed>.5));
   await p.keyboard.up('w');await frames(16);
   console.log('Continuous W through flight exit passed.');
   console.log('Title preference, reload, pause setting, zoom, P and D-pad views passed.');
 }
 for(const pitch of [-.155,.52,1.42]){
   // Tilt alone is staged. Turn the camera with the right stick and move with
   // the left one. Read the actual optical centre, not the requested distance.
   await p.evaluate(pitch=>{__dbg.orbit.pitch=pitch;},pitch);await frames(15);
   if(!baseline&&pitch>1)assert(await p.evaluate(()=>{
     const d=__dbg,c=d.RS.camera;
     const head=d.hero().head.getWorldPosition(c.position.clone()).project(c);
     return d.hero().group.visible&&Math.abs(head.x)<1&&Math.abs(head.y)<1&&head.z<1;
   }),'head out of frame when looking up');
   const stats=await p.evaluate(()=>new Promise(resolve=>{
     const d=__dbg,R=24000/(2*Math.PI),a=[],st=d.player().st;
     pad.axes[1]=-.41;pad.axes[2]=.94;
     // A display refresh may show the previous view while the queue is full.
     // Read each actual view once. Use the same simulation clock as the
     // stick and boom for speed, and wall time for submission intervals.
     const original=d.RS.render;
     d.RS.render=function(...args){
       const result=original.apply(this,args),t=performance.now();
       const c=d.RS.camera.position,th=st.s/R;
       const boom=d.arm?.()??Math.hypot(c.x*Math.cos(th)+c.y*Math.sin(th),c.z-st.z)/Math.cos(d.orbit.pitch);
       a.push([t,boom,d.orbit.yaw,d.hero().group.visible,d.scale(),st.s,st.z,d.book.duration]);
       if(a.length<121)return result;
       d.RS.render=original;
       pad.axes.fill(0);const diff=i=>a.slice(1).map((b,j)=>b[i]-a[j][i]);
       const steps=diff(1),times=diff(0).sort((x,y)=>x-y);
       resolve({min:Math.min(...a.map(v=>v[1])),max:Math.max(...a.map(v=>v[1])),
         peakInwardSpeed:Math.max(...steps.map((x,i)=>-x/(a[i+1][7]-a[i][7]))),
         snap:steps.filter(x=>x<-.19).length,drop:-Math.min(...steps),
         flips:diff(3).filter(Boolean).length,changes:diff(4).filter(Boolean).length,
         median:times[60],p95:times[114],worst:times.at(-1),yaw:a.at(-1)[2]-a[0][2],frames:a});
       return result;
     };
   }));
   if(!baseline)await shot('pitch-'+pitch);
   const {frames:trace,...summary}=stats;
   fs.writeFileSync(`${out}/look-${pitch}.json`,JSON.stringify(trace));console.log(pitch,summary);
   assert(stats.yaw>1);if(!baseline){
     // Allow real avoidance of the landing roll when facing down the path.
     // Looking up should not bounce off the ground, even at a lower frame rate.
     assert(stats.peakInwardSpeed<(pitch>0?11.4:15));assert.equal(stats.flips,0);
   }
 }
 if(!baseline){
   // Hold a turn by mouse through full elevation, then pause with a pending
   // delta. Dismissing the atlas must not apply the old motion or wheel.
   const angles=await p.evaluate(()=>new Promise(done=>{
     const a=[];let prior=__dbg.orbit.yaw;
     const tick=()=>{
       const {cam,orbit}=__dbg;
       a.push([Math.abs(orbit.yaw-prior),cam.h-__dbg.cameraLand(cam.s,cam.z),orbit.pitch]);prior=orbit.yaw;
       if(a.length===55){done(a);return;}
       window.dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:a.length===14?2300:8,movementY:-15}));requestAnimationFrame(tick);
     };tick();
   }));
   assert(Math.max(...angles.map(a=>a[0]))<=.361);assert(angles.at(-1)[2]>1.56);
   assert(Math.min(...angles.map(a=>a[1]))>.399);await shot('zenith');
   const before=await p.evaluate(()=>({...__dbg.orbit}));
   await press('m');await until(()=>__dbg.menus.page==='map');
   await p.evaluate(()=>document.querySelector('#gl').dispatchEvent(new WheelEvent('wheel',{deltaY:500})));
   await press('m');await frames(8);assert.deepEqual(await p.evaluate(()=>({...__dbg.orbit})),before);
   await press('p');await frames(12);await checkView(true);await shot('first-zenith');
   await press('f');await until(()=>__dbg.surveying());await shot('launch');
   const read=()=>p.evaluate(()=>({view:{...__dbg.cam},hero:{...__dbg.player().st},ink:JSON.stringify(__dbg.book.ink),sky:__dbgWorld.getPhi(),orbit:{...__dbg.orbit}}));
   const start=await read();
   await press('g');assert(await p.locator('#hud').isHidden());
   await press('g');assert(await p.locator('#hud').isVisible());
   await p.keyboard.down('ShiftLeft');await p.keyboard.down('Space');
   const {edge:launch,end:raised}=await thrust('w','KeyW',.4);
   await p.keyboard.up('Space');await p.keyboard.up('ShiftLeft');
   assert(raised.h>launch.h+30);assert(Math.hypot(raised.s-launch.s,raised.z-launch.z)>30);
   const {edge:crest,end:reversed,dt}=await thrust('c','KeyC',2/15);
   console.log('Rise to dive',crest.h,crest.vh,'->',reversed.h,reversed.vh,'in',dt);
   assert(crest.vh>0&&reversed.h<crest.h&&reversed.vh<0);
   await press('e');await press('v');await press('q');await press('j');assert.equal(await p.evaluate(()=>__dbg.menus.page),null);
   await press('m');await until(()=>__dbg.menus.page==='map');await shot('atlas');
   await p.getByRole('button',{name:/^High Downs Oculus/}).first().click();await frames(10);
   const island=await read();
   assert(island.hero.h>680&&Math.abs(island.hero.s-10861)<1&&Math.abs(island.hero.z-392)<1);
   await shot('sky-court');
   await press('m');await until(()=>__dbg.menus.page==='map');
   await p.getByRole('button',{name:/^House of the Eight/}).first().click();await frames(10);
   const porch=await read();
   assert(Math.abs(porch.hero.s-12739)<.1&&Math.abs(porch.hero.z+41)<.1&&Math.abs(porch.orbit.yaw-Math.PI/2)<.01);
   await shot('registry');
   await press('m');await until(()=>__dbg.menus.page==='map');
   await p.getByRole('button',{name:/^Crownbridge/}).first().click();await frames(14);
   assert(Math.abs((await read()).view.s-12800)<200);await shot('bridge-village');
   await press('m');await p.getByRole('button',{name:'Opposite shore'}).click();
   await p.getByRole('button',{name:'Fly here'}).click();await frames(10);assert((await read()).view.s<1500);
   await press('Tab');await until(()=>__dbg.menus.page==='break');await shot('pause');await press('Tab');await frames(6);
   const end=await read();
   assert.equal(end.hero.mode,'flight');assert.notEqual(end.hero.s,start.hero.s);
   assert.equal(end.ink,start.ink);assert.notEqual(end.sky,start.sky);
   assert.equal(end.orbit.yaw,end.view.yaw);await checkView(true);
   assert(await p.evaluate(()=>!__dbg.hero().hands.frame.visible&&!__dbg.hero().wing.visible));
   await press('p');await frames(10);await checkView(false);await shot('third-flight');
   assert(await p.evaluate(()=>!__dbg.hero().hands.frame.visible&&__dbg.hero().group.visible));
   await press('p');await frames(6);await checkView(true);
   await press('f');await until(()=>!__dbg.surveying());await frames(4);
   const back=await read();assert.equal(back.orbit.yaw,end.view.yaw);assert.equal(back.orbit.pitch,end.view.pitch);
   assert(Math.hypot(back.hero.s-end.view.s,back.hero.z-end.view.z)<.01);assert.equal(back.hero.mode,'air');
   assert(back.hero.h<end.view.h&&back.hero.h>end.view.h-8);
   await checkView(true);await padButton(14);await checkView(false);
   await padButton(15);await until(()=>__dbg.surveying());const padStart=await read();
   await p.evaluate(()=>{pad.buttons[0].pressed=true;pad.axes=[.6,-.8,.6,.4];});await frames(18);
   const moved=await read();assert(moved.view.h>padStart.view.h+2&&moved.view.yaw>padStart.view.yaw+.05);
   // Sample the destination on the button edge itself. A render frame
   // between two browser calls would include another frame of flight.
   const edge=await p.evaluate(async()=>{
     const st=__dbg.player().st,s=st.s,z=st.z;
     pad.buttons[15].pressed=true;
     await new Promise(requestAnimationFrame);
     return {step:Math.hypot(st.s-s,st.z-z),s,z};
   });
   assert(edge.step<.15,'flight exit jumped '+edge.step);
   await until(()=>!__dbg.surveying());await p.evaluate(()=>pad.buttons[15].pressed=false);await frames(5);
   const released=await read();assert.equal(released.hero.mode,'air');// The held left stick accelerates the body immediately under gravity.
   const coast=Math.hypot(released.hero.s-edge.s,released.hero.z-edge.z);
   assert(coast>edge.step&&coast<4&&released.hero.speed>0,'held stick after release '+coast);
   await checkView(false);
   await p.evaluate(()=>{pad.axes.fill(0);pad.buttons[0].pressed=false;});await frames(4);
   console.log('Mouse, menu, flight, atlas jumps, gravity at destination and held controller exit passed.');
   // Sweep the real camera solver at the two zoom limits and default zoom.
   // Staging the body isolates collisions and does not measure frame rate.
   const results=await p.evaluate(()=>{
     const d=__dbg,st=d.player().st,summary=[];
     for(const [name,s,z] of [['landing',1500,-470.7],['stairs',1500,-512],['threshold',1500,-593],['hall',1500,-596],['green',1500,-577],['street',12800,-167],['rim',1690,-1197.7],['pass',11418,-467],['seam',.05,-339],['water',13503,-333]]){
       const wet=name==='water',h=wet?d.ground(s,z)-1.25:d.solidGround(s,z,d.ground(s,z)+.4);
       let min=Infinity,wall=0,count=0,first=0;
       for(const dist of [1.7,2.9,4.8,13.5,0])for(const pitch of [-1.57,-.155,.4,.9,1.5706]){
         for(let i=0;i<48;i++){
           d.controls.opts.firstPerson=!dist;
           Object.assign(st,{s,z,h,mode:wet?'swim':'ground',vs:0,vz:0,vh:0,submerged:0});
           Object.assign(d.orbit,{yaw:Math.PI*i/24,pitch,dist:dist||4.8});d.stepPlayer(1/60);
           const c=d.cam;
           if(!dist){
             if(c.s!==st.s||c.z!==st.z||c.pitch!==pitch||d.hero().group.visible)throw Error(name+' first-person drift');
             first++;
           }
           const clearance=c.h-d.cameraLand(c.s,c.z);
           min=Math.min(min,clearance);
           if(d.RS.masonry.eyeGap(c.s,c.z,c.h,.06)<0)wall++;
           if(!Number.isFinite(clearance)||Math.abs(c.z)>=1200)throw Error(name+' invalid camera');count++;
         }
       }
       summary.push({name,count,first,min,wall});
     }
     return summary;
   });
   console.table(results);assert(results.every(a=>a.min>.399&&a.wall===0));
   // Approach the same off-centre patch of a live mushroom from both sides.
   // Only stage the above/below starting position. Fly on the real keys.
   await press('f');await until(()=>__dbg.surveying());
   for(const above of [true,false]){
     const limit=await p.evaluate(above=>{
       const d=__dbg,R=d.RS,i=R.bellcaps.findIndex(b=>b[2]>18);
       const [s,z,k]=R.bellcaps[i],x=s+.29*k,q=R.bellHull(i).at(x,z);
       if(q.high-q.low<1)throw Error('no bell canopy at test point');
       d.placePilot({s:x,z,h:(above?q.high+4:q.low-4)+1.59,pitch:above?-1.25:1.25,yaw:Math.PI});
       return above?q.high:q.low-1.87;
     },above);
     await frames(5);
     const key=above?'c':'Space';await p.keyboard.down(key);
     await p.waitForFunction(h=>Math.abs(__dbg.player().st.h-h)<.04,limit,{timeout:5000});
     await frames(12);await p.keyboard.up(key);
     assert(Math.abs(await p.evaluate(()=>__dbg.player().st.h)-limit)<.04,'flight passed through the bell');
   }
   console.log('Bellcap crown and underside passed.');
 }
 assert.deepEqual(errors,[]);
} catch(e){console.error(errors);await shot('failure');throw e;}finally{await browser.close();}
