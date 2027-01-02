import { RootSites } from '../ring/root-sites.ts';
import {rockIndex,type Stone} from '../game/scenery.ts';
import { stripView } from './surfaces.ts';
import { wrap, offset, valley } from '../ring/country.ts';
import type { ShoreField } from '../ring/shore.ts';
import { vault } from '../ring/formations.ts';
import type { Masonry } from '../ring/masonry.ts';
import { cinder } from '../ring/habitats.ts';
import { windDeposit } from '../ring/dunes.ts';
import { granite } from '../ring/rain-shadow.ts';
// Rocks and boulders: a few procedurally cut stones, instanced around the camera on steep and
// broken ground, scree below cliffs, river banks, and now and then in a meadow.
import * as THREE from 'three/webgpu';
import { rockCuts,rockBands } from './fracture.ts';
import { uniform, attribute, cameraPosition, vec2, vec3, vec4, length, float, sin, cos, varying, normalize, transformNormalToView, mix, select, smoothstep, positionGeometry, normalGeometry, texture, int, pow, abs, dot } from 'three/tsl';
import { visibleInstances } from './visible.ts';
import { ambient } from './light.ts';
import { CIRC, HW, DX, NX, NZ, R } from '../ring/const.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { growingRegion, regionAt } from '../ring/regions.ts';
import { hash, mulberry, fbm, ss } from '../ring/noise.ts';
import {triangleSampler} from '../ring/field.ts';
import {nearSpacing} from './terrain-cuts.ts';
import {stripUV} from './ground-relief.ts';
import { L as GL } from './ground.ts';

const MAXR = 3200, CELL = 5, RAD = 260;

export interface RockCtx { shore:THREE.DataTexture; hTex:THREE.DataTexture; bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any }; shadowFn: any; uSun: any; uSunE: any; uCamS: any; layer: number }

