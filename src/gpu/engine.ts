// WebGPU renderer. Milestone 1: terrain tiles, hull, sky/atmosphere composite,
// bloom, eye adaptation and tone map, with reversed-Z depth32float.
import { WGSL } from '../shaders';
import { R, HW, HWALL, TWALL, TH, GRID, HULLSEG, SUN_ELEV, NOCT, CIRC } from '../world/const';
import { WORLD } from '../world/sites';
import { v3, type V3 } from '../math/vec';
import { frameSetup, selectTiles, MAX_TILES, type Camera, type FrameState } from './frame';

const NEAR = 0.1;
const HDR: GPUTextureFormat = 'rgba16float';
const FRAME_FLOATS = 272;

export interface Engine {
  device: GPUDevice; adapterInfo: string; F: FrameState | null;
  w: number; h: number; tileCount: number;
  gpuMs: number; maxTex: number;
  /** milliseconds per pass group, averaged over 20 frames */
  gpuPass: { scene: number; composite: number; bloom: number; tone: number };
  resize(w: number, h: number): void;
  render(cam: Camera, skyAngle: number, time: number, dt: number, fade: number): FrameState;
  resetExposure(): void;
  probeTerrain(dps: Float32Array, ocs: Float32Array, cam: Camera): Promise<Float32Array>;
  errors: string[];
  /** debug: skip passes to attribute cost */
  skip: { hull?: boolean; terrain?: boolean; comp?: boolean; post?: boolean };
}

