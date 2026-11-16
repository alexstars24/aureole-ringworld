// Load the baked world (tools/bake/world.ts, tools/bake/places.ts) in the game.
import { parseWorld, type WorldData } from './field.ts';
import worldUrl from '../assets/world.bin?inline';
import placesJson from '../assets/places.json';
export { sampleField, type WorldData } from './field.ts';

export async function loadWorld(): Promise<WorldData> {
  const res = await fetch(worldUrl);
  const stream = res.body!.pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  return parseWorld(raw, placesJson as any);
}
