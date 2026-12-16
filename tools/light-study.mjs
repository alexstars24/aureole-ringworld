// Compare the same pixels in shade, in moonlight and under water. Measure
// luminance after display conversion, since HDR scene values can be misleading.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';import fs from 'node:fs';import assert from 'node:assert/strict';
const out=process.argv[2]||'captures/tones';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
try{
 const p=await b.newPage({viewport:{width:1100,height:720}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,300));});
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){errors.push(m.text());console.error(m.text().slice(0,340));}});
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:75000});
 const frames=[],stats=[];
 const views=[['hearth',4460,-157,23.8,4458.5,-161,23,2.94],['loom',10532,-447,203.8,10535,-453,203.25,-.72],['press',16533,-230,172.83,16536.4,-236.5,172.5,3.12],['work',1506.5,-582.47,28.47,1508.5,-584,28.28,-.44],['keeper',1505,-584,28.5,1505,-584,28.4,-.83],['scholar',16505,-229,172.5,16505,-229,172.44,.74],['joiner',7805,-318,91.5,7805,-318,91.44,.03],['shepherd',10505,-444,203.5,10505,-444,203.44,-.48],['miller',4505,-152,23.5,4505,-152,23.4,-.74],['forest',6654,-663,0,6660,-658,0,3.14],['hall',1500,-594,28.6,1501,-599,28.2,3.1],['gallery',16361,-29,151.75,16361,20,152.5,2.82],['court',12800,-141,273.76,12800,-105,279,3.11],['linden',13504,-332,252.6,13500,-332,252.35,3.08],['quay',19500,-200,56.8,19510,-168,58,-1.63],['city',12407,-59,230,12800,0,260,-.76],['wall',1501,-562,29,1500,-590,31,-.65],['awning',12798,-125,273.69,12793,-117,274,.22]];
 for(const [i,[name,...params]] of views.entries()){
   await p.evaluate(async([name,s,z,h,ts,tz,th,delta])=>{
     const d=__dbg,R=24000/(2*Math.PI),W=(s,h,z)=>[(R-h)*Math.sin(s/R),-(R-h)*Math.cos(s/R),z];
     if(s===ts&&z===tz){const q=d.RS.residents.people.find(w=>w.post==='host'&&w.v.site.s===s-5);d.RS.residents.update(0,s,0,z);ts=q.s;tz=q.z;s=ts+Math.cos(q.f)*1.33;z=tz+Math.sin(q.f)*1.33;th=d.ground(ts,tz)+1.46*q.scale;h=th+.17;}
     if(!h)th=h=d.ground(s,z)+1.7;
     d.fixScale(1);d.setSky(d.skyFor(s,delta));d.setView(s,z,1,0,0);d.setHeight(h);d.setWorldCam(W(s,h,z),W(ts,th,tz),[-Math.sin(s/R),Math.cos(s/R),0]);
     d.hero().group.visible=false;document.getElementById('hud').style.display='none';await d.renderShot(5);
   },[name,...params]);
   const png=await p.screenshot({path:`${out}/${name}.png`});frames.push({input:await sharp(png).resize(480).png().toBuffer(),left:(i%3)*480,top:Math.floor(i/3)*315});
   const px=await sharp(png).greyscale().raw().toBuffer();const hist=new Uint32Array(256);for(const a of px)hist[a]++;let sum=0;
   const pct=v=>100*v/px.length;const q=(v)=>{sum=0;return hist.findIndex(x=>pct(sum+=x)>=v);};
   stats.push({name,black:+pct(hist.slice(0,8).reduce((a,b)=>a+b)).toFixed(2),p05:q(5),median:q(50),p95:q(95),white:+pct(hist.slice(250).reduce((a,b)=>a+b)).toFixed(2)});
 }
 console.table(stats);await sharp({create:{width:1440,height:Math.ceil(frames.length/3)*315,channels:3,background:'#131515'}}).composite(frames).jpeg({quality:93}).toFile(`${out}/sheet.jpg`);
 // In flight the shadow crosses several kilometres of haze. Global exposure
 // can pass even when the sky is full of speckles. Remove the local gradient
 // with opposite taps and ignore the brightest outliers (individual stars).
 for(const scale of [1,.6]){
   await p.evaluate(async scale=>{
     const d=__dbg;
     d.fixScale(scale);d.setSky(d.skyFor(20250,1.76));d.setView(20250,380,0,10,8);d.setHeight(300);
     await d.renderShot(3,20);
   },scale);
   const png=await p.screenshot({path:`${out}/haze-${scale}.png`});
   for(const [name,left,top,width,height] of [['sky',700,140,128,80],['river',365,105,69,75]]){
     const px=await sharp(png).extract({left,top,width,height}).greyscale().raw().toBuffer();
     const residual=[];
     for(let y=3;y<height-3;y++)for(let x=3;x<width-3;x++){
       const i=y*width+x;
       residual.push(Math.abs(px[i]-(px[i-3]+px[i+3]+px[i-3*width]+px[i+3*width])/4));
     }
     residual.sort((a,b)=>a-b);
     const p90=residual[Math.floor(.90*residual.length)];
     console.log(name,'at scale',scale,'p90 luminance residual',p90);
     assert(p90<=2,'Speckled atmospheric shadow over '+name);
   }
 }
 assert.deepEqual(errors,[]);assert(stats.every(r=>r.median>17&&r.black<3&&r.white<6));
}finally{await b.close();}
