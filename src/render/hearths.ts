// One translucent batch. Only flues connected to an actual hearth or stove
// breathe. Wind is shared along the street, the fires have separate rhythms.
import * as T from 'three/webgpu';
import { attribute,cameraPosition,cross,dot,float,length,max,mix,normalize,positionGeometry,
  sin,smoothstep,uv,vec3 } from 'three/tsl';

export function hearths(scene:T.Scene,flues:number[],sun:any,time:any){
  if(!flues.length)return;
  const n=flues.length/4;
  const panel=new T.PlaneGeometry(2,1,1,15);
  const g=new T.InstancedBufferGeometry();
  for(const [name,a] of Object.entries(panel.attributes))g.setAttribute(name,a);
  g.setIndex(panel.index);g.instanceCount=n;
  g.setAttribute('flue',new T.InstancedBufferAttribute(new Float32Array(flues),4));
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide});
  m.forceSinglePass=true;
  const fire=attribute('flue','vec4'),p=fire.xyz,f=fire.w;
  const up=normalize(vec3(p.x.negate(),p.y.negate(),0)),wind=vec3(up.y,up.x.negate(),.24);
  const sight=cameraPosition.sub(p),dist=length(sight);
  const right=normalize(cross(up,sight).add(vec3(.001,.001,0)));
  const rise=uv().y,phase=time.mul(1.07).sub(rise.mul(9.6)).add(f.mul(32));
  const air=sin(time.mul(.24).sub(rise.mul(3))).mul(.37).add(.85);
  const pulse=sin(phase).add(sin(phase.mul(1.42)).mul(.42));
  const spread=rise.mul(1.48).add(.19).mul(pulse.mul(.19).add(1));
  const on=smoothstep(390,180,dist);
  const centre=p.add(up.mul(rise.mul(f.mul(3).add(5.4))))
    .add(wind.mul(rise.mul(rise).mul(air).mul(4.25)))
    .add(right.mul(sin(phase.mul(.72)).mul(rise).mul(.47)));
  m.positionNode=centre.add(right.mul(positionGeometry.x.mul(spread).mul(on)));
  const light=smoothstep(-.08,.36,dot(up,sun));
  m.colorNode=mix(vec3(.14,.163,.19),vec3(.71,.68,.594),light);
  const soft=float(1).sub(smoothstep(.0,1.,uv().x.mul(2).sub(1).abs()));
  const draft=max(.12,sin(f.mul(64).add(time.mul(.06))).mul(.64).add(.55));
  m.opacityNode=soft.mul(soft).mul(smoothstep(.0,.055,rise)).mul(smoothstep(1,.08,rise))
    .mul(pulse.mul(.044).add(.147)).mul(on).mul(draft);
  const mesh=new T.Mesh(g,m);
  mesh.frustumCulled=false;mesh.name='Cooking fires';scene.add(mesh);
}
