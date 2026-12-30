// Stage the approaches only. Use normal inputs for the actual interactions
// and a new browser profile so the release file cannot modify an owner save.
import survey from '../src/assets/atlas.json' with {type:'json'};
import {archive,wingRise,wingStair} from '../src/ring/court-life.ts';
import {registers,dispatchAt} from '../src/ring/dispatch.ts';
import {court, courtSite} from '../src/ring/sky-islands.ts';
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
  await frames(6);
  const stairs=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),st=pl.st,fail=[];
    let flights=0,count=0;
    for(const q of d.RS.masonry.rooms){
      if(!q.room.stairs)continue;
      const {levels,rise,edge,run}=q.room.stairs;
      const f=Math.sin(q.heading),x=edge+.94,end=run/2+.86;
      count++;flights+=levels-1;
      pl.resetMotion();
      Object.assign(st,{s:q.s,z:q.z+f*(q.d*.5-.76),h:q.floor,yaw:q.heading+Math.PI});
      const points=[[0,end,0],[x,end,0]];
      for(let j=1;j<levels;j++){
        points.push([x,-end,j],[0,-end,j]);
        if(j<levels-1)points.push([0,end,j],[x,end,j]);
      }
      points.push(...points.slice(0,-1).reverse());
      for(const [l,r,j] of points){
        const s=q.s+l*f,z=q.z+r*f;
        for(let i=0;i<210;i++){
          if(Math.hypot(s-st.s,z-st.z)<.14)break;
          pl.update(1/60,{moveX:0,moveY:1,camYaw:Math.atan2(z-st.z,s-st.s),sprint:false,walk:false,jump:false,jumpPressed:false,down:false});
        }
        if(Math.abs(st.h-q.floor-j*rise)>.04||Math.hypot(s-st.s,z-st.z)>.16){
          fail.push({s:q.s,z:q.z,x,goal:[l,r,j],at:[(st.s-q.s)*f,(st.z-q.z)*f,st.h-q.floor]});break;
        }
      }
    }
    return {count,flights,failed:fail.length,first:fail.slice(0,4)};
  });
  console.log('Walk from door to top and back:',JSON.stringify(stairs));
  // A completed climb can still lurch on every tread. Sample the eye in
  // both directions, excluding the turns and the initial acceleration.
  const motion=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),q=d.RS.masonry.rooms.find(q=>q.room.stairs?.levels>=3);
    const {run,rise,edge}=q.room.stairs,f=Math.sin(q.heading),out=[];
    const first=d.controls.opts.firstPerson;
    for(const perspective of [true,false])for(const sign of [1,-1]){
      const start=q.z+f*sign*(run/2+.67),yaw=-q.heading*sign;
      pl.resetMotion();Object.assign(pl.st,{s:q.s+f*(edge+.93),z:start,h:q.floor+(sign>0?0:rise),yaw});
      d.controls.opts.firstPerson=perspective;
      Object.assign(d.orbit,{yaw,pitch:-.15,dist:4.8});
      for(let i=0;i<20;i++)d.stepPlayer(1/30);
      d.controls.keyboard('KeyW',true);
      let n=0,err=0,prev=0,jitter=0;
      for(let j=0;j<90;j++){
        const old=d.cam.h,z=pl.st.z,arm=d.arm();
        d.stepPlayer(1/60);
        const along=-sign*f*(pl.st.z-q.z),delta=d.cam.h-old;
        if(along>-.5&&along<run*.5-.55){
          err=Math.max(err,Math.abs(pl.st.h-q.floor-rise*(.5+along*sign/run)-rise/(2*Math.ceil(rise/.211))));
          if(n)jitter=Math.max(jitter,Math.abs(delta-prev));
          prev=delta;n++;
          if(Math.abs(pl.st.z-z)<.03||Math.abs(arm-d.arm())>.3)throw Error('Stair travel interrupted');
        }
      }
      d.controls.keyboard('KeyW',false);
      out.push({perspective,sign,n,err,jitter});
    }
    d.controls.opts.firstPerson=first;
    return out;
  });
  console.log('Stair profile and maximum successive eye-step difference (m):',motion);
  for(const r of motion)assert(r.n>24&&r.err<.001&&r.jitter<.002);
  // Launch from the current surveyed summit. Spend the excess height
  // by diving, level out for the crossing and brake over the meadow.
  const site=courtSite();
  const arrival=await p.evaluate(({target:{s,z,h},summit})=>{
    const d=__dbg,pl=d.player(),q=pl.st;
    pl.resetMotion();
    const {s:x,z:y,h:cap}=summit;
    Object.assign(q,{s:x,z:y,h:d.solidGround(x,y,cap+5),yaw:1.43,mode:'ground',stamina:100});
    let glided=false,peak=0,diving=true;
    for(let i=0;i<8000;i++){
      const ds=s-66-q.s,dz=z-q.z,dist=Math.hypot(ds,dz);
      const approach=dist<43;
      if(q.h<h+26+dist*.038)diving=false;
      pl.update(1/60,{moveX:0,moveY:approach?-1:1,camYaw:Math.atan2(dz,ds),
        jump:i>=12&&i<20,jumpPressed:i===12||i===25,
        pitch:diving?-1.04:0});
      if(q.mode==='glide'){glided=true;peak=Math.max(peak,q.h);}
      if(glided&&q.mode==='ground'){
        const floor=d.RS.masonry.support(q.s,q.z,q.h+.1);
        return {peak,ds:q.s-s,dz:q.z-z,height:q.h-h,clearance:q.h-floor};
      }
    }
  },{target:court.island.anchorPose,summit:survey.summit});
  console.log('White Nail to Oculus by wing:',arrival);
  assert(arrival&&Math.abs(arrival.peak-survey.summit.h)<4&&Math.abs(arrival.ds+66)<20&&Math.abs(arrival.dz)<50&&arrival.height>4&&arrival.height<17&&Math.abs(arrival.clearance)<.04);
  const paths=await p.evaluate(({site,stairZ})=>{
    const d=__dbg,p=d.player(),st=p.st,ends=[];
    for(const side of [-1,1]){
      // Start on grass, before reaching either cut stair. No flight or
      // re-positioning during the entire approach, hearing and return.
      const z0=site.z+side*stairZ,s0=site.s-34;
      p.resetMotion();
      Object.assign(st,{s:s0,z:z0,h:d.solidGround(s0,z0,site.h),mode:'ground',yaw:0});
      const way=[[site.s+85,z0],[site.s+85,site.z],[site.s+130,site.z]];
      for(const [s,z] of [...way,...way.slice(0,-1).reverse(),[s0,z0]]){
        for(let i=0;i<2300&&Math.hypot(st.s-s,st.z-z)>.12;i++){
          p.update(1/60,{moveX:0,moveY:1,camYaw:Math.atan2(z-st.z,s-st.s)});
          if(st.mode!=='ground')throw Error('Lost palace stair at '+[st.s,st.z,st.h]);
        }
        if(Math.hypot(st.s-s,st.z-z)>.15)throw Error('Blocked palace approach at '+[st.s,st.z,st.h]);
        if(s===site.s+130)ends.push(st.h);
      }
    }
    return ends;
  },{site,stairZ:court.stairZ});
  console.log('Oculus meadow to dais and back, both stairs:',paths);
  assert(paths.length===2&&paths.every(h=>Math.abs(h-site.h-.72)<.001));
  const promenades=await p.evaluate(({site,walkZ})=>{
    const d=__dbg,pl=d.player(),st=pl.st,heights=[];
    for(const k of [-1,1]){
      const z=site.z+k*walkZ;
      pl.resetMotion();
      Object.assign(st,{s:site.s+39,z,h:d.solidGround(site.s+39,z,site.h),mode:'ground',yaw:0});
      for(const target of [148,39]){
        for(let i=0;i<2100&&Math.abs(st.s-site.s-target)>.12;i++){
          pl.update(1/60,{moveX:0,moveY:1,camYaw:target===39?Math.PI:0});
          if(st.mode!=='ground')throw Error('Lost outer walk '+[st.s,st.h,st.z]);
        }
        if(Math.abs(st.s-site.s-target)>.16)throw Error('Blocked outer walk '+[st.s,st.h,st.z]);
        heights.push(st.h);
      }
    }
    return heights;
  },{site,walkZ:court.walkZ});
  console.log('Both outer walks, out and back:',promenades);
  assert(promenades.every((h,i)=>Math.abs(h-site.h+(i%2?court.rise:0))<.2));
  const loop=await p.evaluate(({site,court})=>{
    const d=__dbg,pl=d.player(),st=pl.st,heights=[];
    for(const k of [-1,1]){
      pl.resetMotion();
      Object.assign(st,{s:site.s+34,z:site.z+k*court.wingZ,h:d.solidGround(site.s+34,site.z+k*court.wingZ,site.h),mode:'ground',yaw:0});
      for(const [x,z,rise] of [[court.rearX,k*court.wingZ,court.galleryRise],
        [court.rearX,k*(court.launchEnd-1.5),court.galleryRise],
        [court.rearX,-k*court.walkZ,court.galleryRise],[144,-k*court.walkZ,0]]){
        for(let i=0;i<4800;i++){
          const a=site.s+x-st.s,b=site.z+z-st.z;
          if(Math.hypot(a,b)<.12)break;
          pl.update(1/60,{moveX:0,moveY:1,camYaw:Math.atan2(b,a)});
          if(st.mode!=='ground')throw Error('Lost east gallery '+[st.s,st.h,st.z]);
        }
        if(Math.hypot(site.s+x-st.s,site.z+z-st.z)>.16||Math.abs(st.h-site.h-rise)>.18)
          throw Error('Blocked east gallery '+[st.s-site.s,st.z-site.z,st.h-site.h]);
        heights.push(st.h);
      }
    }
    return heights;
  },{site,court});
  console.log('Both lodges, east gallery and return stairs:',loop);
  // Leave from both open ends under normal gravity. No teleport
  // during the run and no invisible end rail or collision below the lip.
  for(const sign of [-1,1]){
    const flight=await p.evaluate(({site,court,sign})=>{
      const pl=__dbg.player(),q=pl.st;
      pl.resetMotion();
      const yaw=sign*Math.PI/2;
      Object.assign(q,{s:site.s+court.rearX,z:site.z+sign*(court.launchEnd-9),
        h:site.h+court.galleryRise,yaw,stamina:100});
      for(let i=0;i<220;i++)pl.update(1/60,{camYaw:yaw,moveY:1,moveX:0,sprint:true,
        jumpPressed:i===69||i===84,jump:i>=69&&i<76,down:false,walk:false});
      return {mode:q.mode,beyond:sign*(q.z-site.z)-court.launchEnd,height:q.h};
    },{site,court,sign});
    console.log('Gallery takeoff',sign,flight);
    assert(flight.mode==='glide'&&flight.beyond>12&&flight.height<site.h+court.galleryRise);
  }
  // A look must not draw numbers, alter the map or require a button to dismiss.
  await p.evaluate(({site,court})=>{
    const d=__dbg,pl=d.player();pl.resetMotion();
    Object.assign(pl.st,{s:site.s+court.rearX,z:site.z+court.launchEnd-.35,h:site.h+court.galleryRise,
      yaw:Math.PI/2,mode:'ground'});
    Object.assign(d.orbit,{yaw:Math.PI/2,pitch:-1.06});
  },{site,court});
  await p.keyboard.down('q');
  await frames(25);
  assert(await p.evaluate(()=>__dbg.RS.camera.fov<25&&!document.querySelector('#prompt').textContent));
  await photo('launch-glass');
  await p.keyboard.up('q');await frames(14);
  assert(await p.evaluate(()=>!__dbg.book.pin&&!__dbg.book.sightings.length));
  await p.keyboard.down('q');await frames(19);await p.keyboard.press('e');
  await p.keyboard.up('q');await frames(4);
  assert(await p.evaluate(()=>!__dbg.book.pin&&!__dbg.book.sightings.length));
  // Glass a site to the side and below while flying. The pilot, not
  // the optics, should decide whether to bank or dive.
  await p.keyboard.down('q');
  const looking=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),q=pl.st;
    d.book.pin=null;pl.resetMotion();
    Object.assign(q,{s:10820,z:-300,h:615,yaw:0,vs:20.5,vh:-1.24,mode:'glide'});
    Object.assign(d.orbit,{yaw:1.2,pitch:-1});
    for(let i=0;i<60;i++)d.stepPlayer(1/60);
    return {yaw:q.yaw,h:q.h};
  });
  await p.keyboard.up('q');await frames(4);
  console.log('Glass during glide:',looking);
  assert(Math.abs(looking.yaw)<.01&&looking.h>613&&looking.h<615);
  await p.evaluate(()=>{__dbg.book.pin=null;});
  // Hold a bank beyond a quarter turn, then release it without the
  // view pulling the pilot back to the old heading.
  const turns=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),q=pl.st,turns=[];
    for(const sign of [1,-1]){
      pl.resetMotion();d.controls.clear();
      Object.assign(q,{s:10000,z:-300,h:700,yaw:0,vs:17,vh:-1.24,mode:'glide'});
      Object.assign(d.orbit,{yaw:0,pitch:0});
      const key=sign===1?'KeyD':'KeyA';
      d.controls.keyboard(key,true);
      for(let i=0;i<100;i++)d.stepPlayer(1/60);
      d.controls.keyboard(key,false);
      const turn=q.yaw;
      for(let i=0;i<60;i++)d.stepPlayer(1/60);
      turns.push({turn,drift:q.yaw-turn});
    }
    return turns;
  });
  console.log('Held turn, then release:',turns);
  assert(turns[0].turn>1.57&&turns[1].turn< -1.57&&turns.every(v=>Math.abs(v.drift)<.01));
  const terraces=await p.evaluate(({site,wingStair})=>{
    const d=__dbg,pl=d.player(),st=pl.st,heights=[];
    for(const k of [-1,1]){
      pl.resetMotion();
      Object.assign(st,{s:site.s+85,z:site.z,h:site.h,mode:'ground'});
      const lane=k<0?37.32:39.12;
      const path=[[85,0],[85,lane],[149.5,lane],[149.5,wingStair.z],[112,wingStair.z],[112,40],[140,40]];
      for(const [x,u] of [...path.slice(1),...path.slice(0,-1).reverse()]){
        const s=site.s+x,z=site.z+k*u;
        for(let n=0;n<1250&&Math.hypot(s-st.s,z-st.z)>.125;n++){
          pl.update(1/60,{moveX:0,moveY:1,camYaw:Math.atan2(z-st.z,s-st.s)});
          if(st.mode!=='ground')throw Error('Lost footing at '+[st.s,st.z,st.h]);
        }
        if(Math.hypot(s-st.s,z-st.z)>.15)throw Error('Wing blocked at '+[st.s,st.z,st.h]+' to '+[s,z]);
        if(x===140||u===0)heights.push(st.h-site.h);
      }
    }
    return heights;
  },{site,wingStair});
  console.log('Roof walks from the gate and back:',terraces);
  assert.deepEqual(terraces,[wingRise,0,wingRise,0]);
  for(const record of archive){
    await p.evaluate(({s,z,h})=>{
      const d=__dbg,pl=d.player();pl.resetMotion();
      Object.assign(pl.st,{s,z:z+1.48,h,mode:'ground',yaw:-Math.PI/2});
      Object.assign(d.orbit,{yaw:-Math.PI/2,pitch:-.32});
    },record);
    await wait('Read record');await p.keyboard.press('e');
    await p.waitForFunction(text=>document.getElementById('toast').textContent===text,record.name+'  ·  '+record.entry,{timeout:3000});
  }
  console.log('Read all',archive.length,'village records');
  for(const k of [-1,1]){
    const z=await p.evaluate(({site,k})=>{
      const d=__dbg,pl=d.player();pl.resetMotion();
      const z=site.z+35+k*1.53,yaw=k*Math.PI/2;
      Object.assign(pl.st,{s:site.s+109.62,z,h:site.h,yaw,mode:'ground'});
      Object.assign(d.orbit,{yaw,pitch:-.91});return z;
    },{site,k});
    await wait('Sit down');await p.keyboard.press('e');await wait('Stand up');
    assert(Math.abs(await p.evaluate(()=>__dbg.orbit.yaw)+k*Math.PI/2)<.01);
    await p.keyboard.press('e');await frames(4);
    assert(Math.abs(await p.evaluate(()=>__dbg.player().st.z)-z)<.02);
  }
  console.log('Two-sided seating and return passed');
  for(const desk of registers){
    const time=await p.evaluate(({s,z,h,yaw})=>{
      const d=__dbg,pl=d.player();
      pl.resetMotion();
      Object.assign(pl.st,{s:s+Math.cos(yaw)*1.32,z:z+Math.sin(yaw)*1.32,h,yaw:yaw+Math.PI});
      Object.assign(d.orbit,{yaw:yaw+Math.PI,pitch:-.36});
      return d.book.duration;
    },desk);
    const label=desk.reply?'Read ruling':'Read petition';
    await wait(label);await p.keyboard.press('e');
    const expected=dispatchAt(desk,time);
    await p.waitForFunction(text=>document.getElementById('toast').textContent===text,expected,{timeout:3000});
    console.log(desk.upper?'Court':'Bridge',label,expected);
    await p.evaluate(()=>{__dbg.orbit.yaw+=Math.PI;});
    assert.notEqual(await p.evaluate(()=>__dbg.action()?.label),label);
  }
  for(const top of [false,true]){
    await p.evaluate(top=>{
      const d=__dbg,pl=d.player(),q=d.RS.masonry.rooms.find(q=>q.room.stairs);
      const a=q.room.stairs,f=Math.sin(q.heading);
      pl.resetMotion();
      Object.assign(pl.st,{s:q.s+f*(top?0:a.edge+.8),z:q.z+f*(top?0:a.run*.5+1.13),h:q.floor+(top?a.rise*(a.levels-1):0)});
      Object.assign(d.orbit,{yaw:q.heading+Math.PI,pitch:top?-.06:.24});d.sky(-.66);
    },top);
    await frames(39);await photo(top?'landing':'oak-stair');
  }
  const stats=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),q=d.RS.masonry.rooms.find(q=>q.room.stairs);
    const f=Math.sin(q.heading),a=q.room.stairs;
    pl.resetMotion();
    Object.assign(pl.st,{s:q.s,z:q.z-f*(q.d*.5-1.85),h:q.floor+(a.levels-1)*a.rise});
    return {windows:d.RS.windows.length,caps:d.RS.bellcaps.length};
  });
  console.log(stats);assert.equal(stats.windows,stairs.flights);assert(stats.caps>0);
  await wait('Close shutters');await p.keyboard.press('e');await wait('Open shutters');await frames(56);
  await photo('closed');
  const through=()=>p.evaluate(()=>{
    // Trace the field glass through the live shutters. A zero-radius
    // eye can pass between boards where an orbiting camera cannot.
    const d=__dbg,st=d.player().st,{yaw,pitch}=d.orbit;
    for(let r=0;r<=5;r+=.025){
      const s=st.s+r*Math.cos(yaw),z=st.z+r*Math.sin(yaw);
      if(d.RS.masonry.eyeGap(s,z,st.h+1.6+r*Math.tan(pitch),0)<=0)return r;
    }
    return Infinity;
  });
  await p.evaluate(()=>{__dbg.player().st.s+=.42;__dbg.orbit.pitch=-.17;});
  await frames(3);const closed=await through();
  await wait('Open shutters');await p.keyboard.press('e');await wait('Close shutters');
  await frames(63);
  const open=await through();
  console.log('Glassing through shutters:',{closed,open});
  assert(closed<2.1&&open>closed+1);
  const benches=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),seats=d.RS.masonry.benches;
    const blocked=[];
    for(const b of seats){
      pl.resetMotion();
      const z=b.z+b.face*1.27,yaw=-b.face*Math.PI/2;
      Object.assign(pl.st,{s:b.s,z,h:d.solidGround(b.s,z,b.h),yaw});
      Object.assign(d.orbit,{yaw,pitch:-.68});
      if(d.action()?.label!=='Sit down')blocked.push([b.s,b.z,b.h,pl.st.h]);
    }
    d.sky(-.48);
    return {count:seats.length,blocked};
  });
  console.log('Bench approaches:',benches);
  await wait('Sit down');await p.keyboard.press('e');await wait('Stand up');
  const rest=await p.evaluate(()=>__dbg.book.duration);
  await frames(32);await photo('rest');
  assert(await p.evaluate(t=>__dbg.sitting()&&__dbg.book.duration>t,rest));
  await p.keyboard.down('w');await frames(12);await p.keyboard.up('w');
  assert(await p.evaluate(()=>!__dbg.sitting()&&__dbg.player().st.mode==='ground'));
  assert.deepEqual(benches.blocked,[]);
  // Start on the pier, rather than placing the swimmer inside the hull.
  await p.evaluate(()=>{
    const d=__dbg,pl=d.player();
    pl.resetMotion();Object.assign(pl.st,{s:1513.35,z:-375.87,h:.621,yaw:Math.PI/2});
    Object.assign(d.orbit,{yaw:Math.PI/2,pitch:-.42});d.sky(-.68);
  });
  await frames(20);await photo('berth');
  await wait('Take oars');await p.keyboard.press('e');await wait('Leave skiff');
  await frames(8);await p.keyboard.press('e');
  await p.waitForFunction(()=>!__dbg.aboard()&&__dbg.player().st.mode==='ground');
  await p.evaluate(()=>__dbg.orbit.yaw=Math.PI/2);
  await wait('Take oars');await p.keyboard.press('e');await wait('Leave skiff');
  await p.keyboard.down('w');
  const palmGap=await p.evaluate(async()=>{
    const d=__dbg,v=d.RS.boats.dinghies[0];
    let gap=0;
    for(let j=0;j<72;j++){
      await new Promise(requestAnimationFrame);
      for(const [i,{hand,k}] of d.hero().limbs.entries()){
        const palm=hand.localToWorld(hand.position.clone().set(0,-.057,0));
        const grip=v.oars[i].localToWorld(hand.position.clone().set(-k*.54,0,0));
        gap=Math.max(gap,palm.distanceTo(grip));
      }
    }
    return gap;
  });
  console.log('Oar grip slip:',palmGap);
  assert(palmGap<.001);
  await photo('rowing');await p.keyboard.up('w');
  await p.evaluate(()=>__dbg.orbit.pitch=-.724);
  await photo('rowing-down');await p.evaluate(()=>__dbg.orbit.pitch=-.27);
  const launch=()=>p.evaluate(()=>({...__dbg.RS.boats.dinghies[0].route}));
  const cast=await launch();
  console.log('Casting off:',cast);assert(cast.s>1515.3);
  await p.keyboard.down('d');await frames(17);await p.keyboard.up('d');
  assert((await launch()).yaw>.08);
  await p.keyboard.press('p');await p.evaluate(()=>__dbg.orbit.yaw+=1.29);
  await frames(23);await photo('from-bank');await p.keyboard.press('p');
  const beforeReload=await launch();
  await p.reload();await begin();await wait('Leave skiff');
  const moored=await launch();
  assert(Math.abs(moored.s-beforeReload.s)<1&&Math.abs(moored.yaw-beforeReload.yaw)<.02);
  await p.keyboard.press('e');await p.waitForFunction(()=>!__dbg.aboard());
  const all=await p.evaluate(()=>{
    const d=__dbg,pl=d.player();
    return d.RS.boats.fleet.map(v=>{
      pl.resetMotion();
      Object.assign(pl.st,{s:v.s-Math.sin(v.yaw)*1.47,z:v.z+Math.cos(v.yaw)*1.47,h:v.h-1.25,submerged:0,mode:'swim'});
      Object.assign(d.orbit,{yaw:v.yaw-Math.PI/2,pitch:0});
      return d.action()?.route===v.route;
    });
  });
  assert.equal(all.filter(Boolean).length,10);
  await p.evaluate(()=>__dbg.sky(-.72));
  await wait('Board skiff');await p.keyboard.press('e');await wait('Leave skiff');
  const ride=async()=>p.evaluate(()=>{
    const d=__dbg,st=d.player().st,v=d.RS.boats.fleet.at(-1);
    return {s:st.s,z:st.z,aboard:d.aboard(),error:Math.hypot(st.s-v.s-1.35*Math.cos(v.yaw),st.z-v.z-1.35*Math.sin(v.yaw))};
  });
  const start=await ride();await frames(27);await photo('passage');
  await p.keyboard.press('p');await p.evaluate(()=>__dbg.orbit.yaw+=1.32);
  await frames(24);await photo('aboard');
  const end=await ride();
  console.log('Boarding:',start,end);
  assert(end.aboard&&end.error<.001&&Math.hypot(end.s-start.s,end.z-start.z)>1);
  await p.reload();await begin();await wait('Leave skiff');
  assert((await ride()).error<.001);
  await p.keyboard.press('Space');await p.waitForFunction(()=>!__dbg.aboard()&&__dbg.player().st.mode==='swim');
  await frames(16);await photo('entry');
  await p.keyboard.press('p');
  await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),s=14470,z=440;
    pl.resetMotion();Object.assign(pl.st,{s,z,h:d.solidGround(s,z,425),yaw:0});
    Object.assign(d.orbit,{yaw:0,pitch:-.27});d.sky(-.77);
  });
  await frames(16);await p.keyboard.down('w');await frames(104);await p.keyboard.up('w');await frames(14);
  const trail=await p.evaluate(()=>{
    const d=__dbg;Object.assign(d.orbit,{yaw:Math.PI,pitch:-.46});
    return d.RS.traces.prints.filter(v=>v.w>=0).map(v=>[v.x,v.y]);
  });
  await frames(14);await photo('trail');
  console.log('Footfalls:',trail.length);
  assert(trail.length>=4);
  const wool=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),R=d.RS;
    for(const herd of R.fauna.pastures)for(const b of herd.beasts){
      if(b.walk||b.size<.85||b.t<1.1)continue;
      const yaw=b.hd+Math.PI/2,x=b.s-1.56*Math.cos(yaw),z=b.z-1.56*Math.sin(yaw);
      pl.resetMotion();Object.assign(pl.st,{s:x,z,h:R.groundAt(x,z),yaw});
      Object.assign(d.orbit,{yaw,pitch:-.26});d.sky(-.46);return [x,z];
    }
  });
  console.log('Pasture:',wool);
  // Wait for the new pasture and the moving collision bodies, not the
  // frame immediately after changing banks. Check the actual recipient.
  await frames(5);await wait('Stroke coat');
  const coat=await p.evaluateHandle(()=>__dbg.action()?.animal);
  assert(await p.evaluate(b=>b?.calm===0,coat));
  await p.keyboard.press('e');await frames(9);await photo('wool');
  assert(await p.evaluate(b=>b.calm>0&&[...__dbg.RS.fauna.herds.values()].some(h=>h.beasts.includes(b)),coat));
  await coat.dispose();
  const grove=await p.evaluate(()=>{
    const d=__dbg,pl=d.player(),R=d.RS;
    for(const [s,z,h] of R.bellcaps){
      if(h<14||s<6100||s>8490)continue;
      for(let i=0;i<10;i++){
        const yaw=i*.628;
        const x=s-(h*.088+1.54)*Math.cos(yaw),y=z-(h*.088+1.54)*Math.sin(yaw);
        pl.resetMotion();Object.assign(pl.st,{s:x,z:y,h:R.groundAt(x,y),yaw});
        Object.assign(d.orbit,{yaw,pitch:.07});
        if(d.action()?.label==='Tap stem'){d.sky(2.98);return [s,z,h];}
      }
    }
  });
  console.log('Stem:',grove);
  await wait('Tap stem');await frames(32);await photo('quiet');
  await p.keyboard.press('e');await frames(18);await photo('pulse');
  const floor=await p.evaluate(()=>{
    const wood=__dbg.RS.wood;
    return {animals:wood.near.length,fern:wood.ferns.count,branches:wood.branches.count};
  });
  console.log('Woodland:',floor);assert(floor.fern>0&&floor.animals>0);
  assert.equal(stairs.failed,0);assert(stairs.flights>140);
  assert.deepEqual(errors,[]);
}finally{await b.close();}
