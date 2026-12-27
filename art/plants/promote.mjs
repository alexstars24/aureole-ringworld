// Explicit review gate. Building the study alone never changes the playable world.
import {readFile,copyFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import sharp from 'sharp';
import {readHerbarium} from '../../src/render/herbarium.ts';
const dir='src/assets/surfaces/';
const source='art/build/';
readHerbarium(inflateSync(await readFile(source+'plants.bin')));
// Split the atlas before mipmapping so needles never bleed into a grass head.
// Each layer is bottom-up to match the Blender UV convention.
const sheets=[];
for(let i=0;i<8;i++){
  const bytes=await sharp(source+'sprays.png')
    .extract({left:i%4*512,top:Math.floor(i/4)*512,width:512,height:512})
    .resize(256,256).raw().toBuffer();
  sheets.push(await sharp(bytes,{raw:{width:256,height:256,channels:4}}).flip().raw().toBuffer());
}
await sharp(Buffer.concat(sheets),{raw:{width:256,height:2048,channels:4}})
  .png({palette:true,colours:256,dither:0,compressionLevel:9}).toFile(dir+'sprays.png');
await copyFile(source+'plants.bin',dir+'plants.bin');
