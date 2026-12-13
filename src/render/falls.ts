// Waterfalls: where a river drops over a cliff the water height map would stand its surface up
// into a sheet hanging off the rock (the water shader leaves steep surfaces out). Here each lip
// texel (the bake leaves cliff faces dry: wet water, dry rock, then wet water again at least 6 m
// lower) gets a curtain from the lip down to the pool: white ropes of water pouring down,
// thinner at the lip, torn at the edges, with spray where it lands.
import * as THREE from 'three/webgpu';
import { attribute, vec2, vec3, float, varying, smoothstep, mx_noise_float, transformNormalToView, max, mix, normalize, length, positionWorld, cameraPosition } from 'three/tsl';
import { NX, NZ, DX, HW, stripToWorld } from '../ring/const.ts';
import { mulberry } from '../ring/noise.ts';
import type { WorldData } from '../ring/data.ts';

export interface FallCtx { bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any }; uTime: any }

export function createFalls(scene: THREE.Scene, world: WorldData, C: FallCtx) {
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
      nrm.push(-fx, -fz, k);
    }
    idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2);
    lips++;
  }
  // Seven unequal sluices. The stone lip must carry each stream clear of
  // the gallery before it separates into ropes. The outer ropes peel off
  // sooner; their neighbours have different throws and lateral drift.
  const races = [[-50,7,6],[-35,12,7],[-19,5,5],[-5,15,10],[10,6,4],[27,11,8],[47,8,5]];
  const rand = mulberry(3109);
  for (const [centre,width,reach] of races) {
    const count = Math.ceil(width / 1.63), step = width / count;
    for (let strand=0; strand<count; strand++) {
      const base = pos.length/3, offset = (strand+.5)*step-width/2;
      const throwS = reach*(.74+.45*rand()), drift = offset*.32 + (rand()-.5)*2.8;
      const angle = 6.28*rand(), breadth = .26+.47*rand();
      for (let j=0; j<=20; j++) {
        const u=j/20, h=200.15-55.1*u*u;
        const x=16348+19.8*(1-(1-Math.min(1,u*3))**2)+throwS*u;
        const z=centre+offset+drift*u*u+.49*Math.sin(angle+u*9)*u;
        for (const side of [-1,1]) {
          const d=z+side*step*(.53+u*u*breadth+.16*u*Math.sin(angle+13*u));
          pos.push(x+side*.23*u,h,d); uv.push(d,h); nrm.push(1,side*.14,u);
        }
        if (j) {const k=base+j*2;idx.push(k-2,k-1,k,k-1,k+1,k);}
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
  m.positionNode = C.bend(P.x, P.y, P.z);
  const fr = C.frame(P.x);
  const nW = normalize(fr.t.mul(fnA.x).add(vec3(0, 0, fnA.y)).add(fr.up.mul(0.15)));
  m.normalNode = transformNormalToView(nW);
  const vUV = varying(fuv, 'vFallUV');
  const t = C.uTime;
  const u = vUV.x, h = vUV.y;
  // ropes: long streaks pouring down, two scales, faster lower down
  const ropes = mx_noise_float(vec2(u.mul(0.55), h.mul(0.06).add(t.mul(1.6)))).mul(0.6).add(mx_noise_float(vec2(u.mul(1.7), h.mul(0.16).add(t.mul(3.2)))).mul(0.4));
  const dist = length(positionWorld.sub(cameraPosition));
  const body = smoothstep(-.46, .29, ropes.add(smoothstep(168,146,h).mul(.14)));
  m.colorNode = mix(vec3(0.42, 0.47, 0.47), vec3(0.82, 0.84, 0.84), body);
  const spray=smoothstep(158,146,h).mul(.13);
  m.emissiveNode = vec3(.55,.72,.8).mul(body.mul(.32).add(.29).add(spray));
  m.roughnessNode = float(0.55); m.metalnessNode = float(0);
  m.opacityNode = max(body.mul(0.85), smoothstep(400.0, 1500.0, dist).mul(0.6)).mul(0.92);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 1;   // casts no shadow
  scene.add(mesh);
  return { lips, mesh };
}

// Mist close to the impact, rising and dispersing outwards. Crossed fans
// share one small, frustum-culled draw, with no full-screen fog pass.
function plungeMist(scene: THREE.Scene, C: FallCtx, races: number[][]) {
  const random=mulberry(408), xyz:number[]=[], uv:number[]=[], ix:number[]=[];
  for (const [z,width,reach] of races) for(let j=0;j<9;j++) {
    const a=random()*Math.PI, ds=Math.cos(a), dz=Math.sin(a);
    const x=16368+reach+random()*6, d=z+(random()-.5)*width*1.25;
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
  m.colorNode=vec3(.48,.58,.62);
  m.opacityNode=smoothstep(.99,.05,edge).mul(smoothstep(1,.56,length(f.xy))).mul(.41).mul(fade);
  const mesh=new THREE.Mesh(g,m);mesh.renderOrder=2;scene.add(mesh);
}
