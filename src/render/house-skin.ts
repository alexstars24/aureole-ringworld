// The masonry kit stores metres on the face. U crosses a sawn piece,
// V follows the fibres. Only a cut end exposes the rings. Widths below
// are screen footprints in metres, never a fixed radius around the eye.
import type * as T from 'three/webgpu';
import { Fn, varying, attribute, vec2, vec3, abs, sin, float, int, step, dot, fract, select, mix, normalize,
  smoothstep, dFdx, dFdy, max, min, hash, clamp, round, floor, texture, positionWorld, cameraPosition, length } from 'three/tsl';
import { R } from '../ring/const.ts';
import { vault } from '../ring/formations.ts';
import { nurseryWalk } from '../ring/strata.ts';
import { DECK, COPPER_PAN, FRONT, WOOD, JOINERY, STONE, TREAD, ROOF, CLOTH, CALCITE, GLASS, ROSE, LANTERN, KARST, EARTH,
  ENDGRAIN, METAL, GLAZE, LINEN, PAPER, SHOOT } from './masonry-kit.ts';
import { WEAVE, RUNNER } from './weavings.ts';
import { WEAVE_LAYER, KARST_LAYER, EARTH_LAYER, FISSURE_LAYER, HEARTWOOD, SLATE, REED,
  WEATHER, FABRICS, ROSE_LAYER, SOD, seam, reliefNormal } from './surfaces.ts';
import type { softContacts } from './shadows.ts';

function carpentry(u:any,v:any,foot:any,key:any,logs:any,planks:any,end:any){
  const cut=select(logs,vec2(v,u),vec2(u,v));
  const across=select(logs,foot.y,foot.x),along=select(logs,foot.x,foot.y);
  const course=select(logs,.283,.213);
  const board=cut.x.div(course).floor();
  // Offset signed plank numbers before using the unsigned hash. The same
  // phase determines the butt, the position on the parent tree and the dye.
  const phase=hash(board.add(65536).add(key.mul(3104).floor().mul(131)));
  const run=cut.y.add(phase.mul(3.23));
  const plank=seam(cut.x,.213,.0063,across);
  const whole=float(1).sub(smoothstep(.67,2.75,along));
  const butt=seam(run,3.23,.0051,along);
  const edge=seam(cut.x,.283,.019,across);
  const wide=float(1).sub(smoothstep(.073,.316,across));
  const arch=sin(fract(cut.x.div(.283)).mul(Math.PI)).sub(.637).mul(.36).mul(wide);
  const join=select(logs,edge.mul(.52).sub(arch),max(plank,butt.mul(wide)).mul(.52));
  const newEnd=hash(board.add(3072).mul(79).add(run.div(3.23).floor()).add(17000));
  const palette=phase.sub(.5).mul(.334).add(select(logs,0,newEnd.sub(.5).mul(.142).mul(whole)));
  const separate=palette.mul(wide).sub(join);
  const pith=cut.add(vec2(key.mul(.082).sub(.037),key.mul(.064).sub(.049)));
  const radius=length(pith.mul(vec2(1.07,.966)));
  const endR=radius.add(sin(pith.x.mul(19).sub(pith.y.mul(11)).add(key.mul(31))).mul(.006));
  // A cross-cut keeps slower bands of summer wood once the fine
  // rings merge. Filter both by the projected width of the face.
  const px=max(across,along);
  const year=endR.mul(key.mul(63).add(129)).add(sin(radius.mul(24)).mul(.93));
  const rings=sin(endR.mul(551).add(sin(year).mul(.97))).mul(.14)
    .mul(smoothstep(.009,.002,px)).add(sin(year).mul(.043).mul(smoothstep(.026,.006,px)));
  const value=select(end,rings.sub(.115),select(planks.or(logs),separate,0)).add(1);
  const shift=key.add(select(planks.or(logs),phase,0));
  return {cut,value,shift:vec2(shift.mul(.786),shift.mul(1.559))};
}

