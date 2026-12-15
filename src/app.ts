// Thin desktop entry: the simulation, atlas, input, score and land keep
// separate state. Survey flight is independent of developer render overrides.
import * as THREE from 'three/webgpu';
import { CIRC, R, HW, WALL_T, DAY_LENGTH, stripToWorld, sunDir, skyFor } from './ring/const.ts';
import { loadWorld, sampleField, type WorldData } from './ring/data.ts';
import { CEILING, blocksSight, insideRoom, roomAt, nearRoom, roomLocal, roomFloor, roomRoof, roomIndex, pushRoom } from './ring/rooms.ts';
import { localToStrip, villageMaskAt } from './ring/villages.ts';
import { Neighbours } from './game/neighbours.ts';
import { gap,wrap,offset,type Point } from './ring/country.ts';
import { crossing } from './ring/masonry.ts';
import { clearHull } from './ring/boatways.ts';
import { locality } from './ring/atlas.ts';
import { regionAt } from './ring/regions.ts';
import { createScene, nearSpacing, type RingScene } from './render/scene.ts';
import { createSound } from './audio/sound.ts';
import { soundscape } from './audio/valleys.ts';
import { createPlayer,P,type Mode,type World,type Player } from './game/player.ts';
import { createMaren } from './render/maren.ts';
import { settings,resume,store,opening,checkpoint,recordTravel,restorePosition } from './game/shelf.ts';
import { withinReach } from './game/reach.ts';
import { Controls } from './game/controls.ts';
import { advanceFlight,aerialView } from './game/flight.ts';
import { MouseLook,type View } from './game/camera.ts';
import { createFollow } from './game/follow.ts';

import { $,createHud } from './ui/hud.ts';
import { folio } from './game/folio.ts';
import { fieldAtlas } from './game/atlas.ts';
import fontUrl from './claude-serif.woff2?inline';
const ss=(a:number,b:number,x:number)=>THREE.MathUtils.smoothstep(x,a,b);
const options=settings(),controls=new Controls(options),book=resume();
const manual=/[?&]manual/.test(location.search);
// Both forms of travel share one body. Only the title and staged shots use a detached eye.
let cameraMode:'body'|'survey'|'fixed'='fixed';
const surveying=()=>cameraMode==='survey';
const cam:View={s:12548,z:-48,h:232,yaw:0,pitch:.13};
const mouse=new MouseLook();
let lastTurn=-Infinity;
const orbit={yaw:opening.yaw,pitch:-.155,dist:4.8};
let tracking:ReturnType<typeof createFollow>;
let world:WorldData,RS:RingScene,rooms:ReturnType<typeof roomIndex>,player:Player,hero:ReturnType<typeof createMaren>;

