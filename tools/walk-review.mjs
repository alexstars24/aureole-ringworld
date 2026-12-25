// Place the traveller at each approach, then use the normal controller.
// At each stop hold the clock, test a small turn in both directions and
// return to the same eye. Save the route and the subpixel reversals for review.
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {VANTAGES} from './vantages.mjs';
const out=process.argv[2]||'captures/walk-review';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try{
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/GPUValidationError|Error while parsing/.test(m.text()))errors.push(m.text().slice(0,300));});
  await page.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');
  await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  await page.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
  // Aim along a real street at each settlement instead of assuming
  // that the atlas centre lies in an open square.
  const lanes=await page.evaluate(()=>__dbg.RS.villages.map(v=>{
    const w=__dbg.RS.residents.people.find(q=>q.v.index===v.index&&q.post!=='span'&&q.homeLife.trips.length);
    if(!w)throw Error('No household trip in '+v.site.name);
    const path=w.homeLife.trips[0].path;
    const [s,z]=path[w.homeLife.porch.path.length-1], [x,y]=path[w.homeLife.porch.path.length];
    return [s,z,Math.atan2(y-z,x-s)*180/Math.PI];
  }));
  const streets=lanes.map(([s,z,yaw],i)=>({name:'lane-'+i,
    code:'const d=__dbg;d.setSky(d.skyFor('+s+',-.51));d.setView('+s+','+z+',1.65,'+yaw+',-6);'}));
  const sites=process.env.ONLY||'palace-stair,court-stairs,quay-stair,stair-landing,wood-road,ice-lip,reed-spit,waterline';
  // Complete the route list even if one site fails, without relaxing the test.
  const unstable=[];
  for(const name of sites.split(',')){
    const v=streets.concat(VANTAGES).find(site=>site.name===name);
    assert(v,name);
    await page.evaluate('(()=>{'+v.code+'})()');
    const trial=await page.evaluate(async shutters=>{
      const d=window.__dbg,p=d.player(),c=d.cam,{s,z,h,yaw,pitch}=c;
      // A staged time change must not inherit closed shutters from
      // the opposite side of the ring. Compare the same opening state.
      for(const w of d.RS.windows){
        w.night=undefined;
      }
      d.RS.advance?.(0,__dbgWorld.getPhi(),10,s,z);
      if(shutters){
        await d.renderShot(1,10);
        for(const w of d.RS.windows)w.slide=+(shutters==='open');
      }
      d.setFree(false);d.controls.opts.firstPerson=true;
      Object.assign(d.orbit,{yaw,pitch,dist:4.8});
      p.resetMotion();
      Object.assign(p.st,{s,z,h:d.solidGround(s,z,h+.4),yaw,mode:'ground'});
      const points=[];
      for(let i=0;i<96;i++){
        d.controls.keyboard('KeyW',i<55);
        d.orbit.yaw=yaw+.38*Math.sin(Math.PI*2*Math.min(i,72)/72);
        d.stepPlayer(1/60);
        if(i%8===7){
          points.push([c.s,c.z,c.h,c.yaw,c.pitch]);
          await d.renderShot(1,10+i/60);
        }
      }
      return {points,walk:Math.hypot(p.st.s-s,p.st.z-z)};
    },process.env.SHUTTERS);
    assert(Number.isFinite(trial.walk)&&trial.walk>.1,name+' did not move');
    const shots=[];
    const capture=async (pose,dx,tag)=>{
      await page.evaluate(async ([pose,dx])=>{
        const [s,z,h,yaw,pitch]=pose,d=window.__dbg;
        d.setView(s,z,0,yaw*180/Math.PI+dx,pitch*180/Math.PI);
        d.setHeight(h);await d.renderShot(2,12);
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      },[pose,dx]);
      const b=await page.screenshot(tag?{path:out+'/'+name+'-'+tag+'.png'}:{});
      return sharp(b).greyscale().raw().toBuffer();
    };
    await capture(trial.points[2],0,'turn');
    const pose=trial.points.at(-1);
    for(const dx of [-.009,0,.009])shots.push(await capture(pose,dx,dx===0?'stop':''));
    const again=await capture(pose,0,'return');
    const [a,b,c]=shots,diff=Buffer.alloc(b.length);
    let jump=0,back=0;
    for(let i=0;i<b.length;i++){
      // A monotone edge is not a flash. Flag excursions outside both neighbours.
      const excursion=Math.max(0,b[i]-Math.max(a[i],c[i]),Math.min(a[i],c[i])-b[i]);
      if(excursion>=12)jump++;
      if(Math.abs(b[i]-again[i])>=8){
        if(back++<6)console.log(name,'return pixel',i%960,Math.floor(i/960),b[i],again[i]);
      }
      diff[i]=Math.min(255,excursion*6);
    }
    await sharp(diff,{raw:{width:960,height:600,channels:1}}).png().toFile(out+'/'+name+'-rev.png');
    console.log(name,'walk',trial.walk.toFixed(2),'m, reversals',jump,'return',back);
    if(back)unstable.push({name,pixels:back});
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(unstable,[],'Changed at the same eye and clock: '+JSON.stringify(unstable));
}finally{await browser.close();}
