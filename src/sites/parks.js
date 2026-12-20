// Small yards out among the graves: things to climb, to go over, to duck under and to get lost in.
import * as THREE from 'three';
import { Build, tower, hurdle, candle, torii } from './kit.js';

// A slab on two posts, low enough that he has to duck under it and thick enough to run along the top of
const lintel = (b, x, z, { w = 2.6, d = 1, ry = 0, y = 0.72, h = 0.32, color = '#3a3f48', trim = null, mat = 'stone' } = {}) => {
  const c = Math.cos(ry), s = Math.sin(ry);
  b.box(x, z, w, d, h, { y, ry, mat, color, soft: 0.03 });
  for (const k of [-1, 1]) b.box(x + c * k * (w / 2 - 0.16), z - s * k * (w / 2 - 0.16), 0.32, d * 0.8, y, { ry, mat, color, soft: 0.03 });
  if (trim) b.at('glow', new THREE.BoxGeometry(w * 0.9, 0.05, d + 0.04), trim, { x, y: y + 0.04, z, ry }, 0.9);
};
const yard = (b, colors) => b.pave(0, 0, 23, 23, { tile: 1.8, color: colors, ragged: 1, miss: 0.3 }); // half as wide again as it was, and a third of the flags gone

// Candles of a chart, each a jump above the last, round to the one in the middle
function candles(b) {
  yard(b, ['#22262d', '#282c34', '#1d2127']);
  const n = 6;
  for (let i = 0; i < n; i++) { const a = -2.1 + i * 0.92; candle(b, Math.sin(a) * 3.5, Math.cos(a) * 3.5, { h: 1.2 + i * 1.45, w: 1.6, up: i % 3 !== 1, wick: 0.5 }); }
  candle(b, 0, 0, { h: 1.2 + n * 1.45, w: 2.3, up: true, wick: 1.4 });
  b.lamp(0, 13.4, 0, '#1fd68a', 20);
  hurdle(b, 4.6, -4.9, { ry: 0.75, trim: '#1fd68a' }); hurdle(b, -5.6, 3.2, { ry: 1.4, trim: '#ff4a56' });
  // Resistance: a red line across the chart at head height, and support to go over
  lintel(b, -4.6, -4.8, { w: 3.2, d: 0.7, ry: 0.5, mat: 'lume', color: '#a52834', trim: '#ff4a56' }); lintel(b, 5.2, 3.4, { w: 3, d: 0.7, ry: -0.9, mat: 'lume', color: '#a52834', trim: '#ff4a56' });
}

// One mast with steps round it, and a plank out over the edge
function mast(b) {
  yard(b, ['#2a2d33', '#30343b', '#25282e']);
  const h = 12.8;
  tower(b, 0, 0, { h, w: 2.4, trim: '#fbbf12' });
  b.box(0, 3.1, 1, 3.4, 0.14, { y: h + 0.34, mat: 'wood', color: '#8a6a44' });
  for (const k of [-1, 1]) b.at('glow', new THREE.BoxGeometry(0.05, 0.05, 3.4), '#fbbf12', { x: k * 0.47, y: h + 0.5, z: 3.1 }, 1.3);
  b.at('iron', new THREE.CylinderGeometry(0.05, 0.08, 3, 6), '#8e959e', { x: 0, y: h + 1.8, z: -1 }); b.at('glow', new THREE.SphereGeometry(0.16, 10, 8), '#ff4038', { x: 0, y: h + 3.35, z: -1 }, 2.2);
  hurdle(b, -4.8, -2.2, { ry: 1.2 }); hurdle(b, -5.4, 1.6, { ry: 1.75, h: 1.3 }); hurdle(b, 4.9, 3.6, { ry: -0.7 });
  b.box(4.6, -3.6, 1.6, 1.6, 0.8, { mat: 'stone', color: '#4a4f59' }); b.box(5.4, -1.9, 1.2, 1.2, 1.5, { mat: 'stone', color: '#565c68', ry: 0.3 });
  // Stays from the mast to the ground, and the spar that came down
  lintel(b, 3.4, -5.6, { w: 3.4, d: 0.8, ry: -0.4, mat: 'wood', color: '#6d4c30', trim: '#fbbf12' }); lintel(b, -3.2, 5.4, { w: 3, d: 0.8, ry: 0.3, mat: 'wood', color: '#6d4c30' });
}

