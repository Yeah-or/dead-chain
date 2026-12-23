// A map of the playroom for whoever has to think about it: every place a
// body of a given size can stand, one per square metre and level, and every
// way from one to the next with how long it takes. Benny's map and Pip's are
// different maps: the tall ledges are a single pull for Benny and a jump
// and a scramble for Pip. A slide is transient, never a place to stand.
import { HALL } from './level.js';
import { GRAVITY, STEP, apex, blocked, climbTime, support } from './body.js';

export const WALK = 0, DROP = 1, CLIMB = 2, HOP = 3 /* jump at the wall, then pull up */, LEAP = 4 /* across a gap */;
const W = HALL.x1 - HALL.x0, D = HALL.z1 - HALL.z0;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function buildNav(solids, kind) {
  const { r, h } = kind, nodes = [], cells = Array.from({ length: W * D }, () => []);
  const cx = (i) => HALL.x0 + i + 0.5, cz = (j) => HALL.z0 + j + 0.5;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const x = cx(i), z = cz(j), tops = [0];
    for (const s of solids) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && !tops.includes(s.y1)) tops.push(s.y1);
    for (const y of tops.sort((a, b) => a - b)) {
      if (blocked(solids, x, y, z, r, h)) continue;
      const under = support(solids, x, y, z, 0.05);
      if (Math.abs(under.top - y) > 1e-3 || under.on?.kind === 'pad') continue; // nothing to stand on here, or it would throw him
      cells[j * W + i].push(nodes.length);
      nodes.push({ id: nodes.length, i, j, x, y, z, out: [] });
    }
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= W || j >= D ? [] : cells[j * W + i]);
  const level = (i, j, y) => at(i, j).find((n) => Math.abs(nodes[n].y - y) <= STEP);
  const link = (a, b, type, cost) => a.out.push({ to: b.id, type, cost });
  const fall = (d) => Math.sqrt(2 * Math.max(0, d) / GRAVITY);
  const top = apex(kind), run = kind.speed;
  for (const a of nodes) {
    DIRS.forEach(([di, dj], n) => {
      const straight = n < 4, len = straight ? 1 : Math.SQRT2;
      for (const id of at(a.i + di, a.j + dj)) {
        const b = nodes[id], dy = b.y - a.y;
        if (Math.abs(dy) <= STEP) {
          // No cutting a corner that has a wall or a drop in it
          if (straight || (level(a.i + di, a.j, a.y) !== undefined && level(a.i, a.j + dj, a.y) !== undefined)) link(a, b, WALK, len / run);
        } else if (!straight) continue;
        else if (dy > 0) {
          if (blocked(solids, a.x, a.y, a.z, r, dy + kind.h) || blocked(solids, b.x, b.y, b.z, r, kind.h)) continue; // something over his head on the way up, or no room to stand when he gets there
          if (dy <= kind.reach) link(a, b, CLIMB, 1 / run + climbTime(kind, dy));
          else if (dy <= top * 0.86 + kind.reach) link(a, b, HOP, 1 / run + 0.38 + climbTime(kind, kind.reach));
        } else if (!blocked(solids, b.x, b.y, b.z, r, kind.h - dy)) link(a, b, DROP, 1 / run + fall(-dy)); // a clear fall all the way down
      }
      // A running jump, when the next square at his level is missing
      if (level(a.i + di, a.j + dj, a.y) !== undefined) return;
      for (let d = 2; d <= 7; d++) {
        const dist = d * len, t = dist / run, rise = kind.jump * t - GRAVITY * t * t / 2;
        let clear = true, landed = false;
        for (const id of at(a.i + di * d, a.j + dj * d)) {
          const b = nodes[id], dy = b.y - a.y;
          if (dy > rise - 0.15 || dy < -9) continue;
          // Fly the arc and see that nothing is in the way
          for (let s = 0.5; s < dist - 0.3 && clear; s += 0.5) {
            const ts = s / run, y = a.y + kind.jump * ts - GRAVITY * ts * ts / 2;
            if (y < b.y - 0.05 && s > dist - 1) break;
            if (blocked(solids, a.x + di / len * s, Math.max(y, 0), a.z + dj / len * s, r, kind.h)) clear = false;
          }
          if (!clear) break;
          if (dy < -STEP && blocked(solids, b.x, b.y, b.z, r, kind.h + Math.min(rise, 0) - dy)) continue; // a roof over where he would come down
          link(a, b, LEAP, t + fall(rise - dy) * 0.5 + 0.12); if (dy >= -STEP) landed = true; // a drop is not the far side: keep looking past it
        }
        if (landed || !clear) break;
        // Something solid in between at his own level ends the run-up
        if (blocked(solids, a.x + di * d, a.y, a.z + dj * d, r, kind.h)) break;
      }
    });
  }
  // The same ways again as flat arrays, square after square, for `travel`
  const first = new Int32Array(nodes.length + 1), all = nodes.flatMap((n) => { first[n.id + 1] = first[n.id] + n.out.length; return n.out; });
  all.forEach((e, k) => { e.k = k; });
  return { nodes, cells, first, to: Int32Array.from(all, (e) => e.to), cost: Float64Array.from(all, (e) => e.cost), W, D, kind };
}