let menus:ReturnType<typeof folio>,soundtrack:ReturnType<typeof soundscape>|null=null;
const sound=createSound();
let phi=skyFor(cam.s,-.49),simTime=0,exposure=1,hudAcc=0,saveAcc=0,frameCount=0,last=0,jsAcc=0,fps=60;
const cv=$('gl') as HTMLCanvasElement;
const playing=()=>document.body.classList.contains('playing');
const currentDay=(s:number)=>ss(-.14,.32,Math.sin(phi-s/R));
const display=createHud(controls),{caption,toast}=display;
function signal(msg:string){if(msg==='turn')soundtrack?.cue('turn');else toast(msg);}
let warned=false;
function save(){
 if(manual)return;
 if(playing()){
   book.clock=phi;
   if(cameraMode==='body')checkpoint(book,player.st,orbit,water(player.st.s,player.st.z));
 }
 if(!store(book,options)&&!warned){warned=true;toast('Local saves unavailable in this window');}
}
function restore(recover=false){
 orbit.pitch=options.firstPerson?-.055:-.155;
 restorePosition(book,player,physics,orbit,recover);
 tracking.reset(orbit.dist);
 controls.clear();mouse.reset();wasMarking=false;
}
function lock(){if(!controls.pad&&playing()&&!menus.active&&document.pointerLockElement!==cv){try{cv.requestPointerLock()?.catch(()=>{});}catch{/* dragging is also supported */}}}
function enter(){
 if(menus.active||playing())return;
 const fresh=book.duration===0&&!book.rest;
 sound.start();if(!soundtrack)soundtrack=soundscape(sound.context(),(s,z,h)=>({
   interior:roomAt(rooms(s,z),s,z,h),
   ground:RS.groundAt(s,z),canopy:RS.canopyAt(s,z),
   paved:(villageMaskAt(RS.villages,s,z)?.[0]??0)>101||Math.abs(h-RS.masonry.support(s,z,h))<.04,
 }));
 document.body.classList.add('playing');cameraMode='body';override=null;
 phi=fresh?skyFor(opening.s,-.78):book.clock;restore();
 if(fresh&&options.firstPerson)orbit.pitch=.13;
 stepPlayer(.001);render(.016);lock();
}
/** CPU mirror of ringShadow in skyWgsl.ts: does world point P see the light? */
function sunVisible(P: number[], L: number[]) {
  let lit = 1;
  const a = L[0] * L[0] + L[1] * L[1], b = P[0] * L[0] + P[1] * L[1], c = P[0] * P[0] + P[1] * P[1] - R * R, disc = b * b - a * c;
  if (a > 1e-9 && disc > 0) { const t1 = (-b + Math.sqrt(disc)) / a; if (t1 > -1) { const pw = Math.max(t1, 0) * 0.012 + 2; lit = Math.min(lit, ss(-pw, pw, Math.abs(P[2] + t1 * L[2]) - (HW + WALL_T))); } }
  return lit;
}

// animal voices: woolbacks within 150 m low now and then, driftwings within 700 m call
let voiceT = 0;
function animalVoices(dt: number) {
  voiceT += dt; if (voiceT < 0.25 || !sound.running) return;
  const step = voiceT; voiceT = 0;
  const surface=water(cam.s,cam.z);
  sound.listenerDepth(surface>RS.groundAt(cam.s,cam.z)+.05?surface-cam.h:0);
  const rs = Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
  const at = (s: number, z: number, h: number) => {
    let ds = s - cam.s; if (ds > CIRC / 2) ds -= CIRC; if (ds < -CIRC / 2) ds += CIRC;
    const dz = z - cam.z, flat = Math.hypot(ds, dz) || 1;
    return { dist: Math.hypot(flat, h - cam.h), pan: (ds * -rz + dz * rs) / flat };
  };
  for (const hd of RS.fauna.herds.values()) for (const b of hd.beasts) {
    const v = at(b.s, b.z, RS.groundAt(b.s, b.z) + 1.2);
    if (v.dist < 150 && Math.random() < step / 35) sound.play({ kind: 'woolback', ...v, pitch: b.size < 0.7 ? 1.5 : 0.85 + 0.3 * ((b.coat * 7) % 1) });
  }
  for (let i = 0; i < RS.fauna.birds.length; i++) {
    const [s, z, h] = RS.fauna.birdAt(i, simTime), v = at(s, z, h);
    if (v.dist < 700 && Math.random() < step / 28) sound.play({ kind: 'driftwing', ...v, pitch: 0.85 + 0.3 * RS.fauna.birds[i][6] });
  }
}

function water(s:number,z:number){return sampleField(world.water,s,z);}
function ground(s:number,z:number){return Math.max(RS.groundAt(s,z),water(s,z));}
const nearby=new Neighbours();
function trackNeighbours(){
  nearby.clear();
  const p=player.st;
  for(const w of RS.residents.people){
    if(!w.onStreet||Math.abs(w.s-p.s)>21||Math.abs(w.z-p.z)>21)continue;
    nearby.add(w.s,w.z,w.height,1.76*w.scale,.271*w.scale);
  }
  for(const herd of RS.fauna.herds.values())for(const b of herd.beasts){
    if(Math.abs(offset(b.s-p.s))>21||Math.abs(b.z-p.z)>21)continue;
    const k=b.size,x=k*Math.cos(b.hd),y=k*Math.sin(b.hd),floor=RS.groundAt(b.s,b.z);
    for(const sign of [-1,1])nearby.add(b.s+sign*x*.52,b.z+sign*y*.52,floor,1.66*k,.646*k);
    nearby.add(b.s+1.36*x,b.z+1.36*y,floor,1.19*k,.34*k);
  }
}
const physics:World={ground:solidGround,platform,water,circ:CIRC,halfWidth:HW,
  collide(s,z,r,h,fromS,fromZ){
    [s,z]=nearby.slide(s,z,r,h,fromS,fromZ);
    return collideHouses(s,z,r,h);
  }};

