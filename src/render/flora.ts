// Bellcaps form small families in wet, sheltered places. A fruiting
// body remains on the same root from the far rim to the touch of a hand.
import * as THREE from 'three/webgpu';
import { Fn, attribute, vec2, vec3, float, sin, cos, varying, uniform, normalize, transformNormalToView,
  mix, smoothstep, positionGeometry, normalGeometry, select, uv, texture, int, cameraPosition,
  length, dFdx, dFdy } from 'three/tsl';
import { ambient } from './light.ts';
import { visibleInstances } from './visible.ts';
import { BellHull } from '../ring/bell-hull.ts';
import { bellBands, bellCuts } from './bellcap.ts';
import {stripView, CAP, GILLS, WEATHER, RIND, FISSURE_LAYER, reliefNormal } from './surfaces.ts';
import { CIRC, HW, DX, NX, NZ } from '../ring/const.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { regionAt } from '../ring/regions.ts';
import { rainShadow } from '../ring/rain-shadow.ts';
import { hash, fbm } from '../ring/noise.ts';

export interface FloraCtx {
  bend:(s:any,h:any,z:any)=>any; frame:(s:any)=>{t:any;up:any}; shadowFn:any;
  uSun:any; uSunE:any; uTime:any; layer:number; surfaces:THREE.DataArrayTexture;
}

