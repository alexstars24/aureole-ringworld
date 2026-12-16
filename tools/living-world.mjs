// Stage the approaches only. Use normal inputs for the actual interactions
// and a new browser profile so the release file cannot modify an owner save.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import sharp from 'sharp';

const out=process.argv[2]||'captures/life';
mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1100,height:704}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text().slice(0,320));});
const begin=async()=>{
  await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  await p.click('#begin');
};
const wait=label=>p.waitForFunction(label=>__dbg.action()?.label===label,label,{timeout:4500});
const frames=n=>p.evaluate(n=>new Promise(done=>{function frame(){if(--n<=0)done();else requestAnimationFrame(frame);}requestAnimationFrame(frame);}),n);
const photo=async name=>{
  const png=await p.screenshot({path:out+'/'+name+'.png'});
  return (await sharp(png).extract({left:404,top:216,width:292,height:272}).greyscale().raw().toBuffer()).reduce((s,b)=>s+b,0)/(292*272);
};
try{
  await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
  await begin();
  const stats=await p.evaluate(()=>{
    const d=__dbg,st=d.player().st;
    const homes=d.RS.villages.flatMap(v=>v.houses).concat(d.RS.masonry.rooms).filter(q=>q.room);
    const misses=[],blocked=[];
    for(const q of homes){
      const fit=q.room.fit,x=fit?0:.96,t=-q.d/2+(fit?.47:.68),f=q.heading;
      const stage=dist=>{
        Object.assign(st,{s:q.s+x*Math.sin(f)+(t+dist)*Math.cos(f),z:q.z-x*Math.cos(f)+(t+dist)*Math.sin(f),h:q.floor,mode:'ground'});
        Object.assign(d.orbit,{pitch:fit?.035:-.35,yaw:dist>0?f+Math.PI:f});
      };
      stage(1.3);
      if(d.action()?.label!=='Snuff lamp')misses.push([q.s,q.z,d.action()?.label]);
      stage(-1.25);
      if(d.action()?.key===Math.round(q.s*100)+':'+Math.round(q.z*100))blocked.push(q.s);
    }
    // A neighbouring cottage for a real toggle, away from the workbench.
    const q=homes.find(q=>q.room.fit?.trade==='cottage'&&q.s<2000&&q.d>4);
    const t=-q.d/2+1.85,f=q.heading;
    Object.assign(st,{s:q.s+t*Math.cos(f),z:q.z+t*Math.sin(f),h:q.floor,mode:'ground'});
    Object.assign(d.orbit,{yaw:f+Math.PI,pitch:.042});d.sky(2.86);
    return {rooms:homes.length,keys:d.RS.lamps.count,misses,blocked};
  });
  console.log('Lamps',stats);assert.equal(stats.rooms,stats.keys);assert.deepEqual(stats.blocked,[]);assert.deepEqual(stats.misses,[]);
  await wait('Snuff lamp');await frames(97);
  const lit=await photo('lit');await p.keyboard.press('e');await wait('Light lamp');await frames(45);
  const dark=await photo('snuffed');console.log('Lamp luminance',lit,dark);assert(lit>dark+2);
  await p.reload();await begin();await wait('Light lamp');
  await p.keyboard.press('e');await wait('Snuff lamp');await frames(35);await photo('relit');
  assert.deepEqual(await p.evaluate(()=>__dbg.book.unlit),[]);
  // Rising in the cottage must meet its ceiling, not leave by the roof.
  const floor=await p.evaluate(()=>__dbg.player().st.h);
  await p.keyboard.press('f');await frames(4);await p.keyboard.down('Space');await frames(37);
  await p.keyboard.up('Space');
  const rise=await p.evaluate(h=>__dbg.player().st.h-h,floor);
  assert(rise>1&&rise<1.48,'indoor flight rise '+rise);await p.keyboard.press('f');
  await p.waitForFunction(()=>__dbg.player().st.mode==='ground');
  const remote=await p.evaluate(()=>{
    const d=__dbg,w=d.RS.wells[0];
    d.player().resetMotion();
    Object.assign(d.player().st,{s:w.s+2.24,z:w.z-.23,h:w.h,yaw:Math.PI});
    Object.assign(d.orbit,{yaw:Math.PI,pitch:-.14});d.sky(-.58);
    return {
      walkers:d.RS.residents.people.filter(w=>w.v.index===4).map(w=>w.t),
      grazers:d.RS.fauna.pastures.filter(h=>h.s>10000&&h.s<16000).flatMap(h=>h.beasts.map(b=>b.phase)),
    };
  });
  await wait('Draw water');await frames(26);await photo('well');
  await p.keyboard.press('e');await p.waitForFunction(()=>__dbg.RS.wells[0].busy);
  await frames(45);await photo('draw');await wait('Draw water');
  const changed=await p.evaluate(then=>({
    walkers:__dbg.RS.residents.people.filter(w=>w.v.index===4).filter((w,i)=>Math.abs(w.t-then.walkers[i])>.12).length,
    grazers:__dbg.RS.fauna.pastures.filter(h=>h.s>10000&&h.s<16000).flatMap(h=>h.beasts)
      .filter((b,i)=>Math.abs(b.phase-then.grazers[i])>.1).length,
  }),remote);
  console.log('Remote routes advancing',changed);assert(changed.walkers>0&&changed.grazers>0);
  await p.evaluate(()=>{
    const d=__dbg;d.setSky(d.skyFor(12800,-.61));
    // Give people time to descend from the loft on this side of the ring.
    const sim=d.RS.residents;
    for(let i=0;i<1800;i++){
      const w=sim.people.find(w=>w.post==='span'&&Math.abs(w.z)<187&&Math.abs(w.s-12800)<1.9
        &&w.task==='travel'&&Math.abs(Math.sin(w.f))>.97&&w.t>6&&w.b-w.t>6
        &&!sim.people.some(n=>n!==w&&Math.hypot(n.s-w.s,n.z-w.z)<3));
      if(w){
        const sign=Math.sign(Math.sin(w.f));
        Object.assign(d.player().st,{s:w.s,z:w.z+2.46*sign,h:272.15,yaw:-Math.PI/2*sign});
        Object.assign(d.orbit,{yaw:-Math.PI/2*sign,pitch:-.16});
        return;
      }
      sim.step(.1,12800,0,0,false,i*.1);
    }
    throw Error('No walker on the span');
  });
  await wait('Greet');await p.keyboard.press('e');
  await p.waitForFunction(()=>window.neighbour=__dbg.RS.residents.people.find(w=>w.wave>0),null,{timeout:2500});
  await frames(41);await photo('greeting');const start=await p.evaluate(()=>neighbour.t);
  await p.waitForFunction(()=>neighbour.wave===0);await p.keyboard.down('s');await frames(40);await p.keyboard.up('s');
  await p.waitForFunction(start=>Math.abs(neighbour.t-start)>.1,start,{timeout:4000});
  assert.deepEqual(errors,[]);console.log('Room lamp, save, well, greeting and return to work passed.');
}catch(e){
  console.log(await p.evaluate(()=>[__dbg.action()?.label,__dbg.player().st,window.neighbour?.wave]),errors.slice(0,3));await photo('failure');throw e;
}finally{await b.close();}
