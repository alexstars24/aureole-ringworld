// Architectural plates in metres. Run node tools/bake/finishes.ts.
// The red/green components tilt the surface. Blue is the local value
// relative to its dye. The weather plate is three independent masks.
import sharp from 'sharp';
import { hash, mulberry, ss } from '../../src/ring/noise.ts';

const N=768,TAU=2*Math.PI;
const roll=(x:number,n=N)=>x-Math.floor(x/n)*n;
const at=(x:number,y:number)=>roll(x)+N*roll(y);
const field=()=>new Float32Array(N*N);
const byte=(x:number)=>Math.max(0,Math.min(255,Math.round(x)));
const rnd=(x:number,y:number,key:number)=>hash(x,y,key)/4294967296;
function noise(x:number,y:number,nx:number,ny:number,key:number){
  const u=x*nx/N,v=y*ny/N,i=Math.floor(u),j=Math.floor(v);
  const t=ss(0,1,u-i),q=ss(0,1,v-j);
  const value=(a:number,b:number)=>2*rnd(roll(a,nx),roll(b,ny),key)-1;
  return (value(i,j)*(1-t)+value(i+1,j)*t)*(1-q)
    +(value(i,j+1)*(1-t)+value(i+1,j+1)*t)*q;
}
async function save(name:string,pixels:Buffer){
  // Surface.decode inverts the vertical axis. Author v upwards here.
  const out=await sharp(pixels,{raw:{width:N,height:N,channels:3}}).flip()
    .jpeg({quality:86,chromaSubsampling:'4:4:4',mozjpeg:true})
    .toFile('src/assets/surfaces/'+name+'.jpg');
  console.log(name,out.size);
}

type Artist=(x:number,y:number,k:number)=>[height:number,light:number];
async function paint(name:string,xScale:number,yScale:number,art:Artist){
  const h=field(),v=field(),pixels=Buffer.alloc(N*N*3);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const k=at(x,y);[h[k],v[k]]=art(x,y,k);
  }
  const mean=v.reduce((a,b)=>a+b,0)/v.length;
  const scale=35/Math.sqrt(v.reduce((a,b)=>a+(b-mean)**2,0)/v.length);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=at(x,y);
    pixels[3*i]=byte(127.5+xScale*(h[at(x-1,y)]-h[at(x+1,y)]));
    pixels[3*i+1]=byte(127.5+yScale*(h[at(x,y-1)]-h[at(x,y+1)]));
    pixels[3*i+2]=byte(127.5+scale*(v[i]-mean));
  }
  await save(name,pixels);
}

// 1.36 × 4.4 metres of unjointed oak. Rings part around the pith of a
// dead branch, close again beyond it and check along the fibres. The
// builder cuts individual timbers from this sheet after orienting it.
async function heartwood(){
  const bend=field(),scar=field(),age=field(),random=mulberry(1031);
  for(let i=0;i<32;i++){
    const a=random()*N,b=random()*N,rx=2+15*random()**2,ry=rx*(.38+.52*random());
    const dark=.29+random()*.57,slant=random()*.53-.26;
    for(let y=Math.floor(b-ry*6);y<=b+ry*6;y++)for(let x=Math.floor(a-rx*5);x<=a+rx*5;x++){
      const q=at(x,y),v=(y-b)/ry,u=(x-a)/rx+slant*v;
      const r=Math.hypot(u,v)+.17*noise(x,y,81,111,30);
      const pull=Math.exp(-.42*u*u-.19*v*v);
      bend[q]-=u*rx*pull*.94;
      const iris=Math.sin(26*r+pull)*.109+.2;
      scar[q]+=ss(.82,.4,r)*dark+ss(.12,0,Math.abs(r-.9))*.57+iris*ss(1.52,.68,r);
      age[q]+=ss(4,.65,r)*(.12+Math.sin(r*13)*.05);
    }
  }
  await paint('heartwood',121,61,(x,y,k)=>{
    const u=x+bend[k]+4.29*noise(x,y,6,5,9)+.9*noise(x,y,18,13,21)+.34*noise(x,y,74,81,17);
    const early=noise(u,y,13,3,71),split=noise(u,y,161,8,109);
    const cut=ss(.76,.92,Math.abs(split))*ss(-.43,.87,noise(u,y,24,5,117));
    const pore=noise(u,y,369,73,99),ray=noise(u,y,116,385,42);
    const lift=noise(u,y,46,19,91),dust=noise(x,y,93,136,82);
    const rings=Math.sin(u*TAU*87/N+1.9*noise(u,y,21,4,76)+early*3.7);
    const late=ss(.42,1,rings)*(.51+.32*lift);
    const chip=scar[k]+cut;
    const h=split*.19+.15*pore-.31*late+.08*ray+.14*lift-.57*chip;
    return [h,early*.38+lift*.24+split*.19+pore*.17-.51*late+.073*ray+.09*dust-.67*chip-age[k]];
  });
}

