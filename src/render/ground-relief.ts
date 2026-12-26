// The physical ground contract. Footing and all GPU consumers (including
// water, shadow tiles and grass) must use the same survey and relief.
import * as THREE from 'three/webgpu';
import {Fn,If,abs,attribute,float,length,max,mix,positionGeometry,select,smoothstep,texture,varying,vec2,vec3,vec4} from 'three/tsl';
import {hash as ihash,GR,ss} from '../ring/noise.ts';
import type {Stratum} from '../ring/strata.ts';
import {CIRC,DX,HW,NX,NZ} from '../ring/const.ts';
import {originalSurface,sampleField,type WorldData} from '../ring/field.ts';
import type {Masonry} from '../ring/masonry.ts';
import {villageMaskAt,type Village} from '../ring/villages.ts';
import {GRID,BANK_RELIEF} from './terrain-cuts.ts';

// Independently wound axes replace the repeating 48 m / 17 m height
// tiles. Both probes close at the seam; the second breaks the first's
// lattice with a small, continuous displacement from the first sample.
const longX=461/CIRC,longZ=197/CIRC,fineX=1177/CIRC,fineZ=-781/CIRC;
export const stripUV=(s:any,z:any)=>vec2(s.div(CIRC),z.add(HW).div(2*HW));

export function groundRelief(world:Pick<WorldData,"height"|"water">,villages:Village[]){
  // tileable noise, four independent channels
  const NS = 256, noiseData = new Uint8Array(NS * NS * 4);
  // Periodic gradient noise. Independent oblique octave bases prevent
  // rows of flat extrema lining up across colour, water and relief.
  // Integer winding in both axes keeps both edges of the plate seamless.
  const bases=[[7,4],[-5,15],[29,-13]] as const;
  const fade=(t:number)=>t*t*t*(t*(6*t-15)+10);
  function lattice(x:number,y:number,u:number,w:number,seed:number){
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,n=u*u+w*w;
    const corner=(r:number,t:number)=>{
      const k=(ihash((((i+r)*u+(j+t)*w)%n+n)%n,(((j+t)*u-(i+r)*w)%n+n)%n,seed)&31)*2;
      return GR[k]*(a-r)+GR[k+1]*(b-t);
    };
    const l=fade(a),h=fade(b);
    return 1.6*((corner(0,0)*(1-l)+corner(1,0)*l)*(1-h)+(corner(0,1)*(1-l)+corner(1,1)*l)*h);
  }
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) for (let c = 0; c < 4; c++) {
    let v=0,amp=.56;
    for(let o=0;o<bases.length;o++){
      const [u,w]=bases[o],a=(x*u-y*w)/NS,b=(x*w+y*u)/NS;
      v+=amp*lattice(a+.23*c+.47,b+.37*c+.19,u,w,900+c*17+o);
      amp*=.46;
    }
    noiseData[(y * NS + x) * 4 + c] = Math.max(0, Math.min(255, Math.round((v * 0.6 + 0.5) * 255)));
  }
  const noiseTex = new THREE.DataTexture(noiseData,NS,NS);
  noiseTex.wrapS=noiseTex.wrapT=THREE.RepeatWrapping;
  noiseTex.magFilter=THREE.LinearFilter;
  noiseTex.generateMipmaps=true;noiseTex.minFilter=THREE.LinearMipmapLinearFilter;
  noiseTex.needsUpdate=true;
  /** CPU copy of the shader's fine relief (detailN x detailAmp), for anything that stands on the ground */
  const nSample = (u: number, v: number, c: number) => {
    const x = u * NS - 0.5, y = v * NS - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const at = (i: number, j: number) => noiseData[((((j % NS) + NS) % NS) * NS + (((i % NS) + NS) % NS)) * 4 + c] / 255;
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  // Initially empty while fitting natural overhangs. The building
  // survey below then clears grass and fine bumps around its floors.
  const growth=new Uint8Array(NX*NZ*2);

  const rise = (s: number, z: number,h=sampleField(world.height,s,z)) => {
    const a=nSample(s*longX-z*longZ,s*longZ+z*longX,2)-.5;
    const b=nSample(s*fineX-z*fineZ+.31+.091*a,s*fineZ+z*fineX+.31-.13*a,1)-.5;
    const n=a*1.14+b*.86;
    const w = sampleField(world.water, s, z);
    const gxv = (sampleField(world.height, s + DX, z) - sampleField(world.height, s - DX, z)) / (2 * DX);
    const gzv = (sampleField(world.height, s, z + DX) - sampleField(world.height, s, z - DX)) / (2 * DX);
    const vm = villageMaskAt(villages, s, z), flat = vm ? 1 - Math.max(vm[0], vm[1], vm[3]) / 255 * 0.85 : 1;
    const built=sampleField(growth,s,z,2,1)/255;
    // Pin the crossing itself. Even the largest signed relief cannot
    // invert the wet/dry classification in the first few centimetres.
    const dry=ss(.5,3,h-w);
    const amplitude=(.29+.75*ss(.25,.8,Math.hypot(gxv,gzv)))*dry
      +BANK_RELIEF*ss(.025,.53,Math.abs(h-w))*(1-dry)*ss(11,3,w-h);
    return amplitude*n*flat*(1-ss(.08,.56,built));
  };

  const detailAt=(s:number,z:number)=>rise(s,z);
  const groundAt=(s:number,z:number)=>{
    const h=sampleField(world.height,s,z);
    return h+rise(s,z,h);
  };
  function fitFloors(masonry:Masonry){
    // Cover the actual rotated floor slabs, including remote keeps and mills
    // outside the ordinary village masks. Do not clear grass under high bridges.
    for(const q of villages.flatMap(v=>v.houses).concat(masonry.rooms)){
      const radius=Math.hypot(q.w,q.d)/2+DX*1.5,c=Math.cos(q.heading),v=Math.sin(q.heading);
      for(let j=Math.floor((q.z-radius+HW)/DX);j<=(q.z+radius+HW)/DX;j++){
        for(let i=Math.floor((q.s-radius)/DX);i<=(q.s+radius)/DX;i++){
          if(j<0||j>=NZ)continue;
          const x=(i+.5)*DX-q.s,z=(j+.5)*DX-HW-q.z,t=j*NX+(i+NX)%NX;
          // Grade the margin in the footprint's own frame. The old full
          // extra grid cell cleared rectangular lawns around every cabin.
          // A round house has no bare, flattened square at its corners.
          const gap=q.round?Math.hypot(x,z)-q.w/2:
            Math.max(Math.abs(x*v-z*c)-q.w/2,Math.abs(x*c+z*v)-q.d/2);
          if(gap<DX&&q.floor-world.height[t]<5)
            growth[t*2+1]=Math.max(growth[t*2+1],Math.round(255*(1-THREE.MathUtils.smoothstep(gap,0,DX))));
        }
      }
    }
  }
  return {growth,noiseTex,detailAt,groundAt,fitFloors};
}

