import { wrap, offset } from '../ring/country.ts';
import type { ShoreField } from '../ring/shore.ts';
import { cinder } from '../ring/habitats.ts';
import { rainShadow } from '../ring/rain-shadow.ts';
// Rocks and boulders: a few procedurally cut stones, instanced around the camera on steep and
// broken ground, scree below cliffs, river banks, and now and then in a meadow.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, vec2, vec3, length, float, sin, cos, varying, normalize, transformNormalToView, mix, select, smoothstep, positionGeometry, normalGeometry, texture, int, pow, abs, dot } from 'three/tsl';
import { visibleInstances } from './visible.ts';
import { ambient } from './light.ts';
import { CIRC, HW, DX, NX, NZ } from '../ring/const.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { regionAt } from '../ring/regions.ts';
import { hash, mulberry, fbm } from '../ring/noise.ts';
import { L as GL } from './ground.ts';

/** A stone about 1 unit across: a lumpy ball cut by a few planes into facets, flat underneath. */
function stone(seed: number) {
  const r = mulberry(seed);
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.attributes.position;
  const planes: [number[], number][] = [];
  for (let k = 0; k < 7; k++) {
    const z = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - z * z);
    planes.push([[q * Math.cos(a), z * 0.7 + (k === 0 ? 0.5 : 0), q * Math.sin(a)], 0.55 + 0.3 * r()]);
  }
  const ph = [r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.18 * Math.sin(x * 2.3 + ph[0]) * Math.sin(y * 2.9 + ph[1]) * Math.sin(z * 2.1 + ph[2]) + 0.05 * Math.sin(x * 9 + y * 7 + z * 8 + ph[0]);
    x *= k; y *= k; z *= k;
    for (const [n, d] of planes) {
      const l = Math.hypot(n[0], n[1], n[2]), nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, e = x * nx + y * ny + z * nz - d;
      if (e > 0) { x -= nx * e; y -= ny * e; z -= nz * e; }
    }
    y = Math.max(y, -0.35);
    p.setXYZ(i, x * (1 + 0.3 * r() * 0), y * 0.75, z);
  }
  g.computeVertexNormals();
  const b = new THREE.InstancedBufferGeometry();
  b.setAttribute('position', g.attributes.position);
  b.setAttribute('normal', g.attributes.normal);
  b.setIndex(g.index);
  return b;
}

const MAXR = 6000, CELL = 5, RAD = 260;

export interface RockCtx { bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any }; shadowFn: any; uSun: any; uSunE: any; uCamS: any; layer: number }

