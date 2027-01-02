import {CIRC,HW} from '../ring/const.ts';
// The last cut of a tree keeps its crown and trunk, on the actual root.
// Project the upright profile into its plan view as the eye rises. The
// eye sees the convex shoulder; parallel shadow rays only need the outline.
import { leafCoverage, stripView } from './surfaces.ts';
import * as T from 'three/webgpu';
import {Fn,attribute,instancedArray,cameraPosition,cameraProjectionMatrix,select,cross,dot,float,mix,normalize,positionGeometry as p,
  length,max,smoothstep,texture,transformNormalToView,varying,vec2,vec3,vec4} from 'three/tsl';
import {treeSpecimen} from './herbarium.ts';
import {sidebearing,plateSpan} from './branching.ts';
import { ringNoise } from './land-grain.ts';
import { SUN_MID } from './shadows.ts';
import {ambient,leafLight} from './light.ts';
import {STRIDE, crownCount, PLANTED, type surveyStands} from '../ring/stands.ts';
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

type Survey=ReturnType<typeof surveyStands>;
// One small overlap, entirely inside the old detailed-tree budget.
// Both lists are prepared on a metre grid, but coverage follows the
// continuous eye. A full batch must still give a complete distant tree.
const margin=1.25, overlap=18;
export function treeReach(height:number,tint:number,form:number,lens:number){
  const reach=treeSpecimen(form)?62+height*1.66+tint*18:110+height*3.32+tint*38;
  return Math.min(462,(reach+(form>=PLANTED?44:0))*lens);
}
export function treeCut(d2:number,end:number){
  return d2>end*end?'far':d2<(end-overlap)**2?'near':'overlap';
}
export function crownBlend(C:TreeCtx,root:any,form:any,kind:any,zoom:any,far:boolean){
  const centre=C.bend(root.x,root.z.add(root.w.mul(.48)),root.y);
  const range=length(centre.sub(cameraPosition));
  const id=kind.mod(PLANTED).round();
  const authored=id.lessThan(7).and(id.mod(2).equal(0)).or(id.equal(7));
  const reach:any=select(authored,root.w.mul(1.66).add(form.z.mul(18)).add(62),
    root.w.mul(3.32).add(form.z.mul(38)).add(110));
  const end=reach.add(select(kind.greaterThanEqual(PLANTED),44,0)).mul(zoom).min(462);
  const start=end.sub(overlap-margin),finish=end.sub(margin),mid=end.sub(overlap*.5);
  // Fill the common silhouette before retiring the old one. Two
  // half-covered shapes can otherwise expose the sky between leaves.
  return far?smoothstep(start,mid,range):smoothstep(finish,mid,range);
}

