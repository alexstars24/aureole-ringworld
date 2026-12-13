// From the 1k Poly Haven JPGs listed in ASSETS.md, named <id>_diff.jpg
// and <id>_nor.jpg. Keep the dyes/stone palette independent of the photo.
import sharp from 'sharp';
import fs from 'node:fs';
const source=process.argv[2],dir='src/assets/surfaces/';
if(!source)throw Error('Usage: node tools/bake/surfaces.mjs source-directory');
fs.mkdirSync(dir,{recursive:true});
const jpg=(id,size)=>sharp(`${source}/${id}.jpg`).resize(size,size);
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
async function grain(id,size,spread){
  const pixels=await jpg(id+'_diff',size).greyscale().raw().toBuffer();
  const avg=pixels.reduce((a,b)=>a+b,0)/pixels.length;
  const rms=Math.sqrt(pixels.reduce((a,b)=>a+(b-avg)**2,0)/pixels.length);
  return pixels.map(p=>clamp(128+spread*(p-avg)/rms));
}
async function write(id,size,red,green,blue){
  const data=Buffer.alloc(size*size*3);
  for(let i=0;i<size*size;i++){data[i*3]=red[i];data[i*3+1]=green[i];data[i*3+2]=blue[i];}
  const info=await sharp(data,{raw:{width:size,height:size,channels:3}}).jpeg({quality:85,mozjpeg:true,chromaSubsampling:'4:4:4'}).toFile(dir+id+'.jpg');
  console.log(id,Math.round(info.size/1024),'KiB');
}
for(const id of ['white_sandstone_blocks_02','castle_wall_slates','cobblestone_floor_03','rough_wood','roof_tiles','brick_wall_02']){
  const size=768,n=jpg(id+'_nor',size),c=await grain(id,size,36);
  const channel=i=>n.clone().extractChannel(i).raw().toBuffer();
  await write(id,size,await channel(0),await channel(1),c);
}
await write('tailoring',512,await grain('poly_wool_herringbone',512,39),await grain('brown_leather',512,37),await grain('rough_linen',512,38));