// Freight that never left: three boxes stacked crosswise, a crate up to each
function freight(b) {
  yard(b, ['#2b2a28', '#33312e', '#242321']);
  const box = (x, z, y, along, color) => {
    const w = along ? 2.4 : 6, d = along ? 6 : 2.4;
    b.box(x, z, w, d, 2.6, { y, mat: 'paint', color, soft: 0.03 });
    for (let i = -5; i <= 5; i++) for (const k of [-1, 1]) b.at('paint', new THREE.BoxGeometry(along ? 0.05 : 0.16, 2.3, along ? 0.16 : 0.05), color, along ? { x: x + k * 1.21, y: y + 1.3, z: z + i * 0.5 } : { x: x + i * 0.5, y: y + 1.3, z: z + k * 1.21 }, 0.8);
    for (const k of [-1, 1]) for (const e of [-1, 1]) b.at('iron', new THREE.BoxGeometry(0.06, 2.4, 0.06), '#c9ced6', along ? { x: x + e * 0.5, y: y + 1.3, z: z + k * 3.02 } : { x: x + k * 3.02, y: y + 1.3, z: z + e * 0.5 });
  };
  const crate = (x, z, y, ry = 0) => { b.box(x, z, 1.3, 1.3, 1.3, { y, ry, mat: 'wood', color: '#7b5a38' }); b.at('wood', new THREE.BoxGeometry(1.36, 0.12, 1.36), '#5d4029', { x, y: y + 1.24, z, ry }); };
  box(0, 0.6, 0, true, '#a23a28'); crate(2, 2.2, 0, 0.1);
  box(1.2, -1.2, 2.6, false, '#2b5682'); crate(0, 2.2, 2.6, -0.15);
  box(3, -0.2, 5.2, true, '#2f6b4c'); crate(0.1, -1.2, 5.2, 0.2);
  b.box(3, 3.6, 1, 2.6, 0.14, { y: 7.8, mat: 'wood', color: '#8a6a44' }); for (const k of [-1, 1]) b.at('glow', new THREE.BoxGeometry(0.05, 0.05, 2.6), '#ff8a3a', { x: 3 + k * 0.47, y: 7.97, z: 3.6 }, 1.3);
  b.lamp(3, 10.8, 0, '#ff8a3a', 20); b.at('iron', new THREE.CylinderGeometry(0.04, 0.06, 2.2, 6), '#8e959e', { x: 3, y: 8.9, z: -2.8 }); b.at('glow', new THREE.SphereGeometry(0.14, 10, 8), '#ff8a3a', { x: 3, y: 10.05, z: -2.8 }, 2.2);
  crate(-3.6, -3.4, 0, 0.5); crate(-4.6, -2.2, 0, -0.2); b.box(-4.2, -3.1, 1, 1, 1, { y: 1.3, ry: 0.3, mat: 'wood', color: '#6d4c30' });
  hurdle(b, -4.8, 3.4, { ry: 1.2, trim: '#ff8a3a' });
  // A pallet rack with nothing on it but the top shelf
  lintel(b, -2.6, 5.6, { w: 3.6, d: 1.3, ry: 0.15, mat: 'iron', color: '#2b5682', trim: '#ff8a3a' }); lintel(b, 5.6, -4.6, { w: 3, d: 1.1, ry: 1.2, mat: 'iron', color: '#a23a28' });
}

