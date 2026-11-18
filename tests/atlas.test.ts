import { expect, it } from 'vitest';
import { surveyAtlas } from '../tools/bake/atlas.ts';
import { atlasLabel } from '../src/ring/atlas.ts';
import atlas from '../src/assets/atlas.json';

it('measures seam-crossing ridges and inland basins without joining across the rim or into the sea', () => {
  const n=28,h=new Float32Array(n),w=new Float32Array(n).fill(-3),basin=new Uint8Array(n);
  for (const i of [5,6,0,1]) h[i]=310;
  for (const i of [12,13,7]) { h[i]=8; w[i]=11; basin[i]=1; }
  for (const i of [19,20,14]) { h[i]=-2; w[i]=0; } // neighbouring sea is not lake
  const a=surveyAtlas(7,4,4,h,w,basin,new Int32Array(n).fill(-1),Int32Array.from(h,(_,i)=>i),new Float32Array(n),1);
  expect(a.range?.value).toBe(16);expect(a.lake?.value).toBe(48);expect(a.river).toBeNull();
});
it('follows the drainage tree across longitude, stops the wet reach at a dry cell', () => {
  const n=18,h=new Float32Array(n),w=new Float32Array(n).fill(2),r=new Int32Array(n).fill(-1);
  r[11]=6; r[0]=11; r[1]=0; r[2]=1; w[1]=-2;
  const a=surveyAtlas(6,3,4,h,w,new Uint8Array(n),r,Int32Array.from([6,11,0,1,2]),new Float32Array(n).fill(9),5);
  expect(a.river?.metres).toBe(Math.round(4*(3+Math.SQRT2))); expect(a.reach?.metres).toBe(6);
});
it('recognises measured ground instead of assuming the longest range is the highest summit', () => {
  expect(atlasLabel(atlas.summit.s,atlas.summit.z)).toBe('The White Nail');
  expect(atlasLabel(atlas.range.mark.s,atlas.range.mark.z)).toBe('The Red Selvage');
  expect(atlasLabel(atlas.lake.mark.s,atlas.lake.mark.z)).toBe('Needlewater');
  expect(atlasLabel(atlas.reach.from.s,atlas.reach.from.z)).toBe('The Longwater');
});
