import { quarters } from '../ring/quarters.ts';
import { blockResident } from './block-residents.ts';
import { footways, clearFootway } from '../ring/footways.ts';
import { workday,market,marketPath,browsingAngle } from '../ring/workday.ts';
// Villagers: stylised but shaped figures (the land is realistic, people may be stylised) who
// walk the lanes of their village, pause, turn back, or stand about on the green. Two cuts of
// clothing (tunic and trousers; a long robe), children among them. Positions are stepped on
// the CPU (a few hundred people); hips, knees, shoulders and elbows move in the vertex shader.
import * as THREE from 'three/webgpu';
import { attribute, positionWorld, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, positionGeometry, normalGeometry, select, smoothstep, dot, hash, abs, max, step } from 'three/tsl';
import { threads } from './surfaces.ts';
import { ambient, lampLight } from './light.ts';
import { CIRC } from '../ring/const.ts';
import { localToStrip,type House,type Village } from '../ring/villages.ts';
import {roomFloor,roomLocal,pushRoom} from '../ring/rooms.ts';
import type {Masonry} from '../ring/masonry.ts';
import { mulberry } from '../ring/noise.ts';

interface Walker {
  wave:number; onStreet:boolean; height:number;
  house?:House; v: Village; path: [number, number][]; cum: number[]; a: number; b: number; t: number; dir: number;
  speed: number; pause: number; idle: boolean; s: number; z: number; f: number; phase: number; home: number; seed: number;
  post: 'host'|'span'|'miller'|'road'|'smith'|'buyer'; dodge:number; pace:number; crossed:boolean; robe: number; slotIdx: number; scale: number;
}

type Ctx = { cloth: THREE.DataTexture; bend: any; frame: any; shadowFn: any; uSun: any; uSunE: any; layer: number };

