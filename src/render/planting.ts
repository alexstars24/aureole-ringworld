// A root survey is shared by stems, flowers and reeds. Keep visibility,
// resampling and draw compaction together, independent of the water pass.
import * as THREE from 'three/webgpu';
import {Fn,attribute,vec2,vec3,vec4,float,sin,cos,varying,mix,max,positionWorld,normalize,dot,length,
  select,transformNormalToView,smoothstep,fract,instanceIndex,instancedArray,positionGeometry} from 'three/tsl';
import {ambient,lampLight} from './light.ts';
import {blown,brush,heading} from './wind.ts';
import {stripView} from './surfaces.ts';
import {waterMeadow} from '../ring/rain-shadow.ts';
import {regionAt} from '../ring/regions.ts';
import type {wildflowers} from './wildflowers.ts';
import { plantCulling, lastStep, meadowBed, meadowCells, outerStand, grassCuts, grassGrid, stagger, meadowPoint, relativeTo, tuftGeometry } from './meadow-cells.ts';

export const GSP=grassCuts[0].pitch;
type Inputs={
  surveyDistance:(p:any,h:any)=>THREE.Node<"float">;scene:THREE.Scene;roots:ReturnType<typeof meadowBed>;printCount:number;
  meadowAt:(s:any,z:any)=>any;
  frame:(s:any)=>any;fr2:(frame:any,v:any)=>any;bend:(s:any,h:any,z:any)=>any;shadowFn:(point:any)=>any;
  grassCentre:any;soles:any;uSun:any;uSunE:any;uCamPos:any;uCamS:any;
  uTime:THREE.Node<"float">;uPx:THREE.Node<"float">;uFeet:any;uGrassFade:THREE.Node<"float">;
};
export function createPlanting({scene,roots,grassCentre,surveyDistance,meadowAt,soles,printCount,
  frame,fr2,bend,shadowFn,uSun,uSunE,uCamPos,uCamS,uTime,uPx,uFeet,uGrassFade}:Inputs){
  // Cull tufts after planting, not when shading each blade. Keep the
  // address of the original cell for gusts, bent stems and footprints.
  // Keep a conservative envelope around the last plant submission.
  // Tiny turns and sunlight alone do not change which plants are alive.
  const plantEye=new THREE.Vector3(Infinity,Infinity,Infinity),plantAim=new THREE.Quaternion(),plantProjection=new THREE.Vector2();
  const grassPlanes=Array.from({length:5},()=>new THREE.Vector4());
  const compact=plantCulling(grassPlanes);
  const grassCull:THREE.ComputeNode[]=[],seedCull:THREE.ComputeNode[]=[];
  const reedCull:THREE.ComputeNode[]=[];
  let grassViewChanged=true;
  const grassLayers:{meshes:THREE.Mesh[];reach:number;compute:THREE.ComputeNode;outer?:boolean;tracked?:boolean}[]=[];
  let planted=false;
  // Survey traits once per tuft on travel, not per frame or per vertex.
  // Representation and footprint are the only differences between cuts.
  const grassLayer = (cutPlan:typeof grassCuts[number]) => {
    const {pitch:SP,inner:rIn,full,retire,reach:rOut,blades,segments,breadth}=cutPlan;
    const seedLayer=SP===outerStand.pitch;
    const grid=grassGrid(rOut,SP);
    const geo=tuftGeometry(blades,segments,breadth,seedLayer,SP);
    const cells=meadowCells(grid,SP,rOut), NT=cells.length/2;
    const offsets=instancedArray(cells,'vec2').toReadOnly();
    geo.instanceCount=NT;
    const gA = instancedArray(NT, 'vec4'), gB = instancedArray(NT, 'vec4'), gC = instancedArray(NT, 'vec4');
    const tracks=rIn===0?instancedArray(NT,'vec2'):null;
    const compute=Fn(() => {
      const site:any=offsets.element(instanceIndex);
      const {gs,r1,r3,turn}=meadowPoint(grassCentre,site,SP);
      const gS=gs.x,gZ=gs.y;
      const { hG, gxG, gzG, dens, drying, wheat, greens, wetG, nG2, soil, cut, colony, rank, colour:lea, cured } = meadowAt(gS,gZ);
      if(tracks)tracks.element(instanceIndex).assign(lastStep(gs,grassCentre,soil.and(dens.greaterThan(.02)),soles,printCount,uTime));
      // Thin sparse stands by address, not by shrinking a full field
      // below a pixel. Do not correlate survival with the blade angle.
      const seed=fract(r1.add(r3));
      const survivor=smoothstep(seed.mul(.59).add(.083),seed.mul(.59).add(.29),dens);
      const cover:any=select(soil.and(wheat.or(greens).not()),
        survivor.mul(mix(dens.mul(.56).add(.44),1,drying.mul(.65))),dens);
      const cropHeight=select(wheat,r3.mul(.25).add(.85),r3.mul(.1).add(.25));
      const width=cover.mul(r1.mul(.5).add(.9));
      const pigment=mix(vec3(.99,1.01,.957),mix(vec3(.69,.56,.48),vec3(1.19,1.18,1.32),r1),cured);
      const leaf=lea.mul(pigment).mul(r3.mul(.49).add(.71).add(nG2.mul(.12)));
      const baseCol=select(wheat,vec3(.34,.26,.09),select(greens,vec3(.049,.115,.026),leaf));
      const dayG = shadowFn({ P: bend(gS, hG.add(1), gZ), L: uSun });
      // A single biological height for all three cuts. Only lush
      // swales and old hay carry tall heads; managed grass stays short.
      const age=r3.mul(.38).add(.42).add(wetG.mul(.16));
      const growth=rank.mul(age);
      const rankHead=smoothstep(.66,1.44,growth).mul(cured.max(wetG));
      const shoot=growth.mul(.32).add(.126).min(.46).add(rankHead.mul(.18));
      const stem=mix(shoot,r3.mul(.036).add(.093),cut);
      const crops=wheat.or(greens);
      // A dense crop thins by projected leaf area, not by cutting
      // every plant at the same distance down to its root. Store
      // crop membership in the sign of the spread, no new buffer.
      const grassHeight=select(crops,cropHeight.mul(smoothstep(0,.42,cover)),cover.mul(stem));
      const wildSpread=width.mul(seedLayer?1.19:1).mul(mix(1,colony.mul(.63).add(.59),cured));
      const spread=select(crops,width.mul(seedLayer?1.4:tracks?1:1.32),wildSpread);
      gA.element(instanceIndex).assign(vec4(hG,grassHeight,select(crops,spread.negate(),spread),dayG));
      gB.element(instanceIndex).assign(vec4(baseCol,turn));
      gC.element(instanceIndex).assign(vec4(gxG, gzG, gS, gZ));
    })().compute(NT);
    // Lambert: a blade field reads as a soft diffuse surface
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    // Use the same cell phase for the indirect list and the continuous
    // vertex fade. Crops retain height while their width goes to zero.
    const enter=full-rIn,exit=rOut-retire;
    const windowAt=(turn:any)=>{
      const phase=fract(turn.mul(17.37)).mul(stagger);
      return {start:phase.mul(enter).add(rIn),end:phase.mul(exit).add(retire)};
    };
    const cell=compact(geo,NT,seedLayer?seedCull:grassCull,()=>{
      const a=gA.element(instanceIndex),cell=gC.element(instanceIndex);
      const d=max(length(relativeTo(cell.zw,uCamS)),surveyDistance(cell.zw,a.x));
      const {start,end}=windowAt(gB.element(instanceIndex).w);
      // Two positions within 0.4 m of the cached eye differ by up to
      // 0.8 m. Keep a metre on both sides, including on ascent.
      const inside=d.lessThan(end.add(exit*(1-stagger)+1))
        .and(d.greaterThan(start.sub(1)));
      return {root:bend(cell.z,a.x,cell.w),radius:a.y.mul(2.6).add(a.z.abs().mul(.84)).add(.6),alive:a.y.greaterThan(.005).and(inside)};
    });
    const A4 = gA.element(cell), B4 = gB.element(cell), C4 = gC.element(cell);
    const hG=A4.x,gxG=C4.x,gzG=C4.y,gS=C4.z,gZ=C4.w;
    // Survey infrequently, but taper continuously with the actual eye.
    const dist=length(relativeTo(C4.zw,uCamS));
    // A band is a shell around the eye, not a ring on a map. A plant
    // directly under a flying eye can be in the middle or outer band.
    // Longitude contracts on high ground. Finish the fade before a
    // root can leave the horizontal sampling window, even at altitude.
    const distance=max(dist,surveyDistance(C4.zw,hG));
    // The root address, not frame time or adaptive resolution, sets
    // the handoff. Thin the leaf area first; avoid mowing in rings.
    const {start,end}=windowAt(B4.w);
    const entrance=rIn?smoothstep(0,enter*(1-stagger),distance.sub(start)):float(1);
    const loss=smoothstep(0,exit*(1-stagger),distance.sub(end));
    const fade=loss.oneMinus().mul(entrance).mul(uGrassFade);
    const crop=A4.z.lessThan(0);
    const height=A4.y.mul(select(crop,1,smoothstep(0,.58,fade)));
    const width=A4.z.abs().mul(fade);
    // blade frame in strip space: facing a random direction, bent by a gentle gust field
    const ang = B4.w.mul(6.2832);
    const ca = cos(ang), sa = sin(ang);
    const pl = positionGeometry,blade=attribute('blade','vec4');
    const gust = blown(gS,gZ,uTime);
    // Vary maturity independently within a small fraction of a turn.
    // The angle itself would line up all the exposed seed heads.
    const maturity=fract(B4.w.mul(97));
    const stretch=maturity.sub(.5).mul(blade.z.min(1.2).sub(.46)).mul(.93).add(1);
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
    const spread=seedLayer?width.mul(fract(blade.z.mul(7.13).add(maturity)).mul(.46).add(.77))
      :width.mul(blade.x.mul(maturity.mul(.97).add(.18)).add(1));
    const stalk=attribute('stalk','vec4');
    const culm=stalk.xy.add(stalk.zw.mul(width).mul(seedLayer?1.16:1));
    const offset=select(crop,culm,pl.xz.mul(spread));
    const lx=offset.x,lz=offset.y,ly=pl.y.mul(rise);
    // the tuft turned to a random heading, all of it pushed down-wind (along +s) by the gusts
    const dS = ca.mul(lx).sub(sa.mul(lz)).add(drift.x), dZ = sa.mul(lx).add(ca.mul(lz)).add(drift.y);
    const grade=gxG.mul(dS).add(gzG.mul(dZ));
    const sP = gS.add(dS), zP = gZ.add(dZ);
    const base=hG.add(seedLayer?grade:grade.mul(select(crop,1,blade.x.oneMinus())));
    const hP=base.add(ly).sub(.012);
    m.setupPositionView=stripView;
    m.positionNode = bend(sP, hP, zP);
    (m as any).receivedShadowPositionNode = varying(bend(sP, hP, zP), 'vWorldG' + grid);
    // lit as if facing up (a blade field reads as a soft surface), darker at the root
    const frG = frame(gS);
    // Resolve the lit edge only while it covers a pixel. At grazing
    // distance the opposite sides contribute the average blade colour.
    const pixel=distance.mul(uPx);
    const resolved=smoothstep(.19,seedLayer?4.75:2.21,width.mul(blade.w).div(pixel.max(.0001)));
    const tilt=blade.y.mul(.47).add(blade.z.mul(.3)).mul(resolved);
    const nUp=normalize(fr2(frG,vec3(ca.mul(tilt).sub(gxG.mul(.52)),1,sa.mul(tilt).sub(gzG.mul(.52)))));
    m.normalNode = transformNormalToView(varying(nUp, 'vNG' + grid));
    const baseCol = B4.xyz;
    const rim=blade.y.mul(.32).add(.96).add(gust.sub(.5).mul(.19).mul(blade.x));
    const ear=smoothstep(1.21,1.46,blade.z).mul(smoothstep(.43,.94,maturity));
    const straw=smoothstep(.76,.99,blade.z.add(maturity.sub(.5).mul(.23))).mul(blade.x);
    // Let the surveyed leaf supply the pigment all the way down to
    // the root. The old green sheath recoloured even a fully dry culm.
    const sheath=select(crop,vec3(.42,.38,.29),seedLayer?vec3(.62,.58,.49):vec3(.22,.194,.147));
    const tip=vec3(1.39,1.43,1.27);
    const age=smoothstep(.27,.96,blade.z);
    const fresh=baseCol.mul(mix(sheath,tip,blade.x)).mul(mix(vec3(.94,1,.97),vec3(1.11,.87,.71),age));
    const awn=baseCol.mul(vec3(1.46,1.36,1.17));
    const core=mix(fresh,awn,straw.mul(.64)).mul(rim);
    // A subpixel tuft includes light from adjacent blades. Its
    // triangular area weights the root twice as much as the tip.
    const mean=baseCol.mul(blade.x.mul(seedLayer?.69:.42).add(seedLayer?.78:.84));
    const colG=mix(mean,core.mul(ear.mul(.21).add(1)),resolved);
    // A thin leaf passes skylight. Use the local sun angle rather than
    // a permanent noon tint even when looking into the evening light.
    const lightUp=dot(frG.up,uSun);
    const scatter=ambient(A4.w,float(.86),uSunE,lightUp,dot(nUp,uSun));
    // Sun behind a stand catches the free tips, not the sockets.
    // Apply transmission in the shadowed direct path, never emission.
    const eye=normalize(uCamPos.sub(bend(gS,hG,gZ)));
    const through=dot(eye,uSun).negate().max(0);
    const glint=through.mul(through).mul(smoothstep(-.05,.28,lightUp));
    const head=pl.y.mul(pl.y).mul(glint);
    const shade=blade.x.oneMinus().mul(lightUp.clamp(0,1).mul(-.24).add(.38));
    const lit=colG.mul(vec3(1.03,.84,.38).mul(head).add(shade.oneMinus()));
    const diffuse=varying(lit, 'vColG' + grid);
    m.colorNode=diffuse;
    const fill=scatter.add(lampLight(positionWorld,A4.w));
    m.emissiveNode = varying(colG.mul(fill), 'vAmbG' + grid);
    const mesh = new THREE.Mesh(geo, m);
    mesh.name="Grass "+grid;
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    scene.add(mesh);
    grassLayers.push({meshes:[mesh],reach:rOut,compute,outer:seedLayer,tracked:!!tracks});
    return mesh;
  };
  const seedMesh=grassCuts.map(grassLayer).at(-1)!;
  const lastGrassCell=new THREE.Vector2(Infinity,Infinity);
  let lastGrassSun=Infinity,lastSteps=0,lastGrassHeight=Infinity;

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
      if(planted&&grassViewChanged){
        batch.push(...grassCull);
        if(seedMesh.visible)batch.push(...seedCull);
        if(reedMesh.visible)batch.push(...reedCull);
        grassViewChanged=false;
      }
      if(batch.length)renderer.compute(batch);
    }
    return {visible,run};
  }
  return {compact,reedCull,view,finish};
}
