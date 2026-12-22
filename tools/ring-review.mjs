// ROOMS=1 substitutes every approach; ROOMS=inside checks the reverse view.
// Equal angular pan, frozen world. Count non-monotone pixels separately
// from actual same-eye changes. Cluster adjacent hits to locate bad faces.
import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import {captureFrame} from './capture-frame.mjs';
import assert from 'node:assert/strict';
import {VANTAGES} from './vantages.mjs';

const out=process.argv[2]||'captures/ring-review',width=800,height=500;
mkdirSync(out,{recursive:true});
function measure(a,b,c,again){
  const mask=Buffer.alloc(b.length);
  let jump=0,back=0,max=0,at=0;
  for(let i=0;i<b.length;i++){
    const d=Math.max(b[i]-Math.max(a[i],c[i]),Math.min(a[i],c[i])-b[i]);
    if(d>=12){mask[i]=1;jump++;}
    if(Math.abs(b[i]-again[i])>=8)back++;
  }
  const stack=[];
  for(let i=0;i<mask.length;i++)if(mask[i]){
    mask[i]=0;stack.push(i);let size=0;
    while(stack.length){
      const k=stack.pop();size++;
      for(let y=k-width;y<=k+width;y+=width)for(let x=y-1;x<=y+1;x++)
        if(mask[x]&&Math.abs(x%width-k%width)<=1){mask[x]=0;stack.push(x);}
    }
    if(size>max){max=size;at=i;}
  }
  return {jump,back,max,x:at%width,y:Math.floor(at/width)};
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try{
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/GPUValidationError|Error while parsing/.test(m.text()))errors.push(m.text().slice(0,300));});
  await page.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');
  await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  await page.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
  const fov=await page.evaluate(()=>__dbg.RS.camera.fov);
  const sites=[...VANTAGES];
  for(let s=250;s<24000;s+=500)for(const [z,h,pitch] of [[-640,1.7,-4],[0,48,-19],[640,235,-32]]){
    sites.push({name:'ring-'+s+'-'+h,code:'const d=__dbg;d.setSky(d.skyFor('+s+',-.72));d.setView('+[s,z,h,z>0?-58:58,pitch]+');'});
  }
  if(process.env.ROOMS){
    const approaches=await page.evaluate(inside=>{
      const scene=__dbg.RS,rooms=scene.villages.flatMap(v=>v.houses).concat(scene.masonry.rooms);
      return rooms.map((q,i)=>{
        const f=q.heading,c=Math.cos(f),a=Math.sin(f),fit=q.room.fit;
        const face=fit?.front??q.d/2,door=fit?.doorX??0;
        const reach=inside?-Math.min(2.3,q.d*.36):4.2;
        const offset=inside?-.36:1.8;
        const s=q.s+c*(face+reach)+a*(door+offset),z=q.z+a*(face+reach)-c*(door+offset);
        const yaw=f+Math.atan2(offset,-reach);
        return {name:(inside?'inside-':'entry-')+i,s,z,h:q.floor+1.63,yaw:yaw*180/Math.PI};
      });
    },process.env.ROOMS==='inside');
    sites.length=0;
    for(const {name,s,z,h,yaw} of approaches)sites.push({name,code:
      'const d=__dbg;d.setSky(d.skyFor('+s+',-.71));d.setView('+[s,z,0,yaw,-4]+');d.setHeight('+h+');'});
  }
  const rows=[];
  for(const {name,code} of sites){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(name))continue;
    await page.evaluate('(()=>{__dbg.setFree(true);__dbg.RS.camera.fov='+fov+';__dbg.RS.camera.updateProjectionMatrix();'+code+'})()');
    const yaw=await page.evaluate(async()=>{
      const d=__dbg,{s,z,yaw}=d.cam;
      for(const w of d.RS.windows)w.night=undefined;
      d.RS.advance(0,__dbgWorld.getPhi(),10,s,z);
      await d.renderShot(5,12);
      return yaw;
    });
    const frames=[],raw=[];
    for(const dx of [-.009,0,.009,0]){
      const buf=await captureFrame(page,2,12,{yaw:yaw+dx*Math.PI/180});
      raw.push(buf);frames.push(await sharp(buf).greyscale().raw().toBuffer());
    }
    assert(frames[1].length===width*height&&frames[1].some(x=>x>0),name+' missing image');
    const row={name,...measure(...frames)};
    rows.push(row);console.log(JSON.stringify(row));
    if(row.max>=6||row.jump>=400||row.back||process.env.ONLY||process.env.SAVE?.split(',').includes(name)){
      writeFileSync(out+'/'+name+'.png',raw[1]);
      const [a,b,c,again]=frames;
      if(row.back){
        writeFileSync(out+'/'+name+'-left.png',raw[0]);
        writeFileSync(out+'/'+name+'-right.png',raw[2]);
        writeFileSync(out+'/'+name+'-return.png',raw[3]);
        const change=b.map((v,i)=>Math.min(255,Math.abs(v-again[i])*8));
        await sharp(change,{raw:{width,height,channels:1}}).png().toFile(out+'/'+name+'-back.png');
      }
      const mask=b.map((v,i)=>Math.min(255,Math.max(0,v-Math.max(a[i],c[i]),Math.min(a[i],c[i])-v)*6));
      await sharp(mask,{raw:{width,height,channels:1}}).png().toFile(out+'/'+name+'-rev.png');
    }
  }
  writeFileSync(out+'/report.json',JSON.stringify(rows));
  assert(rows.length);assert.deepEqual(errors,[]);
  // Reversals can also trace genuine silhouettes. Inspect the
  // images before treating a cluster size as a material fault.
  const limit=Number(process.env.MAX_CLUSTER);
  if(Number.isFinite(limit))assert.deepEqual(rows.filter(r=>r.max>limit),[],'Inspect connected reversals');
  assert.deepEqual(rows.filter(r=>r.back),[]);
}finally{await browser.close();}
