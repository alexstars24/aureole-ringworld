// Places to go between the towns (docs/V2_PLAN.md: something worth reaching within a minute or
// two). Chosen from the terrain by rules per kind, deterministic, so every load is the same world:
//   bridge   a builders' span between two mesas, the region's landmark (one)
//   outpost  an old builders' station: travellers' shelter; collected embers are attuned here
//   lookout  a watchtower on a mesa edge, facing the drop
//   camp     a miners' camp at the foot of a rock wall
//   ruin     abandoned cliff dwellings deep in a slot canyon
//   shrine   a pilgrims' stone on a mesa top, far from the edges
// and embers: motes of the builders' light, put where reaching them takes some skill (mesa tops by
// the edge, slot canyons, ledges, the air above a cliff). Pure data; drawn by src/render/places.ts.
// For now only the canyon country has them (the sample region).
import { CIRC, HW } from './const.ts';
import { sampleField, type WorldData } from './field.ts';
import { REGION_LEN } from './regions.ts';
import { mulberry } from './noise.ts';
import type { Village } from './villages.ts';

export type PlaceKind = 'bridge' | 'outpost' | 'lookout' | 'camp' | 'ruin' | 'shrine';
export interface Place {
  id: string; kind: PlaceKind; name: string;
  s: number; z: number; h: number;
  heading: number;              // the way it faces (lookouts: toward the drop; bridge: along its span)
  len?: number; h2?: number;    // bridge: span (m) and the height of the far end
}
export interface Ember { id: string; s: number; z: number; h: number }
export interface Places { places: Place[]; embers: Ember[] }

const NAMES: Record<PlaceKind, string[]> = {
  bridge: ['The Span'],
  outpost: ['Redwater Station', 'Dust Station', 'Lantern Station', 'Ochre Station', 'Kestrel Station', 'Windgap Station'],
  lookout: ["Wren's Watch", 'High Ledge Tower', 'Cinder Watch', 'The Long Look', 'Gull Rock Tower', 'Far Rim Watch'],
  camp: ['Copperfoot Camp', 'Slag Hollow', 'Tinker Wall Camp', 'Rustbank Camp', 'Lowshade Camp'],
  ruin: ['Swallow Rooms', 'The Hollow Stair', 'Old Cleft Houses', 'Quiet Rooms'],
  shrine: ['Stone of the Glass-Menders', 'Pilgrim Stone', 'The Mender Cairn', 'Noon Stone'],
};

const wrapD = (a: number) => { let d = ((a % CIRC) + CIRC) % CIRC; if (d > CIRC / 2) d -= CIRC; return d; };
const dist2 = (a: { s: number; z: number }, s: number, z: number) => Math.hypot(wrapD(a.s - s), a.z - z);

