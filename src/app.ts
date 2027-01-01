import {frameBudget,FrameMeter} from './render/frame-budget.ts';
import { currentAt } from './ring/water.ts';
// Thin desktop entry: the simulation, atlas, input, score and land keep
// separate state. Survey flight is independent of developer render overrides.
import * as THREE from 'three/webgpu';
import { CIRC, R, HW, sunLit, availableSky, DAY_LENGTH, nextRest, stripToWorld, sunDir, skyFor } from './ring/const.ts';
import { loadWorld, sampleField, type WorldData } from './ring/data.ts';
import { CEILING, blocksSight, insideRoom, roomAt, nearRoom, roomLocal, roomFloor, roomSoffit, roomRoof, roomIndex, pushRoom, sweepWalls } from './ring/rooms.ts';
import { localToStrip, villageMaskAt } from './ring/villages.ts';
import { landfall } from './game/landfall.ts';
import { Neighbours } from './game/neighbours.ts';
import { wrap,offset,type Point } from './ring/country.ts';
import { channelAt } from './ring/spillway.ts';
import { dispatchAt } from './ring/dispatch.ts';
import { islandView, poolCurrent, skyPoolAt } from './ring/sky-islands.ts';
import { crossing, rememberBoards, restoreBoards } from './ring/masonry.ts';
import { footing as hoofGround, alight, saddleTop, ride as lope, seatRise, saddleHeight, type Mount, type Path } from './ring/bridle.ts';
import { clearHull, rippleAtBlade, row, type Voyage } from './ring/boatways.ts';
import { locality } from './ring/atlas.ts';
import { regionAt } from './ring/regions.ts';
import { createScene, nearSpacing, type RingScene } from './render/scene.ts';
import { bearing } from './audio/spatial.ts';
import { createSound } from './audio/sound.ts';
import { soundscape } from './audio/valleys.ts';
import { createPlayer,P,type Mode,type World,type Player } from './game/player.ts';
import { loadTraveller } from './render/traveller.ts';
import { createMaren } from './render/maren.ts';
import { settings,resume,store,blank,opening,checkpoint,recordTravel,restorePosition } from './game/shelf.ts';
import { withinReach, facing, acrossWall } from './game/reach.ts';
import { Controls } from './game/controls.ts';
import { applyTitleLang, tr } from './ui/i18n.ts';
import { advanceFlight,aerialView } from './game/flight.ts';
import { MouseLook,type View } from './game/camera.ts';
import { createFollow, DEFAULT_ORBIT } from './game/follow.ts';

import { $,createHud } from './ui/hud.ts';
import { folio } from './game/folio.ts';
import { fieldAtlas } from './game/atlas.ts';
import { completeSpot } from './game/quests.ts';
import { createQuestSpotVisuals } from './game/quest-spots.ts';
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
const orbit={yaw:opening.yaw,pitch:-.155,dist:DEFAULT_ORBIT};
let tracking:ReturnType<typeof createFollow>;
let world:WorldData,RS:RingScene,rooms:ReturnType<typeof roomIndex>,player:Player,hero:Awaited<ReturnType<typeof createMaren>>,questVisuals:ReturnType<typeof createQuestSpotVisuals>;

