// Drive the real foot controller across the lower passages and up the
// nursery without teleporting between samples. Capture actual UI at rest.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {vaultWater,gallery,stream,crossings,balcony,hollow,returnPool,garden,vault,keels,ice,orchard,springs,flowLine,tarns,divideLine,snowPass} from '../src/ring/formations.ts';
const out=process.argv[2]||'captures/wonders';mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1152,height:704}}),issues=[];
p.on('pageerror',e=>issues.push(e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))issues.push(m.text().slice(0,260))});
const frames=n=>p.evaluate(n=>new Promise(done=>{function tick(){if(--n<=0)done();else requestAnimationFrame(tick);}requestAnimationFrame(tick);}),n);
const photo=async name=>{await frames(16);await p.screenshot({path:out+'/'+name+'.png'});};
const route=(p,curve,x,w)=>Array.from({length:1+Math.round(w/2)},(_,i)=>[p.s+x+2*i,p.z+curve(x+2*i)]);
const climb=route(garden,()=>0,-314,310),tunnel=route(vault,gallery,-208,412),swim=route(vault,stream,-147,294);
const shelf=route(vault,balcony,-154,160),loop=route(vault,hollow,15,134),siphon=route(vault,returnPool,26,116);
const transverse=(p,fn,z,d)=>Array.from({length:1+Math.round(d/2)},(_,i)=>[p.s+fn(z+2*i),p.z+z+2*i]);
const crosscuts=crossings.map(({line:joint,start:a,end:b},k)=>{
  // Walk to the actual banks at the two ends, not through a guessed
  // straight line between the passages.
  const n=Math.ceil((b-a)/1.35);
  return ['crosscut-'+k,Array.from({length:n+1},(_,i)=>{
    const z=a+(b-a)*i/n;return [vault.s+joint(z),vault.z+z];
  })];
});
const ridges=transverse(keels,z=>-.46*z-53*Math.sin(z/82),-221,440);
const levee=transverse(orchard,z=>-133-z*.43,-160,320);
const firn=route(ice,x=>flowLine(x)+71,-224,448);
// One continuous crossing from the neck of the paired lakes past the
// old spillway to the last crack. No reset at either change of section.
const neck=transverse(tarns,divideLine,-120,244).reverse();
const [passS,passZ]=neck[neck.length-1];
const rise=route({s:0,z:0},s=>s>=10400?snowPass(s):
  passZ+(snowPass(10400)-passZ)*(s-passS)/(10400-passS),Math.ceil(passS/2)*2,ice.s-224-Math.ceil(passS/2)*2);
