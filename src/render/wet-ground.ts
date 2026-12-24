// The visible toe, grass exclusion and submerged pass share one bank
// model. No independent shoreline or scatter noise in the deep pass.
import type {DataTexture} from 'three/webgpu';
import {cameraPosition,cross,dFdx,dFdy,dot,exp,float,int,length,max,mix,normalize,positionWorld,smoothstep,texture,transformNormalToView,vec2,vec3} from 'three/tsl';
import {L,type loadGround} from './ground.ts';
import {ambient} from './light.ts';
import {ringUV} from './land-grain.ts';
import {stripUV} from './ground-relief.ts';
import {bedFocus} from './water-light.ts';

type BankInputs={
  ground:Awaited<ReturnType<typeof loadGround>>;
  gradTex:DataTexture;noiseTex:DataTexture;rTex:DataTexture;sTex:DataTexture;
  localStrip:import('three/webgpu').Node<'vec3'>;coarseShare:any;uTime:any;uSun:any;uSunE:any;
  frame:(s:any)=>any;shadowFn:(args:{P:any;L:any})=>any;
};
export function wetGround({ground,gradTex,noiseTex,rTex,sTex,localStrip,coarseShare,uTime,uSun,uSunE,frame,shadowFn}:BankInputs){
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
    return { d, above, beach, bank, wetBand, sea, marsh, level:sh.g };
  };
  function riverBed(p:any,uv:any,depth:any){
    const grad=texture(gradTex,uv).rg;
    const warp=texture(noiseTex,ringUV(p,233)).level(float(0)).rg.sub(.5);
    // Use the same sample footprint for colour and relief on both
    // sides of the pass split. Never differentiate large longitudes.
    const dx=dFdx(localStrip.xz),dy=dFdy(localStrip.xz);
    const footprint=max(length(dx),length(dy));
    // Particle size is surveyed from transport and slope, not selected
    // anew by each fragment. Only the sub-cell edge uses grain noise.
    const quiet=smoothstep(.55,.08,coarseShare);
    const pebbles=smoothstep(.13,.79,coarseShare.add(warp.y.mul(.41)));
    const fine=ringUV(p,1.65,.8,.6).add(warp.mul(.21)),coarse=ringUV(p,2.76,.96,-.28).add(warp.mul(.15));
    const sample=(map:any,layer:number,uv:any)=>{
      const project=(v:any)=>layer===L.sand?ringUV(v,1.65,.8,.6):ringUV(v,2.76,.96,-.28);
      return texture(map,uv).depth(int(layer)).grad(project(dx),project(dy));
    };
    const albedo=(layer:number,uv:any)=>sample(gC,layer,uv).rgb.div(vec3(...gMean[layer] as [number,number,number]));
    const sand=albedo(L.sand,fine).mul(vec3(.224,.193,.139));
    const gravel=albedo(L.gravel,coarse).min(2.15).mul(vec3(.153,.144,.124));
    // Finer, paler deposits collect alongside the gravel ribbons.
    const silt=mix(vec3(.55,.52,.43),vec3(1.24,1.15,.94),smoothstep(.04,.45,coarseShare));
    const soil=mix(sand.mul(silt),gravel.mul(vec3(.87,.89,.91)),pebbles)
      .mul(warp.x.mul(.37).add(.98)).mul(quiet.mul(-.17).add(1));
    const brine=smoothstep(.55,.96,texture(rTex,uv).r).mul(smoothstep(-532,-650,p.y));
    const colour=mix(soil,soil.mul(vec3(1.42,2.34,2.45)),brine).mul(exp(depth.min(32).mul(vec3(-.13,-.069,-.045))));
    const focus=bedFocus(p,uTime,depth,uSun,frame(p.x),length(positionWorld.sub(cameraPosition)));
    const fr=frame(p.x);
    const sandN=sample(gN,L.sand,fine).rg.sub(.5);
    const stoneN=sample(gN,L.gravel,coarse).rg.sub(.5);
    // Resolve the actual folded bed and its exposed shoulders up close.
    // Blend out triangle facets at grazing angles and at coarse LOD.
    const plane=cross(dFdx(localStrip),dFdy(localStrip));
    const grade=plane.xz.mul(plane.y.negate()).div(plane.y.mul(plane.y).max(1e-18));
    const bedGrade=mix(grad,grade,smoothstep(.16,.015,footprint).mul(.39));
    const slope=mix(vec2(sandN.x.mul(.8).add(sandN.y.mul(.6)),sandN.y.mul(.8).sub(sandN.x.mul(.6))),
      vec2(stoneN.x.mul(.96).sub(stoneN.y.mul(.28)),stoneN.y.mul(.96).add(stoneN.x.mul(.28))),pebbles).mul(smoothstep(.18,.012,footprint).mul(1.21).add(.19)).sub(bedGrade);
    const normal=normalize(fr.up.add(fr.t.mul(slope.x)).add(vec3(0,0,slope.y)));
    const day=shadowFn({P:positionWorld,L:uSun});
    return {normal:transformNormalToView(normal),roughness:pebbles.mul(-.19).add(.87),direct:colour.mul(focus),
      indirect:colour.mul(ambient(day,float(.88),uSunE,dot(fr.up,uSun)))};
  }
  return {shoreAt,riverBed};
}