export function createBellcaps(scene: THREE.Scene, world: WorldData, forest: (s: number, z: number) => number, detailAt: (s: number, z: number) => number, allow: (s: number, z: number, rnd: number) => boolean, C: FloraCtx) {
  // groups in the Old Forest, a few in wet hollows elsewhere: a parent and its smaller ring
  const list: number[][] = [];
  const CELL = 60, NC = CIRC / CELL, NR = Math.floor(2 * HW / CELL);
  for (let cy = 1; cy < NR - 1; cy++) for (let cx = 0; cx < NC; cx++) {
    const h1 = hash(cx, cy, 901), h2 = hash(cx, cy, 902);
    const s = (cx + (h1 & 0xFFFF) / 65536) * CELL, z = -HW + (cy + (h1 >>> 16) / 65536) * CELL;
    if(rainShadow(s,z)>.52)continue;
    const R = regionAt(s + 420 * fbm(s, z, 24, 3, 7));
    const f = forest(s, z), h = sampleField(world.height, s, z), w = sampleField(world.water, s, z);
    if (w > h - 0.5 || h < 3) continue;
    const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
    const p = (R.name === 'Cedar Vale' ? 0.27 * Math.max(0, f - 0.31) : 0) + (flow > 7 && f > 0.3 ? 0.012 : 0);   // under the forest, not on open ground
    if ((h2 & 0xFFFF) / 65536 > p) continue;
    const sl = Math.abs(sampleField(world.height, s + 8, z) - sampleField(world.height, s - 8, z)) / 16 + Math.abs(sampleField(world.height, s, z + 8) - sampleField(world.height, s, z - 8)) / 16;
    if (sl > 0.45 || !allow(s, z, 0.5)) continue;
    const r = (k: number) => (hash(cx, cy, 910 + k) & 0xFFFF) / 65536;
    const big = 15 + 15 * r(0) * r(1);
    list.push([s, z, big, r(2), r(3)]);
    const kids = 2 + Math.floor(r(4) * 4);
    for (let k = 0; k < kids; k++) {
      const a = r(5 + k) * 6.283, d = big * (0.45 + 0.4 * r(10 + k));
      const ks = s + Math.cos(a) * d, kz = z + Math.sin(a) * d;
      if (Math.abs(kz) > HW - 30 || sampleField(world.water, ks, kz) > sampleField(world.height, ks, kz) - 0.3 || !allow(ks, kz, 0.5)) continue;
      list.push([ks, kz, 2.5 + 5 * r(20 + k), r(2), r(30 + k)]);
    }
  }
  const n=list.length,[geo,...cuts]=bellCuts();
  const all = new Float32Array(n * 4), all2 = new Float32Array(n * 4);
  list.forEach(([s, z, size, tint, rr], i) => {
    const h = sampleField(world.height, s, z) + detailAt(s, z);
    const sl = Math.hypot(sampleField(world.height, s + 4, z) - sampleField(world.height, s - 4, z), sampleField(world.height, s, z + 4) - sampleField(world.height, s, z - 4)) / 8;
    all.set([((s % CIRC) + CIRC) % CIRC, z, h - 0.3 - sl * size * 0.15, size], i * 4);
    // heading, cap width, colour, lean
    all2.set([rr * 6.283, 0.85 + 0.45 * ((rr * 7.3) % 1), tint, (rr * 13.7) % 1], i * 4);
  });
  // Reuse a stable cut, independent of the current lens or shadow LOD.
  const hulls=new Map<number,BellHull>();
  function hull(i:number){
    const cached=hulls.get(i);
    if(cached)return cached;
    const g=cuts[1],j=4*i;
    const shell=new BellHull(all[j],all[j+1],all[j+2],all[j+3],all2[j],all2[j+1],(all2[j+3]-.5)*.22,
      g.attributes.position.array,g.index!.array,g.attributes.panel.array);
    // Bound retained triangle grids during long flights through the wood.
    if(hulls.size>=48)hulls.delete(hulls.keys().next().value!);
    hulls.set(i,shell);
    return shell;
  }
  geo.setAttribute('bi',new THREE.InstancedBufferAttribute(all,4));
  geo.setAttribute('bj',new THREE.InstancedBufferAttribute(all2,4));
  geo.instanceCount=n;

  const m=new THREE.MeshStandardNodeMaterial();
  const bi=attribute('bi','vec4'),bj=attribute('bj','vec4'),panel=attribute('panel','vec2');
  const rest=attribute('rest','vec4'),coarse=attribute('smoothBell','vec4');
  const centre=C.bend(bi.x,bi.z.add(bi.w.mul(.45)),bi.y),zoom=uniform(1);
  const relative=length(centre.sub(cameraPosition)).div(bi.w.mul(panel.y.max(1)).mul(zoom));
  const refine=Fn((builder:any)=>builder.material?.isShadowPassMaterial?float(1):smoothstep(.62,1,relative).oneMinus())();
  const p=mix(rest.xyz,positionGeometry,refine);
  const nrm=mix(coarse.xyz,normalGeometry,refine);
  const cut=varying(mix(vec2(rest.w,coarse.w),uv(),refine),'vBellCut');
  const ca=cos(bj.x),sa=sin(bj.x);
  const width=mix(1,bj.y,smoothstep(.487,.637,p.y));
  const lean=bj.w.sub(.5).mul(.22);
  const lx=p.x.mul(width).add(p.y.mul(p.y).mul(lean)),lz=p.z.mul(width);
  const ds=ca.mul(lx).sub(sa.mul(lz)).mul(bi.w),dz=sa.mul(lx).add(ca.mul(lz)).mul(bi.w);
  const pos=C.bend(bi.x.add(ds),bi.z.add(p.y.mul(bi.w)),bi.y.add(dz));
  m.setupPositionView=stripView;
  m.positionNode=pos;
  (m as any).receivedShadowPositionNode=varying(pos,'vWorldBc');
  const fr=C.frame(bi.x);
  const nx=nrm.x.div(width),nz=nrm.z.div(width);
  const ny=nrm.y.sub(nx.mul(p.y).mul(lean).mul(2));
  const nW=normalize(varying(fr.t.mul(ca.mul(nx).sub(sa.mul(nz))).add(fr.up.mul(ny))
    .add(vec3(0,0,sa.mul(nx).add(ca.mul(nz)))),'vBellNormal'));

  const region=varying(panel.x,'vBellPart'),stalk=region.lessThan(.5),hat=region.greaterThan(1.5);
  const gills=stalk.or(hat).not(),height=varying(p.y,'vBellHeight');
  const q=varying(vec3(lx,p.y,lz).mul(bi.w),'vBellPosition');
  // Rotate the entire veil around the crown rather than wrapping the
  // angle in a fragment. The last fragments meet without a line or pole.
  const turn=bj.x.mul(3.47),c=cos(turn),s=sin(turn);
  const dx=cut.x.sub(.5),dy=cut.y.sub(.5);
  const disc=vec2(dx.mul(c).sub(dy.mul(s)),dx.mul(s).add(dy.mul(c))).add(.5);
  const coord=select(hat,disc,cut.add(vec2(bj.w,0)));
  const skin=texture(C.surfaces,coord).depth(int(select(hat,CAP,GILLS)));
  const uv0=vec2(q.x.add(q.y.mul(.61)),q.z.sub(q.y.mul(.87))).add(bi.xy.mul(.219));
  const bloom=texture(C.surfaces,uv0.mul(.157)).depth(int(WEATHER));
  // Fine scales at hand distance. Close the repeats around the stalk
  // and follow the veil back on itself at the lip of the collar.
  const turnCount=bi.w.mul(.128).ceil();
  const poreUV=select(stalk,vec2(cut.x.mul(turnCount),cut.y.mul(bi.w).mul(1.47)),coord.mul(bi.w.mul(1.83)));
  const pin=texture(C.surfaces,poreUV).depth(int(select(stalk,RIND,FISSURE_LAYER)));
  const value=skin.b.sub(.5),dew=bloom.r.sub(.5),speck=pin.b.sub(.5);
  const veins=value.mul(1.29).add(speck.mul(.89)).add(dew.mul(.24)).add(1).clamp(.35,1.79);
  const stem=mix(vec3(.135,.071,.029),vec3(.446,.339,.207),
    smoothstep(-.03,.24,height.add(dew.mul(.13)).add(value.mul(.06))))
    .mul(veins).mul(smoothstep(.48,.658,height).mul(-.38).add(1));
  const radial=length(cut.sub(.5)).mul(1/.468);
  const ochre=vec3(.406,.214,.083),rust=vec3(.323,.091,.036),smoke=vec3(.216,.151,.207);
  const base=mix(mix(ochre,rust,smoothstep(.28,.65,bj.z)),smoke,smoothstep(.7,.9,bj.z));
  const thin=smoothstep(.63,1.04,radial.add(value.mul(.086)).add(dew.mul(.11)));
  const pale=smoothstep(.18,.44,value.sub(dew.mul(.15))).mul(smoothstep(.57,.91,radial).oneMinus());
  const blush=mix(base,vec3(.584,.394,.208),thin.mul(.612));
  const cap=mix(blush.mul(veins).mul(dew.mul(.49).add(radial.mul(.25)).add(.803)),
    vec3(.628,.5,.326).mul(speck.mul(.41).add(1)),pale.mul(.877));
  const plates=smoothstep(-.179,.307,value);
  const blade=mix(vec3(.186,.103,.054),vec3(.433,.292,.161),plates)
    .mul(dew.mul(.407).add(speck.mul(.6)).add(.82).add(cut.y.mul(.58)));
  const col=select(stalk,stem,select(hat,cap,blade));
  m.colorNode=Fn((builder:any)=>{
    if(builder.material?.isShadowPassMaterial)return vec3(1);
    skin.toConst();bloom.toConst();pin.toConst();
    return col;
  })();
  const tilt=skin.rg.sub(.5).mul(select(hat,1.21,1.72)).add(pin.rg.sub(.5).mul(select(stalk,1.22,.72)));
  m.normalNode=reliefNormal(dFdx(coord),dFdy(coord),tilt,transformNormalToView(nW));
  m.roughnessNode=select(hat,dew.mul(.276).add(.61).add(pale.mul(.186)),.861);
  m.metalnessNode=float(0);

  const day:any=varying(C.shadowFn({P:C.bend(bi.x,bi.z.add(bi.w),bi.y),L:C.uSun}),'vDayBc');
  const up=varying(ny.mul(.5).add(.5),'vBellUp').clamp(0,1);
  const night=float(1).sub(day);
  const breathe=sin(C.uTime.mul(.4).add(bi.x.mul(.01))).mul(.15).add(.85);
  const light=plates.mul(.81).add(.19);
  const glow=vec3(.22,1,.55).mul(light).mul(smoothstep(.02,.49,cut.y).mul(-.63).add(1))
    .mul(night).mul(breathe).mul(.089);
  // Tap the stem and the pulse travels to its own rim and the family
  // round about. The ordinary glow fades in daylight, the pulse does not.
  const tapped=uniform(new THREE.Vector3(0,0,-100));
  const ds0=bi.x.sub(tapped.x).abs();
  const radius=length(vec2(ds0.min(float(CIRC).sub(ds0)),bi.y.sub(tapped.y)));
  const age=C.uTime.sub(tapped.z).sub(radius.mul(.145)).sub(height.mul(.72));
  const flash=smoothstep(0,.34,age).mul(smoothstep(.5,3.7,age).oneMinus()).mul(smoothstep(12,36,radius).oneMinus());
  const transmitted=vec3(.071,.034,.011).mul(day).mul(light).mul(smoothstep(.16,.49,cut.y));
  const spill=vec3(.1,.45,.25).mul(smoothstep(.33,.65,height)).mul(night).mul(.041);
  m.emissiveNode=col.mul(ambient(day,up,C.uSunE))
    .add(vec3(.027,.328,.162).mul(flash).mul(select(stalk,light.mul(.37).add(.09),light)))
    .add(select(gills,glow.add(transmitted),select(stalk,spill,vec3(0))));

  const visible=visibleInstances(scene,geo,m,C.layer,'bi','bj',{cuts,bands:bellBands,caster:cuts[0]},'column');
  visible.populate();
  function trim(eye:THREE.Frustum|null,column:THREE.Frustum,mid:THREE.Frustum|undefined,cam:THREE.Vector3,fov:number){
    zoom.value=Math.min(3.6,Math.max(1,.56/Math.tan(fov*Math.PI/360)));
    visible.trim(eye,column,cam,mid,zoom.value);
  }
  return { count:n,list,hull,trim,tap(s:number,z:number){tapped.value.set(s,z,C.uTime.value);} };
}
