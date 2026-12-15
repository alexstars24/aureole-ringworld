// Thin desktop entry: the simulation, atlas, input, score and land keep
// separate state. Survey flight is independent of developer render overrides.
import * as THREE from 'three/webgpu';
import { CIRC, R, HW, WALL_T, DAY_LENGTH, stripToWorld, sunDir, skyFor } from './ring/const.ts';
import { loadWorld, sampleField, type WorldData } from './ring/data.ts';
import { CEILING, blocksSight, insideRoom, roomAt, nearRoom, roomLocal, roomFloor, roomRoof, roomIndex, pushRoom, hitBox } from './ring/rooms.ts';
import { localToStrip, villageMaskAt } from './ring/villages.ts';
import { gap,seats,offset as wrapD,wrap } from './ring/country.ts';
import { clearHull } from './ring/boatways.ts';
import { atlasLabel } from './ring/atlas.ts';
import { regionAt } from './ring/regions.ts';
import { createScene, nearSpacing, type RingScene } from './render/scene.ts';
import { createSound } from './audio/sound.ts';
import { soundscape } from './audio/valleys.ts';
import { createPlayer,type Input } from './game/player.ts';
import { createMaren } from './render/maren.ts';
import { settings,resume,store } from './game/shelf.ts';
import { Controls } from './game/controls.ts';
import { MouseLook, armPitch, clearArm, followArm, triangleHeight, moveSurvey, aerialView } from './game/camera.ts';
import type { Point } from './game/journey.ts';

import { $,folio,distance } from './game/folio.ts';
import fontUrl from './claude-serif.woff2?inline';
const ss=(a:number,b:number,x:number)=>THREE.MathUtils.smoothstep(x,a,b);
const options=settings(),controls=new Controls(options),book=resume();
const opening={s:1500,z:-470.7,yaw:-Math.PI/2,h:6};
const manual=/[?&]manual/.test(location.search);
let freeCam=manual;
const cam={s:12548,z:-48,h:232,yaw:0,pitch:.13};
const mouse=new MouseLook();
let surveying=false;
let lastTurn=-Infinity;
const orbit={yaw:opening.yaw,pitch:-.155,dist:4.8};
let boom=orbit.dist,framing=orbit.dist,shoulderLag=0;
let world:WorldData,RS:RingScene,rooms:ReturnType<typeof roomIndex>,player:ReturnType<typeof createPlayer>,hero:ReturnType<typeof createMaren>;