export function createRocks(scene: THREE.Scene, world: WorldData, shore:ShoreField, ground: { color: THREE.DataArrayTexture; normal: THREE.DataArrayTexture; means: number[][] }, forest: (s: number, z: number) => number, detailAt: (s: number, z: number) => number, allow: (s: number, z: number, rnd: number) => boolean, C: RockCtx, body:Masonry, islandStones:Stone[], roots:RootSites,dryAt:(s:number,z:number)=>number) {
  // The population is a horizontal disc (also used by collisions), but
  // visibility is three-dimensional. The light and the eye need the
  // same continuous fade, including during a vertical flight.
  const eyeHeight=uniform(0);
  const rubble=body.fragments;
  const m = new THREE.MeshStandardNodeMaterial();
  {
    const ri = attribute('ri', 'vec4'), rj = attribute('rj', 'vec4');   // ri: s, z, h, size | rj: heading, squash, red, moss
    const cut=attribute('cutRange','float'),before=attribute('parentP','vec4'),normal=attribute('parentN','vec4');
    const centre=C.bend(ri.x,ri.z,ri.y);
    const distance=length(centre.sub(cameraPosition));
    const detailAtEye=smoothstep(.64,1,distance.div(ri.w.mul(cut.max(1)))).oneMinus();
    const p=mix(before.xyz,positionGeometry,detailAtEye);
    const n=normalize(mix(normal.xyz,normalGeometry,detailAtEye)), ca = cos(rj.x), sa = sin(rj.x);
    const joint=varying(vec3(mix(before.w,normal.w,detailAtEye),ri.w.mul(.31).clamp(.026,.41),distance),'vJoint');
    const stain=joint.x;
    // The fourth channel is normally a lichen fraction in [-1,1].
    // The limestone cuts use it for a fixed fracture angle instead.
    const tilted=rj.w.greaterThan(1),tilt=select(tilted,rj.w.sub(2),0);
    const ct=cos(tilt),st=sin(tilt),tall=p.y.mul(rj.y);
    const lx=p.x.mul(ct).sub(tall.mul(st)),lz=p.z,ly=p.x.mul(st).add(tall.mul(ct));
    const ds = ri.x.sub(C.uCamS.x).abs(), d = length(vec3(ds.min(float(CIRC).sub(ds)),ri.y.sub(C.uCamS.y),ri.z.sub(eyeHeight)));
    const reach=ri.w.mul(78).add(71).min(220);
    const scale = ri.w.mul(float(1).sub(smoothstep(reach.sub(42),reach,d))); // reserve the 40 m population refresh band
    const dS = ca.mul(lx).sub(sa.mul(lz)).mul(scale), dZ = sa.mul(lx).add(ca.mul(lz)).mul(scale), dH = ly.mul(scale);
    m.setupPositionView=stripView;
    m.positionNode = C.bend(ri.x.add(dS), ri.z.add(dH), ri.y.add(dZ));
    (m as any).receivedShadowPositionNode = varying(C.bend(ri.x.add(dS), ri.z.add(dH), ri.y.add(dZ)), 'vWorldRk');
    const fr = C.frame(ri.x);
    const ny=n.y.div(rj.y);
    const nL=normalize(vec3(n.x.mul(ct).sub(ny.mul(st)),n.x.mul(st).add(ny.mul(ct)),n.z));
    const nS = normalize(varying(vec3(ca.mul(nL.x).sub(sa.mul(nL.z)), nL.y, sa.mul(nL.x).add(ca.mul(nL.z))),'vRockLocal'));
    // Project colour and relief along all three axes. Seam weights use
    // the unbumped normal, so a glint cannot change which face is sampled.
    // Carry bedding continuously across broken outcrops. The actual
    // height field, not distance to the rock centre, controls burial.
    const site=vec3(ri.x.add(dS),ri.z.add(dH),ri.y.add(dZ));
    // Keep millimetre differences at the far end of the 24 km strip.
    // An integer number of repeats cancels before interpolation.
    const local=varying(vec3(dS,dH,dZ),'vRkOffset');
    const centreUV=vec3(ri.x,ri.z,ri.y);
    const q=local.add(varying(centreUV.mod(1.31),'vRkOrigin'));
    const bed=texture(C.hTex,stripUV(site.x,site.z)).level(float(0)).r;
    const above=varying(site.y.sub(bed),'vRockRise');
    const w=pow(abs(nS),vec3(4)),wn=w.div(w.x.add(w.y).add(w.z).max(.001));
    const tex=(t:THREE.DataArrayTexture,uv:any,k=1.31)=>texture(t,uv.div(k)).depth(int(GL.rock)).rgb;
    const smp=(uv:any)=>tex(ground.color,uv).div(vec3(...ground.means[GL.rock] as [number, number, number]));
    const photo=smp(q.zy).mul(wn.x).add(smp(q.xz).mul(wn.y)).add(smp(q.xy).mul(wn.z));
    const bump=(uv:any)=>tex(ground.normal,uv).xy.mul(2).sub(1);
    const a=bump(q.zy),b=bump(q.xz),c=bump(q.xy);
    const gradient=vec3(0,a.y,a.x).mul(wn.x).add(vec3(b.x,0,b.y).mul(wn.y)).add(vec3(c.x,c.y,0).mul(wn.z));
    const cleavage=(v:any)=>vec2(v.x.add(v.y.mul(.46)),v.z.sub(v.y.mul(.66)));
    const fine=tex(ground.normal,cleavage(local).add(varying(cleavage(centreUV).mod(.39))),.39).xy.mul(2).sub(1);
    const hand=smoothstep(0,12,joint.z).oneMinus();
    const grit=vec3(fine.x,fine.x.mul(.46).sub(fine.y.mul(.66)),fine.y).mul(.51).mul(hand);
    const raised=gradient.add(grit);
    const lithic=normalize(nS.add(raised.sub(nS.mul(dot(nS,raised))).mul(.83)));
    const sky=varying(vec3(fr.up));
    const nW=normalize(varying(vec3(fr.t)).mul(lithic.x).add(sky.mul(lithic.y)).add(vec3(0,0,lithic.z)));
    m.normalNode=transformNormalToView(nW);
    const grey=vec3(.166,.148,.126),red=vec3(.316,.127,.059);
    const detail=mix(vec3(dot(photo,vec3(.3,.55,.15))),photo,.48);
    const chalk=rj.z.lessThan(0),lichen=detail.r.sub(.82).mul(.29);
    let col:any=mix(grey,red,rj.z.max(0)).mul(detail);
    col=mix(col,select(tilted,vec3(.311,.268,.2),vec3(.474,.43,.351)).mul(detail),select(chalk,rj.z.negate(),float(0)));
    col=col.mul(rj.w.min(0).mul(.69).add(1));
    const mossW=smoothstep(.34,.81,nS.y.add(lichen)).mul(select(tilted,0,rj.w.max(0)));
    const ledge=smoothstep(-.12,.67,nS.y.add(lichen));
    // Thin chips can only collect a thin collar. Vary the line
    // with fissures and retain clean stone on steep, shedding faces.
    const apron=joint.y;
    const cover=smoothstep(apron,0,above.sub(lichen.mul(apron))).mul(ledge);
    const wet=select(tilted,0,rj.w.clamp(0,1));
    const loam=mix(vec3(.17,.116,.064),vec3(.317,.18,.073),rj.z.clamp(0,1));
    const rooted=mix(loam,vec3(.094,.147,.046),wet);
    col=mix(col,vec3(.076,.104,.037).mul(detail),mossW);
    col=mix(col,rooted.mul(detail),cover.mul(.74)).mul(stain);
    // The wetted foot and high-water stain cross fragment boundaries.
    // Keep the split surfaces of one fallen bed close in colour.
    const field=texture(C.shore,stripUV(site.x,site.z)).level(float(0));
    const zone=smoothstep(7460,7680,ri.x).mul(smoothstep(8460,8200,ri.x));
    const bank=varying(vec4(field.r,field.g,site.y,zone),'vStoneBank');
    const riparian=bank.w.mul(smoothstep(70,24,bank.x));
    const tide=bank.z.sub(bank.y).add(lichen.mul(.64));
    const splash=smoothstep(.48,.03,tide).mul(riparian);
    const slate=vec3(.121,.128,.134).mul(detail).mul(stain);
    const crust=mix(vec3(.08,.097,.04),vec3(.155,.167,.068),detail.r.mul(.59).clamp(0,1));
    const tuft=smoothstep(.27,.78,nS.y.add(lichen.mul(2))).mul(wet).mul(smoothstep(.18,1.6,tide));
    const foot=smoothstep(.44,-.09,above).mul(.54).oneMinus();
    const outcrop=mix(slate,crust.mul(detail).mul(stain),tuft).mul(foot);
    col=mix(col,outcrop,riparian).mul(splash.mul(-.58).add(1));
    m.colorNode=col;
    m.roughnessNode=float(.84).sub(splash.mul(.47)).add(stain.sub(1).mul(.26)).add(lichen.mul(.2)).clamp(.28,.97);
    m.metalnessNode=float(0);
    const day=varying(C.shadowFn({P:C.bend(ri.x,ri.z.add(2),ri.y),L:C.uSun}),'vDayRk');
    m.emissiveNode=col.mul(ambient(day,lithic.y.mul(.5).add(.5),C.uSunE,dot(sky,C.uSun),dot(nW,C.uSun)));
  }
  // Population extends 40 m past the last possible rock. Suppress
  // only the zero-scale tail, never the band in which stones shrink.
  function active(s:number,z:number,size:number,h:number){
    const ds=offset(s-C.uCamS.value.x),dz=z-C.uCamS.value.y;
    const reach=Math.min(size*78+71,220)+.02;
    return ds*ds+dz*dz+(h-eyeHeight.value)**2<reach*reach;
  }
  const kinds=[3,17,29,35,157,777].map(seed=>{
    const [geo,...cuts]=rockCuts(seed);
    const inst = new Float32Array(MAXR * 4), inst2 = new Float32Array(MAXR * 4);
    const a1 = new THREE.InstancedBufferAttribute(inst, 4), a2 = new THREE.InstancedBufferAttribute(inst2, 4);
    geo.setAttribute('ri', a1); geo.setAttribute('rj', a2); geo.instanceCount = 0;
    const eye=visibleInstances(scene,geo,m,C.layer,'ri','rj',{cuts,bands:rockBands,active},'column');
    const near=cuts[cuts.length-1];
    const stone=rockIndex(near.attributes.position.array,near.index!.array);
    return { geo, inst, inst2, eye, stone, n: 0 };
  });

  const blocks:Stone[]=[];
  // Prioritise established trunks, then exposed stone, then new scrub.
  // The whole draw population matters here, not just walkable blocks.
  const occupied=new RootSites();
  let lastS = NaN, lastZ = NaN;
  const H = world.height;
  // A loose stone can bridge a depression, but must touch the ground
  // drawn under it. Seat small chips on the same triangles as boots.
  const seat=triangleSampler(nearSpacing,(s,z)=>sampleField(H,s,z)+detailAt(s,z));
  const slopeAt = (s: number, z: number) => Math.hypot((sampleField(H, s + DX, z) - sampleField(H, s - DX, z)) / (2 * DX), (sampleField(H, s, z + DX) - sampleField(H, s, z - DX)) / (2 * DX));
  // A 50 m refresh overlaps most of the last 520 m window. Only
  // geology is static. Never cache seats, capacities or root conflicts.
  function geology(s:number,z:number,h2:number){
    const h = sampleField(H, s, z), wl = sampleField(world.water, s, z);
    const depth = wl - h;
    if (depth > 12) return null; // silt dominates beyond the littoral shelf
    if(Math.abs(z)>HW-2)return null;
    const sl = slopeAt(s, z), dry=dryAt(s,z),ash=cinder(s,z);
    if (sl > 1.27) return null; // loose scree cannot sit on a sheer wall
    const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
    // where stones lie: broken steep ground, the foot of cliffs (scree), stream banks, and
    // a thin scatter in clusters elsewhere
    const cluster = Math.max(0, fbm(s, z, 60, 2, 711) + 0.2);
    const steep = Math.min(1, Math.max(0, (sl - 0.35) / 0.5));
    const scree = depth > -.2 ? 0 : Math.min(1, Math.max(0, (slopeAt(s, z + 12) + slopeAt(s, z - 12) + slopeAt(s + 12, z) + slopeAt(s - 12, z) - 2.4) / 1.5)) * (sl < 0.9 ? 1 : 0.3);
    const bank = flow > 7 && h - wl < 3 ? 0.35 : 0;
    const {wind,bare,mobile}=windDeposit(s,z,dry);
    const tor=s>10350&&s<11750&&z>335?granite(s,z):0;
    const wash=Math.min(.57,tor*.22)+ash*.21+dry*(.079+.24*Math.max(0,fbm(s,z,1056,2,842)+.21)+.39*bare);
    // Geologic terrace follows the bedrock. Sample the warped
    // surface climate only for stones that actually reach the scene.
    const terrace=steep>0?regionAt(s).terrace:0;
    const p = depth > -.2 ? Math.min(.32, .035 + .16*cluster + .12*steep) : Math.min(0.9, 0.75 * steep + 0.8 * scree + bank + 0.07 * cluster + 0.25 * terrace * steep + wash);
    const shelf=s>6000&&s<8900&&Math.abs(sampleField(shore.dist,s,z))<13;
    const scattering=shelf?Math.min(.62,.16+cluster*.74):0;
    const parent=(h2 & 0xFFFF) / 65536 <= Math.max(p,scattering)*(1-.994*mobile);
    return {h,sl,dry,ash,depth,flow,wind,bare,tor,scree,steep,parent};
  }
  // 120 divides the ring's 4800 columns and exceeds the 105-cell window.
  // Absolute tags reject collisions after a teleport or crossing the seam.
  const stride=120,keys=new Int32Array(stride*stride).fill(-1);
  const geologyAt=new Array<ReturnType<typeof geology>>(keys.length);
  return {
    blocks,occupied,
    update(camS: number, camZ: number) {
      // The same eye must see the same seats and shrub exclusions from
      // either approach. A 50 m cell fits inside the 40 m radial spare.
      camS=Math.round(camS/50)*50%CIRC;
      camZ=Math.round(camZ/50)*50;
      if(camS===lastS&&camZ===lastZ)return;
      lastS = camS; lastZ = camZ;blocks.length=0;occupied.reset();seat.clear();
      for(const b of islandStones)if(Math.abs(camZ-b.z)<112&&Math.abs(offset(camS-b.s))<112)blocks.push(b);
      for (const k of kinds) k.n = 0;
      if(Math.abs(camS-vault.s)<495&&Math.abs(camZ-vault.z)<368)for(const q of rubble){
        const dist=Math.hypot(camS-q.s,camZ-q.z);
        if(dist>Math.min(220,q.scale*78+71)+40)continue;
        const k=kinds[q.kind],o=k.n++*4;
        k.inst.set([q.s,q.z,q.h,q.scale],o);
        k.inst2.set([q.yaw,q.k,q.chalk,q.rake+2],o);
      }
      const NC = CIRC / CELL;
      const c0 = Math.floor((camS - RAD) / CELL), c1 = Math.floor((camS + RAD) / CELL);
      const r0 = Math.max(0, Math.floor((camZ - RAD + HW) / CELL)), r1 = Math.min(Math.floor(2 * HW / CELL) - 1, Math.floor((camZ + RAD + HW) / CELL));
      for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
        const wcx = ((cx % NC) + NC) % NC;
        const h1 = hash(wcx, cy, 701), h2 = hash(wcx, cy, 702), h3 = hash(wcx, cy, 703);
        const s = (wcx + (h1 & 0xFFFF) / 65536) * CELL, z = -HW + (cy + (h1 >>> 16) / 65536) * CELL;
        let dS = Math.abs(s - camS); dS = Math.min(dS, CIRC - dS);
        const d = Math.hypot(dS, z - camZ); if (d > RAD) continue;
        const slot=(cy%stride)*stride+wcx%stride,key=cy*NC+wcx;
        if(keys[slot]!==key){
          geologyAt[slot]=geology(s,z,h2);
          keys[slot]=key;
        }
        const site=geologyAt[slot];
        if(!site)continue;
        const {h,sl,dry,ash,depth,flow,wind,bare,tor,scree,steep,parent}=site;
        // Split ribs of rock on the high bank, leaving open point bars
        // across the bend. Each broken tongue ends in smaller submerged
        // blocks. Keep the channel and the shallow walking line open.
        if(s>7460&&s<8460&&z> -105&&z<345&&d<257){
          const bank=sampleField(shore.dist,s,z);
          if(bank> -6&&bank<57){
            const weight=ss(7460,7670,s)*ss(8460,8220,s);
            const outside=z>valley(s).centre;
            const field=fbm(s-.51*z,z*.75,523,3,743)+.31*fbm(s,z,1471,2,744);
            const force=ss(-.22,.26,field+.19*sl);
            const chance=(outside?.26+.72*force:.04+.51*force)*weight*ss(57,24,bank);
            const rnd=mulberry(h2^7783);
            if(rnd()<chance){
              const size=outside?1.4+force*(1.44+4.33*rnd()):.55+force*(.56+1.72*rnd());
              const direction=-.53+(rnd()-.5)*.53;
              for(let i=0;i<10;i++){
                const a=direction+(rnd()-.5)*2.16;
                const reach=i===0?0:size*(.58+1.3*rnd());
                const x=s+Math.cos(a)*reach,y=z+Math.sin(a)*reach;
                const r=i===0?size:size*(.08+.55*rnd()**2);
                const yaw=direction+rnd()*.46,k=.5+.49*rnd();
                if(Math.hypot(offset(x-camS),y-camZ)>Math.min(220,71+r*78)+40)continue;
                const foot=sampleField(H,x,y)+detailAt(x,y);
                if(sampleField(shore.dist,x,y)<-6||!roots.clear(x,y,foot-r,foot+r,r*.95)||!allow(x,y,.73))continue;
                const K=kinds[(h1+i)%kinds.length];if(K.n>=MAXR)continue;
                const j=4*K.n++,angle=slopeAt(x,y);
                K.inst.set([x,y,foot-r*(.13+.26*Math.min(angle,1)),r],j);
                K.inst2.set([yaw,k,.013,.28+force*.58],j);
              }
            }
          }
        }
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
            const y=sampleField(H,x,t)+detailAt(x,t),rise=y-sampleField(shore.level,x,t),q=kinds[(h2+j)%kinds.length];
            if(rise<-.54||rise>.84||q.n>=MAXR||!allow(x,t,.71)||!roots.clear(x,t,y-scale,y+scale,1.45*scale))continue;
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
            const a=(.24+.89*rnd()**2)*(salt?.6:1),thick=.12+.09*rnd(),q=kinds[(j+h2)%kinds.length];
            // Consume the whole chip record before distance rejection.
            const yaw=angle+.39*(rnd()-.5),chalkTint=-.45-.54*rnd();
            if(q.n>=MAXR||d>a*78+108||!allow(x,t,.51))continue;
            const y=sampleField(H,x,t)+detailAt(x,t);
            if(y<sampleField(world.water,x,t)-.11||!roots.clear(x,t,y-a,y+a,1.45*a))continue;
            const base=q.n++*4;
            q.inst.set([x,t,y-a*(.023+.27*sl),a],base);
            q.inst2.set([yaw,thick,chalkTint,0],base);
          }
        }
        if(!parent)continue;
        if (!allow(s, z, (h3 >>> 12) / 1048576)) continue;
        const r4 = ((h2 >>> 16) & 0xFFFF) / 65536, r5 = (h3 & 0xFFFF) / 65536;
        const strand=Math.abs(sampleField(shore.dist,s,z))<43;
        const big = !strand && (tor>.48?r4>.59&&sl<.63:r4>.93&&sl>.48&&(!wind||bare>.56)); // keep the walkable floor free of person-sized decorative boulders
        const size = strand?.145+.69*r5*r5:depth > -.2 ? .18 + 1.12*r5*r5 : (big ? 2.5 + 3 * r5 : 0.35 + 1.4 * r5 * r5) * (scree > 0.3 ? 0.8 : 1) * (1 + steep * 0.8);
        if (d > Math.min(220,size*78+71)+40 && !(dry>.4&&d<162)) continue;
        if(!roots.clear(s,z,h-size,h+size,1.16*size))continue;
        const K = kinds[h3 % kinds.length]; if (K.n >= MAXR) continue;
        const o = K.n * 4;
        K.inst[o] = s; K.inst[o + 1] = z; K.inst[o + 2] = h + detailAt(s, z) - size * (0.22 + 0.5 * Math.min(1.2, sl));   // on a slope the downhill side would hang in the air
        K.inst[o + 3] = size;
        const {climate:R,cedar,marsh}=growingRegion(s,z);
        const wet = Math.min(1, Math.max(0, (flow - 4) / 6)) * 0.5 + forest(s, z) * 0.6 + .3*(cedar+marsh);
        K.inst2[o] = r4 * 40; K.inst2[o + 1] = (depth > -.2 ? .41 : .6) + 0.5 * ((h3 >>> 16) & 0xFF) / 255; K.inst2[o + 2] = chalk?-.62:Math.min(1, Math.max(R.arid * 1.2 - 0.2, R.terrace,dry)); K.inst2[o + 3] = ash>.05?-ash:Math.min(1, wet) * (1 - R.arid);
        if(tor>.05){
          // Jointed slabs dip with the long axes of the emergent lobes.
          K.inst2[o]=-.43+(r4-.5)*.52;
          K.inst2[o+1]=.73+.36*r5;
          K.inst2[o+2]=.112;
          K.inst2[o+3]=.13*wet;
          K.inst[o+2]=h+detailAt(s,z)-size*(.16+sl*.42);
        }else if(bare>.25){
          // Slabs at a retreating sandstone lip split along the local
          // strike. Wind removes the finer material from its shoulder.
          const dx=sampleField(H,s+1,z)-sampleField(H,s-1,z);
          const dz=sampleField(H,s,z+1)-sampleField(H,s,z-1);
          K.inst2[o]=Math.atan2(dz,dx)+1.57+(r4-.5)*.52;
          K.inst2[o+1]=.48+.31*r4;
          K.inst2[o+3]=2+.22*(r5-.5);
          K.inst[o+2]=h+detailAt(s,z)-size*(.073+sl*.37);
        }
        K.n++;
        // A broken parent leaves a short trail of chips. Seed off the fixed
        // terrain cell, not the camera. Every fragment has its own contact
        // height and fades inside the population's 40 m refresh margin.
        if(dry>.4&&depth<-.35&&sl<.71&&d<162){
          const rnd=mulberry(h2),count=3+(h3%5),az=rnd()*Math.PI*2;
          for(let j=1;j<=count;j++){
            const a=az+(rnd()-.5)*1.69,radius=.34+size*.48+j*(.32+rnd()*.39);
            const x=s+radius*Math.cos(a),t=z+radius*Math.sin(a),q=kinds[(j+h2)%kinds.length];
            const scale=(.094+.46*rnd()**2)*(1-.47*j/count),yaw=rnd()*6,squash=.64+.26*rnd();
            if(q.n>=MAXR||Math.abs(t)>HW-1||Math.hypot(offset(x-camS),t-camZ)>scale*78+111)continue;
            const y=sampleField(H,x,t),grade=slopeAt(x,t);
            if(grade>.74||y<sampleField(world.water,x,t)+.1||!allow(x,t,.51)||!roots.clear(x,t,y-scale,y+scale,1.45*scale))continue;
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
            const h=sampleField(H,s,z),sl=slopeAt(s,z),q=kinds[j%kinds.length];
            const yaw=rand()*6,moss=rand()*.68;
            if(sl>.82||q.n>=MAXR||Math.hypot(s-camS,z-camZ)>Math.min(220,size*78+71)+40)continue;
            if(!roots.clear(s,z,h-size,h+size,1.16*size))continue;
            const o=q.n++*4;
            q.inst.set([s,z,h+detailAt(s,z)-size*(.14+.48*sl),size],o);
            q.inst2.set([yaw,j<3?1.01:.75,.045,moss],o);
          }
        }
      }
      for (const k of kinds) {
        // Include shelf fragments and plunge-pool fans as well as
        // ordinary stones. No centre-height rejection on sloping ground.
        const a=k.inst,b=k.inst2;
        for(let i=0;i<4*k.n;i+=4){
          const size=a[i+3];
          if(size<.84&&a[i+2]<sampleField(H,a[i],a[i+1])+1){
            const seatHeight=seat.at(a[i],a[i+1]);
            a[i+2]=Math.min(a[i+2],seatHeight-.04*size);
          }
          if(size>=.12)occupied.reserve(a[i],a[i+1],a[i+2]-size,a[i+2]+size*1.45,size*1.18);
          // Keep small stones in the same surface queries. The disc
          // includes a 40 m streaming margin, even for the tiniest chip.
          const range=size<.34?76:112;
          if(offset(a[i]-camS)**2+(a[i+1]-camZ)**2>range**2)continue;
          blocks.push(k.stone(a[i],a[i+1],a[i+2],a[i+3],b[i],b[i+1],b[i+3]>1?b[i+3]-2:0));
        }
        // All three passes read compact lists. The untrimmed source stays on the CPU.
        k.geo.instanceCount = k.n;k.eye.populate();
      }
    },
    trim(frustum:THREE.Frustum|null,column:THREE.Frustum|undefined,eye:THREE.Vector3,mid?:THREE.Frustum){
      eyeHeight.value=R-Math.hypot(eye.x,eye.y);
      for(const k of kinds)k.eye.trim(frustum,column,eye,mid);
    },
    count: () => kinds.reduce((a, k) => a + k.n, 0),
  };
}
