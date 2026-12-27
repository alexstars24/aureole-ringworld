// Isolated asset review. No world runtime, network or frame loop while idle.
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

import {names} from './names.mjs';
const notes=['Low fork · broadleaf','Pendant boughs · conifer','Open crown · dry country',
  'Fruiting brush · understory','Arching fronds · fern','Meadow grass · seed heads'];
const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.005,300);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;
document.body.append(renderer.domElement);
const controls=new OrbitControls(cam,renderer.domElement);
const draw=()=>renderer.render(scene,cam);
controls.addEventListener('change',draw);
const hemi=new T.HemisphereLight(0xfffaff,0xe5dbc2,1.91);
const sun=new T.DirectionalLight(0xffecc6,3.85);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.bias=-.00015;
const sky=0xe7e6d9;
scene.background=new T.Color(sky);
const ground=new T.Mesh(new T.PlaneGeometry(800,800),new T.ShadowMaterial({color:0x2e3825,opacity:.27}));
ground.rotation.x=-Math.PI/2;
ground.receiveShadow=true;
scene.add(ground,hemi,sun);
const get=sel=>document.querySelector(sel);
const data=Uint8Array.from(atob(get('#model').textContent),c=>c.charCodeAt(0));
get('#model').remove();
new GLTFLoader().parse(data.buffer,'',({scene:library})=>{
  let subject,idx=0,lod=0,span,cy;
  function reset(az=.54,elev=.078,scale=1){
    const dist=span*2.23*scale/Math.min(1,cam.aspect);
    cam.position.set(Math.sin(az)*dist,cy+dist*elev,Math.cos(az)*dist);
    controls.target.set(0,cy,0);
    controls.minDistance=span*.07;controls.maxDistance=span*18;
    cam.near=span*.001;cam.far=span*65;
    cam.updateProjectionMatrix();
    controls.update();draw();
  }
  function show(i,l=0,keep=false){
    idx=i;lod=l;
    if(subject)scene.remove(subject);
    const name=names[i],obj=library.getObjectByName(name+'_'+l);
    if(!obj)throw Error('Missing '+name+'_'+l);
    subject=obj.clone();
    let triangles=0,foliage=false;
    subject.traverse(m=>{
      if(!m.isMesh)return;
      if(m.material.name==='Sprays'){
        foliage=true;
        if(!m.material.map || m.material.transparent || m.material.alphaTest<=0)
          throw Error('Leaf alpha mask lost on '+name);
      }else if(m.material.name!=='Furrow' || !m.material.normalMap)
        throw Error('Missing bark normal on '+name);
      m.castShadow=m.receiveShadow=true;
      triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;
      if(m.material.map)m.material.map.anisotropy=4;
    });
    if(!foliage)throw Error('No leaves on '+name);
    scene.add(subject);
    const box=new T.Box3().setFromObject(library.getObjectByName(name+'_0'),true);
    const size=box.getSize(new T.Vector3());
    cy=size.y*.48;
    span=Math.max(size.y,size.x,size.z);
    sun.position.set(-.86,1.32,.57).multiplyScalar(span);
    sun.shadow.normalBias=span*.0009;
    Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:span*.08,far:span*4});
    sun.shadow.camera.updateProjectionMatrix();
    get('#page').textContent='0'+(i+1)+' / 06';
    get('h1').textContent=name;
    get('#note').textContent=notes[i];
    get('#stats').textContent=box.max.y.toFixed(2)+' m   ·   '+triangles.toLocaleString('en-US')+' triangles';
    for(const [group,active] of [['aside',idx],['nav',lod]])
      Array.from(get(group).children).forEach((b,j)=>b.setAttribute('aria-pressed',String(active===j)));
    if(keep)draw();else reset(.54,i>=3?.35:.078);
  }
  function buttons(selector,labels,action){
    labels.forEach((s,i)=>{
      const b=document.createElement('button');b.textContent=s;b.onclick=()=>action(i);
      get(selector).append(b);
    });
  }
  buttons('aside',names,i=>show(i,lod));
  buttons('nav',['Near','Middle','Far','Reset'],n=>n===3?show(idx,lod):show(idx,n,true));
  function fit(){
    renderer.setSize(innerWidth,innerHeight);
    cam.aspect=innerWidth/innerHeight;
    cam.updateProjectionMatrix();draw();
  }
  addEventListener('resize',fit);
  fit();show(0);
  window.plate=(index,level,az,elev,range)=>{
    show(index,level,true);reset(az,elev,range);
    return renderer.domElement.toDataURL();
  };
},err=>{get('#note').textContent=String(err);throw err;});
