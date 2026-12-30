// Metre-scale material detail between footprints and whole landforms.
// Project transport along the wind, melt and harvest directions. Use
// metres per pixel to retire a frequency, not a radius around the player.
import { Fn, If, abs, float, mix, sin, smoothstep, step, texture, vec2, vec3, wgsl, wgslFn } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { CIRC } from '../ring/const.ts';
import { ice } from '../ring/formations.ts';

type Surface = {p:any;h:any;dq:any;noise:any;n1:any;n2:any;pixel:any;lod:any};
// A tile in any direction must make a whole number of turns in both
// texture axes. Leave z alone. Use the same linear map for derivatives
// and never wrap the interpolated strip position itself.
const turns=(perMetre:number)=>Math.round(CIRC*perMetre)/CIRC;
export function ringUV(p:any,pitch:number,c=1,s=0){
  return p.x.mul(vec2(turns(c/pitch),turns(s/pitch))).add(p.y.mul(vec2(-s/pitch,c/pitch)));
}
// Moving water and undergrowth use gradients rather than a repeating
// photograph. Hash all four corners at once, with the last column sharing
// its right-hand gradients with the first. Wrap AFTER adding wind drift.
const loopGradient=wgslFn(`fn loopGradient(p:vec2f,period:f32)->vec3f {
  let i=floor(p);
  let a=i.xx+vec2f(0,1);
  let x=vec2u(a-floor((a+0.5)/period)*period);
  let y=bitcast<vec2u>(vec2i(i.yy)+vec2i(0,1));
  var h=x.xyxy*0x9e3779b1u+y.xxyy*0x85ebca77u;
  h=(h^(h>>vec4u(16)))*0x7feb352du;
  h=(h^(h>>vec4u(15)))*0x846ca68bu;
  let f=p-i;
  let u=f.xxxx-vec4f(0,1,0,1);
  let v=f.yyyy-vec4f(0,0,1,1);
  let flip=(h&vec4u(0x80000000u))!=vec4u(0);
  let p1=select(u,v,flip);
  let p2=select(v,u,flip)*2.0;
  let g=select(p1,-p1,(h&vec4u(0x40000000u))!=vec4u(0))
       +select(p2,-p2,(h&vec4u(0x20000000u))!=vec4u(0));
  let b=f*f*f*(f*(f*6.0-15.0)+10.0);
  let pair=mix(g.xz,g.yw,b.x);
  // Differentiate this interpolation, not an unrelated normal map.
  // Reuse the same four hashes. Scalar callers only consume x.
  let db=30.0*f*f*(1.0-f)*(1.0-f);
  let a1=select(vec4f(1),vec4f(-1),(h&vec4u(0x40000000u))!=vec4u(0));
  let a2=select(vec4f(2),vec4f(-2),(h&vec4u(0x20000000u))!=vec4u(0));
  let weights=vec4f(1.0-b.x,b.x,1.0-b.x,b.x)*vec4f(1.0-b.y,1.0-b.y,b.y,b.y);
  let dx=dot(weights,select(a1,a2,flip))+db.x*mix(g.y-g.x,g.w-g.z,b.y);
  let dy=dot(weights,select(a2,a1,flip))+db.y*(pair.y-pair.x);
  return 0.66*vec3f(mix(pair.x,pair.y,b.y),dx,dy);
}`);
function ringProfile(p:Node<'vec2'>,rate:number,drift:Node<'vec2'>=vec2(0)){
  const period=Math.round(CIRC*rate);
  const scale=vec2(period/CIRC,rate);
  const value=loopGradient({p:p.mul(scale).add(drift),period:float(period)}) as Node<'vec3'>;
  return value.mul(vec3(1,scale));
}
export function ringNoise(p:Node<'vec2'>,rate:number,drift:Node<'vec2'>=vec2(0)){
  return ringProfile(p,rate,drift).x;
}

