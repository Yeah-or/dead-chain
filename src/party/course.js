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
// A hoarding: a board on two legs with the same thing written on both sides. Pip runs under it or along the top.
// along: 'x' or 'z', the way its long side goes. The board is twice as long as it is high.
const board = (x, z, wide, top, sign, along = 'x', tint = '#1c2150') => {
  const h = wide / 2, X = along === 'x', leg = wide / 2 - 0.3;
  const b = [Object.assign(X ? box(x, z, wide, 0.5, top, tint, top - h) : box(x, z, 0.5, wide, top, tint, top - h), { signs: X ? ['+z', '-z'] : ['+x', '-x'], sign })];
  for (const k of [-leg, leg]) b.push(X ? box(x + k, z, 0.3, 0.3, top - h, 6) : box(x, z + k, 0.3, 0.3, top - h, 6));
  return b;
};
// Something written on the side of a block: which faces, and which sign
const says = (b, sign, ...signs) => Object.assign(b, { sign, signs });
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
  // Rail after rail: over, over, over
  hurdles: () => [-8, -4.8, -1.6, 1.6, 4.8, 8].map((z, i) => box(0, z, 9 - (i % 2) * 2, 0.5, 0.85 + (i % 3) * 0.12, 1 + i % 3)),
  // Long walls with a gap along the bottom that only somebody sliding gets through
  slots: () => [-5, 0, 5].flatMap((z, i) => [box(0, z, 13, 1.2, 2.5, 1 + i, 0.72), box(-7, z, 1.2, 1.2, 3.1, 4), box(7, z, 1.2, 1.2, 3.1, 4)]),
  // From pad to pad, over the walls between them
  pads: () => [box(-8, 0, 2.6, 2.6, 0.35, 5, 0, 1), box(-3.6, 0, 1.2, 8, 3.2, 1), box(0, 0, 2.6, 2.6, 0.35, 5, 0, 1), box(3.6, 0, 1.2, 8, 3.2, 3), box(8, 0, 2.6, 2.6, 0.35, 5, 0, 1)],
  // Steep faces, for hands
  cliffs: () => [box(-5, -2, 6, 6, 3.1, 1), box(1, 1.4, 5, 6, 6, 2), box(6.6, -1, 5, 6, 3, 3), box(1, -5.4, 4, 3, 1.4, 4)],
  // Crates left anyhow
  crates: () => [[-6, -4, 1.2], [-3, -5, 2.2], [0, -3, 1.2], [3, -5, 3.2], [6, -3, 2], [-6, 1, 2.2], [-2, 1.5, 3.2], [2.4, 1, 1.4], [6, 2, 3], [-4, 5.6, 1.2], [0, 5.4, 2.2], [4, 6, 1.2]].map(([x, z, t], i) => box(x, z, 2, 2, t, 1 + i % 4)),
};
// The places of the big planet, as somebody would build them out of blocks from memory
const PLACES = {
  'times-square': ['Times Square', () => [...[0.5, 1, 1.5, 2, 2.5].map((t, i) => box(0, -5.4 + i * 1.3, 6, 1.3, t, '#e5342e')), says(box(-7, 2, 5, 6, 5.4, '#39406e'), 'times-square', '-z', '+x'), says(box(6.6, 2.4, 5, 5, 7.4, '#4b5488'), 'injective', '-z', '-x'), says(box(0, 4, 5, 3.4, 4, '#2c3158'), 'party', '-z', '+z')]],
  choice: ['Choice', () => [box(-6, 0, 2.4, 2.4, 4.4, '#6b4dff'), box(6, 0, 2.4, 2.4, 4.4, '#6b4dff'), says(box(0, 0, 14.4, 2.4, 5.6, '#8f7bff', 4.4), 'choice', '+z', '-z'), box(0, -5, 5, 2.4, 1.2, 0), box(-4.6, -3.4, 2.4, 2.4, 2.4, 1), box(0, 5, 3, 3, 1.6, 4), box(5, 4.6, 2.4, 2.4, 3, 1)]],
  helix: ['Helix', () => [says(box(0, 0, 3.4, 3.4, 7.4, '#1b2a58'), 'helix', '+x', '-x', '+z', '-z'), ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.785; return box(Math.cos(a) * 4.6, Math.sin(a) * 4.6, 2.5, 2.5, 0.8 + i * 0.8, i % 2 ? '#38d6ff' : '#5b7bff', i > 3 ? i * 0.8 + 0.3 : 0); })]],
  hydro: ['Hydro Protocol', () => [box(0, -2.5, 14, 8, 0.25, '#4cc3f0'), says(box(0, 3.4, 15, 2.6, 3.6, '#dfe9f5'), 'hydro', '-z', '+z'), box(-5, -3, 1.8, 1.8, 1.2, '#2f86d6'), box(-1.8, -4, 1.8, 1.8, 1.8, '#2f86d6'), box(1.6, -2.6, 1.8, 1.8, 2.4, '#2f86d6'), box(5, -3.6, 1.8, 1.8, 1.4, '#2f86d6'), box(6.8, 6.2, 2.4, 2.4, 0.35, 5, 0, 1)]],
  talis: ['Talis Protocol', () => [...board(-5, -3, 5, 3.6, 'talis'), ...board(5, -3, 5, 3.6, 'nft', 'x', '#6d3bd8'), ...board(0, 4, 6, 4.4, 'talis', 'x', '#e8408f'), box(0, -3, 2.4, 2.4, 1.6, 0), box(-6.4, 3, 2.4, 2.4, 2.2, 3), box(6.4, 3, 2.4, 2.4, 2.2, 3)]],
  shrine: ['The Old Shrine', () => [...[-7, -3.4, 0.2].flatMap((z) => [box(-3, z, 0.7, 0.7, 3, '#d63a2c'), box(3, z, 0.7, 0.7, 3, '#d63a2c'), box(0, z, 8.4, 1, 3.5, '#b82a20', 3)]), box(0, 5.2, 8, 5.4, 0.8, '#b9b2a6'), says(box(0, 5.6, 5.4, 3.6, 3.4, '#8a4a30'), 'shrine', '-z'), box(0, 5.6, 8, 5.4, 4, '#3c4a5c', 3.4), box(0, 5.6, 4.6, 2.8, 4.8, '#4c5c70', 4)]],
  zen: ['The Dry Garden', () => [box(0, 0, 14, 11, 0.12, '#efe6cf'), box(-4, -2, 2.6, 2, 1.4, '#7c8790'), box(-1, 1.6, 2, 2.4, 2.4, '#6a747d'), box(2.4, -1.6, 3, 2.6, 1.2, '#8b959d'), box(5, 2, 2, 2, 3.2, '#6a747d'), box(-5, 3.6, 1.8, 1.8, 0.8, '#8b959d'), ...board(0, 6.4, 5, 3.6, 'zen')]],
  canary: ['Canary Capital', () => [box(0, 0, 11, 11, 1.6, '#22345f'), box(0, 0, 8, 8, 3.2, '#2d4a8a'), says(box(0, 0, 5, 5, 6, '#ffd23f'), 'canary', '+x', '-x', '+z', '-z'), box(0, 0, 2.4, 2.4, 7.6, '#22345f')]],
  'wall-street': ['The Trading Floor', () => [...[1.4, 2.2, 1.6, 3, 4, 3.2, 4.8].map((t, i) => box(-8.4 + i * 2.8, -2 + (i % 2) * 1.4, 1.8, 1.8, t, [1, 1, 0, 1, 1, 0, 1][i] ? '#25c987' : '#ff4d6d')), box(-5, 4.4, 5, 1.6, 1.1, 6), box(2, 4.4, 5, 1.6, 1.1, 6), ...board(-1.5, 7.2, 6, 4.2, 'wall-street')]],
  room: ["A Trader's Room", () => [box(-5.6, 0, 5, 9, 1.3, '#f0f0fa'), box(-5.6, 3.4, 4.4, 2, 1.8, '#8f7bff'), box(4, 3.4, 9, 3.4, 2.8, '#a5703f', 2.4), box(-0.2, 3.4, 0.5, 3, 2.4, '#7c5230'), box(8.2, 3.4, 0.5, 3, 2.4, '#7c5230'), says(box(4, 4.6, 5.6, 0.5, 5.8, '#14182e', 3), 'room', '-z', '+z'), box(4, -2, 2.8, 2.8, 1.5, '#5b4bff'), box(4, -3.7, 2.8, 0.6, 3.4, '#4a3bdb')]],
  hackers: ['Injective Hacker House', () => [says(box(0, 1, 9, 7, 3.2, '#5b4bff'), 'hackers', '-z', '+z'), box(0, 1, 10, 5.4, 4.2, '#ff9d3f', 3.2), box(0, 1, 10, 2.8, 5.2, '#ff7d3f', 4.2), box(3.4, 1, 1.4, 1.4, 6.6, '#c8482e'), box(-6.6, 0, 2.8, 3, 1.4, 4), box(6.6, 0, 2.8, 3, 1.4, 4), box(0, -5.4, 4, 1.6, 1, 6)]],
  metro: ['42 St Station', () => [box(-4.4, 0, 3, 17, 0.9, '#c9ccd4'), says(box(0, -4.6, 3, 8, 2.8, '#c3cad6', 0.3), 'metro', '+x', '-x'), says(box(0, 4.6, 3, 8, 2.8, '#c3cad6', 0.3), 'metro', '+x', '-x'), box(5, 5, 4, 4, 1.6, '#1d3fbf'), box(5, 0, 3, 3, 3.2, '#1d3fbf'), box(5, -5.4, 2.6, 2.6, 0.35, 5, 0, 1)]],
  sprout: ['Sprout Grove', () => [[-6, -2, 1.5], [-2, 2, 2.8], [2.4, -2, 4.1], [6, 2.4, 2.6], [0, -6, 1.4], [6, -5, 5.2]].flatMap(([x, z, t], i) => [box(x, z, 0.6, 0.6, t - 0.4, '#3d9a48'), box(x, z, 3.2, 3.2, t, i % 2 ? '#7dffa0' : '#52d977', t - 0.4)]).concat(board(-1, 6.6, 5, 3.6, 'sprout'))],
  lounge: ['Inj Lounge', () => [box(0, 4.6, 12, 1.8, 1.5, '#6b3fd1'), box(-5, -1, 5, 2, 0.8, '#ff7d96'), box(-5, 0.6, 5, 0.8, 1.8, '#e8557a'), box(5, -1, 5, 2, 0.8, '#ff7d96'), box(5, 0.6, 5, 0.8, 1.8, '#e8557a'), box(0, -4.6, 0.6, 0.6, 2.8, 0), box(0, -4.6, 5, 5, 3.3, '#38d6ff', 2.8), ...board(0, 7, 6, 4.6, 'lounge')]],
};
// Little things in the open between them
const LITTLE = {
  car: (r) => [box(0, 0, 2, 4.4, 0.95, ['#ffcf2e', '#ff5a5a', '#4b8dff', '#ffffff'][(r * 4) | 0]), box(0, -0.2, 1.7, 2.2, 1.65, '#24304f')],
  hurdle: () => [box(0, 0, 4.4, 0.5, 0.95, 2)],
  graves: () => [box(-1.5, 0, 1.1, 0.4, 1.15, '#a9b0ba'), box(1.4, 0.7, 1.1, 0.4, 0.95, '#98a0ab')],
  pair: () => [box(-1, 0, 1.8, 1.8, 1.2, 1), box(1.1, 0.4, 1.8, 1.8, 2.3, 3)],
  sign: (r) => board(0, 0, 4.4, 3.8, ['injective', 'party', 'nft', 'pip'][(r * 4) | 0]),
  slot: () => [box(0, 0, 5, 0.9, 2, 4, 0.72), box(-2.8, 0, 0.8, 0.9, 2.4, 1), box(2.8, 0, 0.8, 0.9, 2.4, 1)],
  pad: () => [box(0, 0, 2.4, 2.4, 0.35, 5, 0, 1)],
};
const ORDER = Object.keys(KINDS), NAMED = Object.keys(PLACES);
export const SIGNS = [...NAMED, 'injective', 'party', 'nft', 'pip'];

