// River succession. Water sorts the gravel into streaks. Rushes take
// the still margins, fern beds the terrace, and willow the upper flood line.
import * as T from 'three/webgpu';
import {attribute,positionWorld,cameraPosition,length,smoothstep,positionLocal,positionGeometry,vec3,sin,dot} from 'three/tsl';
import {stripToWorld,R} from '../ring/const.ts';
import {hash,mulberry,ss,fbm} from '../ring/noise.ts';
import {NEAR_CASTER} from './shadows.ts';

type Sample=(s:number,z:number)=>number;
type Point=[number,number,number];

function form(kind:number,fine:boolean){
  const pos:number[]=[],col:number[]=[],faces:number[]=[],r=mulberry(91276+kind);
  const color=new T.Color();
  function point(x:number,y:number,z:number,tint:number,light:number){
    color.setHex(tint).multiplyScalar(light);
    col.push(color.r,color.g,color.b);pos.push(x,y,z);return pos.length/3-1;
  }
  // Tapered curved strips with a change of pitch along each shoot.
  function fan(root:Point,a:number,l:number,h:number,sag:number,w:number,tint:number,light:number,steps:number){
    const [x,y,z]=root,c=Math.cos(a),s=Math.sin(a),k=pos.length/3;
    for(let j=0;j<=steps;j++){
      const t=j/steps,u=l*t*(.64+.36*t),v=y+t*h+4*t*(1-t)*sag;
      const d=w*(1-t*t)*(steps===4&&j===0?.12:1);
      const brightness=light*(.28+t*.78);
      point(x+u*c-s*d,v,z+u*s+c*d,tint,brightness);
      if(j!==steps)point(x+u*c+s*d,v+d*.34,z+u*s-c*d,tint,brightness*1.13);
      if(j){
        const n=k+2*j;
        faces.push(n-2,n,n-1);
        if(j!==steps)faces.push(n-1,n,n+1);
      }
    }
  }
  if(kind===0){
    // A gravel bar has a few large cobbles among many small buried
    // ones. Flatten them along the current, darkening the embedded rim.
    for(let i=0;i<11;i++){
      const x=(r()-.5)*.82,z=(r()-.5)*.49,l=.018+.086*r()**3,h=l*(.27+.46*r()),w=l*(.51+.41*r());
      const tint=[0x746d60,0x585651,0x857966,0x666360,0x97948a,0x57595a][i%6];
      const k=pos.length/3;
      for(let j=0;j<6;j++){
        const a=j*1.0472,dx=l*Math.cos(a)*(.81+r()*.34),dz=w*Math.sin(a);
        point(x+dx,-.032,z+dz,tint,.35);
        point(x+dx*.81,h*(.36+.34*r()),z+dz*.81,tint,.87+r()*.33);
      }
      point(x+l*.24,h*.87,z-w*.16,tint,1.12);
      for(let j=0;j<6;j++){
        const a=k+j*2,b=k+((j+1)%6)*2;
        faces.push(a,a+1,b,b,a+1,b+1,b+1,a+1,k+12);
      }
    }
  }else if(kind===1){
    for(let j=0;j<43;j++){
      const a=j*2.4,u=r()**.7,h=.17+.66*r()-.14*u;
      const root:Point=[.26*u*Math.cos(a),-.064,.26*u*Math.sin(a)];
      const tint=[0x768237,0x93904b,0x6d803b,0x657130,0xc1ad6b,0x839443][j%6];
      const light=.95+.58*r(),width=.004+.009*r();
      // A rush carries a continuous blade. Retire only the fine
      // leaves, keeping the same bent outer stems in the full stand.
      if((j%3!==0)===fine)fan(root,a,.12+u*.42,h*(1-.58*u),h*(.057+.22*u),width,tint,light,3);
    }
  }else if(kind===2){
    for(let j=0;j<6;j++){
      const a=2.4*j,l=.36+.43*r(),h=.43-.3*l+.35*r(),sag=.14+.12*r();
      if((j%2===0)!==fine)continue;
      fan([0,-.066,0],a,l,h,sag,.012,0x788440,1.2,6);
      for(let k=2;k<12;k++){
        const t=k/12,u=l*t*(.64+.36*t),v=h*t+4*sag*t*(1-t)-.066;
        const size=.018+.091*Math.sin(Math.PI*t);
        for(const dir of [-1,1])fan([Math.cos(a)*u,v,Math.sin(a)*u],a+dir*1.08,size,-.016,.022,.016,
          j%3===0?0x859b3c:0x5b782f,.7+.68*t,2);
      }
    }
  }else if(kind===4){
    // Low, spreading mats in gaps under taller stems. The leaves are
    // offset from the centre, so overlapping colonies lose their rims.
    for(let j=0;j<38;j++){
      const a=j*2.4,u=r()*.51,h=.058+r()*.19;
      fan([u*Math.cos(a),-.045,u*Math.sin(a)],a+r()*1.24,.062+r()*.167,h,.059,
        .011+r()*.021,[0x6c8032,0x717332,0x655728,0x526326][j%4],.81+r()*.5,2);
    }
  }else{
    for(let j=0;j<7;j++){
      const a=2.4*j,l=.26+.75*r(),h=.64+.86*r(),c=Math.cos(a),s=Math.sin(a);
      if(!fine)fan([0,-.12,0],a,l,h,.16,.023,0x705133,1,5);
      for(let k=3;k<=10;k+=2){
        const t=k/9,u=l*t*(.64+.36*t),y=t*h+4*t*(1-t)*.16-.12;
        const angle=a+(k%4===3?1:-1)*(.52+r()*1.14),b=.19+.24*r(),v=.13+.24*r();
        if(!fine)fan([c*u,y,s*u],angle,b,v,.046,.011,0x675032,1,2);
        for(let i=1;i<=7;i++){
          const f=i/7,d=b*f*(.64+.36*f);
          const len=.12+r()*.09,rise=.17*r()-.082;
          if((i%3!==1)===fine)fan([c*u+d*Math.cos(angle),y+v*f+.184*f*(1-f),s*u+d*Math.sin(angle)],
            angle+(i%2?1:-1)*.92,len,rise,.038,.028,
            [0x536a2c,0x344e22,0x71852e,0x426033][j%4],.38+.78*t,4);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setIndex(faces);g.computeVertexNormals();
  return g;
}

// Retain populated cells over the walk. Only newly exposed cells
// sample the terrain. A turn changes the submitted instances, not the bed.
export function riparian(scene:T.Scene,time:any,light:any,ground:Sample,bank:Sample,level:Sample,allow:(s:number,z:number)=>boolean){
  // The inner cuts add separate leaves to a shared set of stems.
  // Neither the depth nor the silhouette switches at a cell boundary.
  const ranges=[14,30,22,56,16,12,11,18];
  const batches=ranges.map((end,index)=>{
    const fine=index>=5,i=fine?index-4:index;
    const m=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true});
    m.emissiveNode=attribute('color','vec3').mul(light.mul(i?.21:.28).add(.016));
    if(i){
      // Anchor the foot of each stem. The instanced local coordinates
      // are already bent into the ring before this small displacement.
      const phase=dot(positionLocal,vec3(.33,.29,-.51)).add(time.mul(1.87));
      const top=positionGeometry.y.max(0);
      const sway=sin(phase.add(sin(phase.mul(.53)))).mul(top.mul(top)).mul(i===3?.019:.047);
      m.positionNode=positionLocal.add(vec3(sway.mul(.35),0,sway));
    }
    const reach=smoothstep(end,.76*end,length(positionWorld.sub(cameraPosition)));
    m.alphaToCoverage=true;m.opacityNode=reach;m.maskNode=reach.greaterThan(.02);
    const mesh=new T.InstancedMesh(form(i,fine),m,[1200,3100,790,980,1200,780,370,330][index]);
    mesh.count=0;mesh.layers.set(NEAR_CASTER);mesh.frustumCulled=false;
    mesh.castShadow=index<2;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);return mesh;
  });
  const cells=new Map<number,{at:T.Vector3;kind:number;matrix:T.Matrix4}[]>();
  const axis=new T.Matrix4(),scale=new T.Vector3(),ball=new T.Sphere();
  // Cache a site's actual vertical range too. A single sample at
  // the centre can hide a bank beyond a ledge on a steep slope.
  const bounds=new Map<number,T.Sphere>();
  const keep=new Set<number>();
  const address=(s:number,z:number,detail:boolean)=>(s*1024+z)*2+Number(detail);
  function cell(s:number,z:number,detail:boolean){
    const id=address(s,z,detail);
    let group=cells.get(id);
    if(group)return group;
    group=[];cells.set(id,group);
    const r=mulberry(hash(s,z,detail?829:903)),shore=bank(s+4,z+4);
    if(shore>79||shore< -10)return group;
    const count=detail?111:7;
    for(let i=0;i<count;i++){
      const x=s+r()*8,y=z+r()*8,d=bank(x,y);
      if(d< -3||d>71)continue;
      const patch=fbm(x,y,2027,2,4291)+.81*fbm(x,y,519,2,821);
      const reach=ss(7440,7640,x)*ss(8490,8240,x)*ss(71,37,d);
      if(r()>reach)continue;
      const layer=ground(x,y),high=layer-level(x,y);
      if(high<-.44||high>38)continue;
      const wet=ss(1.37,.09,high),band=ss(-.27,.28,patch);
      let kind=3,size=.57+r()*.72,a=r()*6.283;
      if(detail){
        if(high>.26&&i%5<2&&patch>-.33){
          kind=4;size=(.69+r()*.78)*(.63+.64*band);
        }else if(high<-.11||patch<-.13+wet*.18||r()<.18){
          if(r()>.24+.76*ss(19,1,d))continue;
          kind=0;size=(.34+1.05*r())*(.82+.31*wet);a=2.35*(r()-.5);
        }else if(high>1.2&&r()<.16){
          kind=2;size=.5+.89*r();
        }else{
          kind=1;size=(.34+.92*band)*(.43+.86*r())*(1+wet*.32);
        }
      }else if(high<.21||r()>.56*band*ss(.15,1.8,high))continue;
      const tolerance=kind===0?.053:kind===4?.093:.24;
      if(!allow(x,y)||Math.abs(ground(x,y+.32)-layer)>tolerance||
        Math.abs(ground(x+.32,y)-layer)>tolerance)continue;
      const at=new T.Vector3(...stripToWorld(x,layer,y));
      const matrix=new T.Matrix4().makeRotationZ(x/R).multiply(axis.makeRotationY(a));
      matrix.scale(scale.set(size,size*(.75+.53*r()),size)).setPosition(at);
      group.push({at,kind,matrix});
    }
    const sphere=new T.Sphere();
    for(const p of group)sphere.expandByPoint(p.at);
    sphere.radius+=detail?2:4;
    bounds.set(id,sphere);
    return group;
  }
  return function update(s:number,z:number,frustum:T.Frustum,eye:T.Vector3){
    for(const m of batches)m.count=0;
    if(s<7350||s>8580||z< -239||z>400||R-Math.hypot(eye.x,eye.y)>230){cells.clear();bounds.clear();return;}
    keep.clear();
    for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
      const x=8*(Math.floor(s/8)+i),y=8*(Math.floor(z/8)+j);
      const dist=(x+4-s)**2+(y+4-z)**2;
      for(let pass=0;pass<2;pass++){
        const detail=pass===1;
        if(dist>(detail?39:70)**2)continue;
        const id=address(x,y,detail);
        keep.add(id);
        const sites=cell(x,y,detail);
        if(!sites.length||!frustum.intersectsSphere(bounds.get(id)!))continue;
        for(const {at,kind,matrix} of sites){
          const distance2=at.distanceToSquared(eye);
          const m=batches[kind];
          if(m.count>=m.instanceMatrix.count||distance2>(ranges[kind]+3)**2)continue;
          ball.center.copy(at);ball.radius=kind===3?3.6:1.8;
          if(distance2>16&&!frustum.intersectsSphere(ball))continue;
          m.setMatrixAt(m.count++,matrix);
          if(kind>0&&kind<4&&distance2<(ranges[kind+4]+ball.radius)**2){
            const extra=batches[kind+4];
            if(extra.count<extra.instanceMatrix.count)extra.setMatrixAt(extra.count++,matrix);
          }
        }
      }
    }
    for(const key of cells.keys())if(!keep.has(key)){cells.delete(key);bounds.delete(key);}
    for(const m of batches)if(m.count){
      m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);
      m.instanceMatrix.needsUpdate=true;
    }
  };
}