function grain(q:Surface,[a,b]:readonly [number,number],x:number,y:number,bend:any,offset:number){
  const along=vec2(turns(a*x),turns(-b*y)),across=vec2(b*x,a*y);
  const project=(v:any)=>v.x.mul(along).add(v.y.mul(across));
  return texture(q.noise,project(q.p).add(bend).add(offset)).grad(
    project(q.dq.xy),project(q.dq.zw)).mul(2).sub(1);
}
const across=[.943,.333] as const;

// A light drift thins along the direction of transport. A smooth slip
// face and a brushed windward face are still made of the same sand.
// Reserve the darkest grains for individual fragments at the foot.
export function duneGrain(q:Surface,lee:any,slip:any){
  // Sorting varies over the dune as a whole. The finer filaments and
  // the direction of their relief share the same plate in groundCover.
  const light=grain(q,across,.00147,.00351,vec2(q.n1.mul(.053),q.h.mul(.0024)),.37);
  const tips=smoothstep(-.31,.87,light.b.add(q.n1.mul(.24))).mul(slip.mul(-.63).add(1));
  const face=mix(vec3(.477,.244,.096),vec3(.512,.277,.121),tips);
  return mix(vec3(.394,.21,.108),face,lee);
}

// Long snow flutes collect behind an exposed lip. Keep the same
// brushed relief in the light response and the change from ice to firn.
export function snowFlutes(q:Surface,windward:any){
  const bend=vec2(q.n1.mul(.045),q.n2.mul(.037).add(q.n1.mul(.084)));
  const fans=grain(q,across,.004,.024,bend,.41);
  const cut=grain(q,across,.019,.124,vec2(fans.b.mul(.08),fans.a.mul(.095)),.64);
  const shelter=smoothstep(-.39,.22,windward).mul(.53).add(.47);
  const ribs=fans.g.sub(fans.r).mul(.66).add(cut.b.sub(cut.g).mul(.47));
  const drift=ribs.mul(shelter).clamp(-1,1);
  const scarp=fans.a.sub(fans.b).mul(.047).add(cut.r.sub(cut.a).mul(.072));
  const lip=smoothstep(.07,.67,ribs).mul(cut.g.sub(fans.r)).mul(.082);
  return vec3(vec2(-.333,.943).mul(scarp.mul(shelter)).add(vec2(.943,.333).mul(lip)),drift);
}

export function glacierGrain(q:Surface,slope:any,catchment:any){
  const x=q.p.x.sub(ice.s);
  const flow=q.p.y.sub(ice.z).sub(x.mul(.26)).sub(sin(x.div(66)).mul(13));
  const cut=grain(q,[.966,.258],.0084,.0018,vec2(q.n1.mul(.083),flow.mul(.0007)),.25);
  const seam=flow.add(cut.r.mul(3.72)).add(q.n2.mul(2.6)).add(sin(x.mul(.036)).mul(4.1));
  const dark=smoothstep(.2,.93,slope.add(q.n2.mul(.26))).mul(.74)
    .add(smoothstep(.012,.109,float(.5).sub(catchment)).mul(.42)).min(1);
  const bubble=sin(q.h.mul(1.61).add(seam.mul(.49)).add(q.n2.mul(6.3))).mul(smoothstep(2.1,.36,q.pixel));
  const ribbons=sin(seam.mul(.19).add(cut.a.mul(1.68))).mul(.066)
    .add(sin(seam.mul(.56)).mul(.043)).add(bubble.mul(.059));
  const glaze=mix(vec3(.194,.451,.552),vec3(.025,.155,.239),dark);
  const snow=smoothstep(-.38,.18,q.n1.mul(.58).add(q.n2.mul(.39)).add(cut.b.mul(.26))
    .add(ribbons.mul(2)).add(.17).sub(dark.mul(1.27)));
  // Air trapped in a flow line gives it a pale lip. The same line can
  // disappear below snow and come back out again on the steep side.
  const fracture=grain(q,[.963,.269],.0092,.041,vec2(cut.b.mul(.093),cut.g.mul(.054)),.43);
  const band=seam.mul(.104).add(fracture.a.mul(.49)).add(fracture.r.mul(.31)).add(q.h.mul(.058));
  const bed=grain(q,[.933,.36],.031,.142,vec2(q.n1.mul(.147),band.mul(.16)),.34);
  const exposed=snow.mul(-.81).add(1).mul(smoothstep(.68,.13,q.pixel));
  const crack=bed.r.add(bed.b.mul(.62)).add(fracture.b.mul(.46)).add(cut.r.mul(.44));
  const thread=smoothstep(.12,.011,crack.abs()).mul(smoothstep(.87,.16,bed.g));
  const change=thread.mul(.37).sub(smoothstep(.34,.088,crack.abs()).mul(.18)).add(bed.a.mul(.113));
  const cold=mix(glaze,vec3(.559,.672,.771),snow).mul(ribbons.add(change.mul(exposed)).add(1));
  const moraine=smoothstep(54,92,seam.abs()).mul(smoothstep(.05,.68,cut.g.add(q.n2.mul(.61)).add(fracture.r.mul(.47))));
  return mix(cold,vec3(.117,.152,.158).mul(fracture.g.mul(.46).add(1)),moraine.mul(.85));
}

