// A single survey is shared by the closest stems and the lower-cost
// flowers across a meadow. No camera-facing cross through the seed head.
import { leafCoverage, stripView } from './surfaces.ts';
import * as T from 'three/webgpu';
import { Fn, If, attribute, cameraPosition, cos, cross, dot, float, instanceIndex, instancedArray, length, max, mix, normalize,
  positionGeometry as p, select, sin, smoothstep, texture, transformNormalToView, uint, varying, vec2, vec3, vec4 } from 'three/tsl';
import { meadowCells, meadowPoint } from './meadow-cells.ts';
import { corollas } from './corollas.ts';
import { ambient } from './light.ts';
import { blown, brush } from './wind.ts';

const pitch=.45,reach=22.5;

// Inner cells first. By the time ownership changes, the fine model has
// already folded to the same single stem and disc as the outer one.
export function flowerPlots(){
  const grid=meadowCells(104,pitch,reach);
  const inner:number[]=[],outer:number[]=[];
  for(let i=0;i<grid.length;i+=2){
    const x=grid[i],y=grid[i+1];
    const near=Math.hypot(x+.5,y+.5)*pitch<5;
    (near?inner:outer).push(x,y);
  }
  return {cells:new Float32Array(inner.concat(outer)),near:inner.length/2};
}

export function stalk(near:boolean){
  const pos:number[]=[],tag:number[]=[],faces:number[]=[];
  const v=(x:number,y:number,z:number,part:number,light=1,bow=0)=>{
    pos.push(x,y,z);tag.push(part,light,bow);return pos.length/3-1;
  };
  const quad=(a:number,b:number,c:number,d:number)=>faces.push(a,b,c,a,c,d);
  const n=near?4:1;
  for(let i=0;i<=n;i++){
    const k=v(-.5,i/n,0,0,.7);v(.5,i/n,0,0,1.16);
    if(i)quad(k-2,k-1,k+1,k);
  }
  if(near){
    for(let i=1;i<=3;i++){
      const alpha=i*2.4,r=.23-.024*i;
      const leaf=(u:number,w:number,l:number,y:number)=>v(
        r*(Math.cos(alpha)*u-Math.sin(alpha)*w),i/n,
        r*(Math.sin(alpha)*u+Math.cos(alpha)*w),2,l,y*r);
      const a=leaf(0,0,.46,0),b=leaf(.53,-.14,.71,.28),c=leaf(.57,0,1.23,.37);
      const d=leaf(.53,.14,.86,.21),e=leaf(1,0,1.1,.32-.16*i);
      faces.push(a,b,c,b,e,c,a,c,d,c,e,d);
    }
    const centre=v(0,1,0,1,1,1),count=12;
    for(let j=0;j<count;j++){
      const a=j*2*Math.PI/count,c=Math.cos(a),s=Math.sin(a);
      v(c*.57,1,s*.57,1,1,.68);v(c,1,s,1,1,0);
    }
    for(let j=0;j<count;j++){
      const a=centre+1+j*2,b=centre+1+(j+1)%count*2;
      faces.push(centre,b,a);quad(a,b,b+1,a+1);
    }
  }else quad(v(-1,1,-1,1),v(-1,1,1,1),v(1,1,1,1),v(1,1,-1,1));
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('organ',new T.Float32BufferAttribute(tag,3));
  g.setIndex(faces);
  return g;
}

type Garden={
  centre:any;feet:any;clock:any;px:any;fade:any;sun:any;
  flower:(s:any,z:any)=>{dens:any;sp:any};
  meadow:(s:any,z:any)=>{hG:any;dens:any;inField:any;cut:any};
  day:(s:any,h:any,z:any)=>any;
  frame:(s:any)=>{up:any;t:any};
  bend:(s:any,h:any,z:any)=>any;
};

