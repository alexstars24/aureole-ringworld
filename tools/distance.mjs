// The same landmarks from a retreat and a return. Hold the sun relative to
// the subject, not the eye. Record the real submitted cuts and screen images.
import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {stripToWorld as W, R, skyFor} from '../src/ring/const.ts';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const out=process.argv[2]||'captures/distance';mkdirSync(out,{recursive:true});
const sites=[
  // name, subject s,z,h, side of approach along the ring, lateral drift, height gain per metre, sun
  ['well',14680,746,278,-1,-.23,.45,-.64],
  ['sand',14369,684,299,1,-.08,.28,.55],
  ['ice',11022,-934,348,1,.28,.49,.68],
  ['bed',5760,792,114,-1,-.39,.25,-.51],
  ['city',12766,-38,266,-1,-.29,.31,-.69],
  ['wood',7120,-555,155,-1,.32,.31,.64],
  ['plain',9200,845,115,-1,-.18,.34,-.92],
  ['crops',4070,-558,25,-1,.28,.34,.39],
  ['sink',17230,900,193,-1,-.36,.36,-.61],
  ['delta',22079,802,4,-1,-.29,.32,.71],
  ['water',16377,25,146,1,-.27,.32,-.75],
  ['port',1500,-568,41,-1,.56,.36,-.64],
];
const names=process.argv[4]?.split(',')||sites.map(q=>q[0]);
const distances=process.argv[5]?.split(',').map(Number)||[240,480,625,1060,1940,480];
// Bring out a repeating grain without testing the broad slope itself.
// Clip single dark rocks so they cannot hide a fine regular pattern.
function repetition(fine,width,height,angles){
  let best=-1,dx=0,dy=0;
  for(const [u,v] of angles)for(let gap=8;gap<=69;gap++){
    const x=Math.round(u*gap),y=Math.round(v*gap);
    let a=0,b=0,ab=0;
    for(let j=Math.max(0,-y);j<height-Math.max(0,y);j+=2)for(let i=0;i<width-x;i+=2){
      const p=fine[j*width+i],q=fine[(j+y)*width+i+x];
      a+=p*p;b+=q*q;ab+=p*q;
    }
    const score=ab/Math.sqrt(a*b);
    if(score>best){best=score;dx=x;dy=y;}
  }
  return {dx,dy,peak:+best.toFixed(3)};
}
async function groundCheck(p){
  const s=15183,z=664;
  const samples=[];
  for(const [height,fov] of [[42,60],[104,60],[104,24]]){
    const lens=await p.evaluate(async({s,z,height,fov})=>{
      const d=window.__dbg,c=d.RS.camera;
      d.setSky(d.skyFor(s,.61));d.setView(s,z,height,0,-89.98);
      c.fov=fov;c.updateProjectionMatrix();
      d.hero().group.visible=false;
      await d.renderShot(5,18);
      return c.fov;
    },{s,z,height,fov});
    const png=await p.screenshot({path:out+'/grain-'+height+'-'+fov+'.png'});
    const band=async(left,top,width,height)=>{
      const img=sharp(png).extract({left,top,width,height}).greyscale();
      const src=await img.clone().raw().toBuffer(),mean=await img.blur(2.2).raw().toBuffer();
      return Float32Array.from(src,(v,i)=>v-mean[i]);
    };
    const fine=await band(384,240,384,224);
    const {peak:repeat,dx:lag}=repetition(fine,384,224,[[1,0]]);
    const rms=Math.sqrt(fine.reduce((a,b)=>a+b*b,0)/fine.length);
    const lower=await band(140,404,872,286);
    const c=Math.SQRT1_2;
    const floor=repetition(lower.map(v=>Math.min(6,Math.max(-6,v))),872,286,[[1,0],[0,1],[c,c],[c,-c]]);
    const sample={height,lens,lag,repeat,rms:+rms.toFixed(3),floor};
    samples.push(sample);console.log('grain',sample);
  }
  return samples;
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await browser.newPage({viewport:{width:1152,height:704}}),errors=[],stats=[];
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,300));});
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){errors.push(m.text());console.error(m.text().slice(0,304));}});
try{
  await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');
  await p.waitForFunction(()=>window.__dbg?.ready||document.getElementById('sub')?.textContent.startsWith('Unable to start'),null,{timeout:85000});
  assert(await p.evaluate(()=>window.__dbg?.ready),'Failed to start');
  await p.addStyleTag({content:'#title,#hud{display:none!important}'});
  for(const [place,s,z,h,side,drift,rise,sun] of sites){
    if(!names.includes(place))continue;
    const first=new Map();
    for(const r of distances){
      const x=(s+r*side+24000)%24000,t=z+drift*r,y=h+r*rise;
      const label=place+'-'+r+(first.has(r)?'-back':'');
      const shot=await p.evaluate(async({x,t,y,pos,aim,up,phi})=>{
        const d=__dbg,scene=d.RS;
        d.fixScale(1);d.setSky(phi);d.setView(x,t,0,0,0);d.setHeight(y);
        d.setWorldCam(pos,aim,up);d.hero().group.visible=false;
        const frame=await d.renderShot(5,18);
        let stand=0,terrain=0;
        scene.scene.traverse(q=>{
          if(!q.visible||!q.layers.test(scene.camera.layers))return;
          if(q.name==='Distant crowns')stand+=q.geometry.instanceCount;
          if(q.geometry?.attributes.tile&&!q.material.transparent)terrain+=q.geometry.instanceCount;
        });
        return {...frame,terrain,stand};
      },{x,t,y,pos:W(x,y,t),aim:W(s,h,z),up:[-Math.sin(x/R),Math.cos(x/R),0],phi:skyFor(s,sun)});
      const png=await p.screenshot({path:out+'/'+label+'.png'});
      const raw=await sharp(png).removeAlpha().greyscale().raw().toBuffer();
      const prev=first.get(r);if(!prev)first.set(r,raw);
      let edges=0,lum=0,diff=0,size=0;
      for(let j=222;j<482;j++)for(let i=340;i<812;i++){
        const k=1152*j+i;
        edges+=Math.abs(raw[k-1]-raw[k+1])+Math.abs(raw[k+1152]-raw[k-1152]);
        lum+=raw[k];if(prev)diff+=Math.abs(raw[k]-prev[k]);size++;
      }
      const row={label,...shot,edges:+(edges/size).toFixed(2),lum:+(lum/size).toFixed(1),returnDelta:prev?+(diff/size).toFixed(2):null};
      stats.push(row);console.log(label,JSON.stringify(row));
      assert(shot.terrain>0&&row.lum>12&&row.lum<247,label);
      if(prev)assert(row.returnDelta<1,label+' changed at the same eye and sun');
    }
  }
  if(names.includes('sand')){
    const grain=await groundCheck(p);
    writeFileSync(out+'/grain.json',JSON.stringify(grain,null,2));
    assert(grain.every(q=>q.repeat<.11&&q.floor.peak<.08&&q.rms>.5),'Repeating or missing sand texture');
  }
  writeFileSync(out+'/survey.json',JSON.stringify(stats,null,2));assert(stats.length);assert.deepEqual(errors,[]);
}finally{await browser.close()}
