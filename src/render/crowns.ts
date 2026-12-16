// The last cut of a tree keeps its crown and trunk, on the actual root.
// Project the upright profile into its plan view as the eye rises. The
// opposite bank and the overhead forest both take two triangles a tree.
import * as T from 'three/webgpu';
import {attribute,cameraPosition,cameraProjectionMatrix,select,cross,dot,float,mix,normalize,positionGeometry as p,
  smoothstep,texture,transformNormalToView,varying,vec2,vec3,vec4} from 'three/tsl';
import { ringNoise } from './land-grain.ts';
import { SUN_MID } from './shadows.ts';
import {ambient} from './light.ts';
import {STRIDE, FIR, forms, crownCount, PLANTED, type surveyStands} from '../ring/stands.ts';
import type {TreeCtx} from './trees.ts';

/** Colour of a stand of trees at strip (s, z): k how strongly it shows (conifers less) */
export function standTint(s: any, z: any, k: any) {
  const q = vec2(s, z);
  const a = ringNoise(q,1/170).mul(0.5).add(0.5), b = ringNoise(q,1/260,vec2(41,17)).mul(0.5).add(0.5);
  const fresh = smoothstep(0.62, 0.78, a), dark = smoothstep(0.38, 0.22, a), copper = smoothstep(0.72, 0.84, b).mul(float(1).sub(fresh));
  let t: any = mix(vec3(1), vec3(1.3, 1.22, 0.62), fresh.mul(0.8));
  t = mix(t, vec3(0.72, 0.82, 0.92), dark.mul(0.7));
  t = mix(t, vec3(2.0, 0.95, 0.5), copper.mul(0.75));
  return mix(vec3(1), t, k);
}

// All layers are in stem coordinates (y=0 at the root, y=1 at the tip).
export function crownProfile(cx:OffscreenCanvasRenderingContext2D, id:number, r:()=>number){
  const form=forms[id],fir=form.kind===FIR;
  const twig=(x:number,y:number,u:number,v:number,w:number,l:number)=>{
    const t=Math.round(255*Math.min(1,l));
    cx.lineWidth=w;cx.strokeStyle='rgb('+t+',0,0)';
    cx.beginPath();cx.moveTo(x,y);cx.lineTo(u,v);cx.stroke();
  };
  cx.lineCap='round';
  const at=(height:number)=>height+(255-height)*form.y;
  twig(128,-2,128,fir?239:at(146),fir?8:11,.41);
  if(fir)for(let j=0;j<15;j++){
    const tip=at(249-j*13.3);
    if(id===2&&(j===9||j===11||j===14))continue;
    for(const k of [-1,1]){
      const breadth=(10+7.3*j)*(.69+.33*r())*(id===3?(k>0?1.13:.68):1);
      if((id===2||id===3)&&j>3&&r()<.21)continue;
      for(let b=0;b<3;b++){
        const n=breadth*(.67+.33*r()),sag=n*(.21+.27*r())*(1-form.y)+3,base=tip-10*r();
        twig(128,base,128+k*n,base-sag,4,.34);
        for(let i=0;i<23;i++){
          const f=i/23,y=base-sag*f,x=128+k*n*f;
          twig(x,y,x+k*(4+10*r()),y-1-15*r(),2.8+r()*4,.42+.39*r()+.18*f-.009*j);
        }
      }
    }
  }else{
    for(let j=0;j<31;j++){
      const a=2.4*j,d=Math.sqrt(j/31),x=128+Math.cos(a)*d*(81+16*r()),y=at(168+Math.sin(a)*d*(51+13*r()));
      twig(128,at(85),x,y,5-2*d,.32);
      for(let i=0;i<90;i++){
        const angle=6.283*r(),reach=28*Math.sqrt(r()),u=x+Math.cos(angle)*reach,v=y+Math.sin(angle)*reach*.81*(1-form.y);
        twig(u,v,u+7*r(),v+(id===9?-(14+23*r()):8*r()),3+r()*9,.41+.3*r()+(v-92)/590);
      }
    }
  }
}

