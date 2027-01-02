// Actual body controller, temporary profile, no scripted camera during motion.
// node tools/moving-body.mjs [build.html ...]    HILL_ONLY=1 skips the quay.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const files=process.argv.slice(2);
if(!files.length)files.push('Ringworld.html');
const seconds=Number(process.env.SECONDS_RUN||16);
// Both directions on the same section of the logging track. FIXED
// holds the initial drawing buffer steady for matched-pixel comparisons.
const routes=process.env.NARROWS==='1'?['upstream','downstream']:process.env.VALE==='1'?['outbound','return']:['quay','hill'];
if(process.env.HILL_ONLY==='1'&&routes[0]==='quay')routes.shift();
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu']});
try{
 for(const file of files){
  const page=await browser.newPage({viewport:{width:1512,height:920},deviceScaleFactor:2});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{
    if(/GPUValidationError|Invalid CommandBuffer|pipeline creation failed/i.test(msg.text()))errors.push(msg.text());
  });
  await page.addInitScript(fixed=>{window.__quayStart=true;window.__noAdapt=fixed;},process.env.FIXED==='1');
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:120000});
  const boot=await page.evaluate(()=>Object.fromEntries(performance.getEntriesByType('mark')
    .filter(e=>e.name.startsWith('ring:')).map(e=>[e.name.slice(5),Math.round(e.startTime)])));
  await page.evaluate(()=>{
    // enter() submits the player's first view synchronously from the click.
    // Register after the game handler so the fence covers that submission.
    const button=document.querySelector('#begin');
    let start;
    button.addEventListener('click',()=>{start=performance.now();},{capture:true,once:true});
    button.addEventListener('click',()=>{
      window.entryDelay=__dbg.RS.renderer.backend.device.queue.onSubmittedWorkDone()
        .then(()=>Math.round(performance.now()-start));
    },{once:true});
  });
  await page.click('#begin');
  const clickToQueue=await page.evaluate(()=>window.entryDelay);
  assert(Number.isFinite(clickToQueue));
  console.log(file.split('/').pop(),'startupMs',JSON.stringify({...boot,clickToQueue}));
  for(const route of routes){
   const third=route!=='quay';
   if(await page.evaluate(()=>__dbg.controls.opts.firstPerson)===third)await page.keyboard.press('p');
   const result=await page.evaluate(async({seconds,third,route})=>{
    const d=__dbg,r=d.RS.renderer,queue=r.backend.device.queue;
    const st=d.player().st;
    if(third){
      const [s,z,yaw]=route==='hill'?[10863,-415,.47]:
        route==='upstream'?[7826,2,.32]:route==='downstream'?[7866,15,.32+Math.PI]:
        route==='outbound'?[7738,-540,1.21]:[7754,-498,1.21+Math.PI];
      d.player().resetMotion();
      Object.assign(st,{s,z,h:d.RS.groundAt(s,z),yaw,mode:'ground'});
      Object.assign(d.orbit,{yaw,pitch:-.09});
      d.setSky(d.skyFor(s,-.58));
    }
    const start=performance.now(),{s,z}=st;
    const stats=values=>{
      const sorted=values.slice().sort((a,b)=>a-b);
      const at=q=>Math.round(10*sorted[Math.floor((sorted.length-1)*q)])/10;
      return {p50:at(.5),p95:at(.95),max:at(1)};
    };
    const still=[],walk=[],gpu=[],widths=new Set();
    let prev=start,moving=false,pending=false;
    const original=d.RS.render;
    await new Promise((done,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Timed out waiting for a rendered frame')),(seconds+20)*1000);
      d.RS.render=function(...args){
        const result=original.apply(this,args);
        const now=performance.now(),sec=(now-start)/1000;
        if(sec>=2)(moving?walk:still).push(now-prev);
        if(moving){
          widths.add(r.domElement.width);
          if(!pending&&walk.length%5===0){
            pending=true;
            queue.onSubmittedWorkDone().then(()=>{gpu.push(performance.now()-now);pending=false;});
          }
        }
        prev=now;
        if(!moving&&sec>=5){
          moving=true;
          dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));
        }
        if(sec>=5+seconds){
          dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
          d.RS.render=original;
          clearTimeout(timeout);
          done();
        }
        return result;
      };
    });
    const fps=a=>Math.round(a.length*10000/a.reduce((s,v)=>s+v,0))/10;
    return {metres:Math.round(Math.hypot(st.s-s,st.z-z)),widths:[...widths],still:fps(still),moving:fps(walk),ms:stats(walk),
      over50:walk.filter(t=>t>50).length,over100:walk.filter(t=>t>100).length,queueMs:stats(gpu)};
   },{seconds,third,route});
   console.log(file.split('/').pop(),route,JSON.stringify(result));
   assert(result.metres>seconds,'No sustained movement');
  }
  await page.close();
  assert.deepEqual(errors,[]);
 }
}finally{await browser.close()}
