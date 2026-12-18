// Waterfalls: where a river drops over a cliff the water height map would stand its surface up
// into a sheet hanging off the rock (the water shader leaves steep surfaces out). Here each lip
// texel (the bake leaves cliff faces dry: wet water, dry rock, then wet water again at least 6 m
// lower) gets a curtain from the lip down to the pool: white ropes of water pouring down,
// thinner at the lip, torn at the edges, with spray where it lands.
import * as THREE from 'three/webgpu';
import { discharge, springs, vents } from '../ring/formations.ts';
import { blown } from './wind.ts';
import { dot, attribute, uniform, select, sin, vec2, vec3, float, varying, smoothstep, mx_noise_float, transformNormalToView, max, mix, normalize, length, positionWorld, cameraPosition } from 'three/tsl';
import { NX, NZ, DX, HW, stripToWorld } from '../ring/const.ts';
import { races, brink, raceLevel } from '../ring/spillway.ts';
import { mulberry } from '../ring/noise.ts';
import type { WorldData } from '../ring/data.ts';

export interface FallCtx { bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any }; uTime: any }

type FallLight = FallCtx & {shadowFn:any; uSun:any; uSunE:any};
function sprayLight(C:FallLight,p:any,s:any){
  const day=C.shadowFn({P:p,L:C.uSun}).mul(smoothstep(-.08,.19,dot(C.frame(s).up,C.uSun)));
  return varying(float(day.mul(.83).add(.12).mul(C.uSunE.mul(.2))),'vSprayLight');
}

