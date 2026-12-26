// Waterfalls: where a river drops over a cliff the water height map would stand its surface up
// into a sheet hanging off the rock (the water shader leaves steep surfaces out). Here each lip
// texel (the bake leaves cliff faces dry: wet water, dry rock, then wet water again at least 6 m
// lower) gets a curtain from the lip down to the pool: white ropes of water pouring down,
// thinner at the lip, torn at the edges, with spray where it lands.
import * as THREE from 'three/webgpu';
import { discharge, springs, vents } from '../ring/formations.ts';
import { blown } from './wind.ts';
import { Fn, If, abs, texture, fwidth, fract, positionGeometry, dot, attribute, uniform, select, sin, vec2, vec3, float, varying, smoothstep, mx_noise_float, transformNormalToView, mix, normalize, length, positionWorld, cameraPosition } from 'three/tsl';
import { NX, NZ, DX, HW, stripToWorld } from '../ring/const.ts';
import { races, brink, raceLevel } from '../ring/spillway.ts';
import { PILOT_ISLANDS } from '../ring/sky-islands.ts';
import { mulberry } from '../ring/noise.ts';
import type { WorldData } from '../ring/data.ts';

export interface FallCtx { bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any }; uTime: any }

type FallLight = FallCtx & {shadowFn:any; uSun:any; uSunE:any};
function sprayLight(C:FallLight,p:any,s:any){
  const day=C.shadowFn({P:p,L:C.uSun}).mul(smoothstep(-.08,.19,dot(C.frame(s).up,C.uSun)));
  return varying(float(day.mul(.83).add(.12).mul(C.uSunE.mul(.2))),'vSprayLight');
}

// Work in metres across the flow and seconds since release. As the
// current accelerates one packet stretches, rather than sliding a
// constant-speed pattern down the face. Both generations of eddies
// filter into their own mean beyond the resolved footprint.
export function entrainment(noise:THREE.DataTexture,lane:any,release:any){
  const base=vec2(lane.mul(.061),release.mul(.39));
  const fold=texture(noise,base).sub(.5);
  const strand=texture(noise,base.mul(vec2(4.73,3.19)).add(fold.gb.mul(.31))).sub(.5);
  const span=length(fwidth(base)),resolved=smoothstep(.23,.024,span);
  return fold.mul(1.74).add(strand.mul(resolved.mul(1.24))).mul(smoothstep(.68,.12,span));
}

