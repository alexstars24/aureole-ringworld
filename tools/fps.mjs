// Real game-loop frame rate per view: the normal requestAnimationFrame loop at the owner's
// display density (2x) and the game's own render scale, counted over a few seconds.
// usage: MOVE=1 node tools/fps.mjs [seconds=4] [build]  (omit MOVE for stationary)
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { VANTAGES } from './vantages.mjs';
const SEC = +(process.argv[2] || 4);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 832 }, deviceScaleFactor: 2 });
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
await p.waitForFunction('window.__dbg && window.__dbg.ready', null, { timeout: 60000 });
await p.evaluate(`document.body.classList.add('playing')`);
const ADAPT = process.env.ADAPT === '1';
if (!ADAPT) await p.evaluate('__dbg.fixScale(0.75)');   // fixed scale unless ADAPT=1, so runs are comparable
const out = [];
// Sample animation-loop intervals. For the motion pass move the
// same eye on a short out-and-back arc while sweeping the lens.
const travel=process.env.MOVE==='1';
const reach=Number(process.env.TRAVEL_METRES||4);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const v of VANTAGES) {
  if (ONLY && !ONLY.includes(v.name)) continue;
  await p.evaluate(`(() => { ${v.code}; })()`);
  // Let first-use pipelines and shadow maps settle on both builds.
  await p.waitForTimeout(Number(process.env.WARMUP_MS||3500));
  const result=await p.evaluate(async ({duration,travel,reach})=>{
    const d=window.__dbg, cam=d.cam, start={...cam}, times=[];
    const first=performance.now(),f=d.frames(),js=d.jsMs();
    let prev=first;
    await new Promise(resolve=>{
      const sample=()=>{
        const now=performance.now(),t=(now-first)/duration;
        times.push(now-prev);prev=now;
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
    const count=d.frames()-f;
    times.shift();
    times.sort((a,b)=>a-b);
    return {fps:count*1000/(prev-first),js:(d.jsMs()-js)/count,
      p95:times[Math.floor(times.length*.95)],long:times.filter(t=>t>50).length};
  },{duration:SEC*1000,travel,reach});
  const {fps,js,p95,long}=result;
  out.push(fps); console.log(v.name.padEnd(24),fps.toFixed(1),'fps  js',js.toFixed(1),'ms/frame  p95',p95.toFixed(1),'ms  >50ms',long,travel?'moving':'still');
}
const canvas = await p.evaluate(`[document.getElementById('gl').width, document.getElementById('gl').height]`);
console.log('canvas', canvas.join('x'), ADAPT ? 'adaptive' : 'fixed 75%', ' median', out.sort((a, b) => a - b)[out.length >> 1].toFixed(1), 'fps');
await b.close();