export function wildflowers(site:Garden){
  const {cells,near}=flowerPlots(),count=cells.length/2;
  const offsets=instancedArray(cells,'vec2').toReadOnly();
  const root=instancedArray(count,'vec4'),traits=instancedArray(count,'vec4');
  const compute=Fn(()=>{
    const {gs,r1,r2,r3}=meadowPoint(site.centre,offsets.element(instanceIndex),pitch);
    const field=site.flower(gs.x,gs.y);
    const bed=vec3(0).toVar();
    If(r3.lessThan(field.dens.mul(select(field.sp.equal(5),.57,.87))),()=>{
      const m=site.meadow(gs.x,gs.y);
      If(m.dens.mul(m.cut.oneMinus()).greaterThan(.35).and(m.inField.not()),()=>{
        bed.assign(vec3(m.hG,field.sp.add(1),site.day(gs.x,m.hG.add(.6),gs.y)));
      });
    });
    root.element(instanceIndex).assign(vec4(gs,bed.xy));
    traits.element(instanceIndex).assign(vec4(r1,r2,r3,bed.z));
  })().compute(count);
  const sheet=corollas();
  function batch(fine:boolean){
    const g=stalk(fine),m=new T.MeshLambertNodeMaterial({side:T.DoubleSide});
    g.instanceCount=fine?near:count-near;
    const i=fine?instanceIndex:instanceIndex.add(uint(near));
    const base=root.element(i),r=traits.element(i);
    const s=base.x,z=base.y,h=base.z,sp=base.w.sub(1).max(0),seed=sp.equal(5);
    const part=attribute('organ','vec3'),head=part.x.equal(1),leaf=part.x.equal(2);
    const {up,t}=site.frame(s),axis=vec3(0,0,1);
    const foot=site.bend(s,h.sub(.017),z);
    const d=length(cameraPosition.sub(foot));
    const on=smoothstep(reach,16,d).mul(site.fade).mul(base.w.min(1));
    const detail=fine?smoothstep(3.55,2.1,d):float(0);
    const {push,touch}=brush(s,z,h,site.feet);
    const size=select(seed,.73,select(sp.equal(3),.52,.37)).mul(r.x.mul(.42).add(.8)).mul(on);
    const radius=select(seed,.048,select(sp.equal(3),.058,select(sp.equal(0),.044,.035)))
      .mul(r.y.mul(.51).add(.77)).max(d.mul(site.px).mul(.9)).mul(on);
    const gust=blown(s,z,site.clock);
    const lean=r.yx.sub(.5).mul(.21).add(vec2(.12,.046).mul(gust)).add(push.mul(.51));
    const ground=(q:any)=>t.mul(q.x).add(axis.mul(q.y));
    const rise=size.mul(touch.mul(-.36).add(1));
    const top=foot.add(up.mul(rise)).add(ground(lean).mul(size));
    const ray=cameraPosition.sub(top);
    const eye=ray.div(length(ray).max(.0001));
    const side=cross(eye,up);
    const across=normalize(select(dot(side,side).lessThan(.000001),t,side));
    const turn=r.z.mul(13).add(r.x.mul(5)),c=cos(turn),v=sin(turn);
    const q=vec2(c.mul(p.x).sub(v.mul(p.z)),c.mul(p.z).add(v.mul(p.x)));
    // Turn a puff towards the eye without a pole at the zenith. At
    // hand scale the fibres stand proud and the petals form a cup.
    const upright=dot(eye,up);
    const pole=select(upright.lessThan(-.97),eye.sub(up),eye.add(up))
      .div(select(upright.lessThan(-.97),upright.oneMinus(),upright.add(1)));
    const facing=ground(q).sub(pole.mul(dot(ground(q),eye)));
    const tilt=r.yx.sub(.5).mul(1.19).sub(lean);
    const cup=select(sp.equal(0),.16,.44);
    const bulge=part.z.mul(detail);
    const petals=ground(q).add(up.mul(dot(q,tilt).sub(bulge.mul(cup))));
    const puff=facing.add(eye.mul(bulge.mul(.86)));
    const bloom=top.add(select(seed,puff,petals).mul(radius));
    const stalkTop=rise.sub(select(seed,radius.mul(.54),radius.mul(cup).mul(detail)));
    const stem=foot.add(up.mul(stalkTop.mul(p.y))).add(ground(lean).mul(size.mul(mix(p.y,p.y.mul(p.y),detail))));
    const width=max(.005,d.mul(site.px).mul(.59)).mul(on);
    const blade=ground(q).add(up.mul(part.z)).mul(size).mul(detail);
    const stemPoint=stem.add(select(leaf,blade,across.mul(p.x.mul(width))));
    const pos=select(head,bloom,stemPoint);
    m.setupPositionView=stripView;
    m.positionNode=pos;
    m.receivedShadowPositionNode=varying(pos);
    const lip=up.sub(ground(tilt)).sub(ground(q).mul(detail).mul(cup));
    const down=up.mul(.46).add(eye.mul(.6)).add(facing.mul(1.09));
    const normal=select(head,select(seed,down,lip),up.add(ground(lean)));
    m.normalNode=transformNormalToView(normalize(varying(vec3(normal))));
    const uv=varying(vec2(sp.mod(3),sp.div(3).floor()).add(p.xz.mul(.5).add(.5)).div(vec2(3,2)));
    const ink=texture(sheet,uv);
    const isBloom=varying(part.x).sub(1).abs().lessThan(.5);
    const threshold=varying(mix(.39,.115,smoothstep(1.4,13,d)));
    leafCoverage(m,select(isBloom,ink.a,1),threshold);
    const sepal=select(seed,smoothstep(.76,1,p.y),0);
    const green=mix(vec3(.057,.104,.021),vec3(.121,.07,.059),sepal).mul(part.y).mul(p.y.mul(.65).add(.55));
    const colour=ink.rgb.mul(varying(r.x.mul(.27).add(.83))).mul(mix(1,.56,varying(bulge).mul(varying(cup))));
    const petal=mix(vec3(1),vec3(.71,.67,.57),select(seed,1,0));
    const paint=select(isBloom,colour.mul(varying(petal)),varying(green));
    m.colorNode=paint;
    m.emissiveNode=paint.mul(varying(ambient(r.w,float(.84),site.sun)));
    const mesh=new T.Mesh(g,m);
    mesh.name=fine?'Folded flowers':'Flowers';
    mesh.frustumCulled=false;mesh.receiveShadow=true;
    return mesh;
  }
  return {reach,compute,meshes:[batch(true),batch(false)]};
}
