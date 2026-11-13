// Assemble WGSL modules. World constants are generated from src/world/const.ts
// so the CPU and GPU can never disagree about them.
import * as C from '../world/const';
import common from './common.wgsl?raw';
import terrain from './terrain.wgsl?raw';
import shadow from './shadow.wgsl?raw';
import sky from './sky.wgsl?raw';
import terrainPass from './terrain_pass.wgsl?raw';
import hullPass from './hull_pass.wgsl?raw';
import composite from './composite.wgsl?raw';
import post from './post.wgsl?raw';

const f = (x: number) => { const s = String(x); return /[.e]/.test(s) ? s : s + '.0'; };
const header = `
const RR: f32 = ${f(C.R)};
const CIRC: f32 = ${f(C.CIRC)};
const HW: f32 = ${f(C.HW)};
const HWALL: f32 = ${f(C.HWALL)};
const TWALL: f32 = ${f(C.TWALL)};
const TH: f32 = ${f(C.TH)};
const L0: f32 = ${f(C.L0)};
const NOCT: i32 = ${C.NOCT};
const NC0: i32 = ${C.NC0};
const HCLOUD: f32 = ${f(C.HCLOUD)};
const HATM: f32 = ${f(C.HATM)};
const GRIDF: f32 = ${f(C.GRID)};
const HULLDTH: f32 = ${f(2 * Math.PI / C.HULLSEG)};
const PI: f32 = 3.14159265358979;
`;
const base = header + common;
export const WGSL = {
  terrain: base + terrain + shadow + terrainPass,
  hull: base + shadow + hullPass,
  composite: base + shadow + sky + composite,
  post: base + post,
  /** compute entry used by the GPU-vs-CPU terrain self-test */
  terrainProbe: base + terrain + `
struct Probe { dp: vec2f, oc: f32, pad: f32 }
@group(1) @binding(0) var<storage, read> probes: array<Probe>;
@group(1) @binding(1) var<storage, read_write> outv: array<vec4f>;
@compute @workgroup_size(64)
fn probe(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&probes)) { return; }
  let p = probes[id.x];
  let s = terrainAt(p.dp, p.oc);
  outv[id.x] = vec4f(s.h, s.g, s.c);
}`,
};