export function buildCourse(seed = 11) {
  const rnd = random(seed), sites = [], all = [];
  const add = (dir, turn, boxes, kind, name = '') => {
    const up = norm(...dir), a = norm(...cross(Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up)), b = cross(up, a), c = Math.cos(turn), s = Math.sin(turn);
    const right = a.map((v, i) => v * c + b[i] * s), fwd = cross(right, up);
    const site = { up, right, fwd, kind, name, boxes, reach: Math.max(...boxes.map((q) => Math.hypot(Math.abs(q.x) + q.w, Math.abs(q.z) + q.d))) };
    for (const q of boxes) { q.site = site; q.id = all.length; all.push(q); }
    sites.push(site);
  };
  // Spread evenly, and none where Pip begins, at the top. Every fourth is one of the places
  const N = NAMED.length * 4;
  for (let i = 0; i < N; i++) {
    const y = 0.93 - (1.88 * i) / (N - 1), r = Math.sqrt(1 - y * y), t = i * 2.39996 + 0.4, place = i % 4 === 1 ? NAMED[(i >> 2) * 5 % NAMED.length] : null, kind = place || ORDER[(i - ((i + 2) >> 2)) % ORDER.length];
    add([Math.cos(t) * r, y, Math.sin(t) * r], rnd() * 6.283, place ? PLACES[place][1]() : KINDS[kind](), kind, place ? PLACES[place][0] : '');
  }
  const clear = (d, metres) => d[1] < Math.cos(7 / R) && sites.every((s) => d[0] * s.up[0] + d[1] * s.up[1] + d[2] * s.up[2] < Math.cos((s.reach + metres) / R));
  const small = Object.keys(LITTLE);
  for (let tries = 0, n = 0; n < 120 && tries < 6000; tries++) {
    const d = norm(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1), kind = small[n % small.length];
    if (clear(d, 5)) { add(d, rnd() * 6.283, LITTLE[kind](rnd()), kind); n++; }
  }
  for (let tries = 0, trees = 0; trees < 50 && tries < 3000; tries++) {
    const d = norm(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
    if (clear(d, 3.2)) { add(d, rnd() * 6.283, [box(0, 0, 0.7, 0.7, 4 + rnd() * 1.6)], 'tree'); trees++; }
  }
  // Coins on top of everything there is to stand on. The higher, the more they are worth
  const coins = [];
  for (const s of sites) for (const q of s.boxes) {
    if (s.kind === 'tree' || q.pad || q.top < 0.6 || Math.min(q.w, q.d) < 0.24) continue;
    const X = q.w >= q.d, long = Math.max(q.w, q.d), n = long > 5 ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const o = n > 1 ? (k - 1) * long * 0.6 : 0, x = q.x + (X ? o : 0), z = q.z + (X ? 0 : o);
      if (s.boxes.some((b) => b !== q && b.top > q.top && b.under < q.top + 1.3 && Math.abs(x - b.x) < b.w + 0.3 && Math.abs(z - b.z) < b.d + 0.3)) continue;
      const v = [0, 1, 2].map((i) => s.up[i] * R + s.right[i] * x + s.fwd[i] * z), l = Math.hypot(...v);
      coins.push({ x: v[0] / l, y: v[1] / l, z: v[2] / l, h: q.top + 0.75, worth: q.top > 4.5 ? 5 : q.top > 2.5 ? 2 : 1 });
    }
  }
  // Every square knows whose ground it is, so most of the crowd has nothing to look up
  const owner = new Int16Array(6 * CELLS * CELLS).fill(-1), n = CELLS, m = sites.length, flat = new Float64Array(m * 4);
  sites.forEach((s, i) => { flat.set(s.up, i * 4); flat[i * 4 + 3] = Math.cos((s.reach + 1.6) / R); });
  const even = Array.from({ length: n }, (_, k) => { const w = (k + 0.5) * 2 / n - 1; return Math.sign(w) * (1.2733 - Math.sqrt(1.2733 ** 2 - 4 * 0.2733 * Math.abs(w))) / (2 * 0.2733); });
  for (let f = 0; f < 6; f++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const u = even[i], v = even[j], k = f & 1 ? -1 : 1, l = 1 / Math.sqrt(1 + u * u + v * v), x = (f < 2 ? k : u) * l, y = (f < 2 ? u : f < 4 ? k : v) * l, z = (f < 4 ? v : k) * l;
    for (let q = 0, o = 0; q < m; q++, o += 4) if (x * flat[o] + y * flat[o + 1] + z * flat[o + 2] > flat[o + 3]) { owner[(f * n + i) * n + j] = q; break; }
  }

  const hit = { floor: 0, wall: null, pad: false };
  return {
    sites, boxes: all, owner, coins, places: NAMED.length,
    siteAt(x, y, z) { const id = owner[cellOf(x, y, z)]; return id < 0 ? null : sites[id]; },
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
