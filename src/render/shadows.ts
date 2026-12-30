// Sun shadows in three layers, combined in one custom shadow node:
//  - far: the whole ring. It carries the shadows that
//    only a ring has: the far side, mountains a kilometre away. The cap is analytic.
//  - mid: distant silhouettes in the neighbourhood.
//  - near: moving silhouettes. At all ranges interpolate visibility, not depths,
//    so an arch crossing a texel boundary moves without a one-frame step.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, uniformArray, vec2, vec3, mix, normalize, texture, float, dot, shadow, uniform, vec4, min, max, exp, length, smoothstep, shadowPositionWorld, cameraPosition } from 'three/tsl';
import { R,HW,WALL_H,WALL_T,stripToWorld } from '../ring/const.ts';

// Soft loss of skylight immediately under feet and hanging bellies,
// independent of the direct sun. Test only close receivers against a
// bounded list of contacts. Using the world point (including height)
// keeps the shade on the correct side of a deck, without floating cards.
// Keep one spare distance so a contact can shrink before eviction.
// No spare GPU slot or per-fragment sorting. Camera coordinates and
// contact centres live in the same bent frame, including on upper floors.
export function contactSet(limit=12){
  const data=Array.from({length:limit},()=>new THREE.Vector4());
  const ranges=new Float64Array(limit+1);
  const eye=new THREE.Vector3();
  let count=0;
  function clear(camera:THREE.Vector3){
    eye.copy(camera);count=0;ranges.fill(Infinity);
  }
  function add(s:number,z:number,h:number,r:number){
    if(!(r>.001))return;
    const [x,y,w]=stripToWorld(s,h+.05,z);
    const reach=Math.sqrt((eye.x-x)**2+(eye.y-y)**2+(eye.z-w)**2)-r;
    if(reach>=15||reach>=ranges[limit])return;
    let i=count;
    while(i&&ranges[i-1]>reach){
      ranges[i]=ranges[i-1];
      if(i<limit)data[i].copy(data[i-1]);
      i--;
    }
    ranges[i]=reach;
    if(i<limit)data[i].set(x,y,w,1/(r*r));
    count=Math.min(limit,count+1);
  }
  function finish(){
    const bound=Math.min(15,ranges[limit]);
    for(let i=0;i<count;i++){
      const weight=THREE.MathUtils.smoothstep(bound-ranges[i],0,.84);
      data[i].w/=Math.max(.0001,weight);
    }
    return count;
  }
  return {data,clear,add,finish};
}

export function softContacts(){
  const {data,clear,add,finish}=contactSet();
  const patch=uniformArray(data,'vec4'),count=uniform(0,'int');
  function factor(P:any,dist:any){
    return Fn(()=>{
      const occ=float(0).toVar();
      If(dist.lessThan(15).and(count.greaterThan(0)),()=>{
        Loop(count,({i})=>{
          const q=(patch as any).element(i),d=P.sub(q.xyz);
          occ.assign(max(occ,float(1).sub(dot(d,d).mul(q.w))));
        });
      });
      return float(1).sub(occ.mul(occ).mul(.43).mul(smoothstep(15,10,dist)));
    })();
  }
  return {add,factor,clear,finish(){count.value=finish();}};
}

export const CAP_DEPTH=40;
// The sun always enters through +z. Intersect the ray at both faces of
// the transparent wall and test the radial interval against the solid
// cap. Its penumbra should widen on the ground as the receiver recedes.
// A sampled map made the kilometre-long band jump in rigid blocks.
function trussLight(L:any,P:any=shadowPositionWorld){
  const t=L.z.reciprocal().mul(P.z.negate().add(HW)).max(0);
  const a=P.xy.add(L.xy.mul(t)),b=a.add(L.xy.mul(L.z.reciprocal().mul(WALL_T)));
  const inner=R-WALL_H,r1=length(a),r2=length(b);
  // The upper frame throws a sharp shadow on the glass next to it,
  // but not across a kilometre of air. Diffuse transmission through
  // the glazing broadens the footprint, reducing its peak contrast.
  const scatter=smoothstep(60,880,t);
  const width=t.mul(scatter.mul(.046).add(.012)).add(.6);
  const dusk=smoothstep(width.negate(),width,max(r1,r2).sub(inner));
  const dawn=smoothstep(width.negate(),width,min(r1,r2).sub(inner+CAP_DEPTH));
  return dusk.sub(dawn).mul(scatter.mul(-.49).add(1)).oneMinus();
}

