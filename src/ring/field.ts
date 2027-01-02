// The baked world (tools/bake/world.ts) decoded, and sampled on the CPU. No asset imports here,
// so offline tools can use it too (src/ring/data.ts loads the file in the game).
import { NX, NZ, DX, HW, CIRC, H_MIN, H_SCALE } from './const.ts';
import type { TownSite } from './regions.ts';
import type { Place, Ember } from './places.ts';

export type SurfacePatch={x0:number;y0:number;width:number;samples:number[]};
export function originalSurface(p:SurfacePatch,s:number,z:number){
  const u=s/DX-.5-p.x0,v=(z+HW)/DX-.5-p.y0;
  const x=Math.floor(u),y=Math.floor(v),k=y*p.width+x;
  const a=u-x,b=v-y,t=p.samples;
  return H_MIN+H_SCALE*((1-b)*(t[k]*(1-a)+t[k+1]*a)+b*(t[k+p.width]*(1-a)+t[k+p.width+1]*a));
}
export interface WorldData {
  overburden: SurfacePatch;
  height: Float32Array;   // NX * NZ, metres above sea level
  water: Float32Array;    // surface extended under banks; always below dry samples
  wet: Uint8Array;        // 1 where there is open water
  flow: Uint8Array;       // root-zone log2 contributing area (cells) * 12
  horizons?: Uint8Array;  // 16 m sky integral, generated before the vault is cut
  towns: TownSite[];      // levelled town plots, one per region (header v3)
  places: Place[];        // places between the towns (tools/bake/places.ts)
  embers: Ember[];
}

/** Decode the inflated world file. */
export function parseWorld(raw: Uint8Array, places: { places: Place[]; embers: Ember[] } = { places: [], embers: [] }): WorldData {
  const hl = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl)));
  if (!head.overburden || head.NX !== NX || head.NZ !== NZ || head.DX !== DX) throw new Error('world.bin does not match the constants; run npm run bake');
  const N = NX * NZ;
  let o = 4 + hl;
  const dec = () => {
    const lo = raw.subarray(o, o + N), hi = raw.subarray(o + N, o + 2 * N); o += 2 * N;
    const q = new Uint16Array(N);
    for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
      const i = y * NX + x;
      const l = x ? q[i - 1] : 0, u = y ? q[i - NX] : 0, ul = x && y ? q[i - NX - 1] : 0;
      q[i] = ((lo[i] | (hi[i] << 8)) + l + u - ul) & 0xFFFF;
    }
    return q;
  };
  const qH = dec(), qW = dec();
  const flow = raw.slice(o, o + N);
  const horizons=head.v>=5?raw.slice(o+N):undefined;
  if(horizons&&horizons.length!==N/4)throw new Error('Incomplete horizon map');
  const height = new Float32Array(N), water = new Float32Array(N), wet = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    height[i] = H_MIN + qH[i] * H_SCALE;
    if (qW[i]) { water[i] = H_MIN + qW[i] * H_SCALE; wet[i] = 1; }
  }
  extendWater(height,water,wet);
  return { horizons, overburden:head.overburden, height, water, wet, flow, towns: head.towns ?? [], places: places.places, embers: places.embers };
}

/** Use the same bank extension at bake and load. Never propagate a
 * level from a new dry neighbour. Only open water may seed a head. */
export function extendWater(height:Float32Array,water:Float32Array,wet:Uint8Array){
  // Hold the local water plane through the first dry sample. Interpolating
  // towards a buried copy of the terrain bent lakes down at shallow banks
  // and pulled the river up the dam. A dry sample below the head (e.g. a
  // cut behind a spillway) must stay dry. Only original wet cells may seed
  // a level; never propagate through the divider into the next basin.
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x; if (wet[i]) continue;
    let m = height[i], level = Infinity, best = 3;
    for (let oy = -1; oy <= 1; oy++) {
      const yy = y + oy;
      if (yy < 0 || yy >= NZ) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const j = yy * NX + (x + ox + NX) % NX;
        if (!wet[j]) { m = Math.min(m, height[j]); continue; }
        // A river runs along the strip. Prefer the same cross-section
        // over an upstream or downstream sample, then the lower level.
        const rank = ox === 0 ? 0 : oy === 0 ? 1 : 2;
        if (rank < best || (rank === best && water[j] < level)) {
          best = rank; level = water[j];
        }
      }
    }
    water[i] = best < 3 ? Math.min(level, height[i] - H_SCALE) : m - 3;
  }
}

/** Bilinear sample of a NX x NZ field at strip position (s, z). */
export function sampleField(f: Float32Array | Uint8Array, s: number, z: number, stride=1, channel=0) {
  const u = (((s % CIRC) + CIRC) % CIRC) / DX - 0.5, v = Math.min(NZ - 1.001, Math.max(0, (z + HW) / DX - 0.5));
  const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
  const col = ((x0 % NX) + NX) % NX, xa=col*stride, xb=((col+1)%NX)*stride;
  const r0 = y0 * NX * stride + channel, r1 = r0 + NX*stride;
  return (f[r0 + xa] * (1 - fx) + f[r0 + xb] * fx) * (1 - fy) + (f[r1 + xa] * (1 - fx) + f[r1 + xb] * fx) * fy;
}

type Surface=(s:number,z:number)=>number;
// Interpolate the two actual near-tile triangles, including the diagonal from
// (1,0) to (0,1). A continuous relief sample alone can be below a ridge face.
export function triangleHeight(s:number,z:number,spacing:number,height:Surface){
  const x0=Math.floor(s/spacing)*spacing,z0=Math.floor((z+HW)/spacing)*spacing-HW;
  const x=(s-x0)/spacing,y=(z-z0)/spacing;
  const a=height(x0+spacing,z0),b=height(x0,z0+spacing);
  return x+y<=1?a*x+b*y+height(x0,z0)*(1-x-y)
               :a*(1-y)+b*(1-x)+height(x0+spacing,z0+spacing)*(x+y-1);
}

// Short-lived cache, one per consumer: the camera clears each frame,
// the submerged scatterer only on a cell change. Never share lifetimes.
export function triangleSampler(spacing:number,terrain:Surface){
  const row=Math.ceil(2*HW/spacing)+4;
  const vertices=new Map<number,number>();
  function vertex(s:number,z:number){
    const key=Math.round(s/spacing)*row+Math.round((z+HW)/spacing);
    let h=vertices.get(key);
    if(h===undefined){h=terrain(s,z);vertices.set(key,h);}
    return h;
  }
  return {
    at:(s:number,z:number)=>triangleHeight(s,z,spacing,vertex),
    clear:()=>vertices.clear()
  };
}