// Blocks of a chain that stopped: each stacked a little off the last, round and up to the one nobody built on
function ledger(b) {
  yard(b, ['#1d2230', '#232a3a', '#191d29']);
  const HUES = ['#19c2ff', '#3b8bff', '#6a6dff', '#9a58ff', '#c44dff', '#e04fd0', '#ff5fa8'];
  const blocks = [[-3.6, -3.4, 4, 4, 1.2, 0.1], [-0.4, -4.2, 3, 3.4, 2.3, -0.08], [2.9, -3, 3.2, 4.2, 3.0, 0.12], [3.7, 1.1, 3.4, 3.4, 4.6, -0.1], [0.6, 2.8, 3, 3.2, 5.1, 0.06], [-2.7, 2.3, 3, 3, 6.9, -0.12], [-1.1, -0.5, 2.6, 2.6, 9.1, 0.2]];
  blocks.forEach(([x, z, w, d, h, ry], i) => {
    b.box(x, z, w, d, h, { ry, mat: 'plain', color: i % 2 ? '#262c3c' : '#1f2432', soft: 0.08 });
    b.at('glow', new THREE.BoxGeometry(w + 0.04, 0.07, d + 0.04), HUES[i], { x, y: h - 0.16, z, ry }, 1.1); b.at('glow', new THREE.BoxGeometry(w * 0.5, 0.02, d * 0.5), HUES[i], { x, y: h + 0.006, z, ry }, 0.5);
    for (let k = 0; k < 3; k++) b.at('glow', new THREE.BoxGeometry(0.16, 0.16, 0.03), HUES[i], { x: x + Math.sin(ry) * (d / 2 + 0.01) + Math.cos(ry) * (k - 1) * 0.3, y: h - 0.55, z: z + Math.cos(ry) * (d / 2 + 0.01) - Math.sin(ry) * (k - 1) * 0.3, ry }, 0.8); // its hash, in three lights
  });
  // The links between them, and the mempool underneath: slabs waiting on posts
  for (const [x, y, z, ry] of [[-2, 1.75, -4, 1.5], [1.4, 2.7, -3.8, 1.4], [3.6, 3.8, -0.9, 0], [2.2, 4.9, 2.3, 1.5], [-1, 6, 2.7, 1.6]]) for (const k of [0, 1]) b.at('iron', new THREE.TorusGeometry(0.3, 0.07, 6, 14).rotateX(k ? Math.PI / 2 : 0), '#8e959e', { x: x + Math.sin(ry) * k * 0.4, y, z: z + Math.cos(ry) * k * 0.4, ry });
  lintel(b, -5.6, 2.6, { w: 3, d: 1.2, ry: 1.2, mat: 'plain', color: '#262c3c', trim: '#19c2ff' }); lintel(b, 5.9, -4.6, { w: 2.8, d: 1.2, ry: 0.5, mat: 'plain', color: '#262c3c', trim: '#c44dff' }); lintel(b, 0.4, 6.2, { w: 3.4, d: 1.1, ry: -0.1, mat: 'plain', color: '#262c3c', trim: '#6a6dff' });
  hurdle(b, -5.8, -1.4, { ry: 1.5, trim: '#19c2ff' }); hurdle(b, 6.4, 3.6, { ry: -0.6, trim: '#ff5fa8' });
  b.lamp(-1.1, 11.4, -0.5, '#9a58ff', 22); b.lamp(4.5, 2.2, -6, '#19c2ff', 26);
}