let menus:ReturnType<typeof folio>,soundtrack:ReturnType<typeof soundscape>|null=null;
const sound=createSound();
let phi=skyFor(cam.s,-.49),simTime=0,exposure=1,hudAcc=0,saveAcc=0,frameCount=0,last=0,jsAcc=0,fps=60;
const cv=$('gl') as HTMLCanvasElement;
const playing=()=>document.body.classList.contains('playing');
const currentDay=(s:number)=>ss(-.14,.32,Math.sin(phi-s/R));
let toastTimer=0,alertTimer=0;
function toast(msg:string){if(msg==='turn'){soundtrack?.cue('turn');return;} $('toast').textContent=msg;clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>$('toast').textContent='',3300);}
function caption(text:string){if(!options.captions)return;$('subtitle').textContent=text;clearTimeout(alertTimer);alertTimer=window.setTimeout(()=>$('subtitle').textContent='',2200);}
let warned=false;
function rememberGround(){
 const st=player.st;
 if(st.mode!=='ground'||st.stagger>0||Math.hypot(st.groundS,st.groundZ)>=.58||st.h<=sampleField(world.water,st.s,st.z))return false;
 if(book.rest&&(!book.previous||gap(book.previous,st)>24))book.previous=book.rest;
 book.rest={s:st.s,z:st.z,h:st.h,yaw:orbit.yaw};
 return true;
}
function save(){
 if(manual)return;
 if(playing())book.clock=phi;
 if(playing()&&!freeCam){
   const {s,z,h,yaw,vs,vz,vh,mode}=player.st;
   // The last safe place is a recovery point, not a substitute for the
   // current location if we quit during a hard landing or on a steep ledge.
   book.wingSave=rememberGround()?undefined:{s,z,h,yaw,vs,vz,vh,mode:mode==='glide'||mode==='swim'?mode:'air',cam:orbit.yaw};
 }
 if(!store(book,options)&&!warned){warned=true;toast('Local saves unavailable in this window');}
}
function restore(recover=false){
 const st=player.st,home=(recover&&book.rest&&gap(st,book.rest)<4?book.previous:book.rest)??book.rest??opening;
 if(recover)book.wingSave=undefined;
 player.resetMotion();Object.assign(st,home,{stamina:100,exhausted:false});
 boom=framing=orbit.dist;shoulderLag=0;
 st.h=solidGround(st.s,st.z,st.h);orbit.yaw=st.yaw;orbit.pitch=options.firstPerson?-.055:-.155;
 const air=book.wingSave;
 if(!recover&&air){
   const floor=solidGround(air.s,air.z,air.h),water=sampleField(world.water,air.s,air.z);
   const mode=air.mode==='swim'&&water>=floor+1.25?'swim':air.mode==='air'||air.mode==='swim'?'air':'glide';
   if(air.h>=floor-.05){
     Object.assign(st,air,{mode,vh:mode==='glide'?Math.min(-.65,air.vh):air.vh,
       submerged:mode==='swim'?Math.max(0,water-air.h-1.25):0});orbit.yaw=air.cam;
   }
 }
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
 document.body.classList.add('playing');freeCam=false;override=null;
 phi=book.clock||skyFor(opening.s,-.78);restore();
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
  const water = sampleField(world.water,cam.s,cam.z);
  sound.listenerDepth(water > RS.groundAt(cam.s,cam.z)+.05 ? water-cam.h : 0);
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

function ground(s: number, z: number) { return Math.max(RS.groundAt(s, z), sampleField(world.water, s, z)); }

let override: { pos: number[]; tgt: number[]; up: number[] } | null = null;
/** the third-person camera, in world space (set by stepPlayer) */
let follow: { pos: number[]; tgt: number[]; up: number[] } | null = null;
function placeCamera() {
  const o = override ?? (freeCam ? null : follow);
  if (o) { const c = RS.camera; c.position.fromArray(o.pos); c.up.fromArray(o.up); c.lookAt(o.tgt[0], o.tgt[1], o.tgt[2]); c.updateMatrixWorld(); return; }
  const p = stripToWorld(cam.s, cam.h, cam.z), th = cam.s / R;
  const t = new THREE.Vector3(Math.cos(th), Math.sin(th), 0), up = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0), zz = new THREE.Vector3(0, 0, 1);
  const f = t.clone().multiplyScalar(Math.cos(cam.pitch) * Math.cos(cam.yaw)).addScaledVector(zz, Math.cos(cam.pitch) * Math.sin(cam.yaw)).addScaledVector(up, Math.sin(cam.pitch));
  const c = RS.camera;
  c.position.set(p[0], p[1], p[2]); c.up.copy(up);
  c.lookAt(p[0] + f.x, p[1] + f.y, p[2] + f.z);
  c.updateMatrixWorld();
}

