import { blown, heading } from './wind.ts';
import { cinder, glade } from '../ring/habitats.ts';
import { rainShadow } from '../ring/rain-shadow.ts';
// The survey owns sites and growth form. These are the nearby branching skeletons.
import * as THREE from 'three/webgpu';
import {WALK,BANK,RIDGE,broadleaf,conifer,bush,foliageLayers} from './tree-model.ts';
import {alderSeed,oakSeed,spruceSeed,projections} from './branching.ts';
import {RIND} from './surfaces.ts';
import { attribute, uniformArray, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, smoothstep, length, positionGeometry, normalGeometry, cross, Fn, If, int, dFdx, dFdy, vec2, dot, texture, select, positionWorld, cameraPosition } from 'three/tsl';
import { visibleInstances } from './visible.ts';
import { ambient } from './light.ts';
import { CIRC, HW, R, DX, NX, NZ } from '../ring/const.ts';
import { sampleField, type WorldData } from '../ring/data.ts';
import { regionAt } from '../ring/regions.ts';
import { fbm, hash, mulberry } from '../ring/noise.ts';

import type { Stratum } from '../ring/strata.ts';
import { surveyStands, treeForm, profile, forms, range2, trunk, ALDER, FIR } from '../ring/stands.ts';
import { distantCrowns, standTint } from './crowns.ts';
import type { Village } from '../ring/villages.ts';
import { forestSampler } from '../ring/forest.ts';


