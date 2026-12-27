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
 await p.addInitScript(()=>{window.__quayStart=true;});
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
 await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');await frames(6);
 assert(await p.evaluate(()=>!__dbg.hero().hands.frame.visible&&!__dbg.hero().group.visible));
 const scan=await p.evaluate(()=>{
   const d=__dbg,pl=d.player(),st=pl.st,old={...st},bad=[],totals={},houses=d.RS.villages.flatMap(v=>v.houses).concat(d.RS.masonry.rooms);
   const intrusions=[];
   for(const [index,q] of houses.entries()){
     const fit=q.room.fit,kind=fit?.trade??'hearth',f=q.heading,cos=Math.cos(f),sin=Math.sin(f);
     const edge=fit?.front??q.d/2,apron=edge+(fit?fit.steps.length*.31:.85)+.52;
     // Much of the floor is outside the straight path from the door.
     let worst=-Infinity;
     for(let u=-q.w/2+.2;u<q.w/2-.17;u+=.4)for(let v=-q.d/2+.2;v<q.d/2-.17;v+=.4){
       if(q.round&&(Math.hypot(u,v)>q.w/2-.22||v>edge))continue;
       const x=q.s+u*sin+v*cos,t=q.z-u*cos+v*sin;
       worst=Math.max(worst,d.RS.groundAt(x,t)-q.floor);
       if((kind==='watch'||kind==='cistern')&&d.RS.masonry.eyeGap(x,t,q.floor+1.45,.024)<0)
         worst=Math.max(worst,1.45);
     }
     if(worst>.003)intrusions.push({index,kind,s:q.s,z:q.z,h:q.floor,worst});
     for(const [l,r,b,t,v,u] of q.room.furniture)for(const [L,R,B,T,V,U] of q.room.walls){
       if(l<R&&r>L&&b<T&&t>B&&v<U&&u>V)intrusions.push({index,kind,overlap:true});
     }
     totals[kind]=(totals[kind]??0)+1;
     const dx=fit?.doorX??0;
     const approach=x=>{
       const s=q.s+cos*apron+sin*x,z=q.z+sin*apron-cos*x;
       pl.resetMotion();Object.assign(st,{s,z,h:d.solidGround(s,z,Math.max(q.floor,d.ground(s,z)+.2)),yaw:f+Math.PI});
     };
     const forward={moveX:0,moveY:1,camYaw:f+Math.PI,sprint:false,walk:false,jump:false,jumpPressed:false,down:false};
     const along=()=>cos*(st.s-q.s)+sin*(st.z-q.z),side=()=>sin*(st.s-q.s)-cos*(st.z-q.z)-dx;
     // A centred walk alone misses a flat collision response at either jamb.
     // Aim 25 cm inside the frame with a 35 cm body radius.
     for(const sign of [-1,1]){
       approach(dx+sign*((fit?.door??1.12)-.25));
       for(let i=0;i<(apron-edge+1.5)*15+24&&along()>edge-.85;i++)pl.update(1/60,forward);
       if(along()>edge-.75||Math.abs(st.h-q.floor)>.16)bad.push({index,kind,jamb:sign,at:along(),edge});
     }
     approach(dx);
     let maxJump=0;
     for(const sign of [-1,1]){
       const goal=sign<0?Math.min(.3,edge-1.2):apron-.17;
       let stuck=0;
       for(let i=0;i<apron*25+55&&(goal-along())*sign>.01;i++){
         const before=along(),y=st.h;
         pl.update(1/60,sign<0?forward:{...forward,camYaw:f});
         maxJump=Math.max(maxJump,Math.abs(st.h-y));
         if(Math.abs(before-along())<1e-5)stuck++;else stuck=0;
         if(stuck>9)break;
       }
       if((goal-along())*sign>.1||Math.abs(side())>.25||(sign<0&&Math.abs(st.h-q.floor)>.16)||maxJump>.64){
         bad.push({index,kind,s:q.s,z:q.z,floor:q.floor,f,sign,edge,apron,t:along(),x:side(),y:st.h,maxJump});break;
       }
       st.vs=st.vz=0;
     }
   }
   const fences=new Set([...d.RS.masonry.grid.values()].flat().filter(q=>q.x>4664&&q.x<4786&&q.rake&&Math.abs(q.a*q.axes.c-1.34)<.01));
   let vaulted=0;
   for(const q of fences){
     const z=q.z+q.b+.43;
     pl.resetMotion();Object.assign(st,{s:q.x,z,h:d.ground(q.x,z),yaw:-Math.PI/2});
     const input={moveX:0,moveY:1,camYaw:st.yaw,sprint:false,walk:false,jump:true,jumpPressed:true,down:false};
     pl.update(1/60,input);if(st.mode!=='mantle')continue;
     for(let i=0;i<60;i++)pl.update(1/60,{...input,moveY:0,jumpPressed:false});
     if(st.mode==='ground'&&st.z<q.z-q.b-.34)vaulted++;
   }
   // Walk into a real seat from both sides. No teleport to the lip.
   const bench=d.RS.masonry.benches[0];
   for(const side of [-1,1])for(const walk of [true,false]){
     const s=bench.s,z=bench.z+side*3;
     pl.resetMotion();Object.assign(st,{s,z,h:d.solidGround(s,z,bench.h-.53),yaw:-side*Math.PI/2,mode:'ground'});
     const input={moveX:0,moveY:1,camYaw:st.yaw,sprint:false,walk,jump:false,jumpPressed:false,down:false};
     let pressed=false,peak=0,contact=Infinity;
     const hero=d.hero(),palm=d.RS.camera.position.clone();
     for(let i=0;i<180;i++){
       const start=!pressed&&(st.z-bench.z)*side<(walk?.96:1.49);
       const oldZ=st.z,oldH=st.h;
       pl.update(1/60,{...input,jumpPressed:start,jump:start});
       hero.update(1/60,st,i/60);
       if(st.mode==='mantle'){
         const hand=hero.limbs[0].hand;
         hand.localToWorld(palm.set(0,-.057,0));hero.group.worldToLocal(palm);
         const distance=Math.hypot(st.h+palm.y-bench.h-.66-.054,st.z-side*palm.z-bench.z+.27*bench.face);
         contact=Math.min(contact,distance);
       }
       if(start&&st.mode!=='mantle')throw Error('missed bench '+JSON.stringify({side,walk,oldZ,oldH,bench}));
       if(pressed||start){
         pressed=true;peak=Math.max(peak,st.h);
         if(Math.hypot(oldZ-st.z,oldH-st.h)>.17)throw Error('bench discontinuity');
         if(st.mode==='ground')break;
       }
     }
     if(contact>.09)throw Error('missed hand support '+JSON.stringify({side,walk,contact}));
     if(!pressed||peak<bench.h+.65||st.mode!=='ground'||(st.z-bench.z)*side>-.57)
       throw Error('bench landing '+JSON.stringify({side,walk,peak,bench,st}));
   }
   // Start once per itinerary. Walk the entire return through the bends,
   // including the stair landings between storeys; never reset at a turn.
   const walks=[],route=(name,height,points)=>{
     const [x,z]=points[0];pl.resetMotion();Object.assign(st,{s:12800+x,z,h:height});
     let steps=0,largest=0;
     for(const [x,z] of [...points.slice(1),...points.slice(0,-1).reverse()]){
       let left=1200;
       while(Math.hypot(12800+x-st.s,z-st.z)>.12&&left-->0){
         const h=st.h;steps++;
         pl.update(1/60,{moveX:0,moveY:1,camYaw:Math.atan2(z-st.z,12800+x-st.s),sprint:false,walk:false,jump:false,jumpPressed:false,down:false});
         largest=Math.max(largest,Math.abs(st.h-h));
         if(st.mode!=='ground'||largest>.6)break;
       }
       if(left<=0||st.mode!=='ground'||largest>.6){
         walks.push({name,ok:false,x,z,at:st.s-12800,across:st.z,h:st.h,steps,largest});return;
       }
     }
     walks.push({name,ok:Math.abs(st.h-height)<.32,steps,largest});
   };
   route('quay to upper galleries',153.12,[[-153.2,-.5],[-153.2,-43.25],[-140,-43.25],[-140,0],[-133.4,0],[-133.4,-21],[-126,-21],[-133.4,-21],[-133.4,21],[-126,21],[-133.4,21],[-133.4,38],[-137.25,38],[-137.25,0],[-116,0],[-116,21],[-109,21],[-116,21],[-116,-21],[-109,-21],[-116,-21],[-116,0],[-101.35,0]]);
   for(const side of [-1,1]){
     const path=[[-101.35,0],[-101.35,side*39],[-99.5,side*39]];
     for(let i=3;i>=0;i--){const z=side*13*i;path.push([-99.5,z],[-90,z],[-99.5,z]);}
     route('high gallery '+side,227.87,path);
   }
   route('council chamber',272.15,[[0,-43.6],[-61,-43.6],[-61,-2]]);
   pl.resetMotion();Object.assign(st,old);return {bad,walks,intrusions,totals,count:houses.length,towns:d.RS.villages.length,vaulted,fences:fences.size};
 });
 console.log(scan.count,'rooms',scan.totals,'failures:',scan.bad.length);
 fs.writeFileSync(`${out}/doors.json`,JSON.stringify(scan,null,2));
 if(scan.bad.length)console.table(scan.bad.slice(0,14).map(o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]))));
 console.table(scan.walks);console.log('Floor and wall conflicts:',scan.intrusions.length);
 assert.deepEqual(scan.intrusions,[]);assert(scan.walks.every(r=>r.ok));
 assert.equal(scan.towns,8);assert.equal(scan.count,480);
 assert.equal(scan.totals.watch,15);assert.equal(scan.totals.cistern,2);
 for(const [trade,n] of Object.entries({mill:1,keep:4,council:1,gallery:11,cloister:12}))assert.equal(scan.totals[trade],n,trade);assert.equal(scan.totals.hearth,16);
 console.log('Field rails crossed:',scan.vaulted,'of',scan.fences);assert(scan.fences>0);assert.equal(scan.vaulted,scan.fences);
 if(!process.argv.includes('--doors')){
   const visits=await p.evaluate(()=>{
     const {residents,villages,groundAt}=__dbg.RS;
     const visitor=residents.visitor;residents.visitor=null;
     // Observe a single trading hour across the ring. Advancing the whole
     // world separately for each green also advanced the later buyers into
     // their midday walk home.
     const buyers=villages.map(v=>({s:v.site.s,buyer:residents.people.find(w=>w.v===v&&w.post==='buyer'),stops:new Set(),hits:0}));
     for(let frame=0;frame<600;frame++){
       residents.step(.1,1500,0,-580,false,frame*.1);
       for(const q of buyers){
         const {s,buyer,stops}=q;
         const x=buyer.s,t=buyer.z,h=groundAt(x,t);
         const [a,b]=__dbg.collideHouses(x,t,.25,h);
         if(Math.hypot(a-x,b-t)>.001)q.hits++;
         if(buyer.task==='browse'&&buyer.pause>.34&&buyer.pace<.02&&Math.cos(buyer.f)*(x-s)>6)stops.add(Math.sign(x-s));
       }
     }
     const results=buyers.map(({hits,stops})=>({hits,ends:stops.size}));
     residents.visitor=visitor;return results;
   });
   console.log('Staged market visits',visits);
   assert(visits.every(v=>!v.hits&&v.ends===2));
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
   assert(await p.evaluate(()=>__dbg.player().st.mode==="flight"&&!__dbg.hero().hands.frame.visible));
   const motion=await p.evaluate(async()=>{
     const d=__dbg,{residents,fauna,boats}=d.RS;
     const wait=()=>new Promise(done=>{let n=60;function tick(){if(--n>0)requestAnimationFrame(tick);else done();}tick();});
     const check=async list=>{const a=list.map(v=>[v.s,v.z]);await wait();return list.filter((q,i)=>Math.hypot(q.s-a[i][0],q.z-a[i][1])>.15).length;};
     const crowd=residents.people.filter(w=>w.v.index===0),walkers=await check(crowd);
     const oars=await check(boats.fleet);
     const patch=fauna.grounds.find(q=>q.n>6);
     d.placePilot({s:patch.s,z:patch.z,h:d.ground(patch.s,patch.z)+11,pitch:-1.3});await wait();
     const herd=[...fauna.herds.values()].flatMap(g=>g.beasts),grazers=await check(herd);
     return {walkers,local:crowd.length,oars,grazers,herd:herd.length};
   });console.log('Motion during flight',motion);assert(motion.walkers>0&&motion.oars===10&&motion.grazers>0);
   await photo('pasture');
   for(const tag of ['cottage','round','terrace','court','truss','bridge','mill','keep','council','boat']){
     const exists=await p.evaluate(tag=>{
       const d=__dbg,{RS}=d;
       if(tag==='boat'){
         const boat=RS.boats.fleet[0];d.setSky(d.skyFor(boat.s,-.6));__dbg.placePilot({s:boat.s+3,z:boat.z-5.2,h:boat.h+2.18,yaw:1.98,pitch:-.25});return true;
       }
       const houses=RS.villages.flatMap(v=>v.houses).concat(RS.masonry.rooms);
       const q=houses.find(q=>tag==='round'?q.round:q.room.fit?.trade===tag);if(!q)return false;
       const f=q.heading,t=Math.min(4.3,q.room.fit.front-.28);
       d.setSky(d.skyFor(q.s,-.42));__dbg.placePilot({s:q.s+t*Math.cos(f),z:q.z+t*Math.sin(f),h:q.floor+1.62,yaw:f+Math.PI,pitch:-.24});return true;
     },tag);
     if(exists)await photo(tag);
   }
   const tiles=await Promise.all(pictures.map(async(file,i)=>({input:await sharp(file).resize(450,275).png().toBuffer(),top:Math.floor(i/2)*275,left:i%2*450})));
   await sharp({create:{width:900,height:Math.ceil(pictures.length/2)*275,channels:3,background:'#201f1d'}}).composite(tiles).jpeg().toFile(`${out}/sheet.jpg`);
   // Stage the end of a survey above the water just off the west pier.
   // The east pier now has boarding steps here; presence.mjs walks off them. Leave
   // flight, surface, pull up, reload and observe the hill using real controls.
   await p.evaluate(()=>{
     const d=__dbg;d.setSky(d.skyFor(1513,-.65));
     d.placePilot({s:1486.65,z:-376.53,h:6.2,yaw:-Math.PI/2,pitch:.05});
   });
   const mode=async m=>{try{await p.waitForFunction(m=>__dbg.player().st.mode===m,m,{timeout:4000});}
     catch(e){console.error('Expected',m,await p.evaluate(()=>({...__dbg.player().st})));throw e;}};
   await p.keyboard.press('f');await mode('swim');await frames(4);
   await p.keyboard.down('w');await p.keyboard.press('Space');await mode('mantle');await p.keyboard.up('w');
   await mode('ground');await p.keyboard.press('Tab');await p.waitForFunction(()=>__dbg.menus.page==='break');
   const point=await p.evaluate(()=>({...__dbg.player().st}));assert(Math.abs(point.h-1.35)<.01&&point.z< -377);
   await p.reload();await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');await frames(4);
   const here=await p.evaluate(()=>({...__dbg.player().st}));assert(Math.hypot(here.s-point.s,here.z-point.z,here.h-point.h)<.05);
   await p.keyboard.down('q');await frames(27);assert(await p.evaluate(()=>__dbg.RS.camera.fov<25&&!__dbg.hero().hands.frame.visible));
   await photo('glass');await p.keyboard.press('e');await p.keyboard.up('q');await frames(28);
   assert(await p.evaluate(()=>__dbg.RS.camera.fov>61&&!__dbg.book.pin&&!__dbg.hero().hands.frame.visible));
   await p.keyboard.press('Tab');await p.getByRole('button',{name:'Start over…'}).click();
   await p.evaluate(()=>window.previousGrid=__dbg.world.height);
   await p.getByRole('button',{name:'Start new game'}).click();
   assert(await p.evaluate(()=>window.previousGrid===__dbg.world.height&&!__dbg.book.pin&&
     !__dbg.menus.active&&__dbg.book.duration<2&&__dbg.player().st.s===1500));
   console.log('Water exit, pier pull-up, immediate save, observation without a pin and restart passed.');
 }
 assert.deepEqual(issues,[]);assert.equal(scan.bad.length,0);
}finally{await b.close();}
