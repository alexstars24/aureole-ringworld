// find interesting spots: highest peaks, coasts next to mountains
import fs from 'fs';
const src = fs.readFileSync('src/10_const.js','utf8') + fs.readFileSync('src/30_terrain.js','utf8') + '\n;globalThis.T={terrainJS,climateJS,CIRC,HW};';
(0,eval)(src);
const {terrainJS,climateJS,CIRC,HW}=globalThis.T; const o={};
let best=[];
for(let x=0;x<2560;x++)for(let y=0;y<70;y++){ const s=(x+.5)/2560*CIRC, z=-HW+8000+(y+.5)/70*(2*HW-16000); terrainJS(s,z,12,o); best.push([o.h,s,z]); }
best.sort((a,b)=>b[0]-a[0]); console.log(best.slice(0,5).map(b=>b.map(v=>Math.round(v))));
