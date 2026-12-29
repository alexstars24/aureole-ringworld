// Self-contained WebGPU renderer for the pilot sky islands.
// Each island unit keeps its terrain, local upland pines, enclosed core vault + portal,
// field core, hanging lake, misty waterfall in
// island-local coordinates driven by a live pose uniform so a future collapse drops it intact.
import { rockIndex, type Stone } from '../game/scenery.ts';
import { seam as stoneJoint, stripView } from './surfaces.ts';
import * as THREE from 'three/webgpu';
import {fieldMaterial,fieldSkin} from './field-core.ts';
import {fieldBodies,courtField} from '../ring/lift-engine.ts';
import {buildLift} from './lift-engine.ts';
import { entrainment, sprayFlight } from './falls.ts';
import { stripToWorld } from '../ring/const.ts';
import {
  frontFacing, select, texture, int, attribute, uniform, vec2, vec3, float, sin, cos, abs, dot, mix,
  smoothstep, step, normalize, length, positionGeometry, normalGeometry, dFdx, dFdy,
  varying, transformNormalToView, mx_noise_float, positionWorld, cameraPosition,
} from 'three/tsl';
import { farSurface, REFRACTION_RANGE, waterSurface, column, bedFocus, waterSky, waterView, waveField, type waveSpectrum, lift, waterHighlights } from './water-light.ts';
import { L } from './ground.ts';
import { soilSamples } from './land-grain.ts';
import { NEAR_CASTER } from './shadows.ts';
import { ambient } from './light.ts';
import { blown, heading } from './wind.ts';
import { foundationDepth, vaultSection, buildSkyIslands, springReach, poolSection, fallPath, court, type BuiltSkyIsland, type SkyIslandSpec, garden as royalGarden } from '../ring/sky-islands.ts';
import { fbm, mulberry, ss } from '../ring/noise.ts';
import type { Corner, Stratum } from '../ring/strata.ts';
import type { Masonry } from '../ring/masonry.ts';

export interface SkyIslandCtx {
  bend: (s: any, h: any, z: any) => any;
  frame: (s: any) => { t: any; up: any };
  wakeAt: (q:any,distance:any,t:any,upper:boolean)=>any;
  wakeLift: (q:any,distance:any,t:any,upper:boolean)=>any;
  shadowFn: any;
  spectrum: ReturnType<typeof waveSpectrum>;
  uCascade: any;
  uSun: any;
  uSunE: any;
  uTime: any;
  ground: THREE.DataArrayTexture;
  normal: THREE.DataArrayTexture;
  means: number[][];
}

export interface SkyIslandHandle {
  spec: SkyIslandSpec;
  group: THREE.Group;
  uPose: { value: THREE.Vector4 };
}

const cross3 = (a: number[], b: number[]) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm3 = (v: number[]) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const sub3 = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Build local-space mesh buffers (pos, nrm, aInfo) from one or more island-local Strata.
 *  aInfo = (edgeDist, surfaceKind: 0=rock/cliff, 1=top-biome, 2=bed clast (edge stores tint)). */
function buildTerrainGeometry(item: BuiltSkyIsland, blocks:Stone[]): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], info: number[] = [], idx: number[] = [];
  const { spec } = item;

  // Interior top and bottom triangles share their corners. Keep hard
  // edges on cut faces, and split vertices only across material changes.
  function vertex(p:number[],n:number[],edge:number,kind:number){
    const i=pos.length/3;
    pos.push(p[0],p[1],p[2]);nrm.push(n[0],n[1],n[2]);info.push(edge,kind);
    return i;
  }
  for (const { stratum, kind } of item.localStrata) {
    const sampleH = (s: Stratum, x: number, z: number, k: 'high' | 'low', fallback: number) =>
      s.at(x, z)?.[k] ?? fallback;
    const smoothNorm = (p: Corner, k: 'high' | 'low', upSign: number) => {
      const d = stratum.step * 0.7;
      const hx0 = sampleH(stratum, p.x - d, p.z, k, p[k]);
      const hx1 = sampleH(stratum, p.x + d, p.z, k, p[k]);
      const hz0 = sampleH(stratum, p.x, p.z - d, k, p[k]);
      const hz1 = sampleH(stratum, p.x, p.z + d, k, p[k]);
      return norm3([(hx0 - hx1) * upSign, 2 * d * upSign, (hz0 - hz1) * upSign]);
    };

    // A vertical rim is one continuous cut. Average normals across
    // gentle bends only. Keep the cap and hard return corners separate.
    const rim=new Map<string,{at:number;normal:number[]}>();
    function end(p:Corner,n:number[]){
      // Each clipped triangle constructs its own crossing. A stratum
      // has one vertical interval per (x,z), even for distinct Corners.
      const key=Math.round(p.x*1e6)+':'+Math.round(p.z*1e6);
      const old=rim.get(key);
      if(old&&old.normal[0]*n[0]+old.normal[2]*n[2]>.62){
        const axis=norm3([old.normal[0]+n[0],0,old.normal[2]+n[2]]);
        for(const k of [old.at,old.at+1]){
          nrm[3*k]=axis[0];nrm[3*k+2]=axis[2];
        }
        return old.at;
      }
      const at=vertex([p.x,p.low,p.z],n,0,0);
      vertex([p.x,p.high,p.z],n,0,0);
      rim.set(key,{at,normal:n});
      return at;
    }
    const caches=Array.from({length:6},()=>new Map<Corner,number>());
    function index(p:Corner,material:number,top:boolean){
      const cache=caches[top?material:5],old=cache.get(p);
      if(old!==undefined)return old;
      const k=top?'high':'low';
      const i=vertex([p.x,p[k],p.z],smoothNorm(p,k,top?1:-1),Math.max(p.edge,0),material);
      cache.set(p,i);
      return i;
    }
    stratum.faces((points: Corner[], cut) => {
      const topKind=kind==='gallery'?0:1;
      const top=points.map(p=>index(p,topKind,true)),bottom=points.map(p=>index(p,0,false));
      for(let i=1;i<points.length-1;i++){
        idx.push(top[0],top[i],top[i+1],bottom[0],bottom[i+1],bottom[i]);
      }

      if (cut) {
        const [a, b] = cut;
        // The physical cut is vertical between these exact four points.
        // All relief now lives in the surveyed edges and both heightfields.
        const axis=norm3([a.z-b.z,0,b.x-a.x]);
        const i=end(a,axis),j=end(b,axis);
        if(i===j)return;
        idx.push(i,j,j+1,i,j+1,i+1);
      }
    });
  }

  if(spec.pool&&spec.cascade){
    // Packed into the island rock draw. The stratum owns the metre-scale
    // shelves and footing; these are the embedded clasts on that surface.
    const bed=item.localStrata[0].stratum,pool=spec.pool,f=spec.cascade;
    const rnd=mulberry(3820);
    for(let i=0;i<3560;i++){
      const u=i<2100?rnd()*103-34:i<2910?32+rnd()*32:-34-rnd()*32,cut=poolSection(spec,u);
      const v=(rnd()<.42?-1:1)*(u< -34?.86+rnd()*4:u>34?2.4+rnd()*9:cut.halfWidth*(.57+rnd()*.49));
      const x=pool.localS+u*f.dirS-(v+cut.centre)*f.dirZ,z=pool.localZ+u*f.dirZ+(v+cut.centre)*f.dirS;
      const q=bed.at(x,z);
      if(!q||q.edge<3||q.high<cut.h-1.1||q.high>cut.h+2.35)continue;
      // Gravel collects at the foot of a slope, not on a vertical face.
      const grade=Math.hypot((bed.at(x+.46,z)?.high??q.high)-q.high,(bed.at(x,z+.46)?.high??q.high)-q.high);
      if(grade>.6)continue;
      const slab=v<0||u>55;
      const outcrop=slab&&(u>29||u< -34&&Math.abs(v)>2.6)&&Math.abs(v)<8.4&&rnd()<.26;
      const r=outcrop?.63+rnd()*.97:.046+(slab?.53:.31)*rnd()**3,depth=r*(.47+.32*rnd());
      const h=Math.min(.29,r*(.41+.31*rnd()));
      const angle=slab?-.49+rnd()*.57:rnd()*6.28,c=Math.cos(angle),s=Math.sin(angle);
      const tint=.52+.69*rnd(),sides=r>.26?9:6;
      const start=pos.length,first=idx.length;
      let prev:number[]=[];
      // Tuck the foot into the measured bed on every side. An elongated
      // slab over a steep bank must not expose a dark open underside.
      for(const [y,k] of [[-1.34,.62],[-.22,1],[.6,.81],[.92,.36]]){
        const row:number[]=[];
        for(let j=0;j<sides;j++){
          const a=j*2*Math.PI/sides,scale=k*(.84+.29*rnd()),dx=Math.cos(a)*scale,dz=Math.sin(a)*scale;
          const px=c*r*dx-s*depth*dz,pz=s*r*dx+c*depth*dz;
          const rise=outcrop?Math.min(y*.42,y*1.7)+.22*dx:h*(y+.21*dx);
          const normal=norm3([c*dx*h/r-s*dz*h/depth,y*.76,s*dx*h/r+c*dz*h/depth]);
          const surface=q.high+rise+h*.15*rnd()-.04-grade*.22;
          const base=y< -1?bed.at(x+px,z+pz):undefined;
          const top=base?Math.min(q.high-.06,base.high-.09):surface;
          row.push(vertex([x+px,top,z+pz],normal,tint*(.85+.15*y),2));
        }
        if(prev.length)for(let j=0;j<sides;j++){
          const b=(j+1)%sides;
          idx.push(prev[j],row[j],row[b],prev[j],row[b],prev[b]);
        }
        prev=row;
      }
      for(let j=2;j<sides;j++)idx.push(prev[0],prev[j],prev[j-1]);
      // Use the actual irregular rim and sloping crown, not a round
      // obstacle enclosing the water alongside the stone.
      if(outcrop||r>=.34){
        const p=spec.anchorPose,size=Math.max(.5,r);
        const origin=[x,q.high,z];
        const shape=pos.slice(start).map((v,j)=>(v-origin[j%3])/size);
        const cut=rockIndex(shape,idx.slice(first).map(k=>k-start/3),12);
        blocks.push(cut(p.s+x,p.z+z,p.h+spec.dropOffset+q.high,size,0,1,0));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  if(spec.pool&&spec.cascade){
    const f=spec.cascade,pool=spec.pool,level=new Float32Array(pos.length/3);
    for(let i=0;i<level.length;i++){
      const u=(pos[i*3]-pool.localS)*f.dirS+(pos[i*3+2]-pool.localZ)*f.dirZ;
      level[i]=poolSection(spec,u).h;
    }
    geo.setAttribute('aStage',new THREE.BufferAttribute(level,1));
  }
  geo.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 2));
  geo.setIndex(idx);
  return geo;
}

