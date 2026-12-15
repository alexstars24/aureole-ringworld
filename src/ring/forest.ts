import { rainShadow } from '../ring/rain-shadow.ts';
// Shared canopy density for terrain colour, tree placement and grazing habitat.
import { CIRC, HW, NX, NZ, DX } from './const.ts';
import { sampleField, type WorldData } from './field.ts';
import { regionAt } from './regions.ts';
import { fbm, ss } from './noise.ts';

// Whole rows span both rims exactly; texel centres must match normalized GPU sampling.
export const FX = Math.ceil(NX / 4), FZ = Math.ceil(NZ / 4);
const DS = CIRC / FX, DZ = 2 * HW / FZ;

/** Forest density 0..1 on a 16 m grid: moderate slopes in moist country, broken into stands. */
export function forestMap(world: WorldData) {
  const f = new Uint8Array(FX * FZ);
  for (let y = 0; y < FZ; y++) for (let x = 0; x < FX; x++) {
    const s = (x + 0.5) * DS, z = -HW + (y + 0.5) * DZ;
    const h = sampleField(world.height, s, z), w = sampleField(world.water, s, z);
    if (w > h - 0.3 || h < 2.5) continue;
    const gx = (sampleField(world.height, s + 8, z) - sampleField(world.height, s - 8, z)) / 16;
    const gz = (sampleField(world.height, s, z + 8) - sampleField(world.height, s, z - 8)) / 16;
    const slope = Math.hypot(gx, gz);
    const R = regionAt(s + 420 * fbm(s, z, 24, 3, 7));
    const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
    const wet = Math.min(1, Math.max(0, (flow - 4) / 7));
    const stands = fbm(s, z, 160, 4, 301) + 0.35 * wet - 0.25 * R.arid + (R.index === 2 ? .35 : R.index === 4 || R.index === 5 ? .17 : .063);
    const sl = Math.min(1, Math.max(0, (slope - 0.02) / 0.1)) * Math.min(1, Math.max(0, (1.18 - slope) / .51));
    const snowLine = 495 - R.cold * 180;
    let d = sl * (1 - R.arid) * Math.min(1, Math.max(0, (stands + 0.05) / 0.25)) * Math.min(1, Math.max(0, (snowLine - 40 - h) / 60));
    d*=Math.max(0,1-rainShadow(s,z)*1.45);
    // The open bank of the downs is grazed; only the stream hollows
    // carry wood. In the vale the same sheltered flats close into canopy.
    const pasture=ss(8140,9570,s)*ss(11500,10450,s)*ss(185,475,z);
    const vale=ss(5480,6830,s)*ss(9210,8210,s);
    d=Math.max(d,vale*ss(-.16,.26,stands)*ss(.48,.16,slope)*ss(284,220,h)*.74);
    d*=1-.98*pasture;
    if(s>80&&s<2820)d*=ss(9,21,h);
    if (R.index === 7) d *= 0.25;
    f[y * FX + x] = Math.round(Math.min(1, d) * 255);
  }
  return f;
}

/** Bilinear forest density 0..1 at a strip position. */
export function forestSampler(forest: Uint8Array) {
  return (s: number, z: number) => {
    const u = s / DS - 0.5, v = Math.min(FZ - 1, Math.max(0, (z + HW) / DZ - 0.5));
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
    const xa = x0 >= 0 && x0 < FX ? x0 : ((x0 % FX) + FX) % FX, xb = xa + 1 === FX ? 0 : xa + 1;
    const a = y0 * FX, b = Math.min(y0 + 1, FZ - 1) * FX;
    return ((forest[a+xa]*(1-fx) + forest[a+xb]*fx)*(1-fy) + (forest[b+xa]*(1-fx) + forest[b+xb]*fx)*fy) / 255;
  };
}