// Two metres round a mature tree. The scales part over a branch collar
// and reunite along the grain. Use the same furrows for relief and tone:
// dark crevices and lifted edges survive beyond the fine paper flakes.
async function rind(){
  const r=mulberry(2047),curl=field(),collar=field();
  for(let j=0;j<8;j++){
    const a=N*r(),b=N*r(),rx=5+r()**2*24,ry=rx*(.69+.4*r()),angle=r()-.5;
    for(let y=Math.floor(b-5*ry);y<b+5*ry;y++)for(let x=Math.floor(a-5*rx);x<a+5*rx;x++){
      const u=(x-a)/rx+(y-b)*angle/ry,v=(y-b)/ry,q=at(x,y);
      const d=Math.hypot(u,v)+noise(x,y,80,70,4)*.31+noise(x,y,26,22,15)*.17;
      const rim=ss(1.35,.9,d)*ss(.67,1,d);
      curl[q]-=rx*u*1.16*Math.exp(-.48*u*u-.27*v*v);
      collar[q]+=rim*.55-ss(.91,.55,d)*(.64+noise(x,y,62,41,36)*.27)-ss(.21,0,Math.abs(d-1.38))*.43;
    }
  }
  await paint('rind',131,103,(x,y,k)=>{
    const d=noise(x,y,6,6,2021),flake=noise(x,y,123,82,281);
    const p=noise(x,y,337,248,37),u=x+curl[k]+d*11+noise(x,y,17,15,21)*4+noise(x,y,46,49,35)*1.7+.58*flake;
    const seam=Math.abs(noise(u,y,26,6,211)+noise(u,y,67,15,25)*.22+flake*.069+p*.044);
    const fissure=ss(.16,.019,seam),lip=ss(.245,.072,Math.abs(seam-.209));
    const ridge=noise(u,y,18,4,219),soft=noise(u,y,6,3,213),pin=noise(u,y,227,21,62);
    const check=noise(u,y,97,14,307),brittle=noise(u,y,132,41,53);
    const crack=ss(.62,1,Math.abs(check)+.14*pin)*ss(-.4,.65,soft);
    const silver=ss(.48,.93,flake+.25*p+noise(u,y,23,26,91)*.53);
    const scars=collar[k]-.82*fissure+.18*lip-.68*crack;
    const h=scars+.14*pin+.11*p+.19*brittle+.15*check+.17*flake+.24*ridge+.15*silver;
    const v=.64*scars+.24*ridge+.15*soft+.08*d+.17*pin+.14*check+.26*silver+.19*brittle+.13*p+.12*flake;
    return [h,v];
  });
}


