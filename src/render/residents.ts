// One set of per-person colours and articulated poses for both street
// and household work. Travel, reservations and sleep belong to townsfolk.
import type {townsfolk} from '../ring/townsfolk.ts';
import { blockResident } from './block-residents.ts';
import * as THREE from 'three/webgpu';
import { attribute, positionWorld, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, positionGeometry, normalGeometry, select, smoothstep, dot, hash, abs, max, step } from 'three/tsl';
import { stripView, threads } from './surfaces.ts';
import { ambient, lampLight } from './light.ts';
import { offset } from '../ring/country.ts';
import {craftAt} from '../ring/rooms.ts';

type Ctx = { cloth: THREE.DataTexture; bend: any; frame: any; shadowFn: any; uSun: any; uSunE: any; layer: number };

function material(C: Ctx) {
  const m = new THREE.MeshLambertNodeMaterial();
  m.setupPositionView=stripView;
  const pi = attribute('pi', 'vec4'), pj = attribute('pj', 'vec4');   // pi: s, z, h, heading | pj: phase, moving, seed, scale
  const pose=attribute('pose','vec4'); // head turn, rest, carried object, inclination
  const n = normalGeometry, limb = attribute('limb', 'float'), slot = attribute('slot', 'float');
  // Close lids in the face frame, before rotating the head onto the pillow.
  const blink=smoothstep(.989,.999,sin(pj.x.mul(.61).add(pj.z.mul(31))));
  const lid=select(slot.equal(13),max(blink,pose.y).mul(.89),float(0));
  const p=vec3(positionGeometry.x,mix(positionGeometry.y,1.52,lid),positionGeometry.z);
  const isLeg = limb.greaterThan(0.5).and(limb.lessThan(2.5)), isArm = limb.greaterThan(2.5);
  const greeting=pj.y.greaterThan(1.5),carry=pose.z.greaterThan(.5),scale=pj.w;
  // A seated-height bench stroke uses both arms; a smith strikes with one.
  const bench=pj.y.lessThan(-2.5),work=pj.y.lessThan(0),mv=select(greeting,float(0),max(float(0),pj.y));
  const speaking=pj.y.greaterThan(3.5);
  const wave=select(greeting.and(speaking.not()),sin(pj.y.sub(2).mul(Math.PI)),float(0));
  const accent=select(speaking,pj.y.sub(4),float(0));
  // gait: each leg swings from the hip and bends at the knee while it swings forward; arms
  // swing against the legs with a soft elbow
  const lp = pj.x.add(select(limb.equal(2).or(limb.equal(4)), float(Math.PI), float(0)));
  // A nearly linear support stroke at 1.30 m per stride. Flexing a knee
  // also brings the thigh forward; it must not drag the boot backwards.
  const swing=sin(lp),sweep=swing.mul(swing.mul(swing).mul(.12).add(.263));
  const recovery=max(float(0),cos(lp).negate());
  const kneeA=recovery.mul(recovery).mul(.76).mul(mv);
  const hipA=sweep.mul(mv).sub(kneeA.mul(.57));
  const striking=limb.equal(4);
  const hello=select(striking.and(carry.not()),wave.add(accent.mul(.316)),float(0));
  const stroke=pj.y.add(4);
  const reach=select(striking,stroke,stroke.mul(-.53));
  const shA = select(carry,float(-.42),select(bench,reach.mul(.31).sub(.546),select(work,select(striking,pj.y.add(.73),float(-.71)),sin(lp.add(Math.PI)).mul(0.37).mul(mv).add(sin(lp.mul(.58)).mul(.035))))).sub(hello.mul(1.37));
  const elA=select(carry,float(-.84),select(bench,reach.mul(-.17).sub(.57),select(work,select(striking,float(-.87),float(-.58)),float(-.26).sub(max(float(0),sin(lp.add(Math.PI))).mul(.29).mul(mv))))).sub(hello.mul(sin(pj.y.mul(17)).mul(.23).add(.89)));
  const rot = (y: any, z: any, pivot: any, a: any) => { const c = cos(a), s = sin(a), dy = y.sub(pivot); return [dy.mul(c).sub(z.mul(s)).add(pivot), dy.mul(s).add(z.mul(c))]; };
  // legs: knee first (below 0.47 m), then the hip; arms: elbow, then shoulder
  const hinged=attribute('hinge','float').greaterThan(.5);
  const belowKnee = isLeg.and(hinged);
  let [y1, z1] = rot(p.y, p.z, float(0.47), select(belowKnee, kneeA, float(0)));
  const forearm = isArm.and(hinged);
  [y1, z1] = rot(y1, z1, float(1.11), select(forearm, elA, float(0)));
  [y1, z1] = rot(y1, z1, select(isLeg, float(0.88), float(1.275)), select(isLeg, hipA, select(isArm, shA, float(0))));
  // normals turn with them (one combined rotation is close enough)
  const turn=select(limb.equal(0).and(p.y.greaterThan(1.403)),pose.x,float(0));
  const lean=select(isLeg,float(0),pose.w).sub(pose.y.mul(Math.PI/2));
  [y1,z1]=rot(y1,z1,float(.88),lean);
  const nA = select(isLeg, hipA.add(select(belowKnee, kneeA, float(0))), select(isArm, shA.add(select(forearm, elA, float(0))), float(0))).add(lean);
  const ny = n.y.mul(cos(nA)).sub(n.z.mul(sin(nA))), nz2 = n.y.mul(sin(nA)).add(n.z.mul(cos(nA)));
  const bob=sin(pj.x).mul(sin(pj.x)).mul(mv).mul(-.049);
  const weight=cos(pj.x).mul(mv).mul(.021);
  const hem=limb.equal(0).and(p.y.lessThan(.72));
  const fabric=select(hem,sin(pj.x.mul(2)).mul(mv).mul(float(.71).sub(p.y)).mul(.085),float(0));
  const nod=select(p.y.greaterThan(1.48),sin(pj.x.mul(.64)).mul(.008).add(wave.mul(.025)),float(0));
  const face=p.y.greaterThan(1.405);
  const breadth=select(face,hash(pj.z.mul(9)).mul(.16).add(.91),hash(pj.z.mul(47)).mul(.25).add(.91));
  const hidden=slot.equal(14).and(pose.z.notEqual(1)).or(slot.equal(15).and(pose.z.notEqual(2)))
    .or(slot.equal(16).and(work.not().or(bench)));
  const size=select(hidden,float(0),scale);
  const x=p.x.mul(breadth).add(weight.mul(smoothstep(.18,.92,p.y)));
  const z=z1.add(fabric).add(nod.mul(pose.y.oneMinus()));
  const X=x.mul(cos(turn)).sub(z.mul(sin(turn))).mul(size);
  const Z=z.mul(cos(turn)).add(x.mul(sin(turn))).mul(size);
  const Y=y1.add(bob).sub(pose.y.mul(.723)).mul(size);
  const sf = sin(pi.w), cf = cos(pi.w);
  const sS = pi.x.add(X.mul(sf)).add(Z.mul(cf)), zS = pi.y.sub(X.mul(cf)).add(Z.mul(sf)), hS = pi.z.add(Y);
  m.positionNode = C.bend(sS, hS, zS);
  (m as any).receivedShadowPositionNode = varying(C.bend(sS, hS, zS), 'vWorldPp');
  const nx=n.x.mul(cos(turn)).sub(nz2.mul(sin(turn))),nz=nz2.mul(cos(turn)).add(n.x.mul(sin(turn)));
  const nS = vec3(nx.mul(sf).add(nz.mul(cf)), ny, nx.mul(cf).negate().add(nz.mul(sf)));
  const fr = C.frame(pi.x);
  const nW = normalize(fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, 1).mul(nS.z)));
  m.normalNode = transformNormalToView(nW);
  // A palette index and a person's dye seed belong to the whole
  // panel. Perspective interpolation must not decide an equality test.
  const dyeSeed=varying(pj.z,'vResidentSeed').setInterpolation('flat');
  const pigmentSlot=varying(slot,'vResidentSlot').setInterpolation('flat');
  // plant-dyed cloth, skin and hair varied per person
  const h1 = hash(dyeSeed.mul(97.0)), h2 = hash(dyeSeed.mul(57.0).add(3.0)), h3 = hash(dyeSeed.mul(31.0).add(7.0)), h4 = hash(dyeSeed.mul(13.0).add(11.0)), h5 = hash(dyeSeed.mul(71.0).add(5.0));
  const dyes = [vec3(0.40, 0.10, 0.07), vec3(0.09, 0.13, 0.28), vec3(0.44, 0.32, 0.10), vec3(0.50, 0.46, 0.38), vec3(0.16, 0.23, 0.10), vec3(0.30, 0.19, 0.13), vec3(0.36, 0.30, 0.24), vec3(0.22, 0.10, 0.16)];
  let garment: any = dyes[0];
  for (let i = 1; i < dyes.length; i++) garment = select(h1.greaterThan(i / dyes.length), dyes[i], garment);
  const trousers = mix(vec3(0.15, 0.11, 0.08), vec3(0.27, 0.26, 0.24), h2);
  const skin = mix(vec3(0.62, 0.41, 0.30), vec3(0.25, 0.14, 0.09), h3);
  const hair = mix(mix(vec3(0.045, 0.03, 0.022), vec3(0.34, 0.21, 0.10), h4), vec3(0.52, 0.5, 0.47), step(0.86, h4));
  const trim = mix(vec3(0.12, 0.08, 0.05), garment.mul(0.55), step(0.5, h5));
  let col: any = garment;
  col = select(pigmentSlot.equal(1), trousers, col); col = select(pigmentSlot.equal(2), skin, col); col = select(pigmentSlot.equal(3), hair, col);
  col = select(pigmentSlot.equal(4), vec3(0.075, 0.055, 0.04), col); col = select(pigmentSlot.equal(5), trim, col); col = select(pigmentSlot.equal(6), vec3(0.03, 0.025, 0.02), col);
  col = select(pigmentSlot.equal(7), vec3(.75,.49,.14),col);col = select(pigmentSlot.equal(8), vec3(.22,.047,.035),col);
  col=select(pigmentSlot.equal(9),vec3(.74,.63,.47),col);
  col=select(pigmentSlot.equal(11),mix(garment,vec3(.058,.174,.159),.69),col);
  // cloth a little darker toward the body's middle and low down, like folds and shade
  const fold = float(0.82).add(abs(p.x).mul(0.9).min(0.18)).mul(select(pigmentSlot.lessThan(0.5), float(0.9).add(p.y.mul(0.08)), float(1)));
  col=select(pigmentSlot.equal(2),col.mul(vec3(1.14,.964,.89)),col);
  const socket=float(1).sub(smoothstep(.002,.027,abs(p.y.sub(1.606)))).mul(smoothstep(.049,.09,p.z)).mul(smoothstep(.004,.03,abs(p.x)));
  col=select(pigmentSlot.equal(2),col.mul(vec3(.85,.68,.65).sub(1).mul(socket).add(1)),col);
  col=select(pigmentSlot.equal(10),vec3(.49,.17,.114),col);
  const wool=select(pigmentSlot.lessThan(2).or(pigmentSlot.equal(5)).or(pigmentSlot.equal(11)),1,0),leather=select(pigmentSlot.equal(4),1,0);
  col=col.mul(fold).mul(threads(C.cloth,wool,leather,select(pigmentSlot.equal(11),1,0)));
  col=select(pigmentSlot.greaterThan(11.5),attribute('pigment','vec3'),col);
  m.colorNode=col;
  const day: any = varying(C.shadowFn({ P: C.bend(pi.x, pi.z.add(1.5), pi.y), L: C.uSun }), 'vDayPp');
  const up = dot(nW, fr.up).mul(0.5).add(0.5);
  m.emissiveNode = col.mul(ambient(day, up, C.uSunE).add(lampLight(positionWorld, day, float(0.5))).add(.042));
  return m;
}

