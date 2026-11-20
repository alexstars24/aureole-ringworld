// Disk build, real controller and orbit. Place at the lane only; walk through each actual door both ways.
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
const out = process.argv[2]; if(out) fs.mkdirSync(out,{recursive:true});
const b = await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try {
 const p=await b.newPage({viewport:{width:1100,height:720}}); const errors=[];
 p.on('pageerror',e=>errors.push(e.message)); p.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
 await p.goto('file://'+path.resolve('Ringworld.html')); await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000}); await p.click('#begin');
 const regions=await p.evaluate(()=>__dbgRS.villages.map(v=>({town:v.site.name,room:v.houses.find(q=>q.room)?.room.name,herds:__dbgRS.fauna.grounds.filter(g=>Math.floor(g.s/3750)===v.index).length}))); console.table(regions);
 assert(regions.every(v=>v.herds>0)); assert.equal(regions.filter(v=>v.room).length,6);
 for(const {town,room} of regions.filter(v=>v.room)) {
  await p.evaluate(town=>{const d=__dbg, q=__dbgRS.villages.find(v=>v.site.name===town).houses.find(q=>q.room), st=d.player().st;
    window.__roomDepth=()=> (st.s-q.s)*Math.cos(q.heading)+(st.z-q.z)*Math.sin(q.heading)-q.d/2;
    const len=q.d/2+2.2,s=q.s+len*Math.cos(q.heading),z=q.z+len*Math.sin(q.heading);
    Object.assign(st,{s,z,h:d.ground(s,z),yaw:q.heading+Math.PI,vs:0,vz:0,vh:0,mode:'ground',free:false});
    Object.assign(d.orbit,{yaw:q.heading+Math.PI,pitch:-.10,dist:4.2});d.setFree(false);d.sky(-.35);
  },town);
  await p.keyboard.down('KeyW'); await p.waitForFunction(()=>__roomDepth() < -2.05,null,{timeout:12000}); await p.keyboard.up('KeyW');
  await p.waitForFunction(name=>document.querySelector('#place').textContent===name,room,{timeout:4000});
  if(out) { const yaw=await p.evaluate(()=>__dbg.orbit.yaw);await p.evaluate(()=>__dbg.orbit.yaw+=0.5);await p.waitForTimeout(200);await p.screenshot({path:path.join(out,town+'.jpg')});await p.evaluate(y=>__dbg.orbit.yaw=y,yaw); }
  await p.keyboard.down('KeyS'); await p.waitForFunction(()=>__roomDepth()>1.2,null,{timeout:12000});await p.keyboard.up('KeyS');console.log('lane →',room,'→ lane');
  // Drop from a known point above a fitting. The traveller must keep both their height and
  // horizontal position after impact, rather than being expelled sideways onto the floor.
  const seat=await p.evaluate(town=>{
    const d=__dbg, q=__dbgRS.villages.find(v=>v.site.name===town).houses.find(q=>q.room), st=d.player().st;
    const [l,r,,top,a,b]=q.room.furniture[0], x=(l+r)/2,z=(a+b)/2,cf=Math.cos(q.heading),sf=Math.sin(q.heading);
    const s=q.s+x*sf+z*cf,y=q.z-x*cf+z*sf;
    Object.assign(st,{s,z:y,h:q.floor+top+.48,vs:0,vz:0,vh:-1,mode:'air'}); return {s,z:y,h:q.floor+top};
  },town);
  await p.waitForFunction(()=>__dbg.player().st.mode==='ground',null,{timeout:4000});
  const miss=await p.evaluate(e=>{const st=__dbg.player().st;return Math.hypot(st.s-e.s,st.z-e.z,st.h-e.h);},seat);
  assert(miss<.02,`${room}: bench landing missed by ${miss.toFixed(2)} m`);
 }
 assert.deepEqual(errors,[]);
} finally { await b.close(); }