export function layoutPlaces(world: WorldData, villages: Village[], avoid: { s: number; z: number }[] = []): Places {
  const H = (s: number, z: number) => sampleField(world.height, s, z);
  const wet = (s: number, z: number) => sampleField(world.water, s, z) > H(s, z) + 0.1;
  const slope = (s: number, z: number, e = 4) => Math.hypot(H(s + e, z) - H(s - e, z), H(s, z + e) - H(s, z - e)) / (2 * e);
  /** greatest rise / drop at distance r around (s, z), and the direction of each */
  const around = (s: number, z: number, r: number) => {
    const h0 = H(s, z); let rise = -1e9, drop = -1e9, ra = 0, da = 0;
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, d = H(s + Math.cos(a) * r, z + Math.sin(a) * r) - h0; if (d > rise) { rise = d; ra = a; } if (-d > drop) { drop = -d; da = a; } }
    return { rise, drop, ra, da };
  };
  const rnd = mulberry(5150);
  const region = 4, s0 = region * REGION_LEN + 120, s1 = (region + 1) * REGION_LEN - 120;
  const inBand = (z: number) => Math.abs(z) < HW - 90;
  const places: Place[] = [];
  const keepOff = [...villages.map(v => ({ s: v.site.s, z: v.site.z, r: v.site.r * 1.3 })), ...avoid.map(a => ({ ...a, r: 160 }))];
  const clear = (s: number, z: number, gap: number) => keepOff.every(k => dist2(k, s, z) > k.r) && places.every(p => dist2(p, s, z) > gap && (p.kind !== 'bridge' || segDist(p, s, z) > 60));
  const counter: Record<string, number> = {};
  const add = (kind: PlaceKind, s: number, z: number, heading: number, extra: Partial<Place> = {}) => {
    const n = counter[kind] = (counter[kind] ?? 0) + 1;
    places.push({ id: `${kind}-${region}-${n}`, kind, name: NAMES[kind][(n - 1) % NAMES[kind].length], s, z, h: H(s, z), heading, ...extra });
  };
  // candidate grid over the region, shuffled once
  const cand: [number, number][] = [];
  for (let s = s0; s < s1; s += 14) for (let z = -HW + 100; z < HW - 100; z += 14) cand.push([s + (rnd() - 0.5) * 10, z + (rnd() - 0.5) * 10]);
  for (let k = cand.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [cand[k], cand[j]] = [cand[j], cand[k]]; }

  // ---- the landmark: a span between two mesa tops across a deep gap ----
  {
    let best = -1, bp: Place | null = null;
    for (let c = 0; c < cand.length && c < 12000; c += 2) {
      const [sa, za] = cand[c];
      if (slope(sa, za) > 0.2 || wet(sa, za)) continue;
      const ha = H(sa, za), A = around(sa, za, 24); if (A.drop < 45) continue;
      for (let k = -2; k <= 2; k++) {
        const a = A.da + k * 0.18;
        for (let L = 110; L <= 300; L += 20) {
          const sb = sa + Math.cos(a) * L, zb = za + Math.sin(a) * L;
          if (!inBand(zb) || !inBand(za) || sb < s0 || sb > s1) break;
          const hb = H(sb, zb); if (Math.abs(hb - ha) > 14 || slope(sb, zb) > 0.2) continue;
          // the gap: most of the span lies far below both ends, and the ends are at the rims
          let low = 0, deep = 1e9;
          for (let t = 0.05; t < 0.96; t += 0.05) { const hh = H(sa + Math.cos(a) * L * t, za + Math.sin(a) * L * t), d = Math.min(ha, hb) - hh; if (d > 40) low++; deep = Math.min(deep, Math.max(0, d)); }
          const hNear = H(sa + Math.cos(a) * 20, za + Math.sin(a) * 20), hFar = H(sb - Math.cos(a) * 20, zb - Math.sin(a) * 20);
          if (low < 14 || ha - hNear < 25 || hb - hFar < 25) continue;
          const midDepth = Math.min(ha, hb) - H((sa + sb) / 2, (za + zb) / 2);
          const sc = midDepth * Math.sqrt(L) * (1 - Math.abs(za + zb) / 2 / HW * 0.5);
          if (sc > best && keepOff.every(q => dist2(q, sa, za) > q.r && dist2(q, sb, zb) > q.r)) { best = sc; bp = { id: `bridge-${region}-1`, kind: 'bridge', name: NAMES.bridge[0], s: sa, z: za, h: ha, heading: a, len: L, h2: hb }; }
        }
      }
    }
    if (bp) places.push(bp);
  }

  // ---- outposts: spread over the region (farthest-point), on firm ground with a view ----
  {
    const want = Math.round((s1 - s0) / 760);
    for (let n = 0; n < want; n++) {
      let best = -1e9, bs = 0, bz = 0;
      for (let c = 0; c < cand.length; c += 3) {
        const [s, z] = cand[c];
        if (!inBand(z) || wet(s, z) || slope(s, z, 6) > 0.12 || !clear(s, z, 200)) continue;
        const outs = places.filter(p => p.kind === 'outpost');
        const far = Math.min(...[...outs.map(p => dist2(p, s, z)), ...keepOff.map(k => dist2(k, s, z) + 300), 2000]);
        const sc = far + Math.min(60, around(s, z, 30).drop) * 2 - Math.abs(z) * 0.1;
        if (sc > best) { best = sc; bs = s; bz = z; }
      }
      if (best > -1e9) add('outpost', bs, bz, Math.atan2(-bz, 1));
    }
  }

  // ---- the smaller places, by their rules ----
  const pick = (kind: PlaceKind, count: number, gap: number, test: (s: number, z: number) => number | null, face: (s: number, z: number) => number) => {
    const scored: [number, number, number][] = [];
    for (const [s, z] of cand) { if (!inBand(z) || wet(s, z)) continue; const sc = test(s, z); if (sc !== null) scored.push([sc + rnd() * 10, s, z]); }
    scored.sort((a, b) => b[0] - a[0]);
    let got = 0;
    for (const [, s, z] of scored) { if (got >= count) break; if (!clear(s, z, gap)) continue; add(kind, s, z, face(s, z)); got++; }
  };
  pick('ruin', 3, 300, (s, z) => {
    if (slope(s, z, 3) > 0.6) return null;   // slot floors climb
    const h0 = H(s, z); let best = 0;
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI; const l = H(s + Math.cos(a) * 9, z + Math.sin(a) * 9) - h0, r = H(s - Math.cos(a) * 9, z - Math.sin(a) * 9) - h0; best = Math.max(best, Math.min(l, r)); }
    return best > 15 ? best : null;
  }, (s, z) => { const h0 = H(s, z); let bestA = 0, bestV = 1e9; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI; const v = H(s + Math.cos(a) * 12, z + Math.sin(a) * 12) + H(s - Math.cos(a) * 12, z - Math.sin(a) * 12) - 2 * h0; if (v < bestV) { bestV = v; bestA = a; } } return bestA; });
  pick('shrine', 3, 350, (s, z) => { if (slope(s, z, 6) > 0.1) return null; const A = around(s, z, 40); return A.drop < 12 && H(s, z) > 140 ? H(s, z) : null; }, () => rnd() * Math.PI * 2);
  pick('camp', 4, 300, (s, z) => { if (slope(s, z, 4) > 0.2) return null; const A = around(s, z, 30); return A.rise > 35 && around(s, z, 14).drop < 8 ? A.rise : null; }, (s, z) => around(s, z, 30).ra + Math.PI);
  pick('lookout', 4, 350, (s, z) => { if (slope(s, z, 3) > 0.15) return null; const A = around(s, z, 16); return A.drop > 45 ? A.drop : null; }, (s, z) => around(s, z, 16).da);
  // ---- embers ----
  const embers: Ember[] = [];
  const free = (s: number, z: number, gap: number) => embers.every(e => dist2(e, s, z) > gap) && keepOff.every(k => dist2(k, s, z) > k.r * 0.6);
  const putE = (s: number, z: number, h: number) => embers.push({ id: `e-${region}-${embers.length + 1}`, s, z, h });
  const sow = (count: number, gap: number, test: (s: number, z: number) => number | null) => {
    let got = 0;
    for (const [s, z] of cand) { if (got >= count) break; if (!inBand(z) || wet(s, z) || !free(s, z, gap)) continue; const h = test(s, z); if (h === null) continue; putE(s, z, h); got++; }
  };
  // on a mesa top right by the edge
  sow(18, 70, (s, z) => slope(s, z, 2) < 0.2 && around(s, z, 8).drop > 40 ? H(s, z) + 1.1 : null);
  // deep in a slot canyon
  sow(14, 70, (s, z) => { const h0 = H(s, z); for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI; if (Math.min(H(s + Math.cos(a) * 9, z + Math.sin(a) * 9), H(s - Math.cos(a) * 9, z - Math.sin(a) * 9)) - h0 > 18) return h0 + 1.1; } return null; });
  // on a ledge: a small flat step with rock above and below
  sow(12, 70, (s, z) => { if (slope(s, z, 2) > 0.25) return null; const A = around(s, z, 10); return A.rise > 20 && A.drop > 20 ? H(s, z) + 1.1 : null; });
  // in the air off a cliff edge, a glide or a flight away
  for (const [s, z] of cand) {
    if (embers.length >= 54 + 10) break;
    if (!inBand(z) || slope(s, z, 2) > 0.2) continue;
    const A = around(s, z, 14); if (A.drop < 50) continue;
    const so = s + Math.cos(A.da) * 28, zo = z + Math.sin(A.da) * 28;
    if (!inBand(zo) || !free(so, zo, 90)) continue;
    putE(so, zo, H(s, z) + 6 + rnd() * 10);
  }
  // a trail of three toward every place except the outposts
  for (const p of places) {
    if (p.kind === 'outpost') continue;
    const a = p.heading + Math.PI + (rnd() - 0.5);
    for (let k = 1; k <= 3; k++) {
      const s = p.s + Math.cos(a) * (14 + k * 16), z = p.z + Math.sin(a) * (14 + k * 16);
      if (inBand(z) && !wet(s, z) && free(s, z, 10)) putE(s, z, H(s, z) + 1.1);
    }
  }
  return { places, embers };
}