type CameraTransform={pos:number[];tgt:number[];up:number[]};
let override:CameraTransform|null=null;
/** the third-person camera, in world space (set by stepPlayer) */
let follow:CameraTransform|null=null;
function placeCamera() {
  const o = override ?? (cameraMode==='fixed'?null:follow);
  if (o) { const c = RS.camera; c.position.fromArray(o.pos); c.up.fromArray(o.up); c.lookAt(o.tgt[0], o.tgt[1], o.tgt[2]); c.updateMatrixWorld(); return; }
  const p = stripToWorld(cam.s, cam.h, cam.z), th = cam.s / R;
  const t = new THREE.Vector3(Math.cos(th), Math.sin(th), 0), up = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0), zz = new THREE.Vector3(0, 0, 1);
  const f = t.clone().multiplyScalar(Math.cos(cam.pitch) * Math.cos(cam.yaw)).addScaledVector(zz, Math.cos(cam.pitch) * Math.sin(cam.yaw)).addScaledVector(up, Math.sin(cam.pitch));
  const c = RS.camera;
  c.position.set(p[0], p[1], p[2]); c.up.copy(up);
  c.lookAt(p[0] + f.x, p[1] + f.y, p[2] + f.z);
  c.updateMatrixWorld();
}

function platform(s:number,z:number,h?:number,includeRoof=false){
  let support=h===undefined?-Infinity:RS.masonry.support(s,z,h);
  for(const q of rooms(s,z))if(nearRoom(q,s,z)){
    const [x,d]=roomLocal(q,s,z);
    support=Math.max(support,roomFloor(q,x,d,h));
    if(includeRoof&&h!==undefined)support=Math.max(support,roomRoof(q,x,d,h));
  }
  return support;
}
function solidGround(s:number,z:number,h?:number){
  return Math.max(RS.groundAt(s,z),platform(s,z,h,true));
}
function collideHouses(s:number,z:number,r:number,h:number,bodyHeight=1.8):[number,number]{
  for(const boat of RS.boats.fleet)if(Math.abs(s-boat.s)<3.4)[s,z]=clearHull(s,z,h,r,bodyHeight,boat);
  [s,z]=RS.masonry.push(s,z,h,r,bodyHeight);
  for(const q of rooms(s,z))if(nearRoom(q,s,z)){
    const [x,d]=roomLocal(q,s,z),[nx,nd]=pushRoom(q,x,d,r,h-q.floor,bodyHeight);
    if(nx!==x||nd!==d)[s,z]=localToStrip(q.s,q.z,q.heading,nx,nd);
  }
  return [s,z];
}

