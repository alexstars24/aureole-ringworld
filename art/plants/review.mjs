// Build a file:// review copy in the ignored staging area; never ship it with the game.
import {build} from 'vite';
import {readFile,writeFile} from 'node:fs/promises';
import {names} from './names.mjs';
import {guide} from './guide.mjs';
const out=(process.env.PLANT_OUT??'art/build')+'/';
const {models,textures,materials}=JSON.parse(await readFile(out+'report.json','utf8'));
if(materials!==2 || textures.length!==3 || Object.keys(models).length!==names.length*3)
  throw Error('Unexpected herbarium inventory');
for(const key of names){
  const cuts=[0,1,2].map(n=>models[key+'_'+n]);
  for(const [i,mesh] of cuts.entries()){
    if(mesh.parts!==(names.indexOf(key)<3?2:1) || mesh.instances!==1 || !mesh.dimensions.every(d=>d>0) ||
       Math.abs(mesh.dimensions[1]/cuts[0].dimensions[1]-1)>.10 ||
       (i>0 && mesh.triangles>=cuts[i-1].triangles))throw Error('Bad plant cut: '+key+'_'+i);
  }
}
const [result]=await build({configFile:false,logLevel:'error',build:{lib:{
  entry:'art/plants/view.js',name:'Review',formats:['iife']},write:false,minify:true}});
const source=result.output.find(c=>c.type==='chunk').code;
const html=(await readFile('art/plants/study.html','utf8'))
 .replace('GLB_DATA',(await readFile(out+'Herbarium.glb')).toString('base64'))
 .replace('VIEWER_CODE',()=>source.replace(/<\/script/gi,'<\\/script'));
await writeFile(out+'Review.html',html);
if(process.argv.includes('--proof')){
  const {chromium}=await import('playwright-core');
  const {pathToFileURL}=await import('node:url');
  const {default:sharp}=await import('sharp');
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1050,height:960}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e));
    await p.goto(pathToFileURL(out+'Review.html').href);
    await p.waitForFunction(()=>window.plate!==undefined,null,{timeout:30000});
    const images=[],views=[];
    for(let i=0;i<names.length;i++){
      views[i]=[];
      for(let l=0;l<3;l++){
        const capture=scale=>p.evaluate(([i,l,k])=>window.plate(i,l,.58,i<3?.085:.39,.96*k),[i,l,scale]);
        const data=await capture(1);
        const png=Buffer.from(data.split(',')[1],'base64');
        const {channels}=await sharp(png).stats();
        if(channels[1].stdev<4)throw Error('Blank proof '+i+' / '+l);
        images.push({input:await sharp(png).resize(560,512).png().toBuffer(),left:l*566,top:i*518});
        const shot=l?Buffer.from((await capture(l===1?1.8:3.6)).split(',')[1],'base64'):png;
        const {data:rgb}=await sharp(shot).removeAlpha().raw().toBuffer({resolveWithObject:true});
        let green=0;
        for(let j=0;j<rgb.length;j+=3)if(rgb[j+1]>rgb[j]+5 && rgb[j+1]>rgb[j+2]+10)green++;
        if(green<300)throw Error('Missing foliage: '+names[i]+' / '+l);
        views[i].push(await sharp(shot).resize(700).jpeg({quality:95}).toBuffer());
      }
    }
    await sharp({create:{width:1692,height:3102,channels:3,background:'#faf8f3'}})
      .composite(images).jpeg({quality:91}).toFile(out+'Cuts.jpg');
    await guide(browser,out,views);
    for(const button of ['Spire','Far','Middle','Near','Reset','Bower'])await p.getByRole('button',{name:button,exact:true}).click();
    await p.mouse.move(470,500);await p.mouse.down();await p.mouse.move(650,515,{steps:8});await p.mouse.up();
    await p.mouse.wheel(0,-180);
    await p.screenshot({path:out+'Viewer.jpg'});
    if(errors.length)throw errors[0];
  }finally{await browser.close()}
}