// Spread the upper skin on a disc. Its centre is the crown, its edge
// follows the slightly torn hem. Clusters of veil fragments weather away
// towards the outside. The dark lips are open cracks, not fixed shadows.
async function pileus(){
  const rng=mulberry(3519),flake=field(),curl=field();
  for(let group=0;group<164;group++){
    const a=TAU*rng(),r=.425*N*Math.sqrt(rng()),size=3.2+rng()**2*13;
    const count=3+Math.floor(7*rng()),cx=.5*N+Math.cos(a)*r,cy=.5*N+Math.sin(a)*r;
    for(let j=0;j<count;j++){
      const u=cx+size*4.6*(rng()-.5),v=cy+size*4.6*(rng()-.5),angle=a+rng()-.5;
      const w=size*(j?.15+.48*rng():1),h=w*(.39+.51*rng());
      const depth=.59+.41*rng(),c=Math.cos(angle),s=Math.sin(angle);
      for(let y=Math.floor(v-1.8*w);y<v+1.81*w;y++)for(let x=Math.floor(u-1.8*w);x<u+1.81*w;x++){
        const dx=((x-u)*c+(y-v)*s)/h,dz=((y-v)*c-(x-u)*s)/w;
        const tooth=noise(x,y,105,105,29)*.22+noise(x,y,253,241,45)*.15+.119*rnd(x,y,14);
        const q=Math.hypot(dx,dz)+tooth+.086*Math.sin(7*dz+2*dx);
        const k=at(x,y),m=depth*ss(1.12,.81,q);
        flake[k]=Math.max(flake[k],m);
        curl[k]=Math.max(curl[k],m*(.62+.28*dx)+.16*ss(.25,0,Math.abs(q-.97)));
      }
    }
  }
  await paint('cap_skin',111,111,(x,y,i)=>{
    const dx=x+.5-N*.5,dz=y+.5-N*.5,theta=Math.atan2(dz,dx)/TAU;
    const reach=Math.hypot(dx,dz)/(.468*N),a=theta*N;
    const haze=noise(x,y,11,10,213),speck=noise(x,y,139,156,67),dust=noise(x,y,348,358,414);
    const d=noise(x,y,33,37,771),f=noise(x,y,89,115,741),k=haze*.35+d*.19+speck*.171+f*.18+dust*.13;
    const fan=a+noise(x,y,7,7,733)*3.2+.65*f+.41*speck;
    const rad=noise(fan,reach*N,136,7,102),split=noise(fan,reach*N,59,11,84);
    const folds=ss(.16,.99,reach)*(.25*rad+.29*split+.21*noise(fan,reach*N,24,2,151));
    const rim=ss(.91,.99,reach+.018*k);
    const seam=Math.abs(split+.13*f+.068*dust);
    const check=ss(.116,.006,seam)*ss(.7,.98,reach+.13*rad);
    const veil=ss(.87,.53,reach+.14*d)*ss(-.81,.43,haze-.31*f+.34);
    const plaque=flake[i]*veil;
    const height=.29*k+.15*speck+.13*dust+.54*folds-.41*check+curl[i]*veil*.84;
    return [height,k+.64*folds-.52*check+.24*rim+plaque*1.46+.17*curl[i]];
  });
}