// One strip of terrain all the way across the passages. Only the lower
// floor needs another instance. Store the true grade and a signed aperture
// alongside the preserved survey; no independent tessellation of the roof.
export function passageData(world:Pick<WorldData,'height'|'overburden'>,cap:Stratum){
  const p=world.overburden,w=p.width,h=p.samples.length/w;
  const data=new Float32Array(w*h*4);
  const height=(s:number,z:number)=>originalSurface(p,s,z);
  for(let j=2;j<h-2;j++)for(let i=2;i<w-2;i++){
    const s=(p.x0+i+.5)*DX,z=(p.y0+j+.5)*DX-HW;
    const k=(j*w+i)*4,top=height(s,z),bed=sampleField(world.height,s,z);
    const edge=cap.at(s,z)?.edge??-32;
    const incision=Math.max(0,top-bed);
    // The removed part is open to daylight only at a real incision.
    // Beyond the cut both layers terminate at the very same survey sample.
    const cover=ss(-10,-3,edge);
    data[k]=incision*cover;
    // Keep the surface derivative independent of incision depth. Even a
    // vertex with zero cut can have a steep *underground* neighbour.
    // Cut only where the lower instance is actually present. A negative
    // aperture beyond the feathered incision would discard both layers.
    const mouth=edge<0&&data[k]>.04;
    data[k+1]=mouth?Math.max(-1,edge):ss(-2,7,edge);
    data[k+2]=(height(s+DX,z)-height(s-DX,z))/(2*DX);
    data[k+3]=(height(s,z+DX)-height(s,z-DX))/(2*DX);
  }
  const map=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);
  map.minFilter=map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
  return {map,s:p.x0*DX,z:p.y0*DX-HW,width:w*DX,height:h*DX};
}

