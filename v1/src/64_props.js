// ---------------------------------------------------------------------------
// Relics: a handful of large structures, plus the light beams that mark them
// ---------------------------------------------------------------------------
const VS_PROP = GLSL_HEAD + GLSL_PROJ + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in float aEmis;
uniform vec3 uObjRel; uniform mat3 uObjM;
out vec3 vRel; out vec3 vN; out vec3 vObj; out float vEmis; out float vW1;
void main(){
  vec3 rel = uObjRel + uObjM*aPos;
  vRel = rel; vN = uObjM*aNrm; vObj = aPos; vEmis = aEmis;
  gl_Position = project(rel, vW1);
}`;
const VS_RIM = GLSL_HEAD + GLSL_PROJ + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in float aEmis;
uniform float uCamJ, uCamJf, uStep, uPhase, uRowZ, uRowH, uRowHabs, uDir; uniform vec3 uScl;
out vec3 vRel; out vec3 vN; out vec3 vObj; out float vEmis; out float vW1;
void main(){
  float j = float(gl_InstanceID)*uStep + uPhase;
  float dth = ((j - uCamJ) - uCamJf)*${fl(2 * Math.PI / HULLSEG)};
  float vary = 0.75 + 0.5*fract(sin(j*12.9898)*43758.5453);
  vec3 p = aPos*uScl*vec3(1.0, vary*uDir, 1.0); vec3 n = aNrm*vec3(1.0, uDir, 1.0);
  float r = RR - uRowHabs, c = cos(dth), s = sin(dth), sh = sin(dth*0.5);
  vec3 rel = vec3(r*s, uRowH + r*2.0*sh*sh, uRowZ) + vec3(p.x*c - p.y*s, p.x*s + p.y*c, p.z);
  vRel = rel; vN = vec3(n.x*c - n.y*s, n.x*s + n.y*c, n.z); vObj = aPos*uScl; vEmis = aEmis;
  gl_Position = project(rel, vW1);
}`;
const FS_PROP = GLSL_HEAD + GLSL_SHADOW + `
in vec3 vRel; in vec3 vN; in vec3 vObj; in float vEmis; in float vW1;
uniform vec3 uSunL, uCamL, uSunCol, uBase, uGlow; uniform float uLogK, uTime, uPat, uPulse;
layout(location=0) out vec4 oCol;
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72)))*43758.5453); }
void main(){
  gl_FragDepth = log2(max(vW1, 1e-6))*uLogK;
  vec3 n = normalize(vN);
  float sv = ringShadow(uCamL + vRel + n*30.0, uSunL);
  float ndl = max(dot(n, uSunL), 0.0);
  vec3 V = normalize(-vRel), H = normalize(uSunL + V);
  float fw = fwidth(vObj.y)/uPat + 1e-4;
  float q = vObj.y/uPat, f = abs(fract(q) - 0.5);
  float band = clamp((0.035 - (0.5 - f))/fw + 0.5, 0.0, 1.0)*min(1.0, 0.07/fw);
  float panel = 0.82 + 0.3*h3(floor(vObj/uPat*vec3(1.0, 2.0, 1.0) + 0.01))*clamp(1.5 - fw*3.0, 0.0, 1.0);
  float pulse = 0.75 + 0.25*sin(uTime*1.3 + vObj.y*0.004) + uPulse;
  vec3 col = uBase*panel*(uSunCol*sv*ndl + vec3(0.5, 0.6, 0.95)*0.38*(0.6 + 0.4*n.y))
           + uSunCol*sv*pow(max(dot(n, H), 0.0), 50.0)*0.25*ndl
           + uGlow*(vEmis*1.0 + band*0.55)*pulse;
  oCol = vec4(col, 1.0);
}`;
const VS_BEAM = GLSL_HEAD + GLSL_PROJ + `
layout(location=0) in vec2 aPos;
uniform vec3 uBaseP, uDir; uniform float uLen, uWid, uPixAng;
out vec2 vQ; out float vW1;
void main(){
  vec3 p = uBaseP + uDir*(aPos.y*uLen);
  vec3 side = normalize(cross(uDir, p));
  float w = max(uWid, length(p)*uPixAng*1.6);
  vec3 rel = p + side*aPos.x*w;
  vQ = aPos; gl_Position = project(rel, vW1);
}`;
const FS_BEAM = `#version 300 es
precision highp float; in vec2 vQ; in float vW1; uniform vec3 uColor; uniform float uLogK, uTime; layout(location=0) out vec4 oCol;
void main(){
  gl_FragDepth = log2(max(vW1, 1e-6))*uLogK;
  float a = 1.0 - abs(vQ.x); a = a*a*(0.25 + 0.75*a*a);
  float along = pow(1.0 - vQ.y, 1.6)*smoothstep(0.0, 0.01, vQ.y);
  oCol = vec4(uColor*a*along*(0.85 + 0.15*sin(uTime*2.0 - vQ.y*40.0)), 1.0);
}`;