// A crypt with its roof gone: passages to get lost in, doorways to stoop through, and the tops of the walls to run along
function crypt(b) {
  yard(b, ['#2a2e2c', '#303532', '#242826']);
  const CELL = 2.1, T = 0.62, TOP = 1.7, LOW = 0.72, STONE = ['#4c534f', '#565d58', '#454b47'];
  const H = [[1, 1, 0, 1, 1], [0, 1, 0, 0, 1], [1, 0, 1, 2, 0], [0, 1, 0, 1, 0], [1, 0, 2, 0, 1], [1, 2, 1, 1, 1]], V = [[1, 0, 1, 0, 1, 1], [1, 1, 0, 1, 0, 1], [1, 0, 1, 0, 1, 0], [1, 1, 0, 1, 0, 1], [1, 0, 1, 0, 0, 1]];
  const wall = (x, z, w, d, kind, n) => {
    const y = kind === 2 ? LOW : 0;
    b.box(x, z, w, d, TOP - y, { y, color: STONE[n % 3], soft: 0.05 });
    b.at('plain', new THREE.BoxGeometry(w - 0.08, 0.06, d - 0.08), '#e9eef5', { x, y: TOP + 0.03, z }); // snow lying on top
    if (kind === 2) b.at('glow', new THREE.BoxGeometry(w > d ? w * 0.7 : 0.05, 0.04, w > d ? 0.05 : d * 0.7), '#ffb057', { x, y: LOW - 0.02, z }, 0.9); // a line of light under the lintel
  };
  H.forEach((row, r) => row.forEach((k, c) => { if (k) wall((c - 2) * CELL, (r - 2.5) * CELL, CELL + T, T, k, r + c); }));
  V.forEach((row, r) => row.forEach((k, c) => { if (k) wall((c - 2.5) * CELL, (r - 2) * CELL, T, CELL + T, k, r * 2 + c); }));
  // What they were keeping in the middle, and a few candles to see the way by
  b.box(0, 0, 0.9, 0.9, 0.6, { color: '#5d635f' }); b.drum(0, 0, 0.28, 0.55, { y: 0.6, top: 0.2, mat: 'iron', color: '#b08a3a', sides: 14, solid: false }); b.at('glow', new THREE.SphereGeometry(0.16, 12, 9), '#7dffa0', { x: 0, y: 1.36, z: 0 }, 2.2); b.lamp(0, 1.6, 0, '#7dffa0', 24);
  for (const [c, r] of [[-2.5, -2.5], [2.5, 2.5], [-2.5, 2.5], [2.5, -2.5], [0.5, -0.5], [-1.5, 1.5]]) { const x = c * CELL, z = r * CELL; b.at('plaster', new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), '#f3ead2', { x, y: TOP + 0.2, z }); b.at('glow', new THREE.SphereGeometry(0.05, 8, 6).scale(1, 1.9, 1), '#ffd27a', { x, y: TOP + 0.43, z }, 2.2); }
  b.lamp(-3, 2.6, -3, '#ffb057', 20); b.lamp(3.2, 2.6, 3, '#ffb057', 20);
  // A way up for whoever would rather not jump: a slab that slid off, and the urn it broke
  b.box(-6.6, 1.4, 1.5, 1.3, 0.85, { color: '#565d58', ry: 0.2 }); b.box(6.7, -3.4, 1.3, 1.6, 0.9, { color: '#4c534f', ry: -0.3 });
}

