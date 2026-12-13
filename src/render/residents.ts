import { quarters } from '../ring/quarters.ts';
import { blockCast } from '../game/edition.ts';
import { blockResident } from './block-residents.ts';
import { face,expression } from './face.ts';
import { footways, clearFootway } from '../ring/footways.ts';
import { workday } from '../ring/workday.ts';
// Villagers: stylised but shaped figures (the land is realistic, people may be stylised) who
// walk the lanes of their village, pause, turn back, or stand about on the green. Two cuts of
// clothing (tunic and trousers; a long robe), children among them. Positions are stepped on
// the CPU (a few hundred people); hips, knees, shoulders and elbows move in the vertex shader.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, positionWorld, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, positionGeometry, normalGeometry, select, smoothstep, dot, hash, abs, max, step } from 'three/tsl';
import { threads } from './surfaces.ts';
import { ambient, lampLight } from './light.ts';
import { CIRC } from '../ring/const.ts';
import type { Village } from '../ring/villages.ts';
import { mulberry } from '../ring/noise.ts';

// colour slots: 0 garment, 1 trousers, 2 skin, 3 hair, 4 boots, 5 belt and trim, 6 eyes
// limbs: 0 body, 1-2 legs (left, right), 3-4 arms (left, right)
type G = { pos: number[]; nrm: number[]; slot: number[]; limb: number[]; idx: number[] };
const ico = (detail:number) => { const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv')); const p = g.attributes.position; return { pts: Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]), idx: Array.from(g.index!.array) }; };
const round=ico(1),fine=ico(2),coarse=ico(0);

/** a lathe: rings at heights y with elliptical radii (rx, rz) around a centre (cx, cz) */
function tube(g: G, prof: [number, number, number, number?, number?][], slot: number, limb: number, n = 10, capTop = false, capBottom = false) {
  const base = g.pos.length / 3;
  prof.forEach(([y, rx, rz, cx = 0, cz = 0], i) => {
    const dy = (prof[Math.min(prof.length - 1, i + 1)][0] - prof[Math.max(0, i - 1)][0]) || 1;
    const dr = (prof[Math.min(prof.length - 1, i + 1)][1] - prof[Math.max(0, i - 1)][1]);
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const nx = c / rx, nz = s / rz, ny = -dr / dy / Math.max(rx, 1e-3), l = Math.hypot(nx, ny, nz);
      g.pos.push(cx + c * rx, y, cz + s * rz); g.nrm.push(nx / l, ny / l, nz / l); g.slot.push(slot); g.limb.push(limb);
    }
  });
  for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < n; k++) {
    const a = base + i * n + k, b = base + i * n + (k + 1) % n;
    g.idx.push(a, a + n, b, b, a + n, b + n);   // counter-clockwise seen from outside
  }
  const cap = (i: number, up: boolean) => {
    const [y, , , cx = 0, cz = 0] = prof[i], c = g.pos.length / 3;
    g.pos.push(cx, y, cz); g.nrm.push(0, up ? 1 : -1, 0); g.slot.push(slot); g.limb.push(limb);
    for (let k = 0; k < n; k++) { const a = base + i * n + k, b = base + i * n + (k + 1) % n; up ? g.idx.push(c, b, a) : g.idx.push(c, a, b); }
  };
  if (capTop) cap(prof.length - 1, true);
  if (capBottom) cap(0, false);
}
function blob(g: G, c: number[], r: number[], slot: number, limb: number, keep?: (x: number, y: number, z: number) => boolean) {
  const base = g.pos.length / 3;
  const sphere = keep?fine:Math.max(...r)<.019?coarse:round;
  for (const [x, y, z] of sphere.pts) {
    let px = c[0] + x * r[0], py = c[1] + y * r[1], pz = c[2] + z * r[2];
    if (keep && !keep(x, y, z)) { px = c[0] + x * r[0] * 0.8; py = c[1] + y * r[1] * 0.8; pz = c[2] + z * r[2] * 0.8; }   // tucked inside the head
    const l = Math.hypot(x / r[0], y / r[1], z / r[2]);
    g.pos.push(px, py, pz); g.nrm.push(x / r[0] / l, y / r[1] / l, z / r[2] / l); g.slot.push(slot); g.limb.push(limb);
  }
  for (const i of sphere.idx) g.idx.push(base + i);
}