// The branch prints are cut-outs; the near folded leaves use the fifth layer. Leaf value and its two local
// slopes are pre-multiplied before filtering, just like the whole crowns.
function foliageTextures(crowns:Uint8ClampedArray) {
  const S=256,layers=foliageLayers+projections*forms.length,data=new Uint8Array(S*S*4*layers);
  const cv=new OffscreenCanvas(S,S),cx=cv.getContext('2d',{willReadFrequently:true})!;
  const r=mulberry(5031);
  const gray=(v:number)=>'rgb('+Math.round(v*255)+',0,0)';
  function stem(x:number,y:number,u:number,v:number,w:number,shade:number){
    cx.beginPath();cx.moveTo(x,y);cx.lineTo(u,v);
    cx.lineWidth=w;cx.strokeStyle=gray(shade);cx.stroke();
  }
  function leaf(x:number,y:number,a:number,len:number,w:number,shade:number){
    cx.save();cx.translate(x,y);cx.rotate(a);
    const curl=w*(r()-.5);
    for(const k of [-1,1]){
      cx.beginPath();cx.moveTo(0,0);
      cx.bezierCurveTo(len*.23,k*w,len*.64,k*w*.58+curl,len,curl);
      cx.quadraticCurveTo(len*.57,curl*.33,0,0);
      cx.fillStyle=gray(shade*(k<0?.82:1));cx.fill();
    }
    if(len>12){
      stem(0,0,len*.85,curl*.73,.73,shade*.67);
      for(let j=0;j<5;j++){
        const f=(1+j)/7;
        stem(len*f,curl*f,len*(f+.175),curl*f+w*.34*(j%2?1:-1),.47,shade*1.13);
      }
    }
    cx.restore();
  }
  function spray(x:number,y:number,a:number,len:number,w:number,brightness:number,tiny=false){
    const dx=len*Math.cos(a),dy=len*Math.sin(a);
    stem(x,y,x+dx,y+dy,tiny?.83:1.26,.385);
    for(let j=0;j<13;j++){
      const t=j/13,u=x+t*dx,v=y+t*dy;
      const angle=a+(j%2?1:-1)*(.56+.53*r());
      const l=w*(.72+.46*r())*(1-.31*t);
      leaf(u,v,angle,l,.5*l,brightness*(.55+.66*r()+.21*t));
    }
  }
  function feather(x:number,y:number,u:number,v:number,height:number,light:number){
    const a=Math.atan2(v-y,u-x),n=Math.ceil(Math.hypot(u-x,v-y)/2.88);
    stem(x,y,u,v,1.95,.294);
    for(let j=0;j<n;j++){
      const t=j/n;
      for(const side of [-1,1]){
        const angle=a+side*(.55+.78*r()),size=height*(.72+.52*r())*(1-.47*t);
        const p=x+(u-x)*t,q=y+(v-y)*t;
        stem(p,q,p+Math.cos(angle)*size,q+Math.sin(angle)*size,1.39,light*(.39+.53*r()+.31*t));
      }
    }
  }
  for(let layer=0;layer<4;layer++){
    cx.clearRect(0,0,S,S);
    if(layer===0){
      for(let i=0;i<9;i++){
        const a=i*2.4+.43*r(),span=62+38*r(),tone=.52+.49*r();
        spray(128,128,a,span,17+6*r(),tone);
        const length=.54*span;
        spray(128+length*Math.cos(a),128+length*Math.sin(a),a+(i%2?1:-1)*.93,33+22*r(),13+7*r(),tone*.97);
      }
    }else if(layer===1){
      feather(4,128,242,134,21,.85);
      for(let i=0;i<9;i++){
        const x=18+i*19;
        feather(x,128+x*.026,x+49+r()*19,128+(i%2?1:-1)*(35+r()*54),18+r()*9,.69+.27*r());
      }
    }else if(layer===2){
      for(let i=0;i<34;i++){
        const a=i*2.4,radius=Math.sqrt(i/34)*(69+17*r());
        const x=128+Math.cos(a)*radius,y=128+Math.sin(a)*radius;
        stem(128,128,x,y,1.07,.421);
        const tone=.381+.452*r()+.152*radius/80;
        for(let j=0;j<3;j++)spray(x,y,a+2.09*j+.56*r(),16+16*r(),8+6*r(),tone,true);
      }
    }else{
      // One whole fir bough, seen along the midrib. Do not paint a
      // whole tier of the tree and repeat it like a stack of skirts.
      feather(1,128,247,128,19,.62);
      for(let j=0;j<17;j++){
        const t=j/17,x=t*217,side=j%2?1:-1;
        const reach=(.55+.67*r())*(96-76*t*t),y=128+side*reach;
        const end=x+24+18*r(),tone=.52+.43*r()+.19*t;
        feather(x,128,end,y,13+6*r(),tone);
        for(let k=0;k<3;k++){
          const u=.14+k*.227;
          feather(x+(end-x)*u,128+u*side*reach,x+(end-x)*u+11+14*r(),128+(u+.24)*side*reach,11+k*1.42,tone*(1.08+.123*k));
        }
      }
    }
    const px=cx.getImageData(0,0,S,S).data,o=layer*S*S*4;
    for(let j=0;j<S*S;j++){
      const a=px[4*j+3]/255,k=o+4*j;
      data[k]=Math.round(px[4*j]*a);data[k+3]=px[4*j+3];
      const dx=(px[4*j+4]??0)-(px[4*j-4]??0),dy=(px[4*(j+S)]??0)-(px[4*(j-S)]??0);
      data[k+1]=Math.round((127+dx*.43)*a);
      data[k+2]=Math.round((127+dy*.43)*a);
    }
  }
  // The outline and fold are geometry. Only the small-scale rib and
  // herringbone venation belong to the surface.
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const k=4*((foliageLayers-1)*S*S+y*S+x),v=y-S*.5;
    const vein=Math.cos(.27*x-.19*Math.abs(v));
    data[k]=165+31*Math.exp(-.19*v*v)+9*vein;
    data[k+1]=127+7*vein;data[k+2]=127+Math.sign(v)*(12+4*vein);data[k+3]=255;
  }
  if(crowns.length!==(layers-foliageLayers)*S*S*4)throw Error('Rebuild the crown prints with the stand survey');
  data.set(crowns,foliageLayers*S*S*4);
  const t=new THREE.DataArrayTexture(data,S,S,layers);
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
  t.needsUpdate=true;
  return t;
}

export interface TreeCtx {
  prints:Uint8ClampedArray; bark:THREE.DataArrayTexture;
  bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any };
  shadowFn: any; uSun: any; uSunE: any; uTime: any; uCamS: any;
  /** render layers: detailed near models, cheap distance models (see shadows.ts) */
  layers: { near: number; far: number };
}