// Gates that came down, and what was left standing: under one, over the next, along a fallen post and up
function gates(b) {
  yard(b, ['#2c2726', '#332d2b', '#262120']);
  const RED = '#b02415', SOOT = '#1d1a1c', beam = (x, z, o) => lintel(b, x, z, { mat: 'paint', color: RED, ...o });
  // A ring of them to run: duck, vault, duck, vault
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.2, x = Math.sin(a) * 5.9, z = Math.cos(a) * 5.9, ry = a + Math.PI / 2;
    if (i % 2) { b.box(x, z, 2.6, 0.4, 0.95 + (i % 3) * 0.12, { ry, mat: 'paint', color: RED, soft: 0.04 }); b.at('paint', new THREE.BoxGeometry(2.9, 0.1, 0.5), SOOT, { x, y: 1 + (i % 3) * 0.12, z, ry }); }
    else { beam(x, z, { w: 3, d: 0.8 + (i % 4) * 0.25, ry }); b.at('paint', new THREE.BoxGeometry(3.5, 0.12, 1.2 + (i % 4) * 0.25), SOOT, { x, y: 1.1, z, ry }); }
  }
  // The long one: a roof on six posts, low all the way through
  b.box(0, -0.4, 2.2, 5.2, 0.3, { y: 0.72, mat: 'paint', color: RED, soft: 0.03 }); b.at('paint', new THREE.BoxGeometry(2.7, 0.12, 5.6), SOOT, { x: 0, y: 1.08, z: -0.4 });
  for (const kx of [-1, 1]) for (const kz of [-1, 0, 1]) b.drum(kx * 0.95, -0.4 + kz * 2.3, 0.15, 0.72, { mat: 'paint', color: RED, sides: 10 });
  // A post leaning on what is left of the tallest gate, and the way on up from it
  b.at('paint', new THREE.CylinderGeometry(0.26, 0.3, 6.2, 14).rotateX(Math.PI / 2 - 0.42), RED, { x: 2.6, y: 1.5, z: 1.6, ry: 0.5 }); b.site.solid(2.6, 1.6, 0.8, 5.6, 1.78, { ry: 0.5, slope: 0.44 });
  for (const [x, z, h] of [[4.1, 3.9, 3.0], [1.4, 4.4, 4.3]]) { b.drum(x, z, 0.3, h, { mat: 'paint', color: RED, sides: 14 }); b.drum(x, z, 0.42, 0.16, { mat: 'iron', color: '#b08a3a', solid: false }); }
  b.box(2.75, 4.15, 4.6, 0.8, 0.4, { y: 4.3, ry: 0.18, mat: 'paint', color: RED, soft: 0.03 }); b.at('paint', new THREE.BoxGeometry(5.6, 0.14, 1.1), SOOT, { x: 2.75, y: 4.74, z: 4.15, ry: 0.18 }); b.site.solid(2.75, 4.15, 5.4, 1.1, 4.81, { ry: 0.18, y0: 4.3 });
  b.box(4.1, 3.9, 1.3, 1.3, 0.3, { y: 2.7, mat: 'paint', color: SOOT, soft: 0 });
  b.lamp(2.7, 6.4, 4.1, '#ff6a3a', 26); b.lamp(0, 2.2, -0.4, '#ffb057', 20); b.lamp(-5, 2.4, 3, '#ff6a3a', 20);
}