/** robe = 0: tunic to the hip over trousers; robe = 1: a long robe or dress to the ankles */
function figure(robe: number, role:number) {
  const full=role<2||role>3,porter=role===5,smith=role===4;
  const shawl=role===6,cloak=role===7,apron=role===8||smith,beard=role===7||role===8;
  const g: G = { pos: [], nrm: [], slot: [], limb: [], idx: [] };
  for (const [lb, x] of [[1, -0.092], [2, 0.092]] as const) {
    // leg: ankle, calf, knee, thigh; boot with a toe
    tube(g, [[0.06, 0.05, 0.055, x], [0.2, 0.052, 0.056, x], [0.32, 0.058, 0.062, x], [0.47, 0.05, 0.054, x], [0.62, 0.068, 0.07, x], [0.88, 0.082, 0.085, x]], 1, lb, 8);
    tube(g, [[0.0, 0.058, 0.07, x, 0.015], [0.2, 0.058, 0.064, x], [0.24, 0.061, 0.066, x]], 4, lb, 8, false, true);
    blob(g, [x, 0.04, 0.065], [0.052, 0.04, 0.075], 4, lb);
  }
  // garment
  const hem: [number, number, number][] = robe ? [[0.1, 0.23, 0.2], [0.5, 0.2, 0.16], [0.86, 0.175, 0.13]] : [[0.74, 0.205, 0.155], [0.86, 0.18, 0.135]];
  tube(g, [...hem, [0.99, 0.152, 0.11], [1.1, 0.165, 0.115], [1.22, 0.178, 0.122], [1.34, 0.19, 0.12], [1.41, 0.17, 0.105], [1.455, 0.075, 0.065]], 0, 0, 12, false, true);
  tube(g, [[0.96, 0.158, 0.116], [1.02, 0.158, 0.116]], 5, 0, 12);                       // belt
  tube(g, [[1.43, 0.048, 0.046], [1.53, 0.044, 0.044]], 2, 0, 8);                        // neck
  for (const [lb, sx] of [[3, -1], [4, 1]] as const) {
    // sleeve from the shoulder to the wrist, slightly away from the body; then the hand
    tube(g, [[0.86, 0.04, 0.042, sx * 0.238], [1.0, 0.046, 0.047, sx * 0.232], [1.12, 0.05, 0.05, sx * 0.226], [1.3, 0.058, 0.058, sx * 0.218], [1.38,.064,.068,sx*.191],[1.405,.039,.045,sx*.173]], 0, lb, 8, true);
    tube(g, [[0.85, 0.042, 0.043, sx * 0.238], [0.87, 0.043, 0.044, sx * 0.238]], 5, lb, 8);   // cuff
    blob(g,[sx*.238,.824,.008],[.034,.057,.043],2,lb);
    if(full)for(let j=0;j<4;j++)blob(g,[sx*.23,.781,.037-j*.02],[.019,j===1?.044:.036,.012],2,lb);
    if(full){
      blob(g,[sx*.214,.813,.037],[.018,.038,.021],2,lb);
      tube(g,[[.87,.046,.049,sx*.238],[.959,.054,.057,sx*.234]],4,lb,9);
      tube(g,[[.927,.053,.058,sx*.235],[.944,.054,.058,sx*.235]],7,lb,9);
      if(!shawl&&!cloak)tube(g,[[1.199,.064,.069,sx*.218],[1.22,.072,.075,sx*.216],[1.26,.068,.072,sx*.213],[1.336,.079,.084,sx*.206],[1.375,.078,.086,sx*.193],[1.407,.067,.074,sx*.18],[1.428,.047,.05,sx*.166],[1.437,.01,.01,sx*.16]],5,lb,14,true);
      tube(g,[[1.222,.076,.08,sx*.216],[1.231,.076,.08,sx*.215]],7,lb,12);
    }
  }
  // The silhouettes carry at a distance; only speaking distance needs
  // stitched borders, thumbs, tied hair, layered eyes and a moving gaze.
  const paint:number[]=[];
  const faceIndex=g.pos.length/3;
  const width=beard?1.068:robe?.99:1.025;
  const head=face(full?30:10,full?32:10,width);
  for(let i=0;i<head.pos.length;i+=3){
    g.pos.push(head.pos[i],head.pos[i+1]+1.54,head.pos[i+2]);g.slot.push(2);g.limb.push(0);
    const x=head.pos[i],y=head.pos[i+1]-.092,z=head.pos[i+2],l=Math.hypot(x,y,z)||1;g.nrm.push(x/l,y/l,z/l);
  }
  for(const i of head.idx)g.idx.push(faceIndex+i);
  tube(g,[[1.549,.076,.052,0,-.077],[1.599,.111,.081,0,-.066],[1.666,.122,.111,0,-.043],[1.714,.125,.134,0,-.024],[1.751,.104,.108,0,-.028],[1.779,.056,.064,0,-.026],[1.784,.014,.022,0,-.021]],3,0,full?18:9,true,true);
  if(robe)blob(g,[0,1.617,-.16],[.076,.072,.071],3,0);
  // The upper edge sits on the collarbone, the lower follows the back.
  const startWrap=g.pos.length/3;
  if(!shawl&&!cloak)tube(g, [[1.299,.219,.155],[1.38,.21,.148],[1.457,.101,.091]],shawl?0:5,0,20);
  if(!shawl&&!cloak)tube(g, [[1.432,.133,.108],[1.46,.119,.103],[1.471,.076,.076]],robe?9:0,0,14);
  tube(g, [[robe?.122:.748,robe?.232:.207,robe?.201:.157],[robe?.15:.78,robe?.232:.202,robe?.201:.155]],5,0,12);
  if(full){
    const {lips,eyes,brows}=expression(width,false,role);
    paint.length=g.pos.length;paint.fill(0);
    for(const patch of [lips,brows,eyes]){
      const start=g.slot.length;
      for(let i=0;i<patch.pos.length;i+=3){
        g.pos.push(patch.pos[i],1.54+patch.pos[i+1],patch.pos[i+2]);
        g.nrm.push(0,0,1);g.slot.push(patch===eyes?13:12);g.limb.push(0);
      }
      for(const i of patch.idx)g.idx.push(i+start);
      paint.push(...patch.wash);
    }
    blob(g,[.114,.944,.112],[.068,.078,.038],4,0);
    blob(g,[.114,.973,.15],[.012,.012,.008],7,0);
    if(!shawl&&!cloak){
    blob(g,[.071,1.363,.15],[.034,.034,.012],7,0);
    blob(g,[.071,1.363,.163],[.021,.021,.006],0,0);
    tube(g,[[1.308,.206,.143],[1.318,.206,.143]],7,0,14);
    }
    tube(g,[[.963,.165,.121],[.974,.164,.121]],7,0,12);
    for(let i=0;i<4;i++)blob(g,[0,1.061+i*.058,.124],[.009,.009,.01],7,0);
    for(const k of [-1,1]){
      blob(g,[k*.104,1.592,-.003],[.019,.029,.02],2,0);
      blob(g,[k*.099,1.687,.026],[.025,.063,.061],3,0);
      tube(g,[[1.6,.005,.009,k*.105,.042],[1.636,.013,.023,k*.103,.042],[1.673,.02,.032,k*.095,.057],[1.703,.031,.045,k*.082,.059],[1.733,.056,.047,k*.051,.036],[1.768,.027,.033,k*.039,.026]],3,0,10,true,true);
      if(robe){
        blob(g,[k*.11,1.562,.014],[.006,.017,.006],7,0);
        blob(g,[k*.084,1.58,-.083],[.04,.096,.056],3,0);
      }
      tube(g,[[.217,.063,.068,k*.092],[.258,.066,.07,k*.092]],5,k===1?2:1,10);
    }
    if(!robe&&!beard){
      tube(g,[[1.684,.127,.136],[1.727,.132,.145],[1.797,.101,.112,.018,-.014],[1.827,.035,.045,.048,-.031]],0,0,16,true);
      tube(g,[[1.675,.13,.144],[1.692,.136,.145]],5,0,16);
    }else if(robe&&!shawl){
      tube(g,[[1.689,.129,.135,0,-.017],[1.71,.133,.147,0,-.013],[1.731,.119,.137,0,-.011]],9,0,20);
      for(const k of [-1,1])for(let i=0;i<6;i++)blob(g,[k*(.021+i*.016),1.709-.009*i,.096-.0028*i*i],[.029,.035,.03],3,0);
    }
    if(porter){
      blob(g,[0,1.248,-.246],[.195,.301,.168],9,0);
      tube(g,[[1.47,.079,.059,0,-.229],[1.53,.061,.046,0,-.224],[1.593,.089,.064,0,-.217]],9,0,12,true);
      tube(g,[[1.516,.074,.061,0,-.229],[1.545,.07,.062,0,-.226]],4,0,12);
      for(const k of [-1,1])blob(g,[k*.129,1.282,.086],[.024,.2,.022],4,0);
    }
    if(beard){
      tube(g,[[1.425,.011,.021,0,.071],[1.448,.039,.053,0,.056],[1.475,.068,.073,0,.045],[1.512,.092,.092,0,.026],[1.542,.093,.039,0,.054]],3,0,16,true,true);
      for(const k of [-1,1]){
        tube(g,[[1.494,.025,.041,k*.055,.052],[1.532,.024,.043,k*.073,.041],[1.587,.014,.026,k*.092,.033],[1.635,.011,.026,k*.101,.032]],3,0,10);
        blob(g,[k*.018,1.551,.115],[.026,.006,.008],3,0);
      }
    }
    if(shawl||cloak){
      // A wrapped hood worn down, and a folded travelling cape with a
      // deeper fall behind the shoulders. The narrow hem follows the cloth.
      const begin=g.pos.length/3;
      tube(g,[[1.238,.286,.198],[1.258,.292,.195],[1.317,.296,.186],[1.383,.287,.175],[1.425,.244,.15],[1.452,.18,.133],[1.479,.081,.083]],shawl?11:5,0,32);
      tube(g,[[1.239,.289,.201],[1.253,.294,.199]],shawl?9:7,0,32);
      for(let i=begin;i<g.slot.length;i++){
        const x=g.pos[3*i],z=g.pos[3*i+2],y=g.pos[3*i+1],w=(1.48-y)*4;
        g.pos[i*3+1]+=w*(x*.29+Math.min(z,0)*(cloak?2.23:.87));
        g.pos[i*3+2]+=Math.sin(51*x+4*y)*w*.008;
      }
      tube(g,[[1.421,.159,.129,0,-.017],[1.457,.142,.132,0,-.011],[1.476,.104,.119,0,-.026],[1.49,.056,.059]],shawl?9:0,0,22);
      blob(g,[-.114,1.313,.201],[.028,.028,.012],7,0);
      blob(g,[-.114,1.313,.214],[.019,.019,.006],5,0);
      if(shawl){
        tube(g,[[1.611,.111,.091,0,-.088],[1.69,.141,.154,0,-.024],[1.734,.143,.157,0,-.021],[1.789,.108,.118,0,-.043],[1.817,.035,.039,0,-.047]],9,0,20,true);
        tube(g,[[1.691,.144,.161,0,-.024],[1.723,.147,.163,0,-.023]],11,0,20);
      }
    }
    if(apron){
      tube(g,[[.633,.185,.061,0,.112],[.688,.189,.057,0,.117],[.997,.149,.031,0,.103],[1.182,.111,.03,0,.106],[1.294,.115,.028,0,.114]],4,0,16);
      for(const k of [-1,1])blob(g,[k*.084,1.339,.12],[.016,.115,.016],4,0);
    }
    if(smith){
      tube(g,[[.592,.016,.017,.238],[.905,.016,.017,.238]],4,4,8,true,true);
      tube(g,[[.581,.048,.089,.238],[.68,.048,.089,.238]],5,4,8,true,true);

    }
  }
  // Sloping shoulders and broad longitudinal pleats instead of rigid tubes.
  for(let i=0;i<g.slot.length;i++){
    const j=i*3,x=g.pos[j],y=g.pos[j+1],z=g.pos[j+2];
    if(y>1.17&&y<1.48)g.pos[j+1]-=Math.max(0,Math.abs(x)-.1)*.27;
    if(i>=startWrap&&g.limb[i]===0&&y>1.295&&y<1.4)g.pos[j+1]+=x*.147;
    if(g.limb[i]===0&&y<.95&&g.slot[i]!==4){
      const crease=1+.052*Math.sin(7*Math.atan2(z,x)+y*.81);
      g.pos[j]*=crease;g.pos[j+2]*=crease;
    }
  }
  // Preserve the neck join while bringing the skull closer to adult scale.
  for(let i=faceIndex;i<g.slot.length;i++){
    const q=i*3,y=g.pos[q+1];if(y<1.48)continue;
    g.pos[q]*=.9;g.pos[q+1]=1.485+(y-1.485)*.89;g.pos[q+2]*=.9;
  }
  const b = new THREE.InstancedBufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  const pigment=new Float32Array(g.pos.length);pigment.set(paint);
  b.setAttribute('pigment',new THREE.BufferAttribute(pigment,3));
  b.setAttribute('slot', new THREE.Float32BufferAttribute(g.slot, 1));
  b.setAttribute('limb', new THREE.Float32BufferAttribute(g.limb, 1));
  b.setIndex(g.idx);
  if(full)b.computeVertexNormals();
  return b;
}

