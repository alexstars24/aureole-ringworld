import {crownCover,forestFill,forestSun,openSky} from './forest-light.ts';
import {stripUV} from './ground-relief.ts';
import { timber,timberClearance,type Timber } from '../game/scenery.ts';
import { blown, heading, brush } from './wind.ts';
import type { RootSites } from '../ring/root-sites.ts';
import {spraySize,sprayStart,treeSpecimen,type Library} from './herbarium.ts';
import { brushSurvey, brushRadius as RB } from '../ring/understory.ts';
// The survey owns sites and growth form. These are the nearby branching skeletons.
import * as THREE from 'three/webgpu';
import {WALK,BANK,RIDGE,broadleaf,conifer,bush,foliageLayers,canopyCaster} from './tree-model.ts';
import {alderSeed,crownSpan,thornSeeds,oakSeed,spruceSeed,projections} from './branching.ts';
import {leafCoverage, stripView,RIND} from './surfaces.ts';
import { attribute, uniform, uniformArray, vec3, float, sin, cos, varying, normalize, transformNormalToView, mix, smoothstep, length, positionGeometry, normalGeometry, cross, Fn, If, int, dFdx, dFdy, vec2, vec4, dot, texture, select, positionWorld, positionView, cameraPosition } from 'three/tsl';
import { visibleInstances } from './visible.ts';
import { ambient,leafLight } from './light.ts';
import { CIRC, R } from '../ring/const.ts';
import { type WorldData } from '../ring/data.ts';
import { mulberry } from '../ring/noise.ts';

import type { Masonry } from '../ring/masonry.ts';
import { surveyStands, treeForm, profile, forms, range2, ALDER, FIR, BROKEN_THORN } from '../ring/stands.ts';
import { distantCrowns, standTint, treeReach, treeCut, crownBlend } from './crowns.ts';
import type { Village } from '../ring/villages.ts';
import { forestSampler } from '../ring/forest.ts';


// The branch prints are cut-outs; the near folded leaves use the fifth layer. Leaf value and its two local
// slopes are pre-multiplied before filtering, just like the whole crowns.
function foliageTextures(crowns:Uint8ClampedArray,sprays:Uint8ClampedArray) {
  const S=spraySize,layers=sprayStart+8,data=new Uint8Array(S*S*4*layers);
  const cv=new OffscreenCanvas(S,S),cx=cv.getContext('2d',{willReadFrequently:true})!;
  cx.scale(S/256,S/256);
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
    cx.clearRect(0,0,256,256);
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
    const vein=Math.cos((.27*x-.19*Math.abs(v))*256/S);
    data[k]=165+31*Math.exp(-.19*v*v)+9*vein;
    data[k+1]=127+7*vein;data[k+2]=127+Math.sign(v)*(12+4*vein);data[k+3]=255;
  }
  if(sprays.length!==8*S*S*4)throw Error('Missing herbarium sprays');
  // Filter colour * coverage; unpremultiply only after the sampler chose a mip.
  const first=sprayStart*S*S*4;
  for(let i=0;i<sprays.length;i+=4){
    const alpha=sprays[i+3];
    for(let c=0;c<3;c++)data[first+i+c]=Math.round(sprays[i+c]*alpha/255);
    data[first+i+3]=alpha;
  }
  // A close spray and a far crown are never sampled in the same
  // draw. Keep native leaves without upscaling every distant projection.
  const sheet=(pixels:Uint8Array,size:number,count:number)=>{
    if(pixels.length!==count*size*size*4)throw Error('Mismatched foliage sheet');
    const t=new THREE.DataArrayTexture(pixels,size,size,count);
    t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
    // Keep the narrow axis of a turned leaf. Whole crown projections
    // are already front-facing and do not need anisotropic taps.
    if(size===S)t.anisotropy=2;
    t.needsUpdate=true;
    return t;
  };
  return {fol:sheet(data,S,layers),prints:sheet(new Uint8Array(crowns.buffer,crowns.byteOffset,crowns.byteLength),256,projections*forms.length)};
}

