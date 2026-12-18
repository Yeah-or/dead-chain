// Things out among the graves that belong to no place: woods of giant sprouts to climb,
// and whatever was left lying about, to go over, up, along or under.
import * as THREE from 'three';
import { pipe } from './kit.js';

const GREENS = ['#1f9d55', '#25b565', '#1b8a4b', '#2cc474'], STONE = ['#4c534f', '#565d58', '#454b47', '#5d635f'];

// A ring of giant sprouts, each a leaf higher than the last, round the tallest one
export function sproutWood(b) {
  const N = 9, RING = 4.3, leafShape = new THREE.SphereGeometry(1, 18, 10);
  const sprout = (x, z, h, a, n, big = 1) => {
    const lean = b.r(0.5, -0.5), g = GREENS[n % 4];
    b.put('leaf', pipe([[x + lean * 0.5, -0.2, z - lean * 0.4], [x + lean * 0.28, h * 0.4, z - lean * 0.2], [x, h * 0.8, z], [x, h - 0.02, z]], 0.2 * big + h * 0.012, 18, 10), '#178a48');
    b.site.drum?.(x, z, 0.26 * big, h - 0.2);
    for (const k of [1, -1]) { // two leaves, one towards the next sprout up and one back towards the last
      const L = (k > 0 ? 2.5 : 2.1) * big, W = 1.25 * big, cx = x + Math.cos(a) * k * (L / 2 + 0.05), cz = z - Math.sin(a) * k * (L / 2 + 0.05), y = h - (k > 0 ? 0 : 0.12);
      b.at('leaf', leafShape.clone().scale(L / 2 + 0.1, 0.1, W / 2 + 0.08), g, { x: cx, y: y - 0.1, z: cz, ry: a }, 1.1);
      b.at('leaf', new THREE.CylinderGeometry(0.035, 0.05, L, 6).rotateZ(Math.PI / 2), '#cdf5b8', { x: cx, y: y + 0.005, z: cz, ry: a }); // the rib down the middle of it
      for (let v = -2; v <= 2; v++) if (v) b.at('leaf', new THREE.BoxGeometry(0.03, 0.012, W * 0.42).rotateY(0.5 * Math.sign(v) * k), '#a9eb9a', { x: cx + Math.cos(a) * v * L * 0.17, y: y + 0.003, z: cz - Math.sin(a) * v * L * 0.17, ry: a });
      b.site.solid(cx, cz, L, W * 0.86, y, { ry: a, y0: y - 0.22 });
    }
    b.at('glow', new THREE.SphereGeometry(0.09 * big, 10, 8), '#baffc9', { x, y: h + 0.1, z }, 1.4);
  };
  for (let i = 0; i < N; i++) { const a = i * 0.72 - 1.2; sprout(Math.sin(a) * RING, Math.cos(a) * RING, 0.85 + i * 0.98, a, i); }
  const TOP = 0.85 + N * 0.98 + 0.2; sprout(0, 0, TOP, (N - 1) * 0.72 - 1.2 + Math.PI / 2, 1, 1.5);
  // What the climb is for: a seed that has not given up, with a light in it
  b.at('glow', new THREE.SphereGeometry(0.34, 16, 12).scale(1, 1.25, 1), '#7dffa0', { x: 0, y: TOP + 0.75, z: 0 }, 2.4); b.lamp(0, TOP + 1.2, 0, '#7dffa0', 30); b.lamp(2, 2.2, 2, '#58e08a', 18);
  // Seedlings underfoot, and the first leaf low enough to step on to
  for (let i = 0; i < 26; i++) { const a = b.r(6.283), d = 1.4 + b.r(6.2), s = 0.25 + b.r(0.45), x = Math.sin(a) * d, z = Math.cos(a) * d;
    b.at('leaf', new THREE.CylinderGeometry(0.025 * s * 3, 0.04 * s * 3, s, 6), '#178a48', { x, y: s / 2 - 0.05, z }); for (const k of [-1, 1]) b.at('leaf', leafShape.clone().scale(0.34 * s, 0.03, 0.17 * s), GREENS[i % 4], { x: x + k * 0.3 * s * Math.cos(a), y: s, z: z - k * 0.3 * s * Math.sin(a), ry: a, rz: k * 0.35 }); }
}

