// Load the baked world (tools/bake/world.ts) and sample it on the CPU.
import { NX, NZ, DX, HW, CIRC, H_MIN, H_SCALE } from './const.ts';
import type { TownSite } from './regions.ts';
import worldUrl from '../assets/world.bin?inline';

export interface WorldData {
  height: Float32Array;   // NX * NZ, metres above sea level
  water: Float32Array;    // water surface; 3 m below ground where dry
  wet: Uint8Array;        // 1 where there is open water
  flow: Uint8Array;       // log2(drainage area in cells) * 12
  towns: TownSite[];      // levelled town plots, one per region (header v3)
}

export async function loadWorld(): Promise<WorldData> {
  const res = await fetch(worldUrl);
  const stream = res.body!.pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const hl = new DataView(raw.buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl)));
  if (head.NX !== NX || head.NZ !== NZ || head.DX !== DX) throw new Error('world.bin does not match the constants; run npm run bake');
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
  const height = new Float32Array(N), water = new Float32Array(N), wet = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    height[i] = H_MIN + qH[i] * H_SCALE;
    if (qW[i]) { water[i] = H_MIN + qW[i] * H_SCALE; wet[i] = 1; } else water[i] = height[i] - 3;
  }
  return { height, water, wet, flow, towns: head.towns ?? [] };
}

/** Bilinear sample of a NX x NZ field at strip position (s, z). */
export function sampleField(f: Float32Array, s: number, z: number) {
  const u = (((s % CIRC) + CIRC) % CIRC) / DX - 0.5, v = Math.min(NZ - 1.001, Math.max(0, (z + HW) / DX - 0.5));
  const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
  const xa = ((x0 % NX) + NX) % NX, xb = (xa + 1) % NX, r0 = y0 * NX, r1 = r0 + NX;
  return (f[r0 + xa] * (1 - fx) + f[r0 + xb] * fx) * (1 - fy) + (f[r1 + xa] * (1 - fx) + f[r1 + xb] * fx) * fy;
}