function lookAround(view:{yaw:number;pitch:number},dt:number){
 const axis=controls.axes,lower=-1.5706;
 if(mouse.x||mouse.y||axis[2]||axis[3])lastTurn=performance.now();
 mouse.apply(view,dt,lower);
 const curve=(x:number)=>x*(.47+.53*Math.abs(x));
 const look=dt*options.sensitivity*(!surveying()&&controls.down('mark') ? .42 : 1);
 view.yaw+=look*curve(axis[2])*3.1;
 view.pitch=THREE.MathUtils.clamp(view.pitch-look*curve(axis[3])*2.33,lower,1.5706);
}
function steer(dt:number){
 const ctl=controls;
 lookAround(orbit,dt);
 if(!options.firstPerson)orbit.dist=THREE.MathUtils.clamp(orbit.dist+dt*7*(+ctl.active('out')- +ctl.active('in')),1.7,13.5);
}
function stepPlayer(dt:number){
 const st=player.st,ctl=controls;
 steer(dt);
 const oldH=st.h,oldMode=st.mode;
 player.update(dt,ctl.travel(orbit));
 for(const e of st.events){
   if(e==='open-wing')soundtrack?.cue('wing');
   if(e==='enter-water')soundtrack?.cue('water');
   if(e==='hard-landing'){caption('A heavy landing');soundtrack?.cue('land');}
 }
  // A jump inside a room meets the underside; a glider above the roof is unaffected.
  for (const q of rooms(st.s,st.z)) if (nearRoom(q,st.s,st.z) && oldH < q.floor+CEILING-1) {
    const [x,z] = roomLocal(q,st.s,st.z);
    if (insideRoom(q,x,z) && st.h > q.floor+CEILING-1.9) {
      st.h = q.floor+CEILING-1.9; st.vh = Math.min(0,st.vh);
    }
  }

  followBody(dt,oldH,oldMode);
}
function followBody(dt:number,oldH:number,oldMode:Mode){
  const st=player.st;
  hero.update(dt, st, simTime,currentDay(st.s));
  RS.residents.visitor=st;RS.fauna.visitor=st;
  const glass=!surveying()&&controls.down('mark');
  const view=tracking.frame(dt,st,oldH,oldMode,orbit,glass?{...options,firstPerson:true}:options,hero.group.matrix.elements);
  Object.assign(cam,view.eye);
  hero.group.visible=view.visible;
  follow=view.transform;
}
function updateExposure(dt: number, instant = false) {
  const L = sunDir(phi), P = stripToWorld(cam.s, cam.h + 2, cam.z), th = cam.s / R;
  const up = [-Math.sin(th), Math.cos(th), 0];
  const lit = sunVisible(P, L) * ss(-0.05, 0.25, up[0] * L[0] + up[1] * L[1] + up[2] * L[2]);
  const target = 1.0 + 1.8 * (1 - lit);
  exposure = instant ? target : exposure + (target - exposure) * (1 - Math.exp(-dt * 1.5));
  RS.renderer.toneMappingExposure = exposure * 1.15;
}

function render(dt: number) {
  // A brass field glass: zoom about the optical centre without moving the eye
  // through the ground or pulling the third-person arm through a wall.
  const lens=RS.camera,target=cameraMode==='body'&&controls.down('mark')?23:62;
  if(lens.fov!==target){
    lens.fov+= (target-lens.fov)*(options.motion&&cameraMode==='body'?1-Math.exp(-dt*18):1);
    if(Math.abs(target-lens.fov)<.025)lens.fov=target;
    lens.updateProjectionMatrix();
  }
  placeCamera();
  hero.eye(lens,cameraMode!=='fixed'&&options.firstPerson&&playing()&&(surveying()||!controls.down('mark'))&&lens.fov>58,dt,player.st,simTime,options.motion);
  RS.update(phi, simTime);
  updateExposure(dt);
  RS.render();
}

// dynamic resolution: the render scale follows the frame rate, so a warm, throttled
// MacBook Air keeps its smoothness and a cool one gets the sharper picture
let renderScale = Math.min(1,1.16/devicePixelRatio), perfT = 0, perfFrames = 0, calm = 0, slow = 0, failedAt = 9, failedT = 0;
// with hysteresis: every change resamples the whole picture, so flipping up and down every few
// seconds read as the image shimmering even when standing still. Lower quickly when slow; raise
// only after 6 calm seconds, and not back to a scale that was too slow within the last minute.
function adaptResolution(dt: number) {
  if ((window as any).__noAdapt || dt>.25) return;
  perfT += dt; perfFrames++; failedT += dt;
  if (perfT < 1.0) return;
  const fpsNow = perfFrames / perfT; perfT = 0; perfFrames = 0;
  if (failedT > 60) failedAt = 9;
  let next = renderScale;
  if (fpsNow < 52) { slow++; calm = 0; } else if (fpsNow >= 57) { calm++; slow = 0; } else { calm = 0; slow = 0; }
  if (slow >= 2 || fpsNow < 30) { failedAt = renderScale; failedT = 0; next = renderScale * (fpsNow < 30 ? 0.85 : 0.92); slow = 0; }
  else if (calm >= 6 && performance.now()-lastTurn>450 && renderScale * 1.06 < failedAt - 0.01) { next = renderScale * 1.06; calm = 0; }
  next = Math.min(devicePixelRatio<=1?1.15:.86, Math.max(.46, next));
  if (Math.abs(next - renderScale) > 0.01) { renderScale = next; resize(); }
}
function resize() {
  // Setting pixel ratio and then size separately clears the canvas twice.
  if(!innerWidth||!innerHeight)return;
  RS.renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,2)*renderScale);
  RS.camera.aspect=innerWidth/innerHeight;RS.camera.updateProjectionMatrix();
}

