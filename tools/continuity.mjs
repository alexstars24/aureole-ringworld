// node tools/continuity.mjs Ringworld.html /tmp/ring-travel
// Same sun, animation time and eye on the return. Capture consecutive
// views in the actual renderer, not isolated reloads at each cut.
import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import {captureFrame} from './capture-frame.mjs';
import {bridgeTop} from '../src/ring/strata.ts';
import {garden} from '../src/ring/formations.ts';
const out=process.argv[3]||'captures/continuity',n=Number(process.env.STEPS||16);
mkdirSync(out,{recursive:true});
const bridge=(start,dir=1)=>t=>{
  const x=start+dir*6*t;
  return [garden.s+x,garden.z+.41*Math.sin(t*3),bridgeTop(x)+1.69,
    (dir>0?0:180)+11*Math.sin(t*4),-27+9*t,true];
};
const paths={
  wheat:t=>[3702+16*t,-710+3*t,1.67,-8+16*t,-21],
  cropRise:t=>[3706+16*t,-710,2+82*t*t,1,-39-36*t],
  shoots:t=>[3537+13*t,-546+8*t,1.7+5*t,35,-31-15*t],
  margin:t=>[3710+28*t,-710+38*t,72-61*t,20,-54],
  approach:bridge(-299),boards:bridge(-195),landing:bridge(-76,-1),
  quay:t=>[12660,-33.8+3*t,174.6+1.5*t,90+12*t,-19,true],
  meadow:t=>[4935+5*t,-151+4*t,1.7,41+12*t,-54+23*t],
  grove:t=>[6356.56+6*t,-130.285,1.59,12*t,-37+13*t],
  hill:t=>[10863+7*t,-415+3*t,1.69,27-21*t,-44+19*t],
  verge:t=>[9600+26*t,953-20*t,365-65*t,-28,-34],
  dunes:t=>[15420-38*t,644-17*t,92-38*t,-159,-25],
  rise:t=>[4935+4*t,-151,1.7+180*t*t,41,-42],
  valley:t=>[10843+22*t,-467+18*t,39+54*t,37,-24],
  lip:t=>[garden.s-80+8*t,garden.z+.61,111.67,4-9*t,-31,true],
  sand:t=>[14444+38*t,834+3*t,1.7,-8+25*t,-39+18*t],
  lee:t=>[11538+52*t,290,17-15*t,11,-42],
  wash:t=>[15924+41*t,914,2+31*t,-29,-40],
  scrub:t=>[10140+12*t,956-4*t,1.74,13-41*t,-32],
  edge:t=>[10048+120*t,917-39*t,42-37*t,26,-35],
  estuary:t=>[16462+5*t,5+6*t,147.7+3*t,185-26*t,-24,true],
  marsh:t=>[3510+9*t,-143,1.72,-13+23*t,-35]
};
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
try{
  const p=await b.newPage({viewport:{width:800,height:500}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GPUValidationError/.test(m.text()))errors.push(m.text().slice(0,250));});
  await p.goto(pathToFileURL(process.argv[2]||'Ringworld.html').href+'?manual');
  await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:120000});
  await p.evaluate(()=>__dbg.fixScale(1));
  // Straddle old and new survey boundaries. The adjacent equal-length
  // steps measure the motion that is expected without a cut.
  if(process.env.PROBE)for(const [s,z,h,y,pitch,axis] of [
    ...[30,50.5,70.5,90.5,110.5,130.5,150.5,170.5,190.5,50,70,90,110,130,150,170,190,210,230,250,270,290].map(h=>[4935,-151,h,41,-32,2]),
    ...[4930,4930.5,4950,4950.5,6350,6350.5,6370,6370.5,10850,10850.5].map(s=>[s,s>9000?-415:-130,4,21,-18,0])
  ]){
    let prev;const counts=[];
    for(const offset of [-.006,-.002,.002,.006]){
      const xyz=[s,z,h];xyz[axis]+=offset;
      await p.evaluate(([s,z,h,y,pitch,axis,origin])=>{
        const d=__dbg;d.setSky(d.skyFor(origin,-.56));d.setView(s,z,h,y,pitch);
        if(axis===2)d.setHeight(h);
      },[...xyz,y,pitch,axis,s]);
      const rgb=await sharp(await captureFrame(p,prev?1:4,10)).removeAlpha().raw().toBuffer();
      if(prev){
        let changed=0;
        for(let k=0;k<rgb.length;k+=3)if(Math.abs(rgb[k+1]-prev[k+1])>32)changed++;
        counts.push(changed);
      }
      prev=rgb;
    }
    console.log('probe',s,h,...counts);
    if(errors.length)throw Error(errors.slice(0,3).join('\n'));
  }
  for(const [name,route] of Object.entries(paths)){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(name))continue;
    const path=out+'/'+name;
    mkdirSync(path,{recursive:true});
    const sky=route(0)[0],forward=[];
    let worst=0,changed=0,previous,peak=0,at=0;
    for(let i=0;i<=2*n;i++){
      const j=i<=n?i:2*n-i;
      await p.evaluate(([s,z,h,y,a,abs,origin])=>{
        const d=__dbg;d.setSky(d.skyFor(origin,-.56));d.setView(s,z,h,y,a);
        if(abs)d.setHeight(h);
      },[...route(j/n).slice(0,5),!!route(j/n)[5],sky]);
      const png=await captureFrame(p,i?Number(process.env.HOLD||1):5,10);
      const rgb=await sharp(png).removeAlpha().raw().toBuffer();
      if(i<=n){
        forward.push(rgb);
        if(previous){
          let sum=0;
          for(let k=0;k<rgb.length;k++)sum+=Math.abs(rgb[k]-previous[k]);
          if(sum>peak){peak=sum;at=i;}
        }
        previous=rgb;
        writeFileSync(path+'/'+j+'.png',png);
      }else{
        const ref=forward[j];
        let delta=0;
        for(let k=0;k<rgb.length;k+=3){
          const d=Math.max(Math.abs(ref[k]-rgb[k]),Math.abs(ref[k+1]-rgb[k+1]),Math.abs(ref[k+2]-rgb[k+2]));
          if(d>12)delta++;
          worst=Math.max(worst,d);
        }
        if(delta>changed&&process.env.DIFF){
          writeFileSync(path+'/return.png',png);
          writeFileSync(path+'/diff.png',await sharp(Buffer.from(rgb.map((v,i)=>Math.min(255,Math.abs(v-ref[i])*8))),
            {raw:{width:800,height:500,channels:3}}).png().toBuffer());
          console.log(name,'return at',j,'pixels',delta);
        }
        changed=Math.max(changed,delta);
      }
    }
    console.log(name,'peak adjacent mean', (peak/previous.length).toFixed(2),'step',at,'max return delta',worst,'return pixels >12',changed);
    if(errors.length)throw Error(errors.slice(0,3).join('\n'));
  }
  if(process.env.WALK){
    // Send real movement through the controller and collision resolver.
    // Capture routes above separately so prints do not alter the return.
    const result=await p.evaluate(async ({s,z})=>{
      const d=__dbg,player=d.player(),log=[];
      d.setFree(false);d.controls.opts.firstPerson=true;
      for(const dir of [1,-1]){
        const x=s+(dir===1?-297:-73),yaw=dir===1?0:Math.PI;
        player.resetMotion();
        Object.assign(player.st,{s:x,z,h:dir===1?54.15:110,yaw,mode:'ground'});
        Object.assign(d.orbit,{yaw,pitch:-.32,dist:4.8});
        d.controls.keyboard('KeyW',true);
        let drop=0,away=0,steps=0;
        for(;steps<7200&&dir*(player.st.s-x)<223;steps++){
          const prev=player.st.h;
          d.stepPlayer(1/60);
          drop=Math.max(drop,Math.abs(prev-player.st.h));
          away=Math.max(away,Math.abs(player.st.z-z));
          if(steps%120===0)await d.renderShot(1,10+steps/60);
        }
        d.controls.keyboard('KeyW',false);
        log.push({dir,steps,metres:dir*(player.st.s-x),height:player.st.h,drop,away});
      }
      return log;
    },garden);
    console.log('walk',JSON.stringify(result));
    if(result.some(r=>!(r.metres>=223&&r.drop<.42&&r.away<1)))throw Error('Interrupted crossing');
    if(errors.length)throw Error(errors.slice(0,3).join('\n'));
  }
}finally{await b.close()}
