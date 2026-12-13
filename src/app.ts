// Thin desktop entry: the simulation, atlas, input, score and land keep
// separate state. The free camera is reserved for our render checks.
import * as THREE from 'three/webgpu';
import { CIRC, R, HW, WALL_T, DAY_LENGTH, stripToWorld, sunDir, skyFor } from './ring/const.ts';
import { loadWorld, sampleField, type WorldData } from './ring/data.ts';
import { CEILING, nearRoom, roomLocal, roomFloor, roomRoof, roofHeight, pushRoom, hitBox } from './ring/rooms.ts';
import { localToStrip, villageMaskAt, type House } from './ring/villages.ts';
import { gap,seats,offset as wrapD,wrap } from './ring/country.ts';
import { movingAir } from './ring/trails.ts';
import { atlasLabel } from './ring/atlas.ts';
import { regionAt } from './ring/regions.ts';
import { createScene, type RingScene } from './render/scene.ts';
import { createSound } from './audio/sound.ts';
import { soundscape } from './audio/valleys.ts';
import { createPlayer,type Input } from './game/player.ts';
import { keepsakes } from './render/keepsakes.ts';
import { createMaren } from './render/maren.ts';
import { settings,resume,store } from './game/shelf.ts';
import { Controls } from './game/controls.ts';
import { fieldStops,has,traced,reflections,objective,nextLead,nearest,visit,prologue,type Stop } from './game/journey.ts';
import { $,folio,distance } from './game/folio.ts';
import fontUrl from './claude-serif.woff2?inline';
const ss=(a:number,b:number,x:number)=>THREE.MathUtils.smoothstep(x,a,b);
const options=settings(),controls=new Controls(options),book=resume();
const opening={s:1500,z:-470.7,yaw:-Math.PI/2,h:6};
const manual=/[?&]manual/.test(location.search);
let freeCam=manual;
const cam={s:12548,z:-48,h:232,yaw:0,pitch:.13};
const orbit={yaw:opening.yaw,pitch:-.155,dist:4.8};
let boom=orbit.dist,framing=orbit.dist,shoulderLag=0;
let world:WorldData,RS:RingScene,stops:Stop[],rooms:House[]=[],player:ReturnType<typeof createPlayer>,hero:ReturnType<typeof createMaren>;
let souvenirs:ReturnType<typeof keepsakes>;
let menus:ReturnType<typeof folio>,soundtrack:ReturnType<typeof soundscape>|null=null;
const sound=createSound();
let phi=skyFor(cam.s,-.49),simTime=0,exposure=1,hudAcc=0,saveAcc=0,frameCount=0,last=0,jsAcc=0,fps=60;
const cv=$('gl') as HTMLCanvasElement;
const playing=()=>document.body.classList.contains('playing');
const focus=()=>freeCam?cam:player.st;
const currentDay=(s:number)=>ss(-.14,.32,Math.sin(phi-s/R));
let toastTimer=0,alertTimer=0;
function toast(msg:string){if(msg==='turn'){soundtrack?.cue('turn');return;} $('toast').textContent=msg;clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>$('toast').textContent='',3300);}
function caption(text:string){if(!options.captions)return;$('subtitle').textContent=text;clearTimeout(alertTimer);alertTimer=window.setTimeout(()=>$('subtitle').textContent='',2200);}
let warned=false;
function save(){
 if(manual)return;
 if(playing()&&!freeCam){
   book.clock=phi;
   const {s,z,h,yaw,vs,vz,vh,mode}=player.st;
   book.wingSave=mode==='glide'&&h-ground(s,z)>2?{s,z,h,yaw,vs,vz,vh,cam:orbit.yaw}:undefined;
 }
 if(!store(book,options)&&!warned){warned=true;toast('Local saves unavailable in this window');}
}
function restore(recover=false){
 const st=player.st,home=(recover&&book.rest&&gap(st,book.rest)<4?book.previous:book.rest)??book.rest??opening;
 if(recover)book.wingSave=undefined;
 Object.assign(st,home,{speed:0,vs:0,vz:0,vh:0,mode:'ground',stamina:100,exhausted:false,submerged:0,bank:0,stagger:0});
 boom=framing=orbit.dist;shoulderLag=0;
 st.h=solidGround(st.s,st.z,st.h);orbit.yaw=st.yaw;orbit.pitch=-.155;
 const air=book.wingSave;
 if(!recover&&air&&has(book,'wing')&&air.h>ground(air.s,air.z)+.4){
   Object.assign(st,air,{mode:'glide',launch:0});orbit.yaw=air.cam;
 }
 controls.clear();
}
function lock(){if(!controls.pad&&playing()&&!menus.active&&document.pointerLockElement!==cv){try{cv.requestPointerLock()?.catch(()=>{});}catch{/* dragging is also supported */}}}
function enter(){
 if(menus.active||playing())return;
 const fresh=book.duration===0&&!book.rest;
 sound.start();if(!soundtrack)soundtrack=soundscape(sound.context(),(s,z)=>({
   ground:RS.groundAt(s,z),canopy:RS.canopyAt(s,z),
   paved:(villageMaskAt(RS.villages,s,z)?.[0]??0)>101||Math.abs(player.st.h-RS.masonry.support(s,z,player.st.h))<.04,
 }));
 document.body.classList.add('playing');freeCam=false;override=null;
 phi=book.clock||skyFor(opening.s,-.78);restore();hero.group.visible=true;
 stepPlayer(.001);render(.016);if(fresh)menus.read(prologue);else lock();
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
  for (const q of rooms) if (nearRoom(q,s,z)) {
    const [x,d] = roomLocal(q,s,z); g = Math.max(g, roomFloor(q,x,d,h), roomRoof(q,x,d,h ?? -Infinity));
  }
  if(h===undefined)return g;
  for(const v of RS.villages){
    if(Math.abs(wrapD(s-v.site.s))>v.half+20||Math.abs(z-v.site.z)>v.half+20)continue;
    for(const q of v.houses){
      if(q.room||h<q.floor+1||!nearRoom(q,s,z,14))continue;
      const [x,d]=roomLocal(q,s,z),top=roofHeight(q,v.style,x,d);
      if(h>=top-.45)g=Math.max(g,top);
    }
  }
  return Math.max(g,RS.masonry.support(s,z,h));
}
function collideHouses(s: number, z: number, r: number, h: number, bodyHeight = 1.8): [number, number] {
  [s,z]=RS.masonry.push(s,z,h,r,bodyHeight);
  for (const v of RS.villages) {
    const dv = wrapD(s - v.site.s); if (Math.abs(dv) > v.half + 20 || Math.abs(z - v.site.z) > v.half + 20) continue;
    for (const q of v.houses) {
      const ds = wrapD(s - q.s), dz = z - q.z; if (Math.abs(ds) > 14 || Math.abs(dz) > 14) continue;
      if (q.room) {
        const [x,d] = roomLocal(q,s,z), [nx,nd] = pushRoom(q,x,d,r,h-q.floor,bodyHeight);
        if (nx!==x || nd!==d) [s,z] = localToStrip(q.s,q.z,q.heading,nx,nd);
        continue;
      }
      const f = q.heading, sf = Math.sin(f), cf = Math.cos(f);
      const X = ds * sf - dz * cf, Z = ds * cf + dz * sf, hw = q.w / 2 + r, hd = q.d / 2 + r;
      if (Math.abs(X) >= hw || Math.abs(Z) >= hd) continue;
      const top=roofHeight(q,v.style,X,Z);
      if(h>=top-.45)continue;
      if(q.round){
        const distance=Math.hypot(X,Z);
        if(distance<hw){s=q.s+(distance?ds/distance:1)*hw;z=q.z+(distance?dz/distance:0)*hw;}
        continue;
      }
      // out through the nearest side
      let nX = X, nZ = Z;
      if (hw - Math.abs(X) < hd - Math.abs(Z)) nX = Math.sign(X || 1) * hw; else nZ = Math.sign(Z || 1) * hd;
      s = q.s + nX * sf + nZ * cf; z = q.z - nX * cf + nZ * sf;
    }
  }
  return [s, z];
}