firn.unshift(...neck,...rise.slice(0,-1));
const sinter=route(springs,x=>63-.26*x,-155,308);
try{
  await p.goto(pathToFileURL(process.argv[3]||'Ringworld.html').href);
  await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');await frames(6);
  for(const [name,points] of [['causeway',climb],['gallery',tunnel],['balcony',shelf],['alcove',loop],['siphon',siphon],['underground-water',swim],...crosscuts,['ridges',ridges],['levee',levee],['firn',firn],['sinter',sinter]]){
    const inspect=async (begin,end,reset)=>p.evaluate(({points,begin,end,reset,firn,dive})=>{
      const d=__dbg,pl=d.player(),st=pl.st,rs=d.RS;
      const [s,z]=points[begin],under=rs.groundAt(s,z);
      if(reset){
        pl.resetMotion();Object.assign(st,{s,z,h:under,yaw:0,mode:'ground'});
        d.sky(-.58);
      }
      let min=Infinity,max=-Infinity,air=0,swimming=0,bad=0,first;
      for(let i=begin;i<=end;i++){
        const [s,z]=points[i];
        let n=0;
        for(;n<250&&Math.hypot(s-st.s,z-st.z)>.27;n++){
          const yaw=Math.atan2(z-st.z,s-st.s);
          const depth=dive&&s>3059&&s<3121?3.45:0;
          const down=dive&&st.submerged<depth-.09;
          pl.update(1/60,{moveX:0,moveY:1,camYaw:yaw,sprint:false,walk:firn,
            jump:dive&&st.submerged>depth+.19,jumpPressed:false,down,downPressed:down});
          min=Math.min(min,st.h);max=Math.max(max,st.h);
          if(st.mode==='air')air++;
          if(st.mode==='swim')swimming++;
          if(rs.masonry.eyeGap(st.s,st.z,st.h+1.66,.07)<0){
            bad++;first??=[st.s,st.z,st.h];
          }
        }
        if(n===250)return {fail:{i,s,z,position:[st.s,st.z,st.h],mode:st.mode}};
      }
      const [u,v]=points[Math.min(points.length-1,end+4)];
      Object.assign(d.orbit,{yaw:Math.atan2(v-st.z,u-st.s),pitch:.083});
      return {min,max,air,swimming,bad,first,at:[st.s,st.z,st.h]};
    },{points,begin,end,reset,firn:name==='firn',dive:name==='siphon'});
    const stop=name==='causeway'?78:Math.floor(points.length*.42);
    const check=(r)=>{console.log(name,JSON.stringify(r));assert(!r.fail);assert.equal(r.bad,0);if(name!=='underground-water'&&name!=='siphon'&&!name.startsWith('crosscut'))assert.equal(r.swimming,0);};
    check(await inspect(0,stop,true));
    if(name==='sinter')await p.evaluate(()=>Object.assign(__dbg.orbit,{yaw:-1.42,pitch:-.06}));
    await photo(name);
    const end=await inspect(stop,points.length-1,false);
    check(end);
    if(name==='causeway'){
      assert(Math.abs(end.at[2]-110)<.04);
      await p.evaluate(()=>{__dbg.orbit.yaw=0;__dbg.orbit.pitch=-.15;__dbg.save();});
      await photo('nursery');
      await p.reload();await p.waitForFunction(()=>window.__dbg?.ready,null,{timeout:90000});await p.click('#begin');await frames(12);
      assert(Math.abs(await p.evaluate(()=>__dbg.player().st.h)-110)<.04,'kept upper support after reload');
    }
    if(name==='underground-water')assert(end.swimming>1000);
    if(name==='siphon')assert(end.swimming>500&&end.min<vaultWater-4&&end.max>vaultWater-2);
    if(name==='balcony')assert(end.max>vaultWater+9.5);
    if(name.startsWith('crosscut'))assert(end.swimming>0,'did not enter the stream');
    points.reverse();
    check(await inspect(0,points.length-1,false));
  }
  const home=await p.evaluate(({s,z})=>{
    const d=__dbg,pl=d.player();pl.resetMotion();
    Object.assign(pl.st,{s,z,h:d.RS.groundAt(s,z),mode:'ground',yaw:0});
    Object.assign(d.orbit,{yaw:0,pitch:.21});return pl.st.h;
  },{s:vault.s+49,z:vault.z+gallery(49)});
  await frames(10);await p.keyboard.press('f');await p.keyboard.down('Space');
  await p.waitForFunction(h=>__dbg.player().st.h>h+.47,home,{timeout:4500});await frames(75);
  await p.keyboard.up('Space');
  const contact=await p.evaluate(()=>{
    const d=__dbg,q=d.player().st,roof=d.RS.masonry.strata[0].at(q.s,q.z);
    return {feet:q.h,head:q.h+1.83,soffit:roof.low,view:d.cam.h};
  });
  console.log('Cave ascent',contact);
  assert(contact.head<=contact.soffit+.01&&contact.head>contact.soffit-.41&&contact.view<contact.soffit);
  await p.keyboard.press('f');await p.waitForFunction(()=>__dbg.player().st.mode==='ground',null,{timeout:6500});
  const crystal=await p.evaluate(level=>{
    const d=__dbg,pl=d.player(),st=pl.st;
    for(const q of d.RS.masonry.chimes)for(let i=0;i<24;i++){
      const yaw=i*Math.PI/12,s=q.s-Math.cos(yaw)*(1.72+q.r),z=q.z-Math.sin(yaw)*(1.72+q.r);
      const h=d.RS.groundAt(s,z);
      if(h<level+1||Math.abs(q.h-h-1.4)>1.1||d.RS.masonry.eyeGap(s,z,h+1,.4)<0)continue;
      pl.resetMotion();Object.assign(st,{s,z,h,yaw,mode:'ground'});
      Object.assign(d.orbit,{yaw,pitch:Math.atan2(q.h-h-1.59,1.72+q.r)});
      if(d.action()?.crystal===q)return q;
    }
  },vaultWater);
  assert(crystal);
  await frames(14);
  console.log('Chime:',crystal,await p.evaluate(()=>__dbg.action()?.label));
  assert.equal(await p.evaluate(()=>__dbg.action()?.label),'Sound crystal');
  const before=await p.screenshot({path:out+'/silent.png'});
  await p.keyboard.press('e');await frames(12);
  const after=await p.screenshot({path:out+'/answer.png'});
  assert(!after.equals(before));
  assert.deepEqual(issues,[]);
}finally{await b.close();}