export interface TreeCtx {
  cover:THREE.DataTexture;skyMap:THREE.DataTexture;
  plants:Library; sprays:Uint8ClampedArray;
  prints:Uint8ClampedArray; bark:THREE.DataArrayTexture;
  bend: (s: any, h: any, z: any) => any; frame: (s: any) => { t: any; up: any };
  shadowFn: any; uSun: any; uSunE: any; uTime: any; uCamS: any; uEyeHeight:any; uFeet: any;
  /** render layers: detailed near models, cheap distance models (see shadows.ts) */
  layers: { near: number; far: number };
}

// Subdivide the survey, not the draw distance. With a 20 m step a
// millimetre of travel could replace an entire hillside at once.
const REFRESH=1;
const BRUSH_MARGIN=20;
export function createTrees(scene: THREE.Scene, world: WorldData, forest: Uint8Array, villages: Village[], detailAt: (s: number, z: number) => number, allow: (s: number, z: number, rnd: number) => boolean, C: TreeCtx, masonry:Masonry, ground:Uint8Array,dryAt:(s:number,z:number)=>number) {
  const NEAR_B=43,zoom=uniform(1);
  const {fol,prints} = foliageTextures(C.prints,C.sprays);
  const shape=uniformArray(forms.map((q,i)=>new THREE.Vector4(q.y,q.f,q.b,crownSpan(i))),'vec4');
  const paint=uniformArray(forms.map(q=>new THREE.Vector3(...q.leaf)),'vec3');
  function surface(shrub:boolean,evergreen:boolean){
    const m=new THREE.MeshLambertNodeMaterial({side:THREE.DoubleSide});
    const ti = attribute('ti', 'vec4'), tj = attribute('tj', 'vec4');   // ti: s, z, h, height | tj: heading, width, tint, growth form
    const n = normalGeometry;
    const ca = cos(tj.x), sa = sin(tj.x);
    // sway: the crown moves, the base stays
    // A wind load bends flexible shoots, not the collision-bearing trunk.
    const uvc=attribute('uvc','vec4');
    const specimen=uvc.w.greaterThan(1.5);
    const ds=ti.x.sub(C.uCamS.x).abs(),range=length(vec2(ds.min(float(CIRC).sub(ds)),ti.y.sub(C.uCamS.y)));
    const centre=shrub?ti.z:ti.z.add(ti.w.mul(.48));
    const travel=length(vec2(range,centre.sub(C.uEyeHeight)));
    // Start changing matching leaf edges before the snapped CPU selection.
    // One rooted instance, no camera-centred duplicate foliage pass.
    const close=shrub?tj.z.mul(9).add(13):ti.w.mul(.42).add(tj.z.mul(4)).add(9);
    const middle=shrub?tj.z.mul(12).add(36):ti.w.mul(.87).add(tj.z.mul(8)).add(23);
    const until=select(uvc.w.lessThan(2.5),close,middle).mul(zoom);
    const move=smoothstep(until.mul(.69),until.sub(1.4),travel);
    const p=positionGeometry.add(attribute('branchStep','vec3').mul(move));
    const flex=p.y.mul(p.y).mul(select(specimen,shrub?float(1):smoothstep(.44,.88,p.y),uvc.z.min(1)));
    const flutter=sin(C.uTime.mul(2.61).add(ti.y.mul(.73)).add(p.x.mul(7)).sub(p.z.mul(4)));
    const windTime=C.uTime.sub(flex.mul(shrub?.08:.31));
    let sway=blown(ti.x,ti.y,windTime).sub(.18).mul(shrub?.084:.031)
      .add(flutter.mul(shrub?.013:.003)).mul(flex).mul(smoothstep(485,175,range)).mul(heading(ti.x,ti.y,windTime));
    const kind=shrub?tj.w:tj.w.mod(forms.length).round();
    const habit=(shape as any).element(kind.toInt());
    const a=shrub?float(0):habit.x.add(tj.z.sub(.5).mul(.124));
    // A crowded tree loses its low branches. A windward crown grows
    // sideways after it has cleared the trunk. Moving all the vertices
    // of a joint together keeps bark, bough and leaf connected.
    const y=p.y.clamp(0,1);
    const vc=attribute('vcol','vec3');
    const isLeaf=uvc.z.greaterThan(.5);
    const grown=select(specimen,1,uvc.w.max(0).oneMinus()).mul(evergreen?smoothstep(0,.17,y):smoothstep(.01,.286,y));
    const ly=p.y.add(a.mul(grown).mul(y.oneMinus()));
    const bend=shrub?float(0):habit.z.mul(tj.z.mul(.46).add(.77));
    const spread=shrub?float(1):habit.y.mul(y).add(1);
    const skew=shrub?float(0):sin(tj.x.mul(7).add(p.y.mul(8))).mul(.17).mul(grown);
    // Twist at the leader, not independently per spray. Keep every
    // shared fork together; timber() applies the same twist to the wood.
    const twist=shrub?float(0):tj.z.sub(.5).mul(.92).mul(y).mul(grown);
    const tx=p.x.sub(p.z.mul(twist)),tz=p.z.add(p.x.mul(twist));
    const lx=tx.mul(tj.y).mul(spread.add(skew)).add(ly.mul(bend));
    const lz=tz.mul(tj.y).mul(spread.sub(skew));
    // Only small undergrowth changes scale. Use the player camera even in the shadow pass.
    let scale: any = ti.w;
    if (shrub) {
      // Rooted brush yields to a passing body; the moving camera
      // alone cannot open a path. Keep the root collar stationary.
      const {touch,push}=brush(ti.x,ti.y,ti.z,C.uFeet);
      sway=sway.add(push.mul(touch.mul(.38)).mul(smoothstep(.04,.83,p.y)));
      const dist=length(vec2(range,ti.z.sub(C.uEyeHeight)));
      const end=ti.w.mul(32).add(110).min(RB).sub(BRUSH_MARGIN);
      scale = ti.w.mul(float(1).sub(smoothstep(end.sub(38),end,dist)));
    }
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(sway.x).mul(scale), dZ = sa.mul(lx).add(ca.mul(lz)).add(sway.y).mul(scale), dH = ly.mul(scale);
    m.setupPositionView=stripView;
    m.positionNode = C.bend(ti.x.add(dS), ti.z.add(dH), ti.y.add(dZ));
    (m as any).receivedShadowPositionNode = varying(C.bend(ti.x.add(dS), ti.z.add(dH), ti.y.add(dZ)), 'vWorldTr');
    const fr = C.frame(ti.x);
    const ny: any=n.y.mul(spread.mul(tj.y)).sub(n.x.mul(bend));
    const nx=n.x.sub(twist.mul(n.z)),nz=n.z.add(twist.mul(n.x));
    const nS = normalize(vec3(ca.mul(nx).sub(sa.mul(nz)),ny,sa.mul(nx).add(ca.mul(nz))));
    const nW = fr.t.mul(nS.x).add(fr.up.mul(nS.y)).add(vec3(0, 0, nS.z));
    const tint0=mix(vec3(.84,.94,.85),vec3(1.18,1.08,.96),tj.z);
    const dye=shrub?mix(vec3(1),vec3(1.63,1.01,.64),tj.w):(paint as any).element(kind.toInt());
    const leaves=standTint(ti.x,ti.y,evergreen?.4:1).mul(tint0).mul(dye);
    const bark=mix(vec3(.8,.74,.68),vec3(1.19,1.16,1.08),tj.z);
    const weight=shrub?float(1):crownBlend(C,ti,tj,tj.w,zoom,false);
    const branch=varying(vec4(vc.mul(select(isLeaf,leaves,bark)),weight),'treeColour');
    const col=branch.rgb;
    // Turning a leaf edge-on should filter its width, not spend four
    // samples reconstructing a twig which is now narrower than a pixel.
    const dCam=length(positionWorld.sub(cameraPosition));
    // A grazing spray otherwise samples the blurred level of its long
    // axis. Keep the original footprint once a crown recedes.
    const drawn=uvc.z.greaterThan(sprayStart);
    const leafBias=varying(select(drawn,smoothstep(5,24,travel).sub(1).mul(.27),0));
    const ft=texture(fol,uvc.xy).depth(uvc.z.sub(1).max(0).round().toInt()).bias(leafBias);
    // Retire only the fine shoots before the CPU replaces a cut.
    // Shared fans stay opaque. Both colour and shadow use the eye,
    // not the light camera; no second copy of the tree is drawn.
    const limit=shrub?float(NEAR_B):select(uvc.w.lessThan(-1.5),
      tj.z.mul(39).add(76),tj.z.mul(17).add(38)).mul(zoom);
    const retained=varying(select(uvc.w.lessThan(0),smoothstep(limit.sub(1.5),limit.mul(.74),travel),1),'shootArea');
    const coverage=select(isLeaf,ft.a.mul(retained).mul(select(drawn,mix(1.05,1.24,smoothstep(6,32,dCam)),1)),1);
    leafCoverage(m,coverage,mix(.494,.215,smoothstep(27,130,dCam)),branch.w);
    // The light camera is kilometres away even for a nearby branch.
    // Do not give every caster the eye's most permissive distant cut.
    m.maskShadowNode=coverage.greaterThan(.5);

    // Filter the fine leaf and the whole spray independently. A single
    // channel set then carries the slopes and value of leaf OR bark.
    // Wrap whole cuts around a bole so the two vertices at its seam
    // agree. Bark scales with circumference rather than stretching on old trees.
    const wraps=ti.w.mul(tj.y).mul(evergreen?.119:.193).round().clamp(1,6);
    const barkUV=varying(vec2(uvc.x.mul(wraps).add(tj.z).add(uvc.y.mul(.19)),
      uvc.y.mul(ti.w).mul(evergreen?.71:.58).add(tj.x)),'stemUV');
    const finish=Fn(()=>{
      const dx=dFdx(barkUV).toVar(),dy=dFdy(barkUV).toVar();
      const detail=vec3(ft.gb.div(ft.a.max(.26)).sub(.5).mul(.57),ft.r.div(ft.a.max(.26)).mul(1.414)).toVar();
      If(isLeaf.not(),()=>{
        const grain=texture(C.bark,barkUV).grad(dx,dy).depth(int(RIND)).rgb.sub(.5).toVar();
        // A magnified stem can resolve the same fibres as a walker.
        const footprint=length(dx).max(length(dy));
        If(footprint.lessThan(.021),()=>{
          const scale=vec2(2,2.75);
          const chips=texture(C.bark,barkUV.mul(scale).add(grain.rg.mul(.06))).grad(dx.mul(scale),dy.mul(scale)).depth(int(RIND));
          grain.addAssign(chips.rgb.sub(.5).mul(smoothstep(.021,.004,footprint)).mul(.79));
        });
        detail.assign(vec3(grain.rg.mul(evergreen?1.49:1.12),grain.b.mul(evergreen?2.29:2.11).add(1).clamp(.22,2.08)));
      });
      return detail;
    })().toVar();
    const normal=varying(vec3(nW),'stemNormal'),sky=varying(vec3(fr.up),'stemUp');
    const side=cross(sky,normal);
    const barkNormal=normalize(normal.add(side.mul(finish.x)).add(cross(normal,side).mul(finish.y)));
    const rgb=ft.rgb.div(ft.a.max(.12));
    // The painted specimens store RGB, not tangent slopes. Derive a
    // bounded bump from the filtered veins of this very leaf. Never
    // turn transparent margins into a raised edge or sample a second sheet.
    const tone=dot(rgb,vec3(.22,.68,.1));
    const px=dFdx(tone),py=dFdy(tone);
    const ink=ft.a.min(1).mul(smoothstep(17,3,dCam));
    const face=transformNormalToView(normalize(normal));
    const dx=dFdx(positionView),dy=dFdy(positionView);
    const gx=cross(dy,face),gy=cross(face,dx);
    const area=dot(dx,gx);
    const height=length(positionView).mul(.00125).min(.0032);
    const tilt=gx.mul(px).add(gy.mul(py)).mul(ink.mul(height).mul(area.sign())
      .div(area.abs().max(dot(dx,dx).max(dot(dy,dy)).mul(.24)).max(1e-10)));
    const leafNormal=normalize(face.sub(tilt));
    m.normalNode=select(drawn,leafNormal,transformNormalToView(barkNormal));
    const soil=shrub?float(0):smoothstep(2.34,.18,y.mul(ti.w)).mul(select(isLeaf,0,1));
    const damp=varying(soil.mul(tj.z.mul(.65).add(.41)),'dampRoot');
    const moss=vec3(.56,1.16,.51).sub(1).mul(damp).mul(smoothstep(.61,1.3,finish.z));
    // Bark relief stays readable in indirect light. Occlude cracks,
    // preserve the brighter exposed flakes and bury the root collar.
    const foot=damp.mul(-.55).add(1);
    const fibre=mix(vec3(.84,.82,.79),vec3(1.06,1.14,1.22),smoothstep(.61,1.47,finish.z));
    const surfaceTint=mix(vec3(1),vec3(1.21,.96,.77),evergreen?.82:.34);
    // Preserve the spray mean at distance. The printed halves on a
    // resolved leaf face away from each other along the midrib.
    const tissue=rgb.mul(rgb).mul(tone.sub(.45).mul(ink).mul(.82).add(1));
    const living=select(isLeaf,surfaceTint,foot.mul(fibre).mul(moss.add(1)));
    const colour=col.mul(living).mul(select(drawn,tissue,vec3(finish.z)));
    const site=stripUV(ti.x,ti.y);
    const stand=texture(C.cover,site).level(float(1.85)).g;
    const closure=crownCover(stand,stand);
    const open=openSky(texture(C.skyMap,site).level(float(0)),fr.t,C.uSun);
    const under=shrub?float(1):smoothstep(.96,.13,y);
    const layer=varying(vec2(closure.mul(under),mix(1,open,under)),'vWoodSky');
    m.colorNode=Fn((builder:any)=>builder.material?.isShadowPassMaterial?vec3(1):colour.mul(forestSun(layer.x,dCam)))();
    const day:any=varying(C.shadowFn({P:C.bend(ti.x,ti.z.add(3),ti.y),L:C.uSun}),'vDayTr');
    const through=varying(dot(nW,fr.up).mul(.375).add(.625),'leafUp');
    const incident=leafLight(C.uSun,normalize(cameraPosition.sub(C.bend(ti.x,ti.z,ti.y))),dot(fr.up,C.uSun));
    const glow=varying(select(isLeaf,incident,vec3(0)),'leafLight').mul(through).mul(day);
    const skyFill=ambient(day,through,C.uSunE,dot(sky,C.uSun),dot(normal,C.uSun)).mul(layer.y);
    m.emissiveNode=colour.mul(forestFill(layer.x,day,C.uSunE,dot(sky,C.uSun),skyFill)
      .add(glow.mul(layer.x.mul(-.74).add(1))));
    return m;
  }

  // Three materials cover all cuts. Batches only differ in the branches
  // and the instance buffer. Across a cut, pick the same seed by habit.
  const needles=surface(false,true),leaves=surface(false,false),scrub=surface(true,false);
  function batch(geo:THREE.InstancedBufferGeometry,m:THREE.Material,cut:number,capacity?:number,caster?:THREE.InstancedBufferGeometry){
    const small=m===scrub,limit=capacity??(small?4000:cut===WALK?768:cut===BANK?2480:11500);
    const inst=new Float32Array(limit*4),inst2=new Float32Array(limit*4);
    const a1=new THREE.InstancedBufferAttribute(inst,4),a2=new THREE.InstancedBufferAttribute(inst2,4);
    geo.setAttribute('ti',a1);geo.setAttribute('tj',a2);geo.instanceCount=0;
    const eye=visibleInstances(scene,geo,m,cut===WALK?C.layers.near:C.layers.far,'ti','tj',
      caster?{caster,cuts:[],bands:[]}:undefined,small&&!caster?'stand':'proxy');
    return {geo,inst,inst2,a1,a2,eye,limit,direct:small&&!caster,n:0};
  }
  const shade=(library:THREE.InstancedBufferGeometry[],fir=false)=>canopyCaster(library[WALK],library[RIDGE],fir);
  const firShade=shade(C.plants.Spire,true),oakShade=shade(C.plants.Bower),thornShade=shade(C.plants.Canopy);
  const trees=[WALK,BANK,RIDGE].map(cut=>[
    batch(C.plants.Spire[cut],needles,cut,undefined,firShade),
    batch(conifer(spruceSeed[1],cut),needles,cut),
    batch(C.plants.Bower[cut],leaves,cut,undefined,oakShade),
    batch(broadleaf(oakSeed[1],cut),leaves,cut),
    batch(broadleaf(alderSeed,cut,true),leaves,cut),
    batch(C.plants.Canopy[cut],leaves,cut,cut===WALK?72:cut===BANK?192:960,thornShade),
    batch(broadleaf(thornSeeds[1],cut),leaves,cut,cut===WALK?72:cut===BANK?192:960),
  ]);
  // Dry scrub keeps its own two-cut geometry and matching coverage band.
  const dryBrush=[WALK,RIDGE].map(cut=>batch(bush(43,cut,true),scrub,cut,2000));
  const bushes=[WALK,BANK,RIDGE].map(cut=>[
    batch(C.plants.Briar[cut],scrub,cut,1600,C.plants.Briar[RIDGE]),
    batch(C.plants.Hart[cut],scrub,cut,1400,C.plants.Hart[RIDGE]),
    batch(C.plants.Tuft[cut],scrub,cut,1800,C.plants.Tuft[RIDGE]),
  ]);
  const kinds=[...trees.flat(),...bushes.flat(),...dryBrush];

  const fAt=forestSampler(forest);
  function treeSlot(form:number){
    switch(treeSpecimen(form)){
      case 'Spire':return 0;
      case 'Bower':return 2;
      case 'Canopy':return 5;
    }
    if(profile(form)===BROKEN_THORN)return 6;
    const kind=treeForm(form);
    return kind===ALDER?4:kind===FIR?1:3;
  }
  const clear=timberClearance(masonry,villages.flatMap(v=>v.houses));
  const fits:import('../ring/stands.ts').FitsTimber=(s,z,h,H,angle,width,tint,form,scrub)=>
    clear(s,z,h,H,width,scrub!==undefined?undefined:()=>
      timber(s,z,h,H,angle,width,tint,profile(form),trees[WALK][treeSlot(form)].geo.userData.wood));
  const survey=surveyStands(world,villages,masonry.strata,fAt,detailAt,allow,ground,fits,dryAt);
  const understory=brushSurvey(world,fAt,detailAt,allow,survey.roots,fits,dryAt);
  const crowns=distantCrowns(scene,prints,C,survey,shape,paint,zoom);
  const trunks:Timber[]=[];
  let lastS=NaN,lastZ=NaN,lastH=NaN,lastLens=0;
  return {
    trunks,roots:survey.roots,
    // Contact probes must inspect the populated stand, not the last
    // frame's eye/solar lists, which can both miss an off-camera shrub.
    brush:[...bushes.flat(),...dryBrush].map(k=>k.geo),
    update(s:number,z:number,eye:THREE.Vector3,fov:number,stones:RootSites) {
      // Snap the survey, not the eye. Returning to a spot from either
      // direction selects the same cut. Height matters in free flight.
      const camS=Math.round(s/REFRESH)*REFRESH%CIRC,camZ=Math.round(z/REFRESH)*REFRESH;
      const camH=Math.round((R-Math.hypot(eye.x,eye.y))/REFRESH)*REFRESH;
      // The glass resolves a real fork farther away. Quantise only while
      // zooming so a smooth lens does not rebuild the whole grove per frame.
      const lens=fov<31?1.58:fov<46?1.25:1;
      if(camS===lastS&&camZ===lastZ&&camH===lastH&&lens===lastLens)return;
      zoom.value=lens;
      lastS=camS;lastZ=camZ;lastH=camH;lastLens=lens;trunks.length=0;
      for(const k of kinds)k.n=0;
      crowns.split(eye,520,(a,i)=>{
        const s=a[i],z=a[i+1],h=a[i+2],height=a[i+3],angle=a[i+4],width=a[i+5],tint=a[i+6],form=a[i+7];
        const d2=range2(s,z,h+height*.48,camS,camZ,camH);
        const id=profile(form);
        // Several irregular boundaries instead of a whole row changing
        // shape at once. Keep the tallest silhouettes detailed longer.
        const band=treeCut(d2,treeReach(height,tint,form,lens));
        // Contact is independent of the visual cut, even for a short sapling.
        const slot=treeSlot(form);
        if(d2<105**2)trunks.push(timber(s,z,h,height,angle,width,tint,id,trees[WALK][slot].geo.userData.wood));
        if(band==='far')return band;
        const authored=!!treeSpecimen(form);
        const close=authored?9+height*.42+4*tint:38+17*tint;
        const mid=authored?23+height*.87+8*tint:76+39*tint;
        const cut=d2<(close*lens)**2?WALK:d2<(mid*lens)**2?BANK:RIDGE;
        const K=trees[cut][slot];
        // A full batch falls back to the distant cut at the same root.
        if(K.n>=K.limit)return 'far';
        const o=4*K.n++;
        K.inst[o]=s;K.inst[o+1]=z;K.inst[o+2]=h;K.inst[o+3]=height;
        K.inst2[o]=angle;K.inst2[o+1]=width;K.inst2[o+2]=tint;K.inst2[o+3]=form;
        return band;
      });
      for(const p of survey.shrubs){
        if(Math.abs(p.s-camS)>RB&&Math.abs(p.s-camS)<CIRC-RB)continue;
        const d=range2(p.s,p.z,p.h,camS,camZ,camH);
        if(d>RB*RB||!stones.clear(p.s,p.z,p.h,p.h+p.height,.11*p.height*p.width))continue;
        const K=bushes[d<((13+p.tint*9)*lens)**2?WALK:d<((36+p.tint*12)*lens)**2?BANK:RIDGE][0];if(K.n>=K.limit)continue;
        const o=4*K.n++;
        K.inst.set([p.s,p.z,p.h,p.height],o);K.inst2.set([p.heading,p.width,p.tint,0],o);
      }
      understory(camS,camZ,camH,(p,d2)=>{
        if(d2>(Math.min(RB,110+32*p.height)-BRUSH_MARGIN+2)**2)return;
        if(!stones.clear(p.s,p.z,p.h,p.h+p.height,.11*p.height*p.width))return;
        const cut=d2<((13+p.tint*9)*lens)**2?WALK:d2<((36+p.tint*12)*lens)**2?BANK:RIDGE;
        const K=p.kind===1?dryBrush[d2<NEAR_B**2?0:1]:bushes[cut][p.kind===0?0:p.kind-1];
        if(K.n>=K.limit)return;
        const j=4*K.n++;
        K.inst[j]=p.s;K.inst[j+1]=p.z;K.inst[j+2]=p.h;K.inst[j+3]=p.height;
        K.inst2[j]=p.angle;K.inst2[j+1]=p.width;K.inst2[j+2]=p.tint;K.inst2[j+3]=p.grass;
      });
      for (const k of kinds) {
        // Only dry brush draws directly from the survey for its shadow.
        if(k.direct&&k.n)for(const attr of [k.a1,k.a2]){
          attr.clearUpdateRanges();attr.addUpdateRange(0,k.n*4);attr.needsUpdate=true;
        }
        k.geo.instanceCount = k.n;k.eye.populate();
      }
    },
    trim(frustum:THREE.Frustum|null,column:THREE.Frustum|undefined,mid:THREE.Frustum|null,eye:THREE.Vector3,fov:number){
      crowns.trim(frustum,mid,eye,fov);
      // Near casters follow the moving sun even when the eye is still.
      for(const k of kinds)k.eye.trim(frustum,column);
    },
    count: () => kinds.reduce((a, k) => a + k.n, 0),
  };
}