function stepPlayer(dt:number){
 const st=player.st,ctl=controls;
 if(RS.masonry.advance(dt))soundtrack?.cue('mill');
 const axis=ctl.axes;
 const curve=(x:number)=>x*(.47+.53*Math.abs(x)),look=dt*options.sensitivity*(ctl.down('mark')?.42:1);
 orbit.yaw+=look*curve(axis[2])*3.1;
 orbit.pitch=THREE.MathUtils.clamp(orbit.pitch-look*curve(axis[3])*2.33,-1.34,1.5706);
 orbit.dist=THREE.MathUtils.clamp(orbit.dist+dt*7*(+ctl.down('out')- +ctl.down('in')),1.7,13.5);
 const oldH=st.h,air=st.mode==='glide';
 const slope=air?Math.hypot(RS.groundAt(st.s+7,st.z)-RS.groundAt(st.s-7,st.z),RS.groundAt(st.s,st.z+7)-RS.groundAt(st.s,st.z-7))/14:0;
 const lift=movingAir(st.s,st.z,st.h-ground(st.s,st.z),currentDay(st.s),slope);
 let wing=ctl.take('wing');
 if(wing&&!air&&rooms.some(q=>nearRoom(q,st.s,st.z)&&Math.abs(st.s-q.s)<q.w/2&&Math.abs(st.z-q.z)<q.d/2&&st.h<q.floor+CEILING)){
   toast('The wing needs open sky');wing=false;
 }
 if(wing&&!has(book,'wing')){toast('The red wing is on the steps above the landing');book.pin={s:1500,z:-495,name:'The wing stand'};}
 const inp:Input={...ctl.movement(),camYaw:orbit.yaw,sprint:ctl.down('sprint'),walk:ctl.down('walk'),jump:ctl.down('jump'),jumpPressed:ctl.take('jump'),down:ctl.down('down'),downPressed:ctl.take('down'),grab:ctl.down('grab'),wing:wing&&has(book,'wing'),toggleFly:false,lift};
 let remaining=dt;
 do{
   const step=Math.min(remaining,1/60);player.update(step,inp);remaining-=step;
   for(const e of st.events){
     if(e==='open-wing')soundtrack?.cue('wing');
     if(e.endsWith('>swim'))soundtrack?.cue('water');
     if(e==='hard-landing'){caption('A heavy landing');soundtrack?.cue('land');}
   }
   inp.jumpPressed=inp.wing=inp.downPressed=false;
 }while(remaining>.00001);
  // A jump or thrust from the room meets the underside; a flyer above the roof is unaffected.
  for (const q of rooms) if (nearRoom(q,player.st.s,player.st.z) && oldH < q.floor+CEILING-1) {
    const [x,z] = roomLocal(q,player.st.s,player.st.z);
    if (Math.abs(x) < q.w/2 && Math.abs(z) < q.d/2 && player.st.h > q.floor+CEILING-1.9) {
      player.st.h = q.floor+CEILING-1.9; player.st.vh = Math.min(0,player.st.vh);
    }
  }

  hero.update(dt, st, simTime,currentDay(st.s));
  RS.residents.visitor=st;souvenirs(st.s);
  // The camera orbits a point at the shoulders, pulled in when the ground is in the way. The boom is
  // laid out in the world's own space, in the character's frame (along the ring, toward the axis,
  // across), not in strip coordinates: high up, a metre of s is far shorter than a metre, and near
  // the axis the frame turns within the boom's length, so a boom in the strip drifted off the body.
  // Filter vertical stair and run chatter without delaying yaw or steering.
  const rise=THREE.MathUtils.clamp(st.h-oldH,-.35,.35);
  shoulderLag=THREE.MathUtils.clamp((shoulderLag-rise)*Math.exp(-dt*13),-.31,.31);
  const tH=st.h+(st.mode==='swim'?1.2:1.53)+(st.mode==='ground'?shoulderLag:0);
  const th = st.s / R, cp = Math.cos(orbit.pitch), sp = Math.sin(orbit.pitch), ca = Math.cos(orbit.yaw), sa = Math.sin(orbit.yaw);
  const U = [-Math.sin(th), Math.cos(th), 0];
  const F = [Math.cos(th) * cp * ca + U[0] * sp, Math.sin(th) * cp * ca + U[1] * sp, cp * sa];
  const P = stripToWorld(st.s, tH, st.z);
  if (st.mode === 'climb') { // follow the body on the exposed face of the cliff
    const m = hero.group.matrix.elements;
    for (let i = 0; i < 3; i++) P[i] = m[12+i] + U[i]*1.45;
  }
  const at = (d: number) => { const x = P[0] - F[0] * d, y = P[1] - F[1] * d, z = P[2] - F[2] * d; return { w: [x, y, z], s: wrap(Math.atan2(x, -y) * R), h: R - Math.hypot(x, y), z }; };
  const reach=orbit.dist*(st.mode==='glide'?(options.motion?1.48:1.23):1);
  framing+=(reach-framing)*(1-Math.exp(-dt*7.8));
  let d=Math.min(framing,boom+(framing-boom)*(1-Math.exp(-dt*6.85))),c=at(d);
  // Clip the entire boom against the room, even if its endpoint is outside on the far side.
  for (const q of rooms) if (nearRoom(q,st.s,st.z,d+8)) {
    const [x,z] = roomLocal(q,st.s,st.z), [ex,ez] = roomLocal(q,c.s,c.z);
    const a = [x,tH-q.floor,z], b = [ex,c.h-q.floor,ez]; let t = 1;
    for (const boxes of [q.room!.walls,q.room!.furniture]) for (const box of boxes) t = Math.min(t,hitBox(box,a,b,0.15));
    t = Math.min(t,hitBox([-q.w/2,q.w/2,CEILING-0.1,CEILING+0.1,-q.d/2,q.d/2],a,b,0.15),
      hitBox([-q.w/2,q.w/2,-0.35,0,-q.d/2,q.d/2],a,b,0.15));
    if (t<1) { d = Math.max(0.08,d*t-0.04); c = at(d); }
  }
  // Water is an optical surface, not a wall against the swimmer's camera.
  const cameraFloor = st.mode === 'swim' ? RS.groundAt : ground;
  const inside = (a: number, b: number, h: number) => { const q = collideHouses(a, b, 0.12, h, 0.12); return q[0] !== a || q[1] !== b; };
  // A camera beyond a thin wall has a clear endpoint but no view of the
  // player. Walk the boom from the near side, then refine only a hit.
  for(let k=.32;k<d;k+=.36){
    const pt=at(k);
    if(inside(pt.s,pt.z,pt.h)||pt.h<cameraFloor(pt.s,pt.z)+.15){
      let lo=Math.max(.08,k-.36),hi=k;
      for(let i=0;i<4;i++){
        const m=(lo+hi)/2,a=at(m);
        if(inside(a.s,a.z,a.h)||a.h<cameraFloor(a.s,a.z)+.15)hi=m;else lo=m;
      }
      d=lo;c=at(d);break;
    }
  }
  for (let i = 0; i < 8; i++) {
    if (c.h >= cameraFloor(c.s, c.z) + 0.35 && !inside(c.s, c.z, c.h)) break;
    d *= 0.75; c = at(d);
  }
  boom=d;
  hero.group.visible=d>.54 && !(orbit.pitch>1.31&&d<1.68);
  const gc = cameraFloor(c.s, c.z) + 0.35;
  if (c.h < gc) { c.h = gc; c.w = stripToWorld(c.s, gc, c.z); }
  follow = { pos: c.w, tgt: P, up: U };
  cam.s = c.s; cam.z = c.z; cam.h = c.h; cam.yaw = orbit.yaw; cam.pitch = orbit.pitch;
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
  placeCamera();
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
  if ((window as any).__noAdapt) return;
  perfT += dt; perfFrames++; failedT += dt;
  if (perfT < 1.0) return;
  const fpsNow = perfFrames / perfT; perfT = 0; perfFrames = 0;
  if (failedT > 60) failedAt = 9;
  let next = renderScale;
  if (fpsNow < 52) { slow++; calm = 0; } else if (fpsNow >= 57) { calm++; slow = 0; } else { calm = 0; slow = 0; }
  if (slow >= 2 || fpsNow < 30) { failedAt = renderScale; failedT = 0; next = renderScale * (fpsNow < 30 ? 0.85 : 0.92); slow = 0; }
  else if (calm >= 6 && renderScale * 1.06 < failedAt - 0.01) { next = renderScale * 1.06; calm = 0; }
  next = Math.min(devicePixelRatio<=1?1.15:.86, Math.max(.46, next));
  if (Math.abs(next - renderScale) > 0.01) { renderScale = next; resize(); }
}
function resize() {
  const c = $('gl') as HTMLCanvasElement;
  RS.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * renderScale);
  RS.renderer.setSize(innerWidth, innerHeight, false);
  RS.camera.aspect = innerWidth / innerHeight; RS.camera.updateProjectionMatrix();
  void c;
}

