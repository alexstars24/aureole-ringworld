// Real keyboard inputs from the starting quay, including a reload and a
// bank turn. Additional staged approaches cover all posts and steep ground.
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const out=process.argv[2]||'captures/riding';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:1152,height:704}}),issues=[];
p.on('pageerror',e=>issues.push(e.message));
p.on('console',m=>{if(['warning','error'].includes(m.type()))issues.push(m.text().slice(0,270))});
const frames=n=>p.evaluate(n=>new Promise(resolve=>{function step(){if(--n===0)resolve();else requestAnimationFrame(step)}requestAnimationFrame(step)}),n);
const load=async()=>{await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');await frames(9)};
const photo=async name=>{await frames(9);await p.screenshot({path:out+'/'+name+'.png'});};
const status=()=>p.evaluate(()=>{
  const d=__dbg,q=d.mounted(),st=d.player().st;
  return {mode:st.mode,action:d.action()?.label,at:[st.s,st.z,st.h],rider:q&&d.RS.mounts.animals.indexOf(q),
    speed:st.speed,yaw:st.yaw,look:d.orbit.yaw,eye:d.cam.h,hoof:d.RS.traces.prints.filter(v=>v.z>6&&v.w>=0).length};
});
const wait=fn=>p.waitForFunction(fn,null,{timeout:9900});
const key=async k=>{await p.keyboard.press(k);await frames(6);};
const board=async()=>{await wait(()=>__dbg.action()?.label==='Ride Woolback');await key('e');assert.equal((await status()).mode,'ride')};
const stage=async(i,a,b,pitch=-.115)=>{
  await p.evaluate(({i,a,b,pitch})=>{
    const d=__dbg,q=d.RS.mounts.animals[i],c=Math.cos(q.yaw),v=Math.sin(q.yaw);
    const s=q.s+a*c-b*v,z=q.z+a*v+b*c,yaw=Math.atan2(q.z-z,q.s-s);
    const pl=d.player();pl.resetMotion();Object.assign(pl.st,{s,z,yaw,h:d.solidGround(s,z,q.h),mode:'ground'});
    Object.assign(d.orbit,{yaw,pitch});d.sky(-.38);
  },{i,a,b,pitch});await frames(8);
};
try{
  await p.addInitScript(()=>{window.__quayStart=true;});
  await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
  await load();
  const stalls=await p.evaluate(()=>__dbg.RS.mounts.animals.map(m=>!!__dbg.hoofGround(m)));
  console.log('Clear posts:',stalls);assert(stalls.length>=8&&stalls.every(Boolean));
  await p.keyboard.down('w');await wait(()=>__dbg.player().st.z< -477.76);await p.keyboard.up('w');await frames(11);
  await p.evaluate(()=>{const d=__dbg,q=d.RS.mounts.animals[0],st=d.player().st;
    Object.assign(d.orbit,{pitch:.065,yaw:Math.atan2(q.z-st.z,q.s-st.s)});});
  await photo('quay');
  await board();await photo('reins');
  await p.keyboard.down('w');await p.keyboard.down('Shift');
  await wait(()=>__dbg.player().st.z< -496);
  await p.keyboard.up('Shift');await p.keyboard.up('w');
  await wait(()=>Math.abs(__dbg.mounted().speed)<.01);
  const steps=await status();console.log('Steps:',steps);
  assert(steps.at[2]>15&&steps.hoof>=6);
  await p.evaluate(()=>{__dbg.orbit.yaw+=.41;__dbg.save()});
  await p.reload();await load();
  const back=await status();console.log('Resume:',back);
  assert.equal(back.rider,0);
  assert(Math.abs(back.at[1]-steps.at[1])<.01&&Math.abs(back.look-steps.look-.41)<.001);
  await key('e');assert.equal((await status()).mode,'ground');
  // Reload after dismount, then find the same animal rather than a copy
  // at the original stand. A hand on its muzzle gets a separate response.
  await p.evaluate(()=>__dbg.save());await p.reload();await load();
  assert.equal((await status()).rider,null);
  const returned=await p.evaluate(()=>__dbg.RS.mounts.animals[0]);
  assert(Math.abs(returned.z-steps.at[1])<.01);
  await p.evaluate(()=>{
    const pad=window.pad={mapping:'standard',id:'Standard controller',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  const pressX=async()=>{
    await p.evaluate(()=>{pad.buttons[2]={pressed:true,value:1}});await frames(4);
    await p.evaluate(()=>{pad.buttons[2]={pressed:false,value:0}});await frames(4);
  };
  for(let i=1;i<stalls.length;i++){
    await stage(i,0,i===4||i===2?1.87:-1.87);
    await wait(()=>__dbg.action()?.label==='Ride Woolback');
    await pressX();
    assert.equal((await status()).rider,i);
    if(i===3){
      await p.evaluate(()=>{pad.axes[1]=-.74;});
      await wait(()=>__dbg.mounted().speed>2.4);await frames(12);
      await p.evaluate(()=>{pad.axes[1]=0;});
      await wait(()=>!__dbg.mounted().speed);
    }
    if(i===8){
      await key('f');await key('f');await wait(()=>__dbg.player().st.mode==='ground');
      const top=await p.evaluate(()=>__dbg.player().st.h-__dbg.RS.mounts.animals[8].h);
      console.log('Vertical return above saddle:',top);
      assert(top>1.55&&top<1.75);
    }else await pressX();
    assert.equal((await status()).mode,'ground');
    console.log('Returned from post',i);
  }
  await stage(4,3.08,.14,-.085);await wait(()=>__dbg.action()?.label==='Scratch muzzle');
  await key('e');assert(await p.evaluate(()=>__dbg.RS.mounts.animals[4].attention>0));
  await photo('muzzle');
  await stage(4,1.79,3.74,-.111);await photo('moor');
  await stage(4,.2,2.18);await board();
  // Turn in place and check that the horizon follows the mount. Then
  // ride away and go straight into and out of body flight while holding W.
  const start=await status();
  await p.keyboard.down('d');await wait(()=>__dbg.mounted().yaw>.31);await p.keyboard.up('d');
  await frames(30);const turn=await status();
  assert(turn.yaw>start.yaw+.35&&Math.abs(turn.yaw-turn.look)<.001);
  await key('p');await p.evaluate(()=>{__dbg.orbit.dist=3.84;__dbg.orbit.yaw+=2.35;__dbg.orbit.pitch=-.146;});
  await frames(171);await photo('rider');
  assert.equal(await p.locator('#prompt').textContent(),'');
  await p.evaluate(()=>__dbg.orbit.yaw=__dbg.mounted().yaw);
  await p.keyboard.down('w');await wait(()=>__dbg.mounted().speed>3.2);
  await p.keyboard.down('c');await wait(()=>!__dbg.mounted().speed);
  await p.keyboard.up('c');await wait(()=>__dbg.mounted().speed>2.9);
  await key('f');const fly=await status();
  assert.equal(fly.mode,'flight');assert.equal(fly.rider,null);
  await frames(20);await key('f');await wait(()=>__dbg.player().st.mode==='ground');
  await frames(12);const run=await status();await p.keyboard.up('w');
  console.log('To flight, then on foot:',fly,run);assert(run.speed>.95);
  await p.evaluate(()=>{
    const d=__dbg;d.save();
    const key='ringworld.two-shores.3',b=JSON.parse(localStorage.getItem(key));
    b.stock[0]={s:1500,z:-356,yaw:1.2,h:-1};b.saddle={index:0,yaw:.1,pitch:0};
    localStorage.setItem(key,JSON.stringify(b));
  });
  await p.reload();await load();assert.equal((await status()).rider,null);
  assert(await p.evaluate(()=>__dbg.RS.mounts.animals[0].z< -460));
  assert.deepEqual(issues,[]);
}finally{await browser.close()}