// Map jumps and tests supply an eye height, never a third-person boom tip.
function placePilot(view:Partial<View>){
 const st=player.st;
 const {s=st.s,z=st.z,h=st.h+P.eye,yaw=orbit.yaw,pitch=orbit.pitch}=view;
 player.resetMotion();
 Object.assign(st,{s,z,h:h-P.eye,yaw,mode:'flight'});
 Object.assign(orbit,{yaw,pitch});
 tracking.reset(orbit.dist);
 followBody(0,st.h,'flight');
}
function startSurvey(point?:Point){
 if(!surveying())save();
 const st=player.st;
 tracking.clearSamples();
 cameraMode='survey';override=null;
 placePilot(point?aerialView(point,-.94,tracking.drySurface):
   {h:Math.max(st.h,tracking.drySurface(st.s,st.z))+P.eye});
 mouse.reset();wasMarking=false;hudAcc=1;
 display.reset();
 if(point)updateExposure(0,true);
}
function leaveSurvey(){
 if(!surveying())return;
 const st=player.st;
 player.resetMotion();
 // Gravity resumes at the boots, never at the end of the camera arm.
 const floor=solidGround(st.s,st.z,st.h);
 st.mode=st.h<=floor+.04?'ground':'air';
 if(st.mode==='ground')st.h=floor;
 cameraMode='body';$('hud').hidden=false;$('toast').textContent='';
 controls.releaseHeld();mouse.reset();wasMarking=false;hudAcc=1;
 save();
}
function fly(dt:number){
 if(controls.take('guide'))$('hud').hidden=!$('hud').hidden;
 steer(dt);tracking.clearSamples();
 const st=player.st,oldH=st.h;
 advanceFlight(st,dt,controls.travel(orbit),tracking.drySurface,physics,rooms,RS.masonry);
 followBody(dt,oldH,'flight');
}
// Trace against the actual curved land. A far shore remains a ground coordinate
// as the player travels; it is not a direction attached to the camera.
function traceSight(){
 const origin=RS.camera.position,dir=RS.camera.getWorldDirection(new THREE.Vector3());
 let near=0;
 function at(t:number){
   const x=origin.x+t*dir.x,y=origin.y+t*dir.y,z=origin.z+t*dir.z,s=wrap(Math.atan2(x,-y)*R),h=R-Math.hypot(x,y);
   let height=h-ground(s,z);
   if(height>0&&height<520){
     // Stop at the actual roof or pier being viewed, not the slope behind it.
     height=Math.min(height,RS.masonry.eyeGap(s,z,h,0));
     for(const q of rooms(s,z))if(nearRoom(q,s,z)&&h>=q.floor){
       const [u,v]=roomLocal(q,s,z);
       const roof=roomRoof(q,u,v,Infinity);
       if(h<=roof&&h>=q.floor+CEILING-.12)height=0;
       if(h<q.floor+CEILING&&blocksSight(q,u,v,h-q.floor))height=0;
     }
   }
   return {s,z,height};
 }
 for(let t=.25;t<R*2+900;t+=Math.min(5,.12+t*.012)){
   const v=at(t);if(Math.abs(v.z)>HW)break;
   if(v.height>0){near=t;continue;}
   let far=t;for(let i=0;i<13;i++){const m=(far+near)/2;if(at(m).height>0)near=m;else far=m;}
   const q=at(far);
   return {s:q.s,z:q.z,name:locality(q).name};
 }
 return null;
}
function sight(){
 const pin=traceSight();
 if(pin){
   book.pin=pin;book.sightings=[pin,...book.sightings.filter(p=>gap(p,pin)>20)].slice(0,20);
   toast('Sighted  ·  '+pin.name);soundtrack?.cue('mark');save();return;
 }
 toast('Aim at the land to mark a place');
}
function atCrossing(){
 const {s,z,h}=player.st;
 return !book.ink.includes('mill')&&Math.abs(h-crossing.h)<2.2&&Math.hypot(s-crossing.s,Math.abs(z)-(crossing.leaf+crossing.approach-6))<6;
}
function action(){
 if(surveying()||controls.down('mark'))return null;
 return atCrossing()?{label:'Lower bridge' as const}:withinReach(player.st,orbit,RS,rooms,book.unlit);
}
function interact(){
 const target=action();if(!target)return;
 hero.gesture(target.label==='Greet');
 if(target.label==='Lower bridge'){
   RS.masonry.release();book.ink.push('mill');save();
 }else if(target.label==='Greet'){
   RS.residents.greet(target.person);
 }else if(target.label==='Pass shuttle'){
   target.loom.pass();soundtrack?.cue('shuttle');caption('Wood rattles against the loom');
 }else if(target.label==='Draw water'){
   target.well.draw();soundtrack?.cue('draw');caption('Rope creaks, then a splash');
 }else{
   const on=target.label==='Light lamp',keys=new Set(book.unlit);
   if(on)keys.delete(target.key);else keys.add(target.key);
   book.unlit=[...keys];RS.lamps.set(target.key,on);
   soundtrack?.cue(on?'strike':'snuff');save();
 }
 hudAcc=1;
}
function updateLocation(dt:number){
 const st=player.st,aim=controls.down('mark');
 const travelling=cameraMode==='body';
 if(travelling)display.meters(st,aim);
 const here=st;
 display.direction(here,cam.yaw,book.pin);
 hudAcc+=dt;
 if(hudAcc<.104)return;
 hudAcc=0;
 const {town,name}=locality(here);
 display.crossing(name);
 $('perf').textContent=`${Math.round(fps)} fps`;
 if(!travelling)return;
 if(recordTravel(book,st,orbit,water(st.s,st.z),town))toast('Reached the mark');
 display.update(simTime,st,action()?.label,aim,aim?traceSight():null);
}