function bearing(){
 const target=book.pin??(options.guided?stops.find(p=>p.id===nextLead(book)):null);
 if(!target||gap(player.st,target)<4){$('bearing').replaceChildren();return;}
 const p=player.st;const direction=Math.atan2(target.z-p.z,wrapD(target.s-p.s))-orbit.yaw;
 const el=$('bearing');el.innerHTML=`<i style="transform:rotate(${direction}rad)">↑</i>${target.name} · ${distance(gap(p,target))}`;
}
// Trace against the actual curved land. A far shore remains a ground coordinate
// as the player travels; it is not a direction attached to the camera.
function sight(){
 const origin=RS.camera.position,dir=RS.camera.getWorldDirection(new THREE.Vector3());
 let near=5;
 function at(t:number){const x=origin.x+t*dir.x,y=origin.y+t*dir.y,z=origin.z+t*dir.z,s=wrap(Math.atan2(x,-y)*R);return {s,z,height:R-Math.hypot(x,y)-ground(s,z)};}
 for(let t=6;t<R*2+900;t+=Math.min(6,.46+t*.012)){
   const v=at(t);if(Math.abs(v.z)>HW)break;
   if(v.height>0){near=t;continue;}
   let far=t;for(let i=0;i<13;i++){const m=(far+near)/2;if(at(m).height>0)near=m;else far=m;}
   const q=at(far);const town=seats.find(p=>gap(p,q)<p.r+24);
   const pin={s:q.s,z:q.z,name:town?.name??(atlasLabel(q.s,q.z)||regionAt(q.s).name)};
   book.pin=pin;book.sightings=[pin,...book.sightings.filter(p=>gap(p,pin)>20)].slice(0,20);
   toast('Sighted  ·  '+pin.name);soundtrack?.cue('mark');save();return;
 }
 toast('Aim at the land to mark a place');
}
function interact(){
 const p=nearest(stops,player.st,book);if(!p)return;
 if(p.id==='mill'&&!has(book,'mill'))RS.masonry.release();
 if(p.id==='wing')soundtrack?.cue('wing');else if(!p.id.startsWith('talk'))soundtrack?.cue('paper');
 if(book.pin&&gap(book.pin,p)<10)book.pin=null;
 const end=!has(book,'bound')&&p.id==='house0'&&traced(book);
 const existing=reflections(book);
 const reading={...visit(book,p)},discovery=reflections(book);
 const newNotes=discovery.filter(q=>!existing.some(a=>a.title===q.title));
 if(newNotes.length){
   const notice='In the margin  ·  '+newNotes.map(q=>q.title).join('  /  ');
   reading.aside=reading.aside?reading.aside+'\n'+notice:notice;
 }
 const rest=p.id.startsWith('way')&&player.st.mode==='ground'?()=>{phi=skyFor(player.st.s,-.96);}:undefined;
 menus.read(reading,null,rest);if(end)soundtrack?.cue('bound');
 save();
}
function hud(dt:number){
 if(!playing())return;
 const input=controls,st=player.st,aim=input.down('mark');
 $('sight').hidden=!aim;
 const stamina=$('stamina');stamina.hidden=st.stamina>99.4;stamina.style.transform=`scaleX(${st.stamina/100})`;
 hudAcc+=dt;if(hudAcc<.104)return;hudAcc=0;
 const f=focus(),t=seats.find(p=>gap(p,f)<p.r+20),q=nearest(stops,st,book);
 if(t&&!book.towns.includes(seats.indexOf(t))&&Math.abs(st.h-t.h)<105){book.towns.push(seats.indexOf(t));if(!q&&book.duration>5)toast(t.name);}
 const d=((phi-skyFor(f.s,0))/(2*Math.PI)*24+12)%24;
 const time=(d+24)%24,fmt=(x:number)=>Math.floor(x).toString().padStart(2,'0');
 $('clock').textContent=`${fmt(time)}:${fmt(60*(time%1))}`;
 $('place').textContent=q?.name||t?.name||atlasLabel(f.s,f.z)||regionAt(f.s).name;
 $('alt').textContent=st.mode==='swim'?`${st.submerged.toFixed(1)} m below` : st.mode==='glide'?`${Math.round(st.speed)} m/s  ·  ${st.vh>0?'+':''}${st.vh.toFixed(1)} ${st.vh>=0?'↑':'↓'}`:`${Math.round(st.h)} m`;
 $('guide').innerHTML=options.guided?`<small>${has(book,'bound')?'After the survey':'The two shores'}</small>${objective(book)}`:'';
 const tag=(a:Parameters<Controls['name']>[0])=>`<kbd>${input.name(a)}</kbd>`;
 const act=q?.id==='house0'&&traced(book)?(has(book,'bound')?'Read the paired drawing':'Hang the paired drawing'):q?.id==='mill'&&has(book,'mill')?'Inspect the crossing':q?.verb;
 $('prompt').innerHTML=aim?'Release to mark this shore':q?`${tag('use')}${act}`:st.mode==='swim'?`${tag('down')}Dive　${tag('jump')}Rise`:st.mode==='climb'?`${tag('down')}Let go`:Math.hypot(st.groundS,st.groundZ)>.9&&st.mode==='ground'?`${tag('grab')}Grip slope`:'';
 $('shortcuts').innerHTML=options.guided?`${has(book,'wing')?tag('wing')+(st.mode==='glide'?'Fold':'Glide')+'　':''}${tag('atlas')}Atlas　${tag('menu')}${input.pad?'':'Menu'}` : '';
 if(book.pin&&gap(book.pin,st)<5){book.pin=null;toast('Reached the mark');}
 bearing();$('perf').textContent=`${Math.round(fps)} fps`;
 const prev=book.paths.at(-1);if(!prev||gap(st,{s:prev[0],z:prev[1]})>12){book.paths.push([Math.round(st.s),Math.round(st.z)]);if(book.paths.length>8500)book.paths.splice(0,512);}
 if(st.mode==='ground'&&st.stagger<=0&&Math.hypot(st.groundS,st.groundZ)<.58&&st.h>sampleField(world.water,st.s,st.z)){
   if(book.rest&&(!book.previous||gap(book.previous,st)>24))book.previous=book.rest;
   book.rest={s:st.s,z:st.z,h:st.h,yaw:orbit.yaw};
 }
}
function frame(now:number){
 requestAnimationFrame(frame);frameCount++;
 const real=Math.max(.001,(now-last)/1000||.016),dt=Math.min(.1,real);last=now;
 const before=performance.now();
 const pad=navigator.getGamepads?.().find(q=>!!q?.connected);
 const c=controls,edges=c.poll(document.hidden?null:pad);fps+=(1/real-fps)*.05;
 const paused=menus.active||!playing(),mixId=`${+paused}:${options.volume}:${options.music}:${+playing()}`;
 if(soundtrack&&mixId!==mixMode){
   mixMode=mixId;soundtrack.mix(paused,playing()?options.volume:0,options.music);
   sound.volume(playing()?(paused?.16:1)*options.volume:0);
 }
 if(paused){
   menus.padFrame(edges,dt);c.tap.clear();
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
 if(c.take('journal')){menus.open('journal');return;}
 if(c.take('guide')){options.guided=!options.guided;toast(options.guided?'Bearings on':'Bearings off');save();}
 if(c.take('use')){interact();if(menus.active)return;}
 const marking=c.down('mark');if((wasMarking&&!marking)||(c.take('mark')&&!marking))sight();wasMarking=marking;
 simTime+=dt;book.duration+=dt;phi+=dt*2*Math.PI/DAY_LENGTH;
 if(phi>2*Math.PI)phi-=Math.PI*2;
 adaptResolution(real);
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
 addEventListener('keydown',e=>{
   if(e.metaKey||e.ctrlKey||e.repeat)return;
   if(e.code!=='Escape')e.preventDefault();
   if(menus.active||!playing()){controls.pad=false;menus.key(e.code);return;}
   if(e.code==='Escape'){menus.open('break');return;}
   controls.keyboard(e.code,true);
 });
 addEventListener('keyup',e=>controls.keyboard(e.code,false));
 addEventListener('mousemove',e=>{
   if(!playing()||menus.active||(document.pointerLockElement!==cv&&!(e.buttons&1)))return;
   controls.pad=false;
   const k=.00237*options.sensitivity*(controls.down('mark')?.5:1);
   orbit.yaw+=e.movementX*k;orbit.pitch=THREE.MathUtils.clamp(orbit.pitch-e.movementY*k,-1.34,1.5706);
 });
 cv.addEventListener('wheel',e=>{e.preventDefault();orbit.dist=THREE.MathUtils.clamp(orbit.dist*(e.deltaY<0?.89:1.125),1.7,13.5);},{passive:false});
 addEventListener('blur',()=>{controls.clear();if(playing()&&!manual&&!menus.active){menus.open('break');save();}});
 document.addEventListener('visibilitychange',()=>{sound.visibility(document.hidden);if(document.hidden)save();});
 addEventListener('pagehide',save);
}
async function boot(){
 new FontFace('Anthropic Serif Web Text',`url(${fontUrl})`).load().then(f=>document.fonts.add(f)).catch(()=>{});
 if(!navigator.gpu)throw new Error('Please open this file in a WebGPU-enabled browser.');
 world=await loadWorld();const tLoad=performance.now();
 $('sub').textContent='Drawing the two shores…';
 RS=await createScene(cv,world);rooms=RS.villages.flatMap(t=>t.houses.filter(h=>h.room));
 (window as any).__dbgRS=RS;(window as any).__dbgWorld={world,sampleField,sunDir,getPhi:()=>phi};
 resize();addEventListener('resize',resize);RS.masonry.bridge=has(book,'mill');
 player=createPlayer({ground:solidGround,platform:(s,z,h)=>RS.masonry.support(s,z,h),water:(s,z)=>sampleField(world.water,s,z),circ:CIRC,halfWidth:HW,ceiling:R-50,collide:collideHouses},opening.s,opening.z);
 souvenirs=keepsakes(RS.scene,RS.groundAt,book);souvenirs(opening.s);
 hero=createMaren(RS.scene,RS.uSunE,RS.surfaces.cloth);restore();hero.update(.02,player.st,0);
 stops=fieldStops(world.places,RS.groundAt);
 menus=folio(world,book,controls,player.st,stops,()=>phi,save,()=>restore(true),lock,toast);
 $('sub').textContent='Lighting the valley…';
 placeCamera();RS.update(phi,0);
 await RS.renderer.compileAsync(RS.scene,RS.camera);
 if(book.duration>0)$('begin').textContent='Continue journey';
 $('entries').hidden=false;$('sub').hidden=true;input();
  // debug hooks for tools/shots.mjs and tools/perf.mjs
  (window as any).__dbg = {
    ready: true, book, controls, stops, menus, save, sight, solidGround, collideHouses, stepPlayer, restore, interact, tLoad, world, RS, cam, frames: () => frameCount, jsMs: () => jsAcc, scale: () => renderScale, fixScale(v: number) { renderScale = v; resize(); (window as any).__noAdapt = true; },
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