// Where a body is on the map: the square under it, on the level at or just below its feet
export function nodeAt(nav, x, y, z) {
  const i = Math.min(W - 1, Math.max(0, Math.floor(x - HALL.x0))), j = Math.min(D - 1, Math.max(0, Math.floor(z - HALL.z0)));
  let best = -1, far = 1e9;
  for (let rad = 0; rad <= 3 && best < 0; rad++) {
    for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
      const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= D) continue;
      for (const id of nav.cells[jj * W + ii]) {
        const n = nav.nodes[id], below = y - n.y;
        const d = Math.hypot(n.x - x, n.z - z) + (below >= -0.6 ? below * 0.6 : 4 - below * 3);
        if (d < far) { far = d; best = id; }
      }
    }
  }
  // The centre can cross a lip while the feet are still on it. Prefer that
  // ledge to the floor several metres below, for both runner and pursuer.
  if (best >= 0 && Math.abs(nav.nodes[best].y - y) > STEP) {
    const reach = 0.5 + nav.kind.r;
    for (let jj = Math.max(0, j - 1); jj <= Math.min(D - 1, j + 1); jj++)
      for (let ii = Math.max(0, i - 1); ii <= Math.min(W - 1, i + 1); ii++)
        for (const id of nav.cells[jj * W + ii]) {
          const n = nav.nodes[id];
          if (Math.abs(n.y - y) < 1e-3 && Math.abs(n.x - x) < reach && Math.abs(n.z - z) < reach) return id;
        }
  }
  return best;
}

// Seconds from one square to every other. `toll(node)` adds to the price of stepping on a square.
// `bar(node, t)` says no to arriving on a square at time t. With `until`, it stops once the way there is settled.
// This runs several times a second in the middle of a chase, so it works on flat arrays and leaves nothing behind to collect.
let heap = new Int32Array(0), pos = new Int32Array(0);
export function travel(nav, from, toll = null, time = null, prev = null, bar = null, until = -1) {
  const { nodes, first, to, cost } = nav, n = nodes.length;
  time = time || new Float32Array(n); prev = prev || new Int32Array(n);
  time.fill(Infinity); prev.fill(-1);
  if (heap.length < n) { heap = new Int32Array(n); pos = new Int32Array(n); }
  pos.fill(-1);
  let size = 1;
  heap[0] = from; time[from] = 0; pos[from] = 0;
  while (size) {
    const u = heap[0]; pos[u] = -2;
    if (u === until) break;
    if (--size) { // the last one goes to the top and sinks to its place
      const v = heap[size], t = time[v];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i, best = t;
        if (l < size && time[heap[l]] < best) { m = l; best = time[heap[l]]; }
        if (r < size && time[heap[r]] < best) m = r;
        if (m === i) break;
        heap[i] = heap[m]; pos[heap[i]] = i; i = m;
      }
      heap[i] = v; pos[v] = i;
    }
    for (let k = first[u], end = first[u + 1]; k < end; k++) {
      const w = to[k]; if (pos[w] === -2) continue;
      const t = time[u] + cost[k] + (toll ? toll(nodes[w]) : 0);
      if (!(t < time[w]) || (bar && bar(nodes[w], t))) continue;
      time[w] = t; prev[w] = u;
      let i = pos[w]; if (i < 0) i = size++;
      while (i > 0) { const p = (i - 1) >> 1; if (time[heap[p]] <= time[w]) break; heap[i] = heap[p]; pos[heap[i]] = i; i = p; }
      heap[i] = w; pos[w] = i;
    }
  }
  return { time, prev };
}

// The squares to go through, first to last
export function route(prev, from, to) {
  const path = [];
  for (let n = to; n !== -1 && path.length < 400; n = prev[n]) { path.push(n); if (n === from) break; }
  return path[path.length - 1] === from ? path.reverse() : null;
}
export const price = (nav, e, cost) => { e.cost = nav.cost[e.k] = cost; };
export const edge = (nav, a, b) => nav.nodes[a].out.find((e) => e.to === b);

// How out of the way each square is, 0 for the middle of things and 1 for the
// far end of a dead end: the mean time to get to it from all over the hall.
// Whoever is being hunted wants to stay where there are ways to go.
export function remoteness(nav, samples = 40) {
  const n = nav.nodes.length, sum = new Float32Array(n), stride = Math.max(1, Math.floor(n / samples));
  let count = 0;
  for (let from = stride >> 1; from < n; from += stride) { const { time } = travel(nav, from); for (let i = 0; i < n; i++) sum[i] += Math.min(time[i], 20); count++; }
  let lo = Infinity, hi = 0;
  for (let i = 0; i < n; i++) { sum[i] /= count; lo = Math.min(lo, sum[i]); hi = Math.max(hi, sum[i]); }
  for (let i = 0; i < n; i++) nav.nodes[i].far = (sum[i] - lo) / (hi - lo);
  return nav;
}
