import * as T from 'three/webgpu';
import {attribute,positionGeometry,normalGeometry,sin,cos,vec3,normalize,transformNormalToView} from 'three/tsl';
import {offset} from '../ring/country.ts';
import type {WorldData} from '../ring/field.ts';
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
  for(const sign of [-1,1]){
    const a=point(0,sign*.03,-.193,side),b=point(0,sign*.096,-.342,fin),c=point(0,0,-.286,fin);
    index.push(a,b,c,a,c,point(0,-sign*.02,-.21,side));
    index.push(point(sign*.041,0,.062,fin),point(sign*.05,-.038,.028,side),point(sign*.116,-.069,-.051,fin));
    const eye=[.016,.023,.021];
    for(let i=0;i<8;i++){
      const t=i*Math.PI/4;
      const k=point(sign*.05,.011+.013*Math.sin(t),.149+.013*Math.cos(t),eye);
      if(i>=2)index.push(k-i,k-1,k);
    }
  }
  index.push(point(0,.058,.067,top),point(0,.127,-.091,fin),point(0,.042,-.156,top));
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
  const phase=C.uTime.mul(12.6).add(a.x.mul(.53)).add(a.y).add(p.z.mul(9));
  const x=p.x.add(sin(phase).mul(p.z.sub(.14).mul(p.z.sub(.14))).mul(.34));
  m.positionNode=C.bend(a.x.add(ca.mul(p.z)).sub(sa.mul(x)),a.z.add(p.y),a.y.add(sa.mul(p.z)).add(ca.mul(x)));
  const fr=C.frame(a.x),n=normalGeometry;
  m.normalNode=transformNormalToView(normalize(fr.t.mul(ca.mul(n.z).sub(sa.mul(n.x))).add(fr.up.mul(n.y)).add(vec3(0,0,sa.mul(n.z).add(ca.mul(n.x))))));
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
        if(diver){
          const range=Math.hypot(offset(b.s-diver.s),b.z-diver.z,b.h-diver.h-1);
          const alarm=T.MathUtils.smoothstep(4-range,0,3);
          b.h-=alarm*.94;
          b.s-=alarm*Math.sin(b.f)*Math.cos(b.phase);b.z+=alarm*Math.cos(b.f)*Math.cos(b.phase);
        }
        if(diver&&Math.abs(offset(diver.s-b.s))<9&&Math.abs(diver.z-b.z)<9)near.push(b);
        poses.setXYZW(count++,b.s,b.z,b.h,b.f);
      }
    }
    g.instanceCount=count;mesh.visible=count>0;
    if(count){poses.clearUpdateRanges();poses.addUpdateRange(0,4*count);poses.needsUpdate=true;}
  }};
}
