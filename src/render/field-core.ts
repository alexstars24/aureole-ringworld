// The black pupil is real geometry. The knot is a single swept skin,
// not a stack of translucent rings. Material coordinates are cyclic at
// both seams, so light can travel while the surface supporting a foot stays put.
import * as T from 'three/webgpu';
import {attribute,cameraPosition,cos,dFdx,dFdy,dot,float,length,mix,normalize,
  positionGeometry,positionWorld,normalGeometry,select,sin,smoothstep,vec3,varying} from 'three/tsl';
import type {FieldBody} from '../ring/lift-engine.ts';
import type {SkyIslandCtx} from './sky-islands.ts';
import {stripView} from './surfaces.ts';

export function fieldSkin({radius,strand}:FieldBody){
  const geometry=new T.SphereGeometry(radius,64,40);
  const p=Array.from(geometry.attributes.position.array),n=Array.from(geometry.attributes.normal.array);
  const indices=Array.from(geometry.index!.array);
  const param=new Array<number>(p.length).fill(0);
  const count=strand.length,sides=48;
  const at=(i:number)=>{
    const a=strand[(i+count)%count];
    return new T.Vector3(a.x,a.y,a.z);
  };
  for(let i=0;i<=count&&count;i++){
    const j=i%count,base=p.length/3,c=at(j);
    const tangent=at(j+1).sub(at(j-1));
    const slope=(strand[(j+1)%count].r-strand[(j+count-1)%count].r)/tangent.length();
    tangent.normalize();
    const a=c.clone().cross(tangent).normalize(),b=tangent.clone().cross(a);
    for(let k=0;k<=sides;k++){
      const t=2*Math.PI*i/count,w=2*Math.PI*k/sides;
      const normal=a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b,Math.sin(w))
        .multiplyScalar(Math.sqrt(1-slope*slope)).addScaledVector(tangent,-slope);
      // The conducting skin has six shallow, helically milled flutes.
      // Cut inwards, never beyond the structural envelope.
      const groove=w+4*t+.51*Math.sin(5*t)+.72*Math.sin(2*t);
      const point=c.clone().addScaledVector(normal,strand[j].r-.045*(1-Math.cos(6*groove)));
      normal.addScaledVector(a,.27*Math.sin(groove*6)*Math.sin(w)/strand[j].r)
        .addScaledVector(b,-.27*Math.sin(groove*6)*Math.cos(w)/strand[j].r).normalize();
      p.push(...point.toArray());n.push(...normal.toArray());param.push(t,w,1);
      if(i&&k){
        const h=base+k,l=h-sides-1;
        indices.push(l-1,l,h,h,h-1,l-1);
      }
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  geometry.deleteAttribute('uv');
  geometry.setAttribute('flow',new T.Float32BufferAttribute(param,3));
  geometry.setIndex(indices);
  return geometry;
}

export function fieldMaterial(C:SkyIslandCtx,pose:any,offset:number[],cold:boolean){
  const mat=new T.MeshBasicNodeMaterial();
  const p:any=positionGeometry,n:any=normalGeometry;
  const f=varying(attribute('flow','vec3'),'vFieldFlow');
  const s=pose.x.add(offset[0]).add(p.x),h=pose.y.add(offset[1]).add(p.y),z=pose.z.add(offset[2]).add(p.z);
  mat.setupPositionView=stripView;
  mat.positionNode=C.bend(s,h,z);
  const frame=C.frame(s);
  const normal=normalize(varying(frame.t.mul(n.x).add(frame.up.mul(n.y)).add(vec3(0,0,n.z)),'vFieldNormal'));
  const eye=normalize(cameraPosition.sub(positionWorld));
  const edge=dot(normal,eye).clamp(0,1).oneMinus();
  const time=C.uTime;
  const polar=normalize(varying(vec3(n),'vPoleNormal'));
  const local=varying(vec3(p),'vFieldMetres');
  const tint=cold?vec3(.31,.68,1):vec3(.09,.86,.79);
  const sun=vec3(1,.58,.218);
  const glaze=vec3(.007,.012,.033);
  // A grazing ray sees a hot edge around a nearly lightless centre.
  // Two oblique caustics shear past each other inside the optical shell.
  const lat=polar.y.add(polar.x.mul(.29)).add(polar.z.mul(.32));
  const fringe=sin(polar.z.mul(6).add(time.mul(.24))).mul(.13);
  const arc=lat.add(fringe).add(sin(time.mul(.18)).mul(.11)).abs();
  const iris=smoothstep(.19,.012,arc).mul(.22).add(smoothstep(.034,.001,arc).mul(1.64));
  const glint=sin(polar.x.mul(13).add(polar.z.mul(7)).sub(time.mul(.52))).mul(.5).add(.5);
  const limb=mix(sun,tint,smoothstep(-.5,.51,lat.add(fringe)));
  const diffraction=cos(edge.mul(39).sub(time.mul(.19)).add(glint.mul(2))).mul(.24).add(.75);
  const nucleus=glaze.mul(.19).add(limb.mul(edge.pow(4).mul(2.7).mul(diffraction).add(edge.pow(14).mul(5))))
    .add(mix(sun,vec3(1,.86,.51),glint).mul(iris).mul(glint.mul(.73).add(.27)))
    .add(vec3(.086,.06,.22).mul(edge.mul(glint)));
  // Polar rails ride the sphere, not the camera. The phase runs opposite
  // to the outer conductor. Filter narrow segments as they recede.
  const orbit=polar.y.mul(.91).add(polar.x.mul(.31)).sub(polar.z.mul(.26));
  const track=orbit.abs().sub(.34).abs();
  const gate=cos(polar.x.mul(29).add(polar.z.mul(19)).add(time.mul(1.5)));
  const corona=limb.mul(smoothstep(.21,.0,track).mul(.39)
    .add(smoothstep(.041,.013,track).mul(gate.mul(.85).add(1.29))));
  const pupil=nucleus.add(corona).add(tint.mul(edge.pow(2).mul(.47)));
  // Interference follows the transported cross section of the return strand.
  // A narrow, winding hot seam and its dark cradle are part of one opaque face.
  const t=f.x,w=f.y;
  const twist=w.add(t.mul(4)).add(sin(t.mul(5)).mul(.51)).add(sin(t.mul(2)).mul(.72));
  const vein=cos(twist.mul(2));
  const phase=t.mul(5).sub(time.mul(.74)).add(sin(t.mul(3)));
  const wave=cos(phase).mul(.5).add(.5);
  const inner=dot(polar,normalize(local)).negate().clamp(0,1);
  const fresnel=edge.mul(edge);
  const patina=cos(edge.mul(6).add(twist.mul(2))).mul(.5).add(.5);
  const spectrum=mix(vec3(.012,.019,.063),vec3(.012,.138,.146),patina);
  const filter=smoothstep(.035,.16,dFdx(twist).abs().add(dFdy(twist).abs())).oneMinus();
  const fibre=cos(twist.mul(46).add(sin(t.mul(7)).mul(2))).mul(.11).mul(filter).add(.94);
  const tangent=twist.add(sin(t.mul(9)).mul(.051));
  const trace=cos(tangent.mul(12).add(sin(t.mul(4))).add(sin(twist.mul(4))));
  const seam=smoothstep(.87,.997,trace).mul(filter).mul(smoothstep(.04,.86,vein));
  const bright=smoothstep(.984,.999,vein).add(smoothstep(.999,.99995,vein).mul(1.16).mul(filter));
  const line=mix(tint,sun,smoothstep(-.54,.54,cos(twist))).mul(bright).mul(wave.pow(3).mul(2.42).add(.36))
    .add(sun.mul(seam).mul(wave.mul(.61).add(.31)));
  const sheen=dot(normal,normalize(eye.add(C.uSun))).clamp(0,1).pow(48);
  const up=normalize(varying(frame.up,'vFieldUp'));
  const reflection=normal.mul(dot(normal,eye).mul(2)).sub(eye);
  const horizon=dot(reflection,up);
  const sky=smoothstep(-.12,.6,horizon);
  const key=dot(reflection,normalize(vec3(.72,-.21,.63))).clamp(0,1);
  const band=smoothstep(.17,.01,horizon.add(.23).abs()).mul(.29);
  const skin=glaze.mul(.42).add(spectrum.mul(fibre).mul(sky.mul(.72).add(.17)))
    .add(vec3(.61,.79,.95).mul(band.add(key.pow(17).mul(.84))).mul(fibre))
    .add(limb.mul(fresnel).mul(.29)).add(sun.mul(sheen).mul(1.37));
  const returnLight=tint.mul(inner.pow(3)).mul(float(23).div(length(local).max(1))).mul(wave.mul(.24).add(.16));
  const panel=cos(t.mul(36));
  const channel=smoothstep(.47,.96,panel);
  const rail=smoothstep(.14,.011,panel.sub(.61).abs()).mul(filter);
  const running=cos(t.mul(9).sub(time.mul(2.18))).mul(.5).add(.5).pow(5);
  const rim=mix(sun,tint,running).mul(rail.mul(1.7).add(channel.mul(running).mul(3.9)));
  const shell=mix(skin.add(line),glaze,channel.mul(.92)).add(rim).add(returnLight);
  mat.colorNode=select(f.z.greaterThan(.5),shell,pupil);
  return mat;
}
