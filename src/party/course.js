// Block Party: the small green planet it is held on, and everything on it to
// run over. Plain numbers and no drawing: the same course is laid out here
// for the picture, for Pip's feet, and in the worker that moves the crowd.
export const R = 60;
export const CELLS = 96; // to a side, on each of six faces: about a metre each
export const SITE = 11; // no structure reaches further than this from its middle

const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Which square metre of the planet a direction falls in. A cube drawn over
// the ball, evened out so the squares are nearly of a size everywhere.
export function cellOf(x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  let face, u, v;
  if (ax >= ay && ax >= az) { face = x > 0 ? 0 : 1; u = y / ax; v = z / ax; }
  else if (ay >= az) { face = y > 0 ? 2 : 3; u = x / ay; v = z / ay; }
  else { face = z > 0 ? 4 : 5; u = x / az; v = y / az; }
  u *= 1.2733 - 0.2733 * Math.abs(u); v *= 1.2733 - 0.2733 * Math.abs(v);
  const i = Math.min(CELLS - 1, Math.max(0, ((u + 1) * CELLS / 2) | 0)), j = Math.min(CELLS - 1, Math.max(0, ((v + 1) * CELLS / 2) | 0));
  return (face * CELLS + i) * CELLS + j;
}

// --- What there is to climb ----------------------------------------------------
// Each is a list of blocks: middle x and z, half width and half depth, top, underside, colour.
const box = (x, z, w, d, top, tint = 0, under = 0, pad = 0) => ({ x, z, w: w / 2, d: d / 2, top, under, tint, pad });
const KINDS = {
  // Blocks of a chart, each a jump higher than the last
  stairs: () => [box(-6, 0, 3, 5, 1.2, 1), box(-1.6, 0, 3, 5, 2.4, 2), box(2.8, 0, 3, 5, 3.6, 1), box(7.4, 0, 3.4, 6, 4.8, 3)],
  // Two decks with a way across between them, and the ground free underneath
  bridge: () => [box(-8, 0, 4, 4, 2.6, 1), box(-8, 4, 3, 2.4, 1.3, 2), box(8, 0, 4, 4, 2.6, 1), box(8, -4, 3, 2.4, 1.3, 2), box(0, 0, 12.2, 1.5, 2.6, 4, 2.2)],
  // Posts to hop along
  posts: () => [1.1, 1.7, 2.3, 2.9, 3.5, 2.9, 2.0].map((top, i) => box((i - 3) * 3.1, i % 2 ? 1.3 : -1.3, 1.7, 1.7, top, 1 + i % 3)),
  // Low walls: over them for Pip, round them for everybody else
  walls: () => [box(-6, -3, 9, 0.6, 1.1, 4), box(3.5, -5, 0.6, 8, 1.1, 4), box(6, 3, 8, 0.6, 1.1, 4), box(-3.5, 5, 0.6, 8, 1.1, 4), box(0, 0, 2.6, 2.6, 2.2, 2)],
  // Containers, one across the other
  stack: () => [box(-3, 0, 2.6, 8.4, 1.5, 1), box(3, 0, 2.6, 8.4, 1.5, 3), box(0, -2.4, 8.6, 2.6, 3, 2), box(0.6, 3.1, 5, 2.4, 3, 4), box(6.6, 0, 1.8, 2, 0.8, 1)],
  // A pad that throws him up on to a roof nothing else reaches easily
  tower: () => [box(0, 0, 6, 6, 5.2, 3), box(-6, 0, 2.6, 2.6, 0.35, 5, 0, 1), box(6, 0, 2.6, 2.6, 0.35, 5, 0, 1), box(0, 7.4, 3, 2.4, 1.4, 2), box(0, 4.4, 3, 2, 2.8, 1)],
  // A row of roofs to run along
  roofs: () => [box(-7.5, -1, 4.5, 5, 1.4, 1), box(-1.6, 1, 4.5, 5, 2.6, 2), box(4.2, -1, 4.2, 5, 2.6, 4), box(9, 1, 2.8, 4, 1.4, 1), box(-1.6, -7, 2.4, 2.4, 0.35, 5, 0, 1)],
};
const ORDER = ['stairs', 'tower', 'bridge', 'walls', 'stack', 'posts', 'roofs'];