export function distantCrowns(scene:T.Scene,fol:T.DataArrayTexture,C:TreeCtx,survey:Survey,shape:any,paint:any,zoom:any){
  const grid=new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3);
  const crown=new T.Float32BufferAttribute([...grid.array,0,.24,1],3);
  // The overhead print contains the top of a tree, never the length
  // of wood between root and crown. Project that span independently.
  const solar=new T.Float32BufferAttribute([...grid.array,-1,0,-1, 1,0,-1, 1,1,-1, -1,1,-1],3);
  // Upload the two vec4s of each surveyed tree once. A newly visible
  // stand shifts every later row, but only the address stream moves.
  const rows=new Float32Array(survey.total*STRIDE);
  let cursor=0;
  const groups=survey.stands.map(({centre,radius,trees,scores})=>{
    rows.set(trees,cursor*STRIDE);
    // One-based signed addresses: even the first tree can overlap.
    const ids=Float32Array.from(scores,(_,i)=>cursor+i+1);
    cursor+=ids.length;
    return {sphere:new T.Sphere(new T.Vector3(...centre),radius),trees,scores,ids,
      mixed:null as typeof ids|null,cut:ids,at:-1,length:0,light:-1};
  });
  if(cursor!==survey.total||cursor>2**24)throw Error('Invalid stand address range');
  const surveyRows=instancedArray(rows,'vec4').toReadOnly();
  const geometry=(sun=false)=>{
    const geo=new T.InstancedBufferGeometry();
    geo.setIndex(sun?[0,1,2,0,2,3,4,5,6,4,6,7]:[0,1,4,1,2,4,2,3,4,3,0,4]);geo.setAttribute('position',sun?solar:crown);
    const data=new T.InstancedBufferAttribute(new Float32Array(survey.total),1);
    geo.setAttribute('crownAddress',data);
    geo.instanceCount=0;
    return {geo,data};
  };
  const address=attribute('crownAddress','float');
  const index=address.abs().sub(1).mul(2).toInt();
  const root=surveyRows.element(index),form=surveyRows.element(index.add(1));
  const mixed=address.lessThan(0),kind=form.w;
  const id=kind.mod(PLANTED).round(),broad=smoothstep(3,4,id);
  const habit=shape.element(id.toInt());
  const {t,up}=C.frame(root.x),base=C.bend(root.x,root.z,root.y);
  // Each ray in the sunlight pass is parallel. A perspective-facing
  // card there made the shade lean as the light's box followed the eye.
  const ray=select(cameraProjectionMatrix.mul(vec4(0,0,0,1)).w.equal(1),C.uSun,normalize(cameraPosition.sub(base)));
  const right=cross(up,ray);
  const side=normalize(select(dot(right,right).lessThan(.00001),cross(vec3(0,0,1),ray),right));
  const rise=cross(ray,side);
  const steep=dot(ray,up).abs(),elevated=smoothstep(.36,.947,steep);
  const w=form.y.mul(habit.w);
  const cap=mix(.52,.68,broad).add(habit.x.mul(.36));
  const axis=mix(.5,cap,elevated);
  const projected=steep.mul(steep).oneMinus().max(.29).sqrt().mul(plateSpan*.5);
  const horizontal=side.mul(p.x.mul(w)),vertical=rise.mul(p.y.mul(mix(projected,w,elevated)));
  const dx=form.x.cos(),dz=form.x.sin();
  const along=t.mul(dx).add(vec3(0,0,dz)),across=t.mul(dz.negate()).add(vec3(0,0,dx));
  const tilt=habit.z.mul(form.z.mul(.46).add(.77));
  const center=base.add(up.add(along.mul(tilt)).mul(root.w).mul(axis));
  const sweep=along.mul(p.y.mul(plateSpan*.5).mul(tilt).mul(elevated.oneMinus()));
  const depth=ray.mul(w.mul(p.z).mul(.43));
  const pos=center.add(horizontal.add(vertical).add(sweep).add(depth).mul(root.w));
  const flat=cross(up,side).mul(select(dot(up,ray).lessThan(0),-1,1));
  const lateral=side.mul(p.x).add(flat.mul(p.y));
  const material=new T.MeshLambertNodeMaterial({side:T.DoubleSide});
  material.setupPositionView=stripView;
  material.positionNode=pos;
  // A view-facing sheet can intersect its own sun-facing sheet. Receive
  // light at the sunward surface of the same crown, never behind the
  // tree's own casting plane. Neighbours and nearby walls can still shade it.
  const sunPitch=smoothstep(.36,.947,dot(C.uSun,up).abs());
  const shift=up.add(along.mul(tilt)).mul(root.w).mul(mix(.5,cap,sunPitch));
  const occluder=base.add(shift);
  const inset=dot(occluder.sub(pos),C.uSun).add(tilt.abs().mul(root.w).mul(.49)).max(0);
  (material as any).receivedShadowPositionNode=varying(pos.add(C.uSun.mul(inset)),'crownWorld');
  // Project both upright prints about the planted axis. Any reversal
  // happens while that profile has zero weight, not halfway through a
  // turn. A plan under the eye keeps the bearing of the actual limbs.
  const angle=id.mul(sidebearing(1)-sidebearing(0)).add(sidebearing(0));
  const u=along.mul(angle.cos()).sub(across.mul(angle.sin()));
  const v=along.mul(angle.sin()).add(across.mul(angle.cos()));
  const face=varying(side,'boughSide'),sky=varying(vec3(up),'boughUp');
  const arc=vec2(dot(side,u),dot(side,v).negate());
  const signs=varying(arc.sign(),'boughSigns');
  const turn=varying(smoothstep(-.55,.55,arc.y.abs().sub(arc.x.abs())),'boughTurn');
  const view=varying(vec2(elevated,select(mixed,crownBlend(C,root,form,kind,zoom,true),1)),'crownView');
  const pitch=view.x;
  const uv=(sign:typeof signs.x)=>vec2(p.x.mul(sign),p.y).mul(.5).add(.5);
  // Storage reads are vertex-only. Interpolate the constant layer
  // instead of looking up the tree again for every covered pixel.
  const layer=varying(id,'crownLayer').round();
  const front=texture(fol,uv(signs.x)).depth(layer.toInt());
  const flank=texture(fol,uv(signs.y)).depth(layer.add(PLANTED).toInt());
  const sideInk=mix(front,flank,turn);
  const plan=varying(vec2(dot(lateral,u),dot(lateral,v)).mul(.5).add(.5),'crownPlan');
  const topInk=texture(fol,plan).depth(layer.add(2*PLANTED).toInt());
  const ink=mix(sideInk,topInk,pitch);
  const weight=view.y;
  leafCoverage(material,ink.a,float(.322),weight);
  // Evaluate coverage before the shadow tent. An eye mip averages
  // gaps between sprays to opaque discs when reused for the coarser
  // sun camera. Resolve a half-texel footprint for each comparison.
  const lightInk=(coord:any,offset:number)=>texture(fol,coord)
    .depth(layer.add(offset*PLANTED).toInt()).bias(float(-1)).a;
  const sideShade=mix(lightInk(uv(signs.x),0),lightInk(uv(signs.y),1),smoothstep(.24,.76,turn));
  const bole=p.z.lessThan(0);
  const width=mix(.017,.034,broad).mul(form.y).mul(p.y.mul(-.52).add(1));
  const stem=base.add(up.add(along.mul(tilt)).mul(root.w).mul(cap).mul(p.y))
    .add(side.mul(p.x.mul(width).mul(root.w)));
  const shadowMaterial=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
  shadowMaterial.setupPositionView=stripView;
  shadowMaterial.positionNode=select(bole,stem,pos);
  shadowMaterial.maskShadowNode=varying(p.z,'stemCut').lessThan(0)
    .or(mix(sideShade,lightInk(plan,2),pitch).greaterThan(.62));
  // Both pigment and normals are premultiplied by coverage. A filtered
  // tip should not go black when half a pixel sees the sky.
  const mean=ink.rgb.div(ink.a.max(.31));
  const bark=float(1).sub(smoothstep(.09,.28,mean.b));
  const read=(v:typeof front)=>v.gb.sub(vec2(.5,.56).mul(v.a));
  const a=mix(read(front).mul(vec2(signs.x,1)),read(flank).mul(vec2(signs.y,1)),turn);
  const b=read(topInk);
  const look=varying(ray,'boughEye');
  const sideN=face.mul(a.x.mul(1.94)).add(sky.mul(a.y.mul(2.13).add(sideInk.a.mul(.34))))
    .add(look.mul(sideInk.a.mul(.63)));
  const aboveN=varying(vec3(u),'boughAlong').mul(b.x.mul(2.06))
    .add(varying(vec3(v),'boughAcross').mul(b.y.mul(2.06))).add(sky.mul(topInk.a.mul(.72)));
  const tip=mix(sideN,aboveN,pitch).add(sky.mul(.008));
  const normal=normalize(mix(tip,face.mul(a.x.mul(1.54)).add(look.mul(.54)).add(sky.mul(.092)),bark));
  material.normalNode=transformNormalToView(normal);
  const hue=mix(vec3(.84,.94,.85),vec3(1.18,1.08,.96),form.z);
  const dye=standTint(root.x,root.y,mix(.4,1,broad));
  const leaf=mix(vec3(.054,.073,.026),vec3(.072,.100,.031),broad);
  const tint=leaf.mul(hue).mul(dye).mul(paint.element(id.toInt())).mul(p.y.mul(.19).mul(elevated.oneMinus()).add(1));
  // The base of the distant crown sees the same neighbouring wood as
  // the walkable trunk. Retain the sky-facing cap on an overhead view.
  const cover=texture(C.cover,vec2(root.x.div(CIRC),root.y.add(HW).div(HW*2))).level(float(1.85)).g;
  const above=max(smoothstep(-.32,.39,p.y),elevated);
  const shadeAmount=cover.mul(above.oneMinus()).mul(.68).oneMinus();
  const dyeAndShade=varying(vec4(tint,shadeAmount),'crownColour');
  const leafCol=dyeAndShade.rgb.mul(mean.r.mul(1.26).max(.285));
  const colour=mix(leafCol,vec3(.107,.072,.042).mul(mean.r.mul(1.45).max(.2)),bark).mul(dyeAndShade.a);
  const day=varying(float(C.shadowFn({P:center,L:C.uSun})),'crownDay');
  const light=dot(normal,sky).mul(.37).add(.63);
  material.colorNode=Fn((builder:any)=>builder.material?.isShadowPassMaterial?vec3(1):colour)();
  const elevation=dot(C.uSun,up);
  const glow=varying(leafLight(C.uSun,ray,elevation),'leafLight').mul(bark.oneMinus());
  material.emissiveNode=colour.mul(ambient(day,light,C.uSunE,varying(elevation),dot(normal,C.uSun))
    .add(glow.mul(light).mul(day)));
  const {geo,data:buffer}=geometry();buffer.setUsage(T.DynamicDrawUsage);
  const mesh=new T.Mesh(geo,material);
  mesh.name='Distant crowns';mesh.frustumCulled=false;mesh.receiveShadow=true;
  scene.add(mesh);

  // Sunward silhouettes cast even when the eye is facing away. Do not
  // submit this cut to the close map: the real branches already cast there.
  const sun=geometry(true);
  const shade=new T.Mesh(sun.geo,shadowMaterial);
  shade.name='Woodland shade';shade.frustumCulled=false;shade.castShadow=true;
  shade.layers.set(SUN_MID);scene.add(shade);
  sun.data.setUsage(T.DynamicDrawUsage);
  // Each buffer is a concatenation of visible runs. Reuse intact runs
  // when the eye turns within a block, or the light has hardly changed.
  function submit(frustum:T.Frustum,eye:T.Vector3,fov:number,light:boolean){
    const dest=light?sun.data:buffer;
    let n=0,first=Infinity,end=0;
    for(const g of groups){
      const where=light?'light':'at';
      if(!frustum.intersectsSphere(g.sphere)){g[where]=-1;continue;}
      const row=light?g.ids:g.cut;
      const size=light||row!==g.ids?row.length:
        crownCount(g.scores,eye.distanceTo(g.sphere.center)-g.sphere.radius,fov);
      if(g[where]!==n||!light&&size!==g.length){
        dest.array.set(size===row.length?row:row.subarray(0,size),n);
        first=Math.min(first,n);end=n+size;g[where]=n;
        if(!light)g.length=size;
      }
      n+=size;
    }
    if(end>first){
      // A hidden shadow batch can still have an unconsumed range.
      const pending=dest.updateRanges[0];
      if(pending){
        end=Math.max(end,pending.start+pending.count);
        first=Math.min(first,pending.start);
      }
      dest.clearUpdateRanges();dest.addUpdateRange(first,end-first);dest.needsUpdate=true;
    }
    const batch=light?shade:mesh;
    batch.geometry.instanceCount=n;batch.visible=n>0;
  }

  return {
    split(eye:T.Vector3,reach:number,near:(a:Float32Array,i:number)=>ReturnType<typeof treeCut>){
      for(const g of groups){
        if(g.sphere.center.distanceToSquared(eye)>(reach+g.sphere.radius)**2){
          if(g.cut!==g.ids){g.at=-1;g.cut=g.ids;}
          continue;
        }
        const a=g.trees;
        let n=0,paired=false;
        const far=g.mixed??=new Float32Array(g.ids.length);
        for(let i=0;i<a.length;i+=STRIDE){
          const cut=near(a,i);
          if(cut==='near')continue;
          const address=g.ids[i/STRIDE];
          far[n++]=cut==='overlap'?-address:address;
          if(cut==='overlap')paired=true;
        }
        if(!paired&&n===g.ids.length){
          if(g.cut!==g.ids){g.cut=g.ids;g.at=-1;}
        }else{
          g.cut=far.subarray(0,n);g.at=-1;
        }
      }
    },
    trim(view:T.Frustum|null,mid:T.Frustum|null,eye:T.Vector3,fov:number){
      if(view)submit(view,eye,fov,false);
      if(mid)submit(mid,eye,fov,true);
    }
  };
}