interface Walker {
  v: Village; path: [number, number][]; cum: number[]; a: number; b: number; t: number; dir: number;
  speed: number; pause: number; idle: boolean; s: number; z: number; f: number; phase: number; home: number; seed: number;
  post: 'host'|'span'|'miller'|'road'|'smith'; dodge:number; crossed:boolean; robe: number; slotIdx: number; scale: number;
}

type Ctx = { cloth: THREE.DataTexture; bend: any; frame: any; shadowFn: any; uSun: any; uSunE: any; layer: number };

function material(C: Ctx) {
  const m = new THREE.MeshLambertNodeMaterial();
  const pi = attribute('pi', 'vec4'), pj = attribute('pj', 'vec4');   // pi: s, z, h, heading | pj: phase, moving, seed, scale
  const p = positionGeometry, n = normalGeometry, limb = attribute('limb', 'float'), slot = attribute('slot', 'float');
  const isLeg = limb.greaterThan(0.5).and(limb.lessThan(2.5)), isArm = limb.greaterThan(2.5);
  const work=pj.y.lessThan(0),mv=max(float(0),pj.y);
  // gait: each leg swings from the hip and bends at the knee while it swings forward; arms
  // swing against the legs with a soft elbow
  const lp = pj.x.add(select(limb.equal(2).or(limb.equal(3)), float(Math.PI), float(0)));
  const hipA = sin(lp).mul(0.42).mul(mv);
  const kneeA = max(float(0), cos(lp).negate()).mul(0.85).mul(mv);
  const striking=limb.equal(4);
  const shA = select(work,select(striking,pj.y.add(.73),float(-.71)),sin(lp.add(Math.PI)).mul(0.37).mul(mv).add(sin(lp.mul(.58)).mul(.052)));
  const elA=select(work,select(striking,float(-.87),float(-.58)),float(-.26).sub(max(float(0),sin(lp.add(Math.PI))).mul(.29).mul(mv)));
  const rot = (y: any, z: any, pivot: any, a: any) => { const c = cos(a), s = sin(a), dy = y.sub(pivot); return [dy.mul(c).sub(z.mul(s)).add(pivot), dy.mul(s).add(z.mul(c))]; };
  // legs: knee first (below 0.47 m), then the hip; arms: elbow, then shoulder
  const belowKnee = isLeg.and(p.y.lessThan(0.47));
  let [y1, z1] = rot(p.y, p.z, float(0.47), select(belowKnee, kneeA, float(0)));
  const forearm = isArm.and(p.y.lessThan(1.11));
  [y1, z1] = rot(y1, z1, float(1.11), select(forearm, elA, float(0)));
  [y1, z1] = rot(y1, z1, select(isLeg, float(0.88), float(blockCast?1.275:1.4)), select(isLeg, hipA, select(isArm, shA, float(0))));
  // normals turn with them (one combined rotation is close enough)
  const nA = select(isLeg, hipA.add(select(belowKnee, kneeA, float(0))), select(isArm, shA.add(select(forearm, elA, float(0))), float(0)));
  const ny = n.y.mul(cos(nA)).sub(n.z.mul(sin(nA))), nz2 = n.y.mul(sin(nA)).add(n.z.mul(cos(nA)));
  const bob = abs(sin(pj.x)).mul(mv).mul(0.03);
  const hem=limb.equal(0).and(p.y.lessThan(.72));
  const fabric=select(hem,sin(pj.x.mul(2)).mul(mv).mul(float(.71).sub(p.y)).mul(.085),float(0));
  const nod=select(p.y.greaterThan(1.48),sin(pj.x.mul(.64)).mul(.008),float(0));
  const face=p.y.greaterThan(blockCast?1.405:1.49);
  const breadth=select(face,hash(pj.z.mul(9)).mul(.16).add(.91),hash(pj.z.mul(47)).mul(.25).add(.91));
  const blink=smoothstep(.989,.999,sin(pj.x.mul(.61).add(pj.z.mul(31))));
  const lid=select(slot.equal(13),blink.mul(float(blockCast?1.52:1.5985).sub(y1)),float(0));
  const X=p.x.mul(pj.w).mul(breadth), Y=y1.add(bob).add(lid).mul(pj.w), Z=z1.add(fabric).add(nod).mul(pj.w);
  const sf = sin(pi.w), cf = cos(pi.w);
  const sS = pi.x.add(X.mul(sf)).add(Z.mul(cf)), zS = pi.y.sub(X.mul(cf)).add(Z.mul(sf)), hS = pi.z.add(Y);
  m.positionNode = C.bend(sS, hS, zS);
  (m as any).receivedShadowPositionNode = varying(C.bend(sS, hS, zS), 'vWorldPp');
  const nS = vec3(n.x.mul(sf).add(nz2.mul(cf)), ny, n.x.mul(cf).negate().add(nz2.mul(sf)));
  const fr = C.frame(pi.x);
  const nW = normalize(fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, 1).mul(nS.z)));
  m.normalNode = transformNormalToView(nW);
  // plant-dyed cloth, skin and hair varied per person
  const h1 = hash(pj.z.mul(97.0)), h2 = hash(pj.z.mul(57.0).add(3.0)), h3 = hash(pj.z.mul(31.0).add(7.0)), h4 = hash(pj.z.mul(13.0).add(11.0)), h5 = hash(pj.z.mul(71.0).add(5.0));
  const dyes = [vec3(0.40, 0.10, 0.07), vec3(0.09, 0.13, 0.28), vec3(0.44, 0.32, 0.10), vec3(0.50, 0.46, 0.38), vec3(0.16, 0.23, 0.10), vec3(0.30, 0.19, 0.13), vec3(0.36, 0.30, 0.24), vec3(0.22, 0.10, 0.16)];
  let garment: any = dyes[0];
  for (let i = 1; i < dyes.length; i++) garment = select(h1.greaterThan(i / dyes.length), dyes[i], garment);
  const trousers = mix(vec3(0.15, 0.11, 0.08), vec3(0.27, 0.26, 0.24), h2);
  const skin = mix(vec3(0.62, 0.41, 0.30), vec3(0.25, 0.14, 0.09), h3);
  const hair = mix(mix(vec3(0.045, 0.03, 0.022), vec3(0.34, 0.21, 0.10), h4), vec3(0.52, 0.5, 0.47), step(0.86, h4));
  const trim = mix(vec3(0.12, 0.08, 0.05), garment.mul(0.55), step(0.5, h5));
  let col: any = garment;
  col = select(slot.equal(1), trousers, col); col = select(slot.equal(2), skin, col); col = select(slot.equal(3), hair, col);
  col = select(slot.equal(4), vec3(0.075, 0.055, 0.04), col); col = select(slot.equal(5), trim, col); col = select(slot.equal(6), vec3(0.03, 0.025, 0.02), col);
  col = select(slot.equal(7), vec3(.75,.49,.14),col);col = select(slot.equal(8), vec3(.22,.047,.035),col);
  col=select(slot.equal(9),vec3(.74,.63,.47),col);
  col=select(slot.equal(11),mix(garment,vec3(.058,.174,.159),.69),col);
  // cloth a little darker toward the body's middle and low down, like folds and shade
  const fold = float(0.82).add(abs(p.x).mul(0.9).min(0.18)).mul(select(slot.lessThan(0.5), float(0.9).add(p.y.mul(0.08)), float(1)));
  col=select(slot.equal(2),col.mul(vec3(1.14,.964,.89)),col);
  const socket=float(1).sub(smoothstep(.002,.027,abs(p.y.sub(1.606)))).mul(smoothstep(.049,.09,p.z)).mul(smoothstep(.004,.03,abs(p.x)));
  col=select(slot.equal(2),col.mul(vec3(.85,.68,.65).sub(1).mul(socket).add(1)),col);
  col=select(slot.equal(10),vec3(.49,.17,.114),col);
  const wool=select(slot.lessThan(2).or(slot.equal(5)).or(slot.equal(11)),1,0),leather=select(slot.equal(4),1,0);
  col=col.mul(fold).mul(threads(C.cloth,wool,leather,select(slot.equal(11),1,0)));
  col=select(slot.greaterThan(11.5),attribute('pigment','vec3'),col);
  m.colorNode=col;
  const day: any = varying(C.shadowFn({ P: C.bend(pi.x, pi.z.add(1.5), pi.y), L: C.uSun }), 'vDayPp');
  const up = dot(nW, fr.up).mul(0.5).add(0.5);
  m.emissiveNode = col.mul(ambient(day, up, C.uSunE).add(lampLight(positionWorld, day, float(0.5))).add(.042));
  return m;
}

