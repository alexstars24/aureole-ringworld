// Run against a built file. Use the player collision path independently of
// tree admission; also sample both solid fittings and intentionally open air.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try{
  const p=await browser.newPage();
  await p.goto(pathToFileURL(process.argv[2]||'Ringworld.html').href+'?manual');
  await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
  const result=await p.evaluate(()=>{
    const d=window.__dbg,r=d.RS,m=r.masonry;
    const houses=r.villages.flatMap(v=>v.houses).concat(m.rooms);
    const seen=new Set(),hits=[],errors=[];
    const delta=x=>x-Math.round(x/24000)*24000;
    let fittings=0,roomPairs=0;
    function check(name,s,z,h,solid=true){
      fittings++;
      if((m.eyeGap(s,z,h,.035,true)<=0)!==solid)errors.push([name,s,z,h]);
    }
    for(const v of r.villages){
      const [s,z]=v.well,g=r.groundAt(s,z);
      for(const k of [-1,1]){
        check('post',s,z+.975*k,g+1.17);
        check('coping',s+.91*k,z,g+.861);
        check('eave',s+.75*k,z,g+2.26);
      }
      check('shaft',s,z,g+1.84);
      check('opening',s+.34,z,g+1.31,false);
      for(const l of v.lanterns){
        const base=r.groundAt(l.s,l.z);
        check('post',l.s,l.z,base+1);
        check('arm',l.s,l.z-.31,base+2.41);
        check('lamp',l.s,l.z-.55,base+2.05);
      }
    }
    for(const q of houses){
      // Check model against model, not only the walking capsule.
      // An end grain may touch the wall; a shelf may not occupy it.
      const furniture=q.room.furniture,objects=furniture.concat(q.room.walls);
      for(let i=0;i<furniture.length;i++)for(let j=i+1;j<objects.length;j++){
        const a=furniture[i],b=objects[j];
        roomPairs++;
        if([0,2,4].every(k=>Math.min(a[k+1],b[k+1])-Math.max(a[k],b[k])>.001))
          errors.push(['interior overlap',q.s,q.z,i,j]);
      }
      r.prepareScenery(q.s,q.z,q.floor);
      for(const t of r.trunks){
        const key=t.s+':'+t.z;
        if(seen.has(key)||Math.hypot(delta(t.s-q.s),t.z-q.z)>40+t.top)continue;
        seen.add(key);
        outer:for(const v of t.build()){
          const n=Math.max(1,Math.ceil(Math.hypot(v.x,v.d,v.y)/.23));
          for(let j=0;j<=n;j++){
            const f=j/n,h=v.h+v.y*f,rad=v.r+v.dr*f;
            if(h<t.h+.10)continue;
            const s=v.s+v.x*f,z=v.z+v.d*f;
            const [a,b]=d.collideHouses(s,z,rad,h-rad,2*rad);
            if(Math.hypot(delta(s-a),z-b)>.001){
              hits.push([t.s,t.z,s,z,h,rad]);
              break outer;
            }
          }
        }
      }
    }
    return {rooms:houses.length,plants:seen.size,fittings,roomPairs,hits,errors};
  });
  console.log(result);
  assert.ok(result.rooms&&result.plants&&result.fittings&&result.roomPairs);
  assert.deepEqual(result.hits,[]);
  assert.deepEqual(result.errors,[]);
}finally{await browser.close();}