// The eye above the field sees the same leaf as the eye in it. Vary its
// value along the slope and at the water's edge. Reserve straw for soil
// that is actually drying out, and keep it distinct from harvested grain.
function pastureGrowth(lie:{ridge:any;hollow:any},water:any,wet:any){
  return smoothstep(-.23,.83,lie.hollow.sub(lie.ridge).mul(.43)
    .add(smoothstep(98,8,water).mul(.46)).add(wet.mul(.36)));
}

// One field for the exposed soil between clumps and the living stands.
// Grass compute and the ground shader evaluate the same physical address.
// The same broad stands and metre-scale tufts drive blade height, seed colour
// and the normal of the unresolved canopy. Filter the two bands separately.
// A 2.5 m lattice locked to a 25 m terrain cut samples the same
// phase at every corner. Shear the two habitats across the strip
// in opposite directions. Keep the exact longitudinal period and
// transform the gradient back to the world frame for lighting.
export function growthProfile(p:any,band:'stand'|'tuft'){
  const [rate,shear,stretch]=band==='stand'?[.04325,.52,1.51]:[.356125,-.39,1.24];
  const v=ringProfile(vec2(p.x.add(p.y.mul(shear)),p.y.mul(stretch)),rate);
  return vec3(v.x,v.y,v.z.mul(stretch).add(v.y.mul(shear)));
}
export function tussock(tuft:any,stand:any,lie:{ridge:any;hollow:any}){
  const t=tuft.mul(.82).add(stand.mul(.55)).add(lie.hollow.mul(.16)).sub(lie.ridge.mul(.14))
    .add(.36).div(.68).clamp(0,1);
  return {density:t.mul(t).mul(float(3).sub(t.mul(2))),slope:t.mul(t.oneMinus()).mul(6/.68)};
}
export function canopyProfile(p:any,footprint:any,lie:any,amount:any){
  return Fn(()=>{
    const result=vec3(.5,0,0).toVar();
    If(amount.greaterThan(.018).and(footprint.lessThan(9)),()=>{
      const stand=growthProfile(p,'stand').mul(smoothstep(9,1.95,footprint));
      const tuft=vec3(0).toVar();
      If(footprint.lessThan(1.18),()=>{
        tuft.assign(growthProfile(p,'tuft').mul(smoothstep(1.18,.23,footprint)));
      });
      const {density,slope}=tussock(tuft.x,stand.x,lie);
      const shape=tuft.yz.mul(.82).add(stand.yz.mul(.55)).mul(float(slope));
      result.assign(vec3(density,shape));
    });
    return result;
  })();
}