type Survey=ReturnType<typeof surveyStands>;
export function distantCrowns(scene:T.Scene,fol:T.DataArrayTexture,C:TreeCtx,survey:Survey,shape:any,paint:any){
  const grid=new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3);
  const geometry=()=>{
    const geo=new T.InstancedBufferGeometry();
    geo.setIndex([0,1,2,0,2,3]);geo.setAttribute('position',grid);
    const data=new T.InstancedInterleavedBuffer(new Float32Array(STRIDE*survey.total),STRIDE);
    geo.setAttribute('root',new T.InterleavedBufferAttribute(data,4,0));
    geo.setAttribute('form',new T.InterleavedBufferAttribute(data,4,4));
    geo.instanceCount=0;
    return {geo,data};
  };
  const root=attribute('root','vec4'),form=attribute('form','vec4');
  const id=form.w.mod(PLANTED).round(),broad=smoothstep(3,4,id);
  const habit=shape.element(id.toInt());
  const {t,up}=C.frame(root.x),base=C.bend(root.x,root.z,root.y);
  // Each ray in the sunlight pass is parallel. A perspective-facing
  // card there made the shade lean as the light's box followed the eye.
  const ray=select(cameraProjectionMatrix.mul(vec4(0,0,0,1)).w.equal(1),C.uSun,normalize(cameraPosition.sub(base)));
  const right=cross(up,ray);
  const side=normalize(select(dot(right,right).lessThan(.00001),cross(vec3(0,0,1),ray),right));
  const rise=cross(ray,side);
  const steep=dot(ray,up).abs(),elevated=smoothstep(.36,.947,steep);
  const w=form.y.mul(mix(.354,.477,broad)).mul(habit.y.mul(.49).add(1));
  const cap=mix(.451,.66,broad).add(habit.x.mul(.49));
  const axis=mix(.506,cap,elevated);
  const horizontal=side.mul(p.x.mul(w)),vertical=rise.mul(p.y.mul(mix(.531,w,elevated)));
  const dx=form.x.cos(),dz=form.x.sin();
  const along=t.mul(dx).add(vec3(0,0,dz)),across=t.mul(dz.negate()).add(vec3(0,0,dx));
  const tilt=habit.z.mul(form.z.mul(.46).add(.77));
  const center=base.add(up.add(along.mul(tilt)).mul(root.w).mul(axis));
  const sweep=along.mul(p.y.mul(.5).mul(tilt).mul(elevated.oneMinus()));
  const pos=center.add(horizontal.add(vertical).add(sweep).mul(root.w));
  const lateral=side.mul(p.x).add(rise.mul(p.y));
  const normal=normalize(lateral.add(up.mul(.68)).add(ray.mul(.5)));
  const material=new T.MeshLambertNodeMaterial({side:T.DoubleSide});
  material.positionNode=pos;
  (material as any).receivedShadowPositionNode=varying(pos,'crownWorld');
  material.normalNode=transformNormalToView(varying(normal,'crownNormal'));
  const uv=p.xy.mul(.5).add(.5);
  const sideInk=texture(fol,uv).depth(id.add(4).toInt());
  // At the zenith the stem no longer defines screen up. Turn the sample
  // back into the tree's own bearing so it does not spin under a flyer.
  const plan=varying(vec2(dot(lateral,along),dot(lateral,across)).mul(.5).add(.5),'crownPlan');
  const topInk=texture(fol,plan).depth(float(3).sub(broad).round().toInt());
  const ink=mix(sideInk,topInk,varying(elevated,'crownPitch'));
  // Recover the mean leaf colour from premultiplied texels as they
  // become smaller than the eye can resolve.
  (material as any).maskNode=ink.a.greaterThan(.28);
  const hue=mix(vec3(.85,1,.8),vec3(1.2,1.1,.85),form.z);
  const dye=standTint(root.x,root.y,mix(.4,1,broad));
  const leaf=mix(vec3(.041,.073,.031),vec3(.056,.092,.034),broad);
  const tint=leaf.mul(hue).mul(dye).mul(paint.element(id.toInt())).mul(p.y.mul(.29).mul(elevated.oneMinus()).add(.94));
  const colour=varying(tint,'crownColour').mul(ink.r.div(ink.a.max(.31)).mul(1.38));
  const day=C.shadowFn({P:center,L:C.uSun});
  material.colorNode=colour;
  material.emissiveNode=colour.mul(varying(ambient(day,dot(normal,up).mul(.4).add(.6),C.uSunE),'crownSky'));
  const {geo,data:buffer}=geometry();buffer.setUsage(T.DynamicDrawUsage);
  const mesh=new T.Mesh(geo,material);
  mesh.name='Distant crowns';mesh.frustumCulled=false;mesh.receiveShadow=true;
  scene.add(mesh);

  // Sunward silhouettes cast even when the eye is facing away. Do not
  // submit this cut to the close map: the real branches already cast there.
  const sun=geometry();
  const shade=new T.Mesh(sun.geo,material);
  shade.name='Woodland shade';shade.frustumCulled=false;shade.castShadow=true;
  shade.layers.set(SUN_MID);scene.add(shade);
  sun.data.setUsage(T.DynamicDrawUsage);
  const groups=survey.stands.map(({centre,radius,trees,scores})=>({
    sphere:new T.Sphere(new T.Vector3(...centre),radius),trees,scores,
    mixed:null as typeof trees|null,cut:trees,
    at:-1,length:0,light:-1,
  }));

  // Each buffer is a concatenation of visible runs. Reuse intact runs
  // when the eye turns within a block, or the light has hardly changed.
  function submit(frustum:T.Frustum,eye:T.Vector3,fov:number,light:boolean){
    const dest=light?sun.data:buffer;
    let n=0,first=Infinity,end=0;
    for(const g of groups){
      const where=light?'light':'at';
      if(!frustum.intersectsSphere(g.sphere)){g[where]=-1;continue;}
      const row=light?g.trees:g.cut;
      const size=light||row!==g.trees?row.length:
        crownCount(g.scores,eye.distanceTo(g.sphere.center)-g.sphere.radius,fov)*STRIDE;
      if(g[where]!==n||!light&&size!==g.length){
        dest.array.set(size===row.length?row:row.subarray(0,size),n);
        first=Math.min(first,n);end=n+size;g[where]=n;
        if(!light)g.length=size;
      }
      n+=size;
    }
    if(end>first){
      dest.clearUpdateRanges();dest.addUpdateRange(first,end-first);dest.needsUpdate=true;
    }
    const batch=light?shade:mesh;
    batch.geometry.instanceCount=n/STRIDE;batch.visible=n>0;
  }

  return {
    split(eye:T.Vector3,reach:number,near:(a:Float32Array,i:number)=>boolean){
      for(const g of groups){
        if(g.sphere.center.distanceToSquared(eye)>(reach+g.sphere.radius)**2){
          if(g.cut!==g.trees){g.at=-1;g.cut=g.trees;}
          continue;
        }
        const a=g.trees;
        let n=0;
        const far=g.mixed??=new Float32Array(a.length);
        for(let i=0;i<a.length;i+=STRIDE){
          if(near(a,i))continue;
          for(let j=0;j<STRIDE;j++)far[n++]=a[i+j];
        }
        g.cut=n===a.length?a:far.subarray(0,n);g.at=-1;
      }
    },
    trim(view:T.Frustum,mid:T.Frustum,eye:T.Vector3,fov:number){
      submit(view,eye,fov,false);
      submit(mid,eye,fov,true);
    }
  };
}
