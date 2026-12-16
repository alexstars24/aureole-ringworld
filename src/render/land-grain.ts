// Metre-scale material detail between footprints and whole landforms.
// Project transport along the wind, melt and harvest directions. Use
// metres per pixel to retire a frequency, not a radius around the player.
import { abs, cos, dot, float, fract, mix, sin, smoothstep, step, texture, vec2, vec3, wgslFn } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { CIRC } from '../ring/const.ts';
import { ice } from '../ring/formations.ts';

type Surface = {p:any;h:any;dq:any;noise:any;n1:any;n2:any;pixel:any};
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
const loopGradient=wgslFn(`fn loopGradient(p:vec2f,period:f32)->f32 {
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
  return 0.66*mix(pair.x,pair.y,b.y);
}`);
export function ringNoise(p:Node<'vec2'>,rate:number,drift:Node<'vec2'>=vec2(0)){
  const period=Math.round(CIRC*rate);
  return loopGradient({p:p.mul(vec2(period/CIRC,rate)).add(drift),period:float(period)}) as Node<'float'>;
}

function grain(q:Surface,[a,b]:readonly [number,number],x:number,y:number,bend:any,offset:number){
  const along=vec2(turns(a*x),turns(-b*y)),across=vec2(b*x,a*y);
  const project=(v:any)=>v.x.mul(along).add(v.y.mul(across));
  return texture(q.noise,project(q.p).add(bend).add(offset)).grad(
    project(q.dq.xy),project(q.dq.zw)).mul(2).sub(1);
}
const across=[.943,.333] as const;

// Sorting changes the colour of the sand slightly. A sun-facing and
// sun-averted slope have the same material, including at the brink.
export function duneGrain(q:Surface,lee:any){
  const sweep=grain(q,across,.0019,.0061,vec2(q.n1.mul(.08),q.h.mul(.002)),.32);
  const fan=grain(q,across,.0091,.029,vec2(sweep.g.mul(.13),sweep.a.mul(.08)),.12);
  const sorted=smoothstep(-.47,.59,sweep.r.mul(.81).add(fan.b.mul(.39)).add(sweep.g.mul(.43)));
  const sand=mix(vec3(.437,.228,.101),vec3(.483,.279,.143),sorted);
  // A little of the small surface language survives outside the range
  // of individual grains. Veils bend around the lee rather than striping
  // the entire slope in one direction.
  const veil=grain(q,across,.052,.117,vec2(fan.g.mul(.22),fan.a.mul(.23)),.03);
  const wisp=veil.b.mul(.041).add(veil.g.mul(.024)).mul(smoothstep(1.65,.15,q.pixel));
  return mix(vec3(.399,.225,.117),sand,lee).mul(fan.r.mul(.041).add(sweep.a.mul(.022)).add(wisp).add(1));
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

export function windGrass(q:Surface,wet:any){
  const flow=vec2(q.n1.mul(.086),q.n2.mul(.073).add(q.n1.mul(.17)));
  const ley=grain(q,[.85,-.527],.0032,.0112,flow,.59);
  const tufts=grain(q,across,.021,.043,vec2(ley.g.mul(.14),ley.a.mul(.19)),.36);
  const heads=smoothstep(-.41,.43,ley.a.mul(.64).add(ley.g.mul(.34)).add(tufts.b.mul(.54)).sub(wet.mul(.29)));
  const dye=mix(vec3(.789,.911,.945),vec3(1.21,1.072,.843),heads);
  return dye.mul(ley.r.mul(.154).add(tufts.r.mul(.157)).add(1));
}

// Several harvester passes between headlands remain visible after
// individual rows can no longer be distinguished. Filter before wrapping.
export function swaths(p:any,code:any,vi:any,angle:any,spacing:any){
  const dir=vec2(cos(angle),sin(angle));
  const coord=dot(p,dir).mul(code.mod(6).mul(.009).add(.097)).add(vi);
  const line=sin(coord.mul(6.283)).mul(.5).add(.5);
  const t=smoothstep(.06,.63,line).mul(.078).add(.97);
  const track=smoothstep(.91,1,line).mul(.134).mul(smoothstep(1.93,.38,spacing));
  return mix(1,t.sub(track),smoothstep(6.8,.92,spacing));
}

export function cliffLayers(q:Surface,steep:any,raw:any){
  // Avoid repeating a side projection on a whole mountain. The courses
  // run across slides and turn with the exposed beds.
  const joint=q.h.add(q.n1.mul(5.7)).add(q.n2.mul(.81)).sub(q.p.y.mul(.116)).add(q.p.x.mul(.071));
  const drag=sin(joint.mul(.057).add(q.n1.mul(3.1))).mul(.53).add(q.n2.mul(.38));
  const tilt=joint.add(drag.mul(6.3));
  const ledge=sin(tilt.mul(.37)).mul(.055).add(sin(tilt.mul(.231)).mul(.074));
  const facing=abs(sin(tilt.mul(.934).add(q.n1.mul(2.5))));
  const contact=smoothstep(.178,.036,facing).mul(smoothstep(1.84,.36,q.pixel)).mul(.129);
  return raw.mul(ledge.sub(contact).mul(steep).add(1));
}

// Unrelated samples of the SAME photograph blend across a triangular net
// on the ground. A texel never travels with the eye. Opposite sides of
// each edge have the same two samples with the same weights. Share the
// net between diffuse and normal maps, and take derivatives before jitter.
export function soilSamples(p:any,scale?:number) {
  // On the open strip, close the triangular net itself as well as its
  // photograph. Local side projections on rock have no longitude axis.
  const count=scale?Math.round(CIRC*.513*scale):0;
  const site=vec2(p.x.mul(count?count/CIRC:.513).sub(p.y.mul(.29619*(scale??1))),p.y.mul(.59238*(scale??1)));
  const cell=site.floor(),f=site.sub(cell);
  const back=step(1,f.x.add(f.y));
  const b=mix(f,f.oneMinus(),back);
  const weights=vec3(b.x.add(b.y).oneMinus().max(0),b.x,b.y);
  const square=weights.mul(weights);
  const w=square.div(square.x.add(square.y).add(square.z));
  // Permute cell corners without trigonometry or a texture lookup.
  const phase=(v:any)=>{
    const x=count?v.x.sub(v.x.add(.5).div(count).floor().mul(count)):v.x;
    const t=fract(vec3(x,v.y,x).mul(vec3(.1031,.103,.0973)));
    const m=t.add(dot(t,t.yzx.add(33.33)));
    return fract(m.xx.add(m.yz).mul(m.zy));
  };
  const a=phase(cell.add(back)),c=phase(cell.add(vec2(back.oneMinus(),back)));
  const d=phase(cell.add(vec2(back,back.oneMinus())));
  return (tap:(p:any)=>any,q:any)=>tap(q.add(a)).mul(w.x)
    .add(tap(q.add(c)).mul(w.y)).add(tap(q.add(d)).mul(w.z));
}