// Project the same clump height in the plant survey and its ground
// footprint. Open grass stays green between the taller seed-bearing stems.
export function standHeight(colony:any,growth:any,cured:any){
  return float(mix(colony.mul(.55).add(.71),colony.mul(1.29).add(.37),cured))
    .mul(float(growth).mul(.62).add(.82));
}

export function meadow(lie:{ridge:any;hollow:any},arid:any,cold:any,wet:any,water:any,h:any,straw:any,district:any,wild:any){
  const edge=smoothstep(136,9,water);
  // A drainage hollow can support taller stems without being a wet
  // bank. Only a persistent water source changes the species here;
  // aspect and local relief belong to illumination and stand height.
  const watered=edge.mul(wet.mul(.48).add(.52));
  const dry=arid.sub(watered.mul(.19));
  const upland=smoothstep(161,358,h).mul(cold.mul(2.8).min(1));
  const bank=mix(vec3(.095,.169,.044),vec3(.057,.139,.042),watered);
  const lea=mix(bank,vec3(.147,.199,.052),smoothstep(.25,.78,dry));
  const fell=mix(lea,vec3(.106,.159,.062),upland.mul(.69));
  const green=mix(fell,vec3(.218,.163,.078),smoothstep(.43,.78,dry));
  // Catchment water and shelter affect stature, not the colour of
  // every leaf across the same blurred drainage footprint.
  const basin=district.a.sub(128/255).mul(255/2);
  const shelter=smoothstep(.015,.29,district.g);
  const drainage=smoothstep(.097,.296,district.r);
  const moisture=smoothstep(10,-10,basin).sub(.5).mul(1.08)
    .add(drainage.mul(.4)).add(shelter.mul(.29)).mul(wild);
  const growth=pastureGrowth(lie,water,wet).add(moisture.mul(.24)).clamp(0,1);
  // The regional dry front determines species. Only the fraction
  // of mature seed heads changes within it. Do not feed the ridge,
  // growth and drainage maps back into three layers of colour.
  const seed=lie.ridge.mul(.23).add(.34).mul(watered.oneMinus());
  const pasture=mix(green,vec3(.112,.186,.051),seed.mul(smoothstep(.72,.32,dry)));
  const hay=mix(vec3(.385,.235,.078),vec3(.401,.248,.086),growth);
  // Runoff is not standing water. Restrict fresh growth to the lip
  // of an actual bank. The dry feeders sustain scrub, not green soil.
  const cured=straw.mul(smoothstep(21,3,water).mul(wet.mul(.63).add(.19)).oneMinus());
  return {colour:mix(pasture,hay,cured),growth,cured};
}

// The same ground coordinates drive both the low mat and each rooted
// shoot. Let dry, open stands ripen together. Hold the green of a low
// river terrace longer than that of a cliff above the same water.
export function meadowStand(q:{p:any;noise:any;wild:any;wood:any;packed:any;district:any;pasture:any;
  water:any;above:any;climate:ReturnType<typeof meadow>;lie:any;nG:any;drying:any;stress:any;colony:any;mature:any}){
  const {p,noise,wild,wood,packed,district,pasture,water,above,climate,lie,nG,drying,stress,colony,mature}=q;
  const shelter=smoothstep(.015,.27,district.g);
  const woodland=wild.mul(packed.g.mul(.78).add(shelter.mul(.49))
    .add(wood.r.mul(.47)).clamp(0,1)).mul(pasture.oneMinus());
  const sweep=texture(noise,ringUV(p,1570,.92,-.39)).level(float(0)).rg.mul(2).sub(1);
  const riparian=smoothstep(68,4,water).mul(smoothstep(9,1,above));
  const ripeness=sweep.x.mul(.82).add(sweep.y.mul(.33))
    .add(lie.ridge.sub(lie.hollow).mul(.24)).add(nG.mul(.38))
    .add(drying.mul(.18)).sub(climate.growth.mul(.27)).sub(riparian.mul(.52));
  // Tended lawns, crops and constructed upper sheets have their own cover.
  const heads=wild.mul(smoothstep(-.38,.44,ripeness)).mul(woodland.oneMinus())
    .mul(climate.cured.oneMinus()).mul(riparian.mul(-.8).add(1));
  const fresh=mix(vec3(.62,.83,.83),vec3(1.21,1.13,.81),mature.mul(colony.mul(.32).add(.68)));
  const herb=mix(climate.colour.mul(mix(vec3(1),fresh,wild.mul(climate.cured.oneMinus()))),
    vec3(.345,.235,.072),heads);
  const bracken=mix(vec3(.036,.071,.029),vec3(.145,.108,.039),mature);
  const curedEdge=smoothstep(.18,.6,stress).mul(drying);
  const colour=mix(mix(herb,bracken,woodland),vec3(.305,.204,.08),curedEdge);
  return {colour,heads,woodland,wild};
}

