// Compare vertical rendered triangles to the collision field. Then drive
// both sides of every room wall at shoulder spacing, including the jambs.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.argv[2]||'captures/walls';
mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--enable-gpu']});
try{
 const page=await b.newPage();
 await page.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href+'?manual');
 await page.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});
 const result=await page.evaluate(fast=>{
  const scene=__dbg.RS,all=scene.villages.flatMap(v=>v.houses).concat(scene.masonry.rooms);
  const R=24000/(2*Math.PI),gaps=[],breaches=[];
  let flexible=0,samples=0,tests=0,obstructed=0,recoveries=0;
  const strip=i=>i-24000*Math.round(i/24000);
  const wrap=i=>(i+24000)%24000;
  scene.scene.traverse(m=>{
    if(!m.geometry?.attributes.bmeta)return;
    const g=m.geometry,pos=g.attributes.position.array,idx=g.index.array;
    function local(i){
      const x=pos[i*3],y=pos[i*3+1];
      return [wrap(Math.atan2(x,-y)*R),pos[i*3+2],R-Math.hypot(x,y)];
    }
    for(let i=0;i<idx.length;i+=3){
      const a=local(idx[i]),b=local(idx[i+1]),c=local(idx[i+2]);
      const u=strip(b[0]-a[0]),v=b[1]-a[1],w=b[2]-a[2],e=strip(c[0]-a[0]),f=c[1]-a[1],k=c[2]-a[2];
      const nx=v*k-w*f,nz=w*e-u*k,area=Math.hypot(nx,nz)*.5;
      // Include narrow posts, lintels, fascia boards and projecting
      // stones. Walkable stair noses are support surfaces, not walls.
      const tall=Math.max(0,w,k)-Math.min(0,w,k);
      if(area<.004||Math.abs(u*f-e*v)>.01*area||tall<.078)continue;
      const s=wrap(a[0]+(u+e)/3),z=a[1]+(v+f)/3,h=a[2]+(w+k)/3;
      if(h<scene.groundAt(s,z)+.09)continue;
      const material=g.attributes.bcol.array[idx[i]*4+3];
      // SHOOT (ROOF + 48) is the soft growth above a solid planter
      // or turf roof. Report it separately; keep all rigid trim.
      if(material===50){flexible++;continue;}
      // Preserve the large-wall check even for new material codes.
      if(material===15||(material===31||material===61)&&(tall<1.6||area<1))continue;
      samples++;
      const [x,y]=__dbg.collideHouses(s,z,.35,h-.8);
      if(Math.hypot(strip(x-s),y-z)<.001)gaps.push([area,s,z,h,...a,...b,...c,material].map(x=>+x.toFixed(2)));
    }
  });
  for(const [id,q] of all.entries()){
    const sin=Math.sin(q.heading),cos=Math.cos(q.heading);
    for(const angle of [0,Math.PI/2,-Math.PI/2,Math.PI]){
      const a=Math.sin(angle),b=Math.cos(angle),half=(Math.abs(a)>.5?q.w:q.d)/2;
      const span=(Math.abs(a)>.5?q.d:q.w)/2;
      for(let t=-span+.42;t<span-.4;t+=.44){
        const fit=q.room.fit;
        if(angle===0&&Math.abs(t-(fit?.doorX??0))<(fit?.door??1.12)+.15)continue;
        if(q.round&&Math.abs(t)>.01&&Math.abs(t)>.7*span)continue;
        const depth=q.round?Math.sqrt(half*half-t*t):half;
        const normal=sin*a+cos*b,cross=sin*b-cos*a;
        // Start with a shoulder already overlapping the wall, as on
        // landing by a parapet. A second fixture can occupy that side;
        // only count starts with a stable, reachable recovery on it.
        for(const side of [-1,1]){
          const d=depth+(side>0?.06:-.21),h=q.floor+.01;
          const start=wrap(q.s+normal*d+cross*t),across=q.z+cross*d-normal*t;
          const project=(s,z)=>strip(s-q.s)*normal+(z-q.z)*cross-depth;
          const [x,y]=__dbg.collideHouses(start,across,.35,h);
          if(project(x,y)*side<.3||Math.hypot(strip(x-start),y-across)>.45)continue;
          const [u,v]=__dbg.collideHouses(x,y,.35,h);
          if(Math.hypot(strip(u-x),v-y)>.001)continue;
          const end=wrap(start-side*.23*normal+.07*cross),z=across-side*.23*cross-.07*normal;
          const [s1,z1]=__dbg.sweepWalls(__dbg.collideHouses,end,z,.35,h,start,across);
          recoveries++;
          if(project(s1,z1)*side<-.1)breaches.push([id,q.room.name,'overlap',angle,t,side,project(s1,z1)]);
        }
        for(const side of [-1,1])for(const bias of [-.42,0,.42]){
          let d=depth+side*.75,p=t-bias*.75;
          let start=wrap(q.s+normal*d+cross*p),across=q.z+cross*d-normal*p;
          const [a0,b0]=__dbg.collideHouses(start,across,.35,q.floor+.01);
          if(Math.hypot(strip(a0-start),b0-across)>.001){obstructed++;continue;}
          tests++;
          const stride=fast?1.5:.26;
          for(let j=0;j<(fast?1:8);j++){
            const s=wrap(q.s+normal*(d-side*stride)+cross*(p+bias*stride)),z=q.z+cross*(d-side*stride)-normal*(p+bias*stride);
            const [x,y]=__dbg.sweepWalls?__dbg.sweepWalls(__dbg.collideHouses,s,z,.35,q.floor+.01,start,across)
              :__dbg.collideHouses(s,z,.35,q.floor+.01);
            start=x;across=y;
            d=strip(x-q.s)*normal+(y-q.z)*cross;p=strip(x-q.s)*cross-(y-q.z)*normal;
            if(Math.abs(p)>span-.22||(!angle&&Math.abs(p-(fit?.doorX??0))<(fit?.door??1.12)))break;
            const diff=q.round?Math.hypot(d,p)-half:d-half;
            if(diff*side<-.1){breaches.push([id,q.room.name,angle,t,side,bias,d,p]);break;}
          }
        }
      }
    }
  }
  return {rooms:all.length,flexible,tests,samples,obstructed,recoveries,breaches,gaps:gaps.sort((a,b)=>b[0]-a[0])};
 },process.env.FAST==='1');
 writeFileSync(out+'/report.json',JSON.stringify(result));
 console.log(result.rooms,result.tests,result.samples,result.breaches.length,result.gaps.length,result.obstructed,result.recoveries);
 assert(result.recoveries>0);
 assert(result.tests>0&&result.samples>0);
 assert.equal(result.breaches.length,0);
 assert.equal(result.gaps.length,0);
}finally{await b.close();}