export function createFalls(scene: THREE.Scene, world: WorldData, noise:THREE.DataTexture, C: FallLight) {
  const { water: W, wet } = world;
  const at = (x: number, y: number) => y * NX + ((x % NX) + NX) % NX;
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [], idx: number[] = [];
  const age:number[]=[],phase:number[]=[],margin:number[]=[];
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
    const top = W[i] + 0.1, bot = base - 0.3;
    // Equal time steps give a curved silhouette and an accelerating fall.
    const lean = Math.min(6, (top - bot) * 0.08);
    const duration=Math.sqrt(2*(top-bot)/9.81);
    // Cross-stream velocity changes across a ledge. Pin the lip;
    // a faster tongue projects beyond the thinner water at either bank.
    const seed=(i*2.39996)%6.283;
    for(let j=0;j<=10;j++){
      const u=j/10,h=top-(top-bot)*u*u;
      for(let lane=0;lane<=4;lane++){
        const side=lane*.5-1;
        const roll=Math.sin(seed+lane*2.19);
        const run=lean*u*(1+.15*roll-.24*side*side);
        const spread=side*(1+.13*u*u)+.12*u*roll;
        const rake=(.48*side-.65*Math.cos(seed+lane*2.19))*lean*u/hw;
        pos.push(s0+px*spread+fx*run,h,z0+pz*spread+fz*run);
        uv.push(s0*-fz+z0*fx+spread*hw,h);
        nrm.push(fx-fz*rake,fz+fx*rake,run);
        age.push(u*duration);phase.push(seed+side);margin.push(side);
        const k=pos.length/3-1;
        if(lane&&j)idx.push(k-6,k-5,k-1,k-5,k,k-1);
      }
    }
    lips++;
  }
  // Seven unequal sluices. The stone lip must carry each stream clear of
  // the gallery before it separates into ropes. The outer ropes peel off
  // sooner; their neighbours have different throws and lateral drift.
  const rand = mulberry(3109);
  for (const [centre,width,reach] of races) {
    const count = Math.ceil(width / 1.12), step = width / count;
    for (let strand=0; strand<count; strand++) {
      // Shared boundaries but unequal openings, including the two jambs.
      const edge=(i:number)=>step*(i+(i===0||i===count?0:.19*Math.sin(7.3*i+centre)));
      const offset=(edge(strand)+edge(strand+1)-width)*.5;
      const span=edge(strand+1)-edge(strand);
      const tongue=Math.sin(offset*.87+centre)+.46*Math.cos(offset*1.72-centre);
      const throwS=reach*(.97+.088*tongue+.17*(rand()-.5));
      const drift=offset*.19+1.17*tongue+(rand()-.5)*1.04;
      const angle = 6.28*rand(), breadth = .45+.67*rand();
      // Shared edges until the stream is clear of the masonry. The old
      // first chord fell *through* the deck; only bright rectangles at
      // its upstream end and the dangling tails were visible.
      for(let j=0;j<=40;j++){
        const u=j/40,x=brink+throwS*u;
        const h=raceLevel(brink)-55.1*u*u;
        const z=centre+offset+drift*u*u+.49*Math.sin(angle+u*9)*u;
        for (const side of [-1,0,1]) {
          const d=z+side*span*(.5+u*u*breadth+.16*u*(1+Math.sin(angle+13*u)));
          const bow=.22*span*u*(1+.32*Math.sin(angle+u*6));
          pos.push(x+side*.09*u+(1-side*side)*bow,h,d);uv.push(d,h);
          nrm.push(1,(side*bow*2-.09*u)/span,x-brink);
          age.push(u*Math.sqrt(2*55.1/9.81));phase.push(angle);margin.push(side);
        }
        if(j){
          const k=pos.length/3-3;
          idx.push(k-3,k-2,k,k-2,k+1,k,k-2,k-1,k+1,k-1,k+2,k+1);
        }
      }
      lips++;
    }
  }
  plungeSpray(scene, C);
  if (!lips) return { lips, mesh: null };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));   // (s, h, z) on the strip
  g.setAttribute('fuv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('margin',new THREE.Float32BufferAttribute(margin,1));
  g.setAttribute('travel',new THREE.Float32BufferAttribute(age,1));
  g.setAttribute('jetPhase',new THREE.Float32BufferAttribute(phase,1));
  g.setAttribute('fallN', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  const P = attribute('position', 'vec3'), fuv = attribute('fuv', 'vec2'), fnA = attribute('fallN', 'vec3');
  const m = new THREE.MeshLambertNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  m.forceSinglePass=true;
  // A parcel keeps its release time as it accelerates. Perturb its
  // horizontal momentum at the sluice, not the height of the whole fall.
  const flight=attribute('travel','float'),seed=attribute('jetPhase','float');
  const release=C.uTime.sub(flight);
  const surge=sin(release.mul(3.2).add(P.z.mul(.51))).mul(.14)
    .add(sin(release.mul(6.7).add(seed)).mul(.074));
  const drift=flight.mul(smoothstep(.1,1.2,flight));
  m.positionNode=C.bend(P.x.add(drift.mul(surge)),P.y,P.z.add(drift.mul(sin(seed.add(release.mul(4.3)))).mul(.086)));
  const fr = C.frame(P.x);
  const vUV = varying(fuv, 'vFallUV');
  const run=varying(fnA.z,'vFallRun');
  const turn=smoothstep(-.19,.95,run);
  const air=smoothstep(.07,2.37,run);
  const released=varying(float(release),'vRelease'),elapsed=varying(flight,'vTravel');
  // The stream thins as it accelerates. Aeration starts inside each
  // falling jet and spreads through the broken lower third.
  const parcel=varying(seed,'vJet');
  const edge=abs(varying(attribute('margin','float'),'vFallEdge'));
  const bubbles=entrainment(noise,vUV.x.add(sin(parcel).mul(air).mul(.37)),released);
  const film=normalize(fr.up.add(fr.t.mul(bubbles.x.mul(.09))).add(vec3(0,0,bubbles.y.mul(.13))));
  const falling=normalize(fr.t.mul(fnA.x).add(vec3(0,0,fnA.y.add(bubbles.g.mul(.47)))).add(fr.up.mul(.13)));
  m.normalNode=transformNormalToView(normalize(mix(film,falling,turn)));
  const spray=smoothstep(2.36,3.33,elapsed.add(bubbles.z.mul(.34)));
  const froth=smoothstep(.25,1.93,elapsed.add(bubbles.x.mul(.81)).add(bubbles.y.mul(.46))).mul(air);
  const body=mix(vec3(.035,.118,.128),vec3(.52,.65,.66),froth);
  m.colorNode=body;
  m.emissiveNode=body.mul(froth.mul(.21).add(.19).add(spray.mul(.2))).mul(sprayLight(C,m.positionNode,P.x));
  const veil=smoothstep(1,.26,edge.add(bubbles.g.mul(.23)));
  const density=bubbles.r.mul(.47).add(bubbles.a.mul(.23)).add(.64).sub(elapsed.mul(.084)).add(spray.mul(.12));
  m.opacityNode=mix(float(.88),density.clamp(.035,.91).mul(veil),smoothstep(.16,1.32,elapsed));
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 1;   // casts no shadow
  scene.add(mesh);
  return { lips, mesh };
}

// One trajectory for both waterfalls. Launch coordinates are in each
// outlet's local frame. At birth and at splash the drop is submerged.
export function sprayFlight(initial:number[],velocity:number[],time:any){
  const geo=new THREE.InstancedBufferGeometry();
  geo.setAttribute('position',new THREE.TetrahedronGeometry(1).getAttribute('position'));
  geo.instanceCount=initial.length/4;
  geo.setAttribute('aLaunch',new THREE.InstancedBufferAttribute(new Float32Array(initial),4));
  geo.setAttribute('aSpeed',new THREE.InstancedBufferAttribute(new Float32Array(velocity),3));
  const a:any=attribute('aLaunch','vec4'),v:any=attribute('aSpeed','vec3');
  const life=v.y.mul(2/9.81),age:any=fract(time.div(life).add(a.z)).mul(life);
  const d=positionGeometry.mul(a.w).add(v.mul(age)).sub(vec3(0,age.mul(age).mul(4.905),0));
  return {geo,a,age,d};
}

// Ballistic spray instead of crossed transparent fans. Use a single
// bounded draw for all seven mouths and vary throw with outlet speed.
function plungeSpray(scene:THREE.Scene,C:FallLight){
  const rand=mulberry(408),initial:number[]=[],velocity:number[]=[];
  for(const [z,width,reach] of races)for(let i=0;i<width*32;i++){
    const angle=rand()*Math.PI*2,speed=1+rand()*4;
    initial.push(brink+reach*(.89+.24*rand()),z+(rand()-.5)*width*1.24,rand(),.024+.113*rand()**2);
    velocity.push(Math.cos(angle)*speed+.19*reach,1.2+rand()**2*7.7,Math.sin(angle)*speed);
  }
  const {geo,a,d}=sprayFlight(initial,velocity,C.uTime);
  const m=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false});
  const s=a.x.add(d.x);
  m.positionNode=C.bend(s,d.y.add(145.86).sub(a.w),a.y.add(d.z));
  m.colorNode=vec3(.64,.81,.86).mul(sprayLight(C,m.positionNode,s));
  m.opacityNode=smoothstep(.5,3,length(positionWorld.sub(cameraPosition))).mul(.54);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(...stripToWorld(brink+8,148,0)),72);
  const mesh=new THREE.Mesh(geo,m);mesh.renderOrder=2;scene.add(mesh);
}