// One repeat around a fluted stem; the lower half is an expanding fan
// of thin gills. New blades enter between old ones towards the outside.
async function lamellae(){
  await paint('gill_fan',105,82,(x,y)=>{
    const broad=noise(x,y,9,4,98),chip=noise(x,y,217,111,73),fuzz=noise(x,y,337,392,31);
    const grain=noise(x,y,72,71,412),u=x+broad*4.6+chip*.45+grain*.78+noise(x,y,45,7,27)*2;
    if(y<N*.5){
      const r=y/(.5*N),n=26;
      const q=u*n/N,j=roll(Math.floor(q),n),t=roll(q,1);
      const start=rnd(j,0,132)*.44+.14;
      const short=ss(start,start+.09,r+.036*broad);
      const offset=.5+(rnd(j,1,131)-.5)*.193;
      const lip=(v:number)=>ss(.18,.036,v);
      const main=lip(Math.min(t,1-t)),half=short*lip(Math.abs(t-offset)*1.42);
      const split=ss(.74,1,r)*lip(Math.abs(t-.24)*2.63);
      const folds=main+.795*half+.56*split;
      const value=.14*chip+.09*fuzz+.088*grain+.14*broad+.23*(rnd(j,3,138)-.5);
      return [.88*folds+value*.48,value+folds*1.14-.31];
    }
    const v=(y-.5*N)*2;
    const bend=u+noise(x,y,6,5,44)*9+noise(x,y,29,11,611)*3.27;
    const fluting=noise(bend,v,21,4,624),thread=noise(bend,v,238,11,81);
    const tears=noise(bend,v,97,6,19)+.32*thread+.217*chip;
    const fibre=ss(.54,.87,tears),cut=ss(.47,.91,-tears);
    const p=.36*fluting+.26*broad+.18*thread+.08*grain+.08*chip+.07*fuzz;
    return [.68*p+.35*fibre-.49*cut,p+.33*fibre-.54*cut];
  });
}


// Tightly rooted sod, cut into staggered lengths. Fresh repairs show
// dark seams. Older lengths close up as the blades grow into one another.
async function sod(){
  const r=mulberry(7591),blades=field(),thatch=field(),pad=field();
  // Short spreading hummocks creep across the older joins.
  for(let i=0;i<1390;i++){
    const a=N*r(),b=N*r(),rx=4+18*r()**2,ry=rx*(.57+r()*.74);
    for(let y=Math.floor(b-ry);y<=b+ry;y++)for(let x=Math.floor(a-rx);x<=a+rx;x++){
      const d=Math.hypot((x-a)/rx,(y-b)/ry);
      pad[at(x,y)]+=ss(1,.12,d);
    }
  }
  for(let i=0;i<7600;i++){
    const a=N*r(),b=N*r(),wind=noise(a,b,7,9,78);
    const hue=(r()-.27)*.57,reach=5+12*r(),angle=-1.32+.69*wind+.46*(r()-.5);
    for(let j=0;j<12;j++){
      const x=a+(r()-.5)*11,y=b+(r()-.5)*8;
      const v=angle+(r()-.5)*2.45,c=Math.cos(v),s=Math.sin(v);
      const len=reach*(.3+.7*r()),tone=hue+r()*.44-.19;
      for(let k=0;k<len;k++){
        const u=k/len,p=x+k*(c-.14*u),q=y+k*s;
        const l=Math.floor(p),m=Math.floor(q),e=p-l,f=q-m;
        const touch=(ix:number,iy:number,t:number)=>{
          const h=at(ix,iy);
          blades[h]+=t*(.17+.24*u);
          thatch[h]+=t*(tone+.34*u-.22);
        };
        touch(l,m,(1-e)*(1-f));touch(l+1,m,e*(1-f));touch(l,m+1,(1-e)*f);touch(l+1,m+1,e*f);
      }
    }
  }
  await paint('cut_sod',92,95,(x,y,k)=>{
    const broad=noise(x,y,7,8,610),dry=noise(x,y,27,24,211);
    const moss=noise(x,y,61,67,73),grit=noise(x,y,164,185,613),pin=noise(x,y,361,372,102);
    const rough=2.8*grit+3.1*moss+pin;
    const v=(y+12*noise(x,y,9,4,74)+6*dry+rough)*10/N;
    const j=roll(Math.floor(v),10),t=roll(v,1);
    const n=5+Math.floor(4*rnd(j,1,116));
    const u=(x+19*noise(x,y,6,7,35)+8*broad+4*dry+rough)*n/N+rnd(j,0,84);
    const i=roll(Math.floor(u),n);
    const edge=Math.abs(u-Math.round(u))*N/n;
    const breakage=rnd(i,j,31),patch=breakage-.5;
    const joint=Math.min(Math.min(t,1-t)*N/10,edge);
    const bind=ss(-.06,-.62,broad+.51*dry+.27*patch+.33*pad[k]);
    const lip=ss(11,1,joint)*(.16+bind)-ss(15,6,Math.abs(joint-11))*.21;
    const seam=ss(4.9,.231,joint)*(.11+bind);
    const protrude=.127*grit+.157*moss+.1*pin+.27*dry+.51*blades[k]+.46*pad[k];
    const h=protrude-.48*lip-.31*seam+.081*patch;
    return [h,.24*patch+.267*dry+.173*broad+.14*moss+.106*pin+.089*grit+.38*pad[k]
      +.74*thatch[k]+.11*blades[k]-.304*seam-.164*lip];
  });
}