/** Interior bearing and its walk-in chamber. The field bodies have independent
 *  bounds; the exposed return path is not part of the vault. */
function buildCoreAndVaultGeometry(spec: SkyIslandSpec): THREE.BufferGeometry {
  const core = spec.core!;
  const [cx, cy, cz] = core.localPos;
  const {radius:vr,px,pz,angle:portalAng,floorY,roofY,wallT,lintelY,halfW,frame,depth,stations}=vaultSection(core);
  const pos: number[] = [], nrm: number[] = [], spin: number[] = [], aux: number[] = [], idx: number[] = [];

  const pushQuad = (pts: number[][], rate: number, phase: number, glow: number, bronze=0) => {
    const n = norm3(cross3(sub3(pts[1], pts[0]), sub3(pts[2], pts[0])));
    const base = pos.length / 3;
    for (const p of pts) {
      pos.push(p[0], p[1], p[2]);
      nrm.push(n[0], n[1], n[2]);
      spin.push(rate, phase);
      aux.push(glow, bronze);
    }
    idx.push(base,base+1,base+2);
    if(pts.length>3)idx.push(base,base+2,base+3);
  };

  buildLift(spec,pushQuad);
  const N=8;

  // ---- B. Enclosed Octagonal Vault Shell + Narrow Passage Portal Frame ----
  // The fitted floor and its collision surface share one elevation.

  const vPt = (rad: number, y: number, k: number) => {
    const a = portalAng + ((k - 0.5) / N) * Math.PI * 2;
    return [Math.cos(a) * rad, y, Math.sin(a) * rad];
  };
  for (let k = 0; k < N; k++) {
    const k1 = (k + 1) % N;
    // Segment k === 0 faces portalAng -> leave an open doorway (height 6.2 m) with an overhead lintel
    if (k === 0) {

      pushQuad([vPt(vr, lintelY, k1), vPt(vr, lintelY, k), vPt(vr, roofY, k), vPt(vr, roofY, k1)], 0, 0, 0);
      pushQuad([vPt(vr + wallT, lintelY, k), vPt(vr + wallT, lintelY, k1), vPt(vr + wallT, roofY, k1), vPt(vr + wallT, roofY, k)], 0, 0, 0);
      pushQuad([vPt(vr, lintelY, k), vPt(vr + wallT, lintelY, k), vPt(vr + wallT, lintelY, k1), vPt(vr, lintelY, k1)], 0, 0, 0.35);
      // Close the formerly open wall ends beside the door.
      for(const j of [k,k1])pushQuad([vPt(vr,floorY-foundationDepth,j),vPt(vr+wallT,floorY-foundationDepth,j),
        vPt(vr+wallT,lintelY,j),vPt(vr,lintelY,j)],0,0,0);
      pushQuad([vPt(vr,floorY,k),vPt(vr,floorY,k1),vPt(vr,floorY-.24,k1),vPt(vr,floorY-.24,k)],0,0,0,1);
      // Narrow tunnel frame extending along portalDir (20 m long passage ribs + subtle guide strips)
      // Solid jambs and lintels, with the guide band replacing its
      // strip of ceramic rather than competing for the same depth.
      function rib(start:number,l:number,r:number,b:number,t:number,glow=0){
        const point=(d:number,w:number,y:number)=>[px*d-pz*w,y,pz*d+px*w];
        const end=start+depth;
        const a=point(start,l,b),c=point(start,r,b),e=point(end,r,b),g=point(end,l,b);
        const A=point(start,l,t),C=point(start,r,t),E=point(end,r,t),G=point(end,l,t);
        for(const face of [[a,c,C,A],[c,e,E,C],[e,g,G,E],[g,a,A,G]])pushQuad(face,0,0,glow);
        if(b===floorY-foundationDepth||b===lintelY)pushQuad([a,g,e,c],0,0,0);
        if(t>lintelY)pushQuad([A,C,E,G],0,0,0);
      }
      for(const d of stations){
        for(const l of [-halfW-frame,halfW]){
          rib(d,l,l+frame,floorY-foundationDepth,floorY+.6);
          rib(d,l,l+frame,floorY+.6,floorY+1,.85);
          rib(d,l,l+frame,floorY+1,lintelY);
        }
        rib(d,-halfW-frame,halfW+frame,lintelY,lintelY+frame);
      }
    } else {
      // Recess the panels into the wall; keep the toe on the collision line.
      const profile=[[floorY-foundationDepth,0,0],[floorY+.41,0,1],[floorY+.57,.12,0],[-.62,.12,1],
        [-.41,0,0],[-.15,0,1],[-.08,.06,0],[.08,.06,1],[.15,0,0],[.45,0,1],
        [.66,.13,0],[roofY-.95,.13,1],[roofY-.64,0,0],[roofY,0,0]];
      for(let i=0;i+1<profile.length;i++){
        const [h,d,metal]=profile[i],[top,end]=profile[i+1];
        pushQuad([vPt(vr+d,h,k1),vPt(vr+d,h,k),vPt(vr+end,top,k),vPt(vr+end,top,k1)],0,0,i===6?.28:0,metal);
      }
      pushQuad([vPt(vr + wallT, floorY-foundationDepth, k), vPt(vr + wallT, floorY-foundationDepth, k1), vPt(vr + wallT, roofY, k1), vPt(vr + wallT, roofY, k)], 0, 0, 0);
    }
    // Concentric, flush wear plates. Splitting the face also keeps the
    // ring curvature of the deck close to the physical plane.
    const bands=[0,.22,.255,.49,.51,.72,.73,.89,.915,1];
    for(let j=0;j<bands.length-1;j++){
      const a=vr*bands[j],b=vr*bands[j+1];
      pushQuad([vPt(b,floorY,k1),vPt(b,floorY,k),vPt(a,floorY,k),vPt(a,floorY,k1)].slice(0,j?4:3),0,0,j===5?.11:0,j%2);
    }
    // Sealed vault roof
    pushQuad([[0, roofY, 0], vPt(vr + wallT, roofY, k1), vPt(vr + wallT, roofY, k)], 0, 0, 0);

  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aSpin', new THREE.Float32BufferAttribute(spin, 2));
  geo.setAttribute('aAux', new THREE.Float32BufferAttribute(aux, 2));
  geo.setIndex(idx);
  geo.userData.coreOffset = [cx, cy, cz];
  return geo;
}

function buildIslandGrass(item:BuiltSkyIsland){
  const {spec}=item,st=item.localStrata[0].stratum;
  const rand=mulberry(12349);
  const pos: number[] = [], nrm: number[] = [], col: number[] = [], idx: number[] = [];

  const roots:number[]=[];
  let root=0;
  // Five vertices per blade, not nine. The two shoulders share their
  // bend and lighting, and all three faces use the same root.
  function bladeMesh(l:number[],b:number[],m:number[],n:number[],tip:number[],rgb:number[]){
    const base=pos.length/3;
    const width=sub3(b,l);
    const lower=norm3(cross3(width,sub3(m,l))),upper=norm3(cross3(width,sub3(tip,m)));
    const bend=norm3(lower.map((v,i)=>v+upper[i]));
    for(const p of [l,b,m,n,tip]){
      const normal=p===tip?upper:p===l||p===b?lower:bend;
      roots.push((l[0]+b[0])*.5,root,(l[2]+b[2])*.5);
      const light=spec!==court.island?1:p===tip?1.29:(p===l||p===b)?.54:1;
      pos.push(...p);nrm.push(...normal);col.push(rgb[0]*light,rgb[1]*light,rgb[2]*light);
    }
    idx.push(base,base+1,base+2,base+2,base+1,base+3,base+2,base+3,base+4);
  }

  // Wind-pruned grass on the actual west apron. Colonies follow soil
  // depth, leaving both worn paths and the landing ledge open. Give each
  // blade its own contact rather than hanging a plane across a slope.
  if(spec===court.island){
    // Cropped banks beside the processional way. Set each root on
    // the bench, leaving the fillet, arcades and landing clear. Use
    // a separate seed so the older meadow outside it stays in place.
    const cut=mulberry(249918);
    // One cut across each traverse, reversing on the return.
    // Sow by area. Only the cut direction follows the traverse:
    // roots and leaf headings must not reveal parallel nursery rows.
    for(const side of [-1,1])for(let i=0;i<33152;i++){
      const x=-99+cut()*66,z=side*(5.91+cut()*8.1);
      if(Math.hypot(x-royalGarden.arrival,z)<12.17||Math.hypot(x,z)<32.2)continue;
      const q=st.at(x,z);
      if(!q)continue;
      const stroke=Math.tanh(3*Math.sin((Math.abs(z)-5.8)*Math.PI/1.85));
      const grade=((st.at(x+.2,z)?.high??q.high)-q.high)*5;
      root=q.high-.009;
      const h=.073+.021*cut(),heading=cut()*Math.PI*2;
      for(let k=0;k<3;k++){
        const a=heading+2.15*k+.68*cut(),c=Math.cos(a),sn=Math.sin(a);
        const u=x+c*.039,w=z+sn*.039;
        const dx=.054*c+.038*stroke,dz=.051*sn;
        const tone=.89+.23*cut(),base=pos.length/3;
        for(const t of [-1,0,1]){
          const along=u-x+(t?sn*.016*t:dx);
          pos.push(x+along,root+grade*along+(t?0:h),w+(t?-c*.016*t:dz));
          roots.push(x,root,z);
          nrm.push(-grade+.29*c-.16*stroke,.94,.29*sn);
          const light=tone*(t?.76:1.32);
          col.push(.102*light,.184*light,.044*light);
        }
        idx.push(base,base+1,base+2);
      }
    }
    for(let i=0;i<2600;i++){
      const x=rand()*117-119,z=rand()*162-81;
      const bank=Math.abs(Math.abs(z)-court.stairZ);
      const meadow=st.at(x,z);
      if((x< -103&&z<0)||(x< -90&&Math.abs(z)<21)||(Math.abs(x+19)<6&&Math.abs(z)>38)||(x> -29&&Math.abs(z)>71)||!meadow||meadow.edge<5||bank<6.1||Math.hypot(x,z)<36||
        Math.abs(z)<9||x< -102&&Math.abs(z)<18||Math.abs(x)<9&&Math.abs(z)<48)continue;
      const patch=fbm(x,z,1540,2,58);
      if(patch<-.04&&bank>6)continue;
      const gold=ss(5,21,meadow.high)+.22*rand();
      const hue=[.115+gold*.15,.18+gold*.045,.045+gold*.021];
      for(let j=0;j<4;j++){
        const u=x+(rand()-.5)*3,w=z+(rand()-.5)*1.6;
        const q=st.at(u,w);
        if(!q||q.edge<4||Math.abs(Math.abs(w)-court.stairZ)<5||
           Math.abs(w)<14.3||Math.hypot(u,w)<34)continue;
        const dx=(st.at(u+.2,w)?.high??q.high)-q.high;
        const dz=(st.at(u,w+.2)?.high??q.high)-q.high;
        if(Math.hypot(dx,dz)>.1)continue;
        const h=(.092+rand()*.092)*(.93+.25*patch);
        root=q.high-.024;
        for(let k=0;k<6;k++){
          const a=k*2.4+rand(),c=Math.cos(a),s=Math.sin(a);
          const height=h*(.56+.62*rand()),l=height*(.34+.64*rand());
          const blade=(t:number,side:number)=>[u+c*l*t*t-s*side+.17*height*t,root+t*height,w+s*l*t*t+c*side];
          const value=.68+.57*rand();
          bladeMesh(blade(0,-.021),blade(0,.021),blade(.59,-.013),blade(.59,.013),
            blade(1,0),hue.map(v=>v*value));
        }
      }
    }
  }

  // Colonies on wet shelves, with emergent sedge above the waterline
  // and bent blades in the shallows. Sample every root against the
  // collision triangles; reject bare cliffs and the scoured swift lane.
  if(spec.pool&&spec.cascade){
    const f=spec.cascade,pool=spec.pool;
    for(let i=0;i<1250;i++){
      const along=i<1150?rand()*108-39:-36-rand()*29,cut=poolSection(spec,along);
      const v=(rand()<.5?-1:1)*(along< -36?1.8+rand()*3.2:along>35?4+rand()*12:cut.halfWidth*(.62+rand()*.46));
      const x=pool.localS+f.dirS*along-f.dirZ*(cut.centre+v);
      const z=pool.localZ+f.dirZ*along+f.dirS*(cut.centre+v);
      const patch=st.at(x,z);
      if(!patch||patch.edge<4||patch.high<cut.h-.74||patch.high>cut.h+(v<0?3.5:1.32))continue;
      if(along>32&&v>0&&rand()<.82)continue;
      const shade=.73+.54*rand(),height=.18+rand()*(along< -35?.39:.68);
      for(let k=0;k<11;k++){
        const a=rand()*6.28,r=rand()*1.75;
        const u=x+Math.cos(a)*r,w=z+Math.sin(a)*r;
        const q=st.at(u,w);
        if(!q||q.edge<3||Math.abs(q.high-patch.high)>.62)continue;
        root=q.high-.043;
        const wet=cut.h-q.high;
        const stance=wet>.13?.5:1;
        for(let j=0;j<7;j++){
          const angle=rand()*6.28,c=Math.cos(angle),s=Math.sin(angle);
          const h=height*(.42+.66*rand())*stance,spread=h*(.12+.57*rand());
          const lean=wet>0?Math.min(.46,wet)*cut.speed*.65:0;
          const tint=(wet>0?[.058,.116,.049]:[.143,.214,.056]).map(b=>b*shade*(.67+.68*rand()));
          const dx=c*spread+lean*f.dirS,dz=s*spread+lean*f.dirZ;
          const blade=(t:number,side:number)=>[u+dx*t*t-s*side,root+h*t,w+dz*t*t+c*side];
          const l=blade(0,-.029),b=blade(0,.029),m=blade(.64,-.018),n=blade(.64,.018);
          bladeMesh(l,b,m,n,blade(1,0),tint);
        }
      }
    }
  }
  // A whole bank used to run through wind, lighting and the shadow
  // cameras even when only a sliver of it could be seen. The root owns
  // every triangle on its blade. Only the index lists are partitioned.
  const cells=new Map<number,number[]>();
  for(let i=0;i<idx.length;i+=3){
    const j=3*idx[i],key=Math.floor(roots[j]/48)*64+Math.floor(roots[j+2]/48);
    let cell=cells.get(key);
    if(!cell)cells.set(key,cell=[]);
    cell.push(idx[i],idx[i+1],idx[i+2]);
  }
  const attributes={
    position:new THREE.Float32BufferAttribute(pos,3),
    normal:new THREE.Float32BufferAttribute(nrm,3),
    aRoot:new THREE.Float32BufferAttribute(roots,3),
    aTreeCol:new THREE.Float32BufferAttribute(col,3)
  };
  const point=new THREE.Vector3();
  return Array.from(cells.values(),indices=>{
    const g=new THREE.BufferGeometry(),box=new THREE.Box3();
    g.attributes=attributes;
    g.setIndex(indices);
    for(const i of indices)box.expandByPoint(point.fromArray(pos,3*i));
    g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    return g;
  });
}

// One sheet from the back of the bowl through the stone outlet. Sample
// the bed used by walkers for depth instead of fading out a circular disc.
function buildPoolGeometry(spec:SkyIslandSpec,bed:Stratum){
  const pool=spec.pool!,fall=spec.cascade!,rows=386,cols=80;
  const pos:number[]=[],flow:number[]=[],idx:number[]=[],travel:number[]=[];
  // Travel time to the brink. An equal interval of time takes more
  // space in the fast throat, without resetting wave phases at bends.
  const ds=(fall.run+springReach)/rows;
  const tau=new Float32Array(rows+1);
  for(let i=rows-1;i>=0;i--){
    const u=fall.run-(rows-i-.5)*ds;
    tau[i]=tau[i+1]-ds/poolSection(spec,u).speed;
  }
  // Transport aerated water down each streamline. Bank edges move as
  // the pool widens, so follow metres from the centre, not column index.
  const white:number[]=[];
  let upstream=new Float32Array(cols+1),next=upstream.slice(),lastWidth=1;
  for(let i=0;i<=rows;i++){
    const u=ds*i-springReach;
    const {halfWidth,h,centre,speed}=poolSection(spec,u);
    const before=poolSection(spec,u-.5),after=poolSection(spec,u+.5);
    const decay=Math.exp(-ds/(speed*.98)),grade=Math.max(0,before.h-after.h);
    for(let j=0;j<=cols;j++){
      const v=centre+halfWidth*(2*j/cols-1),k=pos.length/3;
      const x=pool.localS+u*fall.dirS-v*fall.dirZ,z=pool.localZ+u*fall.dirZ+v*fall.dirS;
      const sample=bed.at(x,z);
      pos.push(x,h,z);
      const depth=sample?h-sample.high:0;
      flow.push(u,v-centre,depth);
      const prev=cols*.5*(1+(v-centre)/lastWidth),a=Math.floor(prev);
      const incoming=prev<0||prev>cols?0:upstream[a]*(1-prev+a)+upstream[Math.min(cols,a+1)]*(prev-a);
      // Dissipation at a steep step or a shallow, fast constriction.
      // Air clears in slack pools and never crosses a dry bar.
      const loss=ss(.56,1.61,speed)*ss(.04,.23,depth)
        *Math.max(ss(.055,.48,grade),ss(1.03,.22,depth)*.76);
      next[j]=depth<=.01?0:Math.max(loss,incoming*decay);
      white.push(next[j]);
      travel.push(tau[i],speed,after.h-before.h,after.centre-before.centre);
      if(i&&j)idx.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
    [upstream,next]=[next,upstream];lastWidth=halfWidth;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('aAir',new THREE.Float32BufferAttribute(white,1));
  geo.setAttribute('aTravel',new THREE.Float32BufferAttribute(travel,4));
  geo.setAttribute('aPool',new THREE.Float32BufferAttribute(flow,3));
  geo.setIndex(idx);
  return geo;
}

// Adjacent filaments share edges at the lip. Separation starts only
// after take-off. Each row has a physical flight time, not a UV speed.
function buildCascadeGeometry(spec: SkyIslandSpec): THREE.BufferGeometry {
  const f=spec.cascade!,pool=spec.pool!,path=fallPath(spec);
  const rand=mulberry(9137),strands=76,steps=96;
  const pos:number[]=[],parcels:number[]=[],idx:number[]=[];
  for(let i=0;i<strands;i++){
    const lip=(k:number)=>f.width*((k+(k===0||k===strands?0:.23*Math.sin(k*3.82)))/strands-.5);
    const centre=(lip(i)+lip(i+1))*.5,half=(lip(i+1)-lip(i))*.5;
    const phase=rand()*Math.PI*2;
    const spread=(rand()-.5)*4,run=(rand()-.5)*5;
    for(let j=0;j<=steps;j++){
      const t=j/steps;
      const reach=f.run+path.throwDistance*t+run*t*t;
      // Spend the longitudinal samples on a curved cross-section instead.
      for(const side of [-1,0,1]){
        const width=half*(1+(5+3*Math.cos(phase))*t*t+1.96*ss(.02,.47,t));
        const v=centre*(1+.52*t*t)+spread*t*t+side*width;
        const runout=reach+width*t*(.74*(1-side*side)+.31*side*Math.sin(phase));
        pos.push(pool.localS+f.dirS*runout-f.dirZ*v,f.localH-f.drop*t*t,
          pool.localZ+f.dirZ*runout+f.dirS*v);
        parcels.push(t,phase,side,centre);
      }
      if(j){
        const k=pos.length/3-3;
        idx.push(k-3,k-2,k,k-2,k+1,k,k-2,k-1,k+1,k-1,k+2,k+1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('aParcel',new THREE.Float32BufferAttribute(parcels,4));
  geo.setIndex(idx);
  return geo;
}

// Low ballistic spray from the wide impact, not a screen-facing mist
// sprite. Each drop has one launch point, velocity and flight duration.
function impactSpray(spec:SkyIslandSpec,C:SkyIslandCtx){
  const f=spec.cascade!,rand=mulberry(761);
  const initial:number[]=[],velocity:number[]=[];
  for(let i=0;i<1300;i++){
    const a=rand()*6.283,run=.84+rand()*4.4;
    const rise=1.25+rand()**2*5.1;
    initial.push((rand()-.5)*f.width*1.54,(rand()-.5)*4.7,rand(),.016+.069*rand()**2);
    velocity.push(Math.cos(a)*run,rise,Math.sin(a)*run);
  }
  const {geo,a,age,d}=sprayFlight(initial,velocity,C.uTime);
  const p=spec.anchorPose;
  // Reconstruct the wind at launch. Spray already airborne must not
  // slide sideways when the impact centre moves.
  const s=float(p.s),z=float(p.z),birth=C.uTime.sub(age);
  let wind:any=float(0),side:any=float(0);
  for(const dt of [0,2,4]){
    wind=wind.add(blown(s,z,birth.sub(dt)));
    side=side.add(heading(s,z,birth.sub(dt)).y);
  }
  const ds=wind.mul(16/3).add(10),dz=side.mul(.72/3).mul(ds);
  const run=a.y.add(f.run+fallPath(spec).throwDistance);
  const x=s.add(spec.pool!.localS).add(ds).add(run.mul(f.dirS)).sub(a.x.mul(f.dirZ)).add(d.x);
  const y=z.add(spec.pool!.localZ).add(dz).add(run.mul(f.dirZ)).add(a.x.mul(f.dirS)).add(d.z);
  const h=d.y.add((spec.impactTarget!.restingH+spec.dropOffset)-.024);
  const mat=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false});
  mat.setupPositionView=stripView;
  mat.positionNode=C.bend(x,h,y);
  const sun=C.shadowFn({P:mat.positionNode,L:C.uSun}).mul(smoothstep(-.08,.2,dot(C.frame(x).up,C.uSun)));
  const lit:any=varying(sun);
  mat.colorNode=vec3(.71,.85,.88).mul(lit.mul(.75).add(.086)).mul(C.uSunE.mul(.2));
  mat.opacityNode=float(.62);
  const mesh=new THREE.Mesh(geo,mat);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(...stripToWorld(p.s+spec.pool!.localS+f.dirS*f.run,
    spec.impactTarget!.restingH+spec.dropOffset,p.z+spec.pool!.localZ+f.dirZ*f.run)),56);
  mesh.renderOrder=4;
  mesh.name='Impact spray';
  return mesh;
}

/** Build and attach all pilot sky islands to the scene and collision Masonry. */
export function createSkyIslands(scene: THREE.Scene, masonry: Masonry, C: SkyIslandCtx) {
  const built = buildSkyIslands(masonry);
  const blocks:Stone[]=[];
  const handles: SkyIslandHandle[] = [];
  const banks:{mesh:THREE.Mesh;end:number}[]=[];
  const plantEye=uniform(new THREE.Vector4());
  const pools:((eye:THREE.Vector3)=>void)[]=[];

  for (const item of built) {
    const { spec } = item;
    const group = new THREE.Group();
    group.name = `SkyIsland:${spec.id}`;
    const uPose = uniform(new THREE.Vector4(
      spec.anchorPose.s,
      spec.anchorPose.h + spec.dropOffset,
      spec.anchorPose.z,
      spec.anchorPose.yaw,
    ));
    const applyIslandPose = (p:any) => ({s:uPose.x.add(p.x),h:uPose.y.add(p.y),z:uPose.z.add(p.z)});
    // Positions are bent in the vertex shader. Give each fixed rock and
    // its trees a world bound for BOTH the eye and the sun cameras.
    // Bending shortens the arc at these positive heights. Allow room for
    // crown motion. The animated jets and core keep independent bounds.
    function bound(geo:THREE.BufferGeometry,rotates=false){
      if(!geo.boundingSphere)geo.computeBoundingSphere();
      const sphere=geo.boundingSphere!;
      const centre=sphere.center.clone();
      if(rotates){
        sphere.radius+=Math.hypot(centre.x,centre.z);
        const [x,y,z]=geo.userData.coreOffset;
        centre.set(x,centre.y+y,z);
      }
      geo.userData.centre=centre;
      sphere.radius+=3;
      sphere.center.set(...stripToWorld(uPose.value.x+centre.x,uPose.value.y+centre.y,uPose.value.z+centre.z));
    }

    // ---- 1. Island Terrain Mesh (per-pixel meadow, smooth wet lake shore, stratified cliff rock) ----
    {
      const geo = buildTerrainGeometry(item,blocks);
      const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
      const p: any = positionGeometry, n: any = normalGeometry;
      const aInfo: any = attribute('aInfo', 'vec2');
      const sp = applyIslandPose(p);
      const worldP = C.bend(sp.s, sp.h, sp.z);
      mat.setupPositionView=stripView;
      mat.positionNode = worldP;
      (mat as any).receivedShadowPositionNode = varying(worldP, 'vWorldSky');

      const fr = C.frame(sp.s);
      const nW = normalize(fr.t.mul(n.x).add(fr.up.mul(n.y)).add(vec3(0, 0, 1).mul(n.z)));
      // Pack related attributes into a single varying each. The Cascade
      // also needs a water stage and fits the baseline WebGPU limit.
      const local=varying(vec3(p),'vSkyPosition'),face=varying(vec3(n),'vSkyFace');
      const info=varying(vec2(aInfo),'vSkyInfo');
      const lx=local.x,ly=local.y,lz=local.z,nx=face.x,vNy=face.y;
      const vEdge=info.x,vKind=info.y;

      const nMacro = mx_noise_float(vec2(lx.mul(0.032), lz.mul(0.032)));
      const nMid = mx_noise_float(vec2(lx.mul(0.11).add(ly.mul(0.07)), lz.mul(0.11)));
      const nFine = mx_noise_float(vec2(lx.mul(0.42), lz.mul(0.42).add(ly.mul(0.28))));
      // Broken dipping beds, not equidistant rings drawn around the keel.
      const strata = mx_noise_float(vec2(ly.mul(.31).add(nMacro.mul(1.7)).add(lx.mul(.03)), nMid.mul(.35).add(lz.mul(.021))))
        .mul(.18).add(nFine.mul(.09)).add(.94);

      const rockLight = vec3(0.36, 0.34, 0.30).mul(strata).mul(nMid.mul(0.14).add(0.94));
      const rockDark = vec3(0.16, 0.17, 0.19).mul(strata).mul(nFine.mul(0.10).add(0.96));
      // Reuse the valley photographs and mip chain. Blend side projections
      // through the turns; the two bed scales break up long vertical seams.
      const grain = (layer:number, uv:any) => {
        const [r,g,b]=C.means[layer];
        return dot(texture(C.ground,uv).depth(int(layer)).rgb.div(vec3(r,g,b)),vec3(.31,.55,.14)).clamp(.35,1.7).sub(1);
      };
      const height = ly.add(nMacro.mul(2.5)).add(lx.mul(.13));
      const xPitch=6.85,zPitch=5.92,chipPitch=1.26;
      const sideBed=mix(grain(L.strata,vec2(lx,height).div(xPitch)),grain(L.strata,vec2(lz,height).div(zPitch)),
        smoothstep(.26,.88,abs(nx)));
      // The lower gallery used to stretch the cliff chart across a
      // horizontal ceiling. Use the exposed bedding plane on both caps.
      const bed=mix(sideBed,grain(L.rock,vec2(lx,lz).div(5.31)),smoothstep(.36,.86,abs(vNy)));
      const chips = grain(L.rock,vec2(lx.add(ly.mul(.68)),lz.sub(ly.mul(.54))).div(chipPitch));
      // Bedding continues through adjacent faces; oxidised seams are
      // exposed below the pale cap. Use the same skew in the foot ledges.
      const seam=height.mul(.35).add(lz.mul(.074)).add(lx.mul(.023))
        .add(nMacro.mul(2.4)).add(nMid.mul(.87)).add(bed.mul(.63));
      const ledge=smoothstep(.57,.96,cos(seam)).mul(smoothstep(.81,.26,abs(vNy)));
      const cap=smoothstep(-19,14,ly.add(nMid.mul(3.6)));
      const course=mix(vec3(.113,.126,.143),vec3(.43,.346,.245),cap);
      const bedding=smoothstep(-.41,.47,nMacro.add(bed.mul(.4)).add(nMid.mul(.24)));
      const cliff=mix(course,mix(vec3(.092,.115,.128),vec3(.318,.218,.132),bedding),ledge.mul(.57));
      const rockCol=mix(cliff,mix(rockDark,rockLight,smoothstep(-.25,.45,vNy)),smoothstep(.21,.83,abs(vNy)))
        .mul(bed.mul(.88).add(chips.mul(.61)).add(nMid.mul(.15)).add(1).max(.29));

      const goldMix=smoothstep(6,34,ly.add(nMacro.mul(5.5)).sub(vEdge.clamp(0,19).mul(.53)));
      const turfBase = mix(vec3(.108,.176,.062), vec3(.23,.207,.081), spec===court.island?goldMix.mul(.17):goldMix);
      // Use the same scan neighbourhood for the colour and tangent
      // slopes. Keep the islands' coordinates local to their moving pose.
      const grassUV=vec2(lx,lz).div(2.16);
      const cells=soilSamples(local.xz.add(vec2(nMid,nMacro)).mul(.42));
      const dx=dFdx(grassUV),dy=dFdy(grassUV);
      const sampleSod=(map:any)=>cells((uv:any,axes:any)=>texture(map,uv).depth(int(L.grass))
        .grad(dx.mul(axes),dy.mul(axes)).rgb,grassUV,true,map===C.normal);
      const [red,green,blue]=C.means[L.grass];
      const sod=dot(sampleSod(C.ground).div(vec3(red,green,blue)),vec3(.31,.55,.14)).clamp(.34,1.81);
      const ears=smoothstep(.18,.76,nFine.add(nMid.mul(.41)));
      // Below a pixel the row still scatters sunlight according to
      // the direction of the cut. Ease into the rough behind the trees.
      const lawn=spec===court.island?smoothstep(16,13,abs(lz)).mul(smoothstep(-106,-98,lx))
        .mul(smoothstep(-30,-34,lx)):float(0);
      const lay=sin(abs(lz).sub(5.8).mul(Math.PI/1.85)).mul(lawn)
        .mul(smoothstep(1.72,.28,abs(dFdx(lz)).add(abs(dFdy(lz)))));
      const turfCol=turfBase.mul(mix(float(1),sod,lawn.mul(-.21).add(.87))).mul(vec3(.22,.16,.09).mul(ears).add(1));
      const isTopBiome = smoothstep(0.5, 0.8, vKind).mul(smoothstep(1.5, 1.2, vKind));
      const grassMask = isTopBiome
        .mul(smoothstep(0.72, 0.89, vNy.add(nMid.mul(0.08))))
        .mul(smoothstep(2.4, 8.2, vEdge.add(nMacro.mul(4.0))));

      // Resolve the photographed slopes in island metres, not in screen space.
      // Project their gradients into the surface tangent plane. A bend from
      // cliff to roof must not flip the relief or stretch one scan vertically.
      const stoneUV=vec2(lx.add(ly.mul(.68)),lz.sub(ly.mul(.54))).div(chipPitch);
      const slope=(layer:number,uv:any)=>texture(C.normal,uv).depth(int(layer)).xy.mul(2).sub(1);
      const cliffX=slope(L.strata,vec2(lx,height).div(xPitch));
      const cliffZ=slope(L.strata,vec2(lz,height).div(zPitch));
      const steep=mix(vec3(cliffX.x,cliffX.y,0),vec3(0,cliffZ.y,cliffZ.x),smoothstep(.26,.88,abs(nx)));
      const rock=slope(L.rock,stoneUV);
      const sodSlope=sampleSod(C.normal).xy.mul(2).sub(1);
      const stone=vec3(rock.x,rock.x.mul(.68).sub(rock.y.mul(.54)),rock.y);
      const rockSlope=stone.mul(.57).add(steep.mul(smoothstep(.86,.36,abs(vNy)).mul(.71)));
      // The axial walk, circular court and stair landings share the
      // supporting triangles. Change their cut and finish, not a decal.
      const radius=length(local.xz);
      const lane=abs(abs(lz).sub(court.stairZ)).sub(4.3).max(lx.sub(6).abs().sub(28));
      const crossWay=abs(lx).sub(5.1).max(abs(lz).sub(47));
      const avenue=abs(lz).sub(5.8).max(lx.add(59).abs().sub(55));
      const landing=length(vec2(lx.sub(royalGarden.arrival),lz)).sub(12);
      // Extend the processional paving to both outer flights, without
      // projecting a second mesh over the sloping earth.
      const wings=abs(abs(lz).sub(court.walkZ)).sub(4.1).max(lx.add(6).abs().sub(17));
      const lodge=abs(abs(lz).sub(court.wingZ)).sub(5.6).max(lx.add(6).abs().sub(17));
      const fork=abs(lx.add(19)).sub(3.55).max(abs(abs(lz).sub(78)).sub(34));
      const verge=radius.sub(32).min(lane).min(crossWay).min(avenue).min(landing).min(wings).min(lodge).min(fork);
      const fringe=abs(dFdx(verge)).add(abs(dFdy(verge))).mul(.54).max(.055);
      const paved=spec===court.island?smoothstep(fringe,fringe.negate(),verge).mul(isTopBiome):float(0);
      const localSlope=mix(rockSlope,vec3(sodSlope.x.sub(lay.mul(.25)),0,sodSlope.y).mul(.54),grassMask.mul(paved.oneMinus()))
        .mul(paved.mul(-.55).add(1));
      const baseNormal=normalize(face);
      const tangential=localSlope.sub(baseNormal.mul(dot(localSlope,baseNormal)));
      const normal=normalize(baseNormal.add(tangential.mul(smoothstep(2.9,2.1,vKind))));
      const axis=varying(vec2(fr.t.xy),'vRockAxis');
      const worldNormal=vec3(axis.mul(normal.x).add(vec2(axis.y.negate(),axis.x).mul(normal.y)),normal.z);
      mat.normalNode=transformNormalToView(normalize(worldNormal));

      // Thin organic soil in broken seams, not a white contour tracing
      // the limits of every meadow. Keep the bare strata below the lip.
      const humus=isTopBiome.mul(smoothstep(.44,.84,vNy.add(nFine.mul(.12))))
        .mul(smoothstep(.6,5.4,vEdge.add(nMid.mul(2.3))));
      const soil=mix(vec3(.124,.087,.049),turfCol.mul(.94),smoothstep(-.21,.47,nMid.add(sod.sub(1).mul(.68))));
      let alb=mix(mix(rockCol,soil,humus.mul(.76)),turfCol,grassMask);

      if(spec===court.island){
        const span=(v:any)=>abs(dFdx(v)).add(abs(dFdy(v)));
        const offset=lz.div(1.2).floor().mul(1.2);
        const joint=stoneJoint(lx.add(offset),2.4,.021,span(lx)).max(stoneJoint(lz,1.2,.018,span(lz)));
        // Integrate both sides of each inlay over the pixel on
        // the ground. Widening the stripe with the footprint used to
        // turn a fine fillet into a full dark pixel at grazing angles.
        const band=(distance:any,half:number,bevel:number,footprint:any)=>{
          const w=footprint.max(bevel),d=abs(distance);
          return w.mul(.5).add(half).sub(d).div(w).clamp(0,1).min(float(2*half).div(w));
        };
        const pathSpan=span(verge);
        const edge=band(verge.add(1.47),.945,.37,pathSpan);
        const circuit=band(radius.sub(19),.79,.20,span(radius)).max(band(landing.add(4),.345,.27,span(landing)));
        const fillet=band(verge.add(3.16),.116,.122,pathSpan);
        const border=edge.max(circuit).max(fillet);
        const limestone=mix(vec3(.54,.445,.31),vec3(.61,.568,.456),smoothstep(-.53,.62,nMid));
        const course=mix(limestone,vec3(.055,.117,.139),border);
        const slab=course.mul(joint.mul(-.38).add(1)).mul(chips.mul(.37).add(bed.mul(.19)).add(1));
        alb=mix(alb,slab,paved);
      }
      // Stone wash follows the cut, including the outflow. A radius mask
      // paints the dry hillside and leaves grass on the submerged weir.
      if(spec.pool&&spec.cascade){
        const dx=lx.sub(spec.pool.localS),dz=lz.sub(spec.pool.localZ),fall=spec.cascade;
        const across=abs(dz.mul(fall.dirS).sub(dx.mul(fall.dirZ)));
        const along=dx.mul(fall.dirS).add(dz.mul(fall.dirZ));
        const inlet=smoothstep(-29,-41,along).mul(smoothstep(11,5,across));
        const near=smoothstep(48,36,length(vec2(dx,dz))).max(smoothstep(19,12,across).mul(smoothstep(0,26,along))).max(inlet);
        const height=ly.sub(varying(attribute('aStage','float'))).add(nFine.mul(.23)).add(chips.mul(.33));
        // Project gravel in the plane of the bed. The wall projection
        // degenerates to long stripes on almost horizontal rock.
        const shingle=grain(L.rock,vec2(lx.add(lz.mul(.42)),lz.sub(lx.mul(.42))).div(1.83));
        const gravelGrain=chips.mul(.61).add(shingle.mul(.82)).add(nMid.mul(.29)).add(.9).max(.21);
        const wet=mix(vec3(.102,.141,.113),vec3(.257,.202,.126),smoothstep(-.47,.56,nMid.add(chips.mul(.4))));
        const focus=bedFocus(vec2(sp.s,sp.z),C.uTime,height.negate().max(0),C.uSun,fr,length(cameraPosition.sub(positionWorld)));
        const gravel=mix(wet.mul(gravelGrain).mul(focus),rockCol,smoothstep(-.26,.55,height));
        const left=dz.mul(fall.dirS).sub(dx.mul(fall.dirZ)).negate();
        const moss=smoothstep(.15,.66,height).mul(smoothstep(-.3,.42,shingle.add(nMid).add(vNy.mul(.52))));
        const peat=mix(rockCol.mul(.39),turfCol.mul(.69),moss.mul(smoothstep(.32,.94,vNy)));
        const shade=smoothstep(-2,6,left).mul(smoothstep(21,36,along)).max(inlet.mul(.72));
        const shelf=mix(gravel,wet.mul(gravelGrain).mul(1.62),
          smoothstep(-.39,.12,height).mul(smoothstep(1.34,.19,height)));
        const wash=mix(shelf,peat,shade.mul(smoothstep(-.39,.44,height)));
        const rockFace=mix(rockCol.mul(.71),turfCol.mul(.63),
          smoothstep(.35,.97,vNy.add(nFine.mul(.24))).mul(smoothstep(-.5,.18,nMid.add(shingle.mul(.54)))));
        alb=mix(alb,rockFace,isTopBiome.mul(inlet).mul(smoothstep(6.7,2.4,height)));
        const exposed=shade.mul(smoothstep(4.2,1.9,height)).mul(smoothstep(14,6,left));
        alb=mix(alb,wash,isTopBiome.mul(near).mul(smoothstep(2.8,.45,height).max(exposed)));
        const sherd=mix(vec3(.145,.153,.141),vec3(.39,.333,.26),smoothstep(-.12,.49,height));
        const clast=sherd.mul(gravelGrain).mul(focus);
        alb=mix(alb,mix(clast,peat,shade.mul(.86).mul(smoothstep(-.48,.14,height))).mul(vEdge),step(1.9,vKind).mul(step(vKind,2.1)));
      }

      mat.colorNode = alb;
      mat.roughnessNode = paved.mul(-.27).add(.88);
      mat.metalnessNode = float(.02);

      const day: any = varying(C.shadowFn({ P: worldP, L: C.uSun }), 'vDaySky');
      const up = dot(nW, fr.up).mul(0.5).add(0.5);
      let bounce=ambient(day,up,C.uSunE,dot(fr.up,C.uSun));
      if(spec===court.island){
        const ray=vec3(...courtField.centre).sub(p);
        const area=courtField.radius**2;
        const irradiance=dot(n,normalize(ray)).max(0).mul(float(9*area).div(dot(ray,ray).add(7*area)));
        const flux=varying(irradiance,'vCoreBounce');
        bounce=bounce.add(vec3(.21,.92,.88).mul(flux));
      }
      mat.emissiveNode=alb.mul(bounce);

      const mesh = new THREE.Mesh(geo, mat);
      bound(geo);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // The two upland grasses share a bent blade and a distance envelope.
    {
      const parcels=buildIslandGrass(item);
      if(parcels.length){
        const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
        const p: any = positionGeometry, n: any = normalGeometry;
        const aTreeCol: any = attribute('aTreeCol', 'vec3');
        // The light camera and player camera must see the same plant.
        // Pull all five vertices to one anchor before dropping the bank.
        const anchor=attribute('aRoot','vec3'),site=applyIslandPose(anchor);
        const centre=C.bend(site.s,site.h,site.z);
        const size=length(plantEye.xyz.sub(centre)).mul(plantEye.w);
        const end=spec.pool?187:107;
        const fade=smoothstep(spec.pool?86:43,end,size);
        const sp=applyIslandPose(mix(p,anchor,fade));
        const flex=sp.h.sub(site.h).pow(2).mul(.003);
        const t=C.uTime.sub(flex.mul(1.5));
        const sway=heading(sp.s,sp.z,t).mul(blown(sp.s,sp.z,t)).mul(flex);
        const worldP=C.bend(sp.s.add(sway.x),sp.h,sp.z.add(sway.y));
        mat.setupPositionView=stripView;
        mat.positionNode = worldP;
        (mat as any).receivedShadowPositionNode = varying(worldP, 'vWorldTreeSky');

        const fr = C.frame(sp.s);
        const nW = normalize(fr.t.mul(n.x).add(fr.up.mul(n.y)).add(vec3(0, 0, 1).mul(n.z)));
        mat.normalNode = transformNormalToView(nW);

        const vCol: any = varying(aTreeCol, 'vSkyTreeCol');
        mat.colorNode = vCol;
        mat.roughnessNode = float(0.85);
        mat.metalnessNode = float(0.0);
        const day: any = varying(C.shadowFn({ P: worldP, L: C.uSun }), 'vDayTreeSky');
        const up = dot(nW, fr.up).mul(0.5).add(0.5);
        mat.emissiveNode = vCol.mul(ambient(day, up, C.uSunE, dot(fr.up,C.uSun)));

        for(const treeGeo of parcels){
          const mesh = new THREE.Mesh(treeGeo, mat);
          // A narrow leaf cannot cast in a two-metre sun texel. Keep
          // actual moving shadows on the bank, not on the whole ring.
          bound(treeGeo);
          mesh.name=spec.pool?'Spring sedges':'West meadow';
          mesh.layers.set(NEAR_CASTER);
          banks.push({mesh,end});
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          group.add(mesh);
        }
      }
    }

    // ---- 3. Field bodies and enclosed bearing ----
    for(const field of fieldBodies(spec)){
      const offset=field.centre;
      const skin=fieldSkin(field);
      skin.userData.coreOffset=offset;
      bound(skin,true);
      const coreMesh=new THREE.Mesh(skin,fieldMaterial(C,uPose,offset,spec.core?.tint==='cold'));
      coreMesh.name='Field null '+spec.id+(field.strand.length?' exterior':' vault');
      coreMesh.castShadow=true;
      group.add(coreMesh);
    }
    if (spec.core) {
      const geo = buildCoreAndVaultGeometry(spec);
      const [cx, cy, cz] = geo.userData.coreOffset as [number, number, number];
      const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
      const p: any = positionGeometry, n: any = normalGeometry;
      const aSpin: any = attribute('aSpin', 'vec2'), aAux: any = attribute('aAux', 'vec2');

      const ang = aSpin.x.mul(C.uTime);
      const ca = cos(ang), sa = sin(ang);
      // Bearings turn about fixed axes. A vertical wobble would close
      // the millimetre-scale working clearances and move the contact.
      const rx = p.x.mul(ca).sub(p.z.mul(sa));
      const rz = p.x.mul(sa).add(p.z.mul(ca));
      const lp = vec3(rx.add(cx), p.y.add(cy), rz.add(cz));
      const sp = applyIslandPose(lp);
      const worldP = C.bend(sp.s, sp.h, sp.z);
      mat.setupPositionView=stripView;
      mat.positionNode = worldP;
      (mat as any).receivedShadowPositionNode = varying(worldP, 'vWorldCore');

      const nx = n.x.mul(ca).sub(n.z.mul(sa));
      const nz = n.x.mul(sa).add(n.z.mul(ca));
      const fr = C.frame(sp.s);
      const nW = normalize(fr.t.mul(nx).add(fr.up.mul(n.y)).add(vec3(0, 0, 1).mul(nz)));
      mat.normalNode = transformNormalToView(nW);

      const glow: any = varying(aAux.x, 'vCoreGlow');
      const metal:any=varying(aAux.y,'vCoreMetal');
      // Work in the original cut, so rolling bands carry their wear.
      const local=varying(vec3(p),'vCoreCut');
      const grain=select(abs(n.y).greaterThan(.75),local.xz,
        vec2(select(abs(n.x).greaterThan(abs(n.z)),local.z,local.x),local.y));
      const [r,g,b]=C.means[L.rock];
      const tooth=dot(texture(C.ground,grain.mul(vec2(.47,.76))).depth(int(L.rock)).rgb
        .div(vec3(r,g,b)),vec3(.31,.55,.14)).clamp(.46,1.56).sub(1);
      const wear=mx_noise_float(local.mul(.53)).mul(.27).add(tooth.mul(.49));
      const worn=wear.add(.928);
      const oxide=mix(vec3(.049,.085,.093),vec3(.094,.169,.158),wear.mul(1.3).add(.56).clamp(0,1));
      const alb=mix(oxide,vec3(.304,.156,.056),metal).mul(worn);
      mat.colorNode = alb;
      mat.roughnessNode = mix(float(.73),float(.38),metal).sub(wear.mul(.29)).clamp(.21,.91);
      mat.metalnessNode = mix(float(.12),float(.66),metal).add(wear.mul(.18));

      // An eight-pole travelling field. It follows the rotating alloys
      // in chamber coordinates and reappears in the return shoes below.
      const pole=rz.atan(rx.add(.0001)).mul(8).sub(C.uTime.mul(1.31));
      const phase=varying(cos(pole).mul(.5).add(.5),'vPole');
      const pulse=phase.mul(.39).add(.76);
      const rim=abs(dot(normalize(cameraPosition.sub(positionWorld)),normalize(nW))).oneMinus();
      const gilt=vec3(.19,.107,.043).mul(rim.mul(rim)).mul(metal);

      const coreTint = spec.core.tint === 'cold'
        ? vec3(0.38, 0.86, 0.96)
        : vec3(1.0, 0.78, 0.42);
      const day: any = varying(C.shadowFn({ P: worldP, L: C.uSun }), 'vDayCore');
      const up = dot(nW, fr.up).mul(0.5).add(0.5);
      // Local diffuse return from the spindle, including the floor
      // below the rotors. The portal falls off along the same axis.
      const radial=vec3(rx,p.y,rz);
      const radius=length(radial).max(.05);
      const incident=abs(dot(normalize(vec3(nx,n.y,nz)),radial.div(radius)));
      const foot= smoothstep(spec.core.floorY,spec.core.floorY+1.2,p.y);
      const wall=smoothstep(spec.core.chamberRadius*.68,spec.core.chamberRadius,length(p.xz));
      const corner=foot.oneMinus().mul(wall).mul(.68).oneMinus();
      const fill=incident.mul(.86).add(.14).mul(float(1.8).div(radius.mul(radius).mul(.022).add(1))).mul(corner);
      const reflected=coreTint.mul(fill).mul(pulse).mul(1.29).add(vec3(.13,.19,.27));
      mat.emissiveNode=alb.mul(ambient(day,up,C.uSunE,dot(fr.up,C.uSun)).mul(.55)
        .add(reflected)).add(gilt)
        .add(coreTint.mul(glow).mul(pulse).mul(1.12));

      const mesh = new THREE.Mesh(geo, mat);
      mesh.name='Lift bearing '+spec.id;
      // Core vertices rotate around their local origin before translation.
      bound(geo,true);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // ---- 4. Hanging Condensation Lake (Cascade Island) ----
    if (spec.pool) {
      const geo=buildPoolGeometry(spec,item.localStrata[0].stratum);
      const mat=waterSurface();
      const p:any=positionGeometry, sp=applyIslandPose(p);
      const section:any=attribute('aPool','vec3');
      const travel:any=attribute('aTravel','vec4');
      const energy=blown(sp.s,sp.z,C.uTime);
      const reach=smoothstep(.01,.63,section.z).mul(smoothstep(spec.cascade!.run,55,section.x));
      const live=smoothstep(16,40,section.x).max(smoothstep(-31,-38,section.x)).mul(smoothstep(spec.cascade!.run,spec.cascade!.run-2,section.x)).mul(smoothstep(.02,.54,section.z));
      const lag=travel.x.sub(C.uTime),across=section.y;
      const a=lag.mul(1.82).add(across.mul(.74)),b=lag.mul(2.68).sub(across.mul(1.17));
      // Where the shelves crowd the surface, steepen the short train.
      // Use its actual slope for reflected light and breaking crests.
      const shoal=smoothstep(.03,.24,section.z).mul(smoothstep(1.27,.34,section.z));
      const air:any=attribute('aAir','float');
      const rapid=shoal.mul(smoothstep(.6,1.18,travel.y)).max(air).mul(live);
      const plume=varying(float(air),'vAir');
      const c=lag.mul(5.42).add(across.mul(2.79)).add(sin(b).mul(.52));
      const crest=sin(a).mul(.012).add(sin(b).mul(.007)).add(sin(c).mul(rapid).mul(.033));
      const dist=length(C.bend(sp.s,sp.h,sp.z).sub(cameraPosition));
      const impulse=C.wakeLift(vec2(sp.s,sp.z),dist,C.uTime,true);
      const dy=lift(vec2(sp.s,sp.z),C.uTime,energy).add(impulse).mul(reach).add(crest.mul(live));
      // Do not refract through a dry ledge as a crest recedes. Classify
      // the displaced interface against the same triangle as the ford.
      const flow=varying(vec3(section.xy,section.z.add(dy)),'vPoolFlow');
      const bubbles=entrainment(C.spectrum.noise,flow.y.mul(3.7),varying(float(lag.mul(1.65)),'vPacketTime'));
      const worldP=C.bend(sp.s,sp.h.add(dy),sp.z);
      mat.setupPositionView=stripView;
      mat.positionNode=worldP;
      (mat as any).receivedShadowPositionNode=varying(worldP,'vWorldPool');
      const q:any=varying(vec2(sp.s,sp.z),'vPoolStrip');
      const fr=C.frame(q.x),fall=spec.cascade!,t=float(C.uTime);
      const down=vec2(fall.dirS,fall.dirZ),side=vec2(-fall.dirZ,fall.dirS);
      const tangent=side.sub(down.mul(travel.w));
      const derivative=down.mul(cos(a).mul(.012*1.82).add(cos(b).mul(.007*2.68)).div(travel.y))
        .add(tangent.mul(cos(a).mul(.012*.74).sub(cos(b).mul(.007*1.17))));
      const ripple=down.mul(cos(b).mul(.52*2.68).add(5.42).div(travel.y))
        .add(tangent.mul(cos(b).mul(-.52*1.17).add(2.79))).mul(cos(c)).mul(rapid).mul(.033);
      const packetSlope=varying(derivative.add(ripple).mul(live).add(down.mul(travel.z)),'vPacketSlope');
      const waves=waveField(C.spectrum,q,t,varying(energy),varying(reach));
      const wake=C.wakeAt(q,length(positionWorld.sub(cameraPosition)),t,true);
      const turbulent=down.mul(bubbles.r).add(side.mul(bubbles.g)).mul(plume.mul(.29));
      const slope=waves.slope.add(wake).sub(packetSlope).add(turbulent);
      const n=normalize(fr.up.add(fr.t.mul(slope.x)).add(vec3(0,0,slope.y)));
      mat.normalNode=transformNormalToView(n);
      const up=fr.up, day=C.shadowFn({P:positionWorld,L:C.uSun}).mul(smoothstep(-.07,.15,dot(up,C.uSun)));
      const {ray,fres,cosv}=waterView(n,positionWorld.sub(cameraPosition),waves.spread);
      const sky=waterSky(ray,up,C.uSun,C.uSunE,day);
      const bank=mix(vec3(.21,.34,.26),vec3(1),smoothstep(.02,.49,dot(ray,up)));
      const light=column(flow.z,cosv,fres,float(.43));
      const deep=smoothstep(0,3.6,light.path);
      const body=mix(vec3(.025,.109,.105),vec3(.007,.045,.068),deep).mul(light.body);
      const breaking=varying(rapid.mul(smoothstep(.38,.97,sin(c))),'vBreak');
      const churn=plume.mul(smoothstep(.025,.84,bubbles.b.add(bubbles.a.mul(.71)).add(plume.mul(.12))));
      const froth=smoothstep(fall.run-3,fall.run,flow.x).mul(.28).add(breaking.mul(.24)).add(churn.mul(.74)).min(.96);
      mat.outputNode=waterHighlights(n,up,flow.z);
      mat.colorNode=mix(body,vec3(.64,.76,.71),froth);
      mat.roughnessNode=waves.roughness.add(froth.mul(.32));
      const diffuse=ambient(day,float(1),C.uSunE);
      mat.emissiveNode=mix(body,vec3(.56,.71,.69),froth).mul(diffuse).mul(.67)
        .add(sky.mul(bank).mul(light.mirror).mul(select(frontFacing,1,.04)));
      // Extinction along the sight line, not the vertical depth. A slant
      // view into the basin has a longer path even at night.
      const surface=light.alpha.add(froth).min(.98);
      const below=mix(.86,.055,smoothstep(.62,.76,cosv));
      mat.opacityNode=select(frontFacing,surface,below).mul(smoothstep(0,.045,flow.z));
      mat.maskNode=flow.z.greaterThan(.001);
      const mesh=new THREE.Mesh(geo,mat);
      bound(geo);
      const distant=farSurface(mat);
      pools.push(eye=>{
        mesh.material=geo.boundingSphere!.distanceToPoint(eye)<REFRACTION_RANGE?mat:distant;
      });
      mesh.receiveShadow=true;
      mesh.renderOrder=2;
      group.add(mesh);
    }

    // ---- 5. Free fall from the outlet ----
    if (spec.cascade) {
      const geo = buildCascadeGeometry(spec);
      const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      const p: any = positionGeometry;
      mat.forceSinglePass=true;
      const parcel:any=attribute('aParcel','vec4');
      const f=spec.cascade,u=parcel.x,age=u.mul(fallPath(spec).duration);
      // Neighbouring parcels were released at different times. Give
      // those variations inertia, then let the wind separate the jets.
      const released=C.uTime.sub(age);
      const gust=sin(released.mul(3.4).add(parcel.w.mul(.96))).mul(.68)
        .add(sin(released.mul(6.63).add(parcel.y)).mul(.32));
      const breakup=sin(released.mul(15.8).add(parcel.w.mul(1.23))).mul(u);
      const run=gust.mul(u).mul(2.03).add(breakup.mul(.78));
      const cross=sin(released.mul(6.1).add(parcel.y)).mul(u).mul(.85).add(breakup.mul(.6));
      const lp=vec3(p.x.add(C.uCascade.z.mul(u).mul(u)).add(run.mul(f.dirS)).sub(cross.mul(f.dirZ)),
        p.y,p.z.add(C.uCascade.w.mul(u).mul(u)).add(run.mul(f.dirZ)).add(cross.mul(f.dirS)));
      const sp=applyIslandPose(lp);
      mat.setupPositionView=stripView;
      mat.positionNode=C.bend(sp.s,sp.h,sp.z);
      const flight:any=varying(u,'vFlight'),edge:any=varying(parcel.z,'vJetEdge');
      const airJet=entrainment(C.spectrum.noise,varying(parcel.w.add(parcel.z.mul(.14))),varying(float(released)));
      const rough:any=varying(gust.add(breakup.mul(.46)),'vJetRough').mul(.41).add(airJet.r.mul(.83));
      const broken=smoothstep(.025,.34,flight);
      const scatter=smoothstep(.15,1,flight);
      const density=smoothstep(1,.03,abs(edge).add(airJet.g.mul(.23))).mul(rough.mul(.49).add(.43).clamp(.005,.88))
        .mul(scatter.mul(-.54).add(1));
      const mist=smoothstep(.62,1,flight);
      const air=smoothstep(.003,.105,flight).mul(rough.mul(.19).add(.81));
      const col=mix(vec3(.083,.205,.194),vec3(.79,.873,.892),air);
      const day:any=varying(C.shadowFn({P:mat.positionNode,L:C.uSun}).mul(smoothstep(-.08,.19,dot(C.frame(sp.s).up,C.uSun))),'vFallLight');
      mat.colorNode=col.mul(day.mul(.77).add(.115)).mul(C.uSunE.mul(.2));
      mat.opacityNode=mix(float(.83),density,broken).mul(mist.mul(-.39).add(1));

      const mesh = new THREE.Mesh(geo, mat);
      // Maximum drift is hypot(26, .73*26*.72) plus parcel spread.
      bound(geo);
      geo.boundingSphere!.radius+=34;
      mesh.renderOrder = 3;
      group.add(mesh);
      group.add(impactSpray(spec,C));
    }

    scene.add(group);
    handles.push({ spec, group, uPose });
  }

  return {
    handles,blocks,
    selectView(eye:THREE.Vector3,fov:number){
      for(const select of pools)select(eye);
      // Use distance to the nearest possible root, not the island centre.
      const lens=Math.tan(fov*Math.PI/360);
      plantEye.value.set(eye.x,eye.y,eye.z,lens);
      for(const {mesh,end} of banks)mesh.visible=mesh.geometry.boundingSphere!.distanceToPoint(eye)*lens<end;
    },
    syncPoses() {
      for (const h of handles) {
        const p = h.spec.anchorPose;
        h.uPose.value.set(p.s, p.h + h.spec.dropOffset, p.z, p.yaw);
        for(const m of h.group.children){
          if(m instanceof THREE.Mesh&&m.frustumCulled&&m.name!=='Impact spray'){
            const c=m.geometry.userData.centre??new THREE.Vector3();
            m.geometry.boundingSphere.center.set(...stripToWorld(p.s+c.x,p.h+h.spec.dropOffset+c.y,p.z+c.z));
          }
        }
      }
    },
  };
}
