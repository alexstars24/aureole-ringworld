// Use the real offline game loop. Long distances between regions are staged;
// at the destinations use ordinary inputs for doors, conversations, maps and saves.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out=process.argv[2]||'captures/check';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1280,height:780}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
const wait=fn=>p.waitForFunction(fn,null,{timeout:8500});
const frames=n=>p.evaluate(n=>new Promise(done=>{const s=__dbg.frames();function loop(){if(__dbg.frames()>=s+n)done();else requestAnimationFrame(loop);}loop();}),n);
const press=async key=>{await p.keyboard.press(key);await frames(3);};
const input=async(key,n)=>{await p.keyboard.down(key);await frames(n);await p.keyboard.up(key);};
const photo=name=>p.screenshot({path:`${out}/${name}.png`});
const stage=async(s,z,yaw=-Math.PI/2,high=0,pitch=-.1)=>{
 await p.evaluate(([s,z,yaw,h,pitch])=>{const d=__dbg,v=d.player().st;
   d.setFree(false);d.setSky(d.skyFor(s,-.65));Object.assign(d.orbit,{pitch,yaw});
   Object.assign(v,{s,z,h:d.solidGround(s,z,Math.max(d.ground(s,z),h))+Math.max(0,h),vs:0,vz:0,vh:0,submerged:0,mode:h>0?'air':'ground',yaw,stagger:0});
 },[s,z,yaw,high,pitch]);await frames(12);
};
const pos=()=>p.evaluate(()=>{const {s,z,h,mode}=__dbg.player().st;return [s,z,h,mode,document.querySelector('#prompt').textContent];});
const read=async id=>{
 await frames(10);const before=await pos();await press('e');const [page,ink]=await p.evaluate(()=>[__dbg.menus.page,__dbg.book.ink]);
 assert.equal(page,'read',`could not use ${id} at ${before}`);assert(ink.includes(id),`expected ${id}, last ${ink.at(-1)} at ${before}`);
 await press('Enter');await frames(2);
};
try{
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:70000});
 await p.click('#begin');await press('Enter');await read('roll');
 await p.keyboard.down('w');await wait(()=>__dbg.player().st.z<-492);await p.keyboard.up('w');await read('wing');
 await press('v');await frames(42);console.log('wing open',await pos());await photo('wing');
 await stage(1497,-562,-1.57);await p.evaluate(()=>{__dbg.orbit.pitch=1.5;});await frames(3);await press('q');await frames(3);
 console.log('far sight',await p.evaluate(()=>__dbg.book.pin));await photo('far-shore');
 const towns=await p.evaluate(()=>__dbg.world.towns);
 for(const [i,t] of towns.entries()){
   await stage(t.s,t.z-7);await p.keyboard.down('w');
   try{await p.waitForFunction(z=>__dbg.player().st.z<z-16,t.z,{timeout:4300});}finally{await p.keyboard.up('w');}
   await frames(12);await read(`house${i}`);console.log('entry',t.name,await pos());
   if(i===0||i===5)await photo('interior-'+i);
   await p.keyboard.down('s');try{await p.waitForFunction(z=>__dbg.player().st.z>z-10,t.z,{timeout:4700});}finally{await p.keyboard.up('s');}
   await stage(t.s+5,t.z-2);await read('talk'+i);
 }
 await stage(4500,-47);await read('mill');await frames(130);
 await stage(4500,-56,Math.PI/2);await input('w',100);console.log('on crossing',await pos());await photo('mill');
 await p.keyboard.down('Shift');await p.keyboard.down('w');try{await p.waitForFunction(()=>__dbg.player().st.z>55,null,{timeout:23000});}finally{await p.keyboard.up('w');await p.keyboard.up('Shift');}
 assert.equal((await pos())[3],'ground');console.log('opposite bank',await pos());
 assert(await p.evaluate(()=>__dbg.RS.residents.people.some(w=>w.post==='miller'&&w.crossed&&w.z> -53)));
 await stage(13500,-413,Math.PI/2);await read('bend');
 await stage(13503,-333,Math.PI);await frames(40);await read('well');await input('c',64);await photo('underwater');console.log('water',await pos());
 await press('j');await photo('field-sheet');await press('Enter');await photo('tracing');await press('Enter');
 assert(await p.evaluate(()=>__dbg.book.ink.includes('traced')));
 await stage(1500,-597);await read('bound');await photo('wall');await press('j');await photo('hung');await press('j');
 await stage(16502.8,-241);await read('deed');await stage(1503.6,-596);await read('names');await press('j');await photo('complete');await press('j');
 await p.reload();await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:70000});await p.click('#begin');await frames(11);
 const saved=await p.evaluate(()=>({ink:__dbg.book.ink,crossing:__dbg.RS.masonry.bridge,st:__dbg.player().st.mode}));
 for(const id of ['well','bend','house5','bound','deed','names'])assert(saved.ink.includes(id));assert(saved.crossing);
 console.log('resumed',saved);assert.deepEqual(errors,[]);
} catch(e){console.log('failure at',await pos().catch(()=>'?'),errors.slice(0,3));await photo('failure');throw e;} finally{await b.close();}
