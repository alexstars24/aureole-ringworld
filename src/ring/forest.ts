import { openRock } from './formations.ts';
import { cinder, floodwood, folds, glade, springBank } from './habitats.ts';
import { dryWash, rainShadow, savanna } from './rain-shadow.ts';
// Shared canopy density for terrain colour, tree placement and grazing habitat.
import { CIRC, HW, NX, NZ, DX } from './const.ts';
import { sampleField, type WorldData } from './field.ts';
import { growingRegion } from './regions.ts';
import { fbm, ss } from './noise.ts';

// Whole rows span both rims exactly; texel centres must match normalized GPU sampling.
export const FX = Math.ceil(NX / 4), FZ = Math.ceil(NZ / 4);
const DS = CIRC / FX, DZ = 2 * HW / FZ;

/** Forest density 0..1 on a 16 m grid: moderate slopes in moist country, broken into stands. */
export function forestMap(world: Pick<WorldData,'height'|'water'|'flow'>, dryness?:Uint8Array) {
  const f = new Uint8Array(FX * FZ);
  for (let y = 0; y < FZ; y++) for (let x = 0; x < FX; x++) {
    const s = (x + 0.5) * DS, z = -HW + (y + 0.5) * DZ;
    const h = sampleField(world.height, s, z), w = sampleField(world.water, s, z);
    const bog=floodwood(s,z);
    if (w > h - .3+bog*.84 || h < 2.5) continue;
    const gx = (sampleField(world.height, s + 8, z) - sampleField(world.height, s - 8, z)) / 16;
    const gz = (sampleField(world.height, s, z + 8) - sampleField(world.height, s, z - 8)) / 16;
    const slope = Math.hypot(gx, gz);
    const {climate:R,standBias,marsh}=growingRegion(s,z);
    const flow = world.flow[Math.min(NZ - 1, Math.floor((z + HW) / DX)) * NX + Math.floor(s / DX) % NX] / 12;
    const wet = Math.min(1, Math.max(0, (flow - 4) / 7));
    const stands = fbm(s, z, 160, 4, 301) + 0.35 * wet - 0.25 * R.arid + standBias;
    const sl = Math.min(1, Math.max(0, (slope - 0.02) / 0.1)) * Math.min(1, Math.max(0, (1.18 - slope) / .51));
    const snowLine = 495 - R.cold * 180;
    let d = sl * (1 - R.arid) * Math.min(1, Math.max(0, (stands + 0.05) / 0.25)) * Math.min(1, Math.max(0, (snowLine - 40 - h) / 60));
    const dry=dryness?dryness[y*FX+x]/255:rainShadow(s,z);
    d*=ss(.74,.02,dry);
    // The open bank of the downs is grazed; only the stream hollows
    // carry wood. In the vale the same sheltered flats close into canopy.
    const pasture=folds(s,z);
    const vale=ss(5480,6830,s)*ss(9210,8210,s);
    d=Math.max(d,vale*ss(-.16,.26,stands)*ss(.48,.16,slope)*ss(284,220,h)*.74);
    if(bog>0)d=Math.max(d,bog*(.53+.39*ss(-.32,.21,stands)));
    if(s>14300&&s<15060&&z>0){
      const spring=ss(201,68,springBank(s,z))*ss(.73,.08,dry);
      d=Math.max(d,spring*.87);
    }
    // Only the deep shaded folds carry copses. On the rolling bank,
    // read the shape of the hills rather than a belt of mixed forest.
    d*=1-pasture*(.99-.49*ss(.48,.79,stands));
    // Sheltered toes carry irregular copses, not a uniform sprinkling
    // of isolated trees. Preserve the open shoulders between folds.
    if(pasture>0&&h<347){
      const toe=(sampleField(world.height,s-46,z)+sampleField(world.height,s+46,z)+
        sampleField(world.height,s,z-46)+sampleField(world.height,s,z+46))*.25-h;
      const pocket=ss(.32,3.7,toe)*ss(.5,.19,slope)*ss(347,288,h);
      d=Math.max(d,pasture*pocket*ss(.04,.32,stands+wet*.16)*.43);
    }
    // Keep grazing lawns open. Remnant galleries root at the edge
    // of seasonal cuts and on a few isolated pockets of deeper soil.
    const grass=savanna(s,z);
    if(grass>0){
      const {fringe,apron}=dryWash(s,z);
      const pocket=fbm(s+.33*z,z*.79,207,3,574);
      const nursery=ss(.21,.51,pocket+.27*wet);
      const shelter=ss(-.14,.39,fbm(s-.57*z,z,364,2,821)+.5*pocket);
      const grove=.004+fringe*(.055+.52*shelter)+(.069+.26*apron)*nursery+.066*shelter*wet;
      d=d*(1-grass)+grass*grove*ss(.68,.19,slope);
    }
    // Moist shoulders close into a high forest. Exposed ribs and the
    // deeply incised, unstable banks break it into irregular stands.
    if(vale>0){
      const toe=(sampleField(world.height,s-36,z)+sampleField(world.height,s+36,z)+
        sampleField(world.height,s,z-36)+sampleField(world.height,s,z+36))*.25-h;
      const habitat=stands+.15*ss(-3,4,toe)+.11*wet-.31*ss(.32,.96,slope);
      const thicket=ss(.085,.38,habitat)*ss(1.15,.55,slope)*ss(303,215,h);
      d+=(thicket-d)*vale;
    }
    d*=1-glade(s,z);
    d*=1-cinder(s,z);
    d*=1-openRock(s,z);
    if(z< -486&&s>19376&&s<21268)d*=ss(.59,1,Math.hypot((s-20322)/946,(z+838)/352));
    if(s>80&&s<2820)d*=ss(9,21,h);
    d*=1-.75*marsh;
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
