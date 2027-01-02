// Small woodland life shares the baked canopy and the walker's surface.
// Rebuild the local cast from fixed cells. Time, not entry to a cell,
// determines which end of a feeding run a returning visitor sees.
import * as T from 'three/webgpu';
import { attribute,positionWorld,cameraPosition,length,smoothstep } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIRC,HW,R,stripToWorld } from '../ring/const.ts';
import { vault,gallery } from '../ring/formations.ts';
import { offset,wrap } from '../ring/country.ts';
import { hash,mulberry,ss,fbm } from '../ring/noise.ts';
import { canopyGap } from '../ring/stands.ts';
import { NEAR_CASTER } from './shadows.ts';

type Sample=(s:number,z:number)=>number;
type Visitor={s:number;z:number;h:number};
type Trunk=Visitor&{r:number};
type Run={s:number;z:number;angle:number;yaw:number;phase:number;size:number;period:number;position:number;refuge:number;until:number;shelter:number;forage:number};
export function woodland(scene:T.Scene,ground:Sample,water:Sample,cover:Sample,allow:(s:number,z:number)=>boolean){
  const parts:T.BufferGeometry[]=[];
  function paint(g:T.BufferGeometry,color:number){
    const t=new T.Color(color),n=g.attributes.position.count,data=new Float32Array(3*n);
    for(let i=0;i<n;i++)t.toArray(data,3*i);
    g.deleteAttribute('uv');g.setAttribute('color',new T.BufferAttribute(data,3));parts.push(g);
  }
  function ellipsoid(x:number,y:number,z:number,w:number,h:number,d:number,c:number,angle=0){
    paint(new T.SphereGeometry(1,8,5).scale(w,h,d).rotateX(angle).translate(x,y,z),c);
  }
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.95,vertexColors:true});
  mat.emissiveNode=attribute('color','vec3').mul(.147);
  // The cell cache extends beyond the last visible frond. Account for
  // the ring radius at altitude, the 7.1 m cell corner and rhizome spread.
  // Use sample coverage, not a second translucent draw or a shrinking hare.
  const litter=mat.clone();
  litter.alphaToCoverage=true;
  const reach=smoothstep(35,26,length(positionWorld.sub(cameraPosition)));
  litter.opacityNode=reach;
  litter.maskNode=reach.greaterThan(.06);
  function batch(limit:number,shadow=false){
    const mesh=new T.InstancedMesh(mergeGeometries(parts),shadow?mat:litter,limit);
    for(const p of parts)p.dispose();parts.length=0;
    mesh.frustumCulled=false;mesh.count=0;
    mesh.receiveShadow=true;mesh.castShadow=shadow;
    mesh.layers.set(NEAR_CASTER);scene.add(mesh);return mesh;
  }
  // Bent blades, paired pinnae and frayed tips rather than camera-facing cards.
  const rand=mulberry(7027);
  for(let i=0;i<10;i++){
    const a=i*2.4,length=.44+rand()*.55,span=.27+rand()*.5;
    const p:number[]=[],idx:number[]=[];
    for(let j=0;j<=11;j++){
      const t=j/11,h=length*(1.48*t-1.06*t*t)-.077,z=t*span;
      const width=.063*Math.sqrt(Math.sin(Math.PI*t))*(j%2?.61:1);
      p.push(-width,h,z-.04,0,h+.028,z,width,h,z-.04);
      if(j)for(const m of [0,1]){
        const k=j*3+m;idx.push(k-3,k,k+1,k+1,k-2,k-3);
      }
    }
    const blade=new T.BufferGeometry();
    blade.setAttribute('position',new T.Float32BufferAttribute(p,3));blade.setIndex(idx);blade.computeVertexNormals();
    paint(blade.rotateY(a),[0x687a33,0x576835,0x849445,0x58642a][i%4]);
  }
  const ferns=batch(1600);
  // A rosette of arching sedge among the low fronds. Each tapered
  // blade has a folded midrib and a different outward bend.
  for(let i=0;i<16;i++){
    const h=.34+rand()*.56,bend=.11+rand()*.39,w=.012+rand()*.019;
    const leaf=new T.BufferGeometry(),points:number[]=[],faces:number[]=[];
    for(let j=0;j<=4;j++){
      const t=j/4,y=h*t*(1.3-t*.65)-.039,z=bend*(t*t+.14),a=w*(1-t*t);
      points.push(-a,y,z,0,y+a*.64,z-a*.47,a,y,z);
      if(j)for(let k=j*3;k<j*3+2;k++)faces.push(k-3,k,k+1,k+1,k-2,k-3);
    }
    leaf.setAttribute('position',new T.Float32BufferAttribute(points,3));
    leaf.setIndex(faces);leaf.computeVertexNormals();
    paint(leaf.rotateY(i*2.4),[0x8b923b,0x777835,0x9e9648,0x56652a][i%4]);
  }
  const sedges=batch(5600);
  // A fallen branch carries splinters, old leaves and moss on one
  // side. Keep its highest point below a step and fit both tips to soil.
  const twig=mulberry(447);
  for(let i=0;i<7;i++){
    const x=(i-3)*.218;
    const bark=[0x594434,0x453326,0x544130,0x483729][i%4];
    paint(new T.CylinderGeometry(.037+i*.008,.044+i*.008,.25,7)
      .rotateZ(1.57).translate(x,.026,.047*Math.sin(i*.8)),bark);
    if(i%2===0){
      const side=twig()>.5?1:-1;
      paint(new T.CylinderGeometry(.008,.034,.36,5).rotateZ(.79)
        .rotateX(side*1.27).translate(x-.11,.064,side*.123),0x51402b);
    }
    if(twig()>.48)ellipsoid(x,.071,.042,.16,.052,.097,0x646432);
  }
  const branches=batch(1400);
  // Low woody sprays in groups. Each elliptical leaf folds around
  // its midrib and droops towards its tip. Root and shoot share colour.
  const seed=mulberry(2318);
  for(let k=0;k<8;k++){
    const angle=2.4*k,span=.14+seed()*.57,rise=.32+seed()*.49;
    const points:number[]=[],faces:number[]=[];
    const dx=Math.cos(angle),dz=Math.sin(angle);
    for(let j=0;j<9;j++){
      const t=(j+1)/9,x=span*dx*t,z=span*dz*t,y=rise*(1.71*t-.71*t*t)-.055;
      const a=angle+(j%2?1:-1)*(.65+seed()*.68);
      const u=Math.cos(a),v=Math.sin(a),l=.17+seed()*.18,w=l*.26;
      const m=points.length/3;
      points.push(x,y,z,x+l*u*.43,y+.064,z+l*v*.43,
        x+l*u*.42-v*w,y+.025,z+l*v*.42+u*w,x+l*u*.42+v*w,y+.029,z+l*v*.42-u*w,
        x+l*u,y+.014+seed()*.061,z+l*v);
      faces.push(m,m+2,m+1,m,m+1,m+3,m+2,m+4,m+1,m+1,m+4,m+3);
      const a0=m+5;
      points.push(x-dz*.01,y,z+dx*.01,x+dz*.01,y,z-dx*.01);
      if(j)faces.push(a0-7,a0-6,a0,a0,a0-6,a0+1);
    }
    const foot=points.length/3;
    points.push(-dz*.014,-.09,dx*.014,dz*.014,-.09,-dx*.014);
    faces.push(foot,foot+1,5,5,foot+1,6);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(faces);g.computeVertexNormals();
    paint(g,[0x56662f,0x798535,0x566434,0x475b29][k%4]);
  }
  const shrubs=batch(4200);
  // Russet backs, white scuts and paired black ear tips are legible down
  // a dim aisle. The haunches rise before an animal bolts into cover.
  ellipsoid(0,.254,-.026,.196,.217,.371,0x976140);
  ellipsoid(0,.341,.29,.152,.167,.163,0xa97148);
  ellipsoid(0,.288,.404,.113,.079,.108,0xe5bb87);
  ellipsoid(0,.319,.508,.025,.018,.021,0x34241a);
  ellipsoid(0,.304,-.381,.093,.102,.093,0xefe3cd);
  for(const k of [-1,1]){
    ellipsoid(k*.144,.217,-.171,.091,.188,.195,0x865439);
    ellipsoid(k*.128,.056,-.077,.074,.05,.158,0xb98e61);
    ellipsoid(k*.094,.122,.201,.05,.125,.07,0xce9865,.19);
    ellipsoid(k*.076,.573,.221,.052,.216,.048,0x65402a,-.28);
    ellipsoid(k*.076,.593,.254,.033,.147,.021,0xc28261,-.28);
    ellipsoid(k*.128,.387,.364,.034,.036,.033,0x1b1613);
    ellipsoid(k*.145,.401,.384,.009,.009,.009,0xf5e5cb);
  }
  const hares=batch(48,true);
  const matrix=new T.Matrix4(),scale=new T.Vector3(),axis=new T.Matrix4();
  function place(mesh:T.InstancedMesh,s:number,z:number,h:number,yaw:number,size:number,stretch=1){
    if(mesh.count>=mesh.instanceMatrix.count)return;
    matrix.makeRotationZ(s/R).multiply(axis.makeRotationY(Math.PI/2-yaw));
    matrix.scale(scale.set(size,size*stretch,size)).setPosition(...stripToWorld(s,h,z));
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  // The cell disk covers every direction for several steps. Only send
  // shoots that can contribute to this view, including their outer tips.
  // Keep the moving hares separate because they also cast shadows.
  const floor=[ferns,branches,sedges,shrubs].map(mesh=>{
    mesh.geometry.computeBoundingSphere();
    const shape=mesh.geometry.boundingSphere!,ball=new T.Sphere();
    const source=new Float32Array(mesh.instanceMatrix.array.length);
    const bounds=new Float32Array(mesh.instanceMatrix.count*4);
    const seen=new Int32Array(mesh.instanceMatrix.count);
    let count=0;
    function remember(){
      count=mesh.count;
      source.set(mesh.instanceMatrix.array.subarray(0,count*16));
      seen.fill(-1,0,count);
      for(let i=0;i<count;i++){
        ball.copy(shape).applyMatrix4(matrix.fromArray(source,i*16));
        ball.center.toArray(bounds,i*4);
        bounds[i*4+3]=ball.radius+.01;
      }
    }
    function trim(frustum:T.Frustum,eye:T.Vector3){
      let n=0,first=-1;
      for(let i=0;i<count;i++){
        ball.center.fromArray(bounds,i*4);ball.radius=bounds[i*4+3];
        if(ball.center.distanceToSquared(eye)>(35+ball.radius)**2||!frustum.intersectsSphere(ball))continue;
        if(seen[n]!==i){
          if(first<0)first=n;
          seen[n]=i;
          mesh.setMatrixAt(n,matrix.fromArray(source,i*16));
        }
        n++;
      }
      mesh.count=n;
      if(first>=0){
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(first*16,(n-first)*16);
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
    return {remember,trim};
  });
  function trim(frustum:T.Frustum,eye:T.Vector3){
    for(const batch of floor)batch.trim(frustum,eye);
  }
  let a=Infinity,b=Infinity;
  const runs=new Map<number,Run>();
  const near:(Visitor&{size:number})[]=[];
  function refresh(s:number,z:number,trunks:Trunk[]){
    a=s;b=z;ferns.count=branches.count=sedges.count=shrubs.count=0;
    const keep=new Set<number>();
    // Exact 3 m lattice around the ring including its seam.
    for(let u=Math.floor(s/3)-18;u<=Math.floor(s/3)+18;u++)for(let v=Math.floor(z/3)-18;v<=Math.floor(z/3)+18;v++){
      const i=(u+CIRC/3)%(CIRC/3),id=hash(i,v,973);
      const x=3*i+3*(id&65535)/65536,y=3*v+3*(id>>>16)/65536;
      if(Math.abs(y)>HW-12||Math.hypot(offset(x-s),y-z)>52)continue;
      const density=cover(x,y);
      if(density<.18)continue;
      const r=mulberry(id);
      const gap=canopyGap(x,y);
      const vale=ss(5700,6280,x)*ss(9000,8280,x);
      const bed=vale*ss(.17,.8,density)*ss(-.25,.18,fbm(x,y,927,2,845));
      if(r()>(.39+.46*gap)*density+.61*bed||!allow(x,y))continue;
      const h=ground(x,y),angle=r()*6.283;
      if(water(x,y)>h-.16)continue;
      const scale=.65+.77*r();
      const ahead=.72*scale*Math.sin(angle),side=.72*scale*Math.cos(angle);
      if(r()<.24&&Math.abs(ground(x+ahead,y-side)-h)<.09&&Math.abs(ground(x-ahead,y+side)-h)<.09)
        place(branches,x,y,h,angle,scale);
      else if(bed>.44&&r()<.53)place(shrubs,x,y,h,angle,scale*(.76+.61*gap));
      else place(ferns,x,y,h,angle,scale*(.84+.47*gap));
      if(bed>.27){
        const shoots=mulberry(id^71002);
        for(let i=0;i<Math.floor(4*bed);i++){
          const a=angle+2.4*i,rad=.43+shoots()*.93;
          const u=wrap(x+rad*Math.cos(a)),v=y+rad*Math.sin(a),soil=ground(u,v);
          if(Math.abs(soil-h)>.58||water(u,v)>soil-.11||!allow(u,v))continue;
          place(i%2?sedges:shrubs,u,v,soil,a,.46+shoots()*.59);
        }
      }
      if(gap>.16){
        // Rhizomes spread in colonies rather than a second even scatter.
        const seed=mulberry(id^92643);
        for(let j=0;j<1+Math.floor(gap*3);j++){
          const theta=angle+j*2.4,span=.53+seed()*.88;
          const p=wrap(x+Math.cos(theta)*span),q=y+Math.sin(theta)*span,k=ground(p,q);
          if(Math.abs(k-h)<.52&&water(p,q)<k-.1&&allow(p,q))
            place(sedges,p,q,k,theta,.38+seed()*.83);
        }
      }
      // Feed near the cover line in small groups, not at every log.
      if(r()>.016+.045*gap*(1-gap)*4||Math.hypot(offset(x-s),y-z)>43)continue;
      const c=Math.cos(angle),f=Math.sin(angle);
      // Reject a blocked *run*, not the animal halfway through its hop.
      // The trunk list covers this disk plus the tree refresh distance.
      if(trunks.some(p=>{
        const dx=offset(p.s-x),dz=p.z-y,reach=p.r+.48;
        if(Math.abs(dx)>6+reach||Math.abs(dz)>6+reach)return false;
        const t=Math.max(-6,Math.min(6,dx*c+dz*f));
        return (dx-t*c)**2+(dz-t*f)**2<reach*reach;
      }))continue;
      let dry=true;
      for(let j=-6;j<=6&&dry;j++){
        const p=wrap(x+c*j),q=y+f*j,g=ground(p,q);
        dry=water(p,q)<g-.22&&Math.abs(g-h)<2.4&&allow(p,q);
      }
      if(!dry)continue;
      keep.add(id);
      if(!runs.has(id)){
        // Compare both ends of a checked run. Under high sun favour
        // cover. At low light graze where the soil is damp and open.
        const sample=(k:number)=>{
          const u=wrap(x+5.5*k*c),v=y+5.5*k*f;
          const shade=cover(u,v)*(1-.72*canopyGap(u,v));
          const damp=ss(5,.24,ground(u,v)-water(u,v));
          return {shade,food:.67*canopyGap(u,v)+.33*damp};
        };
        const left=sample(-1),right=sample(1);
        runs.set(id,{s:x,z:y,angle,yaw:angle,phase:r()*37,size:.76+r()*.43,
          period:13+r()*18,position:NaN,refuge:0,until:-1,
          shelter:Math.tanh(6*(right.shade-left.shade)),forage:Math.tanh(5*(right.food-left.food))});
      }
    }
    if(Math.abs(s-vault.s)<272&&Math.abs(z-vault.z)<102){
      // Moisture persists between slabs at the two lower lips. The
      // fern colonies end at the drip line where the light runs out.
      for(const side of [-1,1])for(let n=0;n<110;n++){
        const r=mulberry(n*305+side*19);
        const dx=(171+r()*43)*side,x=vault.s+dx;
        const dz=(2.41+r()**2*8)*(n%2?1:-1),y=vault.z+gallery(dx)+dz;
        const size=.34+.59*r(),angle=r()*6.28;
        if(Math.hypot(s-x,z-y)>52)continue;
        const h=ground(x,y);
        if(h<12||Math.abs(ground(x,y+.41)-h)>.43)continue;
        place(ferns,x,y,h-.06,angle,size,1.3);
      }
    }
    for(const id of runs.keys())if(!keep.has(id))runs.delete(id);
    for(const batch of floor)batch.remember();
  }
  let last=0;
  return {near,runs,ferns,branches,trim,update(s:number,z:number,t:number,visitor:Visitor|null,trunks:Trunk[],sun:number[]){
    const u=Math.round(s/10)*10%CIRC,v=Math.round(z/10)*10;
    if(u!==a||v!==b)refresh(u,v,trunks);
    const seek=t<last||t-last>1,dt=Math.max(0,Math.min(t-last,.1));last=t;hares.count=near.length=0;
    // Only animals directly startled by the body warn neighbours.
    // A second-hand alarm never relays back or extends its own clock.
    if(seek)for(const run of runs.values())run.until=-1;
    if(visitor&&!seek)for(const run of runs.values()){
      if(!Number.isFinite(run.position)||t<run.until)continue;
      const c=Math.cos(run.angle),v=Math.sin(run.angle);
      const x=wrap(run.s+c*run.position),y=run.z+v*run.position;
      if(Math.hypot(offset(visitor.s-x),visitor.z-y)>5.7||Math.abs(visitor.h-ground(x,y))>3.6)continue;
      for(const peer of runs.values()){
        if(!Number.isFinite(peer.position)||peer.until>t)continue;
        const u=Math.cos(peer.angle),w=Math.sin(peer.angle);
        const px=wrap(peer.s+peer.position*u),py=peer.z+peer.position*w;
        if(Math.hypot(offset(px-x),py-y)>8.6||Math.abs(ground(px,py)-visitor.h)>4.2)continue;
        peer.refuge=(u*offset(visitor.s-px)+w*(visitor.z-py)>0?-1:1)*5.84;
        peer.until=t+3.4+.14*peer.phase;
      }
    }
    for(const run of runs.values()){
      const clock=(t+run.phase)%run.period,half=run.period*.5,out=clock<half,phase=clock%half;
      const c=Math.cos(run.angle),v=Math.sin(run.angle);
      const noon=ss(.08,.79,sun[1]*Math.cos(run.s/R)-sun[0]*Math.sin(run.s/R));
      const bias=run.forage*(1-noon)+run.shelter*noon;
      const target=(out?1:-1)*(ss(0,2.83,phase)*5.6-2.8)+bias*2.45;
      if(!Number.isFinite(run.position)||seek){
        run.position=target;run.until=-1;run.yaw=run.angle+(out?0:Math.PI);
      }
      const alarm=t<run.until,speed=alarm?5.2:2.57;
      const delta=Math.max(-dt*speed,Math.min(dt*speed,(alarm?run.refuge:target)-run.position));
      run.position+=delta;
      const x=wrap(run.s+c*run.position),y=run.z+v*run.position;
      const moving=Math.min(1,Math.abs(delta)/Math.max(.0001,dt*1.6));
      const beat=moving*Math.abs(Math.sin((t+run.phase)*(alarm?10:6.7)));
      const facing=alarm?run.refuge<0:phase>half-.46?out:!out;
      const yaw=run.angle+((Math.abs(delta)>.001?delta<0:facing)?Math.PI:0);
      run.yaw+=Math.atan2(Math.sin(yaw-run.yaw),Math.cos(yaw-run.yaw))*(1-Math.exp(-dt*16));
      const h=ground(x,y)+beat*.169;
      place(hares,x,y,h,run.yaw,run.size,.96+.06*Math.sin(4*t+run.phase)+beat*.126);
      near.push({s:x,z:y,h,size:run.size});
    }
    if(hares.count)hares.instanceMatrix.needsUpdate=true;
  }};
}