const DEPTH = 4 * R + 2000;            // every caster along a ray through the ring
/** Layers for objects kept out of some maps: detailed casters (near map only) and cheap distant
 *  ones (near and mid maps). Everything on layer 0 casts into all three. */
export const NEAR_CASTER = 1, MID_CASTER = 3;
// Full populations, reserved for light cameras, not the eye.
export const SUN_LAND=2, SUN_NEAR=4, SUN_MID=5;
const EYE_SHELL=6;

// Only rigid world-space batches. A sphere around a long arcade can
// straddle the eye beyond both ends of its actual wall. Keep the box
// for all levels and test the two light endpoints independently of the
// eye. Continue to let the renderer reject its own spheres per view.
export function shellLayers(box:THREE.Box3,eye:THREE.Frustum,
    near:THREE.Frustum,partner:THREE.Frustum,mid:THREE.Frustum,midPartner:THREE.Frustum){
  let mask=eye.intersectsBox(box)?1<<EYE_SHELL:0;
  if(near.intersectsBox(box)||partner.intersectsBox(box))mask|=1<<SUN_NEAR;
  if(mid.intersectsBox(box)||midPartner.intersectsBox(box))mask|=1<<SUN_MID;
  return mask;
}

// A fixed tent in light space keeps the shadow still under a moving
// eye. Pair adjacent taps using the hardware's linear depth comparison.
// Near and middle use smooth cubic weights. A ring texel can cover a whole
// pillar. Integrate a wider 5x5 tent there, not a binary shadow from
// a sliver of the roof. Adjacent depth comparisons share a tap.
function tent(size:number,wide:boolean,local:boolean) {
  return ({depthTexture,shadowCoord:p}:any)=>{
    const f=p.xy.mul(size).sub(.5).fract();
    if(wide){
      const w=[f.mul(-2).add(3),vec2(5),f.mul(2).add(1)];
      const centres=[f.oneMinus().add(1).div(w[0]).sub(2),f.add(2).div(5),f.div(w[2]).add(2)];
      const uv=centres.map(q=>p.xy.add(q.sub(f).div(size)));
      let sum:any=float(0);
      for(let j=0;j<3;j++)for(let i=0;i<3;i++){
        const hit=texture(depthTexture,vec2(uv[i].x,uv[j].y)).compare(p.z);
        sum=sum.add(hit.mul(w[i].x).mul(w[j].y));
      }
      return sum.mul(1/81);
    }
    // Four continuous cubic weights at offsets -1,0,1,2. Match
    // the slope at either side of a texel boundary, with unit mass
    // and first moment f. A linear tent had a kink at every crossing.
    // Fold adjacent pairs into four hardware comparisons, as before.
    const wing=local ? .21 : .20;
    const tail=(x:any)=>x.mul(x).mul(x.oneMinus().mul(2*wing-.5).add(wing));
    const left=tail(f.oneMinus()),right=tail(f);
    const r=f.add(left).sub(right),l=r.oneMinus();
    const a=p.xy.sub(f.add(left.div(l)).div(size));
    const b=p.xy.add(f.oneMinus().add(right.div(r)).div(size));
    const see=(x:any,y:any)=>texture(depthTexture,vec2(x,y)).compare(p.z);
    const row=(y:any)=>see(a.x,y).mul(l.x).add(see(b.x,y).mul(r.x));
    return row(a.y).mul(l.y).add(row(b.y).mul(r.y));
  };
}

class Caster extends THREE.Object3D {
  target = new THREE.Object3D();
}
type Layer = { l: Caster; s: THREE.LightShadow; half: number; size: number; key:number };

