// Real clock and game loop, on the delivered file. Alternating active bridge
// and forest views. Includes transitions and hitches; no GPU readbacks in-loop.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
const seconds=Number(process.argv[2]||1200);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
try{
 const p=await b.newPage({viewport:{width:1280,height:832},deviceScaleFactor:2});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text());if(e.text().startsWith('measurement:'))console.log(e.text());});
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:85000});
 await p.click('#begin');await p.keyboard.press('Enter');
 const stats=await p.evaluate(async seconds=>{
  const d=__dbg,st=d.player().st,interval=60,series=[[],[]],summaries=[];
  function stats(samples){const m=samples.slice().sort((a,b)=>a-b),dt=m.reduce((s,x)=>s+x,0);return {frames:m.length,fps:+(1000*m.length/dt).toFixed(2),p95:+m[Math.floor(.95*m.length)].toFixed(2),p99:+m[Math.floor(.99*m.length)].toFixed(2),within33:+(100*m.filter(x=>x<=33.34).length/m.length).toFixed(2)};}
  let prior=-1,phase=-1,start=-1,slice=[];
  await new Promise(done=>{
   function loop(now){
    if(start<0)start=now;
    const time=(now-start)/1000,n=Math.floor(time/interval),i=n%2;
    if(prior>=0){const d=now-prior;slice.push(d);series[phase%2].push(d);}prior=now;
    if(phase!==n||time>=seconds){
     if(slice.length){const row={phase,site:phase%2?'forest':'bridge',...stats(slice),trees:d.RS.trees(),scale:d.scale()};summaries.push(row);console.log('measurement:'+JSON.stringify(row));slice=[];}
     if(time>=seconds){done();return;}
     const s=i?7780:12799,z=i?-342:-90,h=i?d.ground(s,z):272.15,yaw=i?.5:-1.57;
     Object.assign(st,{s,z,h,yaw,vs:0,vz:0,vh:0,mode:'ground'});d.setSky(d.skyFor(s,-.55));phase=n;
    }
    if(!i){d.orbit.yaw=st.z< -170?1.57:st.z> -76?-1.57:d.orbit.yaw;d.controls.held.add('KeyW');}
    else{d.controls.held.clear();d.orbit.yaw=.5+Math.sin(time*.16)*1.85;}
    d.orbit.pitch=-.06+.115*Math.sin(time*.28);requestAnimationFrame(loop);
   }requestAnimationFrame(loop);
  });
  return {bridge:stats(series[0]),forest:series[1].length?stats(series[1]):null,overall:stats(series.flat()),runs:summaries.length};
 },seconds);
 console.log('Result',stats,'errors',errors.slice(0,3));if(errors.length)process.exitCode=1;
}finally{await b.close();}
