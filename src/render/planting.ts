// A root survey is shared by stems, flowers and reeds. Keep visibility,
// resampling and draw compaction together, independent of the water pass.
import * as THREE from 'three/webgpu';
import {Fn,attribute,texture,fwidth,hash,vec2,vec3,vec4,float,sin,cos,varying,mix,max,positionWorld,normalize,dot,length,
  select,transformNormalToView,smoothstep,fract,instanceIndex,instancedArray,positionGeometry} from 'three/tsl';
import {ambient,lampLight} from './light.ts';
import {blown,brush,heading} from './wind.ts';
import {stripView} from './surfaces.ts';
import {stripUV} from './ground-relief.ts';
import {waterMeadow} from '../ring/rain-shadow.ts';
import {regionAt} from '../ring/regions.ts';
import type {wildflowers} from './wildflowers.ts';
import { plantCulling, lastStep, meadowBed, meadowCells, outerStand, pastureBeds, pastureCells, pasturePoint, pastureSnap, pastureReach, hummockGeometry, ridgeRoot, meadowPoint, relativeTo, tuftGeometry } from './meadow-cells.ts';

export const GSP=.3;
// Both the indirect submission and taper end on the same survey disc.
const standEnd=(pitch:any)=>select(pitch.lessThan(pastureBeds[1].step),pastureBeds[0].end,
  pitch.mul(pastureBeds[1].end/pastureBeds[1].step));