type Inputs={
  passage:ReturnType<typeof passageData>;
  noiseTex:THREE.DataTexture;hTex:THREE.DataTexture;wTex:THREE.DataTexture;
  gradTex:THREE.DataTexture;fTex:THREE.DataTexture;
  villageAt:(s:any,z:any,lod:boolean,crops:boolean)=>{m:any};
  bend:(s:any,h:any,z:any)=>any;uCamPos:any;uCamS:any;uEyeHeight:any;
};
export function groundVertices({passage,noiseTex,hTex,wTex,gradTex,fTex,villageAt,bend,uCamPos,uCamS,uEyeHeight}:Inputs){
  // Odd coordinates collapse to a parent vertex. At a crossing of
  // two odd rows take the upper end of the parent's descending diagonal.
  // Collapse exactly (rather than leaving a collinear T junction): the
  // shared raster edge is then the same even in backlit water.
  const tile=attribute('tile','vec4'),edge=attribute('folds','vec4');
  const gp=positionGeometry.xy,odd=gp.mod(2);
  const weight=select(gp.x.equal(0),edge.x,select(gp.x.equal(GRID),edge.y,
    select(gp.y.equal(0),edge.z,select(gp.y.equal(GRID),edge.w,tile.w))));
  const shift=vec2(odd.x.negate(),odd.y.mul(odd.x.mul(2).sub(1)));
  const mapped=(p:any)=>tile.xy.add(p.mul(abs(tile.z).div(GRID)));
  const here=mapped(gp),parent=mapped(gp.add(shift));
  const reached=mapped(gp.add(shift.mul(weight)));
  const sV=reached.x,zV=reached.y;
  // Close the seam to exactly the same world position on each side.
  // Keep unwrapped strip coordinates for texture interpolation.
  const snapS=select(sV.equal(CIRC),float(0),sV);
  // Fine relief the 4 m height grid cannot hold: 2-8 m bumps, strongest on steep and rocky
  // ground, faint on meadows, pinned at the exact waterline.
  // Keep the weights in step with groundRelief above.
  const detailN=(q:any)=>{
    const uv=(x:number,z:number)=>q.x.mul(vec2(x,z)).add(q.y.mul(vec2(-z,x)));
    const a=texture(noiseTex,uv(longX,longZ)).level(float(0)).b.sub(.5);
    const b=texture(noiseTex,uv(fineX,fineZ).add(.31).add(a.mul(vec2(.091,-.13)))).level(float(0)).g.sub(.5);
    return a.mul(1.14).add(b.mul(.86));
  };
  const detailAmp = (q: any, hBase: any) => {
    const gr = texture(gradTex, stripUV(q.x, q.y)).level(float(0));
    const wl = texture(wTex, stripUV(q.x, q.y)).level(float(0)).r;
    const vm = villageAt(q.x, q.y, true,false).m;   // lanes, yards and house plots stay smooth
    const built=texture(fTex,stripUV(q.x,q.y)).level(float(0)).g;
    const freeboard=hBase.sub(wl),dry=smoothstep(.5,3,freeboard);
    const margin=smoothstep(.025,.53,abs(freeboard)).mul(BANK_RELIEF).mul(smoothstep(11,3,freeboard.negate()));
    return mix(margin,mix(float(.29),float(1.04),smoothstep(.25,.8,length(gr.rg))),dry)
      .mul(float(1).sub(max(max(vm.r, vm.g), vm.a).mul(0.85))).mul(float(1).sub(smoothstep(.08,.56,built)));
  };
  const fold=(map:THREE.DataTexture)=>Fn(()=>{
    const height=(q:any)=>texture(map,stripUV(q.x,q.y)).level(float(0)).r;
    const h=height(here).toVar();
    If(weight.greaterThan(0),()=>{
      const coarse=height(parent);
      h.assign(select(weight.equal(1),coarse,mix(h,coarse,weight)));
    });
    return h;
  })();
  const lower=fold(hTex),below=tile.z.lessThan(0);
  const stratum=Fn(()=>{
    const v=vec4(0).toVar();
    const origin=vec2(passage.s,passage.z),size=vec2(passage.width,passage.height);
    const sample=(q:any)=>texture(passage.map,q.sub(origin).div(size)).level(float(0));
    const uv=here.sub(origin).div(size).sub(.5).abs();
    If(max(uv.x,uv.y).lessThan(.5),()=>{
      v.assign(sample(here));
      If(weight.greaterThan(0),()=>{v.assign(mix(v,sample(parent),weight));});
    });
    return v;
  })();
  const roof=select(below,0,stratum.y.max(0));
  const hBaseV=lower.add(select(below,0,stratum.x));
  const upper=varying(vec4(stratum.zw,roof,select(below,stratum.x.sub(.00001),stratum.y)),'vUpper');
  // Ground detail is attached to a position, not to the tile. Fade it
  // before the smallest cut can cross that position, including in flight.
  // This attenuation belongs to the surveyed vertex, not to the draw
  // that consumes it. Outer grass roots must lose relief with the slope.
  const surveyDistance=(p:any,h:any)=>length(bend(p.x,h,p.y).sub(uCamPos));
  const reliefWeight=(distance:any)=>smoothstep(105,54,distance);
  const patchDistance=surveyDistance(vec2(snapS,zV),hBaseV);
  const footprint=vec2(snapS,zV);
  const ampV=Fn(()=>{
    const gain=float(0).toVar();
    If(patchDistance.lessThan(105),()=>{
      gain.assign(mix(detailAmp(footprint,hBaseV),.29,roof).mul(reliefWeight(patchDistance)));
    });
    return gain;
  })();
  // Avoid two more noise lookups on every distant and shadow-only vertex.
  const hV=Fn(()=>{
    const rise=float(0).toVar();
    If(ampV.greaterThan(0),()=>{rise.assign(ampV.mul(detailN(footprint)));});
    return hBaseV.add(rise);
  })();
  // Interpolate offsets, not a longitude of up to 24,000 m. In
  // particular the texture footprint must retain millimetre differences.
  const anchor=vec3(uCamS.x,uEyeHeight,uCamS.y).div(32).floor().mul(32);
  const localStrip=varying(vec3(sV,hV,zV).sub(anchor),'vStrip');
  const vStrip=localStrip.add(anchor);
  const vAmp = varying(ampV, 'vAmp');
  return {upper,roof,below,grade:stratum.zw,detailAmp,detailN,surveyDistance,reliefWeight,tile,edge,gp,sV,zV,snapS,hV,fold,vStrip,localStrip,vAmp};
}