// Splitting slates. Each course overlaps the nails of the preceding
// one. The dipped corner, broken toe and long mineral vein belong to
// the same stone as its value and its normal.
async function slate(){
  const rows=12,pitch=N/rows;
  await paint('split_slate',91,110,(x,y)=>{
    const sand=noise(x,y,421,399,63),flake=noise(x,y,87,174,25);
    const knocked=noise(x,y,42,52,61),chip=noise(x,y,169,54,62);
    const v=y+1.68*knocked+.83*chip+.29*sand;
    let row=Math.floor(v/pitch),run=v-row*pitch;
    function cut(j:number){
      const r=roll(j,rows),n=13+Math.floor(3*rnd(r,8,22));
      const u=(x+knocked*.83+chip*.52)*n/N+.5*(r%2)+rnd(1,r,15)*.16;
      const i=roll(Math.floor(u),n),s=u-Math.floor(u);
      return {row:r,col:i,tint:rnd(r,i,33),edge:Math.min(s,1-s)*N/n,phase:rnd(r,i,42),s};
    }
    let p=cut(row);
    const end=2+p.phase*3.8+ss(6,0,p.edge)*7*p.tint;
    run-=end+(p.s-.5)*(p.tint-.5)*7;
    if(run<0){p=cut(--row);run+=pitch}
    const lip=ss(1.4,5.1,run),side=ss(0,2.04,p.edge);
    const relief=ss(0,4,run)*ss(0,2,p.edge);
    const crack=ss(.072,0,Math.abs(noise(x,y,8,19,22)+.04*flake))*ss(.47,.94,p.phase);
    const steps=noise(x,y,28,53,13)*.24+flake*.185+sand*.095;
    const l=ss(.39,.93,knocked+chip*.27)*ss(.57,.83,p.tint);
    const h=(1-run/pitch)*.68+relief+.086*p.phase+steps-.2*crack;
    return [h,(p.tint-.5)*.45+steps*.68+.13*crack+l*.21-.43*(1-side)-.42*(1-lip)
      +.19*ss(4,1.4,run)*lip-.31*ss(.78,1,run/pitch)];
  });
}

// Dense reed bundles, staggered at the tie. The outer stems are silver
// and broken. The underlays emerge as darker, slightly sunken pockets.
async function reed(){
  await paint('bound_reed',92,116,(x,y)=>{
    const cloud=noise(x,y,7,8,19);
    const u=x+noise(x,y,16,6,363)*4.2+cloud*2.43;
    const bundle=noise(u,y,33,5,186),strand=noise(u,y,328,8,146);
    const husk=noise(u,y,224,94,16),pin=noise(u,y,369,231,116);
    const t=roll((y+bundle*12+strand*8+pin*2)/128+.5,1);
    const toe=ss(.92,1,t)-.42*ss(.16,0,t);
    const h=.36*bundle+.27*strand+.13*husk+.08*pin+.46*ss(.97,0,t)-.45*toe;
    return [h,.27*bundle+.39*strand+.17*husk+.15*pin+.28*cloud-.42*toe];
  });
}