class RingShadowNode extends THREE.ShadowBaseNode {
  private out: any = null;
  constructor(light: THREE.DirectionalLight, private layers: Layer[],private direction:any, private disc:any, private phase:any, private middle:any, private distant:any) { super(light); }
  updateBefore() { return undefined; /* the maps are scheduled by createSunShadows().update */ }
  setup() {
    // Built once and shared by every material: each shadow() node owns its own map, and the
    // refresh flag lives on the shared LightShadow, so per-material copies would leave all
    // but the first stale.
    if (this.out) return this.out;
    const maps=this.layers.map(({l,s})=>shadow(l as any,s as any));
    return this.out=Fn((builder:any)=>{
      this.setupShadowPosition(builder);
      // Blend about the continuous eye, never the quantised map centres.
      // Choose detail by receiver distance; retain the full caster column.
      const P:any=shadowPositionWorld,L=this.direction;
      // A ray blocked by the cylinder cannot reach any shadow caster.
      const disc=this.disc({P,L});
      const radial=length(P.sub(cameraPosition));
      const near=smoothstep(51,38,radial),mid=smoothstep(678,505,radial);
      const light=float(0).toVar();
      const sample=(i:number,weight:any,t:any)=>{
        If(weight.greaterThan(0).and(disc.greaterThan(0)),()=>{
          light.addAssign(weight.mul(mix(maps[i] as any,maps[i+1] as any,t)));
        });
      };
      sample(0,near,this.phase);
      sample(2,mid.sub(near),this.middle);
      sample(4,mid.oneMinus(),this.distant);
      // Direct light must be local to the receiver, not tinted by the
      // eye's hour. A shallow ray crosses more of the damp valley layer.
      // At the high court the same ray has much less dust below the glass.
      const elevation=dot(normalize(P.xy.negate()),L.xy);
      // Optical depth along the ray to the glass. Sample the moist
      // layer at the receiver and midway to the aperture; the high
      // court sees much less of it. Do not recolour the diffuse sky.
      const path=float(HW+WALL_T).sub(P.z).div(L.z).max(0);
      const density=(r:any)=>smoothstep(R-490,R-39,r);
      const low=density(length(P.xy)),halfway=density(length(P.xy.add(L.xy.mul(path.mul(.5)))));
      const air=path.mul(low.add(halfway.mul(2)).mul(1/3));
      const slant=smoothstep(.48,-.06,elevation);
      const extinction=vec3(.000009,.000021,.000052).mul(path)
        .add(mix(vec3(.000061,.000064,.000068),vec3(.000092,.000296,.00058),slant).mul(air));
      const transmission=exp(extinction.negate());
      return transmission.mul(disc).mul(trussLight(L,P)).mul(light);
    })();
  }
}

