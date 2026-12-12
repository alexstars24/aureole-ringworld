// Authored destinations. Their footprints, names, ascent and evidence are shared
// between the game and the traveller's atlas. No random collectibles.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { parseWorld } from '../../src/ring/field.ts';
import { layoutPlaces } from '../../src/ring/places.ts';
const world=parseWorld(zlib.inflateSync(fs.readFileSync('src/assets/world.bin')));
const sites=layoutPlaces(world);
fs.writeFileSync('src/assets/places.json',JSON.stringify(sites));
console.log(sites.places.map(p=>`${p.name}: ${p.h.toFixed(1)} m`).join('\n'));