function solidGround(s: number, z: number, h?: number) {
  let g = RS.groundAt(s, z);
  for (const q of rooms(s,z)) if (nearRoom(q,s,z)) {
    const [x,d] = roomLocal(q,s,z); g = Math.max(g, roomFloor(q,x,d,h), roomRoof(q,x,d,h ?? -Infinity));
  }
  return h===undefined?g:Math.max(g,RS.masonry.support(s,z,h));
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

// Cache the few terrain vertices shared by many consecutive arm samples.
const vertices=new Map<number,number>();
function vertex(s:number,z:number){
  const key=(s/nearSpacing)*2048+(z+HW)/nearSpacing;
  let y=vertices.get(key);
  if(y===undefined){y=RS.groundAt(s,z);vertices.set(key,y);}
  return y;
}
function cameraLand(s:number,z:number){
  return Math.max(RS.groundAt(s,z),triangleHeight(s,z,nearSpacing,vertex));
}
function drySurface(s:number,z:number){return Math.max(cameraLand(s,z),sampleField(world.water,s,z));}
function lookAround(view:{yaw:number;pitch:number},dt:number){
 const axis=controls.axes,lower=surveying||options.firstPerson?-1.5706:-1.34;
 if(mouse.x||mouse.y||axis[2]||axis[3])lastTurn=performance.now();
 mouse.apply(view,dt,lower);
 const curve=(x:number)=>x*(.47+.53*Math.abs(x));
 const look=dt*options.sensitivity*(!surveying&&controls.down('mark') ? .42 : 1);
 view.yaw+=look*curve(axis[2])*3.1;
 view.pitch=THREE.MathUtils.clamp(view.pitch-look*curve(axis[3])*2.33,lower,1.5706);
}
function stepPlayer(dt:number){
 const st=player.st,ctl=controls;
 lookAround(orbit,dt);
 if(!options.firstPerson)orbit.dist=THREE.MathUtils.clamp(orbit.dist+dt*7*(+ctl.down('out')- +ctl.down('in')),1.7,13.5);
 const oldH=st.h;
 const inp:Input={...ctl.movement(),camYaw:orbit.yaw,pitch:orbit.pitch,sprint:ctl.down('sprint'),walk:ctl.down('walk'),
   jump:ctl.down('jump'),jumpPressed:ctl.take('jump'),down:ctl.down('down'),downPressed:ctl.take('down'),
   grab:ctl.down('grab'),wing:ctl.take('wing'),toggleFly:false};
 let remaining=dt;
 do{
   // A fast dive must not cross the mid-plane of a thin wall in one step.
   const step=Math.min(remaining,1/60,Math.max(1/180,.28/Math.max(1,st.speed)));
   player.update(step,inp);remaining-=step;
   for(const e of st.events){
     if(e==='open-wing')soundtrack?.cue('wing');
     if(e.endsWith('>swim'))soundtrack?.cue('water');
     if(e==='hard-landing'){caption('A heavy landing');soundtrack?.cue('land');}
   }
   inp.jumpPressed=inp.wing=inp.downPressed=false;
 }while(remaining>.00001);
  // A jump inside a room meets the underside; a glider above the roof is unaffected.
  for (const q of rooms(st.s,st.z)) if (nearRoom(q,st.s,st.z) && oldH < q.floor+CEILING-1) {
    const [x,z] = roomLocal(q,st.s,st.z);
    if (insideRoom(q,x,z) && st.h > q.floor+CEILING-1.9) {
      st.h = q.floor+CEILING-1.9; st.vh = Math.min(0,st.vh);
    }
  }

  hero.update(dt, st, simTime,currentDay(st.s));
  RS.residents.visitor=st;RS.fauna.visitor=st;
  // Filter vertical stair and run chatter without delaying yaw or steering.
  const rise=THREE.MathUtils.clamp(st.h-oldH,-.35,.35);
  shoulderLag=THREE.MathUtils.clamp((shoulderLag-rise)*Math.exp(-dt*13),-.31,.31);
  vertices.clear();
  const swimming=st.mode==='swim',surfaceSwim=swimming?1-ss(.03,.92,st.submerged):0;
  const floor=swimming?cameraLand:drySurface;
  const lag=st.mode==='ground'?shoulderLag:0;
  if(options.firstPerson){
    // A stable eye at the body's horizontal centre. Looking straight up or
    // down, banking and running never displace it into a wall or the ground.
    // Keep the eye just above the waterline on the surface, then follow depth.
    const eye=swimming?1.25+.34*surfaceSwim:1.59+lag;
    const h=Math.max(st.h+eye,floor(st.s,st.z)+.4);
    Object.assign(cam,{s:st.s,z:st.z,h,yaw:orbit.yaw,pitch:orbit.pitch});
    follow=null;hero.group.visible=false;
    return;
  }
  // The camera orbits a point at the shoulders, pulled in when the ground is in the way. The boom is
  // laid out in the world's own space, in the character's frame (along the ring, toward the axis,
  // across), not in strip coordinates: high up, a metre of s is far shorter than a metre, and near
  // the axis the frame turns within the boom's length, so a boom in the strip drifted off the body.
  const targetHeight=st.h+(swimming?1.2+.65*surfaceSwim:1.53)+lag;
  const tH=Math.max(targetHeight,floor(st.s,st.z)+.45);
  const th=st.s/R,ca=Math.cos(orbit.yaw),sa=Math.sin(orbit.yaw);
  const U=[-Math.sin(th),Math.cos(th),0];
  const direction=(pitch:number)=>{
    const cp=Math.cos(pitch),sp=Math.sin(pitch);
    return [U[1]*cp*ca+U[0]*sp,-U[0]*cp*ca+U[1]*sp,cp*sa];
  };
  const P=stripToWorld(st.s,tH,st.z);
  if(st.mode==='climb'){
    const m=hero.group.matrix.elements;
    for(let i=0;i<3;i++)P[i]=m[12+i]+U[i]*1.45;
  }
  const normalReach=orbit.dist*(st.mode==='glide'?(options.motion?1.48:1.23):1);
  const above=ss(.06,1.02,orbit.pitch);
  const reach=normalReach+(1.15-normalReach)*above;
  framing+=(reach-framing)*(1-Math.exp(-dt*7.8));
  // Keep the arm above the player's feet. The lens can still aim at the zenith.
  const drop=(.74-.58*surfaceSwim)*(1-.81*above);
  const arm=direction(armPitch(orbit.pitch,framing,drop)),aim=direction(orbit.pitch);
  const at=(d:number)=>{
    const x=P[0]-arm[0]*d,y=P[1]-arm[1]*d,z=P[2]-arm[2]*d;
    return {x,y,s:wrap(Math.atan2(x,-y)*R),h:R-Math.hypot(x,y),z};
  };
  const tip=at(framing);
  let limit=framing;
  // Exact cuts through thin door frames, floors and room fittings. Use the
  // same original segment for every room, including adjacent buildings.
  for(const q of rooms(st.s,st.z))if(nearRoom(q,st.s,st.z,framing+Math.max(q.w,q.d))){
    const [x,z]=roomLocal(q,st.s,st.z),[ex,ez]=roomLocal(q,tip.s,tip.z);
    const a=[x,tH-q.floor,z],b=[ex,tip.h-q.floor,ez];let t=1;
    for(const boxes of [q.room!.walls,q.room!.furniture])for(const box of boxes)t=Math.min(t,hitBox(box,a,b,.17));
    t=Math.min(t,hitBox([-q.w/2,q.w/2,CEILING-.1,CEILING+.1,-q.d/2,q.d/2],a,b,.17),
      hitBox([-q.w/2,q.w/2,-.35,0,-q.d/2,q.d/2],a,b,.17));
    if(t<1)limit=Math.min(limit,Math.max(0,framing*t-.03));
  }
  const clearance=(d:number)=>{
    const {s,z,h}=at(d);
    let gap=Math.min(HW-1.72-Math.abs(z),(h-floor(s,z)-.4)*5,RS.masonry.eyeGap(s,z,h,.16));
    if(gap<=0)return gap;
    for(const q of rooms(s,z))if(nearRoom(q,s,z)){
      const [x,k]=roomLocal(q,s,z),y=h-q.floor;
      if(y>CEILING-.12&&h<roomRoof(q,x,k,Infinity)+.17)return -1;
      if(q.round&&y>-.1&&y<CEILING&&(k<0||Math.abs(x)>q.room!.fit!.door-.17)){
        gap=Math.min(gap,Math.abs(Math.hypot(x,k)-q.w*.5)-.23);
      }
      for(const [l,r,b,t,back,front] of q.room!.walls){
        gap=Math.min(gap,Math.max(l-x,x-r,(b-y)*3,(y-t)*3,back-k,k-front)-.17);
      }
    }
    return gap;
  };
  boom=followArm(boom,clearArm(limit,clearance),dt);
  const c=at(boom);
  // A tight corner may force the eye into first person. Separate hide and
  // reveal distances keep the head from blinking at the edge of a door.
  hero.group.visible=boom>(hero.group.visible ? .57 : .79);
  const minH=floor(c.s,c.z)+.4;
  c.h=Math.max(c.h,minH);
  const pos=stripToWorld(c.s,c.h,c.z);
  follow={pos,tgt:pos.map((v,i)=>v+aim[i]),up:U};
  cam.s=c.s;cam.z=c.z;cam.h=c.h;cam.yaw=orbit.yaw;cam.pitch=orbit.pitch;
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
  const lens=RS.camera,target=!freeCam&&controls.down('mark')?23:62;
  if(lens.fov!==target){
    lens.fov+= (target-lens.fov)*(options.motion&&!freeCam?1-Math.exp(-dt*18):1);
    if(Math.abs(target-lens.fov)<.025)lens.fov=target;
    lens.updateProjectionMatrix();
  }
  placeCamera();
  hero.eye(lens,!freeCam&&options.firstPerson&&playing()&&!controls.down('mark')&&lens.fov>58,dt,player.st,simTime,options.motion);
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

// Static prompts should not replace the same DOM nodes ten times per second.
const readouts=new Map<string,string>();
function label(id:string,html:string){
 if(readouts.get(id)===html)return;
 readouts.set(id,html);$(id).innerHTML=html;
}
function keyTag(a:Parameters<Controls['name']>[0]){return `<kbd>${controls.name(a)}</kbd>`;}
function startSurvey(point?:Point){
 if(!surveying)save();
 const st=player.st;
 vertices.clear();
 Object.assign(cam,{drift:undefined});
 if(point)Object.assign(cam,aerialView(point,-.94,drySurface));
 else Object.assign(cam,{s:st.s,z:st.z,h:Math.max(st.h+1.59,drySurface(st.s,st.z)+1.59),yaw:orbit.yaw,pitch:orbit.pitch});
 surveying=freeCam=true;override=null;hero.group.visible=false;
 RS.residents.visitor=RS.fauna.visitor=null;
 // Entering flight should not swallow a held direction. Consume only
 // one-shot edges; the next frame can still see a held stick or keyboard.
 mouse.reset();controls.tap.clear();wasMarking=false;hudAcc=1;
 $('sight').hidden=$('stamina').hidden=true;
 $('bearing').replaceChildren();$('subtitle').textContent='';label('prompt','');toast('');
 if(point)updateExposure(0,true);
}
function leaveSurvey(){
 if(!surveying)return;
 const st=player.st;
 player.resetMotion();
 // Keep the eye and heading. Restore gravity here, not at the take-off point.
 // If the camera passed through solid scenery, resolve only the local overlap.
 let {s,z}=cam,h=cam.h-1.59;
 for(let i=0;i<4;i++){
   const floor=solidGround(s,z,h);
   h=Math.max(h,floor);
   const [x,y]=collideHouses(s,z,.35,h);
   if(x===s&&y===z)break;
   s=wrap(x);z=y;
 }
 const floor=solidGround(s,z,h),grounded=h<=floor+.04;
 Object.assign(st,{s,z,h:grounded?floor:h,yaw:cam.yaw,mode:grounded?'ground':'air'});
 orbit.yaw=cam.yaw;orbit.pitch=cam.pitch;
 boom=framing=orbit.dist;shoulderLag=0;hero.group.visible=!options.firstPerson;
 freeCam=surveying=false;$('hud').hidden=false;$('toast').textContent='';
 controls.releaseFlight();mouse.reset();wasMarking=false;hudAcc=1;
 save();
}
function fly(dt:number){
 const c=controls;
 if(c.take('guide'))$('hud').hidden=!$('hud').hidden;
 lookAround(cam,dt);vertices.clear();
 moveSurvey(cam,dt,c.movement(),+c.down('jump')- +c.down('down'),c.down('sprint'),c.down('walk'),drySurface);
 c.tap.clear();
 render(dt);animalVoices(dt);
 soundtrack?.update({...player.st,...cam,mode:'air',speed:0,vh:0,submerged:0},cam.yaw,regionAt(cam.s).index,
   currentDay(cam.s),false,options.volume,options.music,caption,simTime,RS.residents.working);
 hudAcc+=dt;if(hudAcc<.1)return;hudAcc=0;
 const t=seats.find(p=>gap(p,cam)<p.r+20);
 showPlace(t?.name||atlasLabel(cam.s,cam.z)||regionAt(cam.s).name);
 $('perf').textContent=`${Math.round(fps)} fps`;
}
// Announce a crossing once, not a permanent block of telemetry.
function showPlace(name:string){
 const place=$('place');
 if(place.textContent===name)return;
 place.textContent=name;
 place.getAnimations().forEach(a=>a.cancel());
 if(name)place.animate([{opacity:0},{opacity:1,offset:.13},{opacity:1,offset:.69},{opacity:0}],3400);
}
function bearing(){
 const target=options.guided?book.pin:null;
 if(!target||gap(player.st,target)<4){$('bearing').replaceChildren();return;}
 const p=player.st;const direction=Math.atan2(target.z-p.z,wrapD(target.s-p.s))-orbit.yaw;
 const el=$('bearing');
 if(!el.firstChild)el.append(document.createElement('i'),document.createElement('span'));
 const needle=el.firstElementChild as HTMLElement;
 needle.style.transform=`rotate(${direction}rad)`;
 el.lastElementChild!.textContent=book.pin?distance(gap(p,target)):'';
 el.setAttribute('aria-label',target.name);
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
   const q=at(far);const town=seats.find(p=>gap(p,q)<p.r+24);
   return {s:q.s,z:q.z,name:town?.name??(atlasLabel(q.s,q.z)||regionAt(q.s).name)};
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
 return !book.ink.includes('mill')&&Math.abs(h-22.1)<2.2&&Math.hypot(s-4500,Math.abs(z)-47)<6;
}
function interact(){
 if(!atCrossing())return;
 RS.masonry.release();book.ink.push('mill');save();hudAcc=1;
}
function hud(dt:number){
 if(!playing())return;
 const input=controls,st=player.st,aim=input.down('mark');
 $('sight').hidden=!aim;
 const stamina=$('stamina');stamina.hidden=st.stamina>99.4;stamina.style.transform=`scaleX(${st.stamina/100})`;
 hudAcc+=dt;if(hudAcc<.104)return;hudAcc=0;
 const t=seats.find(p=>gap(p,st)<p.r+20);
 if(t&&!book.towns.includes(seats.indexOf(t))&&Math.abs(st.h-t.h)<105)book.towns.push(seats.indexOf(t));
 showPlace(options.guided?(t?.name||atlasLabel(st.s,st.z)||regionAt(st.s).name):'');
 const tag=keyTag;
 const focus=aim?traceSight():null;
 label('prompt',aim?(focus?distance(gap(st,focus)):''):atCrossing()?`${tag('use')}Lower bridge`:st.mode==='swim'?`${tag('down')}Dive　${tag('jump')}Rise`:st.mode==='climb'?`${tag('down')}Let go`:Math.hypot(st.groundS,st.groundZ)>.9&&st.mode==='ground'?`${tag('grab')}Grip slope`:'');
 if(book.pin&&gap(book.pin,st)<5){book.pin=null;toast('Reached the mark');}
 bearing();$('perf').textContent=`${Math.round(fps)} fps`;
 const prev=book.paths.at(-1);if(!prev||gap(st,{s:prev[0],z:prev[1]})>12){book.paths.push([Math.round(st.s),Math.round(st.z)]);if(book.paths.length>8500)book.paths.splice(0,512);}
 rememberGround();
}
function frame(now:number){
 requestAnimationFrame(frame);frameCount++;
 const real=Math.max(.001,(now-last)/1000||.016),dt=Math.min(.1,real);last=now;
 const before=performance.now();
 const pad=navigator.getGamepads?.().find(q=>!!q?.connected);
 const c=controls,edges=c.poll(document.hidden?null:pad);fps+=(1/real-fps)*.05;
 const paused=menus.active||!playing(),quiet=paused,mixId=`${+quiet}:${options.volume}:${options.music}:${+playing()}`;
 if(soundtrack&&mixId!==mixMode){
   mixMode=mixId;soundtrack.mix(quiet,playing()?options.volume:0,options.music);
   sound.volume(playing()?(quiet?.16:1)*options.volume:0);
 }
 if(paused){
   mouse.reset();wasMarking=false;menus.padFrame(edges,dt);c.tap.clear();
   if(!menus.active&&!playing()){
     // Live establishing shot looks through the river arches, not at a static backdrop.
     simTime+=dt;freeCam=true;hero.group.visible=false;
     cam.s=12406+Math.sin(simTime*.04)*21;cam.z=89+Math.cos(simTime*.043)*20;cam.h=222+Math.sin(simTime*.053)*5;cam.yaw=-.429;cam.pitch=.174;phi=skyFor(12800,.74);
     render(dt);
   }
   return;
 }
 if(c.take('menu')){menus.open('break');return;}
 if(c.take('atlas')){menus.open('map');return;}
 if(c.take('survey')){if(surveying)leaveSurvey();else startSurvey();}
 simTime+=dt;book.duration+=dt;phi+=dt*2*Math.PI/DAY_LENGTH;
 if(phi>2*Math.PI)phi-=Math.PI*2;
 if(RS.masonry.advance(dt))soundtrack?.cue('mill');
 adaptResolution(real);
 if(surveying){fly(dt);jsAcc+=performance.now()-before;return;}
 if(c.take('perspective')){
   options.firstPerson=!options.firstPerson;mouse.reset();
   toast(options.firstPerson?'First person':'Third person');save();
 }
 if(c.take('guide')){options.guided=!options.guided;toast(options.guided?'Bearings on':'Bearings off');save();}
 if(c.take('use'))interact();
 const marking=c.down('mark');if((wasMarking&&!marking)||(c.take('mark')&&!marking))sight();wasMarking=marking;
 if(!freeCam)stepPlayer(dt);
 render(dt);hud(dt);animalVoices(dt);
 const st=player.st;
 soundtrack?.update(st,orbit.yaw,regionAt(st.s).index,currentDay(st.s),false,options.volume,options.music,caption,simTime,RS.residents.working);
 saveAcc+=dt;if(saveAcc>5){saveAcc=0;save();}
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
   controls.keyboard(e.code,true,surveying);
 });
 addEventListener('keyup',e=>controls.keyboard(e.code,false));
 addEventListener('mousemove',e=>{
   if(!playing()||menus.active||(document.pointerLockElement!==cv&&!(e.buttons&1)))return;
   controls.pad=false;
   // Drop a synthetic recenter event on capture; regular deltas are queued
   // for the next frame and applied to the active camera only.
   if(performance.now()-lockTime<80&&Math.hypot(e.movementX,e.movementY)>140)return;
   mouse.add(e.movementX,e.movementY,options.sensitivity*(!surveying&&controls.down('mark') ? .5 : 1));
 });
 cv.addEventListener('wheel',e=>{
   e.preventDefault();if(!playing()||menus.active||freeCam||options.firstPerson||!e.deltaY)return;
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
 RS=await createScene(cv,world);rooms=roomIndex([...RS.masonry.rooms,...RS.villages.flatMap(t=>t.houses)]);
 (window as any).__dbgRS=RS;(window as any).__dbgWorld={world,sampleField,sunDir,getPhi:()=>phi};
 resize();addEventListener('resize',resize);RS.masonry.bridge=book.ink.includes('mill');
 player=createPlayer({ground:solidGround,platform:(s,z,h)=>RS.masonry.support(s,z,h),water:(s,z)=>sampleField(world.water,s,z),circ:CIRC,halfWidth:HW,ceiling:R-50,collide:collideHouses},opening.s,opening.z);
 hero=createMaren(RS.scene,RS.uSunE,RS.surfaces.cloth);restore();hero.update(.02,player.st,0);
 menus=folio(world,book,controls,player.st,()=>phi,save,()=>restore(true),lock,toast,{
   eye:()=>surveying?cam:null,fly:startSurvey,leave:leaveSurvey,
 });
 $('sub').textContent='Lighting the valley…';
 placeCamera();RS.update(phi,0);
 await RS.renderer.compileAsync(RS.scene,RS.camera);
 if(book.duration>0)$('begin').textContent='Continue';
 $('entries').hidden=false;$('sub').hidden=true;input();
  // debug hooks for tools/shots.mjs and tools/perf.mjs
  (window as any).__dbg = {
    ready: true, book, controls, menus, save, sight, solidGround, collideHouses, stepPlayer, restore, interact, tLoad, world, RS, cam, surveying:()=>!!surveying, arm:()=>boom, cameraLand, frames: () => frameCount, jsMs: () => jsAcc, scale: () => renderScale, fixScale(v: number) { renderScale = v; resize(); (window as any).__noAdapt = true; },
    /** s along the ring, z across, height above ground, yaw/pitch in degrees */
    setView(s: number, z: number, agl: number, yawDeg: number, pitchDeg: number) { freeCam = true; cam.s = wrap(s); cam.z = z; cam.h = ground(cam.s, z) + agl; cam.yaw = yawDeg * Math.PI / 180; cam.pitch = pitchDeg * Math.PI / 180; },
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
    setWorldCam(pos: number[], tgt: number[], up: number[]) { freeCam = true; override = { pos, tgt, up }; },
    /** light as `d` radians past local noon where the player stands */
    sky(d: number) { phi = skyFor(player ? player.st.s : cam.s, d); },
    player: () => player, hero: () => hero, orbit, setFree(v: boolean) { freeCam = v; override = null; },
    async renderShot(n = 6, seconds=simTime) {
      document.body.classList.add('playing');
      for (let i = 0; i < n; i++) { placeCamera(); RS.update(phi, seconds); updateExposure(0.016, true); RS.render(); }
      await (RS.renderer.backend as any).device.queue.onSubmittedWorkDone();
      return { tiles: RS.tiles, trees: RS.trees() };
    },
  };
  if (!/[?&]manual/.test(location.search)) requestAnimationFrame(frame);
}
boot().catch(e=>{console.error(e);$('sub').hidden=false;$('sub').textContent='Unable to start. '+e.message;});
