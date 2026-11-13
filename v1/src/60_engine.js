// ---------------------------------------------------------------------------
// Renderer: frame setup, terrain level of detail, passes
// ---------------------------------------------------------------------------
const E = { ready: false, scale: 1, tileCount: 0, extraOpaque: [], extraAdditive: [] };

function engineInit(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  E.gl = gl; E.canvas = canvas;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) { logErr('no float render targets'); return null; }
  gl.getExtension('OES_texture_float_linear');

  E.pTerrain = makeProgram(gl, VS_TERRAIN, FS_TERRAIN, 'terrain');
  E.pHull = makeProgram(gl, VS_HULL, FS_HULL, 'hull');
  E.pComp = makeProgram(gl, VS_QUAD, FS_COMPOSITE, 'composite');
  E.pDown = makeProgram(gl, VS_QUAD, FS_DOWN, 'down');
  E.pUp = makeProgram(gl, VS_QUAD, FS_UP, 'up');
  E.pAdapt = makeProgram(gl, VS_QUAD, FS_ADAPT, 'adapt');
  E.pTone = makeProgram(gl, VS_QUAD, FS_TONE, 'tone');

  // fullscreen triangle pair
  E.quad = gl.createVertexArray(); gl.bindVertexArray(E.quad);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // terrain tile grid with a skirt
  {
    const N = GRID, V = N + 1, verts = [], idx = [];
    for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) verts.push(x, y, 0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * V + x; idx.push(a, a + 1, a + V, a + 1, a + V + 1, a + V); }
    const edge = (fn) => { const base = verts.length / 3; for (let i = 0; i < V; i++) { const [x, y] = fn(i); verts.push(x, y, 1); } for (let i = 0; i < N; i++) { const [x0, y0] = fn(i), [x1, y1] = fn(i + 1); const a = y0 * V + x0, b = y1 * V + x1; idx.push(a, b, base + i, b, base + i + 1, base + i); } };
    edge(i => [i, 0]); edge(i => [i, N]); edge(i => [0, i]); edge(i => [N, i]);
    E.tileVAO = gl.createVertexArray(); gl.bindVertexArray(E.tileVAO);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    E.tileInst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, E.tileInst);
    E.tileData = new Float32Array(4 * 2048); gl.bufferData(gl.ARRAY_BUFFER, E.tileData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    E.tileIdx = idx.length;
  }
  // hull: profile swept around the ring
  {
    E.profZ = [-HW, -HW, -HW - TWALL, -HW - TWALL, HW + TWALL, HW + TWALL, HW, HW];
    E.profH = [0, HWALL, HWALL, -TH, -TH, HWALL, HWALL, 0];
    const verts = [], idx = [];
    for (let f = 0; f < 7; f++) {
      const base = verts.length / 4;
      for (let j = 0; j <= HULLSEG; j++) { verts.push(j, f, f, 0, j, f + 1, f, 0); }
      for (let j = 0; j < HULLSEG; j++) { const a = base + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    E.hullVAO = gl.createVertexArray(); gl.bindVertexArray(E.hullVAO);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    E.hullIdx = idx.length;
  }
  gl.bindVertexArray(null);
  worldInit(gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  E.townTex = makeTex(gl, WORLD.TW, WORLD.THt, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, gl.LINEAR, WORLD.townTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  E.expTex = [0, 1].map(() => makeTex(gl, 1, 1, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST));
  E.expFBO = E.expTex.map(t => makeFBO(gl, t));
  E.expI = 0; E.expInit = false;

  // black hole disk orientation (sky frame)
  const b = [Math.cos(SUN_ELEV), 0, Math.sin(SUN_ELEV)];
  const e1 = [0, 1, 0], e2 = v3.cross(b, e1);
  const inc = 81 * Math.PI / 180, tau = 24 * Math.PI / 180;
  const nd = v3.norm(v3.add(v3.mul(b, Math.cos(inc)), v3.mul(v3.add(v3.mul(e2, Math.cos(tau)), v3.mul(e1, Math.sin(tau))), Math.sin(inc))));
  const xd = v3.norm(v3.cross(nd, b)), yd = v3.cross(nd, xd);
  E.bh = b; E.diskM = new Float32Array([xd[0], yd[0], nd[0], xd[1], yd[1], nd[1], xd[2], yd[2], nd[2]]);
  E.cellI = new Int32Array(NOCT * 2); E.fracF = new Float32Array(NOCT * 2);
  E.nodeH = new Map();
  E.ready = ERR.length === 0;
  return gl;
}

function engineResize(w, h) {
  const gl = E.gl;
  w = Math.max(64, w | 0); h = Math.max(64, h | 0);
  if (E.w === w && E.h === h) return;
  E.w = w; E.h = h;
  const del = (t) => t && gl.deleteTexture(t), delF = (f) => f && gl.deleteFramebuffer(f);
  del(E.sceneTex); del(E.depthTex); del(E.compTex); delF(E.sceneFBO); delF(E.compFBO); delF(E.compFBOd);
  (E.bloom || []).forEach(b => { del(b.t); delF(b.f); del(b.ut); delF(b.uf); });
  E.sceneTex = makeTex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
  E.depthTex = makeTex(gl, w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
  E.compTex = makeTex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
  E.sceneFBO = makeFBO(gl, E.sceneTex, E.depthTex);
  E.compFBO = makeFBO(gl, E.compTex);
  E.compFBOd = makeFBO(gl, E.compTex, E.depthTex);
  E.bloom = [];
  let bw = w, bh = h;
  for (let i = 0; i < 6; i++) {
    bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1);
    const t = makeTex(gl, bw, bh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR), ut = makeTex(gl, bw, bh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
    E.bloom.push({ w: bw, h: bh, t, f: makeFBO(gl, t), ut, uf: makeFBO(gl, ut) });
  }
}

// Per-frame camera-derived state shared by every pass.
function frameSetup(cam, skyAngle, time) {
  const F = E.F = {};
  const [x, y, z] = cam.pos;
  const rho = Math.max(Math.hypot(x, y), 1e-3);
  F.theta = Math.atan2(y, x); F.alt = R - rho; F.z = z; F.s = wrapS(F.theta * R); F.time = time;
  const fr = ringFrame(F.theta); F.fr = fr;
  const right = quat.rot(cam.q, [1, 0, 0]), up = quat.rot(cam.q, [0, 1, 0]), back = quat.rot(cam.q, [0, 0, 1]);
  // local (t, u, z) components of the camera axes
  const loc = (v) => [v3.dot(v, fr.t), v3.dot(v, fr.u), v3.dot(v, fr.z)];
  const rl = loc(right), ul = loc(up), bl = loc(back);
  F.V2L = m3cols(rl, ul, bl);
  F.L2V = new Float32Array([rl[0], ul[0], bl[0], rl[1], ul[1], bl[1], rl[2], ul[2], bl[2]]);
  F.rl = rl; F.ul = ul; F.fl = [-bl[0], -bl[1], -bl[2]];
  const aspect = E.w / E.h, ty = Math.tan(cam.fov / 2), tx = ty * aspect;
  F.tanF = [tx, ty]; F.projS = [1 / tx, 1 / ty]; F.logK = 1 / Math.log2(1 + FAR);
  F.pixAng = 2 * ty / E.h;
  F.camL = [0, -(R - F.alt), z];
  const Lw = [Math.cos(SUN_ELEV) * Math.cos(skyAngle), Math.cos(SUN_ELEV) * Math.sin(skyAngle), Math.sin(SUN_ELEV)];
  F.sunW = Lw; F.sunL = loc(Lw);
  // local -> sky: rotate world about z by -skyAngle
  const cs = Math.cos(skyAngle), sn = Math.sin(skyAngle);
  const rz = (v) => [cs * v[0] + sn * v[1], -sn * v[0] + cs * v[1], v[2]];
  F.L2Sky = m3cols(rz(fr.t), rz(fr.u), rz(fr.z));
  for (let i = 0; i < NOCT; i++) {
    const f = (1 << i) / L0, u = F.s * f, v = z * f, cu = Math.floor(u), cv = Math.floor(v);
    E.cellI[i * 2] = cu; E.cellI[i * 2 + 1] = cv; E.fracF[i * 2] = u - cu; E.fracF[i * 2 + 1] = v - cv;
  }
  // frustum planes (local frame, through the camera)
  const f = F.fl, nx = Math.hypot(tx, 1), ny = Math.hypot(ty, 1);
  F.planes = [
    v3.mul(v3.sub(v3.mul(f, tx), rl), 1 / nx), v3.mul(v3.add(v3.mul(f, tx), rl), 1 / nx),
    v3.mul(v3.sub(v3.mul(f, ty), ul), 1 / ny), v3.mul(v3.add(v3.mul(f, ty), ul), 1 / ny)];
  F.sunCol = [10.0, 8.8, 7.3];
  // effective clearance for level of detail: height above the ground below and distance to nearby slopes
  let altE = Math.abs(F.alt);
  F.ground = 0;
  if (Math.abs(z) < HW && F.alt > -TH * 0.5) {
    F.ground = Math.max(0, heightJS(F.s, z));
    altE = Math.abs(F.alt - F.ground);
    for (let ring = 0; ring < 2; ring++) {
      const d = Math.max(20, altE * (ring ? 1.6 : 0.6));
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + ring * 0.39, zz = z + d * Math.sin(a);
        if (Math.abs(zz) > HW) continue;
        const hh = Math.max(0, heightJS(wrapS(F.s + d * Math.cos(a)), zz));
        altE = Math.min(altE, Math.hypot(d, F.alt - hh));
      }
    }
  }
  F.altE = Math.max(altE, 1.5);
  // daylight at the camera caps the exposure, the way a photographer would set it by the sun
  const inAir = Math.abs(z) < HW && F.alt > -10 ? Math.exp(-Math.max(0, F.alt) / 16000) : 0;
  F.lit = ringShadowJS(cam.pos, Lw) * sstep(-0.02, 0.2, F.sunL[1]);
  const lit0 = ringShadowJS(cam.pos, Lw);
  F.expMax = 1.3 + (0.9 - 1.3) * lit0 + (0.36 - 0.9) * F.lit * Math.sqrt(inAir);
  return F;
}
function ringShadowJS(P, L) {
  let lit = 1;
  const a = L[0] * L[0] + L[1] * L[1], b = P[0] * L[0] + P[1] * L[1], c = P[0] * P[0] + P[1] * P[1] - R * R, disc = b * b - a * c;
  if (a > 1e-9 && disc > 0) {
    const sq = Math.sqrt(disc);
    for (const t of [(-b - sq) / a, (-b + sq) / a]) if (t > 60) { const pw = t * 0.03 + 1; lit = Math.min(lit, sstep(-pw, pw, Math.abs(P[2] + t * L[2]) - (HW + TWALL))); }
  }
  if (Math.abs(L[2]) > 1e-6) for (const sg of [1, -1]) {
    const t = (sg * HW - P[2]) / L[2];
    if (t > 30) { const h = R - Math.hypot(P[0] + t * L[0], P[1] + t * L[1]), pw = t * 0.03 + 1; lit = Math.min(lit, 1 - sstep(-pw, pw, HWALL - h) * sstep(-pw, pw, h + TH)); }
  }
  return lit;
}
// position of a ring-surface point relative to the camera, in the local frame
function localPos(ds, dz, h, F) {
  const dth = ds / R, r = R - h, sh = Math.sin(dth / 2);
  return [r * Math.sin(dth), (h - F.alt) + r * 2 * sh * sh, dz];
}
function sphereVisible(p, rad, F) {
  for (let i = 0; i < 4; i++) if (v3.dot(p, F.planes[i]) < -rad) return false;
  return true;
}
function setCommon(pr, F) {
  const gl = E.gl;
  gl.uniform2iv(pr.u('uCell'), E.cellI); gl.uniform2fv(pr.u('uFrac'), E.fracF); gl.uniform1f(pr.u('uZc'), F.z);
  gl.uniformMatrix3fv(pr.u('uL2V'), false, F.L2V); gl.uniform2fv(pr.u('uProjS'), F.projS); gl.uniform1f(pr.u('uLogK'), F.logK);
  gl.uniform1f(pr.u('uAlt'), F.alt); gl.uniform1f(pr.u('uAltE'), F.altE); gl.uniform3fv(pr.u('uSunL'), F.sunL); gl.uniform3fv(pr.u('uCamL'), F.camL);
  gl.uniform3fv(pr.u('uSunCol'), F.sunCol); gl.uniform1f(pr.u('uPixAng'), F.pixAng); gl.uniform1f(pr.u('uTime'), F.time);
  gl.uniform1f(pr.u('uScN'), F.s / CIRC);
}

// --- terrain quadtree selection ---
function nodeHeight(level, ix, iz, size) {
  const key = level * 2147483648 + iz * 262144 + ix;
  let h = E.nodeH.get(key);
  if (h === undefined) {
    if (E.nodeH.size > 300000) E.nodeH.clear();
    h = Math.max(0, heightLowJS((ix + 0.5) * size, -HW + (iz + 0.5) * size));
    E.nodeH.set(key, h);
  }
  return h;
}
function selectTiles(F) {
  const out = E.tileSel || (E.tileSel = []); out.length = 0;
  const visit = (level, ix, iz) => {
    const size = TILE0 / (1 << level);
    let ds0 = ix * size - F.s; ds0 -= CIRC * Math.round((ds0 + size * 0.5) / CIRC);
    const dz0 = -HW + iz * size - F.z;
    const nds = ds0 > 0 ? ds0 : (ds0 + size < 0 ? -(ds0 + size) : 0);
    const ndz = dz0 > 0 ? dz0 : (dz0 + size < 0 ? -(dz0 + size) : 0);
    const hE = nodeHeight(level, ix, iz, size), margin = size * 0.3 + 500;
    const chord = 2 * R * Math.sin(Math.min(nds / (2 * R), Math.PI / 2));
    const dist = Math.sqrt(chord * chord + ndz * ndz + F.altE * F.altE);
    const dsc = ds0 + size * 0.5, p = localPos(dsc, dz0 + size * 0.5, hE, F);
    const rad = size * 0.75 + margin + size * size / (8 * R);
    if (!sphereVisible(p, rad, F)) return;
    // facing: skip tiles seen from underneath (camera outside the ring)
    const dth = dsc / R;
    if (-(p[0] * -Math.sin(dth) + p[1] * Math.cos(dth)) < -(size * 0.6 + 3000)) return;
    if (level < MAXLEVEL && dist < 2 * size) {
      const l = level + 1, x = ix * 2, zz = iz * 2;
      visit(l, x, zz); visit(l, x + 1, zz); visit(l, x, zz + 1); visit(l, x + 1, zz + 1);
    } else out.push([ds0, dz0, size, level, dist]);
  };
  const nx = CIRC / TILE0, nz = 2 * HW / TILE0;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) visit(0, ix, iz);
  out.sort((a, b) => a[4] - b[4]);
  const n = Math.min(out.length, 2048);
  for (let i = 0; i < n; i++) { const t = out[i]; E.tileData[i * 4] = t[0]; E.tileData[i * 4 + 1] = t[1]; E.tileData[i * 4 + 2] = t[2]; E.tileData[i * 4 + 3] = t[3]; }
  E.tileCount = n;
}

function drawQuad() { const gl = E.gl; gl.bindVertexArray(E.quad); gl.drawArrays(gl.TRIANGLES, 0, 6); }

function engineRender(cam, skyAngle, time, dt, fade) {
  const gl = E.gl, F = frameSetup(cam, skyAngle, time);
  selectTiles(F);
  // ---- scene ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, E.sceneFBO); gl.viewport(0, 0, E.w, E.h);
  gl.clearColor(0, 0, 0, 1); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);

  let pr = E.pHull; gl.useProgram(pr.p); setCommon(pr, F);
  const DTH = 2 * Math.PI / HULLSEG, th = F.s / R, cj = Math.floor(th / DTH);
  gl.uniform1f(pr.u('uCamJ'), cj); gl.uniform1f(pr.u('uCamJf'), th / DTH - cj);
  gl.uniform1fv(pr.u('uRelZ'), E.profZ.map(v => v - F.z)); gl.uniform1fv(pr.u('uRelH'), E.profH.map(v => v - F.alt));
  gl.uniform1fv(pr.u('uProfZ'), E.profZ); gl.uniform1fv(pr.u('uProfH'), E.profH);
  gl.bindVertexArray(E.hullVAO); gl.drawElements(gl.TRIANGLES, E.hullIdx, gl.UNSIGNED_SHORT, 0);

  pr = E.pTerrain; gl.useProgram(pr.p); setCommon(pr, F);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.townTex); gl.uniform1i(pr.u('uTown'), 0);
  gl.bindVertexArray(E.tileVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, E.tileInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, E.tileData, 0, E.tileCount * 4);
  gl.drawElementsInstanced(gl.TRIANGLES, E.tileIdx, gl.UNSIGNED_SHORT, 0, E.tileCount);

  for (const fn of E.extraOpaque) fn(F);

  // ---- composite: sky, clouds, atmosphere ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, E.compFBO);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  pr = E.pComp; gl.useProgram(pr.p); setCommon(pr, F);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.sceneTex); gl.uniform1i(pr.u('uScene'), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, E.depthTex); gl.uniform1i(pr.u('uDepth'), 1);
  gl.uniformMatrix3fv(pr.u('uV2L'), false, F.V2L); gl.uniformMatrix3fv(pr.u('uL2Sky'), false, F.L2Sky);
  gl.uniform2fv(pr.u('uTanF'), F.tanF); gl.uniform3fv(pr.u('uBH'), E.bh); gl.uniformMatrix3fv(pr.u('uDiskM'), false, E.diskM);
  gl.uniform3fv(pr.u('uSunE'), F.sunCol.map(v => v * Math.PI));
  drawQuad();

  // ---- additive effects on top (depth tested, no depth writes) ----
  if (E.extraAdditive.length) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, E.compFBOd);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (const fn of E.extraAdditive) fn(F);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  }

  // ---- bloom ----
  gl.useProgram(E.pDown.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(E.pDown.u('uTex'), 0);
  let src = E.compTex, sw = E.w, sh = E.h;
  for (let i = 0; i < E.bloom.length; i++) {
    const b = E.bloom[i];
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h);
    gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(E.pDown.u('uTexel'), 1 / sw, 1 / sh); gl.uniform1f(E.pDown.u('uFirst'), i === 0 ? 1 : 0);
    drawQuad(); src = b.t; sw = b.w; sh = b.h;
  }
  gl.useProgram(E.pUp.p); gl.uniform1i(E.pUp.u('uTex'), 0); gl.uniform1i(E.pUp.u('uAdd'), 1);
  let up = E.bloom[E.bloom.length - 1].t, uw = E.bloom[E.bloom.length - 1].w, uh = E.bloom[E.bloom.length - 1].h;
  for (let i = E.bloom.length - 2; i >= 0; i--) {
    const b = E.bloom[i];
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.uf); gl.viewport(0, 0, b.w, b.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, up);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.t);
    gl.uniform2f(E.pUp.u('uTexel'), 1 / uw, 1 / uh); gl.uniform1f(E.pUp.u('uMix'), 0.62);
    drawQuad(); up = b.ut; uw = b.w; uh = b.h;
  }
  // ---- exposure ----
  const ei = E.expI, eo = 1 - ei;
  gl.bindFramebuffer(gl.FRAMEBUFFER, E.expFBO[eo]); gl.viewport(0, 0, 1, 1);
  gl.useProgram(E.pAdapt.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.bloom[E.bloom.length - 1].t); gl.uniform1i(E.pAdapt.u('uTex'), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, E.expTex[ei]); gl.uniform1i(E.pAdapt.u('uPrev'), 1);
  gl.uniform1f(E.pAdapt.u('uRate'), E.expInit ? 1 - Math.exp(-dt * 1.6) : 1.0); E.expInit = true;
  gl.uniform1f(E.pAdapt.u('uExpMax'), F.expMax);
  drawQuad(); E.expI = eo;
  // ---- tone map to the canvas ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, E.canvas.width, E.canvas.height);
  gl.useProgram(E.pTone.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.compTex); gl.uniform1i(E.pTone.u('uTex'), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, up); gl.uniform1i(E.pTone.u('uBloom'), 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, E.expTex[eo]); gl.uniform1i(E.pTone.u('uExp'), 2);
  gl.uniform2f(E.pTone.u('uRes'), E.w, E.h); gl.uniform1f(E.pTone.u('uTime'), time); gl.uniform1f(E.pTone.u('uFade'), fade === undefined ? 1 : fade);
  drawQuad();
  gl.activeTexture(gl.TEXTURE0);
}
