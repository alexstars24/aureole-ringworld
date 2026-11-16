// Where the land meets the water. For every texel of the strip grid: the distance to the
// waterline (metres; positive on land, negative in water) and the surface level of the nearest
// water. Shading uses the level against the pixel's own height for the exact waterline, and the
// distance for how far a beach, a wet band or a bank reaches. Chamfer distance transform
// (steps of 1 and sqrt 2 texels), wrapping along the ring.

export interface ShoreField { dist: Float32Array; level: Float32Array }

export function shoreField(height: Float32Array, water: Float32Array, NX: number, NZ: number, DX: number): ShoreField {
  const N = NX * NZ, INF = 1e9, D2 = Math.SQRT2;
  const wet = new Uint8Array(N);
  for (let i = 0; i < N; i++) wet[i] = water[i] > height[i] ? 1 : 0;
  // two transforms: land cells measure to the nearest water cell, water cells to the nearest land
  const dist = new Float32Array(N), level = new Float32Array(N);
  for (const side of [0, 1]) {
    const d = new Float32Array(N), lv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      // seeds: cells of the other kind
      if (wet[i] !== side) { d[i] = 0; lv[i] = water[i]; } else { d[i] = INF; lv[i] = 0; }
    }
    const relax = (i: number, j: number, w: number) => { const c = d[j] + w; if (c < d[i]) { d[i] = c; lv[i] = lv[j]; } };
    for (let round = 0; round < 2; round++) {   // twice, for the wrap at s = 0
      for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
        const i = y * NX + x, xl = (x + NX - 1) % NX, xr = (x + 1) % NX;
        relax(i, y * NX + xl, 1);
        if (y > 0) { relax(i, (y - 1) * NX + x, 1); relax(i, (y - 1) * NX + xl, D2); relax(i, (y - 1) * NX + xr, D2); }
      }
      for (let y = NZ - 1; y >= 0; y--) for (let x = NX - 1; x >= 0; x--) {
        const i = y * NX + x, xl = (x + NX - 1) % NX, xr = (x + 1) % NX;
        relax(i, y * NX + xr, 1);
        if (y < NZ - 1) { relax(i, (y + 1) * NX + x, 1); relax(i, (y + 1) * NX + xr, D2); relax(i, (y + 1) * NX + xl, D2); }
      }
    }
    for (let i = 0; i < N; i++) if (wet[i] === side) {
      // the waterline lies about half a texel from the centre of the nearest cell of the other kind
      const m = Math.min(d[i], 400) * DX - DX / 2;
      if (side === 0) { dist[i] = m; level[i] = lv[i]; } else { dist[i] = -m; level[i] = water[i]; }
    }
  }
  return { dist, level };
}
