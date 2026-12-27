// Read-only preflight. Bad geometry is an error; an expensive model is a review.
import {NodeIO} from '@gltf-transform/core';
import {createHash} from 'node:crypto';
import {readdir,readFile,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';

export function inspect(doc){
  const root=doc.getRoot(),textures=[],models=Object.create(null),seen=new Map(),warnings=[];
  function record(key,label){
    if(seen.has(key))warnings.push(label+' repeats '+seen.get(key));
    else seen.set(key,label);
  }
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  for(const tex of root.listTextures()){
    const dims=tex.getSize(),bytes=tex.getImage();
    if(!dims||!bytes)throw Error('Missing texture '+tex.getName());
    record(hash(bytes),tex.getName());
    textures.push({name:tex.getName(),dims,bytes:bytes.byteLength});
  }
  const meshes=root.listMeshes();
  if(!meshes.length)throw Error('Empty asset');
  for(const mesh of meshes){
    const name=mesh.getName()||'Mesh'+meshes.indexOf(mesh);
    if(Object.hasOwn(models,name))throw Error('Ambiguous mesh '+name);
    const primitives=mesh.listPrimitives();
    const signature=createHash('sha256');
    let triangles=0,vertices=0;
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
    for(const p of primitives){
      if(p.getMode()!==4)throw Error(name+': expected triangles');
      const pos=p.getAttribute('POSITION'),ix=p.getIndices();
      if(!pos||pos.getElementSize()!==3)throw Error(name+': empty position stream');
      const count=pos.getCount(),n=ix?.getCount()??count;
      if(n%3||!n)throw Error(name+': incomplete face');
      for(const i of ix?.getArray()??[])if(!Number.isInteger(i)||i>=count||i<0)throw Error(name+': invalid index');
      const data=pos.getArray();
      for(let i=0;i<data.length;i++){
        lo[i%3]=Math.min(lo[i%3],data[i]);hi[i%3]=Math.max(hi[i%3],data[i]);
      }
      for(const attr of p.listAttributes()){
        if(attr.getCount()!==count||!attr.getArray().every(Number.isFinite))
          throw Error(name+': invalid vertex data');
      }
      signature.update(data);
      if(ix)signature.update(ix.getArray());
      triangles+=n/3;vertices+=count;
    }
    if(!triangles)throw Error(name+': empty mesh');
    record(signature.digest('hex'),name);
    models[name]={triangles,vertices,parts:primitives.length,
      instances:root.listNodes().filter(n=>n.getMesh()===mesh).length,
      dimensions:hi.map((v,i)=>+(v-lo[i]).toFixed(3))};
  }
  return {models,textures,materials:root.listMaterials().length,warnings,
    meshBytes:root.listAccessors().reduce((n,a)=>n+a.getByteLength(),0),
    rgbaMipEstimate:Math.round(textures.reduce((n,t)=>n+t.dims[0]*t.dims[1]*4*4/3,0))};
}

export function review(report,reference){
  for(const [name,prev] of Object.entries(reference.models)){
    const model=report.models[name];
    if(!model)throw Error('Missing required mesh '+name);
    if(model.triangles>prev.triangles*1.15)report.warnings.push(name+': triangles up >15%');
  }
  for(const key of ['bytes','rgbaMipEstimate','meshBytes','materials'])
    if(report[key]>reference[key]*1.15)report.warnings.push(key+' up >15%');
}
async function sources(dir){
  const out=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const f=join(dir,entry.name);
    if(entry.isDirectory())out.push(...await sources(f));
    else if(entry.isFile())out.push(f);
  }
  return out;
}
async function main(){
  let bytes=0;const files=await sources('src/assets'),unique=new Map();
  for(const f of files){
    const data=await readFile(f);bytes+=data.length;
    const key=createHash('sha256').update(data).digest('hex');
    if(unique.has(key))console.warn('Exact duplicate:',unique.get(key),f);
    unique.set(key,f);
  }
  console.error(files.length,'game assets,',bytes,'bytes');
  const [file,baseline]=process.argv.slice(2);
  if(!file)return;
  const start=performance.now(),doc=await new NodeIO().read(file);
  console.error('Node decode',(performance.now()-start).toFixed(1),'ms (not GPU load)');
  const report={bytes:(await stat(file)).size,...inspect(doc)};
  if(baseline)review(report,JSON.parse(await readFile(baseline,'utf8')));
  for(const w of report.warnings)console.warn('REVIEW:',w);
  console.log(JSON.stringify(report,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