export function createSunShadows(scene: THREE.Scene, sun: THREE.DirectionalLight, camera: THREE.Camera, direction:any, disc:any) {
  const make = (size: number, half: number, bias: number, normalBias: number): Layer => {
    const l = new Caster(); l.castShadow = true;
    const s = sun.shadow.clone();
    s.mapSize.set(size, size);
    const c = s.camera as THREE.OrthographicCamera;
    c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 10; c.far = DEPTH;
    c.up.set(0, 0, 1);              // the sun is never along z (its tilt is fixed), so lookAt is stable
    c.updateProjectionMatrix();     // a shadow camera keeps its default 10 m box without this
    s.bias = bias; s.normalBias = normalBias; s.autoUpdate = false;
    // At the middle pitch a five-texel tent erased every gap in
    // the branches and spread them over 3.3 m of open ground.
    (s as any).filterNode=tent(size,half>R,half>100&&half<R);
    (l as any).shadow = s;
    scene.add(l); scene.add(l.target);
    return { l, s, half, size, key:-1 };
  };
  // Bias is in depth units across the full 17.3 km light volume.
  // Repartition the old distant texel budget between two sun angles.
  // Offset their crossings by half a cell to spread the depth work.
  function band(size:number,half:number,bias:number,normal:number,mask:number,cells:number,offset=0){
    const maps=[make(size,half,bias,normal),make(size,half,bias,normal)];
    for(const m of maps)m.s.camera.layers.mask=mask;
    return {maps,phase:uniform(0),cells,offset,pivot:new THREE.Vector3()};
  }
  // Over a 24 m throw the endpoint moves about one 73 mm texel.
  // Interpolate through it instead of resampling the same thin joint twice.
  const close=band(1536,56,-.000004,.11,1|(1<<MID_CASTER)|(1<<NEAR_CASTER)|(1<<SUN_NEAR),2048);
  const local=band(2304,765,-.00003,.5,1|(1<<MID_CASTER)|(1<<SUN_MID),8192);
  const ring=band(2816,R+300,-.0002,2,1|(1<<SUN_LAND),8192,.5);
  const [near,partner]=close.maps,[mid,midPartner]=local.maps,[far,farPartner]=ring.maps;
  const layers={near,partner,mid,midPartner,far,farPartner};
  const column=new THREE.Frustum(),midColumn=new THREE.Frustum();
  camera.layers.enable(NEAR_CASTER); camera.layers.enable(MID_CASTER);camera.layers.enable(EYE_SHELL);
  sun.castShadow = true;
  (sun.shadow as any).shadowNode = new RingShadowNode(sun,Object.values(layers),direction,disc,close.phase,local.phase,ring.phase);

  const ex=new THREE.Vector3(),ey=new THREE.Vector3(),up=new THREE.Vector3(0,0,1);
  const centre=new THREE.Vector3(),basis=new THREE.Vector3();
  const farEye=new THREE.Vector3(),farAim=new THREE.Vector3(),lastEye=new THREE.Vector3();
  let farFov=0,turn=0,deferred=false;
  const closeCell=new THREE.Vector3(),previousCell=new THREE.Vector3(Infinity,Infinity,Infinity);
  function update(L:THREE.Vector3,cam:THREE.Vector3,fwd:THREE.Vector3,fov:number){
    const angle=Math.atan2(L.y,L.x)/(2*Math.PI),radius=Math.hypot(L.x,L.y);
    // A relocation can cross a grid boundary without leaving the old
    // map's coverage. Do not inherit an unrelated pose's middle grid.
    // A fast climb is not a trip to another district. Keep the light
    // grid phase on the same patch of ground when flying up and back.
    // Map coverage still follows the full 3D camera below.
    // Never inherit the coverage centre of the last approach. The
    // furthest corner of this cell is 3.47 m from the live receiver.
    closeCell.copy(cam).multiplyScalar(.25).round().multiplyScalar(4);
    const recenter=!previousCell.equals(closeCell);
    previousCell.copy(closeCell);
    const jump=lastEye.distanceToSquared(cam);
    const climb=Math.hypot(cam.x,cam.y)-Math.hypot(lastEye.x,lastEye.y);
    const relocated=jump>256**2||jump-climb*climb>16**2;
    lastEye.copy(cam);
    const cut=cam.distanceToSquared(farEye)>180**2||Math.abs(fov-farFov)>9||
      (fov<53&&fwd.dot(farAim)<.88);
    if(cut){farEye.copy(cam);farAim.copy(fwd);farFov=fov;}
    // Keep the shared endpoint unchanged when crossing a cell, including
    // the seam at +/- pi. Only the close band has live cast animation.
    function refresh(b:typeof close,margin:number){
      const t=angle*b.cells+b.offset,cell=Math.floor(t);
      b.phase.value=(cell&1)?1-(t-cell):t-cell;
      // A ring-centred grid swims across the ground as the sun turns.
      // Anchor the middle pair to the nearest fixed district instead of
      // the last camera cut: arriving by either route gives the same phase.
      if(b===local)b.pivot.copy(cam).multiplyScalar(1/margin).round().multiplyScalar(margin);
      // Keep one local origin through a continuous walk. Replacing it with
      // whichever endpoint drew last changed the other map's texel phase.
      if(b===close&&(relocated||b.pivot.lengthSq()===0))b.pivot.copy(cam);
      for(let i=0;i<2;i++){
        const m=b.maps[i],key=(cell+((cell^i)&1))&(b.cells-1);
        const target=m.l.target.position;
        if(key===m.key && (b===close?!recenter&&!relocated:!cut&&!(b===local&&relocated)) &&
           (b===ring||target.distanceToSquared(cam)<=margin**2)){
          continue;
        }
        // While this endpoint is still visible, shifting the district or
        // changing FOV must not move its texel grid. The previous centre
        // is already on that grid. Adopt a new district only on entry at
        // zero weight, or on a discontinuous jump to a different view.
        const origin=b===local&&key===m.key&&!relocated?target:b.pivot;
        m.key=key;
        const a=(key-b.offset)*2*Math.PI/b.cells;
        basis.set(radius*Math.cos(a),radius*Math.sin(a),L.z);
        centre.set(0,0,0);
        if(b!==ring){
          ex.crossVectors(up,basis).normalize();ey.crossVectors(basis,ex);
          const unit=2*m.half/m.size;
          const focus=b===close?closeCell:cam;
          centre.copy(focus);
          for(const axis of [ex,ey,basis]){
            const d=focus.dot(axis)-origin.dot(axis);
            centre.addScaledVector(axis,Math.round(d/unit)*unit-d);
          }
        }
        target.copy(centre);
        m.l.position.copy(centre).addScaledVector(basis,2*R);
        m.l.updateMatrixWorld();m.l.target.updateMatrixWorld();
        // Publish the light transform with the new endpoint. Receivers
        // can upload their uniforms before the shadow pass renders it.
        m.s.updateMatrices(m.l as unknown as THREE.DirectionalLight);
        m.s.needsUpdate=true;
      }
    }
    refresh(close,4);refresh(local,72);refresh(ring,0);
    // Never defer a changed matrix. If a distant map is being rebuilt,
    // move only the optional animated-caster redraw to the next frame.
    // Advance the round robin on actual work, not on clock parity.
    const busy=mid.s.needsUpdate||midPartner.s.needsUpdate||far.s.needsUpdate||farPartner.s.needsUpdate;
    // Do not carry a stale caster through a large translation. A
    // stride wider than three shadow texels can change a whole branch.
    if(jump>(3*2*near.half/near.size)**2)near.s.needsUpdate=partner.s.needsUpdate=true;
    if(near.s.needsUpdate||partner.s.needsUpdate){
      turn=near.s.needsUpdate?1:0;
      // A one-sided crossing already delayed the shared endpoint.
      // Do not defer that endpoint again on the next busy frame.
      deferred=near.s.needsUpdate!==partner.s.needsUpdate;
    }else if(busy&&!deferred){
      deferred=true;
    }else{
      close.maps[turn].s.needsUpdate=true;
      turn=1-turn;
      deferred=false;
    }
    ex.crossVectors(up,L).normalize();ey.crossVectors(L,ex);
    // The two endpoints share a conservative caster list. Cover both
    // angular offsets across the ring plus their allowed camera travel.
    function bound(planes:THREE.Plane[],width:number){
      for(const [i,axis] of [ex,ey,L].entries()){
        const half=i<2?width:DEPTH,d=cam.dot(axis);
        planes[2*i].set(axis,half-d);
        planes[2*i+1].set(axis,-half-d).negate();
      }
    }
    bound(column.planes,near.half+4+Math.ceil(2*R*2*Math.PI/close.cells));
    bound(midColumn.planes,mid.half+80);
  }
  return {column,midColumn,update,layers,phase:close.phase,midPhase:local.phase,farPhase:ring.phase};
}