/** prepare(maxTex) runs once the device limits are known and must build the world (the town map is uploaded here). */
export async function createEngine(canvas: HTMLCanvasElement, prepare: (maxTex: number) => void): Promise<Engine> {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('no-webgpu');
  const maxTex = Math.min(16384, adapter.limits.maxTextureDimension2D);
  const hasTs = adapter.features.has('timestamp-query');
  const device = await adapter.requestDevice({
    requiredFeatures: hasTs ? ['timestamp-query'] : [],
    requiredLimits: { maxTextureDimension2D: maxTex },
  });
  const errors: string[] = [];
  prepare(maxTex);
  device.addEventListener('uncapturederror', (e) => { const m = (e as GPUUncapturedErrorEvent).error.message; errors.push(m); console.error(m); });
  const info = adapter.info;
  const adapterInfo = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(' ');
  const ctx = canvas.getContext('webgpu')!;
  const canvasFormat = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format: canvasFormat, alphaMode: 'opaque' });

  // ---- shader modules, with compile diagnostics ----
  const mod = async (code: string, label: string) => {
    const m = device.createShaderModule({ code, label });
    const ci = await m.getCompilationInfo();
    for (const msg of ci.messages) if (msg.type === 'error') {
      const line = code.split('\n')[msg.lineNum - 1] || '';
      const e = `${label}:${msg.lineNum}:${msg.linePos} ${msg.message}\n  ${line.trim()}`;
      errors.push(e); console.error(e);
    }
    return m;
  };
  const [mTerrain, mHull, mComp, mPost] = await Promise.all([
    mod(WGSL.terrain, 'terrain'), mod(WGSL.hull, 'hull'), mod(WGSL.composite, 'composite'), mod(WGSL.post, 'post')]);

  // ---- layouts ----
  const VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE;
  const frameBGL = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: { type: 'uniform' } }] });
  const terrainBGL = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } }] });
  const compBGL = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } }] });
  const postBGL = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
    { binding: 3, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
    { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } }] });
  const pl = (b: GPUBindGroupLayout) => device.createPipelineLayout({ bindGroupLayouts: [frameBGL, b] });

  const depthState: GPUDepthStencilState = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' };
  const pTerrain = device.createRenderPipeline({
    label: 'terrain', layout: pl(terrainBGL),
    vertex: { module: mTerrain, entryPoint: 'vs', buffers: [
      { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] },
      { arrayStride: 16, stepMode: 'instance', attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x4' }] }] },
    fragment: { module: mTerrain, entryPoint: 'fs', targets: [{ format: HDR }] },
    primitive: { topology: 'triangle-list' }, depthStencil: depthState,
  });
  const pHull = device.createRenderPipeline({
    label: 'hull', layout: pl(device.createBindGroupLayout({ entries: [] })),
    vertex: { module: mHull, entryPoint: 'vs', buffers: [{ arrayStride: 16, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x4' }] }] },
    fragment: { module: mHull, entryPoint: 'fs', targets: [{ format: HDR }] },
    primitive: { topology: 'triangle-list' }, depthStencil: depthState,
  });
  const pComp = device.createRenderPipeline({
    label: 'composite', layout: pl(compBGL),
    vertex: { module: mComp, entryPoint: 'vsQuad' }, fragment: { module: mComp, entryPoint: 'fs', targets: [{ format: HDR }] },
  });
  const postPipe = (entry: string, format: GPUTextureFormat) => device.createRenderPipeline({
    label: entry, layout: pl(postBGL),
    vertex: { module: mPost, entryPoint: 'vsQuad' }, fragment: { module: mPost, entryPoint: entry, targets: [{ format }] },
  });
  const pDown = postPipe('fsDown', HDR), pUp = postPipe('fsUp', HDR), pAdapt = postPipe('fsAdapt', HDR), pTone = postPipe('fsTone', canvasFormat);

  // ---- static geometry ----
  const buf = (data: ArrayBufferView, usage: number) => {
    const b = device.createBuffer({ size: (data.byteLength + 3) & ~3, usage: usage | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(b, 0, data.buffer, data.byteOffset, data.byteLength); return b;
  };
  // terrain tile grid with a skirt
  let tileVB: GPUBuffer, tileIB: GPUBuffer, tileIdxN: number;
  {
    const N = GRID, V = N + 1, verts: number[] = [], idx: number[] = [];
    for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) verts.push(x, y, 0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * V + x; idx.push(a, a + 1, a + V, a + 1, a + V + 1, a + V); }
    const edge = (fn: (i: number) => [number, number]) => {
      const base = verts.length / 3;
      for (let i = 0; i < V; i++) { const [x, y] = fn(i); verts.push(x, y, 1); }
      for (let i = 0; i < N; i++) { const [x0, y0] = fn(i), [x1, y1] = fn(i + 1); const a = y0 * V + x0, b = y1 * V + x1; idx.push(a, b, base + i, b, base + i + 1, base + i); }
    };
    edge(i => [i, 0]); edge(i => [i, N]); edge(i => [0, i]); edge(i => [N, i]);
    tileVB = buf(new Float32Array(verts), GPUBufferUsage.VERTEX);
    tileIB = buf(new Uint16Array(idx.length % 2 ? [...idx, 0] : idx), GPUBufferUsage.INDEX); tileIdxN = idx.length;
  }
  const tileData = new Float32Array(4 * MAX_TILES);
  const tileInst = device.createBuffer({ size: tileData.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  // hull: profile swept around the ring
  const profZ = [-HW, -HW, -HW - TWALL, -HW - TWALL, HW + TWALL, HW + TWALL, HW, HW];
  const profH = [0, HWALL, HWALL, -TH, -TH, HWALL, HWALL, 0];
  let hullVB: GPUBuffer, hullIB: GPUBuffer, hullIdxN: number;
  {
    const verts: number[] = [], idx: number[] = [];
    for (let f = 0; f < 7; f++) {
      const base = verts.length / 4;
      for (let j = 0; j <= HULLSEG; j++) verts.push(j, f, f, 0, j, f + 1, f, 0);
      for (let j = 0; j < HULLSEG; j++) { const a = base + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    hullVB = buf(new Float32Array(verts), GPUBufferUsage.VERTEX);
    hullIB = buf(new Uint16Array(idx), GPUBufferUsage.INDEX); hullIdxN = idx.length;
  }

  // ---- world textures ----
  const townTex = device.createTexture({ size: [WORLD.TW, WORLD.THt], format: 'rg8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: townTex }, WORLD.townTex, { bytesPerRow: WORLD.TW * 2 }, [WORLD.TW, WORLD.THt]);
  const townSamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'clamp-to-edge' });
  const linSamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });

  // ---- frame uniforms ----
  const frameAB = new ArrayBuffer(FRAME_FLOATS * 4);
  const frameF = new Float32Array(frameAB), frameI = new Int32Array(frameAB);
  const frameBuf = device.createBuffer({ size: frameAB.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const frameBG = device.createBindGroup({ layout: frameBGL, entries: [{ binding: 0, resource: { buffer: frameBuf } }] });
  const terrainBG = device.createBindGroup({ layout: terrainBGL, entries: [{ binding: 0, resource: townTex.createView() }, { binding: 1, resource: townSamp }] });
  const emptyBG = device.createBindGroup({ layout: pHull.getBindGroupLayout(1), entries: [] });

  // black hole disk orientation (sky frame)
  const bh: V3 = [Math.cos(SUN_ELEV), 0, Math.sin(SUN_ELEV)];
  let diskM: number[];
  {
    const e1: V3 = [0, 1, 0], e2 = v3.cross(bh, e1);
    const inc = 81 * Math.PI / 180, tau = 24 * Math.PI / 180;
    const nd = v3.norm(v3.add(v3.mul(bh, Math.cos(inc)), v3.mul(v3.add(v3.mul(e2, Math.cos(tau)), v3.mul(e1, Math.sin(tau))), Math.sin(inc))));
    const xd = v3.norm(v3.cross(nd, bh)), yd = v3.cross(nd, xd);
    diskM = [xd[0], yd[0], nd[0], xd[1], yd[1], nd[1], xd[2], yd[2], nd[2]];
  }
  const putMat = (o: number, m: number[]) => { for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) frameF[o + c * 4 + r] = m[c * 3 + r]; };
  const put3 = (o: number, v: number[]) => { frameF[o] = v[0]; frameF[o + 1] = v[1]; frameF[o + 2] = v[2]; };

  // ---- size-dependent resources ----
  const tex = (w: number, h: number, format: GPUTextureFormat, extra = 0) => device.createTexture({ size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | extra });
  const dummy = tex(1, 1, HDR);
  const expTex = [tex(1, 1, HDR), tex(1, 1, HDR)];
  let expI = 0, expInit = false;
  const ppBuf = (texel: [number, number], first: number, mixv: number) => buf(new Float32Array([texel[0], texel[1], first, mixv]), GPUBufferUsage.UNIFORM);
  const postBG = (src: GPUTexture, add: GPUTexture, pp: GPUBuffer, exp: GPUTexture) => device.createBindGroup({ layout: postBGL, entries: [
    { binding: 0, resource: src.createView() }, { binding: 1, resource: add.createView() }, { binding: 2, resource: linSamp },
    { binding: 3, resource: { buffer: pp } }, { binding: 4, resource: exp.createView() }] });
  interface SizeRes {
    scene: GPUTexture; depth: GPUTexture; comp: GPUTexture; compBG: GPUBindGroup;
    bloom: { w: number; h: number; t: GPUTexture; ut: GPUTexture; downBG: GPUBindGroup; upBG: GPUBindGroup | null }[];
    adaptBG: GPUBindGroup[]; toneBG: GPUBindGroup[]; garbage: (GPUTexture | GPUBuffer)[];
  }
  let S: SizeRes | null = null;
  const engine: Engine = {
    device, adapterInfo, F: null, w: 0, h: 0, tileCount: 0, gpuMs: 0, gpuPass: { scene: 0, composite: 0, bloom: 0, tone: 0 }, maxTex, errors, skip: {},
    resize(w, h) {
      w = Math.max(64, w | 0); h = Math.max(64, h | 0);
      if (engine.w === w && engine.h === h && S) return;
      engine.w = w; engine.h = h;
      if (S) for (const g of S.garbage) g.destroy();
      const garbage: (GPUTexture | GPUBuffer)[] = [];
      const scene = tex(w, h, HDR), depth = tex(w, h, 'depth32float'), comp = tex(w, h, HDR);
      garbage.push(scene, depth, comp);
      const compBG = device.createBindGroup({ layout: compBGL, entries: [{ binding: 0, resource: scene.createView() }, { binding: 1, resource: depth.createView() }] });
      const bloom: SizeRes['bloom'] = [];
      let bw = w, bh2 = h, src = comp, sw = w, sh = h;
      for (let i = 0; i < 6; i++) {
        bw = Math.max(2, bw >> 1); bh2 = Math.max(2, bh2 >> 1);
        const t = tex(bw, bh2, HDR), ut = tex(bw, bh2, HDR);
        const pp = ppBuf([1 / sw, 1 / sh], i === 0 ? 1 : 0, 0);
        garbage.push(t, ut, pp);
        bloom.push({ w: bw, h: bh2, t, ut, downBG: postBG(src, dummy, pp, dummy), upBG: null });
        src = t; sw = bw; sh = bh2;
      }
      let up = bloom[5].t;
      for (let i = 4; i >= 0; i--) {
        const pp = ppBuf([1 / bloom[i + 1].w, 1 / bloom[i + 1].h], 0, 0.62); garbage.push(pp);
        bloom[i].upBG = postBG(up, bloom[i].t, pp, dummy); up = bloom[i].ut;
      }
      const pp0 = ppBuf([0, 0], 0, 0); garbage.push(pp0);
      const adaptBG = [0, 1].map(ei => postBG(bloom[5].t, expTex[ei], pp0, dummy));
      const toneBG = [0, 1].map(eo => postBG(comp, bloom[0].ut, pp0, expTex[eo]));
      S = { scene, depth, comp, compBG, bloom, adaptBG, toneBG, garbage };
    },
    resetExposure() { expInit = false; },
    render(cam, skyAngle, time, dt, fade) {
      const F = frameSetup(cam, skyAngle, time, engine.w, engine.h);
      engine.F = F;
      const n = engine.tileCount = selectTiles(F, tileData);
      // ---- uniforms ----
      putMat(0, F.L2V); putMat(12, F.V2L); putMat(24, F.L2Sky); putMat(36, diskM);
      frameF.set([F.projS[0], F.projS[1], F.tanF[0], F.tanF[1]], 48);
      put3(52, F.camL); frameF[55] = F.alt;
      put3(56, F.sunL); frameF[59] = F.altE;
      put3(60, F.sunCol); frameF[63] = time;
      put3(64, bh); frameF[67] = F.pixAng;
      frameF[68] = F.z; frameF[69] = F.s / CIRC; frameF[70] = NEAR; frameF[71] = F.expMax;
      frameF[72] = engine.w; frameF[73] = engine.h; frameF[74] = fade; frameF[75] = expInit ? 1 - Math.exp(-dt * 1.6) : 1;
      const DTH = 2 * Math.PI / HULLSEG, th = F.s / R, cj = Math.floor(th / DTH);
      frameF[76] = cj; frameF[77] = th / DTH - cj;
      for (let i = 0; i < NOCT; i++) {
        frameI[80 + i * 4] = F.cell[i * 2]; frameI[80 + i * 4 + 1] = F.cell[i * 2 + 1];
        frameF[160 + i * 4] = F.frac[i * 2]; frameF[160 + i * 4 + 1] = F.frac[i * 2 + 1];
      }
      for (let k = 0; k < 8; k++) {
        frameF[240 + k] = profZ[k] - F.z; frameF[248 + k] = profH[k] - F.alt;
        frameF[256 + k] = profH[k]; frameF[264 + k] = profZ[k];
      }
      device.queue.writeBuffer(frameBuf, 0, frameAB);
      device.queue.writeBuffer(tileInst, 0, tileData.buffer, 0, n * 16);
      const s = S!;
      const enc = device.createCommandEncoder();
      const ts = timing.begin();
      // ---- scene ----
      let pass = enc.beginRenderPass({
        colorAttachments: [{ view: s.scene.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
        depthStencilAttachment: { view: s.depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 0 },
        timestampWrites: ts ? { querySet: ts, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } : undefined,
      });
      pass.setBindGroup(0, frameBG);
      pass.setPipeline(pHull); pass.setBindGroup(1, emptyBG);
      pass.setVertexBuffer(0, hullVB); pass.setIndexBuffer(hullIB, 'uint16'); if (!engine.skip.hull) pass.drawIndexed(hullIdxN);
      pass.setPipeline(pTerrain); pass.setBindGroup(1, terrainBG);
      pass.setVertexBuffer(0, tileVB); pass.setVertexBuffer(1, tileInst); pass.setIndexBuffer(tileIB, 'uint16');
      if (n && !engine.skip.terrain) pass.drawIndexed(tileIdxN, n);
      pass.end();
      // ---- composite: sky, clouds, atmosphere ----
      // timestamp slots: scene 0-1, composite 2-3, bloom+exposure 4-5, tone 6-7
      const quad = (target: GPUTexture, pipe: GPURenderPipeline, bg: GPUBindGroup, b?: number, e?: number) => {
        const p = enc.beginRenderPass({
          colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
          timestampWrites: ts && (b !== undefined || e !== undefined) ? { querySet: ts, beginningOfPassWriteIndex: b, endOfPassWriteIndex: e } : undefined,
        });
        p.setPipeline(pipe); p.setBindGroup(0, frameBG); p.setBindGroup(1, bg);
        if (!(pipe === pComp && engine.skip.comp) && !(engine.skip.post && pipe !== pComp && pipe !== pTone)) p.draw(3);
        p.end();
      };
      quad(s.comp, pComp, s.compBG, 2, 3);
      // ---- bloom ----
      s.bloom.forEach((b, i) => quad(b.t, pDown, b.downBG, i === 0 ? 4 : undefined));
      for (let i = 4; i >= 0; i--) quad(s.bloom[i].ut, pUp, s.bloom[i].upBG!);
      // ---- exposure ----
      const eo = 1 - expI;
      quad(expTex[eo], pAdapt, s.adaptBG[expI], undefined, 5);
      expI = eo; expInit = true;
      // ---- tone map to the canvas ----
      quad(ctx.getCurrentTexture(), pTone, s.toneBG[eo], 6, 7);
      timing.resolve(enc);
      device.queue.submit([enc.finish()]);
      timing.read();
      return F;
    },
    async probeTerrain(dps, ocs, cam) {
      // evaluates the GPU terrain function at camera-relative points (milestone-1 self-test)
      const F = frameSetup(cam, 0, 0, 64, 64);
      for (let i = 0; i < NOCT; i++) {
        frameI[80 + i * 4] = F.cell[i * 2]; frameI[80 + i * 4 + 1] = F.cell[i * 2 + 1];
        frameF[160 + i * 4] = F.frac[i * 2]; frameF[160 + i * 4 + 1] = F.frac[i * 2 + 1];
      }
      frameF[68] = F.z;
      device.queue.writeBuffer(frameBuf, 0, frameAB);
      const m = await mod(WGSL.terrainProbe, 'probe');
      const bgl = device.createBindGroupLayout({ entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }] });
      const pipe = device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [frameBGL, bgl] }), compute: { module: m, entryPoint: 'probe' } });
      const N = ocs.length, pd = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) { pd[i * 4] = dps[i * 2]; pd[i * 4 + 1] = dps[i * 2 + 1]; pd[i * 4 + 2] = ocs[i]; }
      const inB = buf(pd, GPUBufferUsage.STORAGE);
      const outB = device.createBuffer({ size: N * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
      const rd = device.createBuffer({ size: N * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
      const enc = device.createCommandEncoder();
      const cp = enc.beginComputePass(); cp.setPipeline(pipe);
      cp.setBindGroup(0, frameBG);
      cp.setBindGroup(1, device.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: inB } }, { binding: 1, resource: { buffer: outB } }] }));
      cp.dispatchWorkgroups(Math.ceil(N / 64)); cp.end();
      enc.copyBufferToBuffer(outB, 0, rd, 0, N * 16);
      device.queue.submit([enc.finish()]);
      await rd.mapAsync(GPUMapMode.READ);
      const r = new Float32Array(rd.getMappedRange().slice(0)); rd.unmap();
      inB.destroy(); outB.destroy(); rd.destroy();
      return r;
    },
  };

  // ---- GPU frame timing (timestamp queries), averaged ----
  const timing = (() => {
    if (!hasTs) return { begin: () => null, resolve: (_: GPUCommandEncoder) => {}, read: () => {} };
    const qs = device.createQuerySet({ type: 'timestamp', count: 8 });
    const res = device.createBuffer({ size: 64, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
    const rb = device.createBuffer({ size: 64, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    let busy = false, used = false, cnt = 0;
    const acc = [0, 0, 0, 0];
    return {
      begin: () => { used = !busy; return used ? qs : null; },
      resolve: (enc: GPUCommandEncoder) => { if (!used) return; enc.resolveQuerySet(qs, 0, 8, res, 0); enc.copyBufferToBuffer(res, 0, rb, 0, 64); },
      read: () => {
        if (!used) return; busy = true;
        rb.mapAsync(GPUMapMode.READ).then(() => {
          const t = new BigUint64Array(rb.getMappedRange());
          // passes overlap on tile-based GPUs, so attribute time by the gaps between consecutive pass ends
          const ms = (a: number, b: number) => Number(t[b] - t[a]) / 1e6;
          const d = [ms(0, 1), ms(1, 3), ms(3, 5), ms(5, 7)]; rb.unmap(); busy = false;
          if (d.every(x => x >= 0 && x < 1000)) {
            for (let i = 0; i < 4; i++) acc[i] += d[i];
            if (++cnt >= 20) {
              engine.gpuPass = { scene: acc[0] / cnt, composite: acc[1] / cnt, bloom: acc[2] / cnt, tone: acc[3] / cnt };
              engine.gpuMs = (acc[0] + acc[1] + acc[2] + acc[3]) / cnt; acc.fill(0); cnt = 0;
            }
          }
        }).catch(() => { busy = false; });
      },
    };
  })();
  return engine;
}