export function createResidents(scene: THREE.Scene, walkers:ReturnType<typeof townsfolk>, C: Ctx) {
  const {people}=walkers;
  const mat = material(C);
  const meshes=[0,1,2,3,4,5,6,7,8,9].map(role=>{
    const robe=role===6?1:role>3?0:role%2,geo=blockResident(robe,role,role===2||role===3),N=role===9?64:people.length;
    // One interleaved instance stream. Separate pose, location and gait
    // buffers together with the cast would exceed the eight-slot limit.
    const data=new Float32Array(N*12),actors=new THREE.InstancedInterleavedBuffer(data,12);
    actors.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('pi',new THREE.InterleavedBufferAttribute(actors,4,0));
    geo.setAttribute('pj',new THREE.InterleavedBufferAttribute(actors,4,4));
    geo.setAttribute('pose',new THREE.InterleavedBufferAttribute(actors,4,8));
    geo.instanceCount=0;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.layers.set(C.layer);
    scene.add(mesh);
    return { data, actors, geo };
  });

  return Object.assign(walkers,{
    present(camS:number,camZ:number){
      const n=meshes.map(()=>0);
      for(const w of people){
        let moving=w.moving;
        const dw=Math.abs(offset(w.s-camS));
        if(dw>375)continue;
        if(w.wave>0&&w.wave<1.48)moving=2+w.wave/1.48;
        const speech=w.saying?Math.min(1,w.inflection*5,w.saying*6)*(.71-.29*Math.cos(w.inflection*16)):0;
        if(w.saying&&moving>=0&&moving<.19)moving=4+speech;
        const distance=Math.hypot(dw,w.z-camZ);if(distance>375)continue;
        const artisan=w.house&&w.house.room!.fit!.trade==='cottage'?craftAt(w.house):null;
        const profile=w.post==='scribe'?6:w.post==='steward'?8:w.post==='smith'?4:w.post==='miller'?5:
          artisan==='turn'?8:artisan==='weave'?6:artisan==='measure'?7:
          w.post==='host'?[6,1,8,7,7,1,8,0][w.v.index]:w.robe?(w.seed<.48?6:1):w.scale<.85?0:w.seed<.33?7:w.seed<.58?8:0;
        const role=distance>53?(profile===6||profile===1?3:2):profile;
        const {data}=meshes[role],o=n[role]++*12;
        data[o]=w.s;data[o+1]=w.z;w.height=walkers.footHeight(w);
        const q=w.house;
        data[o+2]=w.height+w.sleep*(q.floor+w.homeLife.surface-w.height);
        // Turn toward the aisle only as the body clears the pillow.
        data[o+3]=w.f;
        if(w.sleep){
          const angle=q.heading-w.f;
          data[o+3]+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,w.sleep*2);
        }
        data[o+4]=w.phase;data[o+5]=moving;data[o+6]=w.seed;
        data[o+7]=w.scale-w.sleep*Math.max(0,w.scale-(w.homeLife.span-.1)/1.82);
        data[o+8]=w.look*(1-w.sleep);data[o+9]=w.sleep;data[o+10]=w.cargo;
        // Fold at the hips before lowering the legs, using the existing
        // torso inclination channel rather than a second animation clock.
        data[o+11]=w.sleep?2.9*w.sleep*(1-w.sleep):w.wave&&w.cargo?.16*Math.sin(w.wave*3.41)**2:
          moving<-2.5?.084+Math.sin(w.phase*1.73)*.04:
          w.saying?.066*speech:
          w.task==='visit'||w.task==='answer'?.036*(1+Math.sin(w.phase)):0;
      }
      const bags=meshes[9].data;
      for(const rack of walkers.counters){
        if(!rack.station.stock||Math.hypot(offset(rack.s-camS),rack.z-camZ)>64)continue;
        const h=rack.height;
        for(let i=0;i<rack.station.stock;i++){
          const o=n[9]++*12;
          bags[o]=rack.s-.365;bags[o+1]=rack.z;bags[o+2]=h+.115+i*.255;
          bags[o+7]=1;bags[o+10]=1;
        }
      }
      meshes.forEach((M,k)=>{
        M.geo.instanceCount=n[k];
        if(n[k]){const attr=M.actors;
          attr.clearUpdateRanges();attr.addUpdateRange(0,n[k]*12);attr.needsUpdate=true;
        }
      });
    },
  });
}
