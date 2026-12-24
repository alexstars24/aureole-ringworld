import * as T from 'three/webgpu';
import {attribute,positionGeometry,normalGeometry,sin,cos,vec3,normalize,transformNormalToView,smoothstep,abs} from 'three/tsl';
import {offset} from '../ring/country.ts';
import {sampleField,type WorldData} from '../ring/field.ts';
import {fishingGrounds,fishAt} from '../ring/shoals.ts';
import type {FaunaCtx} from './fauna.ts';

// Silver keel, dark back and a forked amber tail. A single deforming mesh
// serves every fish close enough to distinguish through the lake surface.
function finback(){
  const pos:number[]=[],col:number[]=[],index:number[]=[];
  function point(x:number,y:number,z:number,c:number[]){
    pos.push(x,y,z);col.push(...c);return pos.length/3-1;
  }
  const top=[.037,.118,.123],side=[.271,.43,.428],silver=[.74,.759,.634],fin=[.471,.197,.053];
  for(const [z,w,h] of [[-.247,.009,.018],[-.158,.031,.052],[-.04,.052,.075],[.092,.055,.073],[.168,.041,.049],[.215,.009,.012]]){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,Y=Math.sin(a);
      const k=point(w*Math.cos(a),h*Y,z,Y>.48?top:Y<.01?silver:side);
      if(k>=12){const j=i===11?k-11:k+1;index.push(k,k-12,j,j,k-12,j-12);}
    }
  }
  // Close the snout and the caudal peduncle. Both ends have a
  // nonzero radius, visible head-on at a diver's eye height.
  for(let k=1;k<11;k++)index.push(0,k+1,k,60,60+k,61+k);
  for(const sign of [-1,1]){
    const a=point(0,sign*.03,-.193,side),b=point(sign*.008,sign*.096,-.342,fin),c=point(-sign*.006,0,-.286,fin);
    index.push(a,b,c,a,c,point(0,-sign*.02,-.21,side));
    index.push(point(sign*.041,0,.062,fin),point(sign*.039,-.032,.028,side),point(sign*.116,-.069,-.051,fin));
    for(const [x,r,tone] of [[.047,.014,[.641,.392,.097]],[.048,.008,[.014,.021,.018]]] as const){
      for(let i=0;i<8;i++){
        const t=i*Math.PI/4;
        const k=point(sign*x,.011+r*Math.sin(t),.149+r*Math.cos(t),[...tone]);
        if(i>=2)index.push(k-i,k-1,k);
      }
    }
  }
  index.push(point(0,.038,.067,top),point(0,.104,-.091,fin),point(0,.032,-.156,top));
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('tint',new T.Float32BufferAttribute(col,3));g.setIndex(index);g.computeVertexNormals();
  return g;
}

export function createShoals(scene:T.Scene,world:WorldData,C:FaunaCtx){
  const sites=fishingGrounds(world),g=finback(),m=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.33});
  const poses=new T.InstancedBufferAttribute(new Float32Array(512*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('shoal',poses);g.instanceCount=0;
  const a=attribute('shoal','vec4'),p=positionGeometry,ca=cos(a.w),sa=sin(a.w);
  const traits=new T.InstancedBufferAttribute(new Float32Array(512*2),2).setUsage(T.DynamicDrawUsage);
  g.setAttribute('habit',traits);
  const habit=attribute('habit','vec2'),size=habit.y;
  const stroke=C.uTime.mul(sin(habit.x).mul(1.71).add(11.4)).add(habit.x);
  const phase=stroke.add(p.z.mul(9)),arm=p.z.sub(.14).min(0);
  const x=p.x.add(sin(phase).mul(arm).mul(arm).mul(.34));
  const y=p.y.add(smoothstep(.057,.116,abs(p.x)).mul(sin(stroke)).mul(.043));
  const dx=cos(phase).mul(arm).mul(9).add(sin(phase).mul(2)).mul(arm).mul(.34);
  m.positionNode=C.bend(a.x.add(ca.mul(p.z).sub(sa.mul(x)).mul(size)),a.z.add(y.mul(size)),a.y.add(sa.mul(p.z).add(ca.mul(x)).mul(size)));
  const fr=C.frame(a.x),n=normalGeometry,nz=n.z.sub(n.x.mul(dx));
  m.normalNode=transformNormalToView(normalize(fr.t.mul(ca.mul(nz).sub(sa.mul(n.x))).add(fr.up.mul(n.y)).add(vec3(0,0,sa.mul(nz).add(ca.mul(n.x))))));
  const c=attribute('tint','vec3');
  m.colorNode=c;m.emissiveNode=c.mul(.137);
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;scene.add(mesh);
  const near:ReturnType<typeof fishAt>[]=[];
  return {sites,near,update(s:number,z:number,time:number,diver:null|{s:number;z:number;h:number}){
    let count=0;near.length=0;
    for(const q of sites){
      if(Math.abs(q.z-z)>68||Math.abs(offset(q.s-s))>68)continue;
      for(let i=0;i<q.count&&count<poses.count;i++){
        const b=fishAt(q,i,time);
        const rangeToEye=Math.hypot(offset(b.s-s),b.z-z);
        if(rangeToEye>=58)continue;
        if(diver){
          const range=Math.hypot(offset(b.s-diver.s),b.z-diver.z,b.h-diver.h-1);
          const alarm=T.MathUtils.smoothstep(4-range,0,3);
          if(alarm>0){
            const c=Math.cos(b.f),d=Math.sin(b.f);
            const side=c*(b.z-diver.z)-d*offset(b.s-diver.s);
            const slip=alarm*Math.tanh(side*2+Math.cos(b.phase)*.3);
            b.s+=alarm*.59*c-slip*d;b.z+=alarm*.59*d+slip*c;
            b.f+=slip*.82;
            b.h=Math.max(sampleField(world.height,b.s,b.z)+.24,b.h-alarm*.94);
          }
        }
        if(diver&&Math.abs(offset(diver.s-b.s))<9&&Math.abs(diver.z-b.z)<9)near.push(b);
        const fade=1-T.MathUtils.smoothstep(rangeToEye,46,58);
        traits.setXY(count,b.phase,b.size*fade);
        poses.setXYZW(count++,b.s,b.z,b.h,b.f);
      }
    }
    g.instanceCount=count;mesh.visible=count>0;
    if(count)for(const a of [traits,poses]){
      a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*count);a.needsUpdate=true;
    }
  }};
}