export function createFalls(scene: THREE.Scene, world: WorldData, C: FallLight) {
  const { water: W, wet } = world;
  const at = (x: number, y: number) => y * NX + ((x % NX) + NX) % NX;
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [], idx: number[] = [];
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  let lips = 0;
  for (let y = 6; y < NZ - 6; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x; if (!wet[i]) continue;
    const along=(x+.5)*DX;
    if(Math.abs(along-16356)<44||Math.abs(along-13000)<42)continue;
    // a lip: across dry cliff (one to six texels) the water goes on at least 6 m lower
    let lo = W[i] - 6, dx = 0, dy = 0;
    for (const [ox, oy] of nb) {
      if (wet[at(x + ox, y + oy)]) continue;
      for (let k = 2; k <= 6; k++) { const j = at(x + ox * k, y + oy * k); if (!wet[j]) continue; if (W[j] < lo) { lo = W[j]; dx = ox * k; dy = oy * k; } break; }
    }
    if (!dx && !dy) continue;
    const base = lo;
    const len = Math.hypot(dx, dy), fx = dx / len, fz = dy / len;      // fall direction in (s, z)
    const s0 = (x + 0.5) * DX + fx * DX * 0.9, z0 = -HW + (y + 0.5) * DX + fz * DX * 0.9;
    const hw = DX * 0.75, px = -fz * hw, pz = fx * hw;                 // half width across the fall
    const top = W[i] + 0.1, bot = base - 0.3, b0 = pos.length / 3;
    // the curtain leans out a little as it falls
    const lean = Math.min(6, (top - bot) * 0.08);
    for (const [k, h, out] of [[0, top, 0], [1, bot, lean]] as const) for (const side of [-1, 1]) {
      pos.push(s0 + px * side + fx * out, h, z0 + pz * side + fz * out);
      uv.push((s0 + px * side) * fz * -1 + (z0 + pz * side) * fx, h);   // across, height
      nrm.push(-fx, -fz, 10+k);
    }
    idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2);
    lips++;
  }
  // Seven unequal sluices. The stone lip must carry each stream clear of
  // the gallery before it separates into ropes. The outer ropes peel off
  // sooner; their neighbours have different throws and lateral drift.
  const rand = mulberry(3109);
  for (const [centre,width,reach] of races) {
    const count = Math.ceil(width / 1.63), step = width / count;
    for (let strand=0; strand<count; strand++) {
      const base = pos.length/3, offset = (strand+.5)*step-width/2;
      const throwS = reach*(.74+.45*rand()), drift = offset*.32 + (rand()-.5)*2.8;
      const angle = 6.28*rand(), breadth = .26+.47*rand();
      // Shared edges until the stream is clear of the masonry. The old
      // first chord fell *through* the deck; only bright rectangles at
      // its upstream end and the dangling tails were visible.
      for(let j=0;j<=20;j++){
        const u=j/20,x=brink+throwS*u;
        const h=raceLevel(brink)-55.1*u*u;
        const z=centre+offset+drift*u*u+.49*Math.sin(angle+u*9)*u;
        for (const side of [-1,1]) {
          const d=z+side*step*(.5+u*u*breadth+.16*u*(1+Math.sin(angle+13*u)));
          pos.push(x+side*.23*u,h,d);uv.push(d,h);
          nrm.push(1,side*.14*u,x-brink);
        }
        if(j){const k=base+j*2;idx.push(k-2,k-1,k,k-1,k+1,k);}
      }
      lips++;
    }
  }
  plungeMist(scene, C, races);
  if (!lips) return { lips, mesh: null };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));   // (s, h, z) on the strip
  g.setAttribute('fuv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('fallN', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  const P = attribute('position', 'vec3'), fuv = attribute('fuv', 'vec2'), fnA = attribute('fallN', 'vec3');
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  m.forceSinglePass=true;
  m.positionNode = C.bend(P.x, P.y, P.z);
  const fr = C.frame(P.x);
  const vUV = varying(fuv, 'vFallUV');
  const run=varying(fnA.z,'vFallRun');
  const turn=smoothstep(-.19,.95,run);
  const air=smoothstep(.07,2.37,run);
  // The short film over the lip and the falling ribbons are one
  // continuous stream. Advect the same two bands down the fall.
  const path=run.sub(vUV.y);
  const comb=mx_noise_float(vec2(vUV.x.mul(.55),path.mul(.06).sub(C.uTime.mul(1.6))));
  const chop=mx_noise_float(vec2(vUV.x.mul(1.7),path.mul(.16).sub(C.uTime.mul(3.2))));
  const film=normalize(fr.up.add(fr.t.mul(chop.mul(.11))).add(vec3(0,0,comb.mul(.096))));
  const falling=normalize(fr.t.mul(fnA.x).add(vec3(0, 0, fnA.y)).add(fr.up.mul(.15)));
  m.normalNode=transformNormalToView(normalize(mix(film,falling,turn)));
  const h=vUV.y,ropes=comb.mul(.6).add(chop.mul(.4));
  const dist = length(positionWorld.sub(cameraPosition));
  const body = smoothstep(-.46, .29, ropes.add(smoothstep(168,146,h).mul(.14)));
  const current=mix(vec3(.012,.067,.074),vec3(.079,.198,.178),smoothstep(-.42,.58,comb.add(chop.mul(.46))));
  m.colorNode=mix(current,mix(vec3(.42,.47,.47),vec3(.82,.84,.84),body),air);
  const spray=smoothstep(158,146,h).mul(.13);
  m.emissiveNode=mix(current.mul(.16),vec3(.55,.72,.8).mul(body.mul(.32).add(.29).add(spray)),air).mul(sprayLight(C,m.positionNode,P.x));
  m.roughnessNode=mix(float(.155),float(.55),air);m.metalnessNode=float(0);
  const torn=max(body.mul(.85),smoothstep(400,1500,dist).mul(.6)).mul(.92);
  m.opacityNode=mix(float(.91),torn,air);
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 1;   // casts no shadow
  scene.add(mesh);
  return { lips, mesh };
}

// Mist close to the impact, rising and dispersing outwards. Crossed fans
// share one small, frustum-culled draw, with no full-screen fog pass.
function plungeMist(scene: THREE.Scene, C: FallLight, races: number[][]) {
  const random=mulberry(408), xyz:number[]=[], uv:number[]=[], ix:number[]=[];
  for (const [z,width,reach] of races) for(let j=0;j<9;j++) {
    const a=random()*Math.PI, ds=Math.cos(a), dz=Math.sin(a);
    const x=brink+reach+random()*6, d=z+(random()-.5)*width*1.25;
    const h=(4+random()*width)*(j<3?1.2:.66), size=4+random()*8;
    const base=xyz.length/3;
    for(const y of [0,1])for(const sign of [-1,1]){
      xyz.push(x+ds*size*sign+y*1.5,145.79+y*h,d+dz*size*sign);
      uv.push(sign,y,j+z);
    }
    ix.push(base,base+1,base+2,base+2,base+1,base+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('fan',new THREE.Float32BufferAttribute(uv,3));g.setIndex(ix);
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...stripToWorld(16378,153,0)),82);
  const m=new THREE.MeshBasicNodeMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false});
  m.forceSinglePass=true;
  const p=attribute('position','vec3'), f=varying(attribute('fan','vec3'),'vFan');
  m.positionNode=C.bend(p.x,p.y,p.z);
  const swirl=mx_noise_float(vec2(f.x.mul(4).add(f.z).add(C.uTime.mul(.21)), f.y.mul(3).sub(C.uTime.mul(.48))));
  const edge=length(f.xy).add(swirl.mul(.31));
  const fade=smoothstep(1,7,length(positionWorld.sub(cameraPosition)));
  m.colorNode=vec3(.48,.58,.62).mul(sprayLight(C,m.positionNode,p.x));
  m.opacityNode=smoothstep(.99,.05,edge).mul(smoothstep(1,.56,length(f.xy))).mul(.41).mul(fade);
  const mesh=new THREE.Mesh(g,m);mesh.renderOrder=2;scene.add(mesh);
}

