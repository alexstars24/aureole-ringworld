// The rig is evaluated by the delivered game. Record both projected appearance
// and the lowest boot vertex relative to the same support as the simulation.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';import fs from 'node:fs';import assert from 'node:assert/strict';
const out=process.argv[2]||'captures/poses';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu']});
try{
const p=await b.newPage({viewport:{width:840,height:850}});const errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
p.on('console',m=>{if(['error','warning'].includes(m.type())){errors.push(m.text());if(errors.length<4)console.error(m.text().slice(0,500));}});
await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:75000});
const rigging=await p.evaluate(()=>{
 const d=__dbg,m=d.hero(),st=d.player().st;
 Object.assign(st,{s:1460,z:-364,h:83,mode:'glide',groundS:0,groundZ:0,yaw:0,speed:18,vh:-3});
 let slip=0,min=1,max=-1;
 for(let i=0;i<225;i++){
   st.bank=.4*Math.sin(i*.13);m.update(1/60,st,i/60);m.group.updateMatrixWorld(true);
   for(const {sail,grip,cords} of m.rig){
     if(!grip.visible)continue;
     min=Math.min(min,sail.rotation.z);max=Math.max(max,sail.rotation.z);
     for(const {cord,end,offset} of cords){
       const load=grip.localToWorld(end.clone().set(0,0,offset));
       const at=sail.localToWorld(end.clone());
       slip=Math.max(slip,load.distanceTo(cord.getWorldPosition(end.clone())),
         at.distanceTo(cord.localToWorld(end.clone().set(0,1,0))));
     }
   }
 }
 Object.assign(st,{mode:'flight',bank:0,vh:0});m.update(1/60,st,4);
 return {slip,min,max,stowed:!m.wing.visible&&m.rig.every(({grip})=>!grip.visible)};
});
console.log('Flying lines:',rigging);
assert(rigging.slip<.0005&&rigging.min<-.032&&rigging.max>.032&&rigging.stowed);
const stats=await p.evaluate(()=>{
 const d=__dbg,m=d.hero(),st=d.player().st,R=24000/(Math.PI*2),all=[];
 for(const [speed,gs,gz] of [[0,0,0],[1.7,0,0],[4.7,0,0],[6.5,0,0],[1.7,.29,0],[4.7,-.26,0],[4.7,0,.3]]){
   Object.assign(st,{s:12800,z:-101,h:272.15,groundS:gs,groundZ:gz,mode:'ground',yaw:0,speed,landed:1});
   const rows=[];
   for(let n=0;n<120;n++){
     m.update(1/60,st,n/60);m.group.updateMatrixWorld(true);if(n<48)continue;
     const low=m.limbs.map(j=>{
       const mesh=j.foot.children[0],attr=mesh.geometry.attributes.position,t=mesh.position.clone();let lo=Infinity;
       for(let i=0;i<attr.count;i++){
         t.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
         const a=R*Math.atan2(t.x,-t.y),s=(a+24000)%24000;
         lo=Math.min(lo,R-Math.hypot(t.x,t.y)-st.h-(s-st.s)*gs-(t.z-st.z)*gz);
       }return lo;
     });rows.push(Math.min(...low));
   }
   rows.sort((a,b)=>a-b);all.push({speed,gs,gz,min:rows[0],median:rows[36],max:rows.at(-1)});
 }
 return all;
});console.table(stats);const tiles=[];
for(const [i,[mode,speed,facing,dist,height]] of [['ground',0,0,1.22,1.34],['ground',0,.4,3,.98],['ground',1.7,1.52,3,.94],['ground',4.7,1.75,3,1],['ground',6.5,2.18,3,1],['air',4,1.2,3,1],['climb',0,1.32,3,.98],['glide',20,2.58,5,1.33],['ground',0,.58,.725,1.5],['ground',0,3.08,1.9,1.13],['ground',4.7,2.56,2.8,1.0],['glide',20,.15,3.1,1.4],['ground',0,1.49,.8,1.46],['ground',0,-.36,1.04,1.36],['swim',0,.66,2.5,1.23],['swim',1.7,1.72,3,1.23],['ground',0,0,.8,1.5],['ground',0,Math.PI/4,.89,1.49],['ground',0,1.57,2.9,.96],['ground',0,2.62,.92,1.44]].entries()){
 await p.evaluate(async([mode,speed,facing,dist,height,i])=>{
   const d=__dbg,st=d.player().st,m=d.hero(),R=24000/(2*Math.PI),s=mode==='swim'?13505:12799,z=mode==='swim'?-333:-116,h=mode==='swim'?__dbgWorld.sampleField(__dbgWorld.world.water,s,z)-1.25:272.15+(mode==='ground'?0:4);
   Object.assign(st,{s,z,h,mode,yaw:Math.PI/2,groundS:0,groundZ:0,climbPhase:.24,speed,bank:mode==='glide'?.27:0});
   for(let n=0;n<61+(i%12)*3;n++)m.update(1/60,st,n/60);
   const W=(s,h,z)=>[(R-h)*Math.sin(s/R),-(R-h)*Math.cos(s/R),z];
   d.fixScale(1.32);d.setSky(d.skyFor(s,-.14));d.setView(s,z,1,0,0);d.setWorldCam(W(s+Math.sin(facing)*dist,h+height+(i>=16 ? .02 : .16),z+Math.cos(facing)*dist),W(s,h+height,z),[-Math.sin(s/R),Math.cos(s/R),0]);
   document.getElementById('hud').style.display='none';await d.renderShot(5);
 },[mode,speed,facing,dist,height,i]);
 const snap=await p.screenshot({path:out+'/pose'+i+'.png'});tiles.push({input:await sharp(snap).resize(390,395).png().toBuffer(),left:i%4*390,top:Math.floor(i/4)*395});
}
await sharp({create:{width:1560,height:1975,channels:3,background:'#242320'}}).composite(tiles).jpeg({quality:95}).toFile(out+'/poses.jpg');
assert(stats.every(x=>Number.isFinite(x.median)&&x.min>-.045&&x.max<.22));
assert(Math.abs(stats[0].median)<.01);
assert.deepEqual(errors,[]);
}finally{await b.close();}
