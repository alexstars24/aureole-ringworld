// Sun shadows in three layers, combined in one custom shadow node:
//  - far: one map over the whole ring (about 2 m per texel). It carries the shadows that
//    only a ring has: the far side, mountains a kilometre away. The cap is analytic.
//  - near: a small map that follows the camera (about 9 cm per texel) for trees, rocks buildings and people. It looks along the same rays through the whole ring, so it
//    contains every caster the far map has, and simply replaces it near the camera.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, uniformArray, vec2, vec3, mix, normalize, texture, float, dot, shadow, uniform, vec4, min, max, length, smoothstep, shadowPositionWorld } from 'three/tsl';
import { R,HW,WALL_H,WALL_T,stripToWorld } from '../ring/const.ts';

// Soft loss of skylight immediately under feet and hanging bellies,
// independent of the direct sun. Test only close receivers against a
// bounded list of contacts. Using the world point (including height)
// keeps the shade on the correct side of a deck, without floating cards.
export function softContacts(){
  const data=Array.from({length:12},()=>new THREE.Vector4());
  const patch=uniformArray(data,'vec4'),count=uniform(0,'int');
  function add(s:number,z:number,h:number,r:number){
    if(count.value>=data.length)return;
    data[count.value++].set(...stripToWorld(s,h+.05,z),1/(r*r));
  }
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
  return {add,factor,clear(){count.value=0;}};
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

// A fixed tent in light space keeps the shadow still under a moving
// eye. Pair adjacent taps using the hardware's linear depth comparison.
// The middle and far maps cover enough ground to resolve a whole slope:
// widen the tent there so a grazing ray does not leave a serrated edge.
function tent(size:number,wide:boolean) {
  return ({depthTexture,shadowCoord:p}:any)=>{
    const f=p.xy.mul(size).sub(.5).fract();
    const l=f.mul(-2).add(3),r=f.mul(2).add(1);
    const a=p.xy.sub(f.add(wide?1:0).add(f.oneMinus().div(l)).div(size));
    const b=p.xy.add(f.oneMinus().add(wide?1:0).add(f.div(r)).div(size));
    const c=p.xy.add(f.add(2).mul(.2).sub(f).div(size));
    const see=(x:any,y:any)=>texture(depthTexture,vec2(x,y)).compare(p.z);
    const row=(y:any)=>{
      const outer=see(a.x,y).mul(l.x).add(see(b.x,y).mul(r.x));
      return wide?outer.add(see(c.x,y).mul(5)):outer;
    };
    const outer=row(a.y).mul(l.y).add(row(b.y).mul(r.y));
    return wide?outer.add(row(c.y).mul(5)).mul(1/81):outer.mul(1/16);
  };
}

class Caster extends THREE.Object3D {
  target = new THREE.Object3D();
}
type Layer = { l: Caster; s: THREE.LightShadow; half: number; size: number };

class RingShadowNode extends THREE.ShadowBaseNode {
  private out: any = null;
  constructor(light: THREE.DirectionalLight, private layers: Layer[],private direction:any) { super(light); }
  updateBefore() { return undefined; /* the maps are scheduled by createSunShadows().update */ }
  setup() {
    // Built once and shared by every material: each shadow() node owns its own map, and the
    // refresh flag lives on the shared LightShadow, so per-material copies would leave all
    // but the first stale.
    if (this.out) return this.out;
    const maps=this.layers.map(({l,s})=>shadow(l as any,s as any));
    const cover=({s}:Layer)=>{
      const c=uniform(s.matrix).mul(vec4(shadowPositionWorld as any,1)).xy;
      const edge=min(min(c.x,c.x.oneMinus()),min(c.y,c.y.oneMinus()));
      return smoothstep(0,.12,edge);
    };
    return this.out=Fn((builder:any)=>{
      // Test against the true receiver position, including bent land.
      // Most pixels need only one map. Blend just in the overlap.
      this.setupShadowPosition(builder);
      const mid=cover(this.layers[1]),near=cover(this.layers[2]);
      const weights=[mid.oneMinus().mul(near.oneMinus()),mid.mul(near.oneMinus()),near];
      const light=float(0).toVar();
      weights.forEach((w,i)=>{
        If(w.greaterThan(0),()=>{light.addAssign(w.mul(maps[i] as any));});
      });
      // Direct light must be local to the receiver, not tinted by the
      // eye's hour. A shallow ray crosses more of the damp valley layer.
      // At the high court the same ray has much less dust below the glass.
      const P:any=shadowPositionWorld,L=this.direction;
      const elevation=dot(normalize(P.xy.negate()),L.xy);
      const low=smoothstep(.53,.015,elevation);
      const haze=smoothstep(R-720,R-120,length(P.xy)).mul(.47).add(.53);
      const travel=smoothstep(0,2400,float(HW+WALL_T).sub(P.z).div(L.z));
      const amber=low.mul(haze).mul(travel.mul(.5).add(.5));
      const spectrum=mix(vec3(1,.982,.956),vec3(.99,.531,.24),amber);
      return spectrum.mul(light).mul(trussLight(L));
    })();
  }
}

export function createSunShadows(scene: THREE.Scene, sun: THREE.DirectionalLight, camera: THREE.Camera, direction:any) {
  const make = (size: number, half: number, bias: number, normalBias: number): Layer => {
    const l = new Caster(); l.castShadow = true;
    const s = sun.shadow.clone();
    s.mapSize.set(size, size);
    const c = s.camera as THREE.OrthographicCamera;
    c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 10; c.far = DEPTH;
    c.up.set(0, 0, 1);              // the sun is never along z (its tilt is fixed), so lookAt is stable
    c.updateProjectionMatrix();     // a shadow camera keeps its default 10 m box without this
    s.bias = bias; s.normalBias = normalBias; s.autoUpdate = false;
    (s as any).filterNode=tent(size,half>100);
    (l as any).shadow = s;
    scene.add(l); scene.add(l.target);
    return { l, s, half, size };
  };
  // Bias is in depth units across the full 17.3 km light volume.
  const far = make(4096, R + 300, -0.0002, 2);       // 2.0 m texels
  const mid = make(3072, 765, -0.00003, 0.5);        // 0.50 m texels
  const near = make(2048, 86, -0.000004, 0.12);     // 9 cm texels
  // trees and buildings stay out of the whole-ring map: its texels, stretched by a low sun,
  // would print them as long blocks.
  far.s.camera.layers.mask = 1 | (1<<SUN_LAND);
  mid.s.camera.layers.mask = far.s.camera.layers.mask | (1<<MID_CASTER) | (1<<SUN_MID);
  near.s.camera.layers.mask = 1 | (1<<MID_CASTER) | (1<<NEAR_CASTER) | (1<<SUN_NEAR);
  // A column through the entire ring, not a camera-distance test. A tree
  // behind the eye or a slope high overhead can still cross the sun.
  const column=new THREE.Frustum(),midColumn=new THREE.Frustum();

  camera.layers.enable(NEAR_CASTER); camera.layers.enable(MID_CASTER);
  sun.castShadow = true;
  (sun.shadow as any).shadowNode = new RingShadowNode(sun, [far, mid, near],direction);

  // light-space basis for snapping the moving maps to whole texels (no shimmer as they follow)
  const ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  const lastL = new THREE.Vector3(), farEye=new THREE.Vector3(), farAim=new THREE.Vector3();
  let farFov=0;
  const follow = [{ L: mid, ahead: 250, moved: 120, slot: 1, last: new THREE.Vector3(1e9, 0, 0), c: new THREE.Vector3() },
                  { L: near, ahead: 24, moved: 8, slot: 0, last: new THREE.Vector3(1e9, 0, 0), c: new THREE.Vector3() }];
  const f0 = new THREE.Vector3();
  let frame = 0;
  return {
    column,midColumn,
    /** L: unit vector toward the sun; cam, fwd: camera position and view direction (world). */
    update(L: THREE.Vector3, cam: THREE.Vector3, fwd: THREE.Vector3, fov:number) {
      far.l.position.copy(L).multiplyScalar(2 * R); far.l.target.position.set(0, 0, 0);
      ez.copy(L); ex.crossVectors(up, ez).normalize(); ey.crossVectors(ez, ex);
      // The sun turns 0.004 degrees a frame at normal speed. How far that moves a shadow depends
      // on its height: a shadow's length goes as 1/tan(elevation), so near dawn and dusk a long
      // shadow's tip slides metres per frame and a map refreshed only now and then makes it jump.
      // Update the smaller near square every moving frame: feet, branches and
      // the traveller's shadow must not freeze for three frames at midday.
      // Stagger the expensive static landscape maps.
      const turned = L.distanceTo(lastL) > 5e-3;
      const camLen = Math.hypot(cam.x, cam.y) || 1, elev = Math.abs(Math.asin(Math.max(-1, Math.min(1, -(L.x * cam.x + L.y * cam.y) / camLen))));
      const low = elev < 0.12, midSun = elev < 0.3;
      const fi = frame++;
      const farEvery = low ? 4 : midSun ? 8 : 16, folEvery = low ? 2 : 4;
      // A map jump or a new view through the glass changes the actual
      // terrain in the far map. Never show the previous cut for 15 frames.
      const changedCut=cam.distanceToSquared(farEye)>180*180||Math.abs(fov-farFov)>9||
        (fov<53&&fwd.dot(farAim)<.88);
      if (turned || changedCut || fi % farEvery === 0) {
        far.s.needsUpdate=true;
        farEye.copy(cam);farAim.copy(fwd);farFov=fov;
      }
      for (const F of follow) {
        const texel = 2 * F.L.half / F.L.size;
        f0.copy(cam).addScaledVector(fwd, F.ahead);
        const a = Math.round(f0.dot(ex) / texel) * texel, b = Math.round(f0.dot(ey) / texel) * texel, d = f0.dot(ez);
        F.c.copy(ex).multiplyScalar(a).addScaledVector(ey, b).addScaledVector(ez, d);
        if (F.L===near || turned || changedCut || (fi + F.slot) % folEvery === 0 || F.c.distanceTo(F.last) > F.moved) {
          F.last.copy(F.c);
          F.L.l.position.copy(F.c).addScaledVector(L, 2 * R); F.L.l.target.position.copy(F.c);
          F.L.s.needsUpdate = true;
        }
      }
      function bound(planes:THREE.Plane[],layer:Layer){
        for(const [i,axis] of [ex,ey,ez].entries()){
          const half=i<2?layer.half+2:DEPTH,centre=layer.l.target.position.dot(axis);
          planes[2*i].set(axis,half-centre);
          planes[2*i+1].set(axis,-half-centre).negate();
        }
      }
      bound(column.planes,near);
      bound(midColumn.planes,mid);
      for (const o of [far.l, far.l.target, mid.l, mid.l.target, near.l, near.l.target]) o.updateMatrixWorld();
      if (turned) lastL.copy(L);
    },
    layers: { far, mid, near },
  };
}

// Only the first few dozen metres of air need the moving leaf, branches
// and arches. The near map already covers this ray even on a quick turn
// (24 m lead + 54 m path < 86 m half width). Sample its live depth, not
// a second render. Fixed quadrature avoids a crawling stipple on the sky.
export function sunShafts(layer:THREE.LightShadow,eye:any,ray:any,stop:any,sun:any,day:any){
  const matrix=uniform(layer.matrix);
  const initial=new THREE.DepthTexture(1,1);
  initial.compareFunction=THREE.GreaterEqualCompare;
  return Fn(()=>{
    const beam=float(0).toVar();
    const forward=dot(ray,sun).max(0);
    const phase=forward.mul(forward).mul(forward).mul(forward);
    const gain=phase.mul(day).mul(trussLight(sun,eye));
    If(gain.greaterThan(.013),()=>{
      const start=matrix.mul(vec4(eye,1)).xyz;
      const step=matrix.mul(vec4(ray,0)).xyz;
      const run=stop.min(54);
      const visible=float(0).toVar();
      const N=12;
      Loop(N,({i})=>{
        const p=start.add(step.mul(run.mul(float(i).add(.5).div(N))));
        const tap=texture(initial,vec2(p.x,p.y.oneMinus())).compare(p.z)
          .onRenderUpdate(()=>layer.map?.depthTexture??initial);
        visible.addAssign(tap);
      });
      beam.assign(visible.mul(run).mul(gain.sub(.013)).mul(.00082/N));
    });
    return vec3(1,.782,.516).mul(beam);
  })();
}