// The three ponds share a pressure trunk. The rising water, loose vapour
// and delayed sound read the same world clock even on the first visit.
export function pressureLine(scene:THREE.Scene,C:FallCtx){
  const r=mulberry(7789),pos:number[]=[],fan:number[]=[],source:number[]=[],idx:number[]=[];
  for(const [i,v] of vents.entries())for(let j=0;j<38;j++){
    const gas=j>=21;
    const a=r()*6.28,px=Math.cos(a),pz=Math.sin(a);
    const w=gas?.8+1.67*r():.17+.88*r(),x=r()*(gas?8:1.31),l=r();
    const strand=gas?2+5*r():v.jet*(1-l*l*.89);
    const n=gas?3:8;
    for(let k=0;k<=n;k++){
      const y=k/n,fork=x+(gas?1.3*y:(.11+.27*l)*y*y*v.jet);
      for(const b of [-1,1]){
        const width=w*b*(gas?1+1.7*y:.68+y*.95);
        pos.push(v.s+px*fork-pz*width,v.h-.16,v.z+pz*fork+px*width);
        fan.push(b,y,i*43+j);source.push(i,strand,Number(gas));
      }
      if(k){const p=pos.length/3;idx.push(p-4,p-3,p-2,p-2,p-3,p-1);}
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('sprayFan',new THREE.Float32BufferAttribute(fan,3));
  g.setAttribute('sprayHead',new THREE.Float32BufferAttribute(source,3));
  g.setIndex(idx);
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...stripToWorld(springs.s,235,springs.z)),128);
  const m=new THREE.MeshBasicNodeMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false});
  const p=attribute('position','vec3'),f=attribute('sprayFan','vec3'),row=attribute('sprayHead','vec3');
  const head=uniform(new THREE.Vector3());
  const pressure=select(row.x.lessThan(.5),head.x,select(row.x.lessThan(1.5),head.y,head.z));
  const time=C.uTime,smoke=row.z,drift=blown(p.x,p.z,time);
  const pulse=sin(f.z.mul(41).add(f.y.mul(2)).sub(time.mul(4.7))).mul(.117).add(1);
  const jet=mix(pressure.mul(pulse),pressure.mul(.78).add(.64),smoke);
  const height=row.y.mul(f.y).mul(jet);
  const lean=height.mul(f.y).mul(drift.mul(.45).add(.28)).mul(mix(.21,2.25,smoke));
  m.positionNode=C.bend(p.x.add(lean),p.y.add(height),p.z.add(lean.mul(.33)));
  const uv=varying(f,'vSprayJet'),gas=varying(smoke,'vVapour');
  const ripple=mx_noise_float(vec2(uv.x.mul(2.23).add(uv.z).sub(time.mul(.5)),uv.y.mul(8).sub(time.mul(mix(3.6,.82,gas)))));
  const edge=uv.x.abs().add(ripple.mul(.29)),end=uv.y.add(ripple.mul(.13));
  const a=smoothstep(1,.22,edge).mul(smoothstep(1,.32,end)).mul(smoothstep(.27,3,length(positionWorld.sub(cameraPosition))));
  m.colorNode=vec3(.635,.802,.851).mul(ripple.mul(.32).add(.92));
  m.opacityNode=a.mul(mix(varying(pressure,'vPress').mul(.81),.17,gas));
  m.forceSinglePass=true;
  const mesh=new THREE.Mesh(g,m);mesh.renderOrder=3;scene.add(mesh);
  return (t:number)=>{for(const [i,v] of vents.entries())head.value.setComponent(i,discharge(t,v.delay));};
}