type Inputs={
  surveyDistance:(p:any,h:any)=>THREE.Node<"float">;scene:THREE.Scene;roots:ReturnType<typeof meadowBed>;printCount:number;
  hTex:THREE.Texture;
  meadowAt:(s:any,z:any,pitch?:any)=>any;
  frame:(s:any)=>any;fr2:(frame:any,v:any)=>any;bend:(s:any,h:any,z:any)=>any;shadowFn:(point:any)=>any;
  grassCentre:any;soles:any;uSun:any;uSunE:any;uCamPos:any;uCamS:any;
  uTime:THREE.Node<"float">;uPx:THREE.Node<"float">;uFeet:any;uGrassFade:THREE.Node<"float">;
};
export function createPlanting({scene,roots,grassCentre,surveyDistance,meadowAt,soles,printCount,hTex,
  frame,fr2,bend,shadowFn,uSun,uSunE,uCamPos,uCamS,uTime,uPx,uFeet,uGrassFade}:Inputs){
  // Cull tufts after planting, not when shading each blade. Keep the
  // address of the original cell for gusts, bent stems and footprints.
  // Keep a conservative envelope around the last plant submission.
  // Tiny turns and sunlight alone do not change which plants are alive.
  const plantEye=new THREE.Vector3(Infinity,Infinity,Infinity),plantAim=new THREE.Quaternion(),plantProjection=new THREE.Vector2();
  const grassPlanes=Array.from({length:5},()=>new THREE.Vector4());
  const compact=plantCulling(grassPlanes);
  const grassCull:THREE.ComputeNode[]=[],seedCull:THREE.ComputeNode[]=[];
  const reedCull:THREE.ComputeNode[]=[],ridgeCull:THREE.ComputeNode[]=[];
  let grassViewChanged=true;
  const grassLayers:{meshes:THREE.Mesh[];reach:number;compute:THREE.ComputeNode;outer?:boolean;tracked?:boolean}[]=[];
  let planted=false;
  // Survey traits once per tuft on travel, not per frame or per vertex.
  // Representation and footprint are the only differences between cuts.
  const grassLayer = ({grid,SP,geo,rIn,rOut,cropGain,bladeGain,kind}:{
      grid: number, SP: number, geo: THREE.InstancedBufferGeometry,
      rIn: number, rOut: number, cropGain: number, bladeGain:number,kind:'stem'|'basal'|'seed'|'ridge'}) => {
    const basal=kind==='basal',seedLayer=kind==='seed'||kind==='ridge';
    const ridge=kind==='ridge';
    const cells=ridge?pastureCells():meadowCells(grid,SP,rOut), NT=cells.length/(ridge?4:2);
    const offsets=ridge?instancedArray(cells,'vec4').toReadOnly():instancedArray(cells,'vec2').toReadOnly();
    geo.instanceCount=NT;
    const gA = instancedArray(NT, 'vec4'), gB = instancedArray(NT, 'vec4'), gC = instancedArray(NT, 'vec4');
    const tracks=rIn===0?instancedArray(NT,'vec2'):null;
    const compute=Fn(() => {
      const site:any=offsets.element(instanceIndex);
      const {gs,r1,r3,turn}=ridge?pasturePoint(grassCentre,site):meadowPoint(grassCentre,site,SP);
      const gS=gs.x,gZ=gs.y;
      const { hG, gxG, gzG, dens, drying, wheat, greens, wetG, nG2, soil, cut, colony, rank, colour:lea, cured } = meadowAt(gS,gZ,ridge?site.z:undefined);
      if(tracks)tracks.element(instanceIndex).assign(lastStep(gs,grassCentre,soil.and(dens.greaterThan(.02)),soles,printCount,uTime));
      // Thin sparse stands by address, not by shrinking a full field
      // below a pixel. Do not correlate survival with the blade angle.
      const seed=fract(r1.add(r3));
      const survivor=smoothstep(seed.mul(.59).add(.083),seed.mul(.59).add(.29),dens);
      const cover:any=select(soil.and(wheat.or(greens).not()),
        survivor.mul(mix(dens.mul(.56).add(.44),1,drying.mul(.65))),dens);
      const cropHeight=select(wheat,r3.mul(.25).add(.85),r3.mul(.1).add(.25));
      // Short basal leaves spread laterally below the taller stems.
      // Preserve the last isolated clumps and all cultivated row widths.
      const breadth=basal?cover.mul(select(wheat.or(greens),1,smoothstep(.33,.91,dens).mul(.31).add(1))):cover;
      const width = breadth.mul(float(0.9).add(r1.mul(0.5)));
      const pigment=mix(vec3(.99,1.01,.957),mix(vec3(.69,.56,.48),vec3(1.19,1.18,1.32),r1),cured);
      const leaf=lea.mul(pigment).mul(r3.mul(.49).add(.71).add(nG2.mul(.12)));
      const baseCol=select(wheat,vec3(.34,.26,.09),select(greens,vec3(.049,.115,.026),leaf));
      const dayG = shadowFn({ P: bend(gS, hG.add(1), gZ), L: uSun });
      // Low, broad groups continue beneath the individual blades. The
      // exposed tips lean together but there is no opaque flat backing.
      const crops=wheat.or(greens);
      const standing=ridge?smoothstep(.56,.22,length(vec2(gxG,gzG)))
        .mul(select(crops,0,1)):seedLayer?smoothstep(.01,.51,colony):float(1);
      // A cut removes seed heads, not plants. Retain the low
      // rosettes between stems, and keep cultivated crops independent.
      const age=r3.mul(.38).add(.42).add(wetG.mul(.16));
      const raw=rank.mul(age).min(1.52);
      // A representative crest carries the upper envelope, not
      // the mean shoot. Keep individual stalks visible through it
      // where the fine survey still runs.
      const crest=ridge?raw.mul(1.12).add(.33).min(1.49)
        .mul(smoothstep(1.5,3.2,site.z).mul(.23).add(.77)):raw;
      const stem=mix(crest,r3.mul(.055).add(.135),cut);
      const leafHeight=basal?mix(raw.mul(.39).add(.52),.33,cut):stem;
      const grassHeight=cover.mul(standing).mul(select(crops,cropHeight.mul(cropGain),leafHeight.mul(bladeGain)));
      const spread=ridge?site.z.mul(cover).mul(standing).mul(colony.mul(.36).add(1.67))
        :seedLayer?width.mul(standing).mul(float(cured).mul(.23).add(1.24)):width.mul(float(cured).mul(.127).add(1));
      gA.element(instanceIndex).assign(vec4(hG,grassHeight,ridge?spread:spread.mul(mix(1,colony.mul(.63).add(.59),cured)),dayG));
      gB.element(instanceIndex).assign(vec4(ridge?lea.mul(r3.mul(.29).add(.752)):baseCol, turn));
      gC.element(instanceIndex).assign(vec4(gxG, gzG, gS, gZ));
    })().compute(NT);
    // Lambert: a blade field reads as a soft diffuse surface
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const cell=compact(geo,NT,ridge?ridgeCull:seedLayer?seedCull:grassCull,()=>{
      const a=gA.element(instanceIndex),cell=gC.element(instanceIndex);
      const band:any=offsets.element(instanceIndex);
      const d=surveyDistance(cell.zw,a.x);
      const inside=ridge?d.greaterThan(band.w.sub(2)).and(d.lessThan(standEnd(band.z).add(2))):d.lessThan(rOut+1).and(d.greaterThan(rIn-4));
      return {root:bend(cell.z,a.x,cell.w),radius:a.y.mul(2.6).add(a.z.mul(.84)).add(ridge?15:.6),alive:a.y.greaterThan(.005).and(inside)};
    },ridge);
    const A4 = gA.element(cell), B4 = gB.element(cell), C4 = gC.element(cell);
    const hG=A4.x,gxG=C4.x,gzG=C4.y,gS=C4.z,gZ=C4.w;
    // Survey infrequently, but taper continuously with the actual eye.
    const dist=length(relativeTo(C4.zw,uCamS));
    // A band is a shell around the eye, not a ring on a map. A plant
    // directly under a flying eye can be in the middle or outer band.
    const distance=surveyDistance(C4.zw,hG);
    const band:any=offsets.element(cell);
    const end=ridge?standEnd(band.z):float(rOut);
    // Stagger the handoff by stable root address within the overlap.
    const phase=fract(B4.w.mul(17.37));
    const entrance=ridge?smoothstep(band.w,band.w.add(select(band.z.lessThan(2),19,end.mul(.15))),distance)
      :rIn?smoothstep(phase.mul(2).add(rIn-3),phase.mul(2).add(rIn+2),distance):float(1);
    const fade=ridge?smoothstep(end,end.mul(.73),distance).mul(entrance)
      :smoothstep(rOut,phase.mul(.12).add(.66).mul(rOut),distance).mul(entrance).mul(uGrassFade);
    // Keep the spread as the tips retreat through the lower leaves.
    // Collapse the last submerged triangles so that a coarser slope
    // cannot leave a floating shelf at zero height.
    const height=A4.y.mul(fade),width=A4.z.mul(smoothstep(0,ridge?.17:.49,fade));
    // blade frame in strip space: facing a random direction, bent by a gentle gust field
    const ang = B4.w.mul(6.2832);
    const ca = cos(ang), sa = sin(ang);
    const pl = positionGeometry,blade=attribute('blade','vec4');
    const gust = blown(gS,gZ,uTime);
    // Vary maturity independently within a small fraction of a turn.
    // The angle itself would line up all the exposed seed heads.
    const maturity=fract(B4.w.mul(97));
    const stretch=ridge?fract(maturity.add(blade.z.mul(7.29))).mul(.46).add(.79)
      :maturity.sub(.5).mul(blade.z.min(1.2).sub(.46)).mul(.93).add(1);
    let sway=heading(gS,gZ,uTime).mul(gust.mul(.34).add(.032)),rise=height.mul(stretch);
    if(tracks){
      const foot=tracks.element(cell);
      const {push,touch}=brush(gS,gZ,hG,uFeet);
      const pressed=smoothstep(2.8,0,uTime.sub(foot.y)).mul(smoothstep(7.52,5.5,dist));
      const flat=max(touch,pressed);
      const dragged=vec2(cos(foot.x),sin(foot.x)).mul(pressed.mul(touch.oneMinus()));
      rise=rise.mul(flat.mul(-.67).add(1));
      sway=sway.add(push.mul(.79)).add(dragged.mul(.65));
    }
    const drift=sway.mul(pl.y.mul(pl.y)).mul(height).mul(seedLayer?1.45:1);
    // Split mature tufts radially; suppress identical upright spears.
    // A patch has several distinct roots. Do not magnify their offsets
    // at the tips; vary whole stems and keep the slope under each base.
    const spread=ridge?width.mul(maturity.mul(.36).add(.82)):seedLayer?width.mul(fract(blade.z.mul(7.13).add(maturity)).mul(.46).add(.77))
      :width.mul(blade.x.mul(maturity.mul(.97).add(.18)).add(1));
    const lx=pl.x.mul(spread),lz=pl.z.mul(spread),ly=pl.y.mul(rise);
    // the tuft turned to a random heading, all of it pushed down-wind (along +s) by the gusts
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(drift.x), dZ = sa.mul(lx).add(ca.mul(lz)).add(drift.y);
    const grade=gxG.mul(dS).add(gzG.mul(dZ));
    const sP = gS.add(dS), zP = gZ.add(dZ);
    // A wide stand can straddle a crest. Do not extrapolate the
    // central root's tangent across the neighbouring triangles.
    const base=ridge?ridgeRoot(vec2(sP,zP),v=>texture(hTex,stripUV(v.x,v.y)).level(float(0)).r,band.z).x
      :hG.add(seedLayer?grade:grade.mul(blade.x.oneMinus()));
    const hP=base.add(ly).sub(ridge?blade.x.oneMinus().mul(.19).add(.029):.017);
    m.setupPositionView=stripView;
    m.positionNode = bend(sP, hP, zP);
    (m as any).receivedShadowPositionNode = varying(bend(sP, hP, zP), 'vWorldG' + grid);
    // lit as if facing up (a blade field reads as a soft surface), darker at the root
    const frG = frame(gS);
    // Resolve the lit edge only while it covers a pixel. At grazing
    // distance the opposite sides contribute the average blade colour.
    const pixel=distance.mul(uPx);
    const resolved=smoothstep(.19,seedLayer?4.75:2.21,width.mul(blade.w).div(pixel.max(.0001)));
    const tilt=ridge?blade.y.mul(.62):blade.y.mul(.47).add(blade.z.mul(.3)).mul(resolved);
    const nUp=normalize(fr2(frG,vec3(ca.mul(tilt).sub(gxG.mul(.52)),1,sa.mul(tilt).sub(gzG.mul(.52)))));
    m.normalNode = transformNormalToView(varying(nUp, 'vNG' + grid));
    const baseCol = B4.xyz;
    const rim=blade.y.mul(.32).add(.96).add(gust.sub(.5).mul(.19).mul(blade.x));
    const ear=smoothstep(1.21,1.46,blade.z).mul(smoothstep(.43,.94,maturity));
    const straw=smoothstep(.76,.99,blade.z.add(maturity.sub(.5).mul(.23))).mul(blade.x);
    // Let the surveyed leaf supply the pigment all the way down to
    // the root. The old green sheath recoloured even a fully dry culm.
    const sheath=seedLayer?vec3(.62,.58,.49):vec3(.22,.194,.147);
    const tip=vec3(1.29,1.31,1.16);
    const age=smoothstep(.27,.96,blade.z);
    const fresh=baseCol.mul(mix(sheath,tip,blade.x)).mul(mix(vec3(.94,1,.97),vec3(1.11,.87,.71),age));
    const awn=baseCol.mul(vec3(1.46,1.36,1.17));
    const core=mix(fresh,awn,straw.mul(.64)).mul(rim);
    // A subpixel tuft includes light from adjacent blades. Its
    // triangular area weights the root twice as much as the tip.
    const mean=baseCol.mul(blade.x.mul(seedLayer?.69:.42).add(seedLayer?.78:.84));
    // When several stems share a pixel the pointed ends occupy much
    // less projected area than the broad shaded roots. Preserve the
    // bright fringe of tall heads without lifting the whole hillside.
    const crown=blade.x.mul(pl.y.mul(.63).add(.43)).add(.38).add(blade.z.mul(.139));
    const thin=ridge?smoothstep(.097,.26,pixel).mul(smoothstep(.69,1.62,height)):float(0);
    const colG=ridge?baseCol.mul(crown.add(blade.x.mul(thin).mul(.16))):mix(mean,core.mul(ear.mul(.21).add(1)),resolved);
    // A thin leaf passes skylight. Use the local sun angle rather than
    // a permanent noon tint even when looking into the evening light.
    const lightUp=dot(frG.up,uSun);
    const scatter=ambient(A4.w,float(.86),uSunE,lightUp,dot(nUp,uSun));
    // Sun behind a stand catches the free tips, not the sockets.
    // Apply transmission in the shadowed direct path, never emission.
    const eye=normalize(uCamPos.sub(bend(gS,hG,gZ)));
    const through=dot(eye,uSun).negate().max(0);
    const glint=through.mul(through).mul(smoothstep(-.05,.28,lightUp));
    const head=pl.y.mul(pl.y).mul(glint).mul(ridge?.64:1);
    const shade=blade.x.oneMinus().mul(lightUp.clamp(0,1).mul(-.24).add(.38));
    const lit=colG.mul(vec3(1.03,.84,.38).mul(head).add(shade.oneMinus()));
    const diffuse=varying(lit, 'vColG' + grid);
    if(ridge){
      // The exposed edge splits into irregular bundles of fibres.
      // Carry coordinates on the moving crest, not a projected tile.
      // Integrate back into the unbroken ridge below pixel scale.
      const comb=varying(vec2(blade.y.add(1).mul(blade.w).mul(27).add(maturity.add(blade.z).mul(81)),blade.x));
      const strand=comb.x.add(comb.y.mul(comb.y).mul(.58));
      const clear=smoothstep(1.36,.26,fwidth(strand));
      const seed=hash(strand.floor().add(2).toUint());
      const point=fract(strand).sub(.5).abs().mul(1.62).add(seed.mul(.42));
      m.maskNode=comb.y.add(clear.mul(point).mul(.61)).lessThanEqual(1);
      m.colorNode=diffuse.mul(seed.sub(.5).mul(.49).mul(clear).add(1));
    }else m.colorNode=diffuse;
    const fill=ridge?scatter:scatter.add(lampLight(positionWorld,A4.w));
    m.emissiveNode = varying(colG.mul(fill), 'vAmbG' + grid);
    const mesh = new THREE.Mesh(geo, m);
    mesh.name=ridge?"Grass stands":"Grass "+grid;
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    scene.add(mesh);
    if(!ridge)grassLayers.push({meshes:[mesh],reach:rOut,compute,outer:seedLayer,tracked:!!tracks});
    return {mesh,compute};
  };
  grassLayer({kind:'stem',grid:112,SP:GSP,geo:tuftGeometry(6,2,.044),rIn:0,rOut:16.5,cropGain:1.09,bladeGain:.81});
  grassLayer({kind:'basal',grid:72,SP:.158,geo:tuftGeometry(9,2,.027,false,true),rIn:0,rOut:5.4,cropGain:.91,bladeGain:.34});
  grassLayer({kind:'stem',grid:156,SP:.55,geo:tuftGeometry(5,1,.079),rIn:12.5,rOut:42,cropGain:1.13,bladeGain:.97});
  const {mesh:seedMesh}=grassLayer({kind:'seed',grid:outerStand.grid,SP:outerStand.pitch,geo:tuftGeometry(14,1,.146,true),
    rIn:outerStand.inner,rOut:outerStand.reach,cropGain:1.32,bladeGain:1.02});
  const {mesh:ridgeMesh,compute:surveyStands}=grassLayer({kind:'ridge',grid:0,SP:0,geo:hummockGeometry(),
    rIn:13,rOut:pastureReach,cropGain:1,bladeGain:1});
  const lastRidge=new THREE.Vector2(Infinity,Infinity);
  const lastGrassCell=new THREE.Vector2(Infinity,Infinity);
  let lastRidgeSun=Infinity,lastGrassSun=Infinity,lastSteps=0,lastGrassHeight=Infinity;

  function view(camW:THREE.Vector3,camera:THREE.PerspectiveCamera,eyeFrustum:THREE.Frustum){
    // Reuse only inside 0.4 m and 0.5 degrees. A metre of padding
    // covers translation and rotation even at the 51 m reed limit.
    if(plantEye.distanceToSquared(camW)>.16||Math.abs(plantAim.dot(camera.quaternion))<.9999905||
       camera.projectionMatrix.elements[0]!==plantProjection.x||camera.projectionMatrix.elements[5]!==plantProjection.y){
      grassViewChanged=true;
      plantEye.copy(camW);plantAim.copy(camera.quaternion);
      plantProjection.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
      for(let i=0;i<grassPlanes.length;i++){
        const p=eyeFrustum.planes[i];
        grassPlanes[i].set(p.normal.x,p.normal.y,p.normal.z,p.constant+1);
      }
    }
  }
  function finish(flowers:ReturnType<typeof wildflowers>,reedMesh:THREE.Mesh,reedReach:number,
                  supportsGrass:(s:number,z:number)=>boolean){
    grassLayers.push(flowers);
    function visible(sCam:number,z:number,agl:number,bank:number,fade:number){
      // The distance transform overestimates by at most 8.3%; include
      // the half-cell error plus the horizontal reach of each plant.
      planted=fade>.001&&bank> -(outerStand.reach*1.09+4)&&supportsGrass(sCam,z);
      const distant=agl<pastureReach+400;
      if(distant&&!ridgeMesh.visible)grassViewChanged=true;
      ridgeMesh.visible=distant;
      for(const {meshes,reach,outer} of grassLayers){
        const show=planted&&(!outer||agl<reach+24)&&bank> -(reach*1.09+4);
        if(show&&!meshes[0].visible)lastGrassSun=Infinity;
        for(const mesh of meshes)mesh.visible=show;
      }
      const reeds=planted&&(regionAt(sCam).basins>.09||waterMeadow(sCam,z)>.04)&&Math.abs(bank)<reedReach*1.09+4;
      if(reeds&&!reedMesh.visible)grassViewChanged=true;
      reedMesh.visible=reeds;
    }
    // A compute pass is ordered: roots, traits, then their indirect lists.
    // Submit once, even when all vegetation bands move together.
    const batch:THREE.ComputeNode[]=[];
    function run(renderer:THREE.WebGPURenderer,cell:THREE.Vector2,height:number,sun:number,steps:number){
      // Wind, the direct light and cast shadows are live in the material.
      // Recompute planting on a move, a footfall, or a change in sky fill.
      // A moving sun or fresh print changes the blades but cannot
      // move the triangle under them. Refresh heights only on travel
      // or on entry into a newly visible planting band.
      batch.length=0;
      const moved=lastGrassSun===Infinity||!lastGrassCell.equals(cell)||
        Math.abs(lastGrassHeight-height)>.25;
      if(planted&&(moved||lastSteps!==steps||Math.abs(sun-lastGrassSun)>.00032)){
        if(moved){
          batch.push(seedMesh.visible?roots.wide:roots.survey);
          grassViewChanged=true;
          lastGrassCell.copy(cell);lastGrassHeight=height;
        }
        const resample=moved||Math.abs(sun-lastGrassSun)>.00032;
        for(const layer of grassLayers)if((resample||layer.tracked)&&layer.meshes[0].visible)
          batch.push(layer.compute);
        if(resample)lastGrassSun=sun;
        lastSteps=steps;
      }
      // Coarse stands also run in flight, independently of the costly
      // footstep and blade survey. A change of pitch is not a new draw.
      const u=Math.round(cell.x*GSP/pastureSnap),v=Math.round(cell.y*GSP/pastureSnap);
      const shifted=u!==lastRidge.x||v!==lastRidge.y;
      if(ridgeMesh.visible&&(shifted||Math.abs(sun-lastRidgeSun)>.00032)){
        batch.push(surveyStands);
        // Light changes radiance, not coverage. Recompacting an
        // unchanged disc can reorder nearly coplanar distant tips.
        lastRidge.set(u,v);lastRidgeSun=sun;grassViewChanged||=shifted;
      }
      if((planted||ridgeMesh.visible)&&grassViewChanged){
        if(planted)batch.push(...grassCull);
        if(seedMesh.visible)batch.push(...seedCull);
        if(ridgeMesh.visible)batch.push(...ridgeCull);
        if(reedMesh.visible)batch.push(...reedCull);
        grassViewChanged=false;
      }
      if(batch.length)renderer.compute(batch);
    }
    return {visible,run};
  }
  return {compact,reedCull,view,finish};
}