let menus:ReturnType<typeof folio>,soundtrack:ReturnType<typeof soundscape>|null=null;
const sound=createSound();
let phi=skyFor(cam.s,-.49),simTime=0,exposure=1,hudAcc=0,saveAcc=0,frameCount=0,last=0,jsAcc=0,fps=60;
const cv=$('gl') as HTMLCanvasElement;
const playing=()=>document.body.classList.contains('playing');
// A body in the shadow of the far hull can still have positive solar
// elevation. Use the same aperture as the village lamps, not just a clock.
function daylight(s:number,h:number,z:number){
 const L=sunDir(phi),angle=s/R;
 return sunLit(stripToWorld(s,h,z),L)*ss(-.04,.12,L[1]*Math.cos(angle)-L[0]*Math.sin(angle));
}
const display=createHud(controls),{caption,toast}=display;
const toastMs=(d?:number,fallback=5600)=>d===undefined?fallback:d<100?d*1000:d;
function signal(msg:string){if(msg==='turn')soundtrack?.cue('turn');else toast(msg);}
let warned=false;
let aboard:Voyage|null=null,mounted:Mount|null=null;
// A roadside rest borrows the same seated body as a passage. Keep the
// approach as the standing place; never save the bench as a walking floor.
let footing:(Point&{h:number})|null=null;
// Keep the approach as the checkpoint, not a pose inside the bed.
let resting=false,sleepLeft=0;
const approach={yaw:0,pitch:0};
function restView(){
 const st=player.st;
 orbit.yaw=options.firstPerson?st.yaw:Math.atan2(st.z-footing!.z,st.s-footing!.s);
 orbit.pitch=options.firstPerson?.62:-.61;
}
function stand(){
 if(!footing)return;
 Object.assign(player.st,footing,{yaw:orbit.yaw});footing=null;
 if(resting){
   RS.residents.guestOf=null;resting=false;sleepLeft=0;hudAcc=1;
   Object.assign(orbit,approach);player.st.yaw=approach.yaw;
 }
}
function save(preferencesOnly=false){
 if(manual)return;
 if(!preferencesOnly&&playing()){
   book.clock=phi;
   book.bridgeDown=RS.masonry.targetDown;
   book.wards=RS.residents.remember();
   book.shutters=rememberBoards(RS.windows);
   book.delays=RS.boats.fleet.map(v=>v.pilot.late());
   book.boats=RS.boats.dinghies.map(({route:{s,z,yaw}})=>({s,z,yaw,h:water(s,z)}));
   book.stock=RS.mounts.animals.map(({s,z,h,yaw})=>({s,z,h,yaw}));
   if(mounted)book.saddle={index:RS.mounts.animals.indexOf(mounted),yaw:orbit.yaw,pitch:orbit.pitch};
   else delete book.saddle;
   if(aboard)book.passage={index:RS.boats.all.findIndex(v=>v.route===aboard),yaw:orbit.yaw,pitch:orbit.pitch};
   else delete book.passage;
   if(cameraMode==='body'&&!aboard&&!footing&&!mounted)checkpoint(book,player.st,orbit,water(player.st.s,player.st.z));
 }
 if(!store(preferencesOnly?null:book,options)&&!warned){warned=true;toast('Local saves unavailable in this window');}
}
function restore(recover=false){
 stopTalk();
 if(mounted)mounted.turn=mounted.speed=0;
 aboard=null;footing=null;mounted=null;resting=false;sleepLeft=0;RS.residents.guestOf=null;
 orbit.pitch=options.firstPerson?-.055:-.155;
 restorePosition(book,player,physics,orbit,recover);
 tracking.reset(orbit.dist);
 controls.clear();mouse.reset();
}
function lock(){if(!controls.pad&&playing()&&!menus.active&&document.pointerLockElement!==cv){try{cv.requestPointerLock()?.catch(()=>{});}catch{/* dragging is also supported */}}}
function newLanding(last?:Point){
 return landfall({
   terrain:RS.groundAt,
   dryAndClear(s,z,h){
     if(water(s,z,h)>h-.16||platform(s,z,h+.5,true)>h-.2||physics.soffit!(s,z,h)<h+3)return false;
     const [x,y]=collideHouses(s,z,.84,h);
     return Math.hypot(offset(x-s),y-z)<.001;
   },
   clearScenery(s,z,h){
     if(RS.bellcaps.some(([x,y,k])=>Math.hypot(offset(x-s),y-z)<.8*k+2))return false;
     if(RS.residents.people.some(w=>Math.hypot(offset(w.s-s),w.z-z)<3)||
       RS.mounts.animals.some(m=>Math.hypot(offset(m.s-s),m.z-z)<4))return false;
     for(const herd of RS.fauna.pastures)if(herd.beasts.some(b=>Math.hypot(offset(b.s-s),b.z-z)<3))return false;
     RS.prepareScenery(s,z,h);
     for(const list of [RS.trunks,RS.boulders])for(const v of list)
       if(Math.hypot(offset(v.s-s),v.z-z)<v.r+2)return false;
     return true;
   },
 },last);
}
function enter(lastPlace?:Point){
 if(menus.active||playing())return;
 const fresh=book.duration===0&&!book.rest&&!book.wingSave&&!book.passage&&!book.saddle;
 nearby.clear();
 const quay=fresh&&(window as any).__quayStart===true;
 if(fresh)book.rest=quay?{...opening}:newLanding(lastPlace);
 sound.start();if(!soundtrack)soundtrack=soundscape(sound.context(),(s,z,h)=>({
   interior:roomAt(rooms(s,z),s,z,h),
   soffit:RS.masonry.soffit(s,z,h),ground:RS.groundAt(s,z),bank:RS.bankAt(s,z),dry:RS.dryAt(s,z),canopy:RS.canopyAt(s,z),
   paved:(villageMaskAt(RS.villages,s,z)?.[0]??0)>101||Math.abs(h-RS.masonry.support(s,z,h))<.04,
 }));
 document.body.classList.add('playing');cameraMode='body';override=null;
 phi=fresh?skyFor(book.rest!.s,-.78):book.clock;
 const start=book.wingSave??book.rest??opening;
 RS.prepareScenery(start.s,start.z,start.h);
 trackNeighbours(start);
 restore();
 if(quay&&options.firstPerson)orbit.pitch=.13;
 // The active-world clock resumes the rowers and feeding runs together.
 simTime=book.duration;
 restoreBoards(RS.windows,book.shutters);
 // Seed the new street before its first frame, not one frame later
 // with the title view's herd and shutters. Load exact routes last.
 RS.advance(0,phi,simTime,player.st.s,player.st.z);
 RS.residents.restore(book.wards);
 trackNeighbours();
 RS.boats.fleet.forEach((v,i)=>v.pilot.at(simTime,book.delays?.[i]??0));
 const ticket=book.passage,boat=ticket&&RS.boats.all[ticket.index];
 const last=book.saddle,m=last&&RS.mounts.animals[last.index];
 if(last&&m){
   mounted=m;
   player.resetMotion();player.st.yaw=m.yaw;
   orbit.yaw=last.yaw;orbit.pitch=last.pitch;
   rideOverland(0);
 }else if(ticket&&boat){
   aboard=boat.route;player.resetMotion();
   player.st.yaw=RS.boats.seat(aboard,simTime).yaw;
   orbit.yaw=ticket.yaw;orbit.pitch=ticket.pitch;
   rowBoat(0);
 }else stepPlayer(.001);
 render(.016);lock();if(fresh)save();
}
// Keep a flock from turning a modest per-animal call rate into a chorus.
let voiceT=0,flockRest=0,herdRest=0;
function listener(){
  const {s,z,h}=player.st;
  return {s,z,h:h+P.eye,yaw:cam.yaw};
}
function animalPosition(b:{s:number;z:number;size:number}){
  return bearing(listener(),{s:b.s,z:b.z,h:RS.groundAt(b.s,b.z)+1.2*b.size});
}
function animalVoices(dt: number) {
  sound.update();
  voiceT += dt; if (voiceT < 0.25 || !sound.running) return;
  const step = voiceT; voiceT = 0;flockRest-=step;herdRest-=step;
  const {s,z,h}=listener(),surface=water(s,z,h);
  sound.listenerDepth(surface>RS.groundAt(s,z)+.05?surface-h:0);
  for (const hd of RS.fauna.herds.values()) {
    if(herdRest>0)break;
    for (const b of hd.beasts) {
      if (Math.random()<step/62 && animalPosition(b).dist<86) {
        sound.play({ kind: 'woolback', position:()=>animalPosition(b), pitch: b.size < 0.7 ? 1.5 : 0.85 + 0.3 * ((b.coat * 7) % 1) });
        herdRest=9+Math.random()*17;break;
      }
    }
  }
  if(flockRest>0)return;
  for (let i = 0; i < RS.fauna.birds.length; i++) {
    if(Math.random()>=step/49)continue;
    const position=()=>{
      const [s,z,h]=RS.fauna.birdAt(i,simTime);
      return bearing(listener(),{s,z,h});
    };
    if(position().dist<245){
      sound.play({kind:'driftwing',position,pitch:.85+.3*RS.fauna.birds[i][6]});
      flockRest=14+Math.random()*25;break;
    }
  }
}

