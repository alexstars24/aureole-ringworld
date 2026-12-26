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
const targets=[['merlon',11030,470,574.31],['coping',11031.66,470,573.44],['belfry',1514.29,-619,45.91],['hanger',11060,413.35,593.73],['archive bar',11016,380.42,578.174],['archive case',11017.24,380.42,575.99],['balustrade',1483,-612.9,38.85]];
targets.push(['copper slope',12725,-18,295-9.7*18/23.8],['field pupil',10950,420,586.2]);
// Surveyed crown heights in the current lowland bake. Include an island
// stone whose top stands above the continuous wading surface.
targets.push(['granite',10433.8515625,699.4683837890625,152.567634],
  ['scree',10245.9375,-497.61846923828125,208.731229],
  // The near terrain triangle crosses above this small stone. Flight
  // must land on the visible slope, not on the buried stone centre.
  ['scree slope',10269.4560546875,-501.8833923339844,212.063614],
  ['upper scree',10272.677734375,-504.82427978515625,214.538134],
  ['wash',10453.3994140625,693.9080810546875,155.312127],
  ['cascade slab',13601.584637,163.97452343,516.358649]);
for(const [name,x,y,h] of targets){
 // Verify both the stone anchor and the landing against surveyed facets.
 if(['granite','scree','upper scree','wash','cascade slab','scree slope'].includes(name)){
   const crown=await page.evaluate(([x,y,h])=>{
     const r=__dbg.RS;
     r.prepareScenery(x,y,h);
     return Math.max(...r.boulders.map(b=>b.at(x,y)?.high??-Infinity));
   },[x,y,h]);
   assert.ok(Number.isFinite(crown)&&(name==='scree slope'?crown<h-.05:Math.abs(crown-h)<.01),name+' displaced rock');
 }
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
 // Stop on contact, not after a fixed frame count: a slower GPU gives
 // the body more real time to slide along the trunk and emerge beyond it.
 await page.keyboard.down('w');
 const xyz=await page.evaluate(([x,y])=>new Promise(resolve=>{
   let n=0;
   function probe(){
     const {s,z,h}=__dbg.player().st;
     if(++n>=35||s>=x||Math.abs(z-y)>.09)resolve([s,z,h]);
     else requestAnimationFrame(probe);
   }
   probe();
 }),[x,y]);
 await page.keyboard.up('w');
 console.log('root',s,'high',high,'registered',registered,'dx',xyz[0]-x,'dz',xyz[1]-y,'dh',xyz[2]+1.59-eye);
 assert.ok(registered&&xyz[0]<x&&xyz[0]>x-2.35,'missed trunk '+s);
 }
}
// Walk through real, rendered leaf clusters, not a proxy collision mask.
// Skip trees and stones at the test site; those remain positive controls above.
await page.keyboard.press('f');
await page.waitForFunction(()=>!__dbg.surveying());
// Check all visible leaf clusters around both entrances and the plain,
// not only the few unobstructed ones selected for the walk below.
const margins=await page.evaluate(()=>{
  const r=__dbg.RS;
  return [2845,3010,3175].map(s=>{
    const z=-793,heights=[];
    r.prepareScenery(s,z,__dbg.solidGround(s,z,55));
    r.scene.traverse(m=>{
      const g=m.geometry,t=g?.attributes?.ti;
      if(!t||g.userData.wood?.length!==0)return;
      for(let i=0;i<g.instanceCount;i++)if(Math.hypot(s-t.getX(i),z-t.getY(i))<55)heights.push(t.getW(i));
    });
    return {s,count:heights.length,tallest:Math.max(0,...heights)};
  });
});
console.log('Portal brush',margins);
assert.ok(margins.every(q=>q.count>0&&q.tallest<.9),'Missing or overgrown portal brush');
const brush=await page.evaluate(()=>{
  const d=__dbg,r=d.RS,pl=d.player(),st=pl.st;
  const sites=[];
  for(const [x,y] of [[6315,-139],[6630,-657],[10438,700]]){
    r.prepareScenery(x,y,r.groundAt(x,y));
    const batch=[];
    r.scene.traverse(m=>{
      const g=m.geometry,t=g?.attributes?.ti;
      if(!t||g.userData.wood?.length!==0)return;
      for(let i=0;i<g.instanceCount;i++){
        const s=t.getX(i),z=t.getY(i),height=t.getW(i);
        if(Math.hypot(s-x,z-y)<50)batch.push({s,z,height});
      }
    });
    batch.sort((a,b)=>b.height-a.height);
    let n=0;
    for(const {s,z,height} of batch){
      const ground=r.groundAt(s,z);
      if(Math.abs(r.groundAt(s-1,z)-r.groundAt(s+1,z))>.35||
        Math.abs(ground-d.solidGround(s,z,ground+.2))>.1)continue;
      if([...r.trunks,...r.boulders].some(t=>Math.hypot(s-t.s,z-t.z)<2+t.r))continue;
      pl.resetMotion();Object.assign(st,{s:s-1,z,h:r.groundAt(s-1,z),yaw:0,mode:'ground'});
      for(let i=0;i<95&&st.s<s+.9;i++)pl.update(1/60,{moveX:0,moveY:1,camYaw:0,sprint:false,walk:false,jump:false,jumpPressed:false,down:false,downPressed:false});
      sites.push({s,z,height,crossed:st.s>=s+.9&&Math.abs(st.z-z)<.18});
      if(++n===6)break;
    }
  }
  return sites;
});
console.log('Brush walk',brush.length,brush[0],brush.filter(q=>!q.crossed));
assert.ok(brush.length>=6&&brush.every(q=>q.crossed&&q.height<.9),'Blocked or overgrown brush');
// Sample only exposed intersections: roots buried in soil and leaf contact
// aren't evidence that a trunk grew through solid rock. The rock query is
// the actual tilted fracture cut, not its bounding circle.
const substrate=await page.evaluate(()=>{
  const r=__dbg.RS,seen=new Set(),failures=[];
  let stones=0,pairs=0,sites=0,cores=0;
  for(let i=0;i<120;i++){
    for(const z of [-835,-420,-80,340,748]){
      const s=i*200+(z>0?20:120),h=r.groundAt(s,z);
      r.prepareScenery(s,z,h);
      sites++;stones+=r.boulders.length;
      for(const tree of r.trunks){
        if(tree.top<.7)continue;
        const key=tree.s+':'+tree.z;
        if(seen.has(key))continue;
        seen.add(key);
        const floor=r.groundAt(tree.s,tree.z);
        for(const b of r.boulders){
          const dx=Math.abs(b.s-tree.s),dz=b.z-tree.z;
          const radius=tree.r;
          if(Math.min(dx,24000-dx)**2+dz*dz>(b.r+radius)**2)continue;
          pairs++;
          for(let j=-1;j<12;j++){
            const x=tree.s+(j<0?0:radius*Math.cos(j*Math.PI/6)),y=tree.z+(j<0?0:radius*Math.sin(j*Math.PI/6));
            const q=b.at(x,y);
            if(q&&q.high>Math.max(tree.h,(j<0?floor:r.groundAt(x,y))+.14)&&q.low<tree.h+tree.top*.3){
              if(j<0)cores++;
              failures.push([tree.s,tree.z,tree.h,tree.top,q.high-floor,q.high,q.low]);
              break;
            }
          }
        }
      }
    }
  }
  return {sites,trees:seen.size,stones,pairs,cores,count:failures.length,first:failures.slice(0,5)};
});
console.log('Exposed tree / rock sites',substrate);
assert.ok(substrate.trees>30000&&substrate.stones>50000,'Incomplete substrate survey');
assert.equal(substrate.count,0,'Exposed rocks intersect the bases of trees');
assert.deepEqual(errors,[]);
}finally{await b.close()}
