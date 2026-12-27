// The same landmarks from a retreat and a return. Hold the sun relative to
// the subject, not the eye. Record the real submitted cuts and screen images.
import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {stripToWorld as W, R, skyFor} from '../src/ring/const.ts';
import {roadAt} from '../src/ring/trails.ts';
import {REGION_LEN} from '../src/ring/regions.ts';
import sharp from 'sharp';
import {VANTAGES} from './vantages.mjs';
import assert from 'node:assert/strict';
const out=process.argv[2]||'captures/distance';mkdirSync(out,{recursive:true});
const sites=[
  // name, subject s,z,h, side of approach along the ring, lateral drift, height gain per metre, sun
  ['well',14680,746,278,-1,-.23,.45,-.64],
  ['sand',14369,684,299,1,-.08,.28,.55],
  ['ice',11022,-934,348,1,.28,.49,.68],
  ['bed',5760,792,114,-1,-.39,.25,-.51],
  ['oculus',11040,420,587,-1,-.43,.21,-.69],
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
async function residual(png,left,top,width,height){
  const img=sharp(png).extract({left,top,width,height}).greyscale();
  const src=await img.clone().raw().toBuffer(),mean=await img.blur(2.2).raw().toBuffer();
  return Float32Array.from(src,(v,i)=>v-mean[i]);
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
    const fine=await residual(png,384,240,384,224);
    const {peak:repeat,dx:lag}=repetition(fine,384,224,[[1,0]]);
    const rms=Math.sqrt(fine.reduce((a,b)=>a+b*b,0)/fine.length);
    const lower=await residual(png,140,404,872,286);
    const c=Math.SQRT1_2;
    const floor=repetition(lower.map(v=>Math.min(6,Math.max(-6,v))),872,286,[[1,0],[0,1],[c,c],[c,-c]]);
    const sample={height,lens,lag,repeat,rms:+rms.toFixed(3),floor};
    samples.push(sample);console.log('grain',sample);
  }
  return samples;
}
// Texture has to survive loss of the individual blades, grains and flakes.
// Take the lower quartile across small patches; clip outliers so isolated
// rocks, trees or cast shadows cannot stand in for a whole material.
async function frequencies(frame,area={left:384,top:232,width:384,height:240}){
  const {width,height}=area;
  const base=sharp(frame).extract(area).greyscale();
  const [src,small,big]=await Promise.all([base.clone(),base.clone().blur(2),base.blur(8)].map(s=>s.raw().toBuffer()));
  const measure=(a,b)=>{
    const cells=[];
    for(let y=0;y<=height-24;y+=24)for(let x=0;x<=width-24;x+=24){
      let sum=0;
      for(let j=y;j<y+24;j++)for(let i=x;i<x+24;i++){
        const id=j*width+i;
        sum+=Math.min(100,(a[id]-b[id])**2);
      }
      cells.push(Math.sqrt(sum/(24*24)));
    }
    return +cells.sort((a,b)=>a-b)[Math.floor(cells.length/4)].toFixed(2);
  };
  return {fine:measure(src,small),middle:measure(small,big)};
}

// Fine contrast alone admitted fields of yellow islands and grey sand.
// Compare whole stands at a fixed sun. Use the less colourful tenth of
// the field as well as the centre so a few bright cells can't rescue it.
async function country(frame,land,label,height){
  const width=680,heightPx=450,left=236,top=118;
  const tiles=await sharp(frame).extract({left,top,width,height:heightPx})
    .resize(17,9,{fit:'fill'}).removeAlpha().raw().toBuffer();
  const colour=[];
  for(let i=0;i<tiles.length;i+=3)
    colour.push(land==='straw'||land==='wash'?tiles[i]-tiles[i+1]:tiles[i+1]-tiles[i+(land==='grass'?0:2)]);
  colour.sort((a,b)=>a-b);
  const tenth=colour[15],median=colour[76];
  if(land==='grass')assert(tenth>12,label+' lost green cover');
  // Live shrubs legitimately occupy some tiles in the wash. Check
  // their surroundings against the dry control too (below).
  else if(land==='wash')assert(tenth>12&&median>20,label+' lost the dry bed');
  else if(land==='straw')assert(tenth>10&&tenth>median*.65,label+' lost the standing gold');
  else assert(tenth>30&&tenth>median*.78,label+' lost the warm sand mantle');
  if(height!==104)return {tenth,median};

  // Scan oblique rows too. A field can pass the sand checks and repeat
  // on a different axis only under the sward.
  const residuals=await residual(frame,left,top,width,heightPx);
  const directions=Array.from({length:12},(_,i)=>{
    const a=(i-5)*Math.PI/12;
    return [Math.cos(a),Math.sin(a)];
  });
  const grid=repetition(residuals.map(x=>Math.min(6,Math.max(-6,x))),width,heightPx,directions);
  assert(grid.peak<.08,label+' has a regular grid '+JSON.stringify(grid));
  return {tenth,median,grid};
}

