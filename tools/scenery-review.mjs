// Stage each approach, then descend or fly forward with the normal bindings.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';import {pathToFileURL} from 'node:url';

const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--enable-gpu']});
try{
const errors=[];
const page=await b.newPage({viewport:{width:720,height:450}});page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,170))});
const frames=n=>page.evaluate(n=>new Promise(resolve=>{
  function frame(){if(--n<=0)resolve();else requestAnimationFrame(frame)}
  requestAnimationFrame(frame);
}),n);
await page.goto(pathToFileURL(process.argv[2]||'Ringworld.html').href);
await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
await page.click('#begin');await page.keyboard.press('f');await page.waitForFunction(()=>__dbg.surveying());
const caps=await page.evaluate(()=>{
 const m=__dbg.RS.masonry;
 let count=0;
 for(const z of [370,470])for(let i=0;i<20;i++){
   const x=10998+4*i;
   for(const [s,h] of [[x,574.31],[x+1.6,573.44]]){
     if(Math.abs(m.support(s,z,h+.01)-h)<.005&&m.eyeGap(s,z,h-.06,0)<0)count++;
   }
 }
 return count;
});
assert.equal(caps,80);
const shelf=await page.evaluate(()=>{
 const r=__dbg.RS;
 r.prepareScenery(13580,140,516);
 const stones=r.boulders.filter(b=>b.h>500);
 return [stones.length,stones.filter(b=>b.at(b.s,b.z)?.high>b.h+.08).length];
});
assert(shelf[0]>0&&shelf[1]>0,'Missing solid pool ledges');
console.log('Cascade stones / raised centres',shelf);
console.log('Wall cap and coping contacts:',caps);
const targets=[['merlon',11030,470,574.31],['coping',11031.66,470,573.44],['belfry',1514.29,-619,45.91],['hanger',11060,413.35,593.73],['archive',11016,380.42,575.99],['balustrade',1483,-612.9,38.85]];
targets.push(['copper slope',12725,-18,295-9.7*18/23.8],['field pupil',10950,420,586.2]);
// Surveyed crown heights in the current lowland bake. Include an island
// stone whose top stands above the continuous wading surface.
targets.push(['granite',10433.8515625,699.4683837890625,152.639915],
  ['scree',10245.9375,-497.61846923828125,209.377606],
  // The near terrain triangle crosses above this small stone. Flight
  // must land on the visible slope, not on the buried stone centre.
  ['scree slope',10272.677734375,-504.82427978515625,213.874493],
  ['wash',10453.3994140625,693.9080810546875,155.298364],
  ['cascade slab',13601.584637,163.97452343,516.361695]);
for(const [name,x,y,h] of targets){
 await page.evaluate(({x,y,h})=>__dbg.placePilot({s:x,z:y,h:h+1.59+.55,yaw:0,pitch:-.16}),{x,y,h});
 await frames(8);
 const read=()=>page.evaluate(()=>{const {s,z,h}=__dbg.player().st;return [s,z,h]});
 const start=await read();await page.keyboard.down('c');await frames(15);await page.keyboard.up('c');
 const xyz=await read();
 console.log(name,'start/end',start[2]-h,xyz[2]-h,'horizontal drift',Math.hypot(xyz[0]-x,xyz[1]-y));
 assert.ok(start[2]>h+.19&&Math.abs(xyz[2]-h)<.04,name+' landing');
 assert.ok(Math.hypot(xyz[0]-x,xyz[1]-y)<.18,name+' lateral displacement');
}
// Root, base, tree height, heading, tint, ground.
const trees=[
 [6315.53125,-138.96773,37.60304,19.52453,4.18867,.72673,37.95194],
 [6342.28955,-111.36913,34.17998,18.77493,1.87258,.82010,34.55234],
 [6312.44238,-122.34038,32.14896,17.56813,.32031,.83449,32.49235],
];
for(const [s,z,h,H,a,t,ground] of trees){
 for(const high of [false,true]){
 const k=.796,drift=H*k*.037*(.77+.46*t),x=s+(high?Math.cos(a)*drift:0),y=z+(high?Math.sin(a)*drift:0),eye=high?h+H*k:ground+1.73;
 await page.evaluate(({x,y,eye})=>__dbg.placePilot({s:x-2.4,z:y,h:eye,yaw:0,pitch:0}),{x,y,eye});
 await frames(9);
 const registered=await page.evaluate(([s,z])=>__dbg.RS.trunks.some(q=>Math.hypot(q.s-s,q.z-z)<.01),[s,z]);
 await page.keyboard.down('w');await frames(18);await page.keyboard.up('w');
 const xyz=await page.evaluate(()=>{const {s,z,h}=__dbg.player().st;return [s,z,h]});
 console.log('root',s,'high',high,'registered',registered,'dx',xyz[0]-x,'dz',xyz[1]-y,'dh',xyz[2]+1.59-eye);
 assert.ok(registered&&xyz[0]<x&&xyz[0]>x-2.35,'missed trunk '+s);
 }
}
assert.deepEqual(errors,[]);
}finally{await b.close()}
