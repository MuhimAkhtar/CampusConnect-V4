// Plain geometry for walking: rings are closed lists of [x, z].
export function inside([x, z], ring) {
  let r = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) r = !r; }
  return r;
}
const boxes = new WeakMap();
function box(ring) {
  let b = boxes.get(ring);
  if (!b) { const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]); boxes.set(ring, (b = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)])); }
  return b;
}
/** Where a body of size r must go when it touches the ring, or null when it is free. */
export function pushOut(x, z, ring, r) {
  const b = box(ring); if (x < b[0] - r || x > b[1] + r || z < b[2] - r || z > b[3] + r) return null;
  let best = Infinity, nx = 0, nz = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], dx = ring[i][0] - ax, dz = ring[i][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), px = ax + t * dx, pz = az + t * dz, d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; nx = px; nz = pz; }
  }
  const deep = inside([x, z], ring); if (!deep && best >= r) return null;
  const s = ((deep ? -1 : 1) * r) / (best || 1e-6); return [nx + (x - nx) * s, nz + (z - nz) * s];
}
/** How far a ray goes before it meets the ring. */
export function crossing(x, z, dx, dz, ring) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], ex = ring[i][0] - ax, ez = ring[i][1] - az, k = dx * ez - dz * ex; if (Math.abs(k) < 1e-9) continue;
    const t = ((ax - x) * ez - (az - z) * ex) / k, s = ((ax - x) * dz - (az - z) * dx) / k; if (t > 0 && s >= 0 && s <= 1 && t < best) best = t;
  }
  return best;
}
/** Finds a way around the walls. Returns the corners to walk to, the goal last. */
export function makeGuide(edge, walls, trees = [], cell = 1.3) {
  const [x0, x1, z0, z1] = box(edge), W = Math.ceil((x1 - x0) / cell), H = Math.ceil((z1 - z0) / cell), cost = new Float32Array(W * H).fill(1), X = (i) => x0 + ((i % W) + 0.5) * cell, Z = (i) => z0 + (Math.floor(i / W) + 0.5) * cell;
  const cells = (a, b, c, d, f) => { for (let v = Math.max(0, Math.floor((c - z0) / cell)); v <= Math.min(H - 1, Math.floor((d - z0) / cell)); v++) for (let u = Math.max(0, Math.floor((a - x0) / cell)); u <= Math.min(W - 1, Math.floor((b - x0) / cell)); u++) f(v * W + u); };
  for (let i = 0; i < W * H; i++) if (!inside([X(i), Z(i)], edge)) cost[i] = 0;
  for (const [x, z] of trees) cells(x - 0.6, x + 0.6, z - 0.6, z + 0.6, (i) => { if (cost[i]) cost[i] = 5; });
  for (const w of walls) { const b = box(w); cells(b[0] - 1, b[1] + 1, b[2] - 1, b[3] + 1, (i) => { if (pushOut(X(i), Z(i), w, 1)) cost[i] = 0; }); }
  const near = ([x, z]) => { let best = Infinity, at = -1; for (let r = 1; r < 9 && at < 0; r += 2) cells(x - r * cell, x + r * cell, z - r * cell, z + r * cell, (i) => { const d = Math.hypot(X(i) - x, Z(i) - z); if (cost[i] && d < best) { best = d; at = i; } }); return at; };
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5); for (let k = 1; k < n; k++) { const u = Math.floor((a[0] + ((b[0] - a[0]) * k) / n - x0) / cell), v = Math.floor((a[1] + ((b[1] - a[1]) * k) / n - z0) / cell); if (cost[v * W + u] !== 1) return false; } return true; };
  return (from, to) => {
    if (clear(from, to)) return [to];
    const a = near(from), b = near(to); if (a < 0 || b < 0) return [to];
    const g = new Float32Array(W * H).fill(Infinity), back = new Int32Array(W * H).fill(-1), heap = [[0, a]], guess = (i) => Math.hypot(X(i) - X(b), Z(i) - Z(b)) / cell; g[a] = 0;
    while (heap.length) {
      const [f, i] = heap[0], tail = heap.pop();
      if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= tail[0]) break; heap[k] = heap[c]; k = c; } heap[k] = tail; }
      if (i === b) break; if (f > g[i] + guess(i) + 1e-3) continue;
      const u = i % W, v = Math.floor(i / W);
      for (let dv = -1; dv <= 1; dv++) for (let du = -1; du <= 1; du++) {
        if ((!du && !dv) || u + du < 0 || u + du >= W || v + dv < 0 || v + dv >= H) continue;
        const j = i + dv * W + du; if (!cost[j] || (du && dv && (!cost[i + du] || !cost[i + dv * W]))) continue;
        const d = g[i] + cost[j] * (du && dv ? 1.4142 : 1); if (d >= g[j] - 1e-6) continue;
        g[j] = d; back[j] = i; let k = heap.length; const q = [d + guess(j), j]; heap.push(q); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= q[0]) break; heap[k] = heap[p]; k = p; } heap[k] = q;
      }
    }
    if (back[b] < 0) return [to];
    const way = [to]; for (let i = b; i !== a; i = back[i]) way.push([X(i), Z(i)]); way.reverse();
    const out = []; let at = from; for (let i = 0; i < way.length;) { let k = Math.min(way.length - 1, i + 60); while (k > i && !clear(at, way[k])) k--; out.push(way[k]); at = way[k]; i = k + 1; } // cut the corners
    return out;
  };
}
