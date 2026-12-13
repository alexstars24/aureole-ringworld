// Stage only the start of each footpath. Advance the shipped simulation at 60 Hz
// with movement held, checking for collisions, surprise water and lost footing.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';import fs from 'node:fs';import assert from 'node:assert/strict';
const out=process.argv[2]||'captures/routes';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
try{
 const p=await b.newPage({viewport:{width:1240,height:740}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,300));});
 p.on('console',m=>{if(m.type()==='log')console.log(m.text().slice(-1100));if(m.type()==='error'||m.type()==='warning'){errors.push(m.text());console.error(m.text().slice(0,340));}});
 await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:75000});
 const stats=await p.evaluate(()=>{
   const d=__dbg,{st,update}=d.player();
   const routes=[['both arches',12800,-364,244],['wheel bridge',4500,-138,58],['under the falls',16361,187,-189],['rim',1690,-1147,-1195],['hospice',11418,-447,-484],['cedar green',7500,-241,-142],['haulway',18800,-252,-317],['quay',19500,-342,-178],['reed walk',22500,-286,-66],['reed return',22500,-66,-286,2.82],['west stair',12646.8,0,42,153.12],['east stair',12646.8,0,-42,153.12],['sheepfold',10500,-436,-365],['landing',1500,-471,-586],['after the falls',16361,-189,187],['upper street',13500,-421,-365],['timber hall',6880,-146,-181]];
   d.RS.masonry.bridge=true;
   return routes.map(([name,s,start,end,deck])=>{
     const sign=Math.sign(end-start),yaw=sign*Math.PI*.5;
     Object.assign(st,{s,z:start,h:d.solidGround(s,start,deck??d.ground(s,start)+.3),mode:'ground',vs:0,vz:0,vh:0,stagger:0,yaw});
     const input={moveX:0,moveY:1,camYaw:yaw,sprint:false,walk:false,jump:false,jumpPressed:false,down:false,toggleFly:false};
     let air=0,wet=0,drop=0,stuck=0,trace=[];
     for(let i=0;i<Math.abs(end-start)*20+100;i++){
       const h=st.h,z=st.z;update(1/60,input);
       if(s===16361&&!wet&&i%20===0)trace.push([st.s,st.z,st.h,st.groundS,st.groundZ].map(x=>x.toFixed(2)));
       if(st.mode==='air')air++;
       if(st.mode==='swim')wet++;
       drop=Math.max(drop,Math.abs(st.h-h));stuck=Math.abs(st.z-z)<.001?stuck+1:0;
       if((st.z-end)*sign>=0||stuck>60)break;
     }
     if(wet)console.log(JSON.stringify(trace.slice(-12)));
     return {name,end,s:st.s.toFixed(2),z:+st.z.toFixed(2),h:+st.h.toFixed(2),air,wet,drop:+drop.toFixed(2),ok:(st.z-end)*sign>=0&&drop<1&&!wet&&!air};
   });
 });console.table(stats);
 const frames=[];
 const views=[['mill',4488,9,26,4467,-24,21],['pier',22528,-61,14,22497,-116,4],['guild',19541,-154,74,19491,-198,58],['cedar',7498,-201,94,7515,-160,92],['pasture',10480,-414,219,10505,-378,201],['gallery',1690,-1165,373,1690,-1195,377],['hearth',11420,-454,376,11414,-467,377],['fall',16361,-45,151.8,16367,-17,155],['shore',1547,-360,19,1494,-440,10],['approach',12800,-215,274,12801,-128,288],['impression',1497,-574,28.65,1493,-578,28.21],['shipyard',22500,-148,4.5,22502,-106,4.7],['gate',12797,-134,273.67,12793,-139,273.75],['bridge',12507,-58,215,12800,0,235],['forest',6880,-155,90.2,6878,-170,90.5]];
 for(const {id,s,z,h} of await p.evaluate(()=>__dbg.world.places.filter(q=>['way0','way5','way8'].includes(q.id)))){
   views.push([id,s-1,z+5.4,h+1.64,s-1.2,z,h+1.44]);
 }
 for(const [i,[name,...params]] of views.entries()){
   await p.evaluate(async([s,z,h,ts,tz,th])=>{
     const d=__dbg,R=24000/(2*Math.PI),W=(s,h,z)=>[(R-h)*Math.sin(s/R),-(R-h)*Math.cos(s/R),z];
     d.fixScale(1);d.setSky(d.skyFor(s,-.79));d.setView(s,z,1,0,0);d.setWorldCam(W(s,h,z),W(ts,th,tz),[-Math.sin(s/R),Math.cos(s/R),0]);
     d.hero().group.visible=false;document.getElementById('hud').style.display='none';await d.renderShot(6);
   },params);
   const png=await p.screenshot({path:`${out}/${name}.png`});frames.push({input:await sharp(png).resize(480).png().toBuffer(),left:(i%3)*480,top:Math.floor(i/3)*287});
 }
 await sharp({create:{width:1440,height:Math.ceil(frames.length/3)*287,channels:3,background:'#131515'}}).composite(frames).jpeg({quality:93}).toFile(`${out}/roads.jpg`);
 assert.deepEqual(errors,[]);assert.deepEqual(stats.filter(x=>!x.ok),[]);
}finally{await b.close();}
