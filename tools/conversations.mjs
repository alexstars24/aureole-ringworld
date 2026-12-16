// Find a visit on a real route. Approach from the side, listen to both
// parties, then address one. Use a new profile, never an existing journey.
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=process.argv[2]||'captures/conversations';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:1152,height:704}}),issues=[];
p.on('pageerror',e=>issues.push(e.message));
p.on('console',m=>{if(['warning','error'].includes(m.type()))issues.push(m.text().slice(0,270));});
const frames=n=>p.evaluate(n=>new Promise(done=>{function step(){if(--n<=0)done();else requestAnimationFrame(step)}requestAnimationFrame(step)}),n);
const wait=fn=>p.waitForFunction(fn,null,{timeout:8500});
const image=async key=>{await frames(4);await p.screenshot({path:out+'/'+key+'.png'});};
const button=async i=>{
  await p.evaluate(i=>window.key=i,i);await frames(3);await p.evaluate(()=>window.key=-1);await frames(2);
};
async function findVisit(area){
  return p.evaluate(area=>{
    const d=__dbg,sim=d.RS.residents,st=d.player().st;
    sim.visitor=null;d.player().resetMotion();sim.talk.end();
    for(let n=0;n<2100;n++){
      sim.step(.1,1500,0,-580,false,n*.1);
      const w=sim.people.find(w=>w.v.index===area&&w.post!=='span'&&w.task==='visit'&&w.pause>5.3&&w.pause<5.5);
      if(!w)continue;
      const h=sim.people.find(h=>h.task==='answer'&&Math.hypot(h.s-w.s,h.z-w.z)<1.64);
      if(!h)continue;
      const a=Math.atan2(h.z-w.z,h.s-w.s);
      w.height=sim.footHeight(w);h.height=sim.footHeight(h);
      for(const side of [-1,1]){
        const s=w.s+side*2.34*Math.sin(a)-.12*Math.cos(a),z=w.z-side*2.34*Math.cos(a)-.12*Math.sin(a);
        const y=d.solidGround(s,z,w.height+.27);
        if(Math.abs(w.height-y)>.54)continue;
        const yaw=Math.atan2(w.z-z,w.s-s);
        Object.assign(st,{s,z,h:y,mode:'ground',yaw});
        Object.assign(d.orbit,{yaw,pitch:-.12});d.sky(-.65);
        if(d.action()?.person!==w)continue;
        window.guest=w;window.host=h;window.duet=[];
        const monitor=()=>{
          for(const {w,kind} of sim.talk.onsets)if(w===guest||w===host)duet.push([w.name,kind]);
          if(window.guest===w)requestAnimationFrame(monitor);
        };
        requestAnimationFrame(monitor);
        return {guest:w.name,host:h.name,home:w.v.site.name,elapsed:n/10};
      }
    }
    throw Error('No clear approach');
  },area);
}
try{
  await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
  await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');
  await p.evaluate(()=>{
    window.key=-1;
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===key,value:+(i===key)}))}]});
  });
  const pair=await findVisit(0);console.log(pair);
  await wait(()=>duet.some(x=>x[1]==='call'));await image('doorstep');
  await wait(()=>duet.some(x=>x[1]==='reply'));
  const ambient=await p.evaluate(()=>({duet,hidden:document.getElementById('exchange').hidden,subtitle:document.getElementById('subtitle').textContent}));
  console.log('Heard from the street',ambient);
  assert(ambient.hidden&&!ambient.subtitle);
  assert.deepEqual(ambient.duet.filter(x=>['call','reply'].includes(x[1])).slice(0,2),[[pair.guest,'call'],[pair.host,'reply']]);
  await wait(()=>__dbg.action()?.person===guest);await p.keyboard.press('e');
  await wait(()=>__dbg.action()?.label==='Talk'&&guest.wave>0);await image('greet');
  const start=await p.evaluate(()=>[guest.s,guest.z,guest.pause,host.pause]);
  await p.keyboard.press('e');
  await wait(()=>__dbg.RS.residents.talk.active?.person===guest);
  await frames(23);await image('ask');
  const before=await p.locator('#reply').textContent();
  await p.keyboard.press('r');await frames(8);await image('answer');
  const after=await p.locator('#reply').textContent();
  assert.notEqual(before,after);console.log({before,after});
  const during=await p.evaluate(()=>[guest.s,guest.z,guest.pause,host.pause]);
  assert.deepEqual(start.slice(0,3),during.slice(0,3));assert.notEqual(start[3],during[3]);
  await p.keyboard.down('s');await wait(()=>!__dbg.RS.residents.talk.active);await p.keyboard.up('s');
  assert(await p.locator('#exchange').isHidden());await wait(()=>guest.task!=='visit');
  console.log('Resumed',await p.evaluate(()=>guest.task));
  const second=await findVisit(2);console.log(second);
  await wait(()=>duet.some(x=>x[1]==='call'));
  await button(2);await wait(()=>guest.wave>0);
  await button(2);await wait(()=>__dbg.RS.residents.talk.active?.person===guest);
  await button(4);await image('pad');
  assert.equal(await p.locator('#speaker').textContent(),second.guest);
  assert.deepEqual(await p.locator('#questions kbd').allTextContents(),['X','LB','B']);
  await button(1);await wait(()=>!__dbg.RS.residents.talk.active);
  await button(2);await button(2);await wait(()=>__dbg.RS.residents.talk.active);
  await button(15);await wait(()=>__dbg.surveying()&&!__dbg.RS.residents.talk.active);
  await p.keyboard.press('f');await wait(()=>__dbg.player().st.mode==='ground');
  assert.deepEqual(issues,[]);console.log('Keyboard, conversation, departure, simulated pad and flight passed.');
}catch(error){
  await image('failure');console.error(issues,await p.evaluate(()=>[window.duet,window.guest?.task,window.guest?.wave,__dbg.action()?.label,__dbg.player().st.mode]));throw error;
}finally{await browser.close();}