export function createRocks(scene: THREE.Scene, world: WorldData, shore:ShoreField, ground: { color: THREE.DataArrayTexture; means: number[][] }, forest: (s: number, z: number) => number, detailAt: (s: number, z: number) => number, allow: (s: number, z: number, rnd: number) => boolean, C: RockCtx) {
  const kinds = [stone(3), stone(17), stone(29)].map((geo, kind) => {
    const inst = new Float32Array(MAXR * 4), inst2 = new Float32Array(MAXR * 4);
    const a1 = new THREE.InstancedBufferAttribute(inst, 4), a2 = new THREE.InstancedBufferAttribute(inst2, 4);
    geo.setAttribute('ri', a1); geo.setAttribute('rj', a2); geo.instanceCount = 0;
    const m = new THREE.MeshStandardNodeMaterial();
    const ri = attribute('ri', 'vec4'), rj = attribute('rj', 'vec4');   // ri: s, z, h, size | rj: heading, squash, red, moss
    const p = positionGeometry, n = normalGeometry, ca = cos(rj.x), sa = sin(rj.x);
    const lx = p.x, lz = p.z, ly = p.y.mul(rj.y);
    const ds = ri.x.sub(C.uCamS.x).abs(), d = length(vec2(ds.min(float(CIRC).sub(ds)), ri.y.sub(C.uCamS.y)));
    const reach=ri.w.mul(78).add(71).min(220);
    const scale = ri.w.mul(float(1).sub(smoothstep(reach.sub(42),reach,d))); // reserve the 40 m population refresh band
    const dS = ca.mul(lx).sub(sa.mul(lz)).mul(scale), dZ = sa.mul(lx).add(ca.mul(lz)).mul(scale), dH = ly.mul(scale);
    m.positionNode = C.bend(ri.x.add(dS), ri.z.add(dH), ri.y.add(dZ));
    (m as any).receivedShadowPositionNode = varying(C.bend(ri.x.add(dS), ri.z.add(dH), ri.y.add(dZ)), 'vWorldRk' + kind);
    const fr = C.frame(ri.x);
    const nL = normalize(vec3(n.x, n.y.div(rj.y), n.z));
    const nS = vec3(ca.mul(nL.x).sub(sa.mul(nL.z)), nL.y, sa.mul(nL.x).add(ca.mul(nL.z)));
    const nW = normalize(fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z)));
    m.normalNode = transformNormalToView(nW);
    // the ground's rock photograph, projected three ways in the stone's own (scaled) space
    const q = vec3(dS, dH, dZ).add(vec3(ri.x.mul(0.37), 0, ri.y.mul(0.41)));
    const w = pow(abs(nS), vec3(4)); const wn = w.div(w.x.add(w.y).add(w.z));
    const smp = (uv: any) => pow(texture(ground.color, uv.div(3.0)).depth(int(GL.rock)).rgb, vec3(2.2)).div(vec3(...ground.means[GL.rock] as [number, number, number]));
    const photo = smp(q.zy).mul(wn.x).add(smp(q.xz).mul(wn.y)).add(smp(q.xy).mul(wn.z));
    const grey = vec3(0.19, 0.185, 0.17), red = vec3(0.36, 0.19, 0.11);
    const detail = mix(vec3(dot(photo, vec3(0.3, 0.55, 0.15))), photo, 0.35);
    const chalk=rj.z.lessThan(0);
    let col: any = mix(grey, red, rj.z.max(0)).mul(detail);
    col=mix(col,vec3(.47,.424,.327).mul(detail),select(chalk,rj.z.negate(),float(0)));
    // moss and lichen on the tops in wet country
    col=col.mul(rj.w.min(0).mul(.72).add(1));
    const mossW = smoothstep(0.35, 0.85, nS.y).mul(rj.w.max(0));
    col = mix(col, vec3(0.06, 0.085, 0.03).mul(detail), mossW);
    m.colorNode = col;
    m.roughnessNode = float(0.9); m.metalnessNode = float(0);
    const day = varying(C.shadowFn({ P: C.bend(ri.x, ri.z.add(2), ri.y), L: C.uSun }), 'vDayRk' + kind);
    const up = dot(nW, fr.up).mul(0.5).add(0.5);
    m.emissiveNode = col.mul(ambient(day, up, C.uSunE));
    const eye=visibleInstances(scene,geo,m,C.layer,'ri','rj');
    return { geo, inst, inst2, a1, a2, eye, n: 0 };
  });

  const blocks:{s:number;z:number;h:number;r:number;top:number}[]=[];
  let lastS = NaN, lastZ = NaN;
  const H = world.height;
  const slopeAt = (s: number, z: number) => Math.hypot((sampleField(H, s + DX, z) - sampleField(H, s - DX, z)) / (2 * DX), (sampleField(H, s, z + DX) - sampleField(H, s, z - DX)) / (2 * DX));
  return {
    blocks,
    update(camS: number, camZ: number) {
      let ds = Math.abs(camS - lastS); ds = Math.min(ds, CIRC - ds);
      if (Math.hypot(ds, camZ-lastZ) < 40) return;
      lastS = camS; lastZ = camZ;blocks.length=0;
      for (const k of kinds) k.n = 0;
      const NC = CIRC / CELL;
      const c0 = Math.floor((camS - RAD) / CELL), c1 = Math.floor((camS + RAD) / CELL);
      const r0 = Math.max(0, Math.floor((camZ - RAD + HW) / CELL)), r1 = Math.min(Math.floor(2 * HW / CELL) - 1, Math.floor((camZ + RAD + HW) / CELL));
      for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
        const wcx = ((cx % NC) + NC) % NC;
        const h1 = hash(wcx, cy, 701), h2 = hash(wcx, cy, 702), h3 = hash(wcx, cy, 703);
        const s = (wcx + (h1 & 0xFFFF) / 65536) * CELL, z = -HW + (cy + (h1 >>> 16) / 65536) * CELL;
        let dS = Math.abs(s - camS); dS = Math.min(dS, CIRC - dS);
        const d = Math.hypot(dS, z - camZ); if (d > RAD) continue;
        const h = sampleField(H, s, z), wl = sampleField(world.water, s, z);
        const depth = wl - h;
        if (depth > 12) continue; // silt dominates beyond the littoral shelf
        if(Math.abs(z)>HW-2)continue;
        const sl = slopeAt(s, z), R = regionAt(s), dry=rainShadow(s,z),ash=cinder(s,z);
        if (sl > 1.27) continue; // loose scree cannot sit on a sheer wall
        // A strand follows the local water contour, including the far bank
        // at the wrap seam. Keep clear stretches between the gravel patches.
        if(d<148&&sl<.44&&h3%5<2&&Math.abs(sampleField(shore.dist,s,z))<5.3){
          const gx=sampleField(shore.dist,s+2,z)-sampleField(shore.dist,s-2,z);
          const gz=sampleField(shore.dist,s,z+2)-sampleField(shore.dist,s,z-2);
          const along=Math.atan2(gx,-gz),rnd=mulberry(h1),length=2+4*rnd();
          for(let j=0;j<13;j++){
            const u=(rnd()-.5)*length,v=(rnd()-.5)*1.38;
            const x=wrap(s+u*Math.cos(along)-v*Math.sin(along)),t=z+u*Math.sin(along)+v*Math.cos(along);
            const scale=.063+.245*rnd()**2,squash=.36+rnd()*.28,yaw=along+rnd()-.5;
            if(Math.abs(t)>HW-2||Math.hypot(offset(x-camS),t-camZ)>scale*78+111)continue;
            const y=sampleField(H,x,t)+detailAt(x,t),rise=y-sampleField(shore.level,x,t),q=kinds[(h2+j)%3];
            if(rise<-.54||rise>.84||q.n>=MAXR||!allow(x,t,.71))continue;
            const base=q.n++*4;
            q.inst.set([x,t,y-scale*(.055+.42*sl),scale],base);
            q.inst2.set([yaw,squash,.09+.27*(j%3),ash>.05?-ash:rise>0?.18:0],base);
          }
        }
        // Low flakes break off along the same bedding. Bias their long
        // edges across the slope; never give a decorative slab enough
        // height to hide a boot or suggest a climbable obstacle.
        const chalk=s>165&&s<2660&&h<11&&h>-.53;
        const salt=z<0&&dry>.55&&h<283.8&&h>279.94;
        if((chalk||salt)&&sl<.43&&d<154&&h3%7<3){
          const angle=Math.atan2(sampleField(H,s+3,z)-sampleField(H,s-3,z),sampleField(H,s,z-3)-sampleField(H,s,z+3));
          const rnd=mulberry(h3),count=chalk?7:4;
          for(let j=0;j<count;j++){
            const u=(rnd()-.5)*5,v=(rnd()-.5)*1.18;
            const x=s+Math.cos(angle)*u-Math.sin(angle)*v,t=z+Math.sin(angle)*u+Math.cos(angle)*v;
            const a=(.24+.89*rnd()**2)*(salt?.6:1),thick=.12+.09*rnd(),q=kinds[(j+h2)%3];
            if(q.n>=MAXR||d>a*78+108||!allow(x,t,.51))continue;
            const y=sampleField(H,x,t)+detailAt(x,t);
            if(y<sampleField(world.water,x,t)-.11)continue;
            const base=q.n++*4;
            q.inst.set([x,t,y-a*(.023+.27*sl),a],base);
            q.inst2.set([angle+.39*(rnd()-.5),thick,-.45-.54*rnd(),0],base);
          }
        }
        const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
        // where stones lie: broken steep ground, the foot of cliffs (scree), stream banks, and
        // a thin scatter in clusters elsewhere
        const cluster = Math.max(0, fbm(s, z, 60, 2, 711) + 0.2);
        const steep = Math.min(1, Math.max(0, (sl - 0.35) / 0.5));
        const scree = depth > -.2 ? 0 : Math.min(1, Math.max(0, (slopeAt(s, z + 12) + slopeAt(s, z - 12) + slopeAt(s + 12, z) + slopeAt(s - 12, z) - 2.4) / 1.5)) * (sl < 0.9 ? 1 : 0.3);
        const bank = flow > 7 && h - wl < 3 ? 0.35 : 0;
        const wash=ash*.21+dry*(.079+.24*Math.max(0,fbm(s,z,1056,2,842)+.21));
        const p = depth > -.2 ? Math.min(.32, .035 + .16*cluster + .12*steep) : Math.min(0.9, 0.75 * steep + 0.8 * scree + bank + 0.07 * cluster + 0.25 * R.terrace * steep + wash);
        if ((h2 & 0xFFFF) / 65536 > p) continue;
        if (!allow(s, z, (h3 >>> 12) / 1048576)) continue;
        const r4 = ((h2 >>> 16) & 0xFFFF) / 65536, r5 = (h3 & 0xFFFF) / 65536;
        const strand=Math.abs(sampleField(shore.dist,s,z))<43;
        const big = !strand && r4 > 0.93 && sl > 0.48; // keep the walkable floor free of person-sized decorative boulders
        const size = strand?.145+.69*r5*r5:depth > -.2 ? .18 + 1.12*r5*r5 : (big ? 2.5 + 3 * r5 : 0.35 + 1.4 * r5 * r5) * (scree > 0.3 ? 0.8 : 1) * (1 + steep * 0.8);
        if (d > Math.min(220,size*78+71)+40 && !(dry>.4&&d<162)) continue;
        const K = kinds[h3 % 3]; if (K.n >= MAXR) continue;
        const o = K.n * 4;
        K.inst[o] = s; K.inst[o + 1] = z; K.inst[o + 2] = h + detailAt(s, z) - size * (0.22 + 0.5 * Math.min(1.2, sl));   // on a slope the downhill side would hang in the air
        K.inst[o + 3] = size;
        const wet = Math.min(1, Math.max(0, (flow - 4) / 6)) * 0.5 + forest(s, z) * 0.6 + (R.index === 2 || R.index === 7 ? 0.3 : 0);
        K.inst2[o] = r4 * 40; K.inst2[o + 1] = (depth > -.2 ? .41 : .6) + 0.5 * ((h3 >>> 16) & 0xFF) / 255; K.inst2[o + 2] = chalk?-.62:Math.min(1, Math.max(R.arid * 1.2 - 0.2, R.terrace,dry)); K.inst2[o + 3] = ash>.05?-ash:Math.min(1, wet) * (1 - R.arid);
        if(d<86&&size>.84){
          const top=size*.62*K.inst2[o+1];
          if(K.inst[o+2]+top>h+.42)blocks.push({s,z,h:K.inst[o+2],top,r:size*.68});
        }
        K.n++;
        // A broken parent leaves a short trail of chips. Seed off the fixed
        // terrain cell, not the camera. Every fragment has its own contact
        // height and fades inside the population's 40 m refresh margin.
        if(dry>.4&&depth<-.35&&sl<.71&&d<162){
          const rnd=mulberry(h2),count=3+(h3%5),az=rnd()*Math.PI*2;
          for(let j=1;j<=count;j++){
            const a=az+(rnd()-.5)*1.69,radius=.34+size*.48+j*(.32+rnd()*.39);
            const x=s+radius*Math.cos(a),t=z+radius*Math.sin(a),q=kinds[(j+h2)%3];
            const scale=(.094+.46*rnd()**2)*(1-.47*j/count),yaw=rnd()*6,squash=.64+.26*rnd();
            if(q.n>=MAXR||Math.abs(t)>HW-1||Math.hypot(x-camS,t-camZ)>scale*78+111)continue;
            const y=sampleField(H,x,t),grade=slopeAt(x,t);
            if(grade>.74||y<sampleField(world.water,x,t)+.1||!allow(x,t,.51))continue;
            const at=q.n++*4;
            q.inst.set([x,t,y+detailAt(x,t)-scale*(.093+.39*grade),scale],at);
            q.inst2.set([yaw,squash,.59+.39*(j%3)/2,0],at);
          }
        }
      }
      // Blocks torn from the two lips of the plunge pool. Run the toe out
      // into the lake in fans; keep both walks and the centre channel clear.
      if(Math.abs(camS-16400)<340&&Math.abs(camZ)<387){
        const rand=mulberry(3523);
        for(const side of [-1,1])for(let i=0;i<9;i++){
          const u=16376+i*7+rand()*4,v=side*(side<0?62:58)+side*rand()*8;
          for(let j=0;j<17;j++){
            const s=u+(rand()-.5)*11,z=v+(rand()-.5)*14,size=(j<3?3.8:.39)*(.44+rand()*1.03);
            const h=sampleField(H,s,z),sl=slopeAt(s,z),q=kinds[j%3];
            const yaw=rand()*6,moss=rand()*.68;
            if(sl>.82||q.n>=MAXR||Math.hypot(s-camS,z-camZ)>Math.min(220,size*78+71)+40)continue;
            const o=q.n++*4;
            q.inst.set([s,z,h+detailAt(s,z)-size*(.14+.48*sl),size],o);
            q.inst2.set([yaw,j<3?1.01:.75,.045,moss],o);
          }
        }
      }
      for (const k of kinds) {
        k.a1.needsUpdate = true; k.a2.needsUpdate = true;
        k.a1.clearUpdateRanges(); k.a1.addUpdateRange(0, k.n * 4); k.a2.clearUpdateRanges(); k.a2.addUpdateRange(0, k.n * 4);
        k.geo.instanceCount = k.n;k.eye.populate();
      }
    },
    trim(frustum:THREE.Frustum,column:THREE.Frustum){for(const k of kinds)k.eye.trim(frustum,column);},
    count: () => kinds.reduce((a, k) => a + k.n, 0),
  };
}