// Look along a slip face. A pair of depth taps measuring unequal lengths
// on the same plane used to leave parallel dark strokes at grazing angles.
async function grazing(p){
  for(const sun of [.73,-.64]){
    await p.evaluate(async sun=>{
      const d=__dbg,c=d.RS.camera;
      d.fixScale(1);d.setSky(d.skyFor(14301,sun));
      d.setView(14301,630,0,70,-26);d.setHeight(300.89);
      c.fov=62;c.updateProjectionMatrix();d.hero().group.visible=false;
      await d.renderShot(6,36);
    },sun);
    const frame=await p.screenshot({path:out+'/slope-'+sun+'.png'});
    const pixels=await residual(frame,0,0,1152,704);
    let total=0,dark=0;
    for(let x=150;x<928;x++){
      const y=Math.round(555-.546*x);
      for(let j=y-32;j<=y+32;j++){
        if(pixels[j*1152+x]<-6)dark++;
        total++;
      }
    }
    console.log('grazing',sun,{dark,total});
    assert(dark<total*.036,'Striping on a smooth slip face');
  }
}

// Grain can pass its lower limits while the whole field looks stained.
// Measure the tree-free foreground, filtering out blades and the broad
// fall of light over the hill. Keep this independent of the detail floor.
async function pasture(p){
  const view=VANTAGES.find(v=>v.name==='open-downs');
  await p.evaluate(`(async()=>{${view.code}
    d.fixScale(1);d.RS.camera.fov=62;d.RS.camera.updateProjectionMatrix();
    d.hero().group.visible=false;await d.renderShot(6,18);
  })()`);
  const frame=await p.screenshot({path:out+'/open-downs.png'});
  const turf=sharp(frame).extract({left:237,top:508,width:648,height:178}).greyscale();
  const [near,far]=await Promise.all([8,49].map(r=>turf.clone().blur(r).raw().toBuffer()));
  const rms=Math.sqrt(near.reduce((sum,v,i)=>sum+(v-far[i])**2,0)/near.length);
  console.log('open-downs mid-scale contrast',rms.toFixed(2));
  assert(rms<2.85,'Broad patches returned beneath the grass');

  // The enclosed low ground is below the nearest river but not
  // flooded. Compare that pocket with its shoulders in the same shot.
  const divide=VANTAGES.find(v=>v.name==='pasture-line');
  await p.evaluate(`(async()=>{${divide.code}
    d.fixScale(1);d.RS.camera.fov=62;d.RS.camera.updateProjectionMatrix();
    d.hero().group.visible=false;await d.renderShot(6,18);
  })()`);
  const slope=await p.screenshot({path:out+'/pasture-line.png'});
  const cells=await sharp(slope).extract({left:133,top:466,width:420,height:132})
    .resize(10,3,{fit:'fill'}).removeAlpha().raw().toBuffer();
  const growth=Array.from({length:30},(_,i)=>cells[3*i+1]-cells[3*i]).sort((a,b)=>a-b);
  console.log('dry hollow',growth[2],growth[15]);
  assert(growth[2]>growth[15]*.55&&growth[15]>12,'The uphill river stripped an inland hollow');

  // The slope can stay green while losing all the small clumps to
  // a mottled wash. Compare two tree-free windows on opposite sides
  // of the grove. Blur only the diagnostic copies, never the render.
  for(const [left,top,width,height] of [[235,465,151,119],[665,530,160,134]]){
    const patch=sharp(slope).extract({left,top,width,height}).greyscale();
    const [raw,soft,small,large]=await Promise.all([0,2,7,28].map(r=>
      (r?patch.clone().blur(r):patch.clone()).raw().toBuffer()));
    const contrast=(a,b)=>Math.sqrt(a.reduce((sum,x,i)=>sum+(x-b[i])**2,0)/a.length);
    const clumps=contrast(raw,soft),pools=contrast(small,large);
    console.log('pasture-line',left,'clumps',clumps.toFixed(2),'pools',pools.toFixed(2));
    assert(clumps>1&&clumps<3&&pools<1.6,'Check pasture grain and broad shading at '+left);
  }

}

