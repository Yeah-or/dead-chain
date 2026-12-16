// The Premier Ninjas, in as many blocks as their portraits have pixels: cubes
// on the same skeleton everybody else has, with pieces missing.
import * as THREE from 'three';
import { PLAIN, GLOW, UPPER, FORE, THIGH, SHIN } from './zombie.js';

const U = 0.036;
const FACES = [[[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]], [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]];
const noise = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

// A set of cubes: put(x, y, z, colour, glowing), then build where (0, 0, 0) goes
function grid() {
  const cells = new Map(), key = (x, y, z) => `${x},${y},${z}`;
  const api = {
    put(x, y, z, color, glow = false) { if (color) cells.set(key(x, y, z), { x, y, z, color, glow }); else cells.delete(key(x, y, z)); return api; },
    box(x0, x1, y0, y1, z0, z1, color) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) api.put(x, y, z, typeof color === 'function' ? color(x, y, z) : color); return api; },
    has: (x, y, z) => cells.has(key(x, y, z)),
    build(ox, oy, oz, u = U) {
      const pos = [], nor = [], col = [], kind = [], idx = [], c = new THREE.Color();
      for (const { x, y, z, color, glow } of cells.values()) {
        c.set(color); if (!glow) c.multiplyScalar(0.86 + 0.24 * noise(x, y, z));
        for (const [n, quad] of FACES) {
          if (cells.has(key(x + n[0], y + n[1], z + n[2]))) continue;
          const i = pos.length / 3;
          for (const v of quad) { pos.push((x + v[0]) * u + ox, (y + v[1]) * u + oy, (z + v[2]) * u + oz); nor.push(...n); col.push(c.r, c.g, c.b); kind.push(glow ? GLOW : PLAIN); }
          idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
        }
      }
      const g = new THREE.BufferGeometry(); g.setIndex(idx);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1));
      return g;
    },
  };
  return api;
}

