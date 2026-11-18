// Offline field survey. Grid distances are planimetric; longitude wraps, the two rim walls do not.
export function surveyAtlas(nx: number, nz: number, step: number, h: Float32Array, w: Float32Array,
  basin: Uint8Array, receiver: Int32Array, order: Int32Array, acc: Float32Array, streamCells: number, saddle = 300) {
  const n = nx * nz, point = (i: number) => ({ s: (i % nx + 0.5) * step, z: (Math.floor(i / nx) + 0.5 - nz / 2) * step });
  // Edge-connected patches. Unroll longitude as we follow edges, so a short range across s=0 stays short.
  const stack = new Int32Array(n), longitude = new Int32Array(n), seen = new Uint8Array(n);
  const patches = (lake: boolean) => {
    const valid = (i: number) => lake ? basin[i] && w[i] > h[i] + 0.02 : h[i] >= saddle && w[i] <= h[i];
    let best = 0, result = null;
    seen.fill(0);
    for (let start = 0; start < n; start++) {
      if (seen[start] || !valid(start)) continue;
      seen[start] = 1; stack[0] = start; longitude[start] = start % nx;
      let todo = 1, count = 0, lo = start, hi = start, mark = start;
      while (todo) {
        const i = stack[--todo], x = i % nx; count++;
        if (longitude[i] < longitude[lo]) lo = i;
        if (longitude[i] > longitude[hi]) hi = i;
        if (lake ? w[i] - h[i] > w[mark] - h[mark] : h[i] > h[mark]) mark = i;
        for (let k = 0; k < 4; k++) {
          const ds = k === 0 ? -1 : k === 1 ? 1 : 0;
          const j = ds ? i - x + (x + nx + ds) % nx : k === 2 ? i - nx : i + nx;
          if (j < 0 || j >= n || seen[j] || !valid(j) || (lake && Math.abs(w[j] - w[i]) > 0.2)) continue;
          seen[j] = 1; longitude[j] = longitude[i] + ds; stack[todo++] = j;
        }
      }
      const span = Math.min(nx, longitude[hi] - longitude[lo] + 1) * step;
      const value = lake ? count * step * step : span;
      if (value > best) { best = value; result = { value, mark: point(mark), height: Math.round(lake ? w[mark] : h[mark]), from: point(lo), to: point(hi) }; }
    }
    return result;
  };
  const lake = patches(true), range = patches(false);
  // Receivers precede tributaries in flood order. A channel continues through a basin to its outlet;
  // its first sea seed ends the course. Diagonal steps, including seam crossings, cost sqrt(2) cells.
  const dist = new Float64Array(n); let source = -1;
  for (const i of order) {
    const j = receiver[i]; if (j < 0 || acc[i] < streamCells) continue;
    dist[i] = dist[j] + step * (i % nx !== j % nx && Math.floor(i / nx) !== Math.floor(j / nx) ? Math.SQRT2 : 1);
    if (!basin[i] && (source < 0 || dist[i] > dist[source])) source = i;
  }
  const course = []; let mouth = source, last = Infinity; const metres = source < 0 ? 0 : Math.round(dist[source]);
  for (let i = source; i >= 0; i = receiver[i]) {
    if (last - dist[i] >= 120 || receiver[i] < 0) { course.push(point(i)); last = dist[i]; }
    mouth = i;
  }
  // Independent record: longest uninterrupted channel with visible surface outside lake basins.
  // A dry waterfall lip, sea seed or flooded depression ends a reach, even on the same drainage tree.
  dist.fill(0); let head = -1, summit = 0;
  const wetted = (i: number) => i >= 0 && receiver[i] >= 0 && acc[i] >= streamCells && !basin[i] && w[i] > h[i] + 0.02;
  for (const i of order) {
    if (h[i] > h[summit]) summit = i;
    const j = receiver[i]; if (!wetted(i) || !wetted(j)) continue;
    dist[i] = dist[j] + step * (i % nx !== j % nx && Math.floor(i/nx) !== Math.floor(j/nx) ? Math.SQRT2 : 1);
    if (head < 0 || dist[i] > dist[head]) head = i;
  }
  let tail = head; const reachCourse = []; last = Infinity;
  if (head >= 0) for (let i = head; ; i = receiver[i]) {
    tail = i; if (last-dist[i] >= 120 || !dist[i]) { reachCourse.push(point(i)); last = dist[i]; }
    if (!dist[i]) break;
  }
  return { summit: { ...point(summit), height: Math.round(h[summit]) }, reach: head < 0 ? null : { metres: Math.round(dist[head]), from: point(head), to: point(tail), course: reachCourse }, gridMetres: step, saddleMetres: saddle, lake, range, river: source < 0 ? null : { metres, source: point(source), mouth: point(mouth), course } };
}