// Beyond the blade cuts the two depth-writing grass sheets, not the
// retired oversized crest mesh, must still distinguish pasture from soil.
async function swardSignal(p,frame){
  const saved=await p.evaluate(()=>{
    const grass=__dbg.RS.scene.children.filter(o=>o.name==='Grass understorey');
    return grass.map(o=>o.layers.mask);
  });
  assert.equal(saved.length,2,'Missing near or distant sward');
  const strip=img=>sharp(img).extract({left:376,top:202,width:400,height:300}).removeAlpha().raw().toBuffer();
  let bare;
  try{
    await p.evaluate(async()=>{
      for(const o of __dbg.RS.scene.children)if(o.name==='Grass understorey')o.layers.disableAll();
      await __dbg.renderShot(5,18);
    });
    bare=await p.screenshot();
  }finally{
    await p.evaluate(masks=>{
      const grass=__dbg.RS.scene.children.filter(o=>o.name==='Grass understorey');
      grass.forEach((o,i)=>o.layers.mask=masks[i]);
    },saved);
  }
  const [a,b]=await Promise.all([strip(frame),strip(bare)]);
  let changed=0;
  for(let j=0;j<a.length;j+=3)if(Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))>3)changed++;
  return +(changed/1200).toFixed(1);
}

async function materials(p){
  await p.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
  const rows=[],missing=[];
  // Both seasonal beds and high ground carry dry grass, not green soil.
  const gold=new Map();
  for(const [land,s,z,light] of [['sand',15183,664,.61],['crest',14260,644,-.69],['snow',10427,-861,-.59],['grass',9200,845,.83],['straw',11068,892,.83],['wash',10650,790,.83]]){
    for(const [height,fov,scale=1] of [[42,60],[104,60],[252,60],[555,60],[870,60],[555,24],[555,60,.65]]){
      const label=land+'-'+height+'-'+fov+(scale===1?'':'-reduced');
      const stones=await p.evaluate(async({s,z,light,height,fov,scale})=>{
        const d=window.__dbg,c=d.RS.camera;
        d.fixScale(scale);d.setSky(d.skyFor(s,light));d.setView(s,z,height,0,-89.98);
        c.fov=fov;c.updateProjectionMatrix();d.hero().group.visible=false;
        await d.renderShot(5,18);
        let stones=0;
        d.RS.scene.traverseVisible(o=>{
          if(o.geometry?.attributes.ri&&c.layers.test(o.layers))stones+=o.geometry.instanceCount;
        });
        return stones;
      },{s,z,light,height,fov,scale});
      if(land==='sand'){
        if(height===42)assert(stones>0,'Missing nearby stones');
        if(height>=555)assert.equal(stones,0,'Ground scatter followed the aerial camera');
      }
      const frame=await p.screenshot({path:out+'/surface-'+label+'.png'});
      const whole=['sand','grass','straw','wash'].includes(land)&&fov===60&&scale===1&&[104,252,555].includes(height)
        ?await country(frame,land,label,height):undefined;
      if(whole&&land==='straw')gold.set(height,whole);
      if(whole&&land==='wash'){
        const dry=gold.get(height);
        console.log('ridge / wash',height,dry.tenth,dry.median,whole.tenth,whole.median);
        assert(whole.median>=dry.median*.78,label+' green substrate in seasonal drainage');
      }
      const sward=(land==='grass'||land==='straw')&&fov===60&&scale===1&&height>=104
        ?await swardSignal(p,frame):undefined;
      if(sward!==undefined){
        console.log('sward signal',label,sward);
        if(sward<23)missing.push(label+' swards');
      }
      const row={label,...await frequencies(frame),whole,sward};
      // A loose floor, not a target for maximising high-frequency noise.
      // The centre of these frames is land even at the widest lens.
      const limit=scale*(land==='snow'?1.62:(land==='grass'||land==='straw'||land==='wash')?2.26:1);
      if(!(row.fine>limit&&row.middle>limit))missing.push(label);
      rows.push(row);console.log(label,row.fine,row.middle);
    }
  }
  assert.deepEqual(missing,[],'Lost surface detail: '+missing.join(', '));
  return rows;
}