// The big one: as many cells as the ground allows, each wide enough to turn and run in, no two alike, with walls twice his height and more.
// Four ways in, a gate in the middle, a tower with a fire on it at each corner so it can be found
function maze(b, p) {
  const N = p.cells || 9, CELL = 4.2, T = 0.7, TOP = 3.6, LOW = 0.72, HALF = N * CELL / 2, MID = (N - 1) / 2, STONE = ['#4a5150', '#545b59', '#434a48', '#5b6260'];
  b.pave(0, 0, N * CELL + 4, N * CELL + 4, { tile: 1.8, color: ['#262a2a', '#2c3130', '#212525'], ragged: 0.9, miss: 0.1 });
  const H = Array.from({ length: N + 1 }, () => Array(N).fill(1)), V = Array.from({ length: N }, () => Array(N + 1).fill(1)), seen = new Set([MID * N + MID]), stack = [[MID, MID]];
  const open = (c, r, dc, dr) => { if (dc) V[r][c + (dc > 0 ? 1 : 0)] = 0; else H[r + (dr > 0 ? 1 : 0)][c] = 0; };
  while (stack.length) { // dug outwards from the middle, never the same way twice
    const [c, r] = stack[stack.length - 1], ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dc, dr]) => c + dc >= 0 && c + dc < N && r + dr >= 0 && r + dr < N && !seen.has((r + dr) * N + c + dc));
    if (!ways.length) { stack.pop(); continue; }
    const [dc, dr] = ways[Math.floor(b.r(ways.length))]; open(c, r, dc, dr); seen.add((r + dr) * N + c + dc); stack.push([c + dc, r + dr]);
  }
  for (let i = 0; i < N + 5; i++) { const c = 1 + Math.floor(b.r(N - 2)), r = 1 + Math.floor(b.r(N - 2)); if (i % 2) H[r][c] = H[r][c] ? (i % 4 === 1 ? 2 : 0) : 0; else V[r][c] = V[r][c] ? (i % 4 === 0 ? 2 : 0) : 0; } // a few short cuts, some of them to stoop through
  H[0][MID] = H[N][MID] = V[MID][0] = V[MID][N] = 0;
  const wall = (x, z, w, d, kind, n) => {
    const y = kind === 2 ? LOW : 0;
    b.box(x, z, w, d, TOP - y, { y, color: STONE[n % 4], soft: 0.05 });
    b.at('plain', new THREE.BoxGeometry(w - 0.08, 0.06, d - 0.08), '#e9eef5', { x, y: TOP + 0.03, z });
    if (kind === 2) b.at('glow', new THREE.BoxGeometry(w > d ? w * 0.7 : 0.05, 0.04, w > d ? 0.05 : d * 0.7), '#ffb057', { x, y: LOW - 0.02, z }, 0.9);
  };
  H.forEach((row, r) => row.forEach((k, c) => { if (k) wall((c - MID) * CELL, r * CELL - HALF, CELL + T, T, k, r + c); }));
  V.forEach((row, r) => row.forEach((k, c) => { if (k) wall(c * CELL - HALF, (r - MID) * CELL, T, CELL + T, k, r * 2 + c); }));
  // The middle: a small red gate that gives him wings, under a green light
  torii(b, 0, 0, { w: 1.5, h: 2.3, solid: false }); b.at('glow', new THREE.SphereGeometry(0.2, 12, 9), '#7dffa0', { x: 0, y: 3.3, z: 0 }, 2.4); b.lamp(0, 3.4, 0, '#7dffa0', 26);
  for (const kx of [-1, 1]) for (const kz of [-1, 1]) { // corner towers, and by two of them the steps up on to the walls
    const x = kx * HALF, z = kz * HALF; b.box(x, z, 1.4, 1.4, 6.6, { color: STONE[3], soft: 0.06 }); b.drum(x, z, 0.5, 0.3, { y: 6.6, mat: 'iron', color: '#2a2c33', solid: false }); b.at('glow', new THREE.SphereGeometry(0.38, 12, 9).scale(1, 1.4, 1), '#ff9a3a', { x, y: 7.25, z }, 2.6); b.lamp(x, 7.6, z, '#ff8a3a', 36);
    if (kx === kz) [0.9, 1.8, 2.7].forEach((h, i) => b.box(x + kx * 1.35, z - kz * (4.3 - i * 1.3), 1.3, 1.3, h, { color: STONE[i % 3] })); // steps up on to the walls, for whoever would rather look down on it
  }
  for (let i = 0; i < 12; i++) { const c = Math.floor(b.r(N)), r = Math.floor(b.r(N)); b.lamp((c - MID) * CELL, 2.4, (r - MID) * CELL, i % 2 ? '#ffb057' : '#8fb4ff', 12); } // enough light to see a corner by
}

