import { landmarks } from '../src/ring/habitats.ts';
// Render the survey on the bake's actual relief, four unrolled sheets at equal scale. Run after npm run bake.
import fs from 'node:fs'; import zlib from 'node:zlib'; import sharp from 'sharp';
const a=JSON.parse(fs.readFileSync('src/assets/atlas.json')), raw=zlib.inflateSync(fs.readFileSync('src/assets/world.bin'));
const towns=JSON.parse(raw.subarray(4,4+raw.readUInt32LE(0))).towns;
const w=620,h=248,pad=30,sep=25,dy=320,top=142, W=2*w+2*pad+sep,H=top+dy*2+43;
const svg=[],layers=[],src='captures/bake/map.png';
const text=(x,y,s,size=15,fill='#e4e0d0',font='Georgia',extra='')=>`<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${s}</text>`;
const marker=(x,y,name)=>{
 const dy={'The Sisters':18,'The Blue Stair':43,'The White Orchard':20,'The Hanging Nursery':21,
   'The Breathers':21,'Cinder Sound':-16,'The White Nail':-8}[name]??-8;
 const end=x>w-175;
 return `<circle cx="${x}" cy="${Math.max(3,Math.min(h-3,y))}" r="4.2" fill="#fff5d7" stroke="#302d27" stroke-width="1.8"/>`+
   text(x+(end?-8:8),Math.max(18,Math.min(h-8,y+dy)),name,17,'#fff9e1','Georgia',`text-anchor="${end?'end':'start'}" stroke="#302d27" stroke-width="2.8" paint-order="stroke"`);
};
const regions=['Chalkwater Bay  /  The Cornlands','Cedar Vale  /  The High Downs','Crown Gorge  /  The Seven Falls','The Long Lakes  /  The Reed Isles'];
svg.push(text(pad,35,'FIELD ATLAS     /     THE BAND',15,'#d0a37d','Helvetica','letter-spacing="3"'),text(pad,81,'A whole world, unrolled',40),text(615,66,'Solid blue: upper valley river',16,'#95d9eb'),text(615,91,'Dashed ochre: course to the low lake',16,'#e3b483'));
for(let k=0;k<4;k++){
 const left=pad+(k%2)*(w+sep), y0=top+Math.floor(k/2)*dy, s0=k*6000;
 const sx=s=>(s-s0)/6000*w, sy=z=>(z+1200)/2400*h;
 const route=(line,colour,dash)=>{const paths=[];for(let j=1;j<line.length;j++){const p=line[j-1],q=line[j];if(Math.abs(p.s-q.s)>12000)continue;paths.push(`M${sx(p.s).toFixed(1)},${sy(p.z).toFixed(1)}L${sx(q.s).toFixed(1)},${sy(q.z).toFixed(1)}`);}return `<path d="${paths.join(' ')}" fill="none" stroke="${colour}" stroke-width="${dash?1.9:2.4}" ${dash?'stroke-dasharray="3 2"':''}/>`;};
 const labels=[...landmarks.map(({p,name})=>[p,name]),[a.summit,'The White Nail'],[a.range.mark,'The Red Selvage'],[a.lake.mark,'Needlewater'],[a.reach.to,'The Longwater · end']].filter(([p])=>Math.floor(p.s/6000)===k);
 const ts=towns.filter(t=>Math.floor(t.s/6000)===k);
 svg.push(text(left,y0-10,regions[k],20),text(left+w,y0-11,`${(s0/1000).toFixed(1)} – ${((s0+6000)/1000).toFixed(1)} km`,14,'#b9b6a7','Helvetica','text-anchor="end"'),`<svg x="${left}" y="${y0}" width="${w}" height="${h}" overflow="hidden">`,route(a.river.course,'#edb478',true),route(a.reach.course,'#94e4fc',false));
 for(const t of ts)svg.push(`<rect x="${sx(t.s)-2.5}" y="${sy(t.z)-2.5}" width="5" height="5" fill="#181a1a" stroke="#faf5d5"/>`);
 for(const [p,name] of labels)svg.push(marker(sx(p.s),sy(p.z),name));
 svg.push('</svg>',text(left,y0+h+21,'Settlements   ·   '+ts.map(t=>t.name).join('     /     '),14,'#cac7b9'));
 layers.push({input:await sharp(src).extract({left:0,top:k*610,width:1500,height:600}).resize(w,h).modulate({brightness:.86,saturation:.7}).png().toBuffer(),left,top:y0});
}
svg.push(text(pad,H-22,'Read each strip left to right. The end of sheet 04 meets the beginning of sheet 01. The glass walls bound the long edges.',15,'#cac7b9'));
layers.push({input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svg.join('')}</svg>`),left:0,top:0});
await sharp({create:{width:W,height:H,channels:3,background:'#1c201e'}}).composite(layers).jpeg({quality:91}).toFile('docs/concepts/field-atlas.jpg');