export function createResidents(scene: THREE.Scene, villages: Village[], groundAt: (s: number, z: number) => number, C: Ctx, passable: (s: number, z: number) => boolean) {
  const r = mulberry(4242), people: Walker[] = [];
  const counts = [0, 0];
  for (const v of villages) {
    const n = Math.min(32, Math.round(v.houses.length * .44 + quarters[v.index].length * .22) + 7)+(v.index===4?22:0);
    const lanes = footways(v, passable);
    const robeShare = v.site.kind === 'marsh' || v.site.kind === 'lake' || v.site.kind === 'forest' ? 0.6 : 0.35;
    for (let k = 0; k < n; k++) {
      const post=k===n-1?'smith':v.index===4&&k>0&&k<=22?'span':v.index===1&&k>0&&k<=4?'miller':!k?'host':'road';
      const idle=post==='smith'||post==='host'||(post==='road'&&(r()<.23||!lanes.length));
      let path: [number, number][] = [[v.site.s, v.site.z], [v.site.s + 1, v.site.z]];
      if (!idle && lanes.length) path = lanes[Math.floor(r() * lanes.length)];
      if(post==='span'){
        const side=k%2?1:-1,x=12796.7+(k%5)*1.41;
        path=[[x,side*53],[x,side*190]];
      }
      if(post==='miller')path=[[4499,-87],[4499,-55]];
      const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
      const total = cum[cum.length - 1], reach = Math.min(total, v.site.r * 0.95);
      const a = r() * reach * 0.6, b = a + (reach - a) * (0.4 + 0.6 * r());
      const ang = r() * Math.PI * 2, gr = 6 + 8 * r();
      const child = post==='road' && r() < 0.12, robe = !child&&post!=='smith'&&post!=='miller'&&r() < robeShare ? 1 : 0;
      people.push({ v, path, cum, post,dodge:0,crossed:false, a:post==='span'?0:a, b:post==='span'?total:b, t:post==='span'?r()*total: a + (b - a) * r(), dir: r() < 0.5 ? 1 : -1, speed: child ? 1.5 + 0.4 * r() : 1.0 + 0.45 * r(), pause: 0, idle,
        s: v.site.s + (post==='smith'?9.976:!k?5:Math.cos(ang) * gr), z: v.site.z + (post==='smith'||!k?-4:Math.sin(ang) * gr), f: ang + Math.PI + (r() - 0.5), phase: r() * 6, home: !k?1:r(), seed: r(),
        robe, slotIdx: counts[robe]++, scale: post==='smith'?1:child ? 0.62 + 0.1 * r() : 0.93 + 0.13 * r() });
      const w=people.at(-1)!;
      // A porter waits on the apron, rather than all four possibly walking
      // away from the raised bridge when the visitor releases the chain.
      if(post==='miller'&&k===1){w.t=31;w.a=31;w.b=31;w.dir=1;w.pause=Infinity;}
      if(post==='road'&&idle){
        const x=w.s-v.site.s,d=w.z-v.site.z;
        if(Math.abs(x)>7.4&&Math.abs(d+4)<3.6)w.z=v.site.z+.28;
        if(Math.abs(x+5.8)<1.9&&Math.abs(d-2)<2.36)w.s=v.site.s-3.64;
        if(!clearFootway(v,w.s,w.z,.65)||!passable(w.s,w.z)){
          w.s=v.site.s+Math.cos(ang)*3;w.z=v.site.z+Math.sin(ang)*3;
        }
      }
    }
  }
  // A named resident at each house, plus two independent routes on the
  // bridges. Their heights must come from the paving, not the river under it.
  const mat = material(C);
  const meshes=[0,1,2,3,4,5,6,7,8].map(role=>{
    const robe=role===6?1:role>3?0:role%2,geo=(blockCast?blockResident:figure)(robe,role),N=people.length;
    const pa = new Float32Array(N * 4), pb = new Float32Array(N * 4);
    const A1 = new THREE.InstancedBufferAttribute(pa, 4), A2 = new THREE.InstancedBufferAttribute(pb, 4);
    A1.setUsage(THREE.DynamicDrawUsage); A2.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('pi', A1); geo.setAttribute('pj', A2); geo.instanceCount = 0;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.layers.set(C.layer);
    scene.add(mesh);
    return { pa, pb, A1, A2, geo };
  });

  const at = (w: Walker, d: number): [number, number, number] => {
    let i = 1; while (i < w.cum.length - 1 && w.cum[i] < d) i++;
    const t = (d - w.cum[i - 1]) / Math.max(1e-6, w.cum[i] - w.cum[i - 1]);
    const [ax, az] = w.path[i - 1], [bx, bz] = w.path[i];
    return [ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(bz - az, bx - ax)];
  };
  return {
    visitor:null as null|{s:number;z:number;h:number},
    people,working:false,
    /** night: 0 by day, 1 at night (most people are indoors then) */
    update(dt: number, camS: number, night: number, camZ = 0,open=false,time=0) {
      dt = Math.min(dt, 0.1);this.working=night<.57;
      // only people outdoors and within 450 m are drawn (packed to the front of the buffers);
      // those within 1.5 km keep walking
      const n=meshes.map(()=>0);
      for (const w of people) {
        let ds = Math.abs(w.v.site.s - camS); ds = Math.min(ds, CIRC - ds);
        const out = w.post==='smith'?this.working:w.home>night*.75;
        if (!out || ds > 1500) continue;
        let moving = 0;
        if(w.post==='miller'&&open&&!w.crossed){
          // Finish the approach, then continue to the east store on foot.
          w.path.push([4499,54],[4499,80]);w.cum.push(141,167);w.b=167;w.a=0;w.crossed=true;w.dir=1;w.pause=0;
        }
        const v=this.visitor,close=v?Math.hypot(v.s-w.s,v.z-w.z):Infinity;
        if(w.post==='smith'){
          w.f=Math.PI;
          moving=-1.112-.82*workday(time).raise;
        }else if (!w.idle) {
          if (w.pause > 0) w.pause -= dt;
          else {
            w.t += w.dir * w.speed * dt; moving = 1;
            if (w.t > w.b || w.t < w.a) { w.t = Math.max(w.a, Math.min(w.b, w.t)); w.dir *= -1; w.pause = 2 + 6 * Math.random(); }
            w.phase += dt * w.speed * Math.PI * 2 / (1.3 * w.scale);
          }
          const [s, z, a] = at(w, w.t);
          w.dodge+=((close<2.7?.84:0)-w.dodge)*(1-Math.exp(-dt*6));
          const target = a + (w.dir < 0 ? Math.PI : 0);
          const df = ((target - w.f) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
          w.f += df * Math.min(1, dt * 6);
          const side=.59+Math.min(w.dodge,w.post==='road'?.53:.64);
          w.s=s+Math.sin(w.f)*side;w.z=z-Math.cos(w.f)*side;
        } else if (Math.random() < dt * 0.05) w.f += (Math.random() - 0.5) * 1.5;
        if(w.idle||w.pause>0)w.phase+=dt*2.2;
        if(v&&close<4&&close>.05&&w.idle&&w.post!=='smith'){
          const angle=Math.atan2(v.z-w.z,v.s-w.s)-w.f;
          w.f+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*5));
        }
        let dw = Math.abs(w.s - camS); dw = Math.min(dw, CIRC - dw);
        const distance=Math.hypot(dw,w.z-camZ);if(distance>375)continue;
        const role=distance>46?2+w.robe:w.post==='smith'?4:w.post==='miller'?5:
          w.post==='host'?[6,1,8,7,7,1,8,0][w.v.index]:w.robe?(w.seed<.48?6:1):w.scale<.85?0:w.seed<.33?7:w.seed<.58?8:0;
        const M=meshes[role],pa=M.pa,pb=M.pb,o=n[role]++*4;
        pa[o] = w.s; pa[o + 1] = w.z; pa[o + 2] = w.post==='span'?272.15:w.post==='miller'&&Math.abs(w.z)<53?22.1:groundAt(w.s,w.z); pa[o + 3] = w.f;
        pb[o] = w.phase; pb[o + 1] = moving; pb[o + 2] = w.seed; pb[o + 3] = w.scale;
      }
      meshes.forEach((M,k)=>{
        M.geo.instanceCount=n[k];
        if(n[k])for(const attr of [M.A1,M.A2]){
          attr.clearUpdateRanges();attr.addUpdateRange(0,n[k]*4);attr.needsUpdate=true;
        }
      });
    },
    count: people.length,
    /** debug: where villager i of a village stands, and which way it faces */
    peek(village: number, i: number) { const w = people.filter(q => q.v.index === village && q.idle)[i]; return w ? [w.s, w.z, w.f] : null; },
  };
}