const PR = { meshes: {}, drawn: [] };
function MeshB() { this.v = []; this.i = []; this.rot = null; this.tr = [0, 0, 0]; }
MeshB.prototype.push = function (p, n, e) {
  if (this.rot) { p = this.rot(p); n = this.rot(n); }
  this.v.push(p[0] + this.tr[0], p[1] + this.tr[1], p[2] + this.tr[2], n[0], n[1], n[2], e || 0);
  return this.v.length / 7 - 1;
};
MeshB.prototype.box = function (c, sz, e) {
  const [sx, sy, sz2] = [sz[0] / 2, sz[1] / 2, sz[2] / 2];
  const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  for (const [n, a, b] of faces) {
    const q = [];
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [c[0] + (n[0] + a[0] * u + b[0] * v) * sx, c[1] + (n[1] + a[1] * u + b[1] * v) * sy, c[2] + (n[2] + a[2] * u + b[2] * v) * sz2];
      q.push(this.push(p, n, e));
    }
    this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
};
MeshB.prototype.lathe = function (profile, sides, flat) {
  const base = this.v.length / 7, rings = profile.length;
  for (let i = 0; i < rings; i++) {
    const [r0, y0, e] = profile[i], pa = profile[Math.max(0, i - 1)], pb = profile[Math.min(rings - 1, i + 1)];
    const nr = pb[1] - pa[1], ny = -(pb[0] - pa[0]), l = Math.hypot(nr, ny) || 1;
    for (let j = 0; j <= sides; j++) {
      const a = (j + (flat ? 0.5 : 0)) / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      this.push([r0 * c, y0, r0 * s], [nr / l * c, ny / l, nr / l * s], e);
    }
  }
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, b = a + sides + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
};
MeshB.prototype.torus = function (Rm, rt, su, sv, emisFn) {
  const base = this.v.length / 7;
  for (let i = 0; i <= su; i++) { const u = i / su * Math.PI * 2, cu = Math.cos(u), sn = Math.sin(u);
    for (let j = 0; j <= sv; j++) { const v = j / sv * Math.PI * 2, cv = Math.cos(v), s2 = Math.sin(v);
      this.push([(Rm + rt * cv) * cu, rt * s2, (Rm + rt * cv) * sn], [cv * cu, s2, cv * sn], emisFn ? emisFn(v, u) : 0); } }
  for (let i = 0; i < su; i++) for (let j = 0; j < sv; j++) { const a = base + i * (sv + 1) + j, b = a + sv + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
};
const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return (p) => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };
const rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return (p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };
const compose = (f, g) => (p) => g(f(p));