function material(C: Ctx) {
  const m = new THREE.MeshLambertNodeMaterial();
  const pi = attribute('pi', 'vec4'), pj = attribute('pj', 'vec4');   // pi: s, z, h, heading | pj: phase, moving, seed, scale
  const p = positionGeometry, n = normalGeometry, limb = attribute('limb', 'float'), slot = attribute('slot', 'float');
  const isLeg = limb.greaterThan(0.5).and(limb.lessThan(2.5)), isArm = limb.greaterThan(2.5);
  const greeting=pj.y.greaterThan(1.5);
  const work=pj.y.lessThan(0),mv=select(greeting,float(0),max(float(0),pj.y));
  const wave=select(greeting,sin(pj.y.sub(2).mul(Math.PI)),float(0));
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
  const hello=select(striking,wave,float(0));
  const shA = select(work,select(striking,pj.y.add(.73),float(-.71)),sin(lp.add(Math.PI)).mul(0.37).mul(mv).add(sin(lp.mul(.58)).mul(.035))).sub(hello.mul(1.37));
  const elA=select(work,select(striking,float(-.87),float(-.58)),float(-.26).sub(max(float(0),sin(lp.add(Math.PI))).mul(.29).mul(mv))).sub(hello.mul(sin(pj.y.mul(17)).mul(.23).add(.89)));
  const rot = (y: any, z: any, pivot: any, a: any) => { const c = cos(a), s = sin(a), dy = y.sub(pivot); return [dy.mul(c).sub(z.mul(s)).add(pivot), dy.mul(s).add(z.mul(c))]; };
  // legs: knee first (below 0.47 m), then the hip; arms: elbow, then shoulder
  const hinged=attribute('hinge','float').greaterThan(.5);
  const belowKnee = isLeg.and(hinged);
  let [y1, z1] = rot(p.y, p.z, float(0.47), select(belowKnee, kneeA, float(0)));
  const forearm = isArm.and(hinged);
  [y1, z1] = rot(y1, z1, float(1.11), select(forearm, elA, float(0)));
  [y1, z1] = rot(y1, z1, select(isLeg, float(0.88), float(1.275)), select(isLeg, hipA, select(isArm, shA, float(0))));
  // normals turn with them (one combined rotation is close enough)
  const nA = select(isLeg, hipA.add(select(belowKnee, kneeA, float(0))), select(isArm, shA.add(select(forearm, elA, float(0))), float(0)));
  const ny = n.y.mul(cos(nA)).sub(n.z.mul(sin(nA))), nz2 = n.y.mul(sin(nA)).add(n.z.mul(cos(nA)));
  const bob=sin(pj.x).mul(sin(pj.x)).mul(mv).mul(-.049);
  const weight=cos(pj.x).mul(mv).mul(.021);
  const hem=limb.equal(0).and(p.y.lessThan(.72));
  const fabric=select(hem,sin(pj.x.mul(2)).mul(mv).mul(float(.71).sub(p.y)).mul(.085),float(0));
  const nod=select(p.y.greaterThan(1.48),sin(pj.x.mul(.64)).mul(.008).add(wave.mul(.025)),float(0));
  const face=p.y.greaterThan(1.405);
  const breadth=select(face,hash(pj.z.mul(9)).mul(.16).add(.91),hash(pj.z.mul(47)).mul(.25).add(.91));
  const blink=smoothstep(.989,.999,sin(pj.x.mul(.61).add(pj.z.mul(31))));
  const lid=select(slot.equal(13),blink.mul(float(1.52).sub(y1)),float(0));
  const X=p.x.mul(breadth).add(weight.mul(smoothstep(.18,.92,p.y))).mul(pj.w), Y=y1.add(bob).add(lid).mul(pj.w), Z=z1.add(fabric).add(nod).mul(pj.w);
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

export function createResidents(scene: THREE.Scene, villages: Village[], groundAt: (s: number, z: number) => number, C: Ctx, masonry:Masonry, passable: (s: number, z: number) => boolean) {
  const r = mulberry(4242), people: Walker[] = [];
  const counts = [0, 0];
  for (const v of villages) {
    const n = Math.min(32, Math.round(v.houses.length * .44 + quarters[v.index].length * .22) + 7)+(v.index===4?22:0);
    const lanes = footways(v, passable);
    const shops=masonry.rooms.filter(h=>Math.abs(h.s-v.site.s)<460&&h.room!.fit!.trade!=='bridge');
    const homes=v.houses.filter(h=>h.room?.fit&&h.w>4.3&&h.d>3.9&&!h.round);
    let visitor=0;
    const robeShare = v.site.kind === 'marsh' || v.site.kind === 'lake' || v.site.kind === 'forest' ? 0.6 : 0.35;
    for (let k = 0; k < n; k++) {
      const post=k===n-1?'smith':k===(v.index===4?23:6)?'buyer':v.index===4&&k>0&&k<=22?'span':v.index===1&&k>0&&k<=4?'miller':!k?'host':'road';
      const idle=post==='smith'||(!lanes.length&&post!=='buyer');
      let path: [number, number][] = [[v.site.s, v.site.z], [v.site.s + 1, v.site.z]];
      if(post==='buyer')path=marketPath(v.site.s,v.site.z);
      else if(!idle)path=lanes[(k+v.index)%lanes.length];
      // The common to the landing used to be deserted: most walks stopped at
      // half the town radius. Keep a through route on the centre of the road.
      if(v.index===0&&k<5)path=[[1500,-579],[1500,-482]];
      if(post==='span'){
        const side=k%2?1:-1,x=12796.7+(k%5)*1.41;
        path=[[x,side*53],[x,side*190]];
      }
      if(post==='miller')path=[[4499,-87],[4499,-55]];
      let house:House|undefined;
      if(post==='road'&&k>4&&k%4===1){
        const lots=visitor%2&&shops.length?shops:homes;
        house=lots[Math.floor(visitor++/2)%lots.length];
        if(house){
          const q=house,fit=q.room!.fit!;
          const at=(z:number)=>localToStrip(q.s,q.z,q.heading,fit.doorX,z);
          path=[at(-q.d/2+1.4),at(fit.front+fit.steps.length*.31+.26)];
        }
      }
      const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
      const total = cum[cum.length - 1], reach = Math.min(total, v.site.r * 0.95);
      const a = r() * reach * .22, b = reach * (.79 + .21 * r());
      const ang = r() * Math.PI * 2, gr = 6 + 8 * r();
      const child = (post==='road'||post==='buyer') && r() < 0.12, robe = !child&&post!=='smith'&&post!=='miller'&&r() < robeShare ? 1 : 0;
      people.push({ wave:0,onStreet:false,height:0,v, path, cum, post,dodge:0,pace:0,crossed:false, a:post==='span'?0:a, b:post==='span'?total:b, t:post==='span'?r()*total: a + (b - a) * r(), dir: r() < 0.5 ? 1 : -1, speed: child ? 1.5 + 0.4 * r() : 1.0 + 0.45 * r(), pause: 0, idle,
        s: v.site.s + (post==='smith'?market.worker:!k?5:Math.cos(ang) * gr), z: v.site.z + (post==='smith'||!k?market.z:Math.sin(ang) * gr), f: ang + Math.PI + (r() - 0.5), phase: r() * 6, home: !k?1:r(), seed: r(),
        robe, slotIdx: counts[robe]++, scale: post==='smith'?1:child ? 0.62 + 0.1 * r() : 0.93 + 0.13 * r() });
      const w=people.at(-1)!;
      if(post==='buyer'){w.a=0;w.b=total;w.speed*=.89;w.f=w.dir===1?0:Math.PI;}
      if(house){w.house=house;w.a=0;w.b=total;w.speed*=.83;}
      if(v.index===0&&k<5){w.a=0;w.b=total;w.t=total-3-k*18;w.dir=k%2?1:-1;}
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
    const robe=role===6?1:role>3?0:role%2,geo=blockResident(robe,role),N=people.length;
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
  function footHeight(w:Walker){
    if(w.post==='span')return 272.15;
    if(w.post==='miller'&&Math.abs(w.z)<53)return 22.1;
    const h=groundAt(w.s,w.z);
    if(w.house){
      const [x,z]=roomLocal(w.house,w.s,w.z);
      return Math.max(h,roomFloor(w.house,x,z,w.house.floor),masonry.support(w.s,w.z,w.house.floor));
    }
    return w.v.index===0?Math.max(h,masonry.support(w.s,w.z,h+.22)):h;
  }
  return {
    greet(w:Walker){
      if(!w.onStreet||w.post==='smith'||w.wave>0)return;
      w.wave=1.84;w.pause=Math.max(w.pause,1.96);
    },
    visitor:null as null|{s:number;z:number;h:number},
    people,working:false,
    /** night: 0 by day, 1 at night (most people are indoors then) */
    update(dt: number, camS: number, night: number, camZ = 0,open=false,time=0,localNight?:number[]) {
      dt = Math.max(0,Math.min(dt, 0.1));this.working=night<.57;
      // Advance all routes, but only sample footings and submit geometry
      // near the eye. A shift ends at the next stop, not mid-stride.
      const n=meshes.map(()=>0);
      for (const w of people) {
        const browsing=w.post==='buyer',dark=localNight?.[w.v.index]??night;
        const shift=w.post==='smith'||browsing?dark<.57:!!w.house||w.home>dark*.75;
        if(w.wave>0)w.wave=Math.max(0,w.wave-dt);
        if(shift)w.onStreet=true;
        else if(!w.wave&&(w.idle||w.pause>0))w.onStreet=false;
        let moving = 0;
        if(w.post==='miller'&&open&&!w.crossed){
          // Finish the approach, then continue to the east store on foot.
          w.path.push([4499,54],[4499,80]);w.cum.push(141,167);w.b=167;w.a=0;w.crossed=true;w.dir=1;w.pause=0;
        }
        const v=this.visitor,close=v&&Math.abs(v.s-w.s)<4?Math.hypot(v.s-w.s,v.z-w.z):Infinity;
        if(w.post==='smith'){
          // Keep the mallet centred on the board during each three-hit pass.
          // Between passes the worker acknowledges a nearby visitor.
          const work=workday(time),front=v&&v.s<w.s&&close<4&&Math.abs(v.h-footHeight(w))<1.1;
          const glance=front?Math.max(-.38,Math.min(.38,Math.atan2(w.z-v.z,w.s-v.s))):0;
          w.f=Math.PI+glance*work.rest;
          moving=-1.112-.82*work.raise;
        }else if (!w.idle) {
          // Yield on the same level before meeting at a door. Walkers use
          // the aisle normal, never the rotating shoulder, to step aside.
          const [px,pz,angle]=at(w,w.t),cx=Math.cos(angle),sz=Math.sin(angle);
          const ahead=v&&close<3.4?((v.s-px)*cx+(v.z-pz)*sz)*w.dir:Infinity;
          const across=v&&close<4?(v.s-px)*sz-(v.z-pz)*cx:0;
          const near=v&&ahead>-.85&&ahead<3.1&&Math.abs(footHeight(w)-v.h)<2;
          const gap=w.house?Math.min(w.house.room!.fit!.door-.24,.79):1.14;
          const yieldTo=w.wave?w.dodge:near?(across>0?-gap:gap):w.house?.06:browsing?(w.t<w.b/2?-.92:.74):w.dir*.59;
          w.dodge+=Math.min(dt*2.9,Math.max(-dt*2.9,yieldTo-w.dodge));
          const wait=near&&ahead>0&&ahead<1.12&&Math.abs(across-w.dodge)<.59;
          if(w.pause>0)w.pause-=dt;
          const braking=Math.min(1,Math.max(0,(w.dir>0?w.b-w.t:w.t-w.a)/.46));
          const pace=w.pause>0||wait?0:Math.sqrt(braking);
          w.pace+=(pace-w.pace)*(1-Math.exp(-dt*(pace<w.pace?17:8)));
          if(w.pause<=0){
            const step=w.dir*w.speed*dt*w.pace;
            w.t=Math.max(w.a,Math.min(w.b,w.t+step));
            if((w.dir>0?w.b-w.t:w.t-w.a)<.005){w.dir*=-1;
              w.pause=browsing?3.8+3.1*Math.sin(w.phase)**2:.55+2.35*Math.random();}
          }
          moving=w.pace;
          w.phase+=dt*w.speed*moving*Math.PI*2/(1.3*w.scale);
          const [s,z,a]=at(w,w.t);
          const target=w.wave&&v?Math.atan2(v.z-w.z,v.s-w.s):browsing?browsingAngle(w.dir,w.pause,w.phase):a+(w.dir<0?Math.PI:0);
          const df=Math.atan2(Math.sin(target-w.f),Math.cos(target-w.f));
          w.f+=df*(1-Math.exp(-dt*6));
          w.s=s+Math.sin(a)*w.dodge;w.z=z-Math.cos(a)*w.dodge;
          if(w.house&&Math.abs(w.s-camS)<450){
            const q=w.house,[x,t]=roomLocal(q,w.s,w.z),[u,j]=pushRoom(q,x,t,.23,0,1.74);
            if(x!==u||t!==j)[w.s,w.z]=localToStrip(q.s,q.z,q.heading,u,j);
          }
        } else if (Math.random() < dt * 0.05) w.f += (Math.random() - 0.5) * 1.5;
        if(w.idle||moving<.05)w.phase+=dt*2.2;
        if(v&&close<4&&close>.05&&Math.abs(v.h-w.height)<1.7&&w.idle&&w.post!=='smith'){
          const angle=Math.atan2(v.z-w.z,v.s-w.s)-w.f;
          w.f+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*5));
        }
        if(!w.onStreet||Math.abs(w.s-camS)>375)continue;
        if(w.wave>0&&w.wave<1.48)moving=2+w.wave/1.48;
        let dw = Math.abs(w.s - camS); dw = Math.min(dw, CIRC - dw);
        const distance=Math.hypot(dw,w.z-camZ);if(distance>375)continue;
        const role=distance>46?2+w.robe:w.post==='smith'?4:w.post==='miller'?5:
          w.post==='host'?[6,1,8,7,7,1,8,0][w.v.index]:w.robe?(w.seed<.48?6:1):w.scale<.85?0:w.seed<.33?7:w.seed<.58?8:0;
        const M=meshes[role],pa=M.pa,pb=M.pb,o=n[role]++*4;
        pa[o]=w.s;pa[o+1]=w.z;pa[o+2]=w.height=footHeight(w);pa[o+3]=w.f;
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