async function patina(){
  const pixels=Buffer.alloc(3*N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const a=noise(x,y,7,5,565),b=noise(x,y,27,16,441),c=noise(x,y,72,61,54);
    const p=noise(x,y,183,156,226),dust=noise(x,y,387,371,473);
    const u=x+2.83*a+1.9*b+.67*c+.32*dust;
    const runoff=.63*noise(u,y,55,5,141)+.35*noise(u,y,115,9,159)+.29*noise(u,y,21,4,314);
    const lichen=noise(x+a*4,y+b*4,18,21,151)+.5*c+.39*p+.26*dust;
    // Broad changes, water scouring and sheltered growth. Keep the hue
    // and the physical source (a beam end, sill or channel) in the game.
    const k=3*at(x,y);
    pixels[k]=byte(128+91*a+68*b+44*c+21*p+16*dust);
    pixels[k+1]=byte(255*ss(-.47,.86,runoff+.095*dust));
    pixels[k+2]=byte(255*ss(.27,.87,lichen+.24*a));
  }
  await save('rainwash',pixels);
}
// The twelve bays of the west light face downriver. Broad sky-coloured
// petals remain legible from a boat. Within the lead, a different batch
// of glass in each small pane and a faint wave from the blowing iron.
async function westLight(){
  const pixels=Buffer.alloc(3*N*N);
  const navy=[12,32,52],water=[21,113,128],milk=[164,194,174],ruby=[143,38,19],sun=[240,144,34];
  const lead=[11,14,16],pitch=TAU/12;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const dx=(x+.5-N/2)*2/N,dy=(y+.5-N/2)*2/N;
    const r=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)/pitch+12;
    const i=Math.floor(angle),u=angle-i-.5;
    const t=Math.sin(pitch*u)*r,v=Math.cos(pitch*u)*r;
    const flare=noise(x,y,68,74,41),vein=noise(x,y,31,29,997);
    const petal=Math.hypot(t*7.9,(v-.613)*5.39)+.018*vein;
    const pearl=Math.hypot(t,v-.638);
    const gap=(a:number)=>Math.abs(a-Math.round(a));
    const inlay=(a:number)=>a<.014?lead:a<.03?sun:water;
    let dye=navy;
    if(r<.11)dye=sun;
    else if(r<.38){
      const spoke=Math.abs(t)/(.018+(v-.11)*.182);
      dye=spoke<1?spoke>.79?lead:i%2?water:milk:navy;
      if(Math.abs(v-.276)<.012)dye=lead;
      if(Math.hypot(t,v-.307)<.031)dye=i%2?ruby:sun;
    }else if(r<.866){
      if(petal<1.09)dye=petal>1.02?lead:petal>.904?milk:petal>.84?lead:i%2?water:[24,86,130];
      if(gap(petal*2.45)<.04||Math.abs(v-.616)<.007||Math.abs(t)<.005)dye=lead;
      if(pearl<.093)dye=pearl>.084?lead:pearl>.069?sun:pearl>.06?lead:i%3?ruby:milk;
      if(pearl<.027)dye=i%3?sun:water;
      if(v>.58&&petal>1.11){
        const l=Math.hypot((Math.abs(u)-.401)*.415,v-.749);
        dye=l<.067?inlay(Math.abs(l-.054)):navy;
      }
    }else {
      const wave=Math.abs(Math.sin(4*Math.PI*u)*.034+r-.924);
      dye=wave<.008?lead:wave<.016?milk:r<.895?water:navy;
      if(gap(8*u)<.047)dye=lead;
    }
    const shard=rnd(i*18+Math.floor(9*u),Math.floor(18*r),911);
    const value=.795+.39*shard+.18*vein+.174*flare+.119*noise(x,y,248,207,66);
    for(let j=0;j<3;j++)pixels[3*at(x,y)+j]=byte(dye[j]*value);
  }
  await save('west_light',pixels);
}

await heartwood();await slate();await reed();await patina();await westLight();await rind();
await pileus();await lamellae();await sod();
