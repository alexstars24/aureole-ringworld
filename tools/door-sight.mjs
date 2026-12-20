// A collision pass alone cannot tell whether an unregistered wall has
// been drawn through an open doorway. Trace the shipped masonry triangles
// at waist and eye height along the last steps across every threshold.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.argv[2]||'captures/sight';
mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--enable-gpu']});
try{
 const page=await b.newPage();
 await page.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');
 await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 const result=await page.evaluate(()=>{
  const scene=__dbg.RS,all=scene.villages.flatMap(v=>v.houses).concat(scene.masonry.rooms);
  const R=24000/(Math.PI*2),cuts=[],parts=[];
  scene.scene.traverse(m=>{if(m.geometry?.attributes.bmeta)parts.push(m.geometry);});
  let tests=0,boards=0;
  for(const [id,q] of all.entries()){
   const plan=q.room.fit,side=plan?.doorX??0,front=plan?.front??q.d/2;
   const f=q.heading,ca=Math.cos(f),sa=Math.sin(f);
   const z=q.z+front*sa-side*ca,s=q.s+front*ca+side*sa;
   // On the bridge a long stone chord used to breach the shop
   // planks. Compare actual triangles, not ideal collision heights.
   const depths=plan?.trade==='bridge'?[.42,.77,1.08]:[];
   const floors=depths.map(()=>[]);
   const C=Math.cos(s/R),S=Math.sin(s/R),X=(R-q.floor)*S,Y=-(R-q.floor)*C;
   for(const g of parts){
    const bb=g.boundingBox;
    if(X<bb.min.x-4||X>bb.max.x+4||Y<bb.min.y-4||Y>bb.max.y+4||z<bb.min.z-4||z>bb.max.z+4)continue;
    const pos=g.attributes.position.array,idx=g.index.array;
    function local(i){
      const x=pos[3*i]-X,y=pos[3*i+1]-Y,t=pos[3*i+2]-z,d=(x*C+y*S)*R/(R-q.floor);
      return [d*sa-t*ca,y*C-x*S,d*ca+t*sa];
    }
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2];
      if(Math.abs(pos[3*a+2]-z)>3&&Math.abs(pos[3*b+2]-z)>3&&Math.abs(pos[3*c+2]-z)>3){
        if((pos[3*a+2]-z)*(pos[3*b+2]-z)>0&&(pos[3*a+2]-z)*(pos[3*c+2]-z)>0)continue;
      }
      const [x,y,d]=local(a),[u,v,e]=local(b),[r,t,k]=local(c);
      if(depths.length&&Math.min(y,v,t)<.1&&Math.max(y,v,t)>-.15){
        const det=(u-x)*(k-d)-(r-x)*(e-d);
        if(Math.abs(det)>1e-7)for(const [j,depth] of depths.entries()){
          const l=(-x*(k-d)+(r-x)*(depth+d))/det;
          const m=(-(u-x)*(depth+d)+x*(e-d))/det;
          if(l<0||m<0||l+m>1)continue;
          const h=y+(v-y)*l+(t-y)*m;
          if(h>-.15&&h<.1)floors[j].push([h,g.attributes.bcol.array[a*4+3]]);
        }
      }
      if(Math.min(d,e,k)>1.22||Math.max(d,e,k)<-1||Math.min(x,u,r)>.3||Math.max(x,u,r)<-.3)continue;
      const det=(u-x)*(t-y)-(r-x)*(v-y);if(Math.abs(det)<.00001)continue;
      for(const up of [.94,1.58])for(const w of [0,.27,-.27]){
        tests++;
        const l=((w-x)*(t-y)-(r-x)*(up-y))/det,j=((u-x)*(up-y)-(v-y)*(w-x))/det;
        if(l<0||j<0||l+j>1)continue;
        const at=d+(e-d)*l+(k-d)*j;
        if(at>1.22||at< -1)continue;
        cuts.push({id,kind:plan?.trade??'hall',s:q.s,z:q.z,floor:q.floor,w,up,at:+at.toFixed(3),material:g.attributes.bcol.array[a*4+3]});
      }
    }
   }
   for(const layers of floors){
     const wood=Math.max(...layers.filter(([,m])=>m===6).map(([y])=>y));
     const stone=Math.max(...layers.filter(([,m])=>m===8).map(([y])=>y));
     if(!Number.isFinite(wood-stone)||wood-stone<.014)throw Error('Deck through boards: '+[id,wood,stone]);
     boards++;
   }
  }
  return {doors:all.length,parts:parts.length,tests,boards,cuts};
 });
 writeFileSync(out+'/sight.json',JSON.stringify(result));
 const {cuts,...stats}=result;
 console.log(stats,'cuts',cuts.length);console.table([...new Map(cuts.map(c=>[c.id,c])).values()].slice(0,25));
 assert(result.tests>0&&result.doors===480&&result.boards===72);assert.equal(cuts.length,0);
}finally{await b.close();}
