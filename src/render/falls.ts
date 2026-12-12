// Waterfalls: where a river drops over a cliff the water height map would stand its surface up
// into a sheet hanging off the rock (the water shader leaves steep surfaces out). Here each lip
// texel (the bake leaves cliff faces dry: wet water, dry rock, then wet water again at least 6 m
// lower) gets a curtain from the lip down to the pool: white ropes of water pouring down,
// thinner at the lip, torn at the edges, with spray where it lands.
import * as THREE from 'three/webgpu';
import { attribute, vec2, vec3, float, varying, smoothstep, mx_noise_float, transformNormalToView, max, mix, normalize, length, positionWorld, cameraPosition } from 'three/tsl';
import { NX, NZ, DX, HW } from '../ring/const.ts';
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
  // Deliberately separate the seven races. A curved lip carries the upper
  // channel over the walkable gallery, then accelerates into a torn skirt.
  for(let race=-3;race<=3;race++){
    for(let strand=0;strand<6;strand++){
      const base=pos.length/3, z=race*16+strand*2-5;
      for(let j=0;j<=12;j++){
        const t=j/12, h=200.15-55.1*t*t;
        const x=16348+19.8*Math.min(1,t*3)**.75+6.4*t+Math.cos(z*1.29)*t;
        for(const side of [-1,1]){
          const d=z+side*(1.08+t*.37);
          pos.push(x,h,d);uv.push(d,h);nrm.push(1,0,t);
        }
        if(j){const k=base+j*2;idx.push(k-2,k-1,k,k-1,k+1,k);}
      }
      lips++;
    }
  }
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
  const body = smoothstep(-0.5, 0.3, ropes);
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
