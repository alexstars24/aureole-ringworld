import fs from 'fs';
import sharp from '/opt/npm-tools/node_modules/sharp/dist/index.mjs';
const src = fs.readFileSync('src/10_const.js','utf8') + fs.readFileSync('src/30_terrain.js','utf8') + '\n;globalThis.T={terrainJS,climateJS,CIRC,HW};';
(0,eval)(src);
const {terrainJS,climateJS,CIRC,HW}=globalThis.T;
const W=2560,H=80, buf=Buffer.alloc(W*H*3); const o={};
let land=0, hmax=0, hist=new Array(10).fill(0);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const s=(x+.5)/W*CIRC, z=-HW+(y+.5)/H*2*HW; terrainJS(s,z,12,o);
  const [T0,Mo]=climateJS(s,z,o.c); const T=T0-Math.max(o.h,0)/8000;
  let c;
  if(o.h<0){ const d=Math.min(1,-o.h/1500); c=[10,60-40*d,120-50*d]; if(T<0.06) c=[200,220,235]; }
  else { land++; hmax=Math.max(hmax,o.h); hist[Math.min(9,Math.floor(o.h/600))]++;
    if(T<0.085) c=[240,240,250]; else if(T<0.25) c= Mo>0.5?[60,90,70]:[150,140,110]; else if(T<0.62) c= Mo>0.55?[40,90,40]:(Mo>0.3?[100,150,60]:[170,160,90]); else c= Mo>0.55?[20,110,40]:(Mo>0.33?[160,150,70]:[210,160,100]);
    const sh=1-Math.min(0.5,Math.hypot(o.gx,o.gz)*0.5)+ (o.gx)*0.6; c=c.map(v=>Math.max(0,Math.min(255,v*Math.max(0.4,Math.min(1.4,sh)))));
  }
  const i=(y*W+x)*3; buf[i]=c[0];buf[i+1]=c[1];buf[i+2]=c[2];
}
console.log('land frac',(land/W/H).toFixed(3),'hmax',hmax.toFixed(0),'hist',hist.join(','));
// split in 4 rows for viewing
const rows=[]; for(let k=0;k<4;k++){ rows.push({input: await sharp(buf,{raw:{width:W,height:H,channels:3}}).extract({left:k*640,top:0,width:640,height:80}).resize(1920,240,{kernel:'nearest'}).png().toBuffer(), left:0, top:k*250}); }
await sharp({create:{width:1920,height:1000,channels:3,background:'#222'}}).composite(rows).png().toFile('/tmp/map.png');