// Hold a small patch in the centre of a diagnostic long lens. Test
// the material, not the edge of its silhouette. Normal lenses are
// covered in the main circuit; these are NOT player zoom settings.
async function buildings(p){
  const walls=await patches(p,[
    ['oak',7779.24,-360,104.64,-.046,1,.155,-.58],
    ['slate',7787.1,-369,105.58,1,1,.75,.46],
    ['stone',12719,14.63,313.77,-1,.13,.48,-.55],
  ],[[6,48],[21,52],[53,31],[110,14],[222,8],[362,5],[110,14]]);
  const roof=await patches(p,[['sod',7798.1,-328.44,94.75,-.046,1,.44,-.58]],
    [[3,62],[21,33],[110,8],[222,4],[362,2.5],[110,8]]);
  return [...walls,...roof];
}
async function woodland(p){
  // A single exposed tree on the plain. It is particularly easy to
  // mistake the changing background for detail on the stem itself.
  // The high angle crosses a low branch before it reaches the bole.
  // Aim the rind probe below the branch; keep the crown angle unchanged.
  const tree=(name,h)=>[name,9394.67,861.15,h,-1,-.13,name==='rind'?.036:.156,.76];
  const stem=await patches(p,[tree('rind',122.75)],
    [[2,62],[32,7],[82,3],[155,1.8],[238,1.25],[313,1],[438,.8],[82,3]],.7);
  const crown=await patches(p,[tree('crown',129.24)],
    [[12,55],[44,16],[136,5.1],[239,3],[313,2.4],[438,1.9],[136,5.1]]);
  const cap=await patches(p,[['rim',6531.33,-147.15,58.71,-1,-.07,.413,.59]],
    [[26,62],[82,19],[456,3.6],[935,1.76],[82,19]]);
  return [...stem,...crown,...cap];
}
async function patches(p,sites,lenses,minimum=1.45){
  const rows=[],rect={left:552,top:328,width:48,height:48};
  const revisit=lenses.at(-1)[0];
  for(const [name,s,z,h,ds,dz,dh,sun] of sites){
    const length=Math.hypot(ds,dz,dh);
    let reference;
    for(const [distance,fov] of lenses){
      const q=distance/length,x=s+ds*q,y=h+dh*q,t=z+dz*q;
      const back=distance===revisit&&reference;
      const label=name+'-'+distance+'-'+fov+(back?'-return':'');
      await p.evaluate(async({x,t,y,pos,aim,up,phi,fov})=>{
        const d=window.__dbg,c=d.RS.camera;
        d.fixScale(1);d.setSky(phi);d.setView(x,t,0,0,0);d.setHeight(y);
        d.setWorldCam(pos,aim,up);c.fov=fov;c.updateProjectionMatrix();
        d.hero().group.visible=false;await d.renderShot(5,18);
      },{x,t,y,pos:W(x,y,t),aim:W(s,h,z),up:[-Math.sin(x/R),Math.cos(x/R),0],phi:skyFor(s,sun),fov});
      const png=await p.screenshot({path:out+'/cut-'+label+'.png'});
      const row={label,...await frequencies(png,rect)};
      if(distance===revisit){
        const spot=await sharp(png).extract(rect).greyscale().raw().toBuffer();
        if(back){
          row.delta=spot.reduce((total,v,i)=>total+Math.abs(v-reference[i]),0)/spot.length;
          assert(row.delta<1,label+' changed on returning');
        }
        reference=spot;
      }
      console.log(label,row.fine,row.middle);
      assert(row.fine>minimum&&row.middle>1.15,label+' lost local structure');
      rows.push(row);
    }
  }
  return rows;
}

