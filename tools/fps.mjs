// Real game-loop frame rate per view: the normal requestAnimationFrame loop at the owner's
// display density (2x) and the game's own render scale, counted over a few seconds.
// MOVE=1 node tools/fps.mjs [seconds=4] [build]  (omit MOVE for stationary)
// WORK=1 samples a main-pass frame separately, before timed motion.
// ADAPT=1 measures live play, otherwise use fixed pixels. Repeat with
// ONLY=<list from the last line> after the initial survey. Use REVERSE=1 for the reverse route order.
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { VANTAGES } from './vantages.mjs';
const SEC = +(process.argv[2] || 4);
const floor=Number(process.env.MIN_FPS||30);
const ONLY=process.env.ONLY?.split(',').filter(Boolean);
const views=ONLY?VANTAGES.filter(v=>ONLY.includes(v.name)):VANTAGES.slice();
if(!views.length||ONLY?.some(name=>!views.some(v=>v.name===name)))throw Error('Unknown or empty vantage list');
if(process.env.REVERSE==='1')views.reverse();
if(!(floor>0&&SEC>0))throw Error('Expected positive MIN_FPS and seconds');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 832 }, deviceScaleFactor: 2 });
p.on('pageerror', e => {process.exitCode=1;console.log('PAGEERROR ' + e.message);});
p.on('console',m=>{
  if(/GPUValidationError|Invalid CommandBuffer/.test(m.text())){process.exitCode=1;console.log(m.text().slice(0,250));}
});
await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 120000 });
await p.evaluate(`document.body.classList.add('playing')`);
const ADAPT = process.env.ADAPT === '1';
const below=[];
if (!ADAPT) await p.evaluate('__dbg.fixScale(0.75)');   // fixed scale unless ADAPT=1, so runs are comparable
const out = [];
// Sample animation-loop intervals. For the motion pass move the
// same eye on a short out-and-back arc while sweeping the lens.
const travel=process.env.MOVE==='1';
const reach=Number(process.env.TRAVEL_METRES||4);
for (const v of views) {
  await p.evaluate(`(() => { ${v.code}; })()`);
  // Let first-use pipelines and shadow maps settle on both builds.
  await p.waitForTimeout(Number(process.env.WARMUP_MS||3500));
  if(process.env.WORK==='1'){
    const work=await p.evaluate(async()=>{
      // The renderer counters include light maps and full-screen passes.
      // Count only the multisampled scene. Restore the backend before timing.
      const backend=window.__dbg.RS.renderer.backend,draw=backend.draw;
      let triangles=0,calls=0;
      await new Promise(requestAnimationFrame);
      try{
        backend.draw=function(object,info){
          const before=info.render.triangles;
          const result=draw.call(this,object,info);
          if(object.context.sampleCount===4){
            triangles+=info.render.triangles-before;
            calls++;
          }
          return result;
        };
        const frame=window.__dbg.frames();
        while(frame===window.__dbg.frames())await new Promise(requestAnimationFrame);
      }finally{backend.draw=draw;}
      if(!calls||!triangles)throw Error('Missing 4x scene pass');
      return {triangles,calls};
    });
    console.log(v.name,'main pass',work.triangles,'triangles',work.calls,'calls');
    await p.evaluate(()=>new Promise(requestAnimationFrame));
  }
  const result=await p.evaluate(async ({duration,travel,reach})=>{
    const d=window.__dbg, cam=d.cam, start={...cam}, times=[];
    const first=performance.now(),f=d.frames(),js=d.jsMs();
    let prev=first;
    const render=d.RS.render;
    d.RS.render=function(...args){
      const result=render.apply(this,args),now=performance.now();
      times.push(now-prev);prev=now;
      return result;
    };
    await new Promise(resolve=>{
      const sample=()=>{
        const now=performance.now(),t=(now-first)/duration;
        if(travel){
          const u=2*Math.PI*Math.min(1,t),step=reach*.5*(1-Math.cos(u));
          cam.yaw=start.yaw+.23*Math.sin(u);
          cam.s=start.s+step*Math.cos(start.yaw);
          cam.z=start.z+step*Math.sin(start.yaw);
        }
        if(t>=1)resolve();else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    d.RS.render=render;
    const count=d.frames()-f;
    times.shift();
    times.sort((a,b)=>a-b);
    const canvas=d.RS.renderer.domElement;
    return {pixels:canvas.width+'x'+canvas.height,scale:d.scale(),fps:count*1000/(prev-first),js:(d.jsMs()-js)/count,
      p95:times[Math.floor(times.length*.95)],long:times.filter(t=>t>50).length};
  },{duration:SEC*1000,travel,reach});
  const {scale,fps,js,p95,long}=result;
  if(!(fps>=floor))below.push(v.name);
  out.push(fps); console.log(v.name.padEnd(24),fps.toFixed(1),'fps  js',js.toFixed(1),'ms/frame  p95',(p95??Infinity).toFixed(1),'ms  >50ms',long,travel?'moving':'still','scale',scale.toFixed(3),result.pixels);
}
const canvas = await p.evaluate(`[document.getElementById('gl').width, document.getElementById('gl').height]`);
out.sort((a,b)=>a-b);
const median=(out[(out.length-1)>>1]+out[out.length>>1])/2;
console.log('canvas',canvas.join('x'),ADAPT?'adaptive':'fixed 75%','median',median.toFixed(1),'fps, minimum',out[0].toFixed(1),'fps');
console.log('below',floor,below.length,'of',out.length,'ONLY='+below.join(','));
await b.close();
