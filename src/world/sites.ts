// World content: settlements, relics and their lore, placed deterministically
// from a survey of the terrain so the ring is identical on every visit.
// A line-for-line port of v1's 55_world.js; the random stream must not change.
import { CIRC, HW, HWALL, TWALL, TH } from './const';
import { terrain, climate, gn, height, sstep, wrapS, newSample } from './terrain';
import { ringToWorld, ringDist } from './ring';
import type { V3 } from '../math/vec';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export interface Sample { s: number; z: number; h: number; slope: number; T: number; Mo: number; c: number; M: number; rnd: number }
export interface Town { kind: 'town'; id: string; name: string; s: number; z: number; h: number; r: number; pop: number; T: number; Mo: number; coastal: boolean; world: V3; lore: string; found: boolean }
export type SiteKind = 'spire' | 'gate' | 'wreck' | 'obs' | 'keel' | 'hub';
export interface Site { kind: SiteKind; id: string; name: string; lore: string; s: number; z: number; h: number; hover?: number; yaw?: number; world: V3; found: boolean }

export const WORLD = {
  towns: [] as Town[],
  sites: [] as Site[],
  samples: [] as Sample[],
  /** Settlement density map: R = built-up area, G = farmland. TW x THt texels, wraps in s. */
  TW: 8192, THt: 256, townTex: new Uint8Array(0),
};

function makeName(r: () => number) {
  const a = ['Al', 'Bre', 'Ca', 'Dor', 'El', 'Fa', 'Gal', 'Hes', 'Il', 'Jo', 'Ka', 'Lu', 'Mer', 'Na', 'Or', 'Pe', 'Qui', 'Ro', 'Sa', 'Tor', 'Ul', 'Va', 'Wen', 'Ys', 'Ze', 'Am', 'Bel', 'Cor', 'Dra', 'Est'];
  const b = ['an', 'ra', 'li', 'do', 'ven', 'mar', 'the', 'sa', 'ri', 'len', 'no', 'vi', 'ka', 'ru', 'me', ''];
  const c = ['a', 'is', 'or', 'eth', 'ia', 'on', 'ar', 'el', 'um', 'ay', 'os', 'en', 'holm', 'mouth', 'reach', 'stead'];
  let n = a[(r() * a.length) | 0] + b[(r() * b.length) | 0] + c[(r() * c.length) | 0];
  if (r() < 0.16) n = ['Port ', 'New ', 'Saint ', 'Fort ', 'Low '][(r() * 5) | 0] + n;
  return n;
}

