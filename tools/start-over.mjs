// Exercise the shipped title in a disposable profile. A new journey
// must not refetch the map, reset the controls or mutate a cancelled save.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const host=process.argv[2]??'Ringworld.html';
const proxy=host.startsWith('https:')&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined;
const chrome=await chromium.launch({proxy,channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
try{
  const p=await chrome.newPage({viewport:{width:1024,height:640}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GPUValidationError/.test(m.text()))errors.push(m.text().slice(0,250));});
  const ready=async()=>{
    await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
    console.log('Ready (ms)',Math.round(await p.evaluate(()=>performance.now())));
  };
  const button=name=>p.getByRole('button',{name,exact:true}).click({timeout:8000});
  await p.goto(host.startsWith('https:')?host:pathToFileURL(host).href);
  await ready();
  assert(!await p.isVisible('#new-game'));
  await p.click('#options');
  await p.locator('#page button').filter({hasText:/^Sound›/}).click();
  await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');
  await p.keyboard.press('ArrowLeft');
  const mix=await p.evaluate(()=>JSON.parse(localStorage['ringworld.settings.3']));
  assert.equal(mix.footsteps,.4);assert.equal(mix.music,.65);
  await p.keyboard.press('Escape');await p.keyboard.press('Escape');
  await button('Explore');
  await p.waitForFunction(()=>__dbg.book.duration>.25);
  const location=()=>p.evaluate(()=>{
    const d=__dbg,{s,z,h,mode}=d.player().st;
    return {s,z,h,mode,ground:d.RS.groundAt(s,z)};
  });
  let previous=await location();
  assert.equal(previous.mode,'ground');
  await p.keyboard.press('p');
  await p.waitForFunction(()=>JSON.parse(localStorage['ringworld.settings.3']||'{}').firstPerson===false);
  await p.evaluate(()=>{
    const d=__dbg;
    const w=d.RS.windows[0];
    w.open=w.night;
    d.book.pin={name:'old',s:512,z:0};
    d.RS.masonry.bridge=true;
    d.RS.boats.dinghies[0].route.s+=9;
    d.save();
  });
  await p.reload();await ready();
  assert.equal(await p.evaluate(()=>__dbg.controls.opts.footsteps),.4);
  assert(await p.isVisible('#new-game'));
  assert.equal(await p.innerText('#begin'),'Continue');
  if(process.argv[3])await p.screenshot({path:process.argv[3]});
  await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');
  await button('Cancel');
  assert(await p.evaluate(()=>__dbg.book.pin.name==='old'&&__dbg.RS.masonry.bridge));
  await button('Continue');
  const resumed=await location();
  assert(Math.hypot(resumed.s-previous.s,resumed.z-previous.z)<.01);
  assert(await p.evaluate(()=>{
    const w=__dbg.RS.windows[0];
    return w.night!==undefined&&w.open===w.night&&__dbg.book.shutters.length>0;
  }),'manual shutter did not survive reload');
  await p.reload();await ready();
  await p.evaluate(()=>{window.original=__dbg.RS;window.grid=__dbg.world.height;});
  await button('New game');
  await p.evaluate(()=>{window.start=performance.now();});
  await button('Start new game');
  const check=async()=>{
    await p.waitForFunction(()=>document.body.classList.contains('playing')&&__dbg.book.duration>0,null,{timeout:5000});
    const result=await p.evaluate(()=>{
      const d=__dbg;
      const saved=JSON.parse(localStorage['ringworld.two-shores.3']);
      return {ms:performance.now()-window.start,same:d.RS===window.original&&d.world.height===window.grid,
        reset:!saved.shutters?.length&&!d.book.pin&&!saved.pin&&!d.RS.masonry.bridge&&d.RS.boats.dinghies[0].route.s===1513.35
          &&d.player().st.mode==='ground'&&!d.aboard()&&!d.mounted()&&!d.sitting(),
        settings:JSON.parse(localStorage['ringworld.settings.3']).firstPerson===false};
    });
    const here=await location();
    assert(Math.abs(here.h-here.ground)<.05);
    assert(Math.hypot(here.s-previous.s,here.z-previous.z)>599);
    previous=here;
    console.log('Restart',result,here);
    assert(result.same&&result.reset&&result.settings);
  };
  await check();
  await p.keyboard.press('Escape');
  await button('Start over…');
  await p.evaluate(()=>{window.start=performance.now();});
  await button('Start new game');await check();
  await p.reload();await ready();
  await button('Continue');
  const finalResume=await location();
  assert(Math.hypot(finalResume.s-previous.s,finalResume.z-previous.z)<.01);
  assert(await p.evaluate(()=>!__dbg.book.pin&&!__dbg.RS.masonry.bridge));
  assert.deepEqual(errors,[]);
}finally{await chrome.close();}