// Only the first few dozen metres of air need the moving leaf, branches
// and arches. The near map already covers this ray even on a quick turn
// (4 m refresh margin + 50 m path < 56 m half width). Sample its live depth, not
// a second render. Fixed quadrature avoids a crawling stipple on the sky.
export function sunShafts(shadows:ReturnType<typeof createSunShadows>,eye:any,ray:any,stop:any,sun:any,day:any){
  return Fn(()=>{
    const beam=float(0).toVar();
    const forward=dot(ray,sun).max(0);
    const gain=forward.pow(4).mul(day).mul(trussLight(sun,eye));
    If(gain.greaterThan(.013),()=>{
      const run=stop.min(50);
      // The air must see the same solar interpolation as the paving.
      // Sample two angles at each of six points, not one at twelve.
      const integrate=(layer:THREE.LightShadow)=>{
        const matrix=uniform(layer.matrix);
        const initial=new THREE.DepthTexture(1,1);
        initial.compareFunction=THREE.GreaterEqualCompare;
        const start=matrix.mul(vec4(eye,1)).xyz;
        const step=matrix.mul(vec4(ray,0)).xyz.mul(run.div(6));
        const visible=float(0).toVar();
        Loop(6,({i})=>{
          const p=start.add(step.mul(float(i).add(.5)));
          const tap=texture(initial,vec2(p.x,p.y.oneMinus())).compare(p.z)
            .onRenderUpdate(()=>layer.map?.depthTexture??initial);
          visible.addAssign(tap);
        });
        return visible;
      };
      const light=mix(integrate(shadows.layers.near.s),integrate(shadows.layers.partner.s),shadows.phase);
      beam.assign(light.mul(run).mul(gain.sub(.013)).mul(.00082/6));
    });
    return vec3(1,.782,.516).mul(beam);
  })();
}
