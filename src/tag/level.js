// The playroom under the hut: one big hall, laid out on a one-metre grid.
// x runs west to east, z south to north, y up. The lift lets Pip out in the
// middle of the west wall and Benny waits by the east one.
//
// Everything here is a box. What each is for:
//   block   Injective blocks: the stepped hub in the middle and loose crates
//   candle  chart candles to hop along, green up and red down
//   book    the order book: bid and ask terraces along the north wall
//   deck    walkways, tower tops and stairs
//   post    what holds a deck up
//   bar     a rail low enough to slide under
//   pad     a pump pad: whoever lands on it goes up
//   vent    a wall with a gap along the floor: Pip slides through at full tilt, Benny has to go over
//   beam    a catwalk a metre wide with a jump at each end of it
// Low passages (the mempool) are just the room left under other boxes: Pip
// runs through them upright, Benny has to go down on hands and knees.
export const HALL = { x0: -32, x1: 32, z0: -22, z1: 22, top: 13 };
export const START = { pip: { x: -30, z: 0.5, yaw: Math.PI / 2 }, benny: { x: 30, z: 0.5, yaw: -Math.PI / 2 } };
// Head room in the mempool: more than Pip, and just enough for Benny on all fours
export const CRAWL = 1.3;
// And under a vent: less than either of them, unless he is sliding
export const SLOT = 0.62;

