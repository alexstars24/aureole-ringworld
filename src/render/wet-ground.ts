// The visible toe, grass exclusion and submerged pass share one bank
// model. No independent shoreline or scatter noise in the deep pass.
import type {DataTexture} from 'three/webgpu';
import {Fn,If,cameraPosition,cross,dFdx,dFdy,dot,exp,float,int,length,max,mix,normalize,positionWorld,smoothstep,texture,transformNormalToView,vec2,vec3} from 'three/tsl';
import {L,type loadGround} from './ground.ts';
import {ambient} from './light.ts';
import {ringUV,soilSamples} from './land-grain.ts';
import {stripUV} from './ground-relief.ts';
import {bedFocus} from './water-light.ts';

type BankInputs={
  ground:Awaited<ReturnType<typeof loadGround>>;
  gradTex:DataTexture;noiseTex:DataTexture;rTex:DataTexture;sTex:DataTexture;
  uUnder:any;localStrip:import('three/webgpu').Node<'vec3'>;coarseShare:any;uTime:any;uSun:any;uSunE:any;
  frame:(s:any)=>any;shadowFn:(args:{P:any;L:any})=>any;
};
export function wetGround({uUnder,ground,gradTex,noiseTex,rTex,sTex,localStrip,coarseShare,uTime,uSun,uSunE,frame,shadowFn}:BankInputs){
  const {color:gC,normal:gN,means:gMean}=ground;
  /** Shore character at a strip point of height h: beach (sand), bank (dark wet earth and mud,
   *  along rivers and where no beach forms) and the wet band at the waterline; above is the
   *  height over the nearest water surface (negative under water), d the distance to the line.
   *  Beaches form on gentle ground: wide on the sea (5-16 m), narrow and patchy on lakes (0-6 m),
   *  hardly at all on rivers; steep shores are left to the rock layer. */
  const shoreAt = (s: any, z: any, h: any, slope: any, flowWet: any, basins: any, gravel:any,upper:any=float(0)) => {
    const sh = texture(sTex, stripUV(s, z)).level(float(0));
    const d=mix(sh.r,160,upper), above=h.sub(sh.g);
    const sea = smoothstep(2.0, 0.5, sh.g);
    const nb = smoothstep(0.35, 0.75, texture(noiseTex, ringUV(vec2(s,z),1/.0021)).level(float(0)).r);
    // Sheltered tidal creeks collect mud rather than the bay's white sand.
    // Use the same regional basin weight in the grass and land passes.
    const marsh = smoothstep(.13,.49,basins).mul(float(1).sub(smoothstep(21,39,sh.g)));
    const width = mix(mix(float(-1.5), float(6.5), nb), mix(float(5.0), float(16.0), nb), sea).mul(float(1).sub(flowWet.mul(0.8))).sub(marsh.mul(17));
    const gentle = smoothstep(0.42, 0.2, slope);
    const safeWidth = max(width, 0.01);
    const beach = float(1).sub(smoothstep(safeWidth.mul(0.45), safeWidth, d)).mul(smoothstep(1.7, 0.6, above)).mul(gentle).mul(smoothstep(0.0, 0.2, width));
    // Coarse exposed banks drain faster than low, sheltered reed beds.
    // The same survey drives grass roots, mud, gloss and open sand.
    const retention=gentle.mul(.31).add(marsh.mul(.31)).add(gravel.oneMinus().mul(.38));
    const widthMud=retention.mul(3.1).add(2.3);
    const bank=smoothstep(widthMud,.31,d).mul(smoothstep(retention.mul(.63).add(.49),.08,above))
      .mul(gentle.mul(.48).add(.52)).mul(beach.oneMinus());
    const wetBand=smoothstep(retention.mul(.43).add(.19),.018,above)
      .mul(smoothstep(widthMud.add(.86),0,d));
    // The nearest wet sample may be a reservoir hundreds of metres
    // uphill. Only its bank can inherit that water table.
    const inland=smoothstep(widthMud,widthMud.add(8),d);
    return { d, above, beach, bank, wetBand, sea, marsh, inland, level:sh.g };
  };
  function riverBed(p:any,uv:any,depth:any){
    const grad=texture(gradTex,uv).rg;
    // Use the same sample footprint for colour and relief on both
    // sides of the pass split. Never differentiate large longitudes.
    const dx=dFdx(localStrip.xz),dy=dFdy(localStrip.xz);
    const footprint=max(length(dx),length(dy));
    // Reach-scale folds deflect a finer, oblique gravel field. Move
    // both texture channels together in metres, not just the colour.
    // Keep the footprint of the intact grain. Differentiating
    // a sample inside the selective shore branch breaks at its edges.
    const warp=texture(noiseTex,ringUV(p,233,.91,-.415))
      .grad(ringUV(dx,233,.91,-.415),ringUV(dy,233,.91,-.415)).sub(.5);
    const bend=warp.ba.mul(.21);
    const seam=texture(noiseTex,ringUV(p,41,.6,.8).add(bend))
      .grad(ringUV(dx,41,.6,.8),ringUV(dy,41,.6,.8)).sub(.5);
    const offset=warp.rg.mul(4.2).add(seam.rg.mul(.89));
    // Randomise which part of the scan belongs to a patch, not the
    // shape of the pebbles. Never let one patch span a full sand tile.
    const gravelCells=soilSamples(p.add(offset),1.84);
    const sandCells=soilSamples(p.sub(offset.yx),3.12);
    // Particle size is surveyed from transport and slope, not selected
    // anew by each fragment. Only the sub-cell edge uses grain noise.
    const quiet=smoothstep(.55,.08,coarseShare);
    // Flow sorts loose grains, but competent rock protrudes at the
    // break of a submerged shelf. Keep the same transition in normals.
    const bank=length(grad);
    const rock=smoothstep(.24,.53,bank.add(warp.x.mul(.21)).add(seam.b.mul(.13))).mul(smoothstep(.32,1.5,depth));
    const pebbles=smoothstep(.23,.91,coarseShare.add(warp.y.mul(.38)).add(seam.a.mul(.43)));
    const fine=ringUV(p,1.65,.8,.6),coarse=ringUV(p,2.76,.96,-.28);
    // Apply the same coverage to colour and relief. Most pixels see
    // no rock at all; an exposed plate needs no loose gravel or sand.
    const gravelCover=pebbles.mul(rock.oneMinus());
    const stoneCover=gravelCover.add(rock);
    // Once the pixel covers a whole blend cell, use the scan mean.
    // The local sediment mix, bed silhouette and grades remain active.
    // Stop sampling individual grains through a scattering column, not
    // when the diver approaches those same grains from below the surface.
    const visibility=mix(smoothstep(3.6,.12,depth),1,uUnder);
    const resolve=smoothstep(.58,.18,footprint).mul(visibility);
    const sample=(map:any,layer:number,uv:any)=>Fn(()=>{
      const project=(v:any)=>layer===L.sand?ringUV(v,1.65,.8,.6):ringUV(v,2.76,.96,-.28);
      const weight=layer===L.sand?stoneCover.oneMinus():layer===L.rock?rock:gravelCover;
      const mean=map===gC?vec3(...gMean[layer] as [number,number,number]):vec3(.5);
      const value=mean.toVar();
      If(weight.mul(resolve).greaterThan(0),()=>{
        const tap=(q:any,axes:any)=>texture(map,q).depth(int(layer)).grad(project(dx).mul(axes),project(dy).mul(axes)).rgb;
        const cells=layer===L.sand?sandCells:gravelCells;
        value.assign(mix(mean,cells(tap,uv,true,map===gN),resolve));
      });
      return value;
    })();
    const albedo=(layer:number,uv:any)=>{
      const residual=sample(gC,layer,uv).rgb.div(vec3(...gMean[layer] as [number,number,number])).sub(1);
      return residual.div(residual.abs().mul(1.48).add(1)).add(1);
    };
    const sand=albedo(L.sand,fine).mul(vec3(.224,.193,.139));
    const gravel=albedo(L.gravel,coarse).min(1.76).mul(vec3(.153,.144,.124));
    const slab=albedo(L.rock,coarse).min(1.92).mul(vec3(.104,.102,.089));
    // Finer, paler deposits collect alongside the gravel ribbons.
    const silt=mix(vec3(.55,.52,.43),vec3(1.24,1.15,.94),smoothstep(.04,.45,coarseShare));
    const soil=mix(mix(sand.mul(silt),gravel.mul(vec3(.87,.89,.91)),pebbles),slab,rock)
      .mul(quiet.mul(-.17).add(1));
    const brine=smoothstep(.55,.96,texture(rTex,uv).r).mul(smoothstep(-532,-650,p.y));
    const colour=mix(soil,soil.mul(vec3(1.42,2.34,2.45)),brine).mul(exp(depth.min(32).mul(vec3(-.13,-.069,-.045))));
    const focus=bedFocus(p,uTime,depth,uSun,frame(p.x),length(positionWorld.sub(cameraPosition)),visibility);
    const fr=frame(p.x);
    const sandN=sample(gN,L.sand,fine).rg.sub(.5);
    const stoneN=sample(gN,L.gravel,coarse).rg.sub(.5).mul(gravelCover)
      .add(sample(gN,L.rock,coarse).rg.sub(.5).mul(rock));
    // Resolve the actual folded bed and its exposed shoulders up close.
    // Blend out triangle facets at grazing angles and at coarse LOD.
    const plane=cross(dFdx(localStrip),dFdy(localStrip));
    const grade=plane.xz.mul(plane.y.negate()).div(plane.y.mul(plane.y).max(1e-18));
    const bedGrade=mix(grad,grade,smoothstep(.16,.015,footprint).mul(.39));
    const grit=vec2(sandN.x.mul(.8).add(sandN.y.mul(.6)),sandN.y.mul(.8).sub(sandN.x.mul(.6))).mul(stoneCover.oneMinus());
    const flakes=vec2(stoneN.x.mul(.96).sub(stoneN.y.mul(.28)),stoneN.y.mul(.96).add(stoneN.x.mul(.28)));
    const slope=grit.add(flakes).mul(smoothstep(.18,.012,footprint).mul(1.21).add(.19)).sub(bedGrade);
    const normal=normalize(fr.up.add(fr.t.mul(slope.x)).add(vec3(0,0,slope.y)));
    // Diffuse sky coverage responds to the whole shelf, not each grain.
    const up=bank.mul(bank).add(1).sqrt().reciprocal().mul(.5).add(.5);
    const day=shadowFn({P:positionWorld,L:uSun});
    return {normal:transformNormalToView(normal),roughness:pebbles.mul(-.19).add(.87),direct:colour.mul(focus),
      indirect:colour.mul(ambient(day,up,uSunE,dot(fr.up,uSun)))};
  }
  return {shoreAt,riverBed};
}