export function houseSkin(m:T.MeshStandardNodeMaterial,map:T.DataArrayTexture,contacts:ReturnType<typeof softContacts>){
  // Use a continuous pixel-centre footprint for stone grain. The centroid
  // jumps as a different sample is covered on a slow pan across a stair.
  const meta=varying(attribute('bmeta','vec2'),'vFaceMetres');
  const meta2=varying(attribute('bmeta2','vec2'),'vFaceKey').setInterpolation('flat'),paint=varying(attribute('bcol','vec4'),'vFacePaint').setInterpolation('flat');
  // Only the identifier is flat. Weather and turf belong to the
  // corners, not to the first vertex of each triangle.
  const bcol=varying(attribute('bcol','vec4').rgb,'vPigment').mul(2);
  const u=meta.x,vv=meta.y,code=round(paint.w.mul(65535)),kind=code.mod(8),pat=code.div(8).floor();
  // A face identifier is constant, but interpolating it across a thin
  // triangle can straddle an integer hash boundary (especially indoors).
  const len=meta2.x,seed=meta2.y;
  const dist=length(positionWorld.sub(cameraPosition));
  const faceUV=vec2(u,vv),foot=dFdx(faceUV).abs().add(dFdy(faceUV).abs());
  const span=max(foot.x,foot.y),thread=float(1).sub(smoothstep(.011,.057,span));
  // ---- windows and doors (walls only) ----
  const isWall = kind.lessThan(2);
  const nWin = max(floor(len.sub(1.4).div(2.4)).add(1), float(0));
  const start = len.sub(nWin.sub(1).mul(2.4)).div(2);
  const kWin = clamp(round(u.sub(start).div(2.4)), float(0), max(nWin.sub(1), float(0)));
  const cWin = start.add(kWin.mul(2.4));
  const doorSlot = kind.equal(FRONT).and(abs(cWin.sub(len.div(2))).lessThan(1.1));
  // Terrace facades have a separate metric panel for each storey. Never
  // squeeze a second set of loft windows beneath their cornices.
  const panel=seed.greaterThan(1), head=select(panel,2.24,1.65);
  // Intersect a pixel with each finite opening, including the 70 mm
  // cross. A periodic crossbar produced a second one in tall windows.
  const row1=vv.lessThan(2.5);
  const eligible=isWall.and(len.greaterThan(1.5)).and(doorSlot.not())
    .and(nWin.greaterThan(.5)).and(row1.or(panel.not()));
  const x=abs(u.sub(cWin)),y=abs(vv.sub(select(row1,head.add(.9).mul(.5),3.075)));
  const halfY=select(row1,head.sub(.9).mul(.5),.325);
  const extent=(d:any,r:any,w:any)=>min(float(r).mul(2),float(r).add(w.mul(.5)).sub(d)).div(w).clamp(0,1);
  const pixel=foot.max(.00025);
  const frameArea=select(eligible,extent(x,.42,pixel.x).mul(extent(y,halfY.add(.1),pixel.y)),0);
  const openX=extent(x,.32,pixel.x).sub(extent(x,.035,pixel.x));
  const openY=extent(y,halfY,pixel.y).sub(extent(y,.035,pixel.y));
  const opening=select(eligible,openX.mul(openY),0);
  const glass=code.equal(GLASS),pane=select(glass,1,opening);
  const door = kind.equal(FRONT).and(abs(u.sub(len.div(2))).lessThan(0.5)).and(vv.lessThan(2.0)).and(vv.greaterThan(-0.1));

  const log=isWall.and(pat.equal(4)),planked=isWall.and(pat.equal(3)).or(kind.equal(JOINERY)).or(door);
  const timber=kind.equal(WOOD).or(planked).or(log),end=code.equal(ENDGRAIN);
  const metal=code.equal(METAL),glaze=code.equal(GLAZE),linen=code.equal(LINEN),paper=code.equal(PAPER);
  const calcite=code.equal(CALCITE),rock=code.equal(KARST),soil=code.equal(EARTH);
  const rose=code.equal(ROSE),runner=code.equal(RUNNER),woven=code.equal(WEAVE).or(runner);
  const roof=kind.equal(ROOF),tile=roof.and(pat.equal(0)),slate=roof.and(pat.equal(3));
  const reed=roof.and(pat.equal(1).or(pat.equal(4))),turf=roof.and(pat.equal(2)).or(code.equal(SHOOT));
  const sheet=roof.and(pat.equal(5)),brick=isWall.and(pat.equal(2));
  const tread=code.equal(TREAD);
  const stone=tread.or(code.equal(STONE)).or(code.equal(STONE+8)).or(isWall.and(pat.equal(1))).and(door.not());
  const plaster=isWall.and(stone.or(brick).or(timber).not());
  const mineral=rock.or(soil).or(calcite);
  const marked=kind.equal(WOOD).or(kind.equal(JOINERY)).and(len.greaterThan(0));
  const key=select(marked,len,fract(seed.mul(.7681)));
  const wood=carpentry(u,vv,foot,key,log,planked,end);
  const vertical=normalize(vec3(positionWorld.x.negate(),positionWorld.y.negate(),0));
  const slope=dot(normalize(attribute('normal','vec3')),vertical);
  const flat=abs(slope).greaterThan(.91);
  // Select per face on natural rock. Use actual height along the ring for
  // strata and weather, so a course survives across separate pieces.
  const axial=vec3(vertical.y,vertical.x.negate(),0);
  // Choose the projection from the authored normal. Millimetre-scale
  // derivatives of kilometre coordinates switched axes on a slow pan.
  const face=attribute('normal','vec3');
  const pitch=abs(dot(face,axial)),rise=abs(dot(face,vertical));
  const level=float(R).sub(length(positionWorld.xy));
  const east=positionWorld.x.mul(Math.cos(vault.s/R)).add(positionWorld.y.mul(Math.sin(vault.s/R)));
  const course=level.add(positionWorld.z.mul(.236)).sub(east.mul(.087));
  const across=select(pitch.greaterThan(abs(face.z)),positionWorld.z,east);
  const cutUV=select(rise.greaterThan(max(pitch,abs(face.z))),vec2(east,positionWorld.z),
    vec2(across.add(level.mul(.087)),course));
  const rough=kind.equal(STONE).or(bcol.r.lessThan(.36));
  const single=stone.and(len.lessThan(0));
  const rockScan=select(flat,2,select(rough,1,0));
  const masonry=select(brick,5,select(plaster.or(tread).or(single),FISSURE_LAYER,rockScan));
  const sloping=select(tile,4,select(slate,SLATE,select(reed,REED,select(turf,SOD,select(sheet,FISSURE_LAYER,1)))));
  const built=select(timber,HEARTWOOD,select(linen.or(paper),FABRICS,select(roof,sloping,masonry)));
  const scan=select(rock.or(calcite),KARST_LAYER,select(soil,EARTH_LAYER,built));
  const scale=select(tile,4.35,select(slate,3.63,select(reed,2.9,select(turf,5.22,
    select(brick,1.95,select(plaster,2.22,select(flat,2.35,select(rough,2.32,2.78))))))));
  const scale0=select(tread.or(single),2.46,select(rock,2.85,select(soil,3.17,select(calcite,1.6,scale))));
  // Cut sod has straight joints; the wild cap must never use roof tiles.
  const strip=positionWorld.x.atan(positionWorld.y.negate()).mul(R);
  const wallU=select(pitch.greaterThan(abs(face.z)),positionWorld.z,strip);
  const path=select(flat,vec2(strip,positionWorld.z),vec2(wallU,level));
  const meadowUV=path.add(vec2(level.mul(.46),level.mul(-.19)));
  // Coursed masonry shares a datum across buttresses, rear faces,
  // returns and plinths. A dressed shaft must keep its unrolled arc
  // length even where the normal crosses an axial projection.
  const bonded=stone.or(brick).and(tread.or(single).not()).and(flat.or(max(pitch,abs(face.z)).greaterThan(.97)));
  const dressed=select(bonded,path,faceUV);
  const metres=select(rock,cutUV,select(timber,wood.cut,select(soil,meadowUV,dressed)));
  const paintedGlass=rose.or(woven);
  const uv=select(paintedGlass,metres,metres.div(select(timber,vec2(1.36,4.4),vec2(scale0))));
  // Derive both the mip and tangent from continuous coordinates. Moving
  // a board to a different part of the scan never blurs its neighbour.
  const du=dFdx(uv),dv=dFdy(uv);
  const stoneShift=select(single,vec2(len.mul(.83),len.mul(.59)),vec2(0));
  // Slide whole courses sideways between vertical repeats. Keep the
  // original mortar datum, a common address on adjacent buttresses,
  // and unbroken derivatives even where the quarry cut changes.
  const coursed=stone.or(brick).and(single.or(flat).or(tread).not());
  const courseBand=uv.y.floor();
  const slip=hash(courseBand.add(16384)).mul(.83);
  const bond=select(coursed,vec2(slip,0),vec2(0));
  const shift=select(timber,wood.shift,select(paintedGlass.or(rock).or(soil).or(bonded).or(single),stoneShift,vec2(key.mul(.73),key.mul(.46))));
  const photo=texture(map,uv.add(shift).add(bond)).depth(int(select(rose,ROSE_LAYER,select(woven,WEAVE_LAYER,scan)))).grad(du,dv);
  // Where the lime has let go the second layer is actual underlying
  // rubble; it reads at street scale. On other surfaces it is fine relief.
  const grainScale=select(metal,vec2(1.63,7.91),vec2(1));
  const poreUV=metres.mul(grainScale).mul(select(plaster,vec2(1.12),select(timber,vec2(2.1,.695),select(rock,vec2(1.32),select(flat.or(tread),vec2(1.86),vec2(1.23))))));
  // The dressed scan already has mortar. A smaller copy used as pores
  // drew a second wall across every block, especially on stair treads.
  const chips=rock.or(soil).or(stone).or(brick);
  const micro=select(chips.or(plaster),FISSURE_LAYER,select(turf,EARTH_LAYER,select(mineral,scan,select(timber,3,1))));
  // Cut across the face grain, not at a multiple of the dressed scan.
  const fracture=vec2(path.x.mul(.81).sub(path.y.mul(.586)),path.y.mul(.81).add(path.x.mul(.586)));
  // Sample the grain of the piece, not a second course. Use the
  // continuous metric chart for the footprint, before moving a plank.
  const poreChart=select(bonded,fracture.mul(2.71),
    poreUV.mul(select(chips.or(plaster),1.61,select(timber,1.42,1))));
  const poreSite=poreChart.add(select(bonded,vec2(0),shift.yx));
  const pores=texture(map,poreSite).depth(int(micro)).grad(dFdx(poreChart),dFdy(poreChart));
  const px=max(length(dFdx(metres)),length(dFdy(metres)));
  const fine=float(1).sub(smoothstep(.037,.21,px));
  const detail=select(end,fine.mul(.36),select(rock.or(soil),fine.mul(.71),
    select(calcite,.09,select(timber,.84,select(stone.or(brick),1.08,select(turf,1.19,select(roof,.38,0))))).mul(fine)));
  const baseGain=select(mineral,select(rock,1.28,select(soil,.93,.15)),mix(float(0),
    select(timber,.724,select(stone,1.12,select(tile.or(brick),.94,select(roof,select(turf,.976,select(sheet,.25,.84)),select(plaster,.63,0))))),frameArea.oneMinus()));
  // Slow changes survive the fine scans. The fall line is common to
  // adjoining walls, but along the roof it follows the actual pitch.
  const weatherUV=select(roof,faceUV.add(key.mul(6.17)),path);
  const wash=texture(map,weatherUV.div(vec2(24000/2459,13.73))).depth(int(WEATHER));
  const rain=wash.r.sub(.5);
  const drip=wash.g,lichen=wash.b;
  const striped=mix(vec3(.787,.774,.787),vec3(1.149,1.125,1.043),wash.r);
  const sheetJoint=seam(u,COPPER_PAN,.032,foot.x);
  // Exposed standing folds shed water; recessed laps collect it.
  // Stagger the cross seams rather than stamping a rectangular grid.
  const lap=seam(vv.add(u.div(COPPER_PAN).floor().mod(2).mul(1.45)),2.9,.021,foot.y);
  const ridge=seam(u.add(.045),COPPER_PAN,.023,foot.x);
  const seamTone=sheetJoint.mul(-.36).sub(lap.mul(.19)).add(ridge.mul(.29)).add(1);
  // A replacement sheet ages separately from its neighbours. Filter the
  // individual pans before they become thinner than a pixel.
  const pan=u.div(COPPER_PAN).floor();
  const wholePan=float(1).sub(smoothstep(.291,.807,foot.x));
  const fold=hash(pan.add(997)).sub(.5).mul(.246).mul(wholePan);
  const row=vv.add(pan.mod(2).mul(1.45)).div(2.9).floor();
  const age=hash(pan.add(row.mul(137)).add(23561)).sub(.5).mul(wholePan)
    .mul(float(1).sub(smoothstep(.61,2.34,foot.y)));
  const bloom=smoothstep(-.45,.64,rain.mul(.58).add(lichen.mul(.177)).sub(drip.mul(.086))
    .add(.094).add(age.mul(.23)).add(fold.mul(.91)));
  const verdigris=bloom.add(drip.mul(.22)).sub(ridge.mul(.32)).clamp(0,1);
  const copper=mix(vec3(1.47,.81,.59),vec3(.83,1.18,1.12),verdigris)
    .mul(seamTone).mul(drip.mul(-.173).add(1.092).add(fold));
  const eave=smoothstep(.0,.66,vv);
  const damp=drip.mul(eave.oneMinus().mul(.49).add(.17)).add(lichen.mul(.38));
  const clump=select(reed,vec3(.85,.942,.604),vec3(.878,.911,.832));
  const oldRoof=mix(vec3(1),clump,damp).mul(striped).mul(eave.mul(.23).add(.77))
    .mul(select(sheet,copper,vec3(1)));
  const dose=select(reed,vec3(.9,.87,.801),select(slate,vec3(.924,.997,1.073),select(sheet,vec3(1.096,1,.957),vec3(.835,.728,.623))));
  // At the eaves water collects in the plugs. High down and new
  // repairs bleach in patches; the forest roof is steeper and damper.
  const flush=smoothstep(.239,.986,wash.r.add(photo.b.mul(.312)).sub(drip.mul(.249)).sub(lichen.mul(.16)));
  const dry=smoothstep(.4,4.8,vv.add(rain.mul(1.74))).mul(.22).add(flush.mul(.75))
    .add(slope.sub(.79).mul(.57)).clamp(0,1);
  const moss=mix(vec3(.427,.639,.469),vec3(1.32,.919,.664),dry)
    .mul(eave.mul(.233).add(.766)).mul(lichen.mul(.265).add(.89));
  const sill=abs(u.sub(cWin)).sub(.37).abs();
  const run=float(1).sub(smoothstep(.012,.18,sill.add(rain.mul(.08))));
  const below=float(1).sub(smoothstep(.77,.91,vv));
  const stream=run.mul(below).mul(step(1.5,len)).mul(smoothstep(0,.63,vv)).mul(drip.add(.37));
  const splash=float(1).sub(smoothstep(.036,.93,vv.add(rain.mul(.64)).add(drip.mul(.134))));
  const outside=seed.greaterThanEqual(0);
  const weather=select(outside,1,.24);
  const salt=splash.mul(.31).add(stream.mul(.34)).add(drip.mul(.122)).mul(weather);
  const edgeWear=lichen.mul(.488).add(drip.mul(.139)).add(photo.b.sub(.5).mul(.49)).add(rain.mul(.29));
  const bare=smoothstep(.308,.684,edgeWear.add(splash.mul(.588)).add(stream.mul(.477))).mul(weather);
  const tooth=select(metal,fine.mul(.19),select(plaster,bare.mul(.97).add(.53).mul(fine),detail));
  const gain=select(end,.29,baseGain.mul(select(stone.or(rock),
    smoothstep(.41,.032,px).mul(.65).add(.54),1)));
  const patina=mix(vec3(1.016,1,.982),vec3(.508,.451,.356),salt)
    .mul(striped).mul(mix(vec3(1),vec3(.683,.749,.477),splash.mul(lichen)));
  const panelJoint=seam(u,1.25,.024,foot.x).max(seam(vv,1.1,.024,foot.y));
  const wallTone=patina.mul(select(pat.equal(5),float(1).sub(panelJoint.mul(.53)),float(1)))
    .mul(smoothstep(-.11,1.23,vv).mul(.205).add(.795));
  const exposed=slope.max(0).mul(.19).add(.81);
  const pale=drip.mul(.108).add(lichen.mul(.095)).add(slope.max(0).mul(.146))
    .add(wood.value.sub(1).mul(.34)).mul(exposed);
  const timberTone=mix(vec3(.82,.771,.701),vec3(1.089,1.22,1.43),pale)
    .mul(wood.value).mul(select(code.equal(DECK),seam(vv,nurseryWalk.board,.009,foot.y).mul(-.43).add(1),1))
    .mul(rain.mul(.43).add(key.mul(.181)).add(.903));
  const chalk=vec3(.841,.812,.779).mul(select(isWall,vec3(1),striped));
  const lime=mix(vec3(1.026,1.014,.998),vec3(.634,.619,.574),bare);
  const finish=select(timber,timberTone,select(stone,select(flat,vec3(.58,.556,.531),chalk),
    select(roof,select(turf,moss,oldRoof.mul(dose)),select(plaster,lime,vec3(.88,.863,.836)))));
  let alb:any=bcol.mul(finish).mul(select(isWall,wallTone,vec3(1)));
  alb=alb.mul(photo.b.sub(.5).mul(2.04).mul(gain).add(1).clamp(.19,1.79))
    .mul(pores.b.sub(.5).mul(tooth).add(1));
  const scaleFilter=float(1).sub(smoothstep(.14,.8,px));
  const layerH=course.add(photo.b.mul(.47)).add(pores.b.mul(.131)).add(rain.mul(.44))
    .add(sin(course.mul(.438).add(east.mul(.031))).mul(.56));
  // Weather cuts across bedding; the lip and the underside share its
  // height but recesses keep darker, damp stone rather than equal stripes.
  const joint=layerH.add(lichen.mul(1.83)).sub(drip.mul(.76));
  const openingBed=smoothstep(.55,.94,sin(joint.mul(2.14)).add(rain.mul(.65)));
  const beds=openingBed.mul(scaleFilter).mul(-.113).add(.982)
    .add(sin(layerH.mul(.83)).mul(.063)).add(slope.min(0).mul(.093));
  const growth=sin(level.mul(12.8).add(photo.b.mul(2.72))).mul(.043).mul(fine).add(.982);
  const seepage=smoothstep(14,9.6,level.add(rain.mul(3)).add(photo.b)).mul(drip.mul(.62).add(.38));
  const calcic=mix(vec3(.82,.875,.908),vec3(1.08,1.017,.946),lichen);
  const rockTint=mix(calcic,vec3(.51,.66,.613),seepage).mul(beds);
  const lostSoil=smoothstep(.84,.18,slope.add(rain.mul(.57)).add(pores.b.sub(.5).mul(.53)));
  const turfTint=mix(vec3(.76,1.03,.69),vec3(1.21,.911,.713),lostSoil).mul(striped);
  alb=alb.mul(select(rock,rockTint,select(soil,turfTint,select(stone.and(flat),calcic,vec3(select(calcite,growth,1))))));
  // Painted borders and weave sit on the cloth, never in the timber.
  const edge=min(u,float(1.30).sub(u)),border=min(edge,min(vv,len.sub(vv)));
  // Keep the width of the woven bands as the banner recedes. Once a
  // lozenge is smaller than a pixel its dyed area is 2 * .31 squared.
  const band=extent(border.sub(.056).abs(),.01,span.max(.00025))
    .add(extent(border.sub(.118).abs(),.022,span.max(.00025))).min(1);
  const lozenge=abs(fract(u.div(.20)).sub(.5)).add(abs(fract(vv.div(.27)).sub(.5)));
  const weave=span.mul(3.2).max(.003);
  const ink=mix(smoothstep(weave.add(.31),float(.31).sub(weave),lozenge),.1922,smoothstep(.038,.19,span));
  const hem=extent(min(vv,len.sub(vv)).sub(.24).abs(),.08,span.max(.00025)).mul(ink);
  const cloth=mix(bcol,vec3(.63,.47,.28),max(band,hem)).mul(sin(vv.mul(132)).mul(.03).mul(thread).add(.91));
  const yarn=photo.r.mul(vec3(.82,.67,.42)).add(photo.g.mul(vec3(.62,.295,.061))).add(photo.b.mul(bcol).mul(1.35));
  const wool=mix(bcol.mul(.77),vec3(.53,.343,.149),photo.a.sub(.095).max(0));
  alb=select(woven,select(runner,wool,yarn),select(code.equal(CLOTH),cloth,alb));
  alb=select(linen.or(paper),bcol.mul(photo.b.sub(.5).mul(select(linen,1.28,.51)).add(.89)),alb);
  // Weather gathers below the lip of metalwork. Preserve the softer
  // mineral stain after the fine grain of the surface has receded.
  const alloy=lichen.mul(-.56).sub(drip.mul(.32)).add(slope.mul(.09))
    .add(pores.b.sub(.5).mul(fine).mul(.27)).add(.99).clamp(0,1);
  const oxide=mix(vec3(.42,.676,.634),vec3(1.03,.95,.786),alloy);
  alb=select(metal,bcol.mul(oxide).mul(wash.r.mul(.43).add(.84)),alb);
  alb=select(glaze,bcol.mul(photo.b.sub(.5).mul(.23).add(.97)).mul(striped),alb);
  // The fine fracture scan is rotated in the wall plane. Rotate its
  // slope back before combining it with the main dressed surface.
  const chip=pores.rg.sub(.5);
  const slopes=select(bonded,vec2(chip.x.mul(.81).add(chip.y.mul(.586)),
    chip.y.mul(.81).sub(chip.x.mul(.586))),chip);
  const relief=photo.rg.sub(.5).mul(1.91).mul(gain).add(slopes.mul(tooth));
  m.normalNode=reliefNormal(du,dv,relief);
  // Window openings and their light share a single physical address.
  const frame=vec3(.13,.09,.06).mul(drip.mul(.24).add(.896));
  // The frame and pane have disjoint coverage. Keep the wall colour
  // outside the opening, even when it occupies a fraction of a pixel.
  alb=alb.mul(select(glass,0,frameArea.oneMinus())).add(frame.mul(frameArea.sub(opening)));
  const diamond=abs(fract(u.mul(4.05)).sub(.5)).add(abs(fract(vv.mul(2.8)).sub(.5)));
  const lead=mix(float(1).sub(smoothstep(.012,.048,abs(diamond.sub(.5)))),.116,smoothstep(.017,.072,span));
  const view=normalize(cameraPosition.sub(positionWorld));
  const sky=dot(view,vertical).negate().add(.2).clamp(0,1);
  const reflected=mix(vec3(.018,.033,.042),vec3(.108,.174,.196),sky)
    .mul(sin(vv.mul(2.6).add(u.mul(.89))).mul(.19).add(.93));
  const ripple=drip.mul(.347).add(rain.mul(.21)).add(.783);
  alb=alb.add(mix(reflected.mul(ripple),vec3(.023,.027,.028),lead).mul(pane));
  const enamel=photo.rgb.mul(photo.rgb).mul(.74);
  const horn=mix(reflected.mul(.8),bcol,drip.mul(.223).add(sky.mul(.316)).add(.214));
  alb=select(code.equal(LANTERN),horn,alb);
  alb=select(rose,enamel.mul(.68).add(reflected.mul(.27)),alb);
  const painted=alb;
  // Schedule the shared samples before branching on the finish. Placing
  // them inside a chain of selects duplicated both reads and derivatives.
  alb=Fn((builder:any)=>{
    // House faces are opaque. The depth pass only needs their silhouette.
    if(builder.material?.isShadowPassMaterial)return vec3(1);
    wash.toConst();metres.toConst();shift.toConst();uv.toConst();
    photo.toConst();pores.toConst();gain.toConst();
    return painted.mul(contacts.factor(positionWorld,dist));
  })();
  m.colorNode=alb;
  // Damp joints hold a narrower highlight than dry, chipped faces.
  // Follow water already carried down the wall. A slab high in a tower
  // should not grow a second wet foot at the start of every face.
  const dampStone=select(coursed,drip.mul(.28).add(stream.mul(.49)).add(splash.mul(.36))
    .mul(weather).mul(smoothstep(.65,.27,photo.b)),0);
  const roughness=select(timber,pores.b.mul(.18).add(.656),select(tile,.68,select(slate,.733,
    select(plaster,bare.mul(.177).add(.762),select(rock,seepage.mul(-.374).add(.933),.915)))))
    .add(photo.b.sub(.5).mul(.36).mul(gain)).sub(drip.mul(.071)).sub(dampStone.mul(.23)).clamp(.51,1);
  const polished=select(calcite.or(rose).or(code.equal(LANTERN)),.32,select(metal,alloy.mul(-.38).add(.676),select(sheet,verdigris.mul(.32).add(.284),select(glaze,photo.b.mul(.159).add(.227),mix(roughness,.32,pane)))));
  // Fine metalwork and coloured glass occupy only a fraction of
  // a pixel at distance. Integrate unresolved facets in squared slope
  // space before lighting, including at a moving penumbra.
  const variance=smoothstep(.004,.043,px).mul(.15).mul(smoothstep(.68,.39,polished));
  m.roughnessNode=polished.pow(4).add(variance).min(1).sqrt().sqrt();
  m.metalnessNode=select(metal,alloy.mul(.45).add(.27),select(sheet,verdigris.mul(-.49).add(.65),0));
  return {code,kind,seed,kWin,vv,alb,bcol,pane,glass,lead,calcite,growth,view,rose,enamel,ripple};
}