export function worldInit(maxTex = 8192) {
  WORLD.towns = []; WORLD.sites = [];
  WORLD.TW = Math.min(16384, maxTex || 8192);
  const r = rng(90210), o = newSample();
  // survey the surface on a coarse grid
  const samples: Sample[] = [];
  for (let s = 0; s < CIRC; s += 12000) for (let z = -HW + 14000; z <= HW - 14000; z += 9000) {
    const ss = s + (r() - 0.5) * 6000, zz = z + (r() - 0.5) * 5000;
    terrain(ss, zz, 12, o);
    const cl = climate(ss, zz, o.c);
    samples.push({ s: ss, z: zz, h: o.h, slope: Math.hypot(o.gx, o.gz), T: cl[0] - Math.max(o.h, 0) / 8000, Mo: cl[1], c: o.c, M: o.M, rnd: r() });
  }
  WORLD.samples = samples;
  // settlements: flat, temperate, preferably coastal
  const cand = samples.filter(p => p.h > 6 && p.h < 900 && p.slope < 0.09 && p.T > 0.14 && p.T < 0.92)
    .map(p => ({ p, score: (p.c < 0.22 ? 1.2 : 0.5) + (p.T > 0.3 && p.T < 0.7 ? 0.5 : 0) + (p.Mo > 0.3 ? 0.3 : 0) - p.slope * 5 + p.rnd * 0.9 }))
    .sort((a, b) => b.score - a.score);
  const names = new Set<string>();
  const towns: Omit<Town, 'id' | 'world' | 'lore' | 'found'>[] = [];
  for (const c of cand) {
    if (towns.length >= 84) break;
    if (towns.some(t => ringDist(t.s, t.z, c.p.s, c.p.z) < 62000)) continue;
    let name; do { name = makeName(r); } while (names.has(name)); names.add(name);
    const big = towns.length < 12;
    towns.push({ kind: 'town', name, s: c.p.s, z: c.p.z, h: c.p.h, r: big ? 5200 + r() * 3200 : 1700 + r() * 2600, pop: 0, T: c.p.T, Mo: c.p.Mo, coastal: c.p.c < 0.22 });
  }
  // density map
  const TW = WORLD.TW, THt = WORLD.THt, tex = WORLD.townTex = new Uint8Array(TW * THt * 2);
  const px = CIRC / TW, pz = 2 * HW / THt;
  for (const t of towns) {
    const rf = Math.min(26000, t.r * 4.2 + 5000);
    const rx = Math.ceil(rf * 1.25 / px), rz = Math.ceil(rf * 1.25 / pz);
    const cx = Math.floor(t.s / px), cz = Math.floor((t.z + HW) / pz);
    for (let j = -rz; j <= rz; j++) for (let i = -rx; i <= rx; i++) {
      const tz = cz + j; if (tz < 0 || tz >= THt) continue;
      const tx = ((cx + i) % TW + TW) % TW;
      const s = (tx + 0.5) * px, z = -HW + (tz + 0.5) * pz;
      const d = ringDist(s, z, t.s, t.z);
      const n = gn(6, 50, s, z)[0] * 0.9 + gn(7, 50, s, z)[0] * 0.6;
      const k = (tz * TW + tx) * 2;
      const fe = rf * (1 + 0.8 * n);
      const f = Math.max(0, 1 - (d / fe) * (d / fe));
      if (f > 0) tex[k + 1] = Math.max(tex[k + 1], Math.round(Math.pow(f, 0.6) * 255));
      const reff = t.r * (1 + n);
      let u = Math.max(0, 1 - (d / reff) * (d / reff)); if (u <= 0) continue;
      u = Math.pow(u, 0.8);
      terrain(s, z, 10, o);
      u *= sstep(1.5, 8, o.h) * (1 - sstep(0.16, 0.38, Math.hypot(o.gx, o.gz))) * (1 - sstep(0.7, 0.85, o.riv));
      tex[k] = Math.max(tex[k], Math.round(u * 255));
    }
    t.pop = Math.round(Math.pow(t.r / 1000, 2.3) * 2100 / 100) * 100;
  }
  // relics
  const taken: Sample[] = [];
  const pick = (score: (p: Sample) => number, minSep: number) => {
    let best: Sample | null = null, bs = -1e9;
    for (; !best; minSep *= 0.6) {
      for (const p of samples) {
        const sc = score(p); if (sc <= bs) continue;
        if (taken.some(q => ringDist(q.s, q.z, p.s, p.z) < minSep)) continue;
        if (towns.some(t => ringDist(t.s, t.z, p.s, p.z) < 15000)) continue;
        bs = sc; best = p;
      }
    }
    taken.push(best!); return best!;
  };
  const sites: Omit<Site, 'id' | 'world'>[] & { world?: V3 }[] = [];
  const add = (kind: SiteKind, name: string, lore: string, p: Sample, extra?: Partial<Site>) => {
    const hh = Math.max(0, height(p.s, p.z));
    sites.push(Object.assign({ kind, name, lore, s: p.s, z: p.z, h: hh, found: false }, extra || {}));
  };
  const land = (p: Sample) => p.h > 30 ? 0 : -1e6;
  add('spire', 'The Tall Witness', 'A spire on the highest ground of the ring. Whatever it was built to watch for, it is still watching.', pick(p => p.h + (p.slope < 0.5 ? 0 : -800), 0));
  add('spire', 'Sunward Needle', 'It stands in the hottest country on the ring, and its shadow sweeps the sand like the hand of a clock.', pick(p => land(p) + p.T * 3000 - p.Mo * 2500 - p.slope * 3000, 330000));
  add('spire', 'Frostmark', 'Half buried in the ice of the cold rim. The snow has never settled on its faces.', pick(p => land(p) - p.T * 4000 - p.slope * 2000 - Math.abs(p.h - 600), 330000));
  add('spire', 'Greenspire', 'The forest has grown right up to its base and stopped, as if out of politeness.', pick(p => land(p) + p.Mo * 3000 - Math.abs(p.T - 0.72) * 5000 - p.slope * 3000, 330000));
  add('spire', "The Mariner's Pin", 'Sailors on the inland seas steer by it. None of them can say who raised it.', pick(p => (p.h > 5 && p.h < 300 ? 0 : -1e6) - Math.abs(p.c - 0.04) * 20000 - p.slope * 3000 + p.rnd * 300, 330000));
  const gateNames: [string, string][] = [['Halcyon Gate', 'It hangs above the water without support. The air inside the ring tastes faintly of metal.'],
    ['Gate of Reeds', 'It turns once for every turn of the sky. Passing through it, instruments briefly read zero.'],
    ['The Lantern Gate', 'At night its rim glows amber, bright enough to read by from the valley floor.'],
    ['Gate of Echoes', 'Sound returns from it a moment early. The townsfolk nearby no longer find this strange.'],
    ['The Quiet Gate', 'Every gate hums. This one listens.']];
  const gateScore: ((p: Sample) => number)[] = [p => (p.h < -50 ? 0 : -1e6) - Math.abs(p.c + 0.1) * 8000 + p.rnd * 400, p => land(p) + p.M * 3000 - Math.abs(p.h - 900) * 2, p => land(p) - p.slope * 5000 + p.Mo * 800 + p.rnd * 600,
    p => land(p) + p.T * 2000 - p.Mo * 2000 + p.rnd * 800, p => -p.T * 3000 + p.rnd * 500 + (p.h < 0 ? 300 : 0)];
  for (let i = 0; i < 5; i++) { const p = pick(gateScore[i], 300000); add('gate', gateNames[i][0], gateNames[i][1], p, { hover: 900 + i * 260, yaw: p.rnd * Math.PI }); }
  add('wreck', 'The Long Fall', 'A ship older than the settlements came down here hard. Its hull is still warm to the touch.', pick(p => land(p) - p.slope * 6000 - Math.abs(p.T - 0.45) * 1500 - p.Mo * 1200 + p.rnd * 500, 250000));
  // fixed structures
  const sObs = wrapS(taken[0].s + CIRC * 0.37);
  sites.push({ kind: 'obs', name: 'Rimwatch Observatory', lore: 'A tower on the sunward wall, pointed forever at Erebus. Its logbook has four hundred thousand entries, all of them the same.', s: sObs, z: HW + TWALL * 0.5, h: HWALL, found: false });
  sites.push({ kind: 'keel', name: 'The Keel Array', lore: 'Antennae a league long, hanging from the underside into the dark. They are tuned to something below hearing.', s: wrapS(sObs + CIRC * 0.31), z: 9000, h: -TH, found: false });
  sites.push({ kind: 'hub', name: 'The Still Point', lore: 'The hub at the centre of the ring, where nothing has weight. Everything the builders made turns around it.', s: 0, z: 0, h: 0, world: [0, 0, 0], found: false } as Omit<Site, 'id'>);
  WORLD.sites = sites.map((st, i) => Object.assign(st, { id: 'r' + i, world: (st as Site).world || ringToWorld(st.s, st.z, st.h + (st.hover || 0)) }) as Site);
  WORLD.towns = towns.map((t, i) => Object.assign(t, { id: 't' + i, found: false, world: ringToWorld(t.s, t.z, Math.max(t.h, 0)), lore: '' }) as Town);
  for (const t of WORLD.towns) t.lore = townLore(t, r);
}