// Round every yard, the graveyard it was put up in: tombs to step up on, what is left of a mausoleum wall with a way under it,
// columns that lost their roof, coffins nobody came back for, a run of railings. A lap of it is a course of its own, and a way on to the middle
const TOMB = ['#4c534f', '#565d58', '#454b47', '#5f665f'], COFFIN = ['#4a3122', '#5d4029', '#3d281b'], BONE = '#d8d2bd', WISP = '#8fe6b8';
function graveyard(b, RING = 9.7) {
  const at = (a, r = RING) => [Math.sin(a) * r, Math.cos(a) * r], along = (x, z, a, t) => [x + Math.cos(a) * t, z - Math.sin(a) * t];
  const flame = (x, y, z) => { b.at('plaster', new THREE.CylinderGeometry(0.05, 0.06, 0.22, 7), '#e9dfc4', { x, y: y + 0.11, z }); b.at('glow', new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1.6, 1), '#ffc36b', { x, y: y + 0.3, z }, 1.6); };
  const skull = (x, y, z, ry) => { b.at('plaster', new THREE.SphereGeometry(0.15, 10, 8).scale(1, 0.92, 1.12), BONE, { x, y: y + 0.14, z, ry }); b.at('plaster', new THREE.BoxGeometry(0.17, 0.1, 0.14), BONE, { x: x + Math.sin(ry) * 0.07, y: y + 0.05, z: z + Math.cos(ry) * 0.07, ry }); };
  const PIECES = [
    (a) => { // a chest tomb, its lid pushed half off, and somebody's candle still on it
      const [x, z] = at(a), [lx, lz] = along(x, z, a, 0.38);
      b.box(x, z, 2.5, 1.25, 0.95, { ry: a, color: TOMB[0], soft: 0.06 }); b.box(lx, lz, 2.7, 1.45, 0.2, { y: 0.95, ry: a + 0.14, color: TOMB[3], soft: 0.04 });
      b.at('stone', new THREE.BoxGeometry(0.12, 0.04, 0.8), TOMB[2], { x: lx, y: 1.16, z: lz, ry: a + 0.14 }); b.at('stone', new THREE.BoxGeometry(0.46, 0.04, 0.12), TOMB[2], { x: lx, y: 1.16, z: lz, ry: a + 0.14 });
      { const [cx, cz] = along(lx, lz, a + 0.14, 0.9); flame(cx, 1.15, cz); }
    },
    (a) => { // coffins left stacked like steps, the top one open
      for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) { const [x, z] = at(a + (i - 1) * 0.105); b.box(x, z, 0.92, 2.1, 0.6, { y: j * 0.6, ry: a + (j - 1) * 0.05, mat: 'wood', color: COFFIN[(i + j) % 3], soft: 0.04 }); }
      const [x, z] = at(a + 0.105); b.at('iron', new THREE.BoxGeometry(0.08, 0.03, 0.5), '#b08a3a', { x, y: 1.81, z, ry: a }); b.at('iron', new THREE.BoxGeometry(0.34, 0.03, 0.08), '#b08a3a', { x, y: 1.81, z, ry: a });
      const [ox, oz] = at(a + 0.23, RING + 0.5); b.box(ox, oz, 0.92, 2.1, 0.08, { ry: a + 0.5, mat: 'wood', color: COFFIN[1], solid: false, rz: 0.06 }); // its lid, where it fell
    },
    (a) => { // what is left of a mausoleum wall: a doorway to stoop through, and the top of it to run along
      const [x, z] = at(a), ry = a + Math.PI / 2;
      lintel(b, x, z, { w: 3.8, d: 0.85, ry, y: 0.76, h: 1.5, color: TOMB[0] });
      const [sx, sz] = along(x, z, ry, 2.45); b.box(sx, sz, 1.1, 1.3, 1.25, { ry, color: TOMB[1] }); // the block that came off the end: the step up
      const [tx, tz] = along(x, z, ry, -1.2); b.box(tx, tz, 1.3, 0.85, 0.7, { y: 2.26, ry, color: TOMB[2], soft: 0.06 }); // and one course still standing on top
      { const [kx, kz] = along(x, z, ry, 0.9); skull(kx, 2.26, kz, a); }
    },
    (a) => { // a column that lost its roof, on its plinth, and the drum that fell off it
      const [x, z] = at(a), h = 2.1 + b.r(0.2);
      b.box(x, z, 1.6, 1.6, 0.7, { ry: a, color: TOMB[1] }); b.drum(x, z, 0.5, h, { y: 0.7, top: 0.45, color: TOMB[2], sides: 14 }); b.drum(x, z, 0.64, 0.24, { y: 0.7 + h, color: TOMB[3], sides: 14 });
      const [fx, fz] = at(a + 0.2, RING + 0.7); b.drum(fx, fz, 0.5, 0.85, { color: TOMB[2], sides: 14 });
      flame(x, 0.94 + h, z);
    },
    (a) => { // two headstones across the way, leaning, to go over
      for (const k of [-1, 1]) { const [x, z] = at(a + k * 0.06, RING + k * 0.75), h = 1.05 + b.r(0.25); b.box(x, z, 1, 0.3, h, { ry: a + Math.PI / 2 + k * 0.2, rz: k * 0.07, color: TOMB[k > 0 ? 3 : 0], soft: 0.08 }); b.at('stone', new THREE.BoxGeometry(0.08, 0.36, 0.34), TOMB[2], { x, y: h - 0.34, z, ry: a + k * 0.2 }); b.at('stone', new THREE.BoxGeometry(0.08, 0.1, 0.62), TOMB[2], { x, y: h - 0.28, z, ry: a + k * 0.2 }); }
      const [x, z] = at(a + 0.02, RING - 0.1); skull(x, 0, z, a + 2);
    },
    (a) => { // an obelisk in three stages, each a pull up from the last
      const [x, z] = at(a);
      b.box(x, z, 2, 2, 0.9, { ry: a, color: TOMB[1] }); b.box(x, z, 1.3, 1.3, 2.1, { y: 0.9, ry: a, color: TOMB[0] }); b.box(x, z, 0.9, 0.9, 1.5, { y: 3, ry: a, color: TOMB[2] });
      b.at('stone', new THREE.ConeGeometry(0.62, 0.7, 4).rotateY(Math.PI / 4), TOMB[3], { x, y: 4.85, z, ry: a }); b.at('glow', new THREE.SphereGeometry(0.1, 8, 6), WISP, { x, y: 5.32, z }, 1.8);
    },
    (a) => { // a run of railings, the spikes bent, to vault
      const [x, z] = at(a), ry = a + Math.PI / 2, IRON = '#17181c';
      b.site.solid(x, z, 3, 0.22, 1.05, { ry });
      for (const y of [0.25, 0.92]) b.at('iron', new THREE.BoxGeometry(3, 0.07, 0.07), IRON, { x, y, z, ry });
      for (let i = -5; i <= 5; i++) { const [px, pz] = along(x, z, ry, i * 0.28), h = 1.18 + (i % 3 ? 0 : 0.14); b.at('iron', new THREE.CylinderGeometry(0.012, 0.03, h, 5), IRON, { x: px, y: h / 2, z: pz, rz: ((i * 7) % 5 - 2) * 0.035 }); }
      for (const k of [-1, 1]) { const [px, pz] = along(x, z, ry, k * 1.5); b.drum(px, pz, 0.13, 1.35, { mat: 'iron', color: IRON, sides: 8, solid: false }); b.at('iron', new THREE.SphereGeometry(0.11, 8, 6), IRON, { x: px, y: 1.42, z: pz }); }
    },
  ];
  const ORDER = [0, 1, 2, 3, 4, 5, 6, 0, 2, 1, 3, 4], turn = b.r(6.283);
  ORDER.forEach((k, i) => PIECES[k](turn + i * Math.PI / 6 + b.r(0.05, -0.05)));
  b.lamp(...[Math.sin(turn + 1.3) * RING, 2.2, Math.cos(turn + 1.3) * RING], WISP, 12); b.lamp(...[Math.sin(turn + 4.4) * RING, 2.2, Math.cos(turn + 4.4) * RING], WISP, 12); // grave light, enough to see the tombs by
}

const KINDS = [candles, mast, freight, ledger, crypt, gates, maze];
export function park(p, api) {
  const b = new Build(p, api, { sheet: [512, 256] });
  if (p.kind !== 6) { // their lights have gone the way of everything else here: paler, and a little towards grave light
    const at = b.at.bind(b), lamp = b.lamp.bind(b), pale = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(WISP), k).getHexString();
    b.at = (mat, g, color, t, bright) => at(mat, g, mat === 'glow' ? pale(color, 0.3) : color, t, mat === 'glow' && bright ? bright * 0.82 : bright);
    b.lamp = (x, y, z, color, power) => lamp(x, y, z, pale(color, 0.3), power);
  }
  KINDS[p.kind](b, p);
  if (p.kind !== 6) graveyard(b);
  return b;
}