// Lines of seed heads follow a prevailing wind. Broad changes in leaf
// colour belong to the soil above, not to the phase of a texture.
export function windGrass(q:Surface,gust:any,cured:any){
  const flow=vec2(q.n1.mul(.029).add(q.n2.mul(.009)),
    q.n1.mul(.047).add(q.h.mul(.0019)).sub(q.n2.mul(.014)));
  const lay=grain(q,across,.00185,.0052,flow,.59);
  const bend=vec2(lay.g.mul(.056),lay.a.mul(.118)).add(flow.yx);
  const tufts=grain(q,[.88,.475],.049,.097,bend,.36);
  const tips=lay.g.mul(.64).add(tufts.b.mul(.73));
  // Longer leaves turn their paler undersides to the wind. Break up
  // each front at the stand scale; leave a short sward almost still.
  const ears=smoothstep(.04,.9,tips);
  const turn=gust.sub(.5).mul(ears.mul(.083)).mul(smoothstep(.19,.045,q.pixel));
  // Reuse the irregular lay. A third wind-aligned ribbon repeated
  // on every slope, even where the individual tips were invisible.
  const rows=lay.zwxy;
  const comb=rows.r.sub(rows.b).mul(.061).add(tufts.r.sub(tufts.a).mul(.185))
    .mul(.52);
  // A windrow is a broken run of pale ears, not a change in the
  // underlying soil. The transverse footprint filters the fine tips
  // before the longer runs disappear. Reuse the four existing channels.
  const spikes=tufts.a.sub(tufts.g).add(rows.g.mul(.63)).add(tips.mul(.58));
  const seedShare=smoothstep(.19,1.03,spikes).mul(ears.mul(.64).add(.36));
  // Where blades still cover the ground, the lay contributes to their
  // silhouette already. Avoid counting the broad self-shading twice.
  const fresh=comb.add(turn).add(.972);
  const field=vec3(fresh).add(vec3(.109,.115,.081).mul(seedShare).mul(.37)).toVar();
  If(cured.greaterThan(.008),()=>{
    const straw=grain(q,[.79,.613],.127,.48,tufts.ga.mul(.127).add(rows.rb.mul(.17)),.17);
    const cluster=tufts.a.mul(.42).add(rows.r.mul(.71)).add(lay.b.mul(.23));
    const tall=smoothstep(-.62,.71,cluster);
    const gap=smoothstep(.17,.81,cluster.negate().add(tufts.g.mul(.42)));
    const seed=straw.g.sub(straw.a.mul(.63)).mul(.43).add(rows.g.mul(.29).add(tufts.r.mul(.19)));
    const fleck=smoothstep(.11,.73,seed).mul(tall.mul(.58).add(.42));
    const stems=vec3(.956,.932,.885).add(vec3(.087,.134,.216).mul(tall))
      .add(vec3(.35,.44,.61).mul(fleck)).sub(vec3(.135,.205,.253).mul(gap));
    const shade=straw.r.mul(.116).add(straw.b.mul(.078)).add(comb.mul(.46)).add(turn).add(.965);
    field.assign(mix(field,stems.mul(shade),cured));
  });
  return field;
}