export function buildLevel() {
  const solids = [];
  const box = (kind, x0, x1, z0, z1, y0, y1, extra) => { const s = { kind, x0, x1, z0, z1, y0, y1, ...extra }; solids.push(s); return s; };
  // A slab with room under it: the top is `thick` deep
  const roof = (kind, x0, x1, z0, z1, y1, thick = 0.2, extra) => box(kind, x0, x1, z0, z1, y1 - thick, y1, extra);
  // Steps half a metre at a time. The highest is the one next to (x, z) and
  // they go down from there along the axis, the way `dir` points.
  const stairs = (x, z, dir, axis, n, wide) => {
    for (let i = 0; i < n; i++) {
      const a = dir > 0 ? i : -i - 1, top = 0.5 * (n - i);
      if (axis === 'x') box('deck', x + a, x + a + 1, z, z + wide, 0, top, { step: true });
      else box('deck', x, x + wide, z + a, z + a + 1, 0, top, { step: true });
    }
  };

  // --- The hub: three tiers of blocks with the mempool running through it ---
  // Tier one, 12 m square and 1.5 m high, in four quarters around a cross of low passages
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('block', sx > 0 ? 1 : -6, sx > 0 ? 6 : -1, sz > 0 ? 1 : -6, sz > 0 ? 6 : -1, 0, 1.5, { tint: sx * sz });
  roof('block', -6, 6, -1, 1, 1.5, 1.5 - CRAWL, { lid: true });
  roof('block', -1, 1, -6, -1, 1.5, 1.5 - CRAWL, { lid: true });
  roof('block', -1, 1, 1, 6, 1.5, 1.5 - CRAWL, { lid: true });
  box('block', -4, 4, -4, 4, 1.5, 3, { tint: 0 });
  box('block', -2, 2, -2, 2, 3, 4.5, { tint: 1 });
  // Two steps up the west and east faces, either side of the passage mouth
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const z0 = sz > 0 ? 1 : -4, z1 = sz > 0 ? 4 : -1;
    box('block', sx > 0 ? 7 : -8, sx > 0 ? 8 : -7, z0, z1, 0, 0.5, { tint: -1, step: true });
    box('block', sx > 0 ? 6 : -7, sx > 0 ? 7 : -6, z0, z1, 0, 1, { tint: -1, step: true });
  }

  // --- Candle runs: two charts to hop along, either side of the hub ---
  const west = [1.5, 2.5, 3.5, 2.5, 4, 3, 2, 3, 1.5], east = [2, 3, 1.5, 2.5, 3.5, 4.5, 3.5, 2, 1];
  west.forEach((h, i) => { const z = -17 + i * 4; box('candle', -17, -15, z, z + 2, 0, h, { up: i === 0 || h >= west[i - 1] }); });
  east.forEach((h, i) => { const z = -17 + i * 4; box('candle', 15, 17, z, z + 2, 0, h, { up: i === 0 || h >= east[i - 1] }); });

  // --- The order book along the north wall: bids to the west, asks to the east, the spread between ---
  for (const s of [-1, 1]) {
    const a = s < 0 ? -20 : 2, b = s < 0 ? -2 : 20, side = s < 0 ? 'bid' : 'ask';
    box('book', a, b, 14, 16, 0, 1, { side }); box('book', a, b, 16, 18, 0, 2, { side });
    // The top terrace is hollow: a long low corridor by the wall
    roof('book', a, b, 18, 22, 3, 3 - CRAWL, { side });
    box('book', a, b, 18, 19, 0, 3 - CRAWL, { side }); box('book', a, b, 21, 22, 0, 3 - CRAWL, { side, back: true });
  }

  // --- The bridge along the south wall, 4 m up, with a gap in the middle ---
  for (const s of [-1, 1]) {
    const a = s < 0 ? -22 : 3, b = s < 0 ? -3 : 22;
    roof('deck', a, b, -19, -17, 4, 0.3, { bridge: true });
    for (const x of s < 0 ? [-21, -12, -4] : [4, 12, 21]) box('post', x - 0.5, x + 0.5, -18.5, -17.5, 0, 3.7);
  }
  stairs(-22, -19, -1, 'x', 8, 2); stairs(22, -19, 1, 'x', 8, 2);
  // Rails to slide under and crates to vault between the bridge and the hub
  box('bar', -11, -7, -13.2, -12.8, 0.7, 1); box('bar', 7, 11, -13.2, -12.8, 0.7, 1);
  box('block', -10, -8, -10, -8, 0, 1, { tint: 1 }); box('block', 8, 10, -10, -8, 0, 1, { tint: 1 });
  box('block', -1, 1, -13, -11, 0, 2, { tint: 0 }); box('block', -1, 1, -15, -13, 0, 1, { tint: -1 });

  // --- Validator racks: tall crates that make alleys in the south corners ---
  for (const s of [-1, 1]) {
    const x = s < 0 ? -27 : 23;
    box('block', x, x + 4, -15, -13, 0, 2.5, { rack: true }); box('block', x, x + 4, -10, -8, 0, 2.5, { rack: true });
    roof('block', x, x + 4, -13, -10, 2.5, 2.5 - CRAWL, { rack: true, lid: true });
  }

  // --- Corner towers in the north corners, a deck 5 m up, with a pump pad at the foot of each ---
  for (const s of [-1, 1]) {
    const a = s < 0 ? -32 : 26, b = s < 0 ? -26 : 32;
    roof('deck', a, b, 16, 22, 5, 0.3, { tower: true });
    box('post', s < 0 ? -27 : 26, s < 0 ? -26 : 27, 16, 17, 0, 4.7);
    // Ten steps down the wall to the south
    stairs(s < 0 ? -32 : 30, 16, -1, 'z', 10, 2);
    box('pad', s < 0 ? -25 : 23, s < 0 ? -23 : 25, 18, 20, 0, 0.2, { power: 17.6 });
  }
  // Two more pads by the hub: up on to the second tier in one bound
  box('pad', -1, 1, 8, 10, 0, 0.2, { power: 13.5 }); box('pad', -1, 1, -9, -7, 0, 0.2, { power: 13.5 });

  // --- Shortcuts for somebody small: every lane has a wall across it with a gap at the bottom ---
  const vent = (x0, x1, z0, z1) => box('vent', x0, x1, z0, z1, SLOT, 2.4);
  for (const s of [-1, 1]) {
    const side = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    vent(...side(19, 20), -7, 7);
    vent(...side(3, 9), 11, 12);
    vent(...side(4, 7), -11, -10);
    vent(...side(25, 30), -4, -3);
    // Rails, one after another down the outer lanes and along the bridge
    for (const z of [5.3, 9.3, 13.3]) box('bar', ...side(25, 29), z, z + 0.4, 0.7, 1);
    box('bar', ...side(27, 32), -11.7, -11.3, 0.7, 1); box('bar', ...side(27, 32), -7.7, -7.3, 0.7, 1);
    for (const x of [8.3, 16.3]) box('bar', ...side(x, x + 0.4), -19, -17, 4.7, 5);
    // Low walls to go over between the candles and the hub
    box('block', ...side(9, 14), -6, -5, 0, 1, { tint: 1 }); box('block', ...side(9, 14), 5, 6, 0, 1, { tint: -1 });
    // Catwalks out from the middle tier: to the candles, the order book and the bridge
    roof('deck', ...side(7, 13), 0, 1, 3, 0.25, { beam: true });
    roof('deck', ...side(4, 5), 6, 10, 3, 0.25, { beam: true });
    roof('deck', ...side(2, 3), -14, -7, 3.5, 0.25, { beam: true });
  }

  // --- Loose crates in the open, so nobody gets a clear run ---
  for (const [x, z, h] of [[-23, 3, 1], [-22, -5, 1.5], [22, 3, 1.5], [23, -5, 1], [-11, 9, 1], [11, 9, 1], [-12, -3, 2], [12, -3, 2], [-12, 2, 1], [12, 2, 1]])
    box('block', x - 1, x + 1, z - 1, z + 1, 0, h, { tint: (x + z) % 2 ? 1 : -1, crate: true });
  return solids;
}