/** distance from (s, z) to a bridge's centre line */
function segDist(p: Place, s: number, z: number) {
  const L = p.len ?? 0, ux = Math.cos(p.heading), uz = Math.sin(p.heading);
  const ds = wrapD(s - p.s), dz = z - p.z, t = Math.max(0, Math.min(L, ds * ux + dz * uz));
  return Math.hypot(ds - ux * t, dz - uz * t);
}

/** Where a place gives the outsider something to stand on (the bridge deck, the lookout platform),
 *  the height there, if the body at height h is at or above it; otherwise -Infinity. */
export function standOn(places: Place[], s: number, z: number, h: number) {
  let g = -Infinity;
  for (const p of places) {
    const ds = wrapD(s - p.s), dz = z - p.z;
    if (p.kind === 'bridge') {
      const L = p.len!, ux = Math.cos(p.heading), uz = Math.sin(p.heading);
      if (Math.abs(ds) > L + 10 || Math.abs(dz) > L + 10) continue;
      const t = ds * ux + dz * uz, x = -ds * uz + dz * ux;
      if (t < -4 || t > L + 4 || Math.abs(x) > DECK / 2) continue;
      const y = deckY(p, t);
      if (h >= y - 1.2) g = Math.max(g, y);
    } else if (p.kind === 'lookout') {
      if (Math.abs(ds) > 4 || Math.abs(dz) > 4) continue;
      const y = p.h + TOWER;
      if (Math.hypot(ds, dz) < 2.4 && h >= y - 1.2) g = Math.max(g, y);
    }
  }
  return g;
}
export const DECK = 7, TOWER = 9;
/** the bridge's parapets: a body on the deck stays between them */
export function keepOnDeck(places: Place[], s: number, z: number, h: number, r: number): [number, number] {
  for (const p of places) {
    if (p.kind !== 'bridge') continue;
    const L = p.len!, ux = Math.cos(p.heading), uz = Math.sin(p.heading), ds = wrapD(s - p.s), dz = z - p.z;
    const t = ds * ux + dz * uz, x = -ds * uz + dz * ux, lim = DECK / 2 - 0.4 - r;
    if (t < 0 || t > L || Math.abs(x) > DECK / 2 + 0.6 || h < deckY(p, t) - 0.5 || h > deckY(p, t) + 1.1 || Math.abs(x) <= lim) continue;
    const xc = Math.sign(x) * lim;
    s = p.s + ux * t - uz * xc; z = p.z + uz * t + ux * xc;
  }
  return [s, z];
}
/** the deck's walking height at distance t along a bridge: level with each rim, a slight rise in the middle */
export function deckY(p: Place, t: number) {
  const L = p.len!, u = Math.max(0, Math.min(1, t / L));
  return p.h + 1.0 + (p.h2! - p.h) * u + Math.sin(u * Math.PI) * Math.min(6, L * 0.02);
}