function townLore(t: Town, r: () => number) {
  const size = t.r > 5000 ? 'A city' : (t.r > 3000 ? 'A market town' : 'A small settlement');
  const where = t.coastal ? ['on the shore of an inland sea', 'at a river mouth', 'around a sheltered harbour'][(r() * 3) | 0]
    : (t.T < 0.3 ? ['in the cold uplands', 'under the shadow of the rim'][(r() * 2) | 0] : (t.Mo < 0.33 ? ['at the edge of the dry country', 'around a deep well'][(r() * 2) | 0] : ['among farmland', 'in rolling hill country', 'on an old trade road'][(r() * 3) | 0]));
  const note = ['Its people set their clocks by the edge of the ring’s shadow.', 'Children here learn early that the horizon goes up.', 'On clear nights the far side of the ring is bright enough to cast shadows.',
    'The harvest festival is held at the turning of the dark.', 'Nobody here has seen a sunset that touched the ground.', 'Its oldest map shows the whole world as a single strip of paper, joined at the ends.',
    'The lamps are lit when Erebus slips behind the arch.', 'Its fishermen navigate by the lights of towns overhead.'][(r() * 8) | 0];
  return size + ' ' + where + ', home to about ' + t.pop.toLocaleString('en-US') + '. ' + note;
}

/** Bilinear sample of the settlement density map (channel 0 built-up, 1 farmland). */
export function townU(s: number, z: number, ch = 0) {
  const TW = WORLD.TW, THt = WORLD.THt, tex = WORLD.townTex;
  const u = wrapS(s) / CIRC * TW - 0.5, v = (z + HW) / (2 * HW) * THt - 0.5;
  const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
  const g = (x: number, y: number) => (y < 0 || y >= THt) ? 0 : tex[(y * TW + ((x % TW) + TW) % TW) * 2 + ch];
  return ((g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy) / 255;
}