export function buildCourse(seed = 11) {
  const rnd = random(seed), sites = [], all = [];
  const add = (dir, turn, boxes, kind) => {
    const up = norm(...dir), a = norm(...cross(Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up)), b = cross(up, a), c = Math.cos(turn), s = Math.sin(turn);
    const right = a.map((v, i) => v * c + b[i] * s), fwd = cross(right, up);
    const site = { up, right, fwd, kind, boxes, reach: Math.max(...boxes.map((q) => Math.hypot(Math.abs(q.x) + q.w, Math.abs(q.z) + q.d))) };
    for (const q of boxes) { q.site = site; q.id = all.length; all.push(q); }
    sites.push(site);
  };
  // Spread evenly, and none where Pip begins, at the top
  const N = 24;
  for (let i = 0; i < N; i++) {
    const y = 0.93 - (1.88 * i) / (N - 1), r = Math.sqrt(1 - y * y), t = i * 2.39996 + 0.4;
    add([Math.cos(t) * r, y, Math.sin(t) * r], rnd() * 6.283, KINDS[ORDER[i % ORDER.length]](), ORDER[i % ORDER.length]);
  }
  const clear = (d, metres) => d[1] < Math.cos(7 / R) && sites.every((s) => d[0] * s.up[0] + d[1] * s.up[1] + d[2] * s.up[2] < Math.cos((s.reach + metres) / R));
  for (let tries = 0, trees = 0; trees < 46 && tries < 2000; tries++) {
    const d = norm(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
    if (clear(d, 3.2)) { add(d, rnd() * 6.283, [box(0, 0, 0.7, 0.7, 4 + rnd() * 1.6)], 'tree'); trees++; }
  }
  // Every square knows whose ground it is, so most of the crowd has nothing to look up
  const owner = new Int16Array(6 * CELLS * CELLS).fill(-1), n = CELLS;
  for (let f = 0; f < 6; f++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const even = (k) => { const w = (k + 0.5) * 2 / n - 1, a = Math.abs(w); return Math.sign(w) * (1.2733 - Math.sqrt(1.2733 ** 2 - 4 * 0.2733 * a)) / (2 * 0.2733); };
    const u = even(i), v = even(j), k = f & 1 ? -1 : 1;
    const d = norm(...(f < 2 ? [k, u, v] : f < 4 ? [u, k, v] : [u, v, k]));
    sites.forEach((s, id) => { if (d[0] * s.up[0] + d[1] * s.up[1] + d[2] * s.up[2] > Math.cos((s.reach + 1.6) / R)) owner[(f * n + i) * n + j] = id; });
  }

  const hit = { floor: 0, wall: null, pad: false };
  return {
    sites, boxes: all, owner,
    // What is under and in front of somebody `tall` high at a direction, `h` above the grass, who can step up `step`.
    // The same object comes back every time: read it before asking again.
    probe(x, y, z, h, step, tall, wide) {
      hit.floor = 0; hit.wall = null; hit.pad = false;
      const id = owner[cellOf(x, y, z)];
      if (id < 0) return hit;
      const s = sites[id], k = R / (x * s.up[0] + y * s.up[1] + z * s.up[2]);
      const lx = (x * s.right[0] + y * s.right[1] + z * s.right[2]) * k, lz = (x * s.fwd[0] + y * s.fwd[1] + z * s.fwd[2]) * k;
      for (const q of s.boxes) {
        const dx = Math.abs(lx - q.x) - q.w, dz = Math.abs(lz - q.z) - q.d;
        if (dx >= wide || dz >= wide) continue;
        if (q.top <= h + step) { if (q.top > hit.floor) { hit.floor = q.top; hit.pad = !!q.pad; } } // to the very line where the wall begins, or whoever steps off is caught in it
        else if (q.under < h + tall) hit.wall = q;
      }
      return hit;
    },
  };
}