function propsInit() {
  const gl = E.gl;
  PR.prog = makeProgram(gl, VS_PROP, FS_PROP, 'prop');
  PR.pBeam = makeProgram(gl, VS_BEAM, FS_BEAM, 'beam');
  PR.pRim = makeProgram(gl, VS_RIM, FS_PROP, 'rim');
  const fin = (mb) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mb.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mb.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null); return { vao, n: mb.i.length };
  };
  let m = new MeshB();
  m.lathe([[40, -30, 0], [36, 20, 0], [27, 250, 0], [15, 420, 0], [15, 424, 1], [0, 470, 1]], 4, true);
  PR.meshes.spire = Object.assign(fin(m), { base: [0.035, 0.038, 0.045], glow: [3.2, 1.5, 0.5], pat: 42, range: 260000, beam: 26000 });
  m = new MeshB(); m.rot = rotX(Math.PI / 2);
  m.torus(260, 22, 72, 12, (v) => Math.abs(v - Math.PI) < 0.7 ? 1 : 0);
  m.rot = null;
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; m.rot = rotZ(a); m.box([0, 300, 0], [26, 60, 60], 0); }
  PR.meshes.gate = Object.assign(fin(m), { base: [0.05, 0.05, 0.055], glow: [3.5, 1.9, 0.7], pat: 30, range: 220000, beam: 22000 });
  m = new MeshB();
  m.lathe([[0, -26000, 0], [500, -24000, 0], [900, -6000, 0], [1500, -5200, 0], [4200, -2600, 0], [5000, 0, 1], [4200, 2600, 0], [1500, 5200, 0], [900, 6000, 0], [500, 24000, 0], [0, 26000, 0]], 24);
  m.torus(11500, 520, 96, 10, (v) => Math.abs(v - Math.PI) < 0.5 ? 1 : 0);
  m.tr = [0, 9000, 0]; m.torus(7000, 320, 72, 8, (v) => Math.abs(v - Math.PI) < 0.5 ? 1 : 0); m.tr = [0, -9000, 0]; m.torus(7000, 320, 72, 8, (v) => Math.abs(v - Math.PI) < 0.5 ? 1 : 0); m.tr = [0, 0, 0];
  for (let k = 0; k < 4; k++) { m.rot = compose((p) => p, ((a) => { const c = Math.cos(a), s = Math.sin(a); return (p) => [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c]; })(k * Math.PI / 2)); m.box([6500, 0, 0], [10000, 260, 260], 0); }
  m.rot = null;
  PR.meshes.hub = Object.assign(fin(m), { base: [0.032, 0.034, 0.04], glow: [1.6, 2.4, 3.2], pat: 900, range: 1e9, beam: 0 });
  m = new MeshB();
  m.lathe([[620, -50, 0], [560, 60, 0], [300, 240, 0], [210, 1250, 0], [330, 1330, 0], [330, 1420, 1], [300, 1450, 0], [0, 1640, 0]], 16);
  m.tr = [0, 700, 0]; m.torus(520, 36, 48, 8, () => 1); m.tr = [0, 0, 0];
  m.box([0, 30, 0], [2200, 60, 2200], 0);
  PR.meshes.obs = Object.assign(fin(m), { base: [0.07, 0.07, 0.075], glow: [3.0, 1.6, 0.6], pat: 110, range: 500000, beam: 30000 });
  m = new MeshB();
  const rr = rng(77);
  for (let k = 0; k < 9; k++) { const L = 1800 + rr() * 5200, x = (k - 4) * 520 + (rr() - 0.5) * 200, z = (rr() - 0.5) * 900; m.box([x, L / 2, z], [110, L, 110], 0); m.box([x, L, z], [180, 40, 180], 1); }
  m.box([0, 120, 0], [5200, 240, 1400], 0); m.box([0, 1500, 0], [4600, 60, 60], 0);
  PR.meshes.keel = Object.assign(fin(m), { base: [0.05, 0.052, 0.06], glow: [3.2, 1.3, 0.45], pat: 260, range: 600000, beam: 30000 });
  m = new MeshB();
  m.rot = compose(rotZ(1.35), rotX(0.25)); m.tr = [-40, 6, 0];
  m.lathe([[0, -210, 0], [26, -190, 0], [46, -120, 0], [50, 0, 0], [48, 60, 0], [44, 64, 1], [0, 66, 1]], 14);
  m.rot = compose(rotZ(1.75), rotX(-0.5)); m.tr = [170, -4, 60];
  m.lathe([[0, -20, 1], [42, -18, 1], [47, -10, 0], [40, 110, 0], [22, 170, 0], [0, 185, 0]], 14);
  m.rot = compose(rotZ(0.5), rotX(0.9)); m.tr = [60, 5, -120]; m.box([0, 0, 0], [150, 6, 46], 0);
  m.rot = null; m.tr = [0, 0, 0];
  PR.meshes.wreck = Object.assign(fin(m), { base: [0.085, 0.07, 0.06], glow: [3.5, 1.2, 0.3], pat: 18, range: 90000, beam: 20000 });
  m = new MeshB();
  m.lathe([[1.0, -0.02, 0], [0.9, 0.05, 0], [0.42, 0.18, 0], [0.30, 0.66, 0], [0.52, 0.70, 0], [0.52, 0.74, 1], [0.16, 0.80, 0], [0.05, 1.0, 1], [0, 1.02, 1]], 8);
  PR.rimMesh = fin(m);
  // beam quad
  PR.beamVAO = gl.createVertexArray(); gl.bindVertexArray(PR.beamVAO);
  const bb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 1, 0, -1, 1, -1, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  E.extraOpaque.push(propsDraw); E.extraOpaque.push(rimDraw); E.extraAdditive.push(beamsDraw);
}
// object frame (columns X, Y, Z in world) for a site
function siteFrame(st, time) {
  if (st.kind === 'hub') { const a = time * 0.02, c = Math.cos(a), s = Math.sin(a); return [[c, s, 0], [0, 0, 1], [s, -c, 0]]; }
  const fr = ringFrame(st.s / R);
  if (st.kind === 'keel') return [fr.t, v3.mul(fr.u, -1), v3.mul(fr.z, -1)];
  if (st.kind === 'gate') { const c = Math.cos(st.yaw), s = Math.sin(st.yaw); return [v3.add(v3.mul(fr.t, c), v3.mul(fr.z, s)), fr.u, v3.add(v3.mul(fr.t, -s), v3.mul(fr.z, c))]; }
  return [fr.t, fr.u, fr.z];
}
function toLocal(v, F) { return [v3.dot(v, F.fr.t), v3.dot(v, F.fr.u), v3.dot(v, F.fr.z)]; }
function propsDraw(F) {
  const gl = E.gl, pr = PR.prog; gl.useProgram(pr.p); setCommon(pr, F);
  PR.drawn.length = 0;
  for (const st of WORLD.sites) {
    const m = PR.meshes[st.kind];
    const rel = toLocal(v3.sub(st.world, GAME.cam.pos), F), dist = v3.len(rel);
    st.rel = rel; st.dist = dist;
    const fr = siteFrame(st, F.time); st.upL = toLocal(fr[1], F);
    if (dist > m.range) continue;
    const X = toLocal(fr[0], F), Y = st.upL, Z = toLocal(fr[2], F);
    gl.uniform3fv(pr.u('uObjRel'), rel); gl.uniformMatrix3fv(pr.u('uObjM'), false, m3cols(X, Y, Z));
    gl.uniform3fv(pr.u('uBase'), m.base); gl.uniform3fv(pr.u('uGlow'), st.found ? [m.glow[2] * 0.9, m.glow[1] * 1.1, m.glow[0]] : m.glow);
    gl.uniform1f(pr.u('uPat'), m.pat); gl.uniform1f(pr.u('uPulse'), st.flash || 0);
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
  }
  gl.bindVertexArray(null);
}
function rimDraw(F) {
  // towers along both rim walls and pylons under the hull, repeated around the whole ring
  const gl = E.gl, pr = PR.pRim; gl.useProgram(pr.p); setCommon(pr, F);
  const DTH = 2 * Math.PI / HULLSEG, th = F.s / R, cj = Math.floor(th / DTH);
  gl.uniform1f(pr.u('uCamJ'), cj); gl.uniform1f(pr.u('uCamJf'), th / DTH - cj);
  gl.uniform3fv(pr.u('uObjRel'), [0, 0, 0]); gl.uniform1f(pr.u('uPulse'), 0);
  gl.bindVertexArray(PR.rimMesh.vao);
  const row = (z, h, dir, step, phase, scl, base, glow, pat) => {
    gl.uniform1f(pr.u('uStep'), step); gl.uniform1f(pr.u('uPhase'), phase); gl.uniform1f(pr.u('uRowZ'), z - F.z); gl.uniform1f(pr.u('uRowH'), h - F.alt);
    gl.uniform1f(pr.u('uRowHabs'), h); gl.uniform1f(pr.u('uDir'), dir); gl.uniform3fv(pr.u('uScl'), scl);
    gl.uniform3fv(pr.u('uBase'), base); gl.uniform3fv(pr.u('uGlow'), glow); gl.uniform1f(pr.u('uPat'), pat);
    gl.drawElementsInstanced(gl.TRIANGLES, PR.rimMesh.n, gl.UNSIGNED_INT, 0, Math.round(HULLSEG / step));
  };
  const steel = [0.07, 0.075, 0.085];
  row(HW + TWALL * 0.5, HWALL, 1, 2, 0, [520, 3000, 520], steel, [3.4, 1.4, 0.45], 260);
  row(-HW - TWALL * 0.5, HWALL, 1, 2, 1, [520, 3000, 520], steel, [3.4, 1.4, 0.45], 260);
  row(0, -TH, -1, 4, 0, [900, 5200, 900], steel, [3.0, 1.2, 0.4], 420);
  row(HW * 0.62, -TH, -1, 4, 2, [600, 3200, 600], steel, [0.8, 1.8, 3.0], 300);
  row(-HW * 0.62, -TH, -1, 4, 2, [600, 3200, 600], steel, [0.8, 1.8, 3.0], 300);
  gl.bindVertexArray(null);
}
function beamsDraw(F) {
  const gl = E.gl, pr = PR.pBeam; gl.useProgram(pr.p); setCommon(pr, F);
  gl.bindVertexArray(PR.beamVAO);
  const beam = (base, dir, len, wid, col) => {
    gl.uniform3fv(pr.u('uBaseP'), base); gl.uniform3fv(pr.u('uDir'), dir); gl.uniform1f(pr.u('uLen'), len); gl.uniform1f(pr.u('uWid'), wid); gl.uniform3fv(pr.u('uColor'), col);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };
  for (const st of WORLD.sites) {
    const m = PR.meshes[st.kind]; if (!m.beam || !st.rel) continue;
    const k = st.found ? 0.35 : 1.0;
    const col = st.found ? [0.5 * k, 0.75 * k, 1.0 * k] : [2.6, 1.15, 0.38];
    beam(st.rel, st.upL, m.beam, st.kind === 'gate' ? 14 : 24, col);
    if (st.kind === 'gate') beam(st.rel, v3.mul(st.upL, -1), (st.hover || 1000) * 0.98, 10, v3.mul(col, 0.6));
  }
  if (GAME.complete) {
    // the hub answers: a column of light along the axis of the ring
    const hub = WORLD.sites.find(s => s.kind === 'hub'), ax = toLocal([0, 0, 1], F);
    beam(hub.rel, ax, 900000, 900, [0.9, 1.6, 2.6]); beam(hub.rel, v3.mul(ax, -1), 900000, 900, [0.9, 1.6, 2.6]);
  }
  gl.bindVertexArray(null);
}