const RB=128, REFRESH=20;
export function createTrees(scene: THREE.Scene, world: WorldData, forest: Uint8Array, villages: Village[], detailAt: (s: number, z: number) => number, allow: (s: number, z: number, rnd: number) => boolean, C: TreeCtx, beds:Stratum[], ground:Uint8Array) {
  const fol = foliageTextures(C.prints);
  const shape=uniformArray(forms.map(q=>new THREE.Vector4(q.y,q.f,q.b,0)),'vec4');
  const paint=uniformArray(forms.map(q=>new THREE.Vector3(...q.leaf)),'vec3');
  function surface(shrub:boolean,evergreen:boolean){
    const m=new THREE.MeshLambertNodeMaterial({side:THREE.DoubleSide});
    const ti = attribute('ti', 'vec4'), tj = attribute('tj', 'vec4');   // ti: s, z, h, height | tj: heading, width, tint, growth form
    const p = positionGeometry, n = normalGeometry;
    const ca = cos(tj.x), sa = sin(tj.x);
    // sway: the crown moves, the base stays
    const flex = p.y.mul(p.y);
    const flutter=sin(C.uTime.mul(2.61).add(ti.y.mul(.73)).add(p.x.mul(7)).sub(p.z.mul(4)));
    const windTime=C.uTime.sub(flex.mul(shrub?.08:.31));
    const ds=ti.x.sub(C.uCamS.x).abs(),range=length(vec2(ds.min(float(CIRC).sub(ds)),ti.y.sub(C.uCamS.y)));
    const sway=blown(ti.x,ti.y,windTime).sub(.18).mul(shrub?.084:.031)
      .add(flutter.mul(shrub?.013:.003)).mul(flex).mul(smoothstep(485,175,range)).mul(heading(ti.x,ti.y,windTime));
    const habit=(shape as any).element(tj.w.toInt());
    const a=shrub?float(0):habit.x.add(tj.z.sub(.5).mul(.124));
    // A crowded tree loses its low branches. A windward crown grows
    // sideways after it has cleared the trunk. Moving all the vertices
    // of a joint together keeps bark, bough and leaf connected.
    const y=p.y.clamp(0,1);
    const vc=attribute('vcol','vec3');
    const uvc=attribute('uvc','vec4');
    const isLeaf=uvc.z.greaterThan(.5);
    const grown=uvc.w.oneMinus().mul(evergreen?smoothstep(0,.17,y):smoothstep(.01,.286,y));
    const ly=p.y.add(a.mul(grown).mul(y.oneMinus()));
    const bend=shrub?float(0):habit.z.mul(tj.z.mul(.46).add(.77));
    const spread=shrub?float(1):habit.y.mul(y).add(1);
    const skew=shrub?float(0):sin(tj.x.mul(7).add(p.y.mul(8))).mul(.17).mul(grown);
    const lx=p.x.mul(tj.y).mul(spread.add(skew)).add(ly.mul(bend));
    const lz=p.z.mul(tj.y).mul(spread.sub(skew));
    // Only small undergrowth changes scale. Use the player camera even in the shadow pass.
    let scale: any = ti.w;
    if (shrub) {
      const dist=range;
      const end=RB-REFRESH;
      scale = ti.w.mul(float(1).sub(smoothstep(end-38, end, dist)));
    }
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(sway.x).mul(scale), dZ = sa.mul(lx).add(ca.mul(lz)).add(sway.y).mul(scale), dH = ly.mul(scale);
    m.positionNode = C.bend(ti.x.add(dS), ti.z.add(dH), ti.y.add(dZ));
    (m as any).receivedShadowPositionNode = varying(C.bend(ti.x.add(dS), ti.z.add(dH), ti.y.add(dZ)), 'vWorldTr');
    const fr = C.frame(ti.x);
    const ny: any=n.y.mul(spread.mul(tj.y)).sub(n.x.mul(bend));
    const nS = normalize(vec3(ca.mul(n.x).sub(sa.mul(n.z)),ny,sa.mul(n.x).add(ca.mul(n.z))));
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    const tint0=mix(vec3(.84,.94,.85),vec3(1.18,1.08,.96),tj.z);
    const dye=shrub?vec3(1):(paint as any).element(tj.w.toInt());
    const leaves=standTint(ti.x,ti.y,evergreen?.4:1).mul(tint0).mul(dye);
    const bark=mix(vec3(.8,.74,.68),vec3(1.19,1.16,1.08),tj.z);
    const col=varying(vc.mul(select(isLeaf,leaves,bark)),'treeColour');
    // Turning a leaf edge-on should filter its width, not spend four
    // samples reconstructing a twig which is now narrower than a pixel.
    const ft=texture(fol,uvc.xy).depth(uvc.z.sub(1).max(0).round().toInt());
    const dCam=length(positionWorld.sub(cameraPosition));
    (m as any).maskNode=isLeaf.not().or(ft.a.greaterThan(mix(.494,.215,smoothstep(27,130,dCam))));

    // Filter the fine leaf and the whole spray independently. A single
    // channel set then carries the slopes and value of leaf OR bark.
    const barkUV=varying(vec2(uvc.x.add(tj.z).add(uvc.y.mul(.19)),
      uvc.y.mul(ti.w).mul(evergreen?.218:.26).add(tj.x)),'stemUV');
    const finish=Fn(()=>{
      const dx=dFdx(barkUV).toVar(),dy=dFdy(barkUV).toVar();
      const detail=vec3(ft.gb.div(ft.a.max(.26)).sub(.5).mul(.57),ft.r.div(ft.a.max(.26)).mul(1.414)).toVar();
      If(isLeaf.not(),()=>{
        const grain=texture(C.bark,barkUV).grad(dx,dy).depth(int(RIND)).rgb.sub(.5).toVar();
        // Only a walker can resolve the small scales lifting at the edge.
        If(dCam.lessThan(13),()=>{
          const scale=vec2(4,6.312);
          const chips=texture(C.bark,barkUV.mul(scale)).grad(dx.mul(scale),dy.mul(scale)).depth(int(RIND));
          grain.addAssign(chips.rgb.sub(.5).mul(smoothstep(13,4,dCam)).mul(.63));
        });
        detail.assign(vec3(grain.rg.mul(1.47),grain.b.mul(1.94).add(1).clamp(.27,1.91)));
      });
      return detail;
    })().toVar();
    const normal=varying(vec3(nW),'stemNormal'),sky=varying(vec3(fr.up),'stemUp');
    const side=cross(sky,normal);
    const grain=normal.add(side.mul(finish.x)).add(cross(normal,side).mul(finish.y));
    m.normalNode=transformNormalToView(normalize(grain));
    const soil=shrub?float(0):smoothstep(.133,.014,y).mul(select(isLeaf,0,1));
    const damp=varying(soil.mul(tj.z.mul(.65).add(.41)),'dampRoot');
    const moss=vec3(.71,1.17,.49).sub(1).mul(damp).mul(smoothstep(.49,1.3,finish.z));
    const colour=col.mul(moss.add(1)).mul(finish.z);
    m.colorNode=Fn((builder:any)=>builder.material?.isShadowPassMaterial?vec3(1):colour)();
    const day:any=varying(C.shadowFn({P:C.bend(ti.x,ti.z.add(3),ti.y),L:C.uSun}),'vDayTr');
    const through=varying(dot(nW,fr.up).mul(.375).add(.625),'leafUp');
    const glow=vec3(.069,.101,.032).mul(through).mul(day);
    m.emissiveNode=colour.mul(ambient(day,through,C.uSunE,varying(dot(fr.up,C.uSun),'vSunHeight')).add(glow));
    return m;
  }

  // Three materials cover all cuts. Batches only differ in the branches
  // and the instance buffer. Across a cut, pick the same seed by habit.
  const needles=surface(false,true),leaves=surface(false,false),scrub=surface(true,false);
  function batch(geo:THREE.InstancedBufferGeometry,m:THREE.Material,cut:number){
    const small=m===scrub,limit=small?4000:cut===WALK?768:cut===BANK?2480:11500;
    const inst=new Float32Array(limit*4),inst2=new Float32Array(limit*4);
    const a1=new THREE.InstancedBufferAttribute(inst,4),a2=new THREE.InstancedBufferAttribute(inst2,4);
    geo.setAttribute('ti',a1);geo.setAttribute('tj',a2);geo.instanceCount=0;
    const eye=visibleInstances(scene,geo,m,cut===WALK?C.layers.near:C.layers.far,'ti','tj',undefined,small?'stand':'proxy');
    return {geo,inst,inst2,a1,a2,eye,limit,n:0};
  }
  const trees=[WALK,BANK,RIDGE].map(cut=>[
    ...spruceSeed.map(seed=>batch(conifer(seed,cut),needles,cut)),
    ...oakSeed.map(seed=>batch(broadleaf(seed,cut),leaves,cut)),
    batch(broadleaf(alderSeed,cut,true),leaves,cut),
  ]);
  const bushes=[WALK,RIDGE].map(cut=>[batch(bush(5,cut),scrub,cut),batch(bush(43,cut,true),scrub,cut)]);
  const kinds=[...trees.flat(),...bushes.flat()];
  const CB=4, NEAR_B=43;
  const fAt=forestSampler(forest);
  const survey=surveyStands(world,villages,beds,fAt,detailAt,allow,ground);
  const crowns=distantCrowns(scene,fol,C,survey,shape,paint);
  const trunks:{s:number;z:number;h:number;top:number;r:number}[]=[];
  let lastS=NaN,lastZ=NaN,lastH=NaN,lastLens=0;
  return {
    trunks,
    update(s:number,z:number,eye:THREE.Vector3,fov:number) {
      // Snap the survey, not the eye. Returning to a spot from either
      // direction selects the same cut. Height matters in free flight.
      const camS=Math.round(s/REFRESH)*REFRESH%CIRC,camZ=Math.round(z/REFRESH)*REFRESH;
      const camH=Math.round((R-Math.hypot(eye.x,eye.y))/REFRESH)*REFRESH;
      // The glass resolves a real fork farther away. Quantise only while
      // zooming so a smooth lens does not rebuild the whole grove per frame.
      const lens=fov<31?1.58:fov<46?1.25:1;
      if(camS===lastS&&camZ===lastZ&&camH===lastH&&lens===lastLens)return;
      lastS=camS;lastZ=camZ;lastH=camH;lastLens=lens;trunks.length=0;
      for(const k of kinds)k.n=0;
      crowns.split(eye,520,(a,i)=>{
        const s=a[i],z=a[i+1],h=a[i+2],height=a[i+3],angle=a[i+4],width=a[i+5],tint=a[i+6],form=a[i+7];
        const d2=range2(s,z,h+height*.48,camS,camZ,camH);
        const kind=treeForm(form),id=profile(form);
        // Several irregular boundaries instead of a whole row changing
        // shape at once. Keep the tallest silhouettes detailed longer.
        const reach=Math.min(462,(110+height*3.32+tint*38+(form>=forms.length?44:0))*lens);
        if(d2>reach*reach)return false;
        const cut=d2<((38+17*tint)*lens)**2?WALK:d2<((76+39*tint)*lens)**2?BANK:RIDGE;
        const K=trees[cut][kind===ALDER?4:(kind===FIR?0:2)+id%2];
        if(K.n>=K.limit)return false;
        const o=4*K.n++;
        K.inst[o]=s;K.inst[o+1]=z;K.inst[o+2]=h;K.inst[o+3]=height;
        K.inst2[o]=angle;K.inst2[o+1]=width;K.inst2[o+2]=tint;K.inst2[o+3]=profile(form);
        if(d2<86*86)trunks.push({s,z,h,...trunk(form,height,width)});
        return true;
      });
      for(const p of survey.shrubs){
        if(Math.abs(p.s-camS)>RB&&Math.abs(p.s-camS)<CIRC-RB)continue;
        const d=range2(p.s,p.z,p.h,camS,camZ,camH);
        if(d>RB*RB)continue;
        const K=bushes[d<NEAR_B*NEAR_B?0:1][0];if(K.n>=K.limit)continue;
        const o=4*K.n++;
        K.inst.set([p.s,p.z,p.h,p.height],o);K.inst2.set([p.heading,p.width,p.tint,0],o);
      }
      // bushes: forest edges, understory, stream banks, scattered thickets on open ground
      const NCB = CIRC / CB;
      const b0 = Math.floor((camS - RB) / CB), b1 = Math.floor((camS + RB) / CB);
      const q0 = Math.max(0, Math.floor((camZ - RB + HW) / CB)), q1 = Math.min(Math.floor(2 * HW / CB) - 1, Math.floor((camZ + RB + HW) / CB));
      for (let cy = q0; cy <= q1; cy++) for (let cx = b0; cx <= b1; cx++) {
        const wcx = ((cx % NCB) + NCB) % NCB;
        const h1 = hash(wcx, cy, 521), h2 = hash(wcx, cy, 522), h3 = hash(wcx, cy, 523);
        const s = (wcx + (h1 & 0xFFFF) / 65536) * CB, z = -HW + (cy + (h1 >>> 16) / 65536) * CB;
        if(Math.abs(z)>HW-4)continue;
        let dS = Math.abs(s - camS); dS = Math.min(dS, CIRC - dS);
        const d = Math.hypot(dS, z - camZ); if (d > RB) continue;
        const f = fAt(s, z);
        const edge = f > 0.02 && f < 0.65 ? 1 - Math.abs(f - 0.3) / 0.35 : 0;
        const thicket = Math.max(0, fbm(s, z, 480, 2, 531) * 2.2 - 0.25);
        let p = 0.012 + 0.3 * edge + 0.1 * f + 0.22 * thicket;
        if ((h2 & 0xFFFF) / 65536 > p||cinder(s,z)>.67||glade(s,z)>.66) continue;
        const h = sampleField(world.height, s, z), wl = sampleField(world.water, s, z);
        if (wl > h - 0.25 || h < 1.5 || Math.abs(camH-h)>RB) continue;
        const sl = Math.abs(sampleField(world.height, s + 4, z) - sampleField(world.height, s - 4, z)) / 8 + Math.abs(sampleField(world.height, s, z + 4) - sampleField(world.height, s, z - 4)) / 8;
        if (sl > 0.9) continue;
        const R = regionAt(s);
        if (h > 380 - R.cold * 150) continue;
        const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
        p *= (1-.97*rainShadow(s,z))*(1 - 0.65 * R.arid) * (flow > 6 && h - wl < 4 ? 2.2 : 1);
        if ((h2 & 0xFFFF) / 65536 > p) continue;
        if (!allow(s, z, (h3 >>> 20) / 4096)) continue;
        const scrub = (h3 & 0xFF) / 255 < 0.15 + 0.5 * Math.min(1, R.cold + R.arid);
        const K = bushes[d<NEAR_B?0:1][scrub?1:0]; if (K.n >= K.limit) continue;
        const r4 = ((h3 >>> 8) & 0xFFFF) / 65536, r5 = (h3 >>> 24) / 255;
        const height = (0.9 + 1.7 * r4 * r4) * (1 + 0.4 * f) * (scrub ? 0.8 : 1);
        const o = K.n * 4;
        K.inst[o] = s; K.inst[o + 1] = z; K.inst[o + 2] = h + detailAt(s, z) - 0.12 - sl * height * 0.3; K.inst[o + 3] = height;
        K.inst2[o] = r5 * 6.283; K.inst2[o + 1] = 1.0 + 0.5 * r5; K.inst2[o + 2] = Math.min(1, (h2 >>> 16) / 65536 * 0.7 + R.arid * 0.6);
        K.n++;
      }
      for (const k of kinds) {
        k.a1.needsUpdate = true; k.a2.needsUpdate = true;
        k.a1.clearUpdateRanges(); k.a1.addUpdateRange(0, k.n * 4); k.a2.clearUpdateRanges(); k.a2.addUpdateRange(0, k.n * 4);
        k.geo.instanceCount = k.n;k.eye.populate();
      }
    },
    trim(frustum:THREE.Frustum|null,column:THREE.Frustum,mid:THREE.Frustum|null,eye:THREE.Vector3,fov:number){
      crowns.trim(frustum,mid,eye,fov);
      // Near casters follow the moving sun even when the eye is still.
      for(const k of kinds)k.eye.trim(frustum,column);
    },
    count: () => kinds.reduce((a, k) => a + k.n, 0),
  };
}
