// Probe the built file. Stage the approach, then walk each doorway both ways
// using the normal controller and collision. Observe motion in real frames.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import {boatways,course} from '../src/ring/boatways.ts';
const out=process.argv[2]||'captures/roam';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1080,height:660}}),issues=[];
p.on('pageerror',e=>{console.error(e);issues.push(e.message);});p.on('console',m=>{if(['error','warning'].includes(m.type())){issues.push(m.text());console.warn(m.text().slice(0,220));}});
const frames=n=>p.evaluate(n=>new Promise(done=>{function tick(){if(--n<=0)done();else requestAnimationFrame(tick);}requestAnimationFrame(tick);}),n);
const pictures=[];
async function photo(name){await frames(12);const path=`${out}/${name}.png`;await p.screenshot({path});pictures.push(path);}
try{
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
 await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');await frames(6);
 const scan=await p.evaluate(()=>{
   const d=__dbg,pl=d.player(),st=pl.st,old={...st},bad=[],totals={},houses=d.RS.villages.flatMap(v=>v.houses).concat(d.RS.masonry.rooms);
   for(const [index,q] of houses.entries()){
     const fit=q.room.fit,kind=fit?.trade??'hearth',f=q.heading,cos=Math.cos(f),sin=Math.sin(f);
     const edge=fit?.front??q.d/2,apron=edge+(fit?fit.steps.length*.31:.85)+.52;
     totals[kind]=(totals[kind]??0)+1;
     const dx=fit?.doorX??0,s=q.s+cos*apron+sin*dx,z=q.z+sin*apron-cos*dx;
     const h=d.solidGround(s,z,Math.max(q.floor,d.ground(s,z)+.2));
     pl.resetMotion();Object.assign(st,{s,z,h,yaw:f+Math.PI});
     const along=()=>cos*(st.s-q.s)+sin*(st.z-q.z),side=()=>sin*(st.s-q.s)-cos*(st.z-q.z)-dx;
     let maxJump=0;
     for(const sign of [-1,1]){
       const goal=sign<0?Math.min(.3,edge-1.2):apron-.17;
       let stuck=0;
       for(let i=0;i<apron*25+55&&(goal-along())*sign>.01;i++){
         const before=along(),y=st.h;
         pl.update(1/60,{moveX:0,moveY:1,camYaw:f+(sign<0?Math.PI:0),sprint:false,walk:false,jump:false,jumpPressed:false,down:false,toggleFly:false});
         maxJump=Math.max(maxJump,Math.abs(st.h-y));
         if(Math.abs(before-along())<1e-5)stuck++;else stuck=0;
         if(stuck>9)break;
       }
       if((goal-along())*sign>.1||Math.abs(side())>.25||(sign<0&&Math.abs(st.h-q.floor)>.16)||maxJump>.64){
         bad.push({index,kind,s:q.s,z:q.z,floor:q.floor,f,sign,edge,apron,h,t:along(),x:side(),y:st.h,maxJump});break;
       }
       st.vs=st.vz=0;
     }
   }
   const fences=new Set([...d.RS.masonry.grid.values()].flat().filter(q=>q.x>4664&&q.x<4786&&Math.abs(q.a-1.34)<.01));
   let vaulted=0;
   for(const q of fences){
     const z=q.z+q.b+.43;
     pl.resetMotion();Object.assign(st,{s:q.x,z,h:d.ground(q.x,z),yaw:-Math.PI/2});
     const input={moveX:0,moveY:1,camYaw:st.yaw,sprint:false,walk:false,jump:true,jumpPressed:true,down:false,toggleFly:false};
     pl.update(1/60,input);if(st.mode!=='mantle')continue;
     for(let i=0;i<60;i++)pl.update(1/60,{...input,moveY:0,jumpPressed:false});
     if(st.mode==='ground'&&st.z<q.z-q.b-.34)vaulted++;
   }
   pl.resetMotion();Object.assign(st,old);return {bad,totals,count:houses.length,towns:d.RS.villages.length,vaulted,fences:fences.size};
 });
 console.log(scan.count,'rooms',scan.totals,'failures:',scan.bad.length);
 fs.writeFileSync(`${out}/doors.json`,JSON.stringify(scan,null,2));
 if(scan.bad.length)console.table(scan.bad.slice(0,14).map(o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]))));
 assert.equal(scan.towns,8);assert.equal(scan.count,418);assert.equal(scan.totals.hearth,16);
 console.log('Field rails crossed:',scan.vaulted,'of',scan.fences);assert(scan.fences>0);assert.equal(scan.vaulted,scan.fences);
 if(!process.argv.includes('--doors')){
   const routes=boatways.map(route=>{
     const [,,a,r,speed]=route,period=(4*a+2*Math.PI*r)/speed;
     return Array.from({length:720},(_,i)=>course(route,i*period/720));
   });
   const collisions=await p.evaluate(routes=>routes.map(path=>path.filter(({s,z,yaw})=>{
     const m=__dbg.RS.masonry,h=__dbg.ground(s,z);
     for(const t of [-1.8,0,1.8]){
       const x=s+Math.cos(yaw)*t,y=z+Math.sin(yaw)*t;
       const [a,b]=m.push(x,y,t===0?1:.63,h-.12,t===0?1.82:1.02);
       if(Math.hypot(a-x,b-y)>.001)return true;
     }
     return false;
   }).length),routes);
   console.log('Masonry hits by route',collisions);assert(collisions.every(v=>v===0));
   await p.keyboard.press('f');await frames(4);
   const motion=await p.evaluate(async()=>{
     const d=__dbg,{residents,fauna,boats}=d.RS;
     const wait=()=>new Promise(done=>{let n=60;function tick(){if(--n>0)requestAnimationFrame(tick);else done();}tick();});
     const check=async list=>{const a=list.map(v=>[v.s,v.z]);await wait();return list.filter((q,i)=>Math.hypot(q.s-a[i][0],q.z-a[i][1])>.15).length;};
     const crowd=residents.people.filter(w=>w.v.index===0),walkers=await check(crowd);
     const oars=await check(boats.fleet);
     const patch=fauna.grounds.find(q=>q.n>6);
     Object.assign(d.cam,{s:patch.s,z:patch.z,h:d.ground(patch.s,patch.z)+11,pitch:-1.3});await wait();
     const herd=[...fauna.herds.values()].flatMap(g=>g.beasts),grazers=await check(herd);
     return {walkers,local:crowd.length,oars,grazers,herd:herd.length};
   });console.log('Motion during flight',motion);assert(motion.walkers>0&&motion.oars===10&&motion.grazers>0);
   await photo('pasture');
   for(const tag of ['cottage','round','terrace','court','truss','bridge','boat']){
     const exists=await p.evaluate(tag=>{
       const d=__dbg,{cam,RS}=d;
       if(tag==='boat'){
         const boat=RS.boats.fleet[0];d.setSky(d.skyFor(boat.s,-.6));Object.assign(cam,{s:boat.s+3,z:boat.z-5.2,h:boat.h+2.18,yaw:1.98,pitch:-.25});return true;
       }
       const houses=RS.villages.flatMap(v=>v.houses).concat(RS.masonry.rooms);
       const q=houses.find(q=>tag==='round'?q.round:q.room.fit?.trade===tag);if(!q)return false;
       const f=q.heading,t=Math.min(4.3,q.room.fit.front-.28);
       d.setSky(d.skyFor(q.s,-.42));Object.assign(cam,{s:q.s+t*Math.cos(f),z:q.z+t*Math.sin(f),h:q.floor+1.62,yaw:f+Math.PI,pitch:-.24});return true;
     },tag);
     if(exists)await photo(tag);
   }
   const tiles=await Promise.all(pictures.map(async(file,i)=>({input:await sharp(file).resize(450,275).png().toBuffer(),top:Math.floor(i/2)*275,left:i%2*450})));
   await sharp({create:{width:900,height:Math.ceil(pictures.length/2)*275,channels:3,background:'#201f1d'}}).composite(tiles).jpeg().toFile(`${out}/sheet.jpg`);
   // Stage the end of a survey above the water just off the east pier. Leave
   // flight, surface, pull up, reload and mark the hill using real controls.
   await p.evaluate(()=>{
     const d=__dbg;d.setSky(d.skyFor(1513,-.65));
     Object.assign(d.cam,{s:1513.35,z:-376.53,h:6.2,yaw:-Math.PI/2,pitch:.05});
   });
   const mode=async m=>{try{await p.waitForFunction(m=>__dbg.player().st.mode===m,m,{timeout:4000});}
     catch(e){console.error('Expected',m,await p.evaluate(()=>({...__dbg.player().st})));throw e;}};
   await p.keyboard.press('f');await mode('swim');await frames(4);
   await p.keyboard.down('w');await p.keyboard.press('Space');await mode('mantle');await p.keyboard.up('w');
   await mode('ground');await p.keyboard.press('Tab');await p.waitForFunction(()=>__dbg.menus.page==='break');
   const point=await p.evaluate(()=>({...__dbg.player().st}));assert(Math.abs(point.h-1.35)<.01&&point.z< -377);
   await p.reload();await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');await frames(4);
   const here=await p.evaluate(()=>({...__dbg.player().st}));assert(Math.hypot(here.s-point.s,here.z-point.z,here.h-point.h)<.05);
   await p.keyboard.down('q');await frames(27);assert(await p.evaluate(()=>__dbg.RS.camera.fov<25));
   await photo('glass');await p.keyboard.up('q');await frames(28);
   assert(await p.evaluate(()=>__dbg.RS.camera.fov>61&&!!__dbg.book.pin));
   await p.keyboard.press('Tab');await p.getByRole('button',{name:'Start over…'}).click();
   await Promise.all([p.waitForEvent('load'),p.getByRole('button',{name:'Delete & restart'}).click()]);
   await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
   assert(await p.evaluate(()=>!__dbg.book.rest&&!__dbg.book.pin&&!__dbg.book.duration));
   console.log('Water exit, pier pull-up, immediate save, field glass, pin and restart passed.');
 }
 assert.deepEqual(issues,[]);assert.equal(scan.bad.length,0);
}finally{await b.close();}
