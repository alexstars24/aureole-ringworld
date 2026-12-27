// Never silently replace an artist's edits to generated assets.
import {createHash} from 'node:crypto';
import {readFile,writeFile,rename,readdir} from 'node:fs/promises';
import {join} from 'node:path';
const out='art/build',stamp=join(out,'plants.json');
const read=async file=>readFile(file).catch(e=>{if(e.code!=='ENOENT')throw e});
const hashes=JSON.parse((await read(stamp))??'{}');
const digest=data=>createHash('sha256').update(data).digest('hex');
const files=['plants.bin','Herbarium.blend','Herbarium.glb','bark.jpg','bark-normal.jpg','sprays.png',
             'report.json','Review.html','Cuts.jpg','Viewer.jpg','Field-guide.jpg'];
for(const name of files){
  const file=join(out,name),data=await read(file);
  if(data && hashes[name]!==digest(data))throw Error('Move edited or untracked output to a safe location first: '+file);
}
if(process.argv.includes('--publish')){
  const stage=process.env.PLANT_OUT;
  const names=await readdir(stage);
  for(const name of files){
    if(!names.includes(name))throw Error('Missing output '+name);
    hashes[name]=digest(await readFile(join(stage,name)));
  }
  for(const name of files)await rename(join(stage,name),join(out,name));
  await writeFile(stamp,JSON.stringify(hashes,null,2)+'\n');
}