// Half width of the head by row, from the neck up: the outline of the portraits
const ROWS = [3, 4, 5, 5, 5, 5, 5, 5, 5, 4];
function head(add, look) {
  const h = grid(), { cloth, dark, skin } = look;
  ROWS.forEach((w, y) => h.box(-w, w - 1, y, y, -w, w - 1, (x, yy, z) => ((x === -w || x === w - 1) && (z === -w || z === w - 1) ? null : z < -2 || x < -w + 1 ? dark : cloth)));
  const z = 4; // the front face
  if (look.skull) {
    for (let y = 1; y <= 7; y++) for (let x = -4; x <= 3; x++) if (y > 1 || (x > -3 && x < 2)) h.put(x, y, z, x > 2 || y < 2 ? '#a9a490' : skin);
    for (const s of [0, 1]) for (let x = 0; x < 2; x++) for (let y = 4; y < 6; y++) { const cx = (s ? 1 : -3) + x; h.put(cx, y, z, null); h.put(cx, y, z - 1, s ? '#5b4dff' : '#17151b', !!s); }
    h.put(-1, 3, z, '#3a352f').put(0, 3, z, '#3a352f');
    for (let x = -2; x < 2; x++) h.put(x, 1, z, x % 2 ? '#3a352f' : skin); // teeth
    h.put(3, 6, z, null).put(3, 7, z, null);
    // Hair of cold fire
    const heights = [2, 4, 3, 5, 3, 4, 5, 3, 4, 2];
    for (let x = -5; x < 5; x++) for (let zz = -5; zz < 5; zz++) {
      if (Math.abs(x + 0.5) > 4 && Math.abs(zz + 0.5) > 4) continue;
      const tall = Math.max(1, Math.round(heights[x + 5] - Math.abs(zz + 0.5) * 0.3 + noise(x, 3, zz) * 2 - 0.6));
      for (let y = 8; y < 9 + tall; y++) h.put(x, y, zz, ['#1a22b8', '#2030c4', '#1c55c8', '#1584bd', '#1fa0b4'][Math.min(4, y - 8 + (noise(x, y, zz) > 0.6 ? 1 : 0))], true);
    }
  } else {
    // A slit two rows tall
    for (let x = -4; x <= 3; x++) for (let y = 5; y <= 6; y++) { h.put(x, y, z, null); h.put(x, y, z - 1, skin); }
    h.put(-4, 5, z, look.cloth);
    for (const [x, s] of [[-2, 0], [1, 1]]) for (let y = 5; y <= 6; y++) h.put(x, y, z - 1, s ? '#5b4dff' : look.eye, !!s);
    if (look.gap) for (const x of [-1, 2]) for (let y = 5; y <= 6; y++) h.put(x, y, z, look.cloth); // the slit is barred
    // Rotted through at the jaw
    for (const [x, y, c] of [[2, 1, '#d8cf9f'], [1, 1, '#4a1520'], [2, 2, '#4a1520'], [3, 2, '#d8cf9f'], [1, 2, '#d8cf9f']]) h.put(x, y, z, null).put(x, y, z - 1, c);
  }
  if (look.crown) {
    const tall = (a) => [3, 1, 1, 4, 4, 4, 4, 1, 1, 3][a];
    for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) {
      const x = a - 5, zz = b - 5, edge = a === 0 || a === 9 || b === 0 || b === 9; if (!edge) continue;
      const t = (b === 0 || b === 9 ? tall(a) : tall(b)) + 2;
      for (let y = 8; y < 8 + t; y++) if (!(a === 0 && b === 0)) h.put(x, y, zz, y === 8 ? '#d9b93a' : '#ffe067');
    }
    for (const x of [-4, 3]) h.put(x, 10, 4, '#c8102e');
    h.put(4, 10, -4, '#c8102e').put(-5, 10, 3, '#c8102e');
  }
  add(h.build(0, -5 * U, 0), 'skull');
  const neck = grid(); neck.box(-3, 2, -6, -1, -3, 2, (x, y, z) => ((x === -3 || x === 2) && (z === -3 || z === 2) ? null : dark));
  add(neck.build(0, -5 * U, 0), 'skull', 'neck');
}

function body(add, look) {
  const b = grid(), { cloth, dark } = look;
  // Sloping shoulders, a straight back, a belt and a skirt of cloth
  const half = (y) => (y >= 14 ? 3 : y === 13 ? 5 : y >= 11 ? 6 : y > 4 ? 5 : y > 2 ? 4 : 5);
  for (let y = -4; y <= 15; y++) { const w = half(y), d = y >= 14 ? 3 : 3; b.box(-w, w - 1, y, y, -d, d - 1, (x, yy, z) => ((x === -w || x === w - 1) && (z === -d || z === d - 1) ? null : yy === 3 || yy === 4 ? look.belt : x + yy * 0.7 < 3 && x + yy * 0.7 > 0 && z > 0 ? dark : z < 0 ? dark : cloth)); }
  for (const [x, y] of [[-4, 8], [-3, 8], [-4, 9], [-3, 10], [-4, 10], [-3, 9], [-4, 7]]) { b.put(x, y, 2, null); b.put(x, y, 1, y % 2 ? '#ddd5b6' : '#4a1520'); } // ribs
  for (const [x, y, z] of [[4, -4, 1], [4, -3, 1], [-5, -4, -1], [2, -4, 2], [-5, -4, 0]]) b.put(x, y, z, null);
  if (look.beads) { // necklace, with or without a cross
    for (const [x, y] of [[-4, 14], [-3, 13], [-2, 12], [-1, 12], [0, 12], [1, 12], [2, 13], [3, 14]]) b.put(x, y, 3, look.beads);
    if (look.cross) { for (let y = 5; y <= 11; y++) b.put(-1, y, 3, look.beads).put(0, y, 3, look.beads); for (let x = -3; x <= 2; x++) b.put(x, 9, 3, look.beads); }
  }
  if (look.hilt) { // a sword (or a dead branch) over his shoulder
    const [wood, wrap] = look.hilt;
    for (let i = 0; i < 17; i++) { const x = -7 + Math.floor(i * 0.72), y = 17 - i; b.put(x, y, -4, i === 2 || i === 3 ? wrap : wood).put(x + 1, y, -4, i === 2 || i === 3 ? wrap : wood); }
    if (look.twigs) for (const [x, y] of [[-8, 18], [-6, 18], [-5, 19], [-9, 17], [-4, 17], [-5, 18]]) b.put(x, y, -4, wood);
  }
  const weights = (x, y) => [[y < 0.06 ? 'hips' : y < 0.3 ? 'chest' : 'upper', 1]];
  add(b.build(0, 0, 0), 'chest', weights);
}

