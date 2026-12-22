// Rigged outdoor cloth. The top edge belongs to the crossbar. On a stall
// both rails are fixed and only the span and the hanging skirt can move.
import * as T from 'three/webgpu';
import {attribute,texture,positionGeometry,vec3,sin,cos,select,int,float,positionWorld,varying} from 'three/tsl';
import {stripToWorld,R} from '../ring/const.ts';
import {regionAt} from '../ring/regions.ts';
import {stripView, WEAVE_LAYER} from './surfaces.ts';
import {blown,heading} from './wind.ts';
import {weaveUV} from './weavings.ts';

export type Sheet={s:number;z:number;y:number;w:number;h:number;dye:number[];side?:number};
export function hangCloth(scene:T.Scene,sheets:Sheet[],C:{stone:T.DataArrayTexture;uTime:any;shadowFn:any;uSun:any;layer:number}){
  const pins=attribute('pins','vec4'),t=C.uTime;
  const air=blown(pins.x,pins.y,t);
  const pulse=sin(t.mul(2.14).add(pins.w)).mul(.21).add(sin(t.mul(3.42).add(pins.w.mul(1.62))).mul(.11));
  const bend=air.add(pulse).mul(pins.z),th=pins.x.div(R);
  const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.95,flatShading:true});
  m.setupPositionView=stripView;
  const lift=bend.mul(air).mul(.18);
  m.positionNode=positionGeometry.add(vec3(cos(th).mul(bend).sub(sin(th).mul(lift)),
    sin(th).mul(bend).add(cos(th).mul(lift)),bend.mul(heading(pins.x,pins.y,t).y).add(pins.z.mul(pulse))));
  const uv=attribute('loom','vec3'),dye=attribute('dye','vec3');
  const p=texture(C.stone,uv.xy).depth(int(WEAVE_LAYER));
  const pattern=p.r.mul(vec3(.82,.67,.42)).add(p.g.mul(vec3(.62,.295,.061))).add(p.b.mul(dye).mul(1.35));
  const base=select(uv.z.greaterThan(.5),pattern,dye.mul(p.b.mul(.29).add(.81)));
  const day:any=varying(C.shadowFn({P:positionWorld,L:C.uSun}),'vCanvasDay');
  m.colorNode=base;
  m.emissiveNode=base.mul(day.mul(.194).add(float(.085)));
  const stripe=[.716,.596,.4],stitch=[.544,.304,.086];
  // Use the same eight motifs on the public standard and the weaver's wall.
  for(let area=0;area<8;area++){
    const pos:number[]=[],dyes:number[]=[],pin:number[]=[],loom:number[]=[],idx:number[]=[];
    let originS=0,originZ=0,originY=0;
    function point(s:number,z:number,y:number,free:number,phase:number,dye:number[],uv?:number[]){
      pos.push(...stripToWorld(s,y,z));dyes.push(...dye);
      pin.push(s,z,free,phase+s*.16+.07*z);
      if(uv)loom.push(uv[0],uv[1],1);
      else {
        // Use a shared local repeat for the whole sheet. Kilometre
        // coordinates lost the width of a thread on close approaches.
        loom.push((s-originS)*1.32+(z-originZ)*.13,y-originY+z-originZ,0);
      }
    }
    function patch(u:number,v:number,make:(i:number,j:number)=>void){
      for(let j=0;j<=v;j++)for(let i=0;i<=u;i++){
        const a=pos.length/3;make(i/u,j/v);
        if(j<v&&i<u)idx.push(a,a+u+1,a+1,a+1,a+u+1,a+u+2);
      }
    }
    for(const {s,z,y,w,h,dye,side} of sheets){
      if(regionAt(s).index!==area)continue;
      originS=s;originZ=z;originY=y;
      if(side===undefined){
        patch(10,8,(u,v)=>{
          const d=w*(u-.5),fold=Math.sin(u*15+.78*v);
          point(s+d,z+fold*w*(.018+.021*v),y-v*h-.031*Math.sin(u*Math.PI),
            h*.157*v**1.43,3.29*u-4.06*v,dye,weaveUV(area,u,v));
        });
      }else for(let j=0;j<9;j++){
        const ink=j%2?dye:stripe;
        const edge=(u:number)=>z+w*((j+u)/9-.5);
        patch(2,5,(u,v)=>{
          const slack=Math.sin(Math.PI*v);
          point(s+side*v*2.25,edge(u),y-v*.81-.099*slack,
            slack*.064,u*.28+j*.28-2*v,ink);
        });
        // Double hem and loose triangular tails. Shared corners on the seam.
        for(const [i,a,b,c] of [[0,0,.133,ink],[1,.133,.157,stitch],[2,.157,.208,ink]] as const){
          patch(2,1,(u,v)=>{
            const drop=a+(b-a)*v+(i===2?v*.129*Math.sin(Math.PI*u):0);
            point(s+side*2.25,edge(u),y-.81-drop,drop*.42,(j+u)*.44-4*drop,c);
          });
        }
      }
    }
    if(!pos.length)continue;
    const g=new T.BufferGeometry();
    for(const [name,data,size] of [['position',pos,3],['dye',dyes,3],['pins',pin,4],['loom',loom,3]] as const){
      g.setAttribute(name,new T.Float32BufferAttribute(data,size));
    }
    g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();g.boundingSphere!.radius+=3;
    const mesh=new T.Mesh(g,m);mesh.name='Loom · '+area;
    mesh.layers.set(C.layer);mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh);
  }
}
