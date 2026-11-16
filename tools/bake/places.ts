// Offline: the places between the towns and the embers (src/ring/places.ts), chosen from the
// baked world, into src/assets/places.json (the game would spend seconds on it at load).
// Run after tools/bake/world.ts: node tools/bake/places.ts
import fs from 'node:fs';
import zlib from 'node:zlib';
import { parseWorld } from '../../src/ring/field.ts';
import { layoutVillages } from '../../src/ring/villages.ts';
import { layoutAnchors } from '../../src/ring/anchors.ts';
import { layoutPlaces } from '../../src/ring/places.ts';

const t0 = Date.now();
const world = parseWorld(new Uint8Array(zlib.inflateSync(fs.readFileSync('src/assets/world.bin'))));
const villages = layoutVillages(world);
const anchors = layoutAnchors(world, villages);
const P = layoutPlaces(world, villages, anchors);
const round = (o: any) => JSON.parse(JSON.stringify(o, (_, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v));
fs.writeFileSync('src/assets/places.json', JSON.stringify(round(P)));
for (const p of P.places) console.log(p.kind.padEnd(8), p.name.padEnd(28), p.s.toFixed(0).padStart(6), p.z.toFixed(0).padStart(6), p.h.toFixed(0).padStart(4), p.len ? `span ${p.len} m` : '');
console.log(P.places.length, 'places,', P.embers.length, 'embers in', Date.now() - t0, 'ms');