function limbs(add, look) {
  const { cloth, dark } = look;
  for (const [n, s] of [['L', -1], ['R', 1]]) {
    const stick = (frame, len, w, colour) => { const g = grid(), rows = Math.ceil(len / U); g.box(-w, w - 1, -rows, 1, -w, w - 1, colour); add(g.build(0, 0, 0), frame); return rows; };
    const bare = s < 0;
    stick('arm' + n, UPPER, 2, (x, y, z) => (z < 0 ? dark : cloth));
    // One forearm is down to the bone
    stick('fore' + n, FORE, 2, (x, y, z) => (bare && y < -2 ? ((x === -1 || x === 0) && (z === -2 || z === 1) ? '#ddd5b6' : y < -6 && (x === -1 || x === 0) ? '#b9b194' : null) : y < -5 ? look.belt : z < 0 ? dark : cloth));
    const h = grid(); h.box(-1, 0, -3, 0, -2, 1, look.hand); for (const z of [-2, 0, 1]) h.put(0, -4, z, look.hand).put(0, -5, z, '#2b2b26'); h.put(-1, -2, 2, look.hand).put(-1, -3, 2, look.hand);
    add(h.build(0, 0, 0), 'hand' + n);
    stick('thigh' + n, THIGH, 2, (x, y, z) => (z < 0 ? dark : cloth));
    stick('shin' + n, SHIN, 2, (x, y, z) => (!bare && y > -6 && y < -2 && z === 1 ? (x === -1 || x === 0 ? '#ddd5b6' : '#4a1520') : y < -8 || y % 3 === 0 ? look.belt : z < 0 ? dark : cloth));
    const f = grid(); f.box(-2, 1, -2, 0, -2, 4, (x, y, z) => (y === -2 ? '#0c0a0c' : y === 0 && z > 2 ? null : dark)); if (!bare) for (const x of [-2, 0, 1]) f.put(x, -1, 5, look.hand);
    add(f.build(0, -0.012, 0), 'foot' + n);
  }
}
const ninja = (look) => { const model = (add) => { head(add, look); body(add, look); limbs(add, look); }; model.blocks = true; return model; };

// Bone white with red behind the slit; the crowned one; the one with the cross; the burning skull
export const blockPale = ninja({ cloth: '#f2edb4', dark: '#c9c286', skin: '#d4002a', eye: '#7a0018', gap: true, belt: '#d4002a', hand: '#d8d2a0' });
export const blockKing = ninja({ cloth: '#33151a', dark: '#1a0a0d', skin: '#d99e78', eye: '#f2f0ea', crown: true, beads: '#d8d4ba', belt: '#5a1f27', hand: '#9fae84' });
export const blockCross = ninja({ cloth: '#2c2c2f', dark: '#101012', skin: '#d99e78', eye: '#f2f0ea', beads: '#d6d3b0', cross: true, hilt: ['#57390f', '#e6cf9c'], belt: '#4a4a50', hand: '#9fae84' });
export const blockSkull = ninja({ cloth: '#3a2262', dark: '#22143c', skin: '#d6cfbb', skull: true, hilt: ['#4e3611', '#4e3611'], twigs: true, belt: '#57358a', hand: '#d6cfbb' });