export function cliffLayers(q:Surface,steep:any,raw:any){
  // Avoid repeating a side projection on a whole mountain. The courses
  // run across slides and turn with the exposed beds.
  // Beds are not equal-width sine stripes. Follow the elevation
  // through a folded sediment column; faults interrupt individual beds.
  const tilt=q.h.add(q.n1.mul(6.4)).add(q.n2.mul(1.17)).sub(q.p.y.mul(.116));
  const along=turns(.00173),rise=turns(.071/73);
  const uv=q.p.x.mul(vec2(along,rise)).add(vec2(q.p.y.mul(.0029),tilt.div(73)));
  // Use the footprint taken before the rock branch (256 / 73 texels per metre).
  const bed=texture(q.noise,uv).level(q.lod.add(1.81).max(0)).sub(.5);
  const ledge=bed.r.mul(.31).add(bed.b.mul(.18));
  const facing=abs(bed.g.add(bed.a.mul(.37)));
  const contact=smoothstep(.078,.012,facing).mul(smoothstep(1.84,.36,q.pixel)).mul(.126);
  return raw.mul(ledge.sub(contact).mul(steep).add(1));
}

// Return three (offset, weight) columns. Keeping the entire triangular
// address in one function avoids emitting a new copy of the corner math
// in every branch of every colour, normal and shore material.
const cellPhase=wgsl(`fn cellPhase(v:vec2f,count:f32)->vec2f {
  var x=v.x;
  if(count>0.0){x -= floor((x+0.5)/count)*count;}
  let t=fract(vec3f(x,v.y,x)*vec3f(.1031,.103,.0973));
  let m=t+dot(t,t.yzx+33.33);
  return fract((m.xx+m.yz)*m.zy);
}`);
const sampleNet:any=wgslFn(`fn sampleNet(site:vec2f,count:f32)->mat3x3f {
  let cell=floor(site);
  let f=site-cell;
  let back=step(1.0,f.x+f.y);
  let b=mix(f,1.0-f,back);
  let v=vec3f(max(0.0,1.0-(b.x+b.y)),b);
  let sq=v*v;
  let w=sq/(sq.x+sq.y+sq.z);
  return mat3x3f(vec3f(cellPhase(cell+back,count),w.x),
                 vec3f(cellPhase(cell+vec2f(1.0-back,back),count),w.y),
                 vec3f(cellPhase(cell+vec2f(back,1.0-back),count),w.z));
}`,[cellPhase]);

// Unrelated samples of the SAME photograph blend across a triangular net
// on the ground. A texel never travels with the eye. Opposite sides of
// each edge have the same two samples with the same weights. Share the
// net between diffuse and normal maps, and take derivatives before jitter.
export function soilSamples(p:any,scale?:number) {
  // On the open strip, close the triangular net itself as well as its
  // photograph. Local side projections on rock have no longitude axis.
  const count=scale?Math.round(CIRC*.513*scale):0;
  const site=vec2(p.x.mul(count?count/CIRC:.513).sub(p.y.mul(.29619*(scale??1))),p.y.mul(.59238*(scale??1)));
  const net=sampleNet(site,float(count));
  const a=net.element(0),c=net.element(1),d=net.element(2);
  const w=vec3(a.z,c.z,d.z);
  // Reflect the two scan axes independently, including the anisotropic
  // footprint. Transform tangent slopes back to the common frame BEFORE
  // interpolation. Preserve bedding direction on the vertical sections.
  return (tap:(p:any,axes:any)=>any,q:any,turn=false,normal=false)=>{
    const patch=(seed:any)=>{
      if(!turn)return tap(q.add(seed),vec2(1));
      const axes=step(vec2(.5),seed).mul(2).sub(1);
      const value=tap(q.mul(axes).add(seed),axes);
      return normal?vec3(value.rg.sub(.5).mul(axes).add(.5),value.b):value;
    };
    return patch(a.xy).mul(w.x).add(patch(c.xy).mul(w.y)).add(patch(d.xy).mul(w.z));
  };
}