// Left lying about. Seven sorts
export const CLUTTER = [
  (b) => { // coffins stacked like steps, the top one open
    const WOOD = ['#4a3122', '#5d4029', '#3d281b'];
    [[0, 0, 0], [0.25, 0.75, 0.62], [0.5, 1.5, 1.24]].forEach(([x, z, y], i) => { b.box(x, z, 2.2, 0.82, 0.62, { y, mat: 'wood', color: WOOD[i], soft: 0.04 }); b.at('iron', new THREE.BoxGeometry(0.5, 0.03, 0.08), '#b08a3a', { x, y: y + 0.63, z }); b.at('iron', new THREE.BoxGeometry(0.08, 0.03, 0.34), '#b08a3a', { x: x - 0.12, y: y + 0.63, z }); });
    b.box(-1.9, 1.3, 2.2, 0.82, 0.08, { y: 0, rz: 0, mat: 'wood', color: WOOD[1], solid: false });
  },
  (b) => { for (let i = 0; i < 6; i++) { const a = i * 0.55, h = 0.6 + i * 0.52, x = Math.sin(a) * 3.2 - 1.5, z = Math.cos(a) * 3.2 - 2; b.drum(x, z, 0.48, h, { color: STONE[i % 4], sides: 14 }); b.drum(x, z, 0.56, 0.14, { y: h - 0.14, color: '#6a716c', sides: 14, solid: false }); b.drum(x, z, 0.58, 0.16, { color: '#3f4541', sides: 14, solid: false }); } }, // broken columns, each a stride higher
  (b) => { // what is left of a wall: over the low part, up the rest
    b.box(-1.6, 0, 2.6, 0.55, 0.95, { color: STONE[0] }); b.box(1.2, 0, 2.2, 0.55, 1.9, { color: STONE[1] }); b.box(2.9, 0.1, 1.2, 0.55, 2.9, { color: STONE[2], ry: 0.1 }); b.box(-3.3, 0.2, 0.9, 0.6, 0.5, { color: STONE[3], ry: 0.4 });
    for (const [x, y, w] of [[-1.6, 0.98, 2.5], [1.2, 1.93, 2.1], [2.9, 2.93, 1.1]]) b.at('plain', new THREE.BoxGeometry(w, 0.05, 0.5), '#e9eef5', { x, y, z: x > 2 ? 0.1 : 0 });
  },
  (b) => { // a tomb chest with its lid slid half off: a ramp up, and a jump from the end
    b.box(0, 0, 1.2, 2.5, 0.95, { color: STONE[1], soft: 0.06 }); b.at('stone', new THREE.BoxGeometry(1.3, 0.16, 2.7).rotateX(-0.36), STONE[3], { x: 0, y: 0.62, z: 1.75 }); b.site.solid(0, 1.75, 1.3, 2.6, 1.12, { slope: 0.38 });
    b.at('glow', new THREE.BoxGeometry(0.5, 0.02, 0.08), '#7dffa0', { x: 0, y: 0.97, z: -0.6 }, 0.8); b.at('glow', new THREE.BoxGeometry(0.08, 0.02, 0.9), '#7dffa0', { x: 0, y: 0.97, z: -0.4 }, 0.8);
  },
  (b) => { // crates of tokens nobody came back for
    const C = ['#6b4a2a', '#7a5632', '#5d4024']; let n = 0;
    for (const [x, z, y] of [[-0.95, 0, 0], [0, 0, 0], [0.95, 0, 0], [-0.47, 0.05, 0.9], [0.48, -0.04, 0.9], [0, 0, 1.8], [1.7, 0.9, 0]]) { b.box(x, z, 0.9, 0.9, 0.9, { y, mat: 'wood', color: C[n++ % 3], ry: (n % 3 - 1) * 0.08, soft: 0.02 }); b.at('iron', new THREE.BoxGeometry(0.94, 0.07, 0.94), '#2a2c33', { x, y: y + 0.45, z, ry: (n % 3 - 1) * 0.08 }); }
  },
  (b) => { // a lintel on two posts: under it, or along the top
    b.box(0, 0, 3.2, 0.9, 0.34, { y: 0.72, color: STONE[2], soft: 0.03 }); for (const k of [-1, 1]) b.box(k * 1.4, 0, 0.36, 0.8, 0.72, { color: STONE[0] }); b.at('glow', new THREE.BoxGeometry(2.6, 0.04, 0.05), '#ffb057', { x: 0, y: 0.7, z: 0 }, 0.9);
    b.box(2.5, 0.6, 0.9, 0.9, 0.5, { color: STONE[3], ry: 0.5 });
  },
  (b) => { // a fallen obelisk: up the length of it, and off the high end
    b.at('stone', new THREE.BoxGeometry(0.95, 0.9, 5.4).rotateX(-0.3), STONE[1], { x: 0, y: 0.72, z: 0 }); b.site.solid(0, 0, 0.95, 5.2, 1.98, { slope: 0.31 }); b.box(0, -3.2, 1.5, 1.5, 0.45, { color: STONE[0] }); b.box(0.2, 3.3, 1.1, 1.0, 1.1, { color: STONE[2], ry: 0.3 });
  },
];
