import { CIRC, HW } from './const.ts';
import { type WorldData, sampleField } from './field.ts';
import { hash, mulberry, gnoise } from './noise.ts';
import { cinder } from './habitats.ts';
import { rainShadow } from './rain-shadow.ts';
import { regionBlend } from './regions.ts';

// Pasture, clearing, dry reed bank, sheltered canyon bench. No regional hard exclusions.
const share = [0.21, 0.43, 0.24, 0.44, 0.19, 0.25, 0.24, 0.26];
export function grazing(world: WorldData, forest: (s: number, z: number) => number, allow: (s: number, z: number) => boolean) {
  const H = (s: number, z: number) => sampleField(world.height, s, z);
  const safe = (s: number, z: number) => {
    const h = H(s, z);
    if (Math.abs(z) > HW - 45 || sampleField(world.water, s, z) >= h - 0.55 || h > 407 || cinder(s,z)>.55 || rainShadow(s,z)>.54 || !allow(s, z) || forest(s, z) > 0.33) return false;
    if (Math.max(Math.abs(H(s+4,z)-h), Math.abs(H(s-4,z)-h), Math.abs(H(s,z+4)-h), Math.abs(H(s,z-4)-h)) > 1.35) return false;
    return true;
  };
  const grounds = [];
  for (let cx = 0; cx < CIRC / 250; cx++) for (let cy = 0; cy < Math.ceil(2*HW/250); cy++) {
    const seed = hash(cx, cy, 1202), r = mulberry(seed), mid = (cx + 0.5) * 250, across = (cy + 0.5) * 250 - HW;
    const { a,b,t } = regionBlend(mid);
    const patch = 0.96 + 0.85 * gnoise(mid / 750, across / 750, CIRC / 750, 912);
    if (r() >= (share[a] * (1-t) + share[b] * t) * patch) continue;
    for (let k = 0; k < 5; k++) {
      const s = (cx + r()) * 250, z = (cy + r()) * 250 - HW;
      if (!safe(s,z)) continue;
      // Leave room for the whole herd's daytime range around an outpost or ruin.
      if (world.places.some(p => Math.abs(s-p.s)<55 && Math.abs(z-p.z)<55)) continue;
      grounds.push({ s,z, seed, n: 2 + Math.floor(11 * r() ** 1.6) }); break;
    }
  }
  return { grounds, safe };
}