// Looking straight down, the join runs along row 352. At the specular
// angle it crosses column 576. Compare to edges in the same material.
function edgeContrast(raw,lo,hi,column){
  const at=(i,j,k)=>raw[3*(column?i*1152+j:j*1152+i)+k];
  const line=j=>{
    let sum=0;
    for(let i=lo;i<hi;i++)for(let k=0;k<3;k++)sum+=Math.abs(at(i,j+1,k)-at(i,j-1,k));
    return sum/(3*(hi-lo));
  };
  const centre=column?576:352;
  const scores=Array.from({length:100},(_,i)=>line(centre-50+i));
  const join=(scores[49]+scores[50])/2;
  const background=scores.sort((a,b)=>a-b)[50];
  return {join:+join.toFixed(2),background:+background.toFixed(2)};
}
async function checkCircuit(p){
  const capture=async(name,s,z,h,sun,yaw=0,pitch=-90,fov=62)=>{
    await p.evaluate(async({s,z,h,sun,yaw,pitch,fov})=>{
      const d=window.__dbg,c=d.RS.camera;
      d.fixScale(1);d.setSky(d.skyFor(s,sun));d.setView(s,z,0,yaw,pitch);d.setHeight(h);
      c.fov=fov;c.updateProjectionMatrix();d.hero().group.visible=false;
      await d.renderShot(6,36);
    },{s,z,h,sun,yaw,pitch,fov});
    return p.screenshot({path:out+'/circuit-'+name+'.png'});
  };
  const rgb=png=>sharp(png).removeAlpha().raw().toBuffer();
  const check=async(name,a,b,...view)=>{
    const frame=await capture(name,...view);
    const {join,background}=edgeContrast(await rgb(frame),a,b,name==='glint');
    console.log('circuit',name,{join,background});
    assert(join<Math.max(1,background*1.95),name+' material discontinuity');
  };
  await check('pasture',90,1040,0,639,165,.55);
  await check('shore',138,219,0,389,35,.88);
  await check('glint',20,684,0,105,4,0,90,-54,25);
  const heights=[25,22,60,123,183,271,127,53];
  for(const [i,h] of heights.entries()){
    const s=i*REGION_LEN;
    await check('path-'+i,540,612,s,roadAt(s),h,.61);
  }
  const buds=await capture('flowers',85,-960,27,.61);
  const band=await residual(buds,140,130,872,286);
  const grid=repetition(band.map(v=>Math.min(6,Math.max(-6,v))),872,286,[[1,0],[0,1]]);
  console.log('flowers',grid);
  assert(grid.peak<.13,'Ground cover has settled into a grid');
  // Freeze the eye on one bank of zero. An invisible visitor on the
  // other bank should move the grass only when their feet reach it.
  const contact=async(key,height)=>{
    await p.evaluate(height=>{
      const {RS}=window.__dbg,s=.08,z=-650;
      RS.residents.visitor=height==null?null:{s,z,h:RS.groundAt(s,z)+height};
    },height);
    return rgb(await capture(key,23999.57,-650,8,.69,0,-70));
  };
  const delta=(a,b)=>a.reduce((count,x,i)=>count+Number(Math.abs(x-b[i])>18),0);
  const clear=await contact('clear',null);
  const above=delta(clear,await contact('aloft',2)),below=delta(clear,await contact('beneath',-2));
  const bend=delta(clear,await contact('brush',0)),left=delta(clear,await contact('return',null));
  console.log('brush',{above,below,bend,left});
  assert(bend>5000&&Math.max(above,below,left)<bend*.02,'Vegetation should follow the body only at ground height');
  const trial=async(dt)=>{
    await p.evaluate(dt=>window.__dbg.renderShot(5,36+dt),dt);
    return rgb(await p.screenshot());
  };
  const rest=await trial(3);
  await p.evaluate(()=>{for(const x of [23999.44,.05,.65])window.__dbg.RS.traces.tread(x,-650,0,1,36);});
  const first=delta(clear,await trial(0)),spring=delta(rest,await trial(3));
  console.log('trodden grass',{first,spring});
  assert(first>3200&&spring<first*.02,'Trodden shoots did not bend or recover');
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
          // Static cliff caps share the terrain vertex layout but have
          // no instances. Only count the live instanced terrain cuts.
          if(q.geometry?.isInstancedBufferGeometry&&q.geometry.attributes.tile&&!q.material.transparent)
            terrain+=q.geometry.instanceCount;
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
    await grazing(p);
    writeFileSync(out+'/grain.json',JSON.stringify(grain,null,2));
    assert(grain.every(q=>q.repeat<.11&&q.floor.peak<.08&&q.rms>.5),'Repeating or missing sand texture');
  }
  if(names.includes('plain')){
    await checkCircuit(p);
    await pasture(p);
  }
  if(['sand','ice','plain'].every(n=>names.includes(n))){
    writeFileSync(out+'/surfaces.json',JSON.stringify(await materials(p),null,2));
  }
  if(names.includes('wood')){
    writeFileSync(out+'/woodland.json',JSON.stringify(await woodland(p),null,2));
  }
  if(['city','wood'].every(n=>names.includes(n))){
    writeFileSync(out+'/buildings.json',JSON.stringify(await buildings(p),null,2));
  }
  writeFileSync(out+'/survey.json',JSON.stringify(stats,null,2));assert(stats.length);assert.deepEqual(errors,[]);
}finally{await browser.close()}