function travel(dt:number){
 if(controls.take('guide')){options.guided=!options.guided;hudAcc=1;save();}
 if(controls.take('use'))interact();
 const marking=controls.down('mark'),tapped=controls.take('mark');
 if(!marking&&(wasMarking||tapped))sight();
 wasMarking=marking;
 stepPlayer(dt);
 saveAcc+=dt;
 if(saveAcc>5){saveAcc=0;save();}
}
function frame(now:number){
 requestAnimationFrame(frame);frameCount++;
 const real=Math.max(.001,(now-last)/1000||.016),dt=Math.min(.1,real);last=now;
 const before=performance.now();
 const c=controls,edges=c.pollPads(document.hidden?[]:navigator.getGamepads?.()??[]);
 fps+=(1/real-fps)*.05;
 const paused=menus.active||!playing(),volume=playing()?options.volume:0;
 const mixId=`${+paused}:${volume}:${options.music}`;
 if(soundtrack&&mixId!==mixMode){
   mixMode=mixId;soundtrack.mix(paused,volume,options.music);
   sound.volume((paused?.16:1)*volume);
 }
 if(paused){
   mouse.reset();wasMarking=false;menus.padFrame(edges,dt);c.tap.clear();
   if(!menus.active&&!playing()){
     // Live establishing shot looks through the river arches, not at a static backdrop.
     simTime+=dt;cameraMode='fixed';hero.group.visible=false;
     cam.s=12406+Math.sin(simTime*.04)*21;cam.z=89+Math.cos(simTime*.043)*20;cam.h=222+Math.sin(simTime*.053)*5;cam.yaw=-.429;cam.pitch=.174;phi=skyFor(12800,.74);
     render(dt);
   }
   return;
 }
 // A view change and a flight transition can arrive on the same frame.
 if(c.take('perspective')){options.firstPerson=!options.firstPerson;mouse.reset();save();}
 if(c.take('menu')){menus.open('break');return;}
 if(c.take('atlas')){menus.open('map');return;}
 if(c.take('survey')){if(surveying())leaveSurvey();else startSurvey();}
 simTime+=dt;book.duration+=dt;phi+=dt*2*Math.PI/DAY_LENGTH;
 if(phi>2*Math.PI)phi-=Math.PI*2;
 if(RS.masonry.advance(dt))soundtrack?.cue('mill');
 adaptResolution(real);
 trackNeighbours();
 if(surveying())fly(dt);
 else if(cameraMode==='body')travel(dt);
 c.tap.clear();
 render(dt);
 updateLocation(dt);animalVoices(dt);
 const ear=player.st;
 soundtrack?.update(ear,cam.yaw,regionAt(ear.s).index,currentDay(ear.s),false,options.volume,options.music,caption,simTime,RS.residents.working);
 jsAcc+=performance.now()-before;
}
let wasMarking=false,mixMode='';
function input(){
 $('begin').onclick=enter;$('options').onclick=()=>menus.open('settings');
 cv.addEventListener('click',lock);
 let lockTime=-Infinity;
 document.addEventListener('pointerlockchange',()=>{
   mouse.reset();
   if(document.pointerLockElement===cv)lockTime=performance.now();
   else if(playing()&&!menus.active&&!controls.pad&&!manual)menus.open('break');
 });
 addEventListener('keydown',e=>{
   if(e.metaKey||e.ctrlKey||e.repeat)return;
   if(e.code!=='Escape')e.preventDefault();
   if(menus.active||!playing()){controls.pad=false;menus.key(e.code);return;}
   if(e.code==='Escape'){menus.open('break');return;}
   controls.keyboard(e.code,true,surveying());
 });
 addEventListener('keyup',e=>controls.keyboard(e.code,false));
 addEventListener('mousemove',e=>{
   if(!playing()||menus.active||(document.pointerLockElement!==cv&&!(e.buttons&1)))return;
   controls.pad=false;
   // Drop a synthetic recenter event on capture; regular deltas are queued
   // for the next frame and applied to the active camera only.
   if(performance.now()-lockTime<80&&Math.hypot(e.movementX,e.movementY)>140)return;
   mouse.add(e.movementX,e.movementY,options.sensitivity*(!surveying()&&controls.down('mark') ? .5 : 1));
 });
 cv.addEventListener('wheel',e=>{
   e.preventDefault();if(!playing()||menus.active||cameraMode==='fixed'||options.firstPerson||!e.deltaY)return;
   const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
   orbit.dist=THREE.MathUtils.clamp(orbit.dist*Math.exp(THREE.MathUtils.clamp(pixels*.00145,-.18,.18)),1.7,13.5);
 },{passive:false});
 addEventListener('blur',()=>{controls.clear();if(playing()&&!manual&&!menus.active){menus.open('break');save();}});
 document.addEventListener('visibilitychange',()=>{sound.visibility(document.hidden);if(document.hidden)save();});
 addEventListener('pagehide',save);
}
async function boot(){
 new FontFace('Anthropic Serif Web Text',`url(${fontUrl})`).load().then(f=>document.fonts.add(f)).catch(()=>{});
 if(!navigator.gpu)throw new Error('Please open this file in a WebGPU-enabled browser.');
 world=await loadWorld();const tLoad=performance.now();
 $('sub').textContent='Drawing the two shores…';
 RS=await createScene(cv,world);
 const houses=[...RS.masonry.rooms,...RS.villages.flatMap(t=>t.houses)];
 rooms=roomIndex(houses);
 for(const key of book.unlit??[])RS.lamps.set(key,false);
 (window as any).__dbgRS=RS;(window as any).__dbgWorld={world,sampleField,sunDir,getPhi:()=>phi};
 resize();addEventListener('resize',resize);RS.masonry.bridge=book.ink.includes('mill');
 tracking=createFollow({nearSpacing,rooms,terrain:(s,z)=>RS.groundAt(s,z),water,
   eyeGap:(s,z,h,r)=>Math.min(RS.masonry.eyeGap(s,z,h,r),nearby.gap(s,z,h,r))});
 player=createPlayer(physics,opening.s,opening.z);
 hero=createMaren(RS.scene,RS.uSunE,RS.surfaces.cloth);restore();hero.update(.02,player.st,0);
 menus=folio(book,controls,{
   chart:fieldAtlas(world,book,RS.villages,houses,RS.masonry),
   pose:()=>({s:player.st.s,z:player.st.z,h:player.st.h,yaw:orbit.yaw}),
   flying:surveying,sun:()=>phi,save,restore:()=>restore(true),lock,signal,fly:startSurvey,leave:leaveSurvey,
 });
 $('sub').textContent='Lighting the valley…';
 placeCamera();RS.update(phi,0);
 await RS.renderer.compileAsync(RS.scene,RS.camera);
 if(book.duration>0)$('begin').textContent='Continue';
 $('entries').hidden=false;$('sub').hidden=true;input();
  // debug hooks for tools/shots.mjs and tools/perf.mjs
  (window as any).__dbg = {
    ready: true, book, controls, menus, save, sight, solidGround, collideHouses, stepPlayer, restore, action, interact, tLoad, world, RS, cam, surveying, placePilot, arm:tracking.arm, cameraLand:tracking.cameraLand, frames: () => frameCount, jsMs: () => jsAcc, scale: () => renderScale, fixScale(v: number) { renderScale = v; resize(); (window as any).__noAdapt = true; },
    /** s along the ring, z across, height above ground, yaw/pitch in degrees */
    setView(s: number, z: number, agl: number, yawDeg: number, pitchDeg: number) { cameraMode='fixed'; cam.s = wrap(s); cam.z = z; cam.h = ground(cam.s, z) + agl; cam.yaw = yawDeg * Math.PI / 180; cam.pitch = pitchDeg * Math.PI / 180; },
    setSky(p: number) { phi = p; override = null; }, skyFor, ground,
    /** absolute height above sea level (after setView) */
    setHeight(h: number) { cam.h = h; },
    /** turn the free camera toward Erebus */
    lookAtSun() {
      const L = sunDir(phi), th = cam.s / R, t = [Math.cos(th), Math.sin(th), 0], up = [-Math.sin(th), Math.cos(th), 0];
      const lt = L[0] * t[0] + L[1] * t[1], lu = L[0] * up[0] + L[1] * up[1], lz = L[2];
      cam.yaw = Math.atan2(lz, lt); cam.pitch = Math.atan2(lu, Math.hypot(lt, lz));
    },
    /** a camera outside the strip frame (world coordinates) */
    setWorldCam(pos: number[], tgt: number[], up: number[]) { cameraMode='fixed'; override = { pos, tgt, up }; },
    /** light as `d` radians past local noon where the player stands */
    sky(d: number) { phi = skyFor(player ? player.st.s : cam.s, d); },
    player: () => player, hero: () => hero, orbit, setFree(v: boolean) { cameraMode=v?'fixed':'body'; override = null; },
    async renderShot(n = 6, seconds=simTime) {
      document.body.classList.add('playing');
      for (let i = 0; i < n; i++) { placeCamera(); RS.update(phi, seconds); updateExposure(0.016, true); RS.render(); }
      await (RS.renderer.backend as any).device.queue.onSubmittedWorkDone();
      return { tiles: RS.tiles, trees: RS.trees() };
    },
  };
  if (!manual) requestAnimationFrame(frame);
}
boot().catch(e=>{console.error(e);$('sub').hidden=false;$('sub').textContent='Unable to start. '+e.message;});