// Surface gradient and aeration at the two plunge pools. A distant
// lake pays only the bounds tests, not seven probes or travelling rings.
export function plungeResponse(p:any,h:any,t:any,landing:any,slope:any){
  const fall=PILOT_ISLANDS.find(q=>q.cascade)!.cascade!;
  return Fn(()=>{
    const response=vec3(0).toVar();
    const apply=(offset:any,lane:any,force:number)=>{
      const r=length(offset);
      // The impact spreads through an already moving surface. Use the
      // same incident slopes to vary the front and the edge of the boil.
      const lag=t.sub(r.mul(.36));
      const churn=sin(lane.mul(1.78).add(lag.mul(3.64))).mul(.56)
        .add(sin(lane.mul(.72).sub(lag.mul(5.27))).mul(.45))
        .add(dot(slope,vec2(8,13)));
      const energy=smoothstep(23,2,r);
      const pressure=sin(r.mul(2.1).sub(t.mul(4.54)).add(churn)).mul(energy.mul(.081));
      response.assign(vec3(offset.div(r.max(.8)).mul(pressure),smoothstep(10.8,1.7,r.add(churn.mul(1.82))).mul(force).mul(churn.mul(.28).add(1).clamp(.3,1.47))));
    };
    const delta=p.sub(landing);
    If(dot(delta,delta).lessThan((fall.width*.77+24)**2).and(h.lessThan(265)),()=>{
      const axis=vec2(-fall.dirZ,fall.dirS),lane=dot(delta,axis),span=fall.width*.77;
      apply(delta.sub(axis.mul(lane.clamp(-span,span))),lane,.68);
    });
    If(abs(p.x.sub(brink)).lessThan(36).and(abs(p.y).lessThan(82)).and(h.lessThan(155)),()=>{
      const nearest=float(1e4).toVar(), offset=vec2(0).toVar();
      for(const [centre,width,reach] of races){
        const dz=p.y.sub(centre),delta=vec2(p.x.sub(brink+reach),dz.sub(dz.clamp(-width*.46,width*.46)));
        const r=dot(delta,delta);
        If(r.lessThan(nearest),()=>{nearest.assign(r);offset.assign(delta);});
      }
      apply(offset,p.y,.61);
    });
    return response;
  })();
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