function water(s:number,z:number,h=player?.st.h??0){return skyPoolAt(s,z,h)??channelAt(s,z,h)??sampleField(world.water,s,z);}
function ground(s:number,z:number){return Math.max(RS.groundAt(s,z),water(s,z));}
const nearby=new Neighbours();
function trackNeighbours(p:Point&{h:number;mode?:string}=player.st,range=12){
  nearby.clear();
  // Flight supplies the travel sweep in addition to the default
  // 12 m neighbourhood. Do not lose that margin at long zoom.
  if(!options.firstPerson)range+=Math.max(0,tracking.range(p.h,orbit.dist)-12);
  const reach=Math.max(range,24);
  for(let i=0;i<RS.bellcaps.length;i++){
    const [s,z,size,,seed]=RS.bellcaps[i];
    if(Math.abs(offset(s-p.s))>reach+size||Math.abs(z-p.z)>reach+size||
      Math.abs(p.h-RS.groundAt(s,z))>reach+size)continue;
    const shell=RS.bellHull(i);
    nearby.addCap(shell);
    // Tapered stem sections follow the same lean as the crown.
    const a=seed*6.283,lean=(seed*13.7%1-.5)*.22*size;
    for(const [bottom,top,r] of [[-.09,.115,.123],[.115,.36,.083],[.36,.47,.114],[.47,.68,.099]]){
      const d=lean*((bottom+top)*.5)**2;
      nearby.add(s+d*Math.cos(a),z+d*Math.sin(a),shell.base+bottom*size,(top-bottom)*size,r*size);
    }
  }
  nearby.scenery(p.s,p.z,p.h,RS.trunks,RS.boulders,range,surveying());
  nearby.sealScenery();
  for(const w of RS.residents.people){
    if(Math.abs(offset(w.s-p.s))>21||Math.abs(w.z-p.z)>21)continue;
    if(w.sleep>.5){
      const f=w.house.heading;
      for(const u of [-.56,0,.56])nearby.add(w.s+u*Math.cos(f),w.z+u*Math.sin(f),w.house.floor+w.homeLife.surface,.39,.32);
    }else nearby.add(w.s,w.z,w.height,1.82*w.scale,.31*w.scale);
  }
  for(const b of RS.wood.near)nearby.add(b.s,b.z,b.h,.55*b.size,.263*b.size);
  for(const b of RS.fauna.shoals.near)nearby.add(b.s,b.z,b.h-.083*b.size,.17*b.size,.125*b.size);
  for(const [i,b] of RS.fauna.birds.entries()){
    if(Math.abs(offset(b[0]-p.s))>b[2]+32||Math.abs(p.z-b[1])>b[2]+32)continue;
    const [s,z,h,yaw,k,bank]=RS.fauna.birdAt(i,simTime);
    if(Math.abs(h-p.h)>18||Math.abs(offset(s-p.s))>30||Math.abs(z-p.z)>30)continue;
    const c=Math.cos(yaw)*k,v=Math.sin(yaw)*k;
    for(const u of [-.88,0,.87,1.68])nearby.add(s+c*u,z+v*u,h-.32*k,k*.68,k*.41);
    for(const sign of [-1,1])for(let j=1;j<=6;j++){
      const x=sign*j*Math.cos(bank),y=h+k*(sign*j*Math.sin(bank)+.34*Math.sin(j/2));
      const t=.38-.031*j*j;
      nearby.add(s-v*x+c*t,z+c*x+v*t,y-.102*k,.28*k,(.86-j*.064)*k);
    }
  }
  for(const m of RS.mounts.animals){
    if(m===mounted||Math.abs(offset(m.s-p.s))>21||Math.abs(m.z-p.z)>21)continue;
    for(const x of [-.71,0,.71,1.46]){
      nearby.add(m.s+x*Math.cos(m.yaw),m.z+x*Math.sin(m.yaw),m.h,x>1?1.94:1.61,x>1?.314:.549);
    }
  }
  for(const herd of RS.fauna.herds.values())for(const b of herd.beasts){
    if(Math.abs(offset(b.s-p.s))>21||Math.abs(b.z-p.z)>21)continue;
    const k=b.size,x=k*Math.cos(b.hd),y=k*Math.sin(b.hd),floor=RS.groundAt(b.s,b.z);
    for(const sign of [-1,1])nearby.add(b.s+sign*x*.52,b.z+sign*y*.52,floor,1.66*k,.646*k);
    nearby.add(b.s+1.36*x,b.z+1.36*y,floor,1.19*k,.34*k);
  }
}
const slideBodies=nearby.slide.bind(nearby);
const physics:World={ground:solidGround,platform,water,circ:CIRC,halfWidth:HW,
  soffit(s,z,h){
    let low=Math.min(RS.masonry.soffit(s,z,h),nearby.soffit(s,z,h,.16));
    for(const q of rooms(s,z))if(nearRoom(q,s,z)){
      const [x,t]=roomLocal(q,s,z);
      low=Math.min(low,roomSoffit(q,x,t,h));
    }
    return low;
  },
  solidGap(s,z,h){
    let g=h-RS.groundAt(s,z);
    if(g>0&&h<800){
      g=Math.min(g,RS.masonry.eyeGap(s,z,h,0),nearby.cameraGap(s,z,h,0));
      for(const q of rooms(s,z))if(nearRoom(q,s,z)&&h>=q.floor-.85){
        const [u,v]=roomLocal(q,s,z);
        const fl=roomFloor(q,u,v,h+.6);
        if(fl>-Infinity&&h>=fl-.85)g=Math.min(g,h-fl);
        const roof=roomRoof(q,u,v,Infinity);
        if(!q.room!.stairs&&h<=roof&&h>=q.floor+CEILING-.12)g=Math.min(g,-.25);
        if(h>=q.floor&&h<q.floor+CEILING&&blocksSight(q,u,v,h-q.floor))g=Math.min(g,-.25);
      }
    }
    return g;
  },
  current:(s,z,h,d)=>skyPoolAt(s,z,h)!==undefined?poolCurrent(s,z):currentAt(s,z,simTime,d),
  collide(s,z,r,h,fromS,fromZ){
    return sweepWalls(collideHouses,s,z,r,h,fromS,fromZ,slideBodies);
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
  c.position.set(p[0], p[1], p[2]);
  // Use the pitch tangent, not an up vector parallel to the sightline at the poles.
  c.up.copy(up).multiplyScalar(Math.cos(cam.pitch))
    .addScaledVector(t,-Math.sin(cam.pitch)*Math.cos(cam.yaw)).addScaledVector(zz,-Math.sin(cam.pitch)*Math.sin(cam.yaw));
  c.lookAt(p[0] + f.x, p[1] + f.y, p[2] + f.z);
  c.updateMatrixWorld();
}

function platform(s:number,z:number,h?:number,includeRoof=false){
  let support=h===undefined?-Infinity:RS.masonry.support(s,z,h);
  if(h!==undefined&&!mounted)support=Math.max(support,saddleTop(RS.mounts.animals,s,z,h));
  for(const q of rooms(s,z))if(nearRoom(q,s,z)){
    const [x,d]=roomLocal(q,s,z);
    support=Math.max(support,roomFloor(q,x,d,h));
    if(includeRoof&&h!==undefined)support=Math.max(support,roomRoof(q,x,d,h));
  }
  return support;
}
function solidGround(s:number,z:number,h?:number){
  return Math.max(RS.groundAt(s,z),platform(s,z,h,true),h===undefined?-Infinity:nearby.support(s,z,h));
}
function collideHouses(s:number,z:number,r:number,h:number,bodyHeight=1.8):[number,number]{
  for(const boat of RS.boats.all)if(Math.abs(offset(s-boat.s))<3.4)[s,z]=clearHull(s,z,h,r,bodyHeight,boat);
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
 if(resting&&!options.firstPerson)orbit.pitch=Math.min(-.24,orbit.pitch);
 const oldH=st.h,oldMode=st.mode;
 const input=ctl.travel(orbit);
 // Keep flying straight while looking through the glass. The pilot can
 // still bank with the stick.
 if(st.mode==='glide'&&ctl.down('mark')){
   input.camYaw=st.yaw;
   input.pitch=0;
 }
 if(footing){
   if(input.jumpPressed||input.downPressed||Math.hypot(input.moveX,input.moveY)>.08){
     if(resting)input.jump=input.jumpPressed=false;
     stand();
   }
   else{followBody(dt,oldH,oldMode);return;}
 }
 const heading=st.yaw,fromS=st.s,fromZ=st.z;
 player.update(dt,input);
 if(oldMode==='glide'&&st.mode==='glide'&&input.moveX&&!ctl.down('mark')){
   // Follow a sustained bank so a held stick can turn past 90 degrees.
   const turn=st.yaw-heading;
   if(turn*input.moveX>0)orbit.yaw+=Math.sign(turn)*Math.min(Math.abs(turn),Math.abs(input.moveX)*dt*3.1);
 }
 for(const e of st.events){
   if(e==='open-wing')soundtrack?.cue('wing');
   if(e==='enter-water')soundtrack?.cue('water');
   if(e==='hard-landing'){caption('A heavy landing');soundtrack?.cue('land');}
 }
  if(st.mode==='air'&&st.h>oldH&&RS.masonry.eyeGap(st.s,st.z,st.h+1.83,.024)<0){
    st.h=oldH;st.vh=0;
  }
  // A jump inside a room meets the underside; a glider above the roof is unaffected.
  for (const q of rooms(st.s,st.z)) if (!q.room!.stairs && nearRoom(q,st.s,st.z) && oldH < q.floor+CEILING-1) {
    const [x,z] = roomLocal(q,st.s,st.z);
    if (insideRoom(q,x,z) && st.h > q.floor+CEILING-1.9) {
      st.h = q.floor+CEILING-1.9; st.vh = Math.min(0,st.vh);
    }
  }

  // The collision solver can shorten a step. Drive both views, the
  // footprint and the sound from the ground actually covered.
  const walked=oldMode==='ground'&&st.mode==='ground'?Math.hypot(offset(st.s-fromS),st.z-fromZ):0;
  followBody(dt,oldH,oldMode,walked);
}
function followBody(dt:number,oldH:number,oldMode:Mode,walked=0){
  const st=player.st;
  const previous=hero.step();
  const stroke=aboard&&!Array.isArray(aboard)?aboard.stroke:undefined;
  const seated=!!(aboard||footing||mounted);
  // On stairs the controller deliberately ignores cliff sliding. The
  // planted boot still needs the grade, including when walking down.
  if(st.mode==='ground'&&!seated){
    const stair=RS.masonry.stairAt(st.s,st.z,st.h);
    if(stair){st.groundS=stair.across?stair.grade:0;st.groundZ=stair.across?0:stair.grade;}
  }
  hero.update(dt,st,simTime,daylight(st.s,st.h+1.4,st.z),seated,stroke,walked,resting,orbit.pitch);
  const landing=oldMode==='air'||oldMode==='glide'||oldMode==='mantle';
  const stride=oldMode==='ground'&&previous!==hero.step()&&walked>.22*dt;
  if(st.mode==='ground'&&!seated&&(stride||landing)){
    const side=hero.step()%2?-1:1,yaw=st.speed>.1?Math.atan2(st.vz,st.vs):st.yaw;
    const wet=water(st.s,st.z,st.h)>st.h+.024;
    if(!st.events.includes('hard-landing'))soundtrack?.step(side,wet);
    if(wet)
      RS.traces.splash(st.s-.114*side*Math.sin(yaw),st.z+.114*side*Math.cos(yaw),simTime,.49,st.h);
    else if(Math.abs(st.h-RS.groundAt(st.s,st.z))<.09)RS.traces.tread(st.s,st.z,yaw,side,simTime);
  }
  if(st.mode==='swim'&&st.submerged<.57&&(oldMode!=='swim'||st.speed>.42))
    RS.traces.splash(st.s,st.z,simTime,oldMode==='swim'?Math.min(.68,.26+.11*st.speed):1.4,st.h,oldMode==='swim'?st:undefined);
  if(aboard&&!Array.isArray(aboard)&&Math.abs(aboard.speed)>.48){
    const trail=2.36*Math.sign(aboard.speed);
    RS.traces.splash(aboard.s-trail*Math.cos(st.yaw),aboard.z-trail*Math.sin(st.yaw),simTime,Math.min(.9,.25+.13*Math.abs(aboard.speed)),st.h,aboard);
  }
  RS.residents.visitor=mounted??st;RS.fauna.visitor=mounted??st;
  const glass=!surveying()&&controls.down('mark');
  const view=tracking.frame(dt,st,oldH,oldMode,orbit,glass?{...options,firstPerson:true}:options,hero.group.matrix.elements,seated,seated||(glass&&st.mode!=='mantle')?0:hero.weight(),resting);
  Object.assign(cam,view.eye);
  hero.group.visible=view.visible;
  follow=view.transform;
}
function updateExposure(dt: number, instant = false) {
  // Adapt to the local opening, not to the proportion of bright sky on
  // screen. The far shore must not turn night back into noon.
  const target = 1.06 + 1.07 * (1 - availableSky(cam.s, cam.h, cam.z, sunDir(phi)));
  const rate=target>exposure ? .92 : 2.6;
  exposure = instant ? target : exposure + (target-exposure)*(1-Math.exp(-dt*rate));
  RS.renderer.toneMappingExposure = exposure;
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
  RS.update(phi, simTime);
  if(aboard&&!Array.isArray(aboard)){
    const craft=RS.boats.dinghies.find(v=>v.route===aboard);
    if(craft)hero.takeOars(craft.oars);
  }
  const reins=!mounted||Math.cos(cam.yaw-mounted.yaw)>.59&&Math.abs(cam.pitch)<1.02;
  hero.eye(lens,!resting&&reins&&cameraMode!=='fixed'&&options.firstPerson&&playing()&&(surveying()||!controls.down('mark'))&&lens.fov>58,dt,player.st,simTime,options.motion,cam.pitch);
  RS.mounts.update(simTime,cam,mounted,solidGround,hero.hand);
  updateExposure(dt);
  RS.render();
  if(!manual){
    const queue=(RS.renderer.backend as any).device?.queue;
    if(queue){
      inFlight++;
      queue.onSubmittedWorkDone().then(completeFrame,completeFrame);
    }
  }
}

// dynamic resolution: the render scale follows the frame rate, so a warm, throttled
// MacBook Air keeps its smoothness and a cool one gets the sharper picture
// Start from a pixel budget, not a fraction of an arbitrarily large
// monitor. Fixed-scale studies deliberately bypass the live budget.
const pixels=()=>Math.max(1,innerWidth*innerHeight);
const density=()=>Math.min(2,devicePixelRatio);
const meter=new FrameMeter();
let budget=frameBudget(pixels(),density());
let renderScale=budget.start,failedAt=9,retryAfter=0;
const failedEye=new THREE.Vector3(),failedAim=new THREE.Vector3(),aimDir=new THREE.Vector3();
function adaptResolution(dt:number){
  if((window as any).__noAdapt)return;
  const decision=meter.sample(dt,renderScale<budget.normal);
  if(!decision)return;
  const {low,normal,high}=budget;
  const lens=RS.camera;
  lens.getWorldDirection(aimDir);
  if(lens.position.distanceToSquared(failedEye)>55**2||aimDir.dot(failedAim)<.68)failedAt=9;
  let next=renderScale*decision.factor;
  if(decision.factor<1){
    // Once in the reserve, never jump back to the normal floor just
    // because the previous downshift worked. Recover in small steps.
    next=Math.max(next,decision.reserve?low:Math.min(normal,renderScale));
    if(next<renderScale-.01){
      failedAt=renderScale;retryAfter=performance.now()+12000;failedEye.copy(lens.position);failedAim.copy(aimDir);
    }
  }else{
    // A temporary stall must not lock a stationary player at low
    // density forever. Only a sustained calm period requests a retry.
    if(next>=failedAt-.01&&performance.now()<retryAfter)return;
    if(renderScale<normal)next=Math.min(next,normal);
    else if(performance.now()-lastTurn<900)return;
  }
  next=Math.max(low,Math.min(high,next));
  if(Math.abs(next-renderScale)>.01){renderScale=next;resize();}
}
function resize() {
  // Setting pixel ratio and then size separately clears the canvas twice.
  if(!innerWidth||!innerHeight)return;
  RS.renderer.setDrawingBufferSize(innerWidth,innerHeight,density()*renderScale);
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
function startSurvey(point?:Point|View){
 stopTalk();
 stand();
 if(mounted)dismount(true);
 if(aboard){if(!Array.isArray(aboard))aboard.speed=aboard.pull=aboard.turn=0;aboard=null;player.resetMotion();player.st.mode='air';}
 if(!surveying())save();
 const st=player.st;
 tracking.clearSamples();
 cameraMode='survey';override=null;
 if(!point)placePilot({h:Math.max(st.h,tracking.drySurface(st.s,st.z))+P.eye});
 else if('pitch' in point)placePilot(point);
 else placePilot(islandView(point.s,point.z)??aerialView(point,-.94,tracking.drySurface));
 mouse.reset();hudAcc=1;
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
 controls.endFlight();mouse.reset();hudAcc=1;
 save();
}
function fly(dt:number){
 if(controls.take('guide'))$('hud').hidden=!$('hud').hidden;
 steer(dt);tracking.clearSamples();
 const st=player.st,oldH=st.h;
 advanceFlight(st,dt,controls.travel(orbit),tracking.drySurface,physics,rooms,RS.masonry,reach=>trackNeighbours(st,reach));
 followBody(dt,oldH,'flight');
}
function crossingOccupied(){
 const onDeck=(q:Point)=>Math.abs(q.s-crossing.s)<crossing.width/2+.45&&Math.abs(q.z)<crossing.leaf+1.35;
 const st=player.st;
 return (onDeck(st)&&st.h>crossing.h-1&&st.h<crossing.h+2)||
   RS.residents.people.some(w=>w.post==='miller'&&onDeck(w))||
   RS.mounts.animals.some(m=>onDeck(m)&&Math.abs(m.h-crossing.h)<1.5);
}
function atCrossing(){
 const {s,z,h}=player.st;
 return !RS.masonry.moving&&Math.abs(h-crossing.h)<1.35&&Math.abs(s-crossing.s)<crossing.width/2&&
   Math.abs(z)>(RS.masonry.bridge?crossing.leaf+1.35:crossing.leaf)&&
   crossing.winches.some(d=>Math.abs(Math.abs(z)-d)<4.15);
}
const bridlePath:Path={ground:solidGround,water,blocked(s,z,h,r,height,a,b){
 const [x,y]=collideHouses(s,z,r,h,height);
 if(Math.abs(x-s)+Math.abs(y-z)>.001)return true;
 const [u,v]=nearby.slide(s,z,r,h,a,b,height);
 return Math.abs(u-s)+Math.abs(v-z)>.001;
}};
function rideOverland(dt:number){
 const m=mounted!;
 const st=player.st,oldH=st.h,yaw=m.yaw;
 steer(dt);
 lope(m,dt,controls.travel(orbit),bridlePath,(s,z,a,side,row)=>{
   const h=RS.groundAt(s,z);
   if(Math.abs(m.h-h)<1.08){
     if(water(s,z)>h+.014)RS.traces.splash(s,z,simTime,.67,h);
     else RS.traces.cleft(s,z,a,simTime);
   }
   soundtrack?.hoof(side,row,Math.abs(m.speed));
 });
 orbit.yaw+=m.yaw-yaw;
 Object.assign(st,{mode:'ride',s:m.s,z:m.z,yaw:m.yaw,h:m.h+saddleHeight+(options.motion?seatRise(m):0),
   speed:Math.abs(m.speed),vs:m.speed*Math.cos(m.yaw),vz:m.speed*Math.sin(m.yaw)});
 followBody(dt,oldH,'ride');
}
function dismount(fly=false){
 const m=mounted!;
 const exit=alight(bridlePath,m,orbit.yaw);
 if(!fly&&!exit){toast('Find room to step down');return;}
 m.speed=m.turn=0;mounted=null;player.resetMotion();
 // Launch from above the saddle, never from the middle of the animal.
 if(fly)Object.assign(player.st,{mode:'air',h:m.h+2.07,yaw:orbit.yaw});
 else Object.assign(player.st,exit);
 trackNeighbours();
 soundtrack?.cue('tack');
}
function rowBoat(dt:number){
 if(!aboard)return;
 const boat=aboard;
 if(!Array.isArray(boat)){
   const level=water(boat.s,boat.z);
   const dipping=row(boat,dt,controls.movement(),(s,z,r)=>{
     const h=water(s,z);
     if(Math.abs(h-level)>.32||h-RS.groundAt(s,z)<.54||RS.masonry.eyeGap(s,z,h+.37,r)<0)return false;
     for(const v of RS.boats.all){
       if(v.route===boat||Math.abs(offset(s-v.s))>4)continue;
       const [x,t]=clearHull(s,z,h-.1,r,1,v);
       if(x!==s||z!==t)return false;
     }
     return true;
   },currentAt(boat.s,boat.z,simTime));
   if(dipping){
     soundtrack?.cue('oar');
     for(const k of [-1,1])if((dipping&(k>0?2:1))&&!RS.boats.highBank(boat,k,level)){
       const {s,z}=rippleAtBlade(boat,k);RS.traces.splash(s,z,simTime,1);
     }
   }
 }
 const st=player.st,p=RS.boats.seat(boat,simTime),oldH=st.h;
 steer(dt);
 const delta=p.yaw-st.yaw;
 orbit.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta));
 const seat=Array.isArray(boat)?1.35:.18;
 const {heave,pitch}=RS.boats.motion(boat,simTime);
 const bob=options.motion?heave-seat*pitch:0;
 Object.assign(st,p,{h:water(p.s,p.z)+.427+bob});
 followBody(dt,oldH,'ground');
}
function stepOff(jump:boolean){
 if(!aboard)return;
 const st=player.st,side=Math.sin(orbit.yaw-st.yaw)>=0?1:-1;
 let exit=RS.boats.seat(aboard,simTime,side);
 const v=RS.boats.at(aboard,simTime).speed;
 const level=water(st.s,st.z);
 // Prefer the landing on a normal dismount. A jump follows the eye.
 const other=RS.boats.seat(aboard,simTime,-side);
 const deck=(p:Point)=>solidGround(p.s,p.z,level+1.27);
 if(!jump&&deck(exit)<level&&deck(other)>level&&deck(other)<level+1.29)exit=other;
 if(deck(exit)>level+1.36)exit=other;
 if(!Array.isArray(aboard))aboard.speed=aboard.pull=aboard.turn=0;
 aboard=null;player.resetMotion();
 Object.assign(st,exit,{h:Math.max(level+.43,deck(exit)),mode:'air',vh:jump?3.2:0,
   vs:v*Math.cos(exit.yaw),vz:v*Math.sin(exit.yaw)});
}
function stopTalk(){
 const talk=RS.residents.talk;
 if(!talk.greeted)return;
 talk.end();display.conversation(null);hudAcc=1;
}
function action(){
 if(surveying()||controls.down('mark')||RS.residents.talk.active)return null;
 if(mounted)return {label:'Dismount' as const};
 if(resting){
   if(sleepLeft)return {label:'Wake up' as const};
   return nextRest(player.st.s,phi);
 }
 if(footing)return {label:'Stand up' as const};
 if(aboard)return {label:'Leave skiff' as const};
 if(atCrossing())return {label:RS.masonry.waiting?'Cancel lift' as const:RS.masonry.bridge?'Raise bridge' as const:'Lower bridge' as const};
 return withinReach(player.st,orbit,RS,rooms,book.unlit);
}
function interact(){
 const target=action();if(!target)return;
 if('record' in target){
   const {name,entry}=target.record;
   soundtrack?.cue('turn');toast(name+'  ·  '+entry,7400);return;
 }
 if('register' in target){
   soundtrack?.cue('turn');toast(dispatchAt(target.register,simTime),5500);return;
 }
 if(target.label==='Dismount'){dismount();hudAcc=1;return;}
 if(target.label==='Ride Woolback'){
   save();player.resetMotion();mounted=target.mount;
   orbit.yaw=player.st.yaw=mounted.yaw;
   orbit.pitch=options.firstPerson?-.112:-.216;
   trackNeighbours();soundtrack?.cue('tack');hudAcc=1;
   return;
 }
 if(target.label==='Wake resident'){
   RS.residents.wake(target.resident);hudAcc=1;return;
 }
 if('seconds' in target){
   sleepLeft=target.seconds;hudAcc=1;return;
 }
 if(target.label==='Wake up'){stand();return;}
 if(target.label==='Lie down'){
   const {s,z,h}=player.st;
   save();footing={s,z,h};player.resetMotion();
   approach.yaw=orbit.yaw;approach.pitch=orbit.pitch;
   RS.residents.guestOf=target.owner??null;
   Object.assign(player.st,target.bed);resting=true;hudAcc=1;
   restView();
   hudAcc=1;return;
 }
 if(target.label==='Sit down'){
   const {s,z,h}=player.st;
   save();footing={s,z,h};player.resetMotion();
   Object.assign(player.st,target.seat);
   orbit.yaw=target.seat.yaw;orbit.pitch=-.068;
   soundtrack?.cue('land');return;
 }
 if(target.label==='Stand up'){stand();return;}
 if('spot' in target){
   const res=completeSpot(book.ink,target.spot,options.lang);
   soundtrack?.cue(res.changed?'strike':'turn');
   if(res.toast)toast(res.toast,toastMs(res.duration,6200));
   if(res.changed){questVisuals.sync(book.ink);save();}
   hudAcc=1;return;
 }
 if(target.label==='Talk'){
   toast('');
   RS.residents.talk.talk(target.person,RS.masonry.bridge,options.lang,book.ink,(msg,dur)=>{
     questVisuals.sync(book.ink);
     save();
     if(msg)toast(msg,toastMs(dur,5600));
   });
   hudAcc=1;return;
 }
 hero.gesture(target.label==='Greet');
 if(target.label==='Board skiff'||target.label==='Take oars'){
   save();aboard=target.route;player.resetMotion();
   orbit.yaw=player.st.yaw=RS.boats.seat(aboard,simTime).yaw;
   orbit.pitch=Array.isArray(aboard)?-.21:-.38;
   soundtrack?.cue('land');caption('The boards creak underfoot');
 }else if(target.label==='Leave skiff'){
   stepOff(false);
 }else if(target.label==='Lower bridge'){
   RS.masonry.release();
   if(!book.ink.includes('mill'))book.ink.push('mill');
   save();
 }else if(target.label==='Raise bridge'||target.label==='Cancel lift'){
   RS.masonry.requestLift();
   if(RS.masonry.waiting&&crossingOccupied())toast('Waiting for the crossing to clear');
   hudAcc=1;
 }else if(target.label==='Greet'){
   RS.residents.talk.greet(target.person);
 }else if('window' in target){
   target.window.open=!target.window.open;soundtrack?.cue('shutter');save();
 }else if('crystal' in target){
   RS.chime(target.crystal);soundtrack?.cue('crystal',target.crystal.length);
   caption('A clear note travels down the vault');
 }else if(target.label==='Tap stem'){
   RS.tapCap(target.s,target.z);soundtrack?.cue('cap');caption('Hollow notes answer among the trees');
 }else if(target.label==='Scratch muzzle'){
   target.mount.attention=simTime+3.4;
   const m=target.mount;
   sound.play({kind:'woolback',position:()=>bearing(listener(),{s:m.s,z:m.z,h:m.h+1.46}),pitch:1.14});
 }else if(target.label==='Stroke coat'){
   target.animal.calm=5.4;
   const b=target.animal;
   sound.play({kind:'woolback',position:()=>animalPosition(b),pitch:b.size<.8?1.42:.91});
 }else if(target.label==='Pass shuttle'){
   target.loom.pass();soundtrack?.cue('shuttle');caption('Wood rattles against the loom');
 }else if(target.label==='Draw water'){
   target.well.draw();soundtrack?.cue('draw');caption('Rope creaks, then a splash');
 }else if('key' in target){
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
 if(travelling){
   const talk=RS.residents.talk;
   if(talk.active&&(aim||!facing(st,orbit,talk.active.person,RS,rooms)))stopTalk();
   display.meters(st,aim);display.conversation(talk.active);
   display.reticle(!aim&&!resting&&!talk.active);
 }else{
   display.reticle(false);
 }
 const here=st;
 display.direction(here,cam.yaw,aim?null:book.pin);
 hudAcc+=dt;
 if(hudAcc<.104)return;
 hudAcc=0;
 const {town,name}=locality(here);
 display.crossing(name);
 $('perf').textContent=`${Math.round(fps)} fps`;
 if(!travelling)return;
 if(!aboard&&!footing&&recordTravel(book,st,orbit,water(st.s,st.z),town))toast('Reached the mark');
 display.update(simTime,st,action()?.label,aim);
}

function travel(dt:number){
 if(controls.take('guide')){options.guided=!options.guided;hudAcc=1;save();}
 const talk=RS.residents.talk;
 if(talk.active){
   const leave=controls.take('down')||controls.down('mark')||controls.tap.has('jump');
   if(leave||!facing(player.st,orbit,talk.active.person,RS,rooms))stopTalk();
   else if(controls.take('use'))talk.ask(0);
   else if(controls.take('grab')&&talk.active.topics.length>1)talk.ask(1);
   if(!talk.active)hudAcc=1;
 }else if(controls.take('use'))interact();
 if(aboard){
   const jump=controls.take('jump');
   if(jump||controls.take('down'))stepOff(jump);
 }
 if(mounted)rideOverland(dt);else if(aboard)rowBoat(dt);else stepPlayer(dt);
 saveAcc+=dt;
 if(saveAcc>5){
   saveAcc=0;
   if(window.requestIdleCallback)window.requestIdleCallback(()=>save(),{timeout:750});
   else save();
 }
}
function advanceClock(dt:number){
 simTime+=dt;book.duration+=dt;
 phi=(phi+dt*2*Math.PI/DAY_LENGTH)%(Math.PI*2);
 if(RS.masonry.advance(dt,RS.masonry.waiting&&crossingOccupied())){
   if(!sleepLeft)soundtrack?.cue('mill');
   if(!RS.masonry.targetDown)save();
 }
}
// The normal clock has already advanced to this frame, including the
// passenger seat. Budget only extra ticks after processing wake input.
function passRest(normalTick:number){
 const deadline=performance.now()+5;
 sleepLeft-=normalTick;
 for(let i=0;i<36&&sleepLeft>1e-7&&performance.now()<deadline;i++){
   const dt=Math.min(.1,sleepLeft);
   advanceClock(dt);
   RS.advance(dt,phi,simTime,player.st.s,player.st.z);
   sleepLeft-=dt;
 }
 if(sleepLeft<=1e-7){stand();followBody(0,player.st.h,'ground');save();}
}
// Keep a second frame available while the GPU finishes the first. Beyond
// that, coalesce missed display ticks into one request. Sample input when
// there is room, without waiting another refresh interval for a free slot.
let inFlight=0,waiting=false;
function completeFrame(){
 inFlight--;
 if(waiting&&inFlight<2&&!document.hidden)frame();
}
function tick(){
 requestAnimationFrame(tick);
 if(inFlight>=2){waiting=true;return;}
 frame();
}
function frame(){
 waiting=false;
 const now=performance.now();
 frameCount++;
 const real=Math.max(.001,(now-last)/1000||.016),dt=Math.min(.1,real);last=now;
 const before=performance.now();
 const c=controls,edges=c.pollPads(document.hidden?[]:navigator.getGamepads?.()??[]);
 fps=1/(.95/fps+.05*real);
 const paused=menus.active||!playing(),volume=playing()?options.volume:0;
 const mixId=playing()?+paused:2;
 if(soundtrack&&mixId!==mixMode){
   mixMode=mixId;soundtrack.levels(options);soundtrack.mix(paused,volume,options.music);
   sound.volume((paused?.16:1)*volume*options.wildlife);
 }
 if(paused){
   stopTalk();mouse.reset();menus.padFrame(edges,dt);c.tap.clear();
   if(!menus.active&&!playing()){
     // Live establishing shot looks through the river arches, not at a static backdrop.
     simTime+=dt;cameraMode='fixed';hero.group.visible=false;
     cam.s=12406;cam.z=109;cam.h=222;cam.yaw=-.429;cam.pitch=.174;phi=skyFor(12800,.74);
     render(dt);
   }
   return;
 }
 // A view change and a flight transition can arrive on the same frame.
 if(c.take('perspective')){options.firstPerson=!options.firstPerson;if(resting)restView();mouse.reset();save();}
 if(c.take('menu')){menus.open('break');return;}
 if(c.take('atlas')){menus.open('map');return;}
 if(c.take('survey')){if(surveying())leaveSurvey();else startSurvey();}
 advanceClock(dt);
 adaptResolution(real);
 if(surveying())fly(dt);
 else {trackNeighbours();if(cameraMode==='body')travel(dt);}
 c.tap.clear();
 RS.advance(dt,phi,simTime,player.st.s,player.st.z);
 const skipping=sleepLeft>0;
 if(skipping)passRest(dt);
 render(dt);
 updateLocation(dt);if(skipping)return;
 animalVoices(dt);
 const ear=player.st;
 for(const {w,kind} of RS.residents.talk.onsets){
   if(Math.abs(w.height-ear.h)>18)continue;
   const wall=acrossWall(rooms(ear.s,ear.z),ear.s,ear.z,ear.h+P.eye,w.s,w.z,w.height+1.42*w.scale);
   soundtrack?.street(ear,cam.yaw,w,kind,wall);
 }
 soundtrack?.update(ear,cam.yaw,regionAt(ear.s).index,daylight(ear.s,ear.h+1.4,ear.z),false,options.volume,options.music,caption,simTime,RS.residents.working);
 jsAcc+=performance.now()-before;
}
let mixMode=-1;
function input(){
 $('begin').onclick=()=>enter();$('new-game').onclick=()=>menus.open('confirm');$('options').onclick=()=>menus.open('settings');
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
 addEventListener('pagehide',()=>save());
}
async function boot(){
 const loader=$('loader'),loadBar=$('loadbar'),loadFill=$('loadfill'),loadPct=$('loadpct');
 let shownPct=0,creepId=0;
 const paintProgress=(pct:number,labelKey?:string)=>{
   shownPct=Math.max(shownPct,Math.min(100,Math.round(pct)));
   loadFill.style.width=`${shownPct}%`;
   loadBar.setAttribute('aria-valuenow',String(shownPct));
   loadPct.textContent=`${shownPct}%`;
   if(labelKey)$('sub').textContent=tr(options.lang,labelKey);
 };
 const stopCreep=()=>{if(creepId){cancelAnimationFrame(creepId);creepId=0;}};
 const creepToward=(cap:number,rate:number)=>{
   stopCreep();
   const tick=()=>{
     if(shownPct<cap){
       paintProgress(shownPct+Math.max(0.25,(cap-shownPct)*rate));
       creepId=requestAnimationFrame(tick);
     }else creepId=0;
   };
   creepId=requestAnimationFrame(tick);
 };
 const nextFrame=()=>new Promise<void>(r=>requestAnimationFrame(()=>r()));

 const fontReady=new FontFace('Anthropic Serif Web Text',`url(${fontUrl})`).load()
   .then(f=>document.fonts.add(f)).catch(()=>{});
 applyTitleLang(options.lang,book.duration>0||!!book.rest);
 paintProgress(6,'Opening the field atlas…');
 if(!navigator.gpu)throw new Error('Please open this file in a WebGPU-enabled browser.');
 performance.mark('ring:boot');
 creepToward(26,0.06);
 let tLoad=0;
 const terrain=loadWorld().then(async data=>{
   tLoad=performance.now();
   stopCreep();
   paintProgress(30,'Drawing the two shores…');
   creepToward(34,0.035);
   return data;
 });
 // The embedded rig and its atlas do not depend on terrain or lighting.
 const building=createScene(cv,terrain,async stage=>{
   stopCreep();
   paintProgress({villages:35,land:51,islands:61,trees:72}[stage],'Raising villages and forests…');
   // Return to the event loop between large synchronous jobs so the
   // completed milestone can paint even on a heavily loaded machine.
   await new Promise<void>(resolve=>setTimeout(resolve,0));
 });
 const [scene,model]=await Promise.all([building,loadTraveller().then(model=>{
   performance.mark('ring:rig');
   return model;
 })]);
 RS=scene;
 world=await terrain;
 stopCreep();
 paintProgress(77,'Preparing the traveller…');
 await nextFrame();
 performance.mark('ring:scene');
 // Snapshot only mutable gameplay state, before applying any saved positions.
 // Keep object identities used by the atlas, route planners and render batches.
 const home=RS.mounts.animals.map(m=>({...m})),moored=RS.boats.dinghies.map(b=>({...b.route}));
 const dawn=RS.residents.remember();
 function restart(){
   const lastPlace=book.rest??player.st;
   for(const key of book.unlit??[])RS.lamps.set(key,true);
   for(const loom of RS.looms.values())loom.reset();
   for(const well of RS.wells)well.step(3);
   RS.traces.reset();RS.masonry.bridge=false;
   RS.boats.dinghies.forEach((b,i)=>Object.assign(b.route,moored[i]));
   RS.mounts.animals.forEach((m,i)=>{
     Object.assign(m,home[i]);m.h=solidGround(m.s,m.z);Object.assign(m,hoofGround(bridlePath,m));
   });
   RS.residents.restore(dawn);
   for(const key of Object.keys(book))Reflect.deleteProperty(book,key);
   Object.assign(book,blank());
   questVisuals.sync(book.ink);
   display.reset();saveAcc=hudAcc=simTime=0;orbit.dist=DEFAULT_ORBIT;
   player=createPlayer(physics,opening.s,opening.z);
   enter(lastPlace);updateExposure(0,true);
 }
 // Restore only known craft on a still navigable surface. Ignore stale
 // positions after a bake that has moved the shore or put up a pier.
 for(const [i,b] of (book.boats??[]).entries()){
   const craft=RS.boats.dinghies[i];
   if(!craft||Math.abs(water(b.s,b.z)-b.h)>.36||b.h-RS.groundAt(b.s,b.z)<.5||
     RS.masonry.eyeGap(b.s,b.z,b.h+.36,.94)<0){
     if(book.passage?.index===i+RS.boats.fleet.length)delete book.passage;
     continue;
   }
   Object.assign(craft.route,{s:b.s,z:b.z,yaw:b.yaw});
 }
 const houses=[...RS.masonry.rooms,...RS.villages.flatMap(t=>t.houses)];
 rooms=roomIndex(houses);
 for(const key of book.unlit??[])RS.lamps.set(key,false);
 (window as any).__dbgRS=RS;(window as any).__dbgWorld={world,sampleField,sunDir,getPhi:()=>phi};
 resize();addEventListener('resize',()=>{
   if(!(window as any).__noAdapt){
     budget=frameBudget(pixels(),density());
     const {low,high}=budget;
     failedAt=9;
     renderScale=Math.max(low,Math.min(high,renderScale));
   }
   resize();
 });RS.masonry.bridge=book.bridgeDown??book.ink.includes('mill');
 tracking=createFollow({lens:RS.camera,nearSpacing,rooms,terrain:(s,z)=>RS.groundAt(s,z),water,
   eyeGap:(s,z,h,r)=>Math.min(RS.masonry.eyeGap(s,z,h,r),nearby.cameraGap(s,z,h,r))});
 for(const [i,m] of RS.mounts.animals.entries()){
   const saved=book.stock?.[i];
   const support=saved&&hoofGround(bridlePath,saved);
   if(saved&&support)Object.assign(m,{s:saved.s,z:saved.z,yaw:saved.yaw},support);
   else{
     if(book.saddle?.index===i)delete book.saddle;
     m.h=solidGround(m.s,m.z);
     Object.assign(m,hoofGround(bridlePath,m));
   }
 }
 player=createPlayer(physics,opening.s,opening.z);
 hero=await createMaren(RS.scene,RS.uSunE,RS.surfaces.cloth,model);
 questVisuals=createQuestSpotVisuals(RS.scene,RS.groundAt);
 questVisuals.sync(book.ink);
 restore();hero.update(.02,player.st,0);
 paintProgress(81);
 await nextFrame();
 menus=folio(book,controls,{
   chart:fieldAtlas(world,book,RS.villages,houses,RS.masonry,RS.canopyAt,RS.boats.dinghies.map(v=>v.route),RS.mounts.animals),
   pose:()=>({s:player.st.s,z:player.st.z,h:player.st.h,yaw:orbit.yaw}),
   flying:surveying,sun:()=>phi,restart,save:()=>save(),savePreferences:()=>{mixMode=-1;save(true);},restore:()=>restore(true),lock,signal,fly:startSurvey,leave:leaveSurvey,
 });
 paintProgress(84,'Lighting the valley…');
 await nextFrame();
 placeCamera();RS.advance(0,phi,0,cam.s,cam.z);RS.update(phi,0);
 // Preload & warm the actual water, shadow and post passes once (plus wait for GPU queue
 // + font readiness) so entering the world has zero first-frame shader compile stutter.
 performance.mark('ring:warmup');
 RS.render();
 performance.mark('ring:submitted');
 paintProgress(95);
 await Promise.all([
   fontReady,
   (RS.renderer.backend as any).device?.queue?.onSubmittedWorkDone?.().catch?.(()=>{}) ?? Promise.resolve(),
 ]);
 paintProgress(100,'Ready');
 await nextFrame();
 performance.mark('ring:ready');
 const hasSave=book.duration>0||!!book.rest;
 applyTitleLang(options.lang,hasSave);
 if(hasSave)$('new-game').hidden=false;
 $('entries').hidden=false;loader.hidden=true;input();
  // debug hooks for tools/shots.mjs and tools/perf.mjs
  (window as any).__dbg = {
    ready: true, sitting:()=>!!footing, mounted:()=>mounted, hoofGround:(p:Mount)=>hoofGround(bridlePath,p), aboard:()=>!!aboard, book, controls, menus, save, solidGround, collideHouses, sweepWalls, stepPlayer, trackNeighbours, restore, action, interact, tLoad, world, RS, cam, surveying, placePilot, arm:tracking.arm, cameraLand:tracking.cameraLand, frames: () => frameCount, jsMs: () => jsAcc, scale: () => renderScale, fixScale(v: number) { renderScale = v; resize(); (window as any).__noAdapt = true; },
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
  if (!manual) requestAnimationFrame(tick);
}
boot().catch(e=>{console.error(e);$('loader').hidden=false;$('loadbar').hidden=true;$('loadpct').hidden=true;$('sub').textContent='Unable to start. '+e.message;});
